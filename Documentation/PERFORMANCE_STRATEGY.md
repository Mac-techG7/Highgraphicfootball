# Performance Strategy — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review. **All numbers below are targets and budgets. None has been measured on Android hardware yet.** |
| **Owner** | Layer 11 (Performance & Android) with Layers 3, 4 and 2 for their shares of the frame. |

---

## 1. Targets (initial, to be confirmed with the device matrix)

| Metric | Target | Minimum acceptable |
|---|---|---|
| Frame rate, High tier (flagship 2024+) | 60 FPS sustained for 20 min | 45 FPS after thermal throttle |
| Frame rate, Medium tier (upper mid-range 2022+) | 45 FPS | 30 FPS |
| Frame rate, Low tier (2020 class, 4 GB RAM) | 30 FPS sustained | 27 FPS (10 % dips) |
| Simulation | 22 footballers + ball, 60 Hz, headless | ≤ 2.0 ms per tick on the device main thread |
| Input latency (controllable) | ≤ 1 tick + 1 frame | see MOBILE_CONTROLS §2 |
| Network | stable 10-minute match at ≤ 100 ms RTT, ≤ 2 % loss | no stall > 200 ms |
| Memory | ≤ 1.2 GB peak on High, ≤ 800 MB on Low (4 GB devices) | no OS kill in 30 min |
| Managed heap | ≤ 200 MB, 0 B GC alloc per frame in steady state | ≤ 1 collection per 5 min |
| Thermal | 20-minute match without reaching severe thermal status on High tier | graceful step-down, never below 30 FPS |
| Install size | ≤ 1.5 GB APK + OBB (or AAB) | — |
| Cold start to menu | ≤ 6 s on Medium | ≤ 10 s |

"Device tier" definitions (SoC/GPU class, RAM, thermal behaviour) are owned by Layer 11 and recorded in `Data/QualityTiers`. Example classes to seed the matrix: Adreno 830/Xclipse 2200/Mali-G720 (High), Adreno 735/Mali-G715 (Medium), Adreno 610/Mali-G57 (Low). **These are hypotheses until measured.**

---

## 2. Frame budgets

Per-frame main-thread budget (see GRAPHICS_PIPELINE §6 for the rendering share):

| Work | High (16.7 ms) | Medium (22.2 ms) | Low (33.3 ms) | Owner |
|---|---|---|---|---|
| Networking (pump, snapshot apply, reconciliation) | 0.4 ms | 0.5 ms | 0.6 ms | 8 |
| Input + control logic | 0.2 ms | 0.2 ms | 0.3 ms | 6 |
| Simulation tick (amortised: 1 tick per frame at 60 Hz, 2 at 30 FPS) | 2.0 ms | 2.2 ms | 2.4 ms (2 ticks) | 2 / 5 / 7 |
| Views (22 footballers + ball transforms, IK, markers) | 1.0 ms | 1.2 ms | 1.5 ms | 4 |
| Animation (Animator update, 22 rigs) | 2.5 ms | 3.0 ms | 3.5 ms | 4 |
| Camera + audio + HUD | 1.2 ms | 1.4 ms | 1.6 ms | 9 / 10 |
| Render submission (CPU) | 4.0 ms | 5.0 ms | 6.0 ms | 3 |
| **Headroom** | ≥ 5.4 ms | ≥ 8.7 ms | ≥ 18 ms | — |

Simulation budget breakdown per tick (60 Hz): movement 22 players 0.35 ms, AI (amortised at 10 Hz) 0.9 ms, possession/actions 0.2 ms, ball 4 sub-steps 0.1 ms, rules 0.15 ms, animation-state build 0.1 ms, snapshot build (host, every 3rd tick) 0.3 ms.

---

## 3. Techniques (where the budget is won)

| Area | Technique | Layer |
|---|---|---|
| Simulation | struct arrays, no per-tick allocation, staggered AI, spatial grid for nearest-neighbour queries (22 players), `SimRandom` xorshift, no LINQ, no boxing | 2, 7 |
| Animation | Animator Culling Mode "Cull Update Transforms" for far LODs; LOD2/billboard rigs skip IK and Animator entirely; shared AnimatorController with overrides; no `NetworkAnimator` | 4 |
| Rendering | baked lighting, GPU instancing (crowd, ad boards, stadium sections), LOD groups, texture streaming, ASTC, dynamic resolution, shadow distance tied to camera, SRP batcher on, no per-frame material allocations | 3 |
| UI | single HUD canvas with `Canvas.willRenderCanvases` gating; text updates only on value change; no Layout Groups in the HUD; markers pooled | 10 |
| Audio | limited voices (32), one ambience loop streamed, no per-frame `AudioSource` creation | 9 |
| Memory | object pools for snapshots/events/markers; replay ring buffer pre-allocated; textures streaming priority; scene unload frees all match objects via `MatchRuntime.Dispose` | 11 |
| Android | IL2CPP, ARM64 only (ARMv7 dropped), LZ4 compression, `Application.targetFrameRate` per tier, `FrameTimingManager` for GPU/CPU timing, `RenderDoc`/Unity Profiler over USB ADB | 11 |

---

## 4. Thermal-aware scaling (`QualityGovernor`)

```mermaid
flowchart LR
    S["Sample every 1 s:<br/>frame time · thermal status · battery"] --> D{"Thermal ≥ moderate<br/>or frame time > budget 110 %"}
    D -- no --> K["hold"]
    D -- yes --> R1["step 1: render scale −0.1 (min 0.6)"]
    R1 --> D2{"still hot after 5 s?"}
    D2 -- yes --> R2["step 2: shadows 4096→2048, crowd anim states −50 %"]
    R2 --> D3{"still hot after 5 s?"}
    D3 -- yes --> R3["step 3: target FPS 60 → 45 → 30"]
    D3 -- no --> K
    D2 -- no --> K
```

Rules: steps are monotonic within a match (never oscillate more than once per 30 s); never drop below 30 FPS or below render scale 0.6; never change simulation, AI or input handling; recovery (scaling back up) is allowed only at period breaks.

---

## 5. Measurement protocol

| What | How | When | Recorded in |
|---|---|---|---|
| CPU/GPU frame time | Unity Profiler over USB ADB on device, `FrameTimingManager` in-app overlay (`HGF_DEBUG`) | every milestone | PROJECT_STATUS: device, OS, build, tier, avg / 95th percentile / max |
| Simulation cost | `ProfilingMarkers` around `MatchWorld.Tick`; EditMode benchmark `BenchmarkRunner` (headless 3,600 ticks) in CI (trend, not gate) | every PR touching Simulation | CI artefact |
| Allocations | EditMode test: 3,600 ticks with `GC.GetAllocatedBytesForCurrentThread()` delta = 0 | every PR | CI gate |
| Memory | `adb shell dumpsys meminfo <pkg>` after 5 / 15 / 30 min; Unity Memory Profiler snapshot | every milestone | PROJECT_STATUS |
| Thermal | `adb shell dumpsys thermalservice` + Android `PowerManager.getThermalHeadroom` via bridge; 20-minute match | every milestone | PROJECT_STATUS |
| Network | `NetDiagnostics`: RTT, jitter, snapshot gaps, reconciliation count | every multiplayer milestone | PROJECT_STATUS |
| Battery | `adb shell dumpsys batterystats` over a 20-minute match | release candidates | PROJECT_STATUS |

Device matrix (minimum): 2 High, 2 Medium, 2 Low devices from at least 3 vendors (Samsung, Xiaomi/Redmi, Pixel), Android 11–16. Each device has a named owner profile in `Data/QualityTiers`.

**Reporting rule.** A target is "met" only with a number, a device and a build id. Otherwise PROJECT_STATUS says "unverified".

---

## 6. CI performance gates (M9 onwards)

- Build succeeds for Android (IL2CPP, ARM64) within 40 min.
- Headless simulation benchmark: 3,600 ticks < 6 s on the CI runner (trend alert at +15 %).
- Zero-allocation test passes.
- APK size ≤ 1.5 GB; no texture over budget (validator).
- (Optional, self-hosted) Firebase Test Lab / device farm: 5-minute smoke match on 3 devices with FPS log capture.

---

## 7. Performance completion criteria (Layer 11)

- `DeviceTierDetector`, `QualityGovernor`, `ThermalMonitor`, `MemoryMonitor`, `ProfilingMarkers` implemented and unit-tested (governor step logic in EditMode).
- Device matrix measured at M4 (visual slice), M8 (multiplayer) and M10 (release candidate); results with numbers in PROJECT_STATUS.
- All budgets in §2 either met or accompanied by a recorded deviation and plan in DECISIONS.

# System Dependencies — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Purpose** | The single reference for *what may depend on what*. Assembly boundaries, update order, data ownership and the runtime data flow. |
| **Rule** | If a dependency you need is not drawn here, it is not allowed until this document is amended through the change protocol. |

Diagrams are Mermaid (rendered on GitHub/GitLab/VS Code). Pre-rendered PNGs are in [`diagrams/`](diagrams/), regenerated with `python3 scripts/render_diagrams.py`.

---

## 1. Assembly dependency diagram

```mermaid
flowchart TB
    G["HighGraphicFootball.Game<br/>composition root"]
    subgraph V["Presentation — reads Contracts only"]
        direction LR
        UI["UI"] --> P["Presentation"]
        P --> CHR["Character"]
        P --> CAM["Camera"]
        P --> AUD["Audio"]
        P --> GFX["Graphics"]
    end
    subgraph S["Services"]
        direction LR
        PLAT["Platform"]
        NET["Networking"]
        INP["Input"]
    end
    subgraph Q["Pure simulation — engine-free"]
        direction LR
        CTL["Controls"]
        AI["FootballAI"]
        SIM["Simulation"]
        BALL["BallPhysics"]
    end
    CON(["Contracts"])
    G --> V
    G --> S
    G --> Q
    V --> CON
    S --> CON
    Q --> CON
    NET --> SIM
    AI --> SIM
    CTL --> SIM
    SIM --> BALL
    INP --> CTL
    PLAT --> GFX
```

> Not shown to keep the graph readable: `UI → Input` (on-screen controls are Input System `OnscreenControl`s hosted by UI), `Presentation → Graphics` (stadium hooks for replay), and every test assembly (see §4).

### 1.1 Assembly table

| Assembly (asmdef = namespace = folder) | References (allowed) | Engine refs | Owner | Purpose |
|---|---|---|---|---|
| `HighGraphicFootball.Contracts` | `Unity.Mathematics` | none (`noEngineReferences`) | 1 | IDs, enums, states, inputs, wire formats, events, cross-layer interfaces, `SimConstants` |
| `HighGraphicFootball.BallPhysics` | Contracts | none | 5 | `IBallPhysics` implementation, kick solver math, collision sweeps |
| `HighGraphicFootball.Simulation` | Contracts, BallPhysics | none | 2 | `MatchWorld`, `SimRunner`, movement, possession, actions, rules, clock, statistics, `AnimationStateBuilder`, `ReplayRecorder` |
| `HighGraphicFootball.FootballAI` | Contracts, Simulation | none | 7 | `IAiBrain`, decision scoring, positioning, steering → `PlayerInput` |
| `HighGraphicFootball.Controls` | Contracts, Simulation | none | 6 | Control schemes, camera-relative conversion, aim assist, action buffering, player switching logic |
| `HighGraphicFootball.Networking` | Contracts, Simulation, `Unity.Netcode.Runtime`, `Unity.Transport` | NGO/UTP only | 8 | Session, approval, message router, snapshot/input plumbing, prediction, interpolation, discovery, reconnect |
| `HighGraphicFootball.Input` | Contracts, Controls, `Unity.InputSystem` | Input System | 6 | Input Actions adapter, on-screen control wiring, gamepad |
| `HighGraphicFootball.Character` | Contracts, `Unity.Animation.Rigging`, `Unity.RenderPipelines.Universal.Runtime` (shader refs) | engine | 4 | `FootballerView`, animator driver, IK rig, foot placement, material variants |
| `HighGraphicFootball.Graphics` | Contracts, URP runtime | engine | 3 | Stadium, pitch, crowd, lighting, LOD, quality presets, renderer features |
| `HighGraphicFootball.Camera` | Contracts | engine | 9 | Broadcast/dynamic camera rig, replay cameras, shake |
| `HighGraphicFootball.Audio` | Contracts | engine | 9 | Stadium ambience, crowd reactions, kicks, whistle, commentary hooks |
| `HighGraphicFootball.Presentation` | Contracts, Character, Camera, Audio, Graphics | engine | 9 | Replay playback, goal cinematics, match presentation director, scene transitions |
| `HighGraphicFootball.UI` | Contracts, Input, `UnityEngine.UI` (uGUI) | engine | 10 | HUD, menus, lobby, touch widgets, results |
| `HighGraphicFootball.Platform` | Contracts, Graphics | engine (+ Android bridge) | 11 | Device tier, quality governor, thermal, memory, Android hotspot bridge, profiling markers |
| `HighGraphicFootball.Game` | **all of the above** | engine | 2 (core) + installers from every layer | `GameApp`, `AppFlow`, `GameServices`, `MatchRuntime`, scene bootstrappers |
| `HighGraphicFootball.Tools` (Editor) | any, Editor-only | engine | 3, 11, 12 | Asset validators, bake scripts, benchmark harness, CI helpers |
| `HighGraphicFootball.Tests.Simulation` (EditMode) | Contracts, BallPhysics, Simulation, FootballAI, Controls | none | 2, 5, 7 | Pure unit tests |
| `HighGraphicFootball.Tests.Networking` (EditMode) | Contracts, Simulation, Networking | NGO | 8 | Protocol, snapshot buffer, reconciliation tests |
| `HighGraphicFootball.Tests.PlayMode` | all runtime | engine | 4, 9, 10, 11 | View binding, camera, UI, device-tier tests |
| `HighGraphicFootball.Tests.Editor` | Tools, runtime | engine | 12 | Asset validation, scene validation, assembly-rule tests |

**Engine-free guarantee.** Assemblies marked "none" set `"noEngineReferences": true` in their asmdef. `HighGraphicFootball.Tests.Editor` contains a test that parses every asmdef and fails if a forbidden reference appears (see [INTEGRATION_RULES](INTEGRATION_RULES.md#5-automated-architecture-tests)).

---

## 2. Runtime data flow

```mermaid
flowchart LR
    subgraph P["Producer"]
        H["Human input<br/>HighGraphicFootball.Input"] --> C["PlayerInput<br/>HighGraphicFootball.Controls"]
        A["AI decision<br/>HighGraphicFootball.FootballAI"] --> C
    end
    C --> W["MatchWorld<br/>HighGraphicFootball.Simulation"]
    W --> B["BallState<br/>HighGraphicFootball.BallPhysics"]
    W --> E["MatchEvent<br/>IMatchEventBus"]
    W --> S["NetworkSnapshot<br/>HighGraphicFootball.Networking (host)"]
    S --> CW["ClientWorld<br/>HighGraphicFootball.Networking (client)"]
    W --> PW["IPresentationWorld"]
    CW --> PW
    E --> V["Views + UI"]
    PW --> V
```

| Data | Produced by | Consumed by | Transport |
|---|---|---|---|
| `PlayerInput` | Controls (human), FootballAI (AI) | Simulation | in-process; client→host as `InputBatch` |
| `PlayerState[]`, `BallState`, `MatchState`, `TeamState[]` | Simulation (host) | everything, via `IPresentationWorld` | host→client in `NetworkSnapshot` |
| `PlayerAnimationState[]` | `AnimationStateBuilder` (Simulation) | Character | in-process (derived on both sides from state) |
| `MatchEvent` | Simulation (host) | Audio, UI, Camera, Presentation, Statistics | host→client `MatchEventBatch` (reliable), then re-raised on the client bus |
| `MatchStatistics` | StatisticsSystem | UI, results | on demand (pause / period end) |
| `NetworkSnapshot`, `InputBatch`, `MatchEventBatch` | Networking | Networking only | UDP |
| `DeviceTier` / `IDeviceStatus` | Platform | Graphics, Animation, Game | in-process |

---

## 3. Update order (Script Execution Order, binding)

| Order | Component | Assembly | Responsibility in the frame |
|---|---|---|---|
| −50 | `NetSession` | Networking | Pump messages (NGO callbacks), apply snapshots, run reconciliation |
| −40 | `InputSampler`, `ControlSchemeRunner` | Input, Controls | Latch presses, build this frame's `PlayerInput` |
| −30 | `SimRunner` | Simulation | Accumulate time, run 0–4 ticks, build snapshots (host), send inputs (client) |
| 0 (Update) | `FootballerView`, `BallView`, `StadiumView` | Character, Graphics | Read `IPresentationWorld`, set transforms, drive Animator |
| +20 | `MatchCameraRig` | Camera | Follow after views moved |
| +30 | `MatchHud` | UI | Update after camera (screen-space markers) |
| LateUpdate | `CrowdRenderer`, banner/ads shaders | Graphics | GPU-fed instances |

`QualityGovernor` (Platform) runs once per second on its own timer; it never runs inside the frame's critical path.

---

## 4. Test assembly dependencies

```mermaid
flowchart LR
    TS["Tests.Simulation"] --> SIM["Simulation"]
    TS --> BALL["BallPhysics"]
    TS --> AI["FootballAI"]
    TS --> CTL["Controls"]
    TN["Tests.Networking"] --> NET["Networking"]
    TP["Tests.PlayMode"] --> GAME["Game + views"]
    TE["Tests.Editor"] --> TOOLS["Tools"]
```

No test assembly is referenced by a runtime assembly. Test assemblies are excluded from player builds automatically by their asmdef `includePlatforms: [Editor]` (EditMode) and by the `Test Assemblies` flag.

---

## 5. External package dependencies (verified 2027-01-02 against the Unity registry)

| Package | Pin | Minimum Unity | Used by | Notes |
|---|---|---|---|---|
| `com.unity.netcode.gameobjects` | **2.14.0** | 6000.0 | Networking | declares `com.unity.transport` 2.6.0 |
| `com.unity.transport` | **2.6.0** (evaluate 2.7.5) | 2022.3 | Networking | 2.7.5 is the latest 2.x (2026-11-06); adopt only after the network spike |
| `com.unity.inputsystem` | **1.20.2** | 6000.0 | Input, UI | on-screen controls |
| `com.unity.animation.rigging` | **1.4.1** | 6000.0 | Character | TwoBoneIK, MultiAim, Damped Transform |
| `com.unity.multiplayer.tools` | **2.2.13** | 6000.0 | dev only | Network Simulator presets (latency/jitter/loss) |
| `com.unity.multiplayer.playmode` | **2.0.2** | 6000.3 | dev only | virtual clients in the Editor |
| `com.unity.mathematics` | **1.3.3** | 2021.3 | Contracts, Simulation | `float3`/`quaternion` |
| `com.unity.test-framework` | **1.4.6** | 2019.4 | tests | |
| `com.unity.formats.fbx` | **5.1.7** | — | dev only | FBX import/export settings |
| URP, Shader Graph, uGUI | *bundled with the editor* | — | Graphics, UI | versions are fixed by the editor pin; verify at project creation |
| Cinemachine, Addressables, Entities, Burst (direct) | **not used** | — | — | see ADR-006/007 |

Source and verification method: [reference/ENVIRONMENT_AND_PACKAGE_AUDIT](reference/ENVIRONMENT_AND_PACKAGE_AUDIT.md).

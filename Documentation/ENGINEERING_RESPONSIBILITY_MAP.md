# Engineering Responsibility Map — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Purpose** | The implementation specification for every engineering layer, the order in which they work, and the prompt template future engineers must receive. |
| **Reading order for every engineer** | 1. [MASTER_ARCHITECTURE](MASTER_ARCHITECTURE.md) · 2. [SHARED_DATA_CONTRACTS](SHARED_DATA_CONTRACTS.md) · 3. [SYSTEM_DEPENDENCIES](SYSTEM_DEPENDENCIES.md) · 4. [PROJECT_STRUCTURE](PROJECT_STRUCTURE.md) · 5. [INTEGRATION_RULES](INTEGRATION_RULES.md) · 6. your layer's domain document (column "Domain docs") · 7. [PROJECT_STATUS](PROJECT_STATUS.md) |

---

## 0. How the layers fit together

```mermaid
flowchart TB
    L1["Layer 1<br/>Chief Architect"] -.-> L2["Layer 2<br/>Core Game & Match Engine"]
    L2 --> L5["Layer 5<br/>Football Physics"]
    L2 --> L7["Layer 7<br/>Football Intelligence & Tactical AI"]
    L2 --> L8["Layer 8<br/>Networking & Multiplayer"]
    L8 --> L6["Layer 6<br/>Gameplay & Control"]
    L2 --> L3["Layer 3<br/>3D Graphics & Environment"]
    L3 --> L4["Layer 4<br/>Character & Animation"]
    L4 --> L9["Layer 9<br/>Camera, Audio & Presentation"]
    L6 --> L10["Layer 10<br/>UI/UX & Mobile Interaction"]
    L9 --> L10
    L10 --> L11["Layer 11<br/>Performance & Android"]
    L11 --> L12["Layer 12<br/>QA, Integration & Security"]
```

The arrows show the **recommended work order** (who needs whose output first). Layers 5, 7 and 8 can start in parallel once Layer 2's interfaces exist; Layers 3, 4, 9, 10 can start in parallel once `IPresentationWorld` and `IMatchEventBus` exist. **Every layer creates its files only inside its own assembly folder(s).**

### Mandatory pre-flight (every engineer, every session)

1. Read the documents above; confirm you are working on the current `PROJECT_STATUS`.
2. Run the architecture tests (`HighGraphicFootball.Tests.Editor`) and the contract check (`Tools/ContractCompile/check.sh`) before changing anything; record the result.
3. Confirm that every type you need exists in `HighGraphicFootball.Contracts`. If not, file a contract change request (SHARED_DATA_CONTRACTS §8) **before** writing code.
4. Confirm the dependency you need is allowed in SYSTEM_DEPENDENCIES §1.1. If not, report the conflict.
5. Implement only inside your layer's folders; follow naming rules; no `Manager`/`Helper`/`Util` classes.
6. Write the tests listed for your layer; run them; paste real output in your report.
7. Update `PROJECT_STATUS.md` (built / verified with evidence / unverified / open questions) and any document whose contract you touched.
8. **Never** claim completion without evidence. A feature that exists but is untested is "implemented, unverified".

### Conflict protocol

If the architecture blocks you, do **not** work around it with a private copy of a type, a forbidden reference, or a `#if`. Write a "Conflict" entry in `PROJECT_STATUS.md` (what you needed, why, the smallest change that would unblock you) and continue with other work. Layer 1 resolves it via DECISIONS.

---

## 1. Standard engineer prompt template

Future prompts are generated from this template so every layer receives compatible instructions.

> **ROLE:** Layer N — <name> Engineer for High Graphic Football (3D mobile football, Unity 6000.3 LTS, C#, host-authoritative local multiplayer).
> **FIRST:** Read, in order: `Documentation/MASTER_ARCHITECTURE.md`, `SHARED_DATA_CONTRACTS.md`, `SYSTEM_DEPENDENCIES.md`, `PROJECT_STRUCTURE.md`, `INTEGRATION_RULES.md`, then `<domain docs>` and `PROJECT_STATUS.md`. Follow the mandatory pre-flight in `ENGINEERING_RESPONSIBILITY_MAP.md §0`.
> **YOUR SCOPE:** <folders/assemblies>. You may read any assembly but may reference only those listed for your assembly in SYSTEM_DEPENDENCIES §1.1.
> **INPUTS YOU CAN RELY ON:** <list>. **OUTPUTS YOU MUST DELIVER:** <list>.
> **BINDING CONTRACTS:** <interfaces and types>. If something is missing, file a contract change request; never fork a contract.
> **TESTS:** <list>. Run them and report real output.
> **DONE MEANS:** <completion criteria> and `PROJECT_STATUS.md` updated with evidence.
> **FORBIDDEN:** modifying other layers' interfaces without a documented change; destroying working functionality; placeholder implementations presented as complete; claiming tests passed without running them; making internet a requirement; adding packages not in SYSTEM_DEPENDENCIES §5.

---

## 2. Layer 2 — Core Game & Match Engine Engineer

| | |
|---|---|
| **Purpose** | Build the engine-free match simulation (`HighGraphicFootball.Simulation`), the match lifecycle (`MatchRuntime`, `SimRunner`) and the rules; integrate Layers 5 and 7 through their interfaces. |
| **Dependencies** | Contracts (given). Uses `IBallPhysics` (Layer 5) and `IAiBrain` (Layer 7) through interfaces only; until those exist, uses the test doubles in `Tests.Simulation` (marked as doubles). |
| **Required inputs** | `MatchConfiguration`, `FormationData`, `PlayerDefinition` data; `PlayerInput` from `IInputSource`s; `FootballActionSpec` and `MovementParameters` data assets. |
| **Expected outputs** | `MatchWorld`, `SimRunner` (+ `SimRunnerBehaviour` in Game), all systems in PROJECT_STRUCTURE §1 (`MovementSystem`, `PossessionSystem`, `ActionSystem`, `TackleSystem`, `RulesSystem`, `RefereeSystem`, `SetPieceDirector`, `MatchClock`, `StatisticsSystem`, `AnimationStateBuilder`, `ReplayRecorder/Player`), `MatchWorld : IPresentationWorld`, `MatchEventBus`, `GameApp`/`AppFlow`/`GameServices`/`MatchRuntime` (with every layer's `IServiceInstaller` hook). |
| **Shared interfaces** | Implements `IPresentationWorld` (host), `IBallCollisionWorld`, `IMatchEventBus`; consumes `IInputSource`, `IBallPhysics`, `IAiBrain`. |
| **Integration** | Registers services via `GameServices`; `MatchRuntime` constructs the world from `MatchConfiguration` only; exposes `MatchWorld.Tick` to Networking's snapshot sender; provides `MovementSystem.StepPlayer` for client prediction. |
| **Testing** | FOOTBALL_SIMULATION §10 in `HighGraphicFootball.Tests.Simulation`; determinism hash test; zero-allocation test; 10-minute AI-vs-AI soak. |
| **Completion** | FOOTBALL_SIMULATION §11; headless match runs to `FullTime`; all tests green in CI. |

**First milestone (M1–M2):** Unity project created with the pinned manifest; all asmdefs from SYSTEM_DEPENDENCIES present (empty); contracts compile in Unity; `SimRunnerBehaviour` drives a headless `MatchWorld` with 22 players moving and a basic ball; kick-off → goal → kick-off loop; tests running in EditMode.

## 3. Layer 3 — 3D Graphics & Environment Engineer

| | |
|---|---|
| **Purpose** | Scalable, high-quality rendering: stadium, pitch, goals/nets, crowd, lighting, weather, LOD, quality tiers, asset pipeline from Blender. |
| **Dependencies** | Contracts (`IDeviceStatus`, `DeviceTier`), URP. Consumes `IPresentationWorld` for ball/player positions (crowd focus, decals). |
| **Required inputs** | Art sources (Blender), `QualityTier` assets, lighting scene list, `MatchConfiguration.TimeOfDay/Weather`. |
| **Expected outputs** | `StadiumRenderer`, `PitchRenderer`, `PitchDecalDriver`, `CrowdRenderer`/`CrowdAnimator`, `StadiumLighting`, `WeatherEffects`, `BallTrail`, `QualityPreset`/`QualitySettingsApplier`, `GraphicsInstaller`, lighting scenes, export preset script, asset validators. |
| **Shared interfaces** | Reads `IPresentationWorld`, `MatchEvent`s (`GoalScored`, `ShotOffTarget` for crowd/decal reactions), `IDeviceStatus`. Exposes nothing to gameplay. |
| **Integration** | Reacts to `DeviceTier` changes from `QualityGovernor` (Layer 11) through `IDeviceStatus`; all settings applied via URP assets per tier. |
| **Testing** | Asset validators (CI); PlayMode test that each tier applies; visual review checklist on device; GPU frame-time measurements. |
| **Completion** | GRAPHICS_PIPELINE §7. |

## 4. Layer 4 — Character & Animation Engineer

| | |
|---|---|
| **Purpose** | Detailed footballers, kits, materials, rigs, locomotion and action animation driven by `PlayerAnimationState`. |
| **Dependencies** | Contracts, Animation Rigging, URP. Consumes `FootballActionSpec` (Layer 2) for clip hashes/timing. |
| **Required inputs** | `PlayerAnimationState`, `PlayerState` positions/facing, `PlayerIdentity` (kit number, definition), `TeamDefinition` colours. |
| **Expected outputs** | `Footballer`, `FootballerView`, `PlayerAnimatorDriver`, `KitMaterialApplier`, `FootIkSolver`, `LookAtDriver`, `FootballerLod`, Animator controller + clips, prefab `Footballer.prefab`. |
| **Shared interfaces** | `IPresentationWorld` (read), `FootballActionSpec.AnimationClipHash`. |
| **Integration** | Instantiated by `MatchRuntime` from prefab pool; never moves itself; `LOD` switching must not change the simulation. |
| **Testing** | PlayMode: 22 views bind to ids; animation state matches `PlayerLocomotionState` within one frame; clip hashes resolve; no missing clips for any `PlayerActionState`. |
| **Completion** | GRAPHICS_PIPELINE §2 and §7; no foot sliding at jog/run/sprint (reviewed on device). |

## 5. Layer 5 — Football Physics Engineer

| | |
|---|---|
| **Purpose** | Realistic football flight, bounce, roll, spin, collisions; the kick solver. |
| **Dependencies** | Contracts only. |
| **Required inputs** | `BallState`, `BallInput`, `BallEnvironment`, `IBallCollisionWorld`, `BallPhysicsSettings` data asset. |
| **Expected outputs** | `FootballBallPhysics : IBallPhysics`, `KickSolver`, sweep tests; `BallView`-independent pure code. |
| **Shared interfaces** | Implements `IBallPhysics`. |
| **Integration** | Called by `MatchWorld` 4× per tick; allocation-free; no `UnityEngine.Physics`. |
| **Testing** | FOOTBALL_SIMULATION §5 table; 40 m/s post collision; net containment; Magnus sign; drag; tunables within ranges. |
| **Completion** | All tests pass; constants moved into a data asset; behaviour reviewed in-engine via a debug launcher (with Layer 2). |

## 6. Layer 6 — Gameplay & Control Engineer

| | |
|---|---|
| **Purpose** | eFootball-inspired responsive controls: input mapping, aim assist, charge, buffering, switching logic, skill moves; the human `IInputSource`. |
| **Dependencies** | Contracts, Simulation (reads `IPresentationWorld`), Input System (via `HighGraphicFootball.Input`). |
| **Required inputs** | Raw input actions (stick, buttons), camera yaw (from `MatchCameraRig` via `GameServices`), `ControlLayout`, `SkillMoveTable`. |
| **Expected outputs** | `ControlSchemeRunner`, `CameraRelativeMapping`, `AimAssist`, `ActionBuffer`, `PlayerSwitching`, `HumanInputSource : IInputSource`, `InputActionsAdapter`, `InputSampler`, `GamepadRumble`, the Input Actions asset. |
| **Shared interfaces** | Implements `IInputSource`; produces `PlayerInput` and `ControllerCommand` (via Networking). |
| **Integration** | Runs on both host and client identically (pure mapping); camera yaw is an input so the control layer stays engine-free. |
| **Testing** | MOBILE_CONTROLS §7; latching at 30 FPS; charge/buffer/aim tests; latency measurement on device. |
| **Completion** | MOBILE_CONTROLS §7. |

## 7. Layer 7 — Football Intelligence & Tactical AI Engineer

| | |
|---|---|
| **Purpose** | Intelligent teammates and opponents: perception, decisions, positioning, formations, goalkeeper intelligence; coordinated team behaviour. |
| **Dependencies** | Contracts, Simulation (reads `IPresentationWorld`); `FormationData`, `AiParameters` data. |
| **Required inputs** | `TacticalInstructions`, `FormationData`, `AiDifficulty`, world state, host hints (receiver of a through pass). |
| **Expected outputs** | `TacticalBrain : IAiBrain`, `DecisionScorer`, `FormationPositioning`, `GoalkeeperBrain`, `AiSteering` (→ `PlayerInput`), `AiParameters` assets, `FootballAIInstaller`. |
| **Shared interfaces** | Implements `IAiBrain`; outputs `AiDecision` → `PlayerInput`. |
| **Integration** | Called by Simulation at 10 Hz (staggered) and 10 Hz for positions; never writes world state; CPU budget ≤ 1 ms per tick amortised. |
| **Testing** | FOOTBALL_SIMULATION §7/§10 (AI soak, statistics bands, GK saves); decision unit tests with fixed world snapshots. |
| **Completion** | 10-minute AI-vs-AI match with plausible statistics on every `AiDifficulty`; CPU budget met (measured). |

## 8. Layer 8 — Networking & Multiplayer Engineer

| | |
|---|---|
| **Purpose** | Host-authoritative local Wi-Fi multiplayer: session, approval, discovery, snapshots, inputs, prediction, interpolation, reconciliation, reconnection. |
| **Dependencies** | Contracts, Simulation (`MovementSystem.StepPlayer`), NGO 2.14.0 + Unity Transport; `IHotspotController` obtained from `GameServices` (implemented by Layer 11). |
| **Required inputs** | `MatchWorld` (host), `PlayerInput` (client), NGO connection callbacks, `IHotspotController` (Layer 11). |
| **Expected outputs** | Everything in MULTIPLAYER_ARCHITECTURE §11; `ClientWorld : IPresentationWorld`; `NetworkingInstaller`. |
| **Shared interfaces** | Produces/consumes `NetworkSnapshot`, `InputBatch`, `MatchEventBatch`, `ControllerCommand`, join/reconnect messages; implements `IPresentationWorld` (client). |
| **Integration** | Script Execution Order −50; NGO used only for transport/session; messages routed by `NetMessageRouter`; never sends NGO `NetworkVariable`/`NetworkTransform` state. |
| **Testing** | MULTIPLAYER_ARCHITECTURE §10; device matrix; compatibility matrix §9.3 filled with measurements. |
| **Completion** | Two phones play a 10-minute match over a real hotspot with reconnect after Wi-Fi toggle; all tests green; matrix complete. |

## 9. Layer 9 — Camera, Audio & Presentation Engineer

| | |
|---|---|
| **Purpose** | Broadcast-style cameras, replays, stadium audio, commentary hooks, match presentation (kick-off, goals, half-time, full-time). |
| **Dependencies** | Contracts, Character, Graphics (lighting scenes), Audio. |
| **Required inputs** | `IPresentationWorld`, `MatchEvent`s, `ReplayPlayer` (Layer 2), `CameraMode`, audio assets. |
| **Expected outputs** | `MatchCameraRig`, `BroadcastCamera`, `DynamicCamera`, `ReplayCamera`, `CameraShake`, `MatchAudioDirector`, `CrowdAudioDriver`, `KickSoundMapper`, `CommentaryHooks`, `ReplayDirector`, `GoalCelebrationDirector`, `MatchPresentationDirector`, `SceneTransition`, `PresentationInstaller`. |
| **Shared interfaces** | Reads `IPresentationWorld`; subscribes `IMatchEventBus`; exposes camera yaw to Controls via `GameServices`. |
| **Integration** | Camera after views (+20), never alters gameplay; replay uses recorded states through `IPresentationWorld`. |
| **Testing** | PlayMode camera tests (follow lag, zoom); audio voice-count test; replay plays back identical states; presentation director reacts to every `MatchEventId` with a defined behaviour. |
| **Completion** | All `MatchEventId`s handled; replays and cinematics reviewed on device; no frame over budget from presentation. |

## 10. Layer 10 — UI/UX & Mobile Interaction Engineer

| | |
|---|---|
| **Purpose** | HUD, menus, lobby, touch controls, results, settings, accessibility; polished mobile UX. |
| **Dependencies** | Contracts, Input (on-screen controls), uGUI. Reads `IPresentationWorld`, `MatchEvent`s, `MatchStatistics`. |
| **Required inputs** | Screen flow from `AppFlow`, lobby settings, `ControlLayout`, network status (via Networking's public API through `GameServices`). |
| **Expected outputs** | `MatchHud`, screens (`MainMenuScreen`, `LobbyScreen`, `ResultsScreen`, `HostScreen`, `JoinScreen`, `ManualIpDialog`), `TouchJoystick`, `TouchButton`, `TouchControlLayout`, widgets (`IndicatorWidget`, `PlayerMarker`, `RadarWidget`), `UiInstaller`. |
| **Shared interfaces** | Consumes only; writes nothing to simulation. |
| **Integration** | UI at +30; HUD updates gated by change; touch widgets are Input System `OnscreenControl`s feeding Layer 6. |
| **Testing** | PlayMode screen-flow tests; layout persistence; touch target sizes validated by a test; device review for mistouches. |
| **Completion** | Every screen in MASTER_ARCHITECTURE §5 exists and is navigable; accessibility options present; MOBILE_CONTROLS §6 met. |

## 11. Layer 11 — Performance & Android Engineer

| | |
|---|---|
| **Purpose** | Device tiering, quality governor, thermal scaling, memory, profiling markers, Android build pipeline and the hotspot native bridge. |
| **Dependencies** | Contracts (`IDeviceStatus`, implements `IHotspotController`), Graphics (apply presets), Android SDK/NDK via Unity. Layer 8 consumes the hotspot controller through `GameServices`; no assembly reference in either direction. |
| **Required inputs** | Device database, `QualityTier` assets, thermal/battery APIs, Android manifest fragments. |
| **Expected outputs** | `DeviceTierDetector`, `QualityGovernor : IDeviceStatus`, `ThermalMonitor`, `MemoryMonitor`, `ProfilingMarkers`, `AndroidHotspotBridge` (+ Kotlin plugin `Tools/Android`), `AndroidPermissionPrompt`, `PlatformInstaller`, build scripts in `Tools/Build`. |
| **Shared interfaces** | Implements `IDeviceStatus`, `IHotspotController`. |
| **Integration** | Governor runs on its own 1 s timer; never in frame path; applies presets through Layer 3's `QualitySettingsApplier`. |
| **Testing** | Governor step logic unit tests; device matrix measurements per PERFORMANCE_STRATEGY §5; APK build reproducibility. |
| **Completion** | PERFORMANCE_STRATEGY §7. |

## 12. Layer 12 — QA, Integration & Security Engineer

| | |
|---|---|
| **Purpose** | Integration of all layers, automated test suites, architecture enforcement, device QA, security hardening, release checklist. |
| **Dependencies** | All assemblies (read); Unity Test Framework; CI. |
| **Required inputs** | Every layer's completion criteria; threat model (INTEGRATION_RULES §6). |
| **Expected outputs** | `HighGraphicFootball.Tests.Editor` architecture tests, `HighGraphicFootball.Tests.PlayMode` integration scenarios, CI pipelines, device test scripts, security review report, release checklist, traceability matrix (requirement → test). |
| **Shared interfaces** | None produced; verifies every contract and rule. |
| **Integration** | Runs last and continuously; may block merges; may not modify runtime code except through the owning layer. |
| **Testing** | INTEGRATION_RULES §5; full regression before each milestone. |
| **Completion** | All milestone exit criteria in ENGINEERING_ROADMAP met with evidence; zero open critical defects; security checklist signed. |

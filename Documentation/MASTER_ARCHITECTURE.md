# Master Architecture — High Graphic Football

| | |
|---|---|
| **Document status** | v1.0 — proposed by Layer 1 (Chief Architect), awaiting review |
| **Date** | 2027-01-02 |
| **Audience** | Every engineering layer (2–12). Read this before touching any script. |
| **Related** | [SYSTEM_DEPENDENCIES](SYSTEM_DEPENDENCIES.md) · [SHARED_DATA_CONTRACTS](SHARED_DATA_CONTRACTS.md) · [PROJECT_STRUCTURE](PROJECT_STRUCTURE.md) · [DECISIONS](DECISIONS.md) |

---

## 1. What we are building

A realistic 3D 11v11 football simulation for Android, in the spirit of eFootball: 22 independently simulated footballers, console-inspired presentation, responsive touch controls, and **local Wi-Fi hotspot multiplayer with no internet**. Player A (host phone) controls Team A, Player B (client phone) controls Team B; each controls one selected footballer at a time and tactical AI controls the other ten. The architecture must scale to **22 human players, one footballer each**, without a rewrite.

Everything below is binding. Where a document says *MUST*, it is an integration contract. Where it says *should*, a layer may deviate after recording the reason in [DECISIONS](DECISIONS.md).

---

## 2. The ten architectural rules

1. **One authority.** The host device simulates the match. Rendering, animation, UI and client code never produce goals, possession, fouls or results.
2. **Simulation is data, not GameObjects.** The match is a pure C# world of structs (`MatchWorld`). GameObjects are *views* bound to that data and can be destroyed and recreated freely.
3. **Contracts are shared, never copied.** Every cross-layer type lives in `HighGraphicFootball.Contracts`. A layer that needs a new shared type adds it there through the change protocol — it does not declare a private look-alike.
4. **Dependencies point one way.** `Contracts ← Simulation ← Networking/AI/Controls ← Game`; views read Contracts interfaces only. `HighGraphicFootball.Game` is the only assembly allowed to reference everything.
5. **Fixed tick, decoupled render.** The match advances in fixed 60 Hz ticks. Frame rate never changes gameplay. Views interpolate.
6. **One control contract.** Humans and AI both produce `PlayerInput`. The simulation does not know or care who produced it.
7. **Events announce; they do not mutate.** `MatchEvent`s tell presentation what already happened. Handlers never write simulation state.
8. **Rendering never feeds back into physics.** Animator, camera, VFX and UI are downstream consumers. Root motion never moves a footballer.
9. **No internet, ever, for a local match.** All multiplayer traffic is UDP on the hotspot LAN. The `INTERNET` permission exists only because Android requires it for any socket.
10. **Measure, then claim.** No performance, latency or compatibility target is "met" until it is measured on real hardware and recorded in [PROJECT_STATUS](PROJECT_STATUS.md).

---

## 3. System overview

```mermaid
flowchart TB
    subgraph HOST["Host phone (Player A) — authoritative"]
        IN["HighGraphicFootball.Input<br/>touch + gamepad"] --> CTL["HighGraphicFootball.Controls<br/>intent → PlayerInput"]
        CTL --> SIM["HighGraphicFootball.Simulation<br/>MatchWorld · 60 Hz tick"]
        AI["HighGraphicFootball.FootballAI<br/>decisions → PlayerInput"] --> SIM
        SIM --> BP["HighGraphicFootball.BallPhysics<br/>240 Hz ball step"]
        NET["HighGraphicFootball.Networking<br/>session · snapshots · discovery"]
        SIM -- "NetworkSnapshot 20 Hz<br/>MatchEvents (reliable)" --> NET
        NET -- "validated PlayerInput (Player B)" --> SIM
    end
    NET <-- "UDP over hotspot LAN<br/>inputs 60 Hz · snapshots 20 Hz · pings" --> CNET
    subgraph CLIENT["Client phone (Player B) — predicts its own footballer only"]
        CNET["HighGraphicFootball.Networking<br/>input send · reconciliation"] --> CSIM["HighGraphicFootball.Simulation<br/>prediction + interpolated world"]
        CIN["HighGraphicFootball.Input"] --> CCTL["HighGraphicFootball.Controls"] --> CSIM
    end
    SIM --> PW1["IPresentationWorld"]
    CSIM --> PW2["IPresentationWorld"]
    PW1 --> VIEW["Views: Character · Graphics · Camera · Audio · UI"]
    PW2 --> VIEW
```

The view stack is identical on both devices and always reads an `IPresentationWorld`. On the host that is the authoritative world; on the client it is a merged world (predicted local footballer, interpolated everyone else). Views cannot tell the difference, which is what keeps presentation code single-sourced.

### 3.1 The 18 required systems and their owners

| # | System (brief) | Assembly / primary types | Owner layer |
|---|---|---|---|
| A | Core game lifecycle | `HighGraphicFootball.Game`: `GameApp`, `AppFlow`, `MatchRuntime` | 2 |
| B | Match simulation | `HighGraphicFootball.Simulation`: `MatchWorld`, `SimRunner`, `SimulationPipeline` | 2 |
| C | Footballer entity management | `MatchWorld.Players[22]` (`PlayerIdentity` + `PlayerState`); views bind via `FootballerView` | 2 (data) / 4 (view) |
| D | Player movement | `HighGraphicFootball.Simulation`: `MovementSystem` (pure) | 2 |
| E | Animation state management | `AnimationStateBuilder` (pure, Simulation) → `PlayerAnimatorDriver` (Character) | 2 (state) / 4 (playback) |
| F | Ball physics | `HighGraphicFootball.BallPhysics`: `FootballBallPhysics : IBallPhysics` | 5 |
| G | Passing and shooting | `ActionSystem` + `KickSolver` (Simulation) with `FootballActionSpec` data | 2 (resolution) / 6 (intent & feel) |
| H | Dribbling and tackling | `PossessionSystem`, `TackleSystem` (Simulation) | 2 |
| I | Football intelligence | `HighGraphicFootball.FootballAI`: `TacticalBrain : IAiBrain`, `DecisionScorer`, `AiSteering` | 7 |
| J | Tactical positioning | `HighGraphicFootball.FootballAI`: `FormationPositioning`, `TeamShape` | 7 |
| K | Stadium rendering | `HighGraphicFootball.Graphics`: `StadiumRenderer`, `CrowdRenderer`, `PitchRenderer` | 3 |
| L | Camera system | `HighGraphicFootball.Camera`: `MatchCameraRig`, `ReplayCamera` | 9 |
| M | Mobile control system | `HighGraphicFootball.Controls` + `HighGraphicFootball.Input` + `HighGraphicFootball.UI` (touch widgets) | 6 (logic) / 10 (UI) |
| N | Multiplayer synchronization | `HighGraphicFootball.Networking`: `NetSession`, `SnapshotBuffer`, `InputSender`, `PredictionReconciler`, `DiscoveryBeacon` | 8 |
| O | Match rules | `HighGraphicFootball.Simulation`: `RulesSystem`, `RefereeSystem`, `SetPieceDirector` | 2 |
| P | Audio and presentation | `HighGraphicFootball.Audio`, `HighGraphicFootball.Presentation` (replay, cinematics, commentary) | 9 |
| Q | User interface | `HighGraphicFootball.UI` | 10 |
| R | Device performance management | `HighGraphicFootball.Platform`: `DeviceTierDetector`, `QualityGovernor`, `ThermalMonitor`, Android bridge | 11 |

---

## 4. Layered architecture

### 4.1 Assembly stack

```mermaid
flowchart TB
    G["HighGraphicFootball.Game<br/>(composition root)"]
    subgraph VIEWS["Presentation layer — may read Contracts only"]
        UI["HighGraphicFootball.UI"]
        PRES["HighGraphicFootball.Presentation"]
        CAM["HighGraphicFootball.Camera"]
        AUD["HighGraphicFootball.Audio"]
        CHR["HighGraphicFootball.Character"]
        GFX["HighGraphicFootball.Graphics"]
    end
    subgraph SERVICES["Service layer"]
        PLAT["HighGraphicFootball.Platform"]
        NET["HighGraphicFootball.Networking"]
        INP["HighGraphicFootball.Input"]
    end
    subgraph PURE["Pure simulation layer — engine-free, unit-testable with dotnet"]
        CTL["HighGraphicFootball.Controls"]
        AIC["HighGraphicFootball.FootballAI"]
        SIM["HighGraphicFootball.Simulation"]
        BALL["HighGraphicFootball.BallPhysics"]
    end
    CON["HighGraphicFootball.Contracts<br/>IDs · states · inputs · wire formats · events · interfaces"]
    G --> VIEWS
    G --> SERVICES
    G --> PURE
    VIEWS --> CON
    SERVICES --> CON
    PURE --> CON
    NET --> SIM
    AIC --> SIM
    CTL --> SIM
    SIM --> BALL
    INP --> CTL
    PRES --> CHR
    PRES --> CAM
    PRES --> AUD
    UI --> INP
    PLAT --> GFX
```

Rules the dependency graph enforces:

- **Pure layer** (`Contracts`, `BallPhysics`, `Simulation`, `FootballAI`, `Controls`) has **no `UnityEngine` reference** (asmdef `noEngineReferences: true`) except that `Networking` references `Unity.Netcode.Runtime` and `Unity.Transport`. This is what lets the whole match run in EditMode tests and under plain `dotnet`.
- **Views never reference `Simulation`, `Networking` or each other's internals** (Presentation may orchestrate Character/Camera/Audio).
- **`Game` is the only assembly that sees both sides.** It builds the object graph per match and tears it down afterwards.
- **No static mutable state** outside `GameServices` (the service registry in `Game`). Every per-match object is created by `MatchRuntime` and released when the match ends.

### 4.2 Authority and data flow per frame

```mermaid
sequenceDiagram
    participant I as HighGraphicFootball.Input
    participant C as HighGraphicFootball.Controls
    participant N as Networking
    participant S as SimRunner / MatchWorld
    participant V as Views (Character, Camera, UI)
    I->>C: latch buttons, sample stick, map to world axes
    N->>S: (client) apply snapshots, reconcile prediction
    C->>S: PlayerInput for the next tick
    S->>S: accumulate time, run 0..4 ticks of 1/60 s
    S->>S: per tick: inputs → movement → ball → rules → events
    S->>N: (host) build snapshot every 3rd tick
    S->>V: IPresentationWorld + interpolation alpha
    V->>V: set transforms, drive Animator, camera, HUD
```

Script Execution Order is fixed so this ordering is deterministic: `Networking −50`, `Controls −40`, `SimRunner −30`, views `0`, `Camera +20`, `UI +30`.

---

## 5. Core game lifecycle

```mermaid
stateDiagram-v2
    [*] --> Boot
    Boot --> MainMenu: config + device tier ready
    MainMenu --> Lobby: Exhibition / Local multiplayer
    Lobby --> MatchLoading: MatchConfiguration agreed
    MatchLoading --> PreMatch: stadium + views bound
    PreMatch --> InPlay: kick-off
    InPlay --> Results: FullTime
    InPlay --> Abandoned: host quit / fatal error
    Results --> MainMenu
    Abandoned --> MainMenu
```

- `GameApp` (persistent, `DontDestroyOnLoad`) owns `AppFlow`, `GameServices` and the scene loader. It is the only object with a lifetime longer than a scene.
- `MatchRuntime` is created by `AppFlow` on entering `MatchLoading` and **disposed** on leaving `Results`. It owns: `MatchWorld` (host/single player) or `ClientWorld` (client), `SimRunner`, `NetSession` (multiplayer only), `IPresentationWorld`, `ReplayRecorder`, the event bus and the view bindings.
- Scene flow uses one persistent scene (`Boot`) plus one active scene at a time. Match scenes (`Stadium_*`) contain only static stadium content and spawn markers; the 22 footballers and the ball are instantiated from prefabs by `MatchRuntime` and pooled across restarts (never destroyed mid-match).
- Pausing is a `MatchPhase` (`Paused`) on the host, replicated like any other state. In a networked match, pause requires the host's consent (friendly rule: auto-pause only for reconnection).

---

## 6. Simulation model

**World.** `MatchWorld` holds plain arrays: `PlayerState[22]`, `PlayerIdentity[22]`, `TeamState[2]`, `BallState`, `MatchState`, `MatchStatistics`, plus the per-tick `PlayerInput[22]` and a seeded `System.Random`-equivalent (`SimRandom`, xorshift) so a match is reproducible from `MatchConfiguration.Seed` + inputs on one platform. Determinism across CPU architectures is *not* required (see §9) and must not be relied upon.

**Tick.** `SimRunner` runs an accumulator: every `TickInterval` (1/60 s) it calls `MatchWorld.Tick()`; at most `MaxCatchUpTicksPerFrame` ticks run per frame, after which leftover time is discarded. The pipeline order inside one tick is fixed:

| Step | System | Reads | Writes |
|---|---|---|---|
| 1 | `InputGatherer` | `IInputSource`s (human + AI), host input buffers | `PlayerInput[22]` for this tick |
| 2 | `AiScheduler` (every 6th tick, staggered) | `IAiBrain` | AI `PlayerInput` cache |
| 3 | `MovementSystem` | `PlayerState`, `PlayerInput`, stamina, action locks | position, velocity, facing, locomotion, stamina |
| 4 | `PossessionSystem` | positions, ball | `BallState.Possession/Owner`, dribble touches |
| 5 | `ActionSystem` | `PlayerInput.Pressed`, possession, `FootballActionSpec` | action state, scheduled kicks, tackles |
| 6 | `BallPhysics` (4 sub-steps) | `BallState`, colliders, goals | `BallState` |
| 7 | `RulesSystem` / `RefereeSystem` | ball, players, last touch | phase changes, restarts, offside, fouls, goals → events |
| 8 | `MatchClock` | phase | clock, added time, period changes |
| 9 | `StatisticsSystem` | events | `MatchStatistics` |
| 10 | `AnimationStateBuilder` | `PlayerState` | `PlayerAnimationState[22]` |
| 11 | `ReplayRecorder` | everything | ring buffer of ticks |

Every step is a pure function of `(world, inputs, tick)` apart from the seeded RNG. Full specification: [FOOTBALL_SIMULATION](FOOTBALL_SIMULATION.md).

**Client prediction.** A client runs the same `MovementSystem.StepPlayer` for its own controlled footballer each tick and re-runs it after each authoritative snapshot (reconciliation). Everything else on a client is interpolation of snapshots. See [MULTIPLAYER_ARCHITECTURE](MULTIPLAYER_ARCHITECTURE.md).

---

## 7. Units, coordinates and time (binding)

| Item | Convention |
|---|---|
| Length | metres (1 Unity unit = 1 m) |
| Time | seconds; simulation time is the integer `Tick` (60 Hz) |
| Angles | radians internally; degrees only on inspector-facing fields (`[SerializeField]`, suffix `Degrees`) |
| Axes | Unity left-handed, **Y up**. Pitch centre at origin. **+Z = direction Team A (Home) attacks in the first period**; teams swap `AttackDirection` at half time. X runs across the pitch. |
| Pitch | 105 × 68 m; goal line at z = ±52.5, touchline at x = ±34 |
| Yaw | `atan2(dir.x, dir.z)`; 0 faces +Z, +π/2 faces +X |
| `PlayerInput.Move` | **world-space** (X, Z). Camera-relative conversion happens in `HighGraphicFootball.Controls` before the struct is built |
| Clocks | `MatchState.ClockSeconds` = real seconds played in the period; displayed minutes = `ClockSeconds × MatchRules.ClockScale / 60` (default scale 9 → a 5-minute half displays 45:00) |

---

## 8. Tick policy summary (constants live in `SimConstants`)

| Rate | Value | Notes |
|---|---|---|
| Simulation tick | 60 Hz | all footballer logic, rules, clock |
| Ball physics sub-step | 240 Hz (4 per tick) | sweeps prevent tunnelling through posts |
| AI decisions | 10 Hz per footballer, staggered | 3–4 footballers per tick |
| Tactical positioning | 10 Hz | formation home positions |
| Snapshots (host → client) | 20 Hz default, 10–30 allowed | 583 bytes full state (measured, see contracts doc) |
| Inputs (client → host) | 60 Hz, 3-tick redundancy | 44 bytes per datagram |
| Ping / RTT | 5 Hz | drives adaptive interpolation delay |
| Discovery beacon | 2 Hz | UDP broadcast |
| NGO `NetworkTickSystem` | default (30 Hz) | **not used** for gameplay; our messages carry their own ticks |

---

## 9. Key technical decisions (summary)

| Decision | Choice | Why | ADR |
|---|---|---|---|
| Engine | Unity 6000.3 LTS + Netcode for GameObjects 2.14.0 | Mature, verified package line; NGO 3.x is 3 months old and pulls in Netcode for Entities | ADR-001 |
| Match physics | Custom pure C# (no PhysX authority) | Identical host/client code paths make prediction possible; tunable football feel | ADR-002 |
| Netcode role | NGO for session/approval/messaging only; custom snapshots, prediction, interpolation | NGO documents that it has no full prediction/reconciliation | ADR-003 |
| Prediction scope | Own footballer (+ ball while in possession); interpolate the rest | Sufficient for responsive controls at hotspot latencies (≤ 30 ms typical) | ADR-004 |
| UI | uGUI (bundled) for HUD and touch controls | Mature on-screen controls; one UI technology | ADR-005 |
| Camera | Custom `MatchCameraRig`; no Cinemachine | Broadcast camera is domain-specific and small | ADR-006 |
| Addressables | Not used in v1 | Few scenes/assets; direct references suffice | ADR-007 |
| Android min SDK | 30 (Android 11) | `LocalOnlyHotspotReservation.getSoftApConfiguration()` is public from API 30 | ADR-008 |
| Project name | High Graphic Football | Namespace root `HighGraphicFootball.*` | ADR-009 |

Full rationale, alternatives considered and upgrade gates: [DECISIONS](DECISIONS.md).

---

## 10. Cross-cutting policies

**Error handling.** Simulation code never throws during a tick; invalid inputs are clamped and reported via `SimulationDiagnostics` counters (rate-limited). Networking deserialisation failures drop the message and increment a counter; they never propagate to gameplay.

**Allocation.** Steady-state match code allocates nothing per tick or per frame: all buffers are pre-sized (`SnapshotHistoryLength`, `InputHistoryLength`, replay ring buffer). EditMode tests fail on any GC allocation in a 10-second simulated match.

**Configuration.** Three tiers, in order of precedence: code defaults in Contracts (`*Default` members) → ScriptableObject data assets in `Assets/HighGraphicFootball/Data/` (designers) → runtime overrides from the lobby (`MatchConfiguration`). No magic numbers in systems; every tunable is a field on a data asset.

**Logging.** `HighGraphicFootballLog` wrapper (static, allocation-free formatting guards). Gameplay uses `LogWarning` and above only; verbose traces compile out in release via `UNITY_DEBUG`-style conditional attributes.

**Build symbols.** `HGF_DEBUG` (cheat overlays), `HGF_DEVELOPMENT` (profiler markers always on), `HGF_STRESS` (22-human load tests). `HGF` is the only accepted short form of the project name, used in compiler symbols and file names.

**Backward compatibility.** Wire formats are versioned by `ProtocolVersion.Current`. Any change to a wire struct, quantisation range or enum *value* bumps it. Enums may gain new values at the end without a bump.

---

## 11. What this architecture deliberately does not do (yet)

- No online/internet multiplayer, matchmaking or relay. The transport is abstracted inside `Networking` so a relay transport can be added later without touching gameplay.
- No dedicated server. The host phone is the server. Dedicated-server hosting remains possible because the simulation is engine-free.
- No motion-matching animation. Humanoid Animator + Animation Rigging with stride-matched in-place clips is the v1 approach; the `PlayerAnimationState` contract does not change if that changes.
- No real player or club licences. Fictional teams in `TeamDefinition` data assets.

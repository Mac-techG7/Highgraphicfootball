# Shared Data Contracts — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Normative source** | `Assets/HighGraphicFootball/Scripts/HighGraphicFootball.Contracts/*.cs` — **the code is the contract**. This document explains ownership, replication and usage. If the text and the code disagree, the code wins and this document must be corrected. |
| **Verified** | Compiles under .NET Standard 2.1 / C# 9 with 0 warnings; 32/32 self-checks pass (`Documentation/reference/contract-self-check-output.txt`). **Not yet compiled inside Unity** (Unity is not installed in the architecture environment). |

---

## 1. Rules for all layers

1. **Never declare a copy** of a contract type outside `HighGraphicFootball.Contracts`. If a field is missing, request a contract change (§8).
2. **Structs are copied by value.** Treat every contract struct as immutable once read from `IPresentationWorld`; write only through the owning system.
3. **No strings in simulation or wire contracts, no classes with behaviour, no `UnityEngine` types** in Contracts (Unity.Mathematics `float3`/`float2` are allowed). Names live in data assets referenced by id. The only exception is platform text (`HotspotInfo.Ssid/Password/LocalIPv4`).
4. **Every wire struct implements `INetSerializable`** and declares an exact `BitLength`/`StateBits`. A test asserts written size equals declared size.
5. **Enums are append-only.** Values are wire identifiers; renumbering requires a `ProtocolVersion` bump.
6. **Invalid ids are explicit**: `PlayerId.Invalid` (255), `TeamId.Invalid` (255). Constructing a `PlayerId` ≥ 22 throws.

---

## 2. Ownership and replication matrix

"Updated by" names the only code permitted to write. "Replicated" says how the value reaches the client.

| Contract | Owned by (layer) | Updated by | Replicated to clients | Consumed by |
|---|---|---|---|---|
| `PlayerIdentity` | 2 | Match construction (once) | in `JoinAccept` + snapshot `Players[i]` identity order | AI, Character, UI |
| `PlayerState` | 2 | Simulation `MovementSystem`/`ActionSystem`/`PossessionSystem` | every snapshot as `NetworkPlayerState` (24 B) | Views, AI, Controls, Networking |
| `PlayerInput` | 1 (definition) / 6 & 7 (producers) | Controls (human), FootballAI (AI) | client→host in `InputBatch` (10 B per record) | Simulation |
| `PlayerMovementState` | — | — | — | **Not a separate struct.** Movement data is `PlayerState.Position/Velocity/FacingYaw/Speed/MoveDirectionRelative`; the pure `MovementSystem.StepPlayer` is the only writer. See §4. |
| `PlayerAnimationState` | 2 | `AnimationStateBuilder` (derived each tick) | not replicated — derived on both sides from `PlayerState` | Character |
| `BallState` | 5 | BallPhysics via Simulation | every snapshot as `NetworkBallState` (23 B) | Views, AI, Rules |
| `BallInput` | 5 | Simulation (`ActionSystem`, `SetPieceDirector`, `RulesSystem`) | never (host-internal) | BallPhysics |
| `TeamState` | 2 | Rules/Clock/lobby | snapshot `NetworkMatchState` (score, direction) + reliable `ControllerCommand`/tactics messages | UI, AI |
| `FormationData` | 7 | Loaded once from `FormationAsset` | as part of `MatchConfiguration` (`FormationId`) | AI, Rules (set pieces) |
| `TacticalInstructions` | 7 | Lobby; `ControllerCommand.SetTactics` at set pieces | reliable | AI, UI |
| `MatchState` | 2 | `RulesSystem`, `MatchClock` | every snapshot (`NetworkMatchState`, 16 B) | everyone |
| `MatchConfiguration` | 2 | Lobby (host) | reliable after `JoinAccept` | everyone; stored in replays |
| `NetworkPlayerState` | 8 | `NetworkPlayerState.FromPlayerState` (host) | wire only | Networking |
| `NetworkSnapshot` | 8 | `SnapshotSender` (host) | unreliable, 20 Hz, 583 B | Networking → `ClientWorld` |
| `MatchEvent` | 2 | Rules/Actions/Statistics (host) | reliable `MatchEventBatch` (23 B per event) | Audio, UI, Camera, Presentation |
| `MatchStatistics` / `TeamStatistics` / `PlayerStatistics` | 2 | `StatisticsSystem` | on demand (pause, period end) and at `FullTime` | UI, Results |
| `HumanSlot`, `ControllerId` | 8 | Lobby / `ConnectionApproval` | reliable | Networking, UI |
| `MatchResult` | 2 | `RulesSystem` at `FullTime` | reliable | UI, save |

---

## 3. Core simulation contracts

### 3.1 Identifiers — `Identifiers.cs`

| Type | Storage | Range | Notes |
|---|---|---|---|
| `PlayerId` | `byte` | 0–21, `Invalid` = 255 | 0–10 Home, 11–21 Away; `TeamIndex` = `Value % 11` |
| `TeamId` | `byte` | 0 Home, 1 Away, `Invalid` = 255 | `Opponent`, `Side` helpers |
| `ControllerId` | `ulong` | 0 = host, 1..N = NGO client ids, `ulong.MaxValue` = AI | Never sent raw to late joiners |
| `PlayerDefinitionId`, `FormationId`, `StadiumId`, `TeamDefinitionId` | `ushort` | 0 = unset | Index database assets |

### 3.2 `PlayerIdentity` — static per match

| Field | Type | Meaning |
|---|---|---|
| `Id` | `PlayerId` | index in all arrays |
| `Team` | `TeamId` | |
| `Definition` | `PlayerDefinitionId` | roster entry: name, attributes, appearance |
| `Role`, `FormationSlot` | `PlayerRole`, `byte` | tactical role and slot (slot 0 = goalkeeper) |
| `KitNumber`, `Height` | `byte`, `float` | presentation and collider height |

### 3.3 `PlayerState` — authoritative footballer state (written by Simulation only)

| Field | Type | Unit | Notes |
|---|---|---|---|
| `Id` | `PlayerId` | | |
| `Position` | `float3` | m, world | Y = 0 at feet on ground |
| `Velocity` | `float3` | m/s | planar speed cached in `Speed` |
| `FacingYaw` | `float` | rad | 0 = +Z, +π/2 = +X |
| `Action` | `PlayerActionState` | | discrete action (pass, shot, tackle, GK dive …) |
| `ActionId` | `ushort` | | variant (skill move, celebration, kick type) |
| `ActionProgress` | `float` | 0–1 | normalised clip phase |
| `ActionTimeRemaining` | `float` | s | |
| `Locomotion` | `PlayerLocomotionState` | | Idle/Walk/Jog/Run/Sprint/Strafe…/Slide/Dive |
| `ControlMode` | `PlayerControlMode` | | Ai / Human / Disconnected / Unavailable |
| `Flags` | `PlayerStateFlags` | bits | goalkeeper, ball carrier, human-controlled, selected, cards, offside position, on pitch, captain |
| `Stamina` | `float` | 0–1 | |
| `Speed` | `float` | m/s | planar |
| `MoveDirectionRelative` | `float` | rad (−π, π] | velocity direction relative to facing |

### 3.4 `PlayerInput` — the single control contract (10 bytes)

| Field | Type | Bits | Meaning |
|---|---|---|---|
| `MoveX`, `MoveY` | `sbyte` ×2 | 16 | desired direction, **world axes**, −127..127 |
| `Held` | `InputButtons` | 16 | buttons held this tick |
| `Pressed` | `InputButtons` | 16 | buttons whose press began this tick (latched) |
| `AimYaw` | `byte` | 8 | explicit aim direction 0..254 → [0, 2π); 255 = none |
| `AimPower` | `byte` | 8 | explicit power 0..255 |
| `Charge` | `byte` | 8 | hold-to-charge level for shot / lofted pass |
| `Reserved` | `byte` | 8 | must be 0 |

`InputButtons`: `Sprint, ShortPass, ThroughPass, LoftedPass, Shoot, SkillMove, SwitchPlayer, StandingTackle, SlidingTackle, Pressure, Modifier`.

Why world-space `Move`: the host and the client must agree on the meaning of a tick's input without knowing each other's camera. `HighGraphicFootball.Controls` converts joystick (camera-relative) → world axes before building the struct, identically on both devices.

Why both `Held` and `Pressed`: input is sampled at render rate (30–120 Hz) but consumed at 60 Hz. A tap that begins and ends inside one tick would be lost if only levels were sent. `Pressed` is latched until the tick consumes it.

### 3.5 `PlayerAnimationState` — derived, never authored

Built each tick by `AnimationStateBuilder` from `PlayerState` so locomotion classification is identical on host and client: `Locomotion`, `Action`, `ActionId`, `ActionPhase`, `Speed`, `MoveDirectionRelative`, `TurnRate`, `Strafe`, `Stamina`, `Flags`.

### 3.6 `BallState`, `BallInput`, `BallEnvironment`, colliders

| Field | Type | Unit | Notes |
|---|---|---|---|
| `Position` | `float3` | m | centre of ball |
| `Velocity` | `float3` | m/s | |
| `Spin` | `float3` | rad/s | angular velocity; drives Magnus lift and visual roll |
| `Possession` | `BallPossessionState` | | Loose / Controlled / GoalkeeperHeld / Dead |
| `Owner` | `PlayerId` | | controller when Controlled or GoalkeeperHeld |
| `LastTouchPlayerId`, `LastTouchTeamId`, `LastKickType` | | | offside and restart decisions |
| `LastTouchTick` | `uint` | | statistics |

`BallInput` (`Type`: None / Kick / Freeze / Teleport; `SourcePlayer`, `KickType`, `Velocity`, `Spin`, `ContactPoint`) is the only non-physics stimulus the simulation may apply. `BallEnvironment` carries gravity, air density, wind and surface parameters (weather-dependent). `BallCollider` and `GoalGeometry` describe what the ball may hit and are supplied through `IBallCollisionWorld`.

### 3.7 Teams, formations, tactics

| Contract | Fields | Notes |
|---|---|---|
| `TeamState` | `Id`, `AttackDirection` (±1), `Formation`, `Tactics`, `Score`, `SubstitutionsRemaining`, `SetPieceTakerSlot`, `Statistics` | `AttackDirection` flips at half time |
| `FormationData` | `Id`, `Slots[11]` of `FormationSlot { Role, Line, BasePosition (x∈[−1,1], y∈[0,1] in own attacking frame), AttackingDuty, DefensiveDuty }` | immutable class; slot 0 = goalkeeper |
| `TacticalInstructions` | `Mentality`, `Pressing`, `BuildUp`, `Line`, `Width`, `OffsideTrap`, `CounterAttack`, `Tempo` | defaults via `TacticalInstructions.Balanced` |

### 3.8 Match

| Contract | Fields | Notes |
|---|---|---|
| `MatchRules` | `OffsideEnabled`, `FoulsAndCardsEnabled`, `DecideDraw`, `SubstitutionsAllowed`, `ClockScale` | fixed per match; `ClockScale` 9 → 5-minute half shows 45:00 |
| `MatchConfiguration` | `HalfLengthSeconds`, `PeriodCount`, `Rules`, teams, formations, tactics, `Difficulty`, `Weather`, `TimeOfDay`, `Stadium`, `DefaultCamera`, `Seed`, `IsNetworked`, `HumanSlots[]` | the only input to match construction |
| `HumanSlot` | `Controller`, `Team`, `InitialPlayer` | one per human; 2 today, up to 22 |
| `MatchState` | `Tick`, `Phase`, `Period`, `ClockSeconds`, `AddedTimeSeconds`, `LastStopReason`, `PauseReason`, `Restart`, `KickOffTeam`, `PhaseStartTick`, `IsBallInPlay` | `DisplayMinutes(rules)` helper |
| `RestartInfo` | `Type`, `Team`, `Taker`, `Position`, `ReadyTick` | |

`MatchPhase`: `PreMatch, KickOffSetup, KickOff, InPlay, RestartSetup, RestartReady, GoalCelebration, HalfTime, FullTime, PenaltyShootout, Paused, Abandoned`.

---

## 4. On "PlayerMovementState"

The brief lists `PlayerMovementState` as a required contract. In this architecture movement state is not a separate replicated struct: position, velocity, facing, speed and relative move direction are first-class fields of `PlayerState`, and the *behaviour* that changes them is the pure function `MovementSystem.StepPlayer(in PlayerState, in PlayerInput, in MovementParameters, float dt, out PlayerState)`. This keeps one source of truth and lets the client's prediction re-run exactly the host's movement code. Layers must not introduce a parallel movement struct; if a future need arises (e.g. navigation-local state), it goes in `HighGraphicFootball.Simulation` as internal state and is not replicated.

---

## 5. Network contracts — wire formats

| Type | Direction / channel | Size (measured) | Contents |
|---|---|---|---|
| `NetworkMessageHeader` | all | 3 B | `Type` (1 B) + payload `Length` (2 B) |
| `DiscoveryPayload` | UDP broadcast / unicast | 14 B | kind (beacon/probe), protocol, game port, session nonce, flags |
| `JoinRequest` | client→host, reliable | 19 B | protocol, session PIN, reconnect token, build id, team preference |
| `JoinAccept` | host→client, reliable | 21 B | session nonce, reconnect token, team, initial player, slot index, rates |
| `JoinReject` | host→client, reliable | 3 B | reason, host protocol |
| `InputRecord` | inside `InputBatch` | 14 B | `Tick` + `PlayerInput` |
| `InputBatch` | client→host, unreliable, 60 Hz | **44 B** (3 records) | `Player`, count, records (newest + 2 older) |
| `NetworkPlayerState` | inside snapshot | **24 B** | position (3×16 b), velocity (3×16 b), facing (16 b), action state/id/phase, locomotion, control mode, flags (16 b), stamina, relative move direction |
| `NetworkBallState` | inside snapshot | **23 B** | position, velocity, spin, possession, owner, last touch |
| `NetworkMatchState` | inside snapshot | 16 B (121 bits) | phase, period, clock (0.1 s), added time, scores, restart, kick-off team, pause reason, attack directions, ball in play |
| `NetworkSnapshot` | host→client, unreliable, 20 Hz | **583 B** | header 16 B + match + ball + 22 players |
| `MatchEventBatch` | host→client, reliable | 1 + 23 B × n | up to 16 `MatchEvent`s |
| `ControllerCommand` | client→host, reliable | 9 B | switch player / tactics / substitution |
| `PingPayload` / `Pong` | both, unreliable, 5 Hz | 6 B | send time, sequence |

**Bandwidth (default rates):** snapshots 583 B × 20 Hz ≈ **93 kbit/s** host→client; inputs 44 B × 60 Hz ≈ **21 kbit/s** client→host; events negligible. A 22-human match adds ≈ 21 kbit/s per client to the host's uplink and keeps a single 93 kbit/s stream per client — within a phone hotspot's capacity; the 22-client case is a load-test gate (M12), not a v1 commitment.

**Quantisation (measured error):** position ≤ 0.66 mm (X 2.4 mm, Y 1.3 mm, Z 3.7 mm step), velocity step 1.4 mm/s, yaw step 0.005°. Ranges in `Quantization` cover ±80 m X, −5..80 m Y, ±120 m Z, ±45 m/s, ±300 rad/s.

**Quantisation is not secrecy.** Clients receive full state (they must, to render). What clients never receive is *authority*: only the host's `RulesSystem` may change `MatchPhase`, score, possession or raise outcome events, and only the host's `SnapshotSender` produces snapshots.

---

## 6. Events

`MatchEvent { Id, Tick, Sequence, Team, Primary, Secondary, Position, Value, Detail }` — 23 bytes on the wire. Raised by the host, delivered reliably in tick order, re-raised on the client bus. `MatchEventId` currently defines 38 events (match start/period, kick-off, goals, shots, passes, possession, tackles, fouls, cards, offside, restarts, pause, controller connect/disconnect/reconnect, controlled player changed, saves, woodwork, substitutions, abandonment). `Sequence` gaps are reported by the client as a transport fault.

Handlers implement `IMatchEventHandler.OnMatchEvent(in MatchEvent)` and subscribe to `IMatchEventBus`. Handlers run synchronously on the main thread after the tick that raised them; they must be cheap and must not write simulation state.

---

## 7. Cross-layer interfaces (`Interfaces.cs`)

| Interface | Implemented by | Consumed by | Contract |
|---|---|---|---|
| `IPresentationWorld` | `MatchWorld` (host), `ClientWorld` (client) | all views, Controls, AI | read-only snapshots of players/ball/match/teams, `Tick`, `InterpolationAlpha`, `IsAuthoritative` |
| `IInputSource` | `HumanInputSource` (Controls), `TacticalBrain` steering (FootballAI) | Simulation | `Controller`, `SelectedPlayer`, `SampleInput(tick, world, out PlayerInput)` |
| `IBallPhysics` | `FootballBallPhysics` (BallPhysics) | Simulation | `ApplyInput`, `Step`, `IsGoal` |
| `IBallCollisionWorld` | `MatchWorld` | BallPhysics | colliders, goals, ball-dead flag |
| `IAiBrain` | `TacticalBrain` (FootballAI) | Simulation | `Initialize`, `GetFormationPosition`, `Decide` → `AiDecision` |
| `IMatchEventBus` / `IMatchEventHandler` | `MatchEventBus` (Game/Simulation) | all | publish/subscribe |
| `IDeviceStatus` | `QualityGovernor` (Platform) | Graphics, Game | tier, thermal status, frame time, render scale |
| `IHotspotController` / `HotspotState` / `HotspotInfo` | `AndroidHotspotBridge` (Platform) | Networking (via `GameServices`) | start/stop app-managed hotspot, SSID/password/IP, open system tethering settings |

---

## 8. Contract change protocol

1. **Propose**: open an entry in [DECISIONS](DECISIONS.md) ("Contract change request") naming the type, the fields, the reason and the layers affected.
2. **Classify**: *additive* (new field at the end with a default, new enum value at the end, new message type) or *breaking* (renamed/removed field, changed meaning, changed quantisation range, renumbered value).
3. **Breaking ⇒ bump `ProtocolVersion.Current`** and update the self-check. Additive on a wire struct ⇒ bump as well (layout changes are breaking for old readers).
4. **Implement in Contracts only**, run `Tools/ContractCompile/check.sh`, then the Unity EditMode tests once the project exists.
5. **Update this document and the owning layer's document** in the same commit; notify dependent layers in `PROJECT_STATUS`.
6. **Never fork.** A layer that cannot wait implements its change behind the protocol and reports the conflict — it does not create a private variant.

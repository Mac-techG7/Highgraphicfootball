# Football Simulation Architecture — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Scope** | Core match engine (Layer 2), ball physics (Layer 5), football intelligence and tactics (Layer 7), and the rules they must implement together. |
| **Runs** | Host (authoritative) and single player. Clients run only `MovementSystem.StepPlayer` for prediction. |

---

## 1. Principles

1. **The match is data.** `MatchWorld` is a plain C# object graph of structs. No MonoBehaviour, no GameObject, no `UnityEngine` call exists in `HighGraphicFootball.Simulation` or `HighGraphicFootball.BallPhysics`.
2. **Pure tick.** `MatchWorld.Tick(inputs)` is a function of world + inputs + seeded RNG. It is called by `SimRunner` 60 times per second of match time and never from a frame callback directly.
3. **One control contract.** `PlayerInput` comes from humans or AI; every resolution path is identical.
4. **Physics is football-specific.** Ball and footballer motion are integrated by our own code (ADR-002). PhysX is not authoritative for anything on the pitch.
5. **Rules are explicit and testable.** Every law we implement has a deterministic unit test with positions on the pitch.

---

## 2. World and pipeline

```mermaid
flowchart LR
    IN["PlayerInput[22]<br/>(human + AI)"] --> MV["MovementSystem"]
    MV --> PO["PossessionSystem"]
    PO --> AC["ActionSystem<br/>pass · shot · tackle · skill"]
    AC --> BP["BallPhysics ×4 sub-steps"]
    BP --> RU["RulesSystem / Referee"]
    RU --> CL["MatchClock"]
    CL --> ST["StatisticsSystem"]
    ST --> AN["AnimationStateBuilder"]
    AN --> RP["ReplayRecorder"]
    RU -- "MatchEvent" --> BUS["IMatchEventBus"]
```

`MatchWorld` contents: `PlayerIdentity[22]`, `PlayerState[22]`, `PlayerInput[22]`, `PlayerAnimationState[22]`, `TeamState[2]`, `BallState`, `MatchState`, `MatchStatistics`, `IAiBrain[2]`, `IBallPhysics`, `SimRandom`, `SimulationDiagnostics`. Constructed from `MatchConfiguration` + `FormationData` + `PlayerDefinition` lookups; nothing else.

**Determinism scope.** Identical `Seed` + identical input stream ⇒ identical state hash after N ticks **on the same platform and build**. This is a test tool (replays, regression hashes) and is not relied on across devices. Cross-device consistency comes from snapshots.

---

## 3. Footballer movement (`MovementSystem`)

| Aspect | Model |
|---|---|
| State | position, velocity, facing yaw, stamina, action lock |
| Locomotion speeds (m/s) | walk 1.6 · jog 3.6 · run 5.6 · sprint 7.6–8.6 by attribute (initial tunables) |
| Acceleration | 18 m/s² to run, 12 m/s² at sprint; deceleration 24 m/s² (braking) |
| Turning | angular turn rate 720°/s at walk → 240°/s at sprint (speed-dependent); facing follows movement direction unless strafing/aiming |
| Stamina | 0..1; sprint drains ~0.035/s, recovers ~0.025/s below jog; below 0.3 sprint speed scales down to 85 % |
| Collisions | footballer–footballer separation (capsule radius 0.35 m, soft push), pitch bounds (out of play is a rules matter, not a wall) |
| Action locks | while `Action ∈ {PreparePass, PrepareShot, StandingTackle, SlidingTackle, SlideRecover, Tackled, Fallen, GettingUp, GoalkeeperDive…}` movement is scaled or frozen per `FootballActionSpec` |

`StepPlayer(in PlayerState, in PlayerInput, in PlayerDefinition, float dt, out PlayerState)` is **static and allocation-free**; it must not read anything other than its arguments (so the client can call it for prediction).

---

## 4. Actions: passing, shooting, dribbling, tackling

### 4.1 Action specification (`FootballActionSpec`, data asset owned by Layer 2, tuned with Layer 6)

| Field | Meaning |
|---|---|
| `Action` (`PlayerActionState`) + `ActionId` | which action/variant |
| `WindUpSeconds` | from press to contact (ball leaves foot) |
| `FollowThroughSeconds` | recovery after contact |
| `MoveScaleDuringAction` | 0..1 movement multiplier |
| `Interruptible` | whether a tackle/foul can cancel it |
| `AnimationClipHash` | matching clip for the view (Layer 4 keeps them in sync via this table) |

Initial timing targets (tuned by feel on device): short pass wind-up 0.20 s, through pass 0.24 s, lofted pass 0.32 s, shot 0.36 s (power charge scales 0.30–0.50), header 0.12 s, standing tackle 0.15 s, slide tackle 0.45 s + 0.70 s recover, skill move 0.45–0.70 s.

### 4.2 Passing (`ActionSystem` + `KickSolver`)

1. **Target selection** (control-side assist lives in Layer 6; the host re-validates): `AimYaw` explicit, else best candidate by direction cone (±35°), distance (short 5–25 m, through 10–35 m), lane openness (no opponent within 1.2 m of the line), receiver `PlayerRole`/position.
2. **Through pass** targets the receiver's projected position (`receiver.Position + receiver.Velocity × leadTime`) where lead time ≈ distance / pass speed; the intended receiver's AI is told to run via `AiAction.ChaseBall` (host-internal hint, not a client message).
3. **Lofted pass** solves initial velocity for a flight time `t` to the target (gravity-compensated) with spin for curl; `KickSolver` returns `(velocity, spin)`.
4. **Kick application**: at `WindUpSeconds`, `ActionSystem` emits `BallInput.Kick(...)`; `PossessionSystem` releases the ball; `PassCompleted`/`PassIntercepted` are decided later by the first next touch.

### 4.3 Shooting

- Direction: `AimYaw` if set, else toward the goal with an assist offset toward the far post based on stick input; error cone grows with distance, stamina and pressure (nearest opponent < 1.5 m).
- Power: `Charge` (0..255) maps to 14–34 m/s; low charge = placed shot (lower, more accurate), high = driven (higher error).
- Ball spin from stick's lateral component (curl) and vertical component (dip/rising).
- Shot outcome is decided only by ball physics + goalkeeper + goal frame: `IsGoal`, `ShotSaved`, `ShotOffTarget`, `ShotHitWoodwork`.

### 4.4 Dribbling and possession (`PossessionSystem`)

- **Control radius**: a footballer gains `Controlled` possession when the ball's centre is within 0.9 m (closer with speed), the footballer is not in an action lock, and no opposing footballer has a stronger claim (distance + facing). Goalkeepers may catch inside their penalty area (`GoalkeeperHeld`).
- **Dribble touches**: while `Controlled`, the ball is pushed ahead of the carrier every touch interval (`0.35 s` at run, `0.28 s` at sprint) with speed slightly above the carrier's; big touches when sprinting let defenders intercept.
- **Shielding**: with `Pressure` held and no movement, control radius shrinks to 0.6 m but tackles against the carrier are weaker.
- **Loss of control**: ball leaves the radius → `Loose`; `PossessionChanged` event on a change of `LastTouchTeamId`.

### 4.5 Tackling (`TackleSystem`)

| Tackle | Trigger | Reach | Success | Failure |
|---|---|---|---|---|
| Standing | `StandingTackle` press within 1.3 m of the ball | contact test ball-first | ball knocked loose toward the tackler; `TackleWon` | brief 0.3 s stumble; if contact is with the carrier before the ball → foul check |
| Sliding | `SlidingTackle` press | 2.6 m slide along facing | wins ball; `Tackled` on carrier if hit after ball contact | `SlideRecover` 0.7 s; hitting the carrier without touching the ball is a foul with card evaluation by speed and from-behind angle |
| Pressure (secondary) | `Pressure` held | — | the nearest AI teammate presses the carrier (a team instruction, not a physical action) | — |

Foul decision (RefereeSystem): contact with the carrier without ball contact, from behind, or at speed > 6 m/s → `FoulCommitted`; slide fouls evaluate yellow (reckless: speed > 7 m/s or from behind) and red (excessive force > 8.5 m/s or denying an obvious goal-scoring opportunity). Advantage: if the fouled team retains possession with space, play continues for up to 3 s before the whistle.

---

## 5. Ball physics (Layer 5 — `HighGraphicFootball.BallPhysics`)

| Element | Model | Test |
|---|---|---|
| Integration | semi-implicit Euler at 240 Hz (4 sub-steps per tick) | energy behaviour stable at 120–400 Hz |
| Gravity | `BallEnvironment.Gravity` (9.81) | drop from 2 m returns to 0.11 m within 1 cm |
| Drag | quadratic: `F = ½·ρ·Cd·A·v²`, Cd ≈ 0.25 (tunable) | 30 m/s shot loses ~15 % speed over 30 m |
| Magnus | `F = ½·ρ·Cl·A·v × (ω × v)`, spin decays exponentially (τ ≈ 1.5 s) | curl direction sign verified for both feet |
| Bounce | restitution by surface (0.6 default, wet 0.5), friction couples spin ↔ horizontal velocity, rolling resistance 0.06 | bounce height ratio, rolling stop distance |
| Ground | pitch plane at y = 0 (ball centre at `BallRadius`); ball settles to rolling below 0.3 m/s | no jitter at rest |
| Posts / crossbar | cylinders (`GoalPostDiameter`), swept sphere vs cylinder to prevent tunnelling at 40 m/s | 40 m/s shot never passes through a post |
| Goal detection | `IsGoal`: centre crosses the goal line plane between posts and under the bar | goal/no-goal cases at the line |
| Players | capsule colliders (`BallCollider`); deflection with damping; headers when the ball is 1.4–2.2 m high | — |
| Net | behind the line: strong damping zone (`NetDepth`) so the ball does not pass through the back of the net | shot into net stays inside |
| Weather | `BallEnvironment` from `MatchConfiguration.Weather`: rain lowers restitution and increases drag | — |

`FootballBallPhysics` must be allocation-free and must not use `UnityEngine.Physics`. All constants are fields of a `BallPhysicsSettings` data asset.

---

## 6. Match rules (`RulesSystem`, `RefereeSystem`, `SetPieceDirector`)

```mermaid
stateDiagram-v2
    [*] --> PreMatch
    PreMatch --> KickOffSetup
    KickOffSetup --> KickOff
    KickOff --> InPlay: ball kicked
    InPlay --> RestartSetup: out of play / foul / offside
    InPlay --> GoalCelebration: goal
    InPlay --> HalfTime: period ends
    InPlay --> FullTime: final period ends
    GoalCelebration --> KickOffSetup
    RestartSetup --> RestartReady: players in position
    RestartReady --> InPlay: restart taken
    HalfTime --> KickOffSetup: sides swap
    InPlay --> Paused: pause
    Paused --> InPlay: resume
    FullTime --> [*]
```

| Rule | Implementation | Notes |
|---|---|---|
| Out of play | ball centre fully over touchline/goal line (`|x| > 34 + r`, `|z| > 52.5 + r`) | `ThrowInAwarded`, `CornerAwarded` / `GoalKickAwarded` by `LastTouchTeamId` |
| Goal | `IBallPhysics.IsGoal` | `GoalScored`; scorer = `LastTouchPlayerId` (own goal flagged by team) |
| Offside | at the tick of a **deliberate kick by an attacker** (`KickType` pass/shot/header by `TeamId`): an attacker in an offside position (ahead of ball and second-last defender in the opponent half) who then **touches** the ball or interferes with an opponent → `Offside` at the touch | position flag `IsInOffsidePosition` is informational for UI |
| Fouls / cards | §4.5 | `FoulCommitted`, `YellowCard`, `RedCard`, `FreeKickAwarded`, `PenaltyAwarded` (inside the box) |
| Set pieces | `SetPieceDirector` moves players to template positions (`FormationData` + `SetPieceTemplate` data): wall (free kick ≤ 25 m), marking in the box, corner taker | human taker: aim + power like a pass/shot; AI taker: delay 1.5–3 s |
| Throw-in | ball placed at the exit point; taker within 1 m; cannot score directly | two-second minimum hold |
| Goal kick / corner | ball at the 6-yard box / corner arc; opponents ≥ 9.15 m (corner) | |
| Kick-off | all players in own half; opponents outside the centre circle | kicking team alternates by period and goal |
| Penalty | ball on the spot; everyone outside the box and arc; GK on the line | — |
| Match clock | `ClockSeconds` advances only in `InPlay`; added time from stoppages (fouls, goals, substitutions) | displayed minutes via `ClockScale` |
| Periods | `HalfLengthSeconds` per period; `PeriodCount` 2 (or 4 with extra time); `DecideDraw` → shootout | `HalfTime`, `FullTime`, `MatchResult` |

Substitutions: up to `MatchRules.SubstitutionsAllowed`, at stoppages, via `ControllerCommand.RequestSubstitution` (human) or AI logic; `Substitution` event. `PlayerId`s are fixed for the match: a substitution replaces the `PlayerIdentity` (definition, role, kit number) on the same slot, resets that footballer's `PlayerState`, and marks the outgoing footballer as `IsSubstituted` in the statistics.

---

## 7. Football intelligence and tactics (Layer 7 — `HighGraphicFootball.FootballAI`)

```mermaid
flowchart LR
    PER["Perception<br/>nearest opponents · space · ball trajectory"] --> DEC["DecisionScorer<br/>utility per candidate action"]
    DEC --> TAC["Team shape<br/>FormationPositioning"]
    TAC --> STR["AiSteering<br/>AiDecision → PlayerInput"]
    STR --> SIM["Simulation (as a normal input)"]
```

- **Team shape.** Home position = `FormationSlot.BasePosition` transformed to world by `AttackDirection`, shifted by ball position (team shifts toward the ball: 60 % of ball x, 40 % of ball z) and compressed by `TacticalInstructions` (`Line`, `Width`, `Mentality`). Line height pushes up/back with possession.
- **Roles.** `PlayerRole` + `AttackingDuty`/`DefensiveDuty` decide how far from the home position a footballer may roam.
- **Decisions (10 Hz, staggered).** Candidate actions with utility scores: `ChaseBall` (closest 1–2 players), `PressCarrier` (nearest defender, by `Pressing`), `MarkPlayer`, `SupportCarrier` (off-ball runs: overlap, through-line run), `ReturnToFormationPosition`, `AttemptPass` (when in possession: evaluate each teammate's score = openness + progress − risk), `AttemptShot` (expected goal value by distance/angle), `AttemptTackle`, `GoalkeeperPositioning`, `GoalkeeperDistribute`, `TakeSetPiece`. `AiDifficulty` scales decision noise, reaction delay (0.1 s Legendary → 0.5 s Amateur) and error magnitude.
- **Goalkeeper brain.** Positioning on the arc between ball and goal centre; dive trigger when a shot's predicted crossing point is inside the goal; catch vs parry by shot speed; distribution (`GoalkeeperDistribute`) within 4 s of `GoalkeeperHeld`.
- **Human-aware rules.** AI never selects the human-controlled footballer for `ChaseBall` unless it is clearly closest; AI teammates make runs when the human has the ball; a human's `SwitchPlayer` request chooses the best-placed teammate (Layer 6 scores, host validates).
- **Steering.** `AiSteering` converts `AiDecision.TargetPosition` into `PlayerInput.MoveX/MoveY` with sprint when `Urgency > 0.7`, and emits `Pressed` bits for `AttemptPass`/`AttemptShot`/`AttemptTackle` with the right `AimYaw`/`Charge`.

---

## 8. Player switching (human)

- **Client**: immediate local switch for responsiveness; the selected footballer's prediction continues under the new id from the next tick.
- **Host**: `ControllerCommand.SwitchToPlayer` is valid if the target is on the controller's team, `IsOnPitch`, and (unless `AllowGoalkeeperSwitch`) not the goalkeeper; `SwitchToNearestToBall` is resolved by the host to remove ambiguity. `ControlledPlayerChanged` event confirms; the client reconciles its selection from the snapshot flag `IsSelected`.

---

## 9. Statistics, replay, results

- `StatisticsSystem` listens to events and possession ticks: goals, assists (last teammate touch before the scorer within 10 s), shots, on target, woodwork, passes, corners, throw-ins, offsides, fouls, tackles, interceptions, saves, cards, possession time, distance, touches, rating.
- `ReplayRecorder` stores every tick's `PlayerState[22]`, `BallState`, `MatchState` and the event list in a ring buffer (last 20 s = 1,200 ticks × ~1.5 KB ≈ 2 MB) for instant replays; a full-match replay (≈ 10 min ≈ 36,000 ticks ≈ 55 MB uncompressed) is written to disk only on request, delta-compressed. `ReplayPlayer` feeds the recorded states through `IPresentationWorld` — **no re-simulation** — so replays are bit-identical to what happened.
- `MatchResult` is produced at `FullTime` (and shootout end), sent reliably, shown on the results screen and saved (checksum-protected) for local history.

---

## 10. Testing requirements (simulation)

| Area | Required tests |
|---|---|
| Movement | acceleration/top speed per attribute; turn rates; stamina drain/recovery; action locks; `StepPlayer` purity (same inputs ⇒ same outputs; no allocation) |
| Ball | drop, bounce ratios, rolling stop, drag, Magnus sign, post/crossbar collision at 40 m/s, net containment, `IsGoal` boundary cases |
| Actions | kick timing equals `FootballActionSpec.WindUpSeconds`; pass reaches target within tolerance for each type; shot power/charge mapping; error cone |
| Possession | gain/lose radius; dribble touch cadence; goalkeeper catch; shield |
| Tackles | standing/slide success and foul cases; card thresholds; advantage window |
| Rules | every restart type from positions; offside (positioned/not/ pass moment/ touch moment); own goal; period changes and side swap; added time; draw → shootout |
| AI | 10-minute AI-vs-AI match completes without exceptions; possession/shot statistics in plausible bands; goalkeeper saves a straight shot |
| Determinism | same seed + inputs ⇒ identical hash after 3,600 ticks; zero GC allocations over 3,600 ticks |
| Network co-op | predicted `StepPlayer` matches host `StepPlayer` for identical inputs |

---

## 11. Completion criteria (Layer 2 core, Layer 5 ball, Layer 7 AI)

- All §10 tests exist and pass in EditMode on CI.
- A 10-minute 11v11 AI-vs-AI match runs headless in under 2× real time on a laptop CPU with zero exceptions.
- `MatchWorld` constructs from `MatchConfiguration` and runs to `FullTime` with every restart type exercised at least once in the test suite.
- `SimulationDiagnostics` shows zero invalid-input or NaN events in the AI-vs-AI soak.

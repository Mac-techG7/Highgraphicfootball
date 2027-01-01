# Mobile Control Architecture — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Scope** | Gameplay and control logic (Layer 6: `HighGraphicFootball.Controls`, `HighGraphicFootball.Input`) and the touch UI that hosts it (Layer 10: `HighGraphicFootball.UI/Touch`). |
| **Goal** | eFootball-grade responsiveness on a touchscreen: the controlled footballer reacts on the very next simulation tick, with no avoidable input delay and no fight between animation and movement. |

---

## 1. Control set (required by the brief)

| Control | Input element | Semantics |
|---|---|---|
| Move | left virtual joystick (dynamic or fixed origin) | direction + magnitude (walk → sprint by magnitude) |
| Sprint | right button (hold) or joystick edge push (layout option) | sprint speed, drains stamina |
| Short pass | `PASS` button | ground pass to the best target in the aim cone; press = pass, hold = stronger |
| Through pass | `THROUGH` button | pass into space ahead of the best running target |
| Lofted pass | `LOFT` button (hold to charge) | aerial pass; charge sets distance |
| Shoot | `SHOOT` button (hold to charge) | charge 0.3–0.5 s → power; release fires; contextual finesse with `Modifier` |
| Dribbling | joystick + sprint; `SKILL` button (+ direction) | contextual skill moves (step-over, roulette, feint) selected by `ActionId` |
| Player switching | `SWITCH` button (tap = nearest to ball, double-tap = next) or tap on a teammate marker | see §5 |
| Standing tackle | `TACKLE` button (tap, when not in possession) | §FOOTBALL_SIMULATION 4.5 |
| Sliding tackle | `TACKLE` button (hold ≥ 0.25 s) or dedicated `SLIDE` button | — |
| Defensive pressure | `PRESSURE` button (hold) | nearest AI teammate presses the carrier; the human steers the second defender |
| Pause / tactics | top-edge HUD buttons | outside gameplay area |

All actions are produced through a single Input Actions asset (`HighGraphicFootballControls.inputactions`) with a **Touch** and a **Gamepad** control scheme sharing the same actions, so Bluetooth gamepads work with zero extra logic.

---

## 2. Input path and latency budget

```mermaid
flowchart LR
    HW["Touch hardware<br/>120–240 Hz"] --> IS["Input System events<br/>(poll each frame)"]
    IS --> LATCH["InputSampler<br/>latch presses · analog value"]
    LATCH --> MAP["ControlSchemeRunner<br/>camera-relative → world axes<br/>aim assist · charge · buffers"]
    MAP --> PI["PlayerInput (10 B)<br/>next tick"]
    PI --> SIM["Simulation tick<br/>≤ 16.7 ms at 60 Hz"]
    SIM --> VIEW["View + Animator<br/>same frame or next"]
```

| Stage | Budget (60 FPS) | Note |
|---|---|---|
| Touch → Input System | OS-dependent (not controllable) | measured on device; reported, not hidden |
| Sampler + control logic | ≤ 0.2 ms | allocation-free, runs at frame rate |
| Tick wait | ≤ 16.7 ms (≤ 33.3 ms at 30 FPS) | inherent to the fixed tick |
| Tick → rendered frame | ≤ 1 frame | views read the new state in the same frame's Update |

Total controllable latency ≤ 1 tick + 1 frame (≈ 33 ms at 60 Hz, ≈ 66 ms at 30 FPS) **on both host and client**, because the client predicts its own footballer locally (MULTIPLAYER §7).

**Latching.** Button presses are latched at frame rate and carried in `PlayerInput.Pressed` until the tick consumes them; a tap shorter than one tick is never lost. Holds are tracked per button to derive `Charge`.

**Camera-relative mapping.** Joystick (screen space) → world (X, Z) using the current camera yaw: `world = rotateY(joystick, -cameraYaw)`. The mapping function is pure (`CameraRelativeMapping.Map(float2 stick, float cameraYaw) → float2`) and runs identically on host and client so that the input the client predicts is the input the host applies.

---

## 3. Action resolution and feel (Layer 6 responsibilities inside the control layer)

| Feature | Design |
|---|---|
| **Aim assist (pass)** | Candidate teammates scored by angle to stick direction (cone ±35°), distance band per pass type, lane openness, and "intended receiver" preference (the stick direction picks). If no stick input, the best forward option is chosen. Result: `AimYaw` + `KickType` request; the host re-validates. |
| **Aim assist (shot)** | Aim at goal with stick-controlled placement (left/right/height); error grows with distance, stamina, pressure. `Modifier` = low driven placed shot. |
| **Charge** | `SHOOT`/`LOFT` hold time → `Charge` 0..255 over 0.5 s; the bar is visible on HUD; release produces `Pressed` for the action on that tick. If the player is tackled during charge, the buffered action is cancelled. |
| **Action buffering** | Presses up to 0.25 s *before* the footballer can act (e.g., ball incoming) are buffered and fire on the first valid tick. This removes the "unresponsive" feeling without changing simulation rules. |
| **Contextual dribble touches** | With the ball, joystick direction sets the carrier's facing and touch cadence; sprint produces longer touches (simulation), so control layer only passes inputs. |
| **Skill moves** | `SKILL` + joystick direction or tap alone selects a move from `SkillMoveTable` (per `PlayerDefinition` attribute); `ActionId` identifies the move; failed timing loses the ball (simulation decides). |
| **Defensive pressure** | `PRESSURE` is a team instruction (AI presses) — not a simulation action — so it is sent as `Held.Pressure` and consumed by the AI brain on the host. |
| **Fouls and cards** | Fully on the host; the client shows the referee event when it arrives. |

All control-side helpers output only `PlayerInput` fields; none of them mutate world state. The host runs the same pure helpers (via `HighGraphicFootball.Controls`) for AI-free validation when it needs to (e.g., `SwitchToNearestToBall` resolution).

---

## 4. Animation–movement coupling

- Movement is simulation-owned; animation **follows** state (`PlayerAnimationState`). There is no root motion, no animation-driven displacement and no animation-event-driven kicks.
- Stride-matched clips + playback speed matching keep feet from sliding; `TwoBoneIK` pins feet on steep turns; turns in place are triggered by `TurnRate` thresholds.
- Action clips are aligned to the simulation's contact tick via `ActionPhase` normalised time, so the kick frame in the animation matches the ball leaving at `WindUpSeconds`.
- The local (controlled) footballer is rendered from the **predicted** state (client) or the authoritative state (host); other footballers are interpolated (client) — presentation smoothing of reconciliation errors is in the view, never in the simulation.

---

## 5. Player switching (control layer part)

- Tap `SWITCH`: score teammates by (distance to ball, angle to ball path, is-defender when defending); the best becomes `SelectedPlayer` locally immediately; the host validates (`ControllerCommand.SwitchToNearestToBall`) and confirms.
- Tap on a teammate marker (HUD) switches to that footballer (`SwitchToPlayer`).
- Switching is rate-limited to 4 per second. Goalkeepers are switchable only with the "allow goalkeeper switch" option.
- The switch indicator (`PlayerMarker`) follows the predicted/authoritative `IsSelected` flag.

---

## 6. Layout configuration and accessibility

- `ControlLayout` data assets: positions/sizes/opacity per widget, left/right handedness, fixed vs dynamic joystick origin, button size scale (0.8–1.4), "sprint by stick edge" option, alternative "classic" layout (pass/shoot swapped). Stored per player in save data.
- Minimum touch target 11 mm (≈ 44 dp at 160 dpi) with 2 mm gaps; widgets avoid the camera's action area (bottom 30 % of the screen is the control band).
- Haptics on shots/tackles/goals (`GamepadRumble` for gamepads; `Handheld.Vibrate`-style short pulses via the Android bridge for phones, optional).
- Colour-blind-safe indicators (shape + colour); "reduce motion" option disables camera shake.

---

## 7. Control completion criteria (Layers 6 and 10)

- Every control in §1 exists, is bindable in both Touch and Gamepad schemes, and has a unit test for its `PlayerInput` production (incl. latching at 30 FPS).
- Measured touch-to-render latency on the reference device recorded (target: ≤ 1 tick + 1 frame beyond OS latency).
- Charge, buffering, aim assist and switching have EditMode tests; switching latency on a client measured ≤ 1 RTT for host confirmation while the local switch is immediate.
- Ten-minute play session on a phone with no mistouch reports in QA notes; layout options persisted and restored.

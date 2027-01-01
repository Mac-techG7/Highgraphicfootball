# Football Simulation

## Scope

A complete 11v11 match: 22 active footballers, two goalkeepers, one ball, two teams, officials/rules and a match clock. Initial online-equivalent LAN session has two human-controlled footballers (one per team) and 20 AI-controlled footballers.

## Entity model

Every footballer is a PlayerEntity with a stable PlayerIdentity. Human-controlled and AI-controlled players share the same movement, physics, animation and rule systems. Control ownership is an assignment that can change at runtime. This is essential for future 22-human mode.

A PlayerEntity conceptually contains:
- identity/team/role;
- physical state (position, rotation, velocity);
- movement state and stamina;
- technical/mental attributes;
- current action/intent;
- possession/interaction context;
- control owner (human peer or AI);
- presentation references kept outside authoritative domain state.

The BallEntity has position, velocity, spin/angular velocity, physical mode, last touch, and optional possession owner. Ball possession is a gameplay relation, not merely a transform parent.

## Tick pipeline

1. Validate human input and gather AI intent.
2. Update team tactical shape and role targets.
3. Resolve player locomotion targets.
4. Integrate player movement and physical constraints.
5. Resolve ball/player contacts and ball physics.
6. Evaluate possession, pass, shot and tackle outcomes.
7. Evaluate match rules and set-piece transitions.
8. Update clock, score and statistics.
9. Emit events and state snapshot.

Separate authoritative simulation from animation playback. Animation can use semantic state, speed, direction and action phase; it must not decide whether a tackle or goal happened.

## Player locomotion

Support walk, jog, sprint, acceleration, deceleration, turning, body orientation, shielding, jumping, falling, recovery, slide and standing tackle. Movement must be tuned for touch control and football context, not generic rigidbody motion alone.

Use acceleration curves, turn-rate limits, speed tiers, stamina modifiers and contextual movement. Avoid instant direction snaps except where explicitly designed. Use animation blending and foot placement to hide small visual corrections.

## Ball and interaction

Support grounded roll, friction, bounce, spin, controlled touch, dribble touch, pass, through pass, lofted pass, shot, finesse/curved shot, deflection, interception, save and out-of-play transitions.

Kicks are host-validated actions with type, power, direction/target and context. Ball response depends on player attributes, body orientation, foot contact, pressure, balance and action timing. Avoid purely scripted teleportation to the target.

## Tactical AI

Team AI is layered:
- Team strategy selects mentality, width, line height, tempo and pressing.
- Formation assigns role slots and team shape.
- Role behaviour determines support, marking, covering, runs, overlaps and defensive duties.
- Player decision scoring chooses among pass, carry, shoot, press, mark, intercept, recover and reposition.
- Goalkeeper AI has dedicated positioning, angle coverage, save and distribution behaviour.

AI decisions must be bounded and explainable in debug overlays. Use spatial queries and shared team context rather than 20 unrelated agents making contradictory choices. Add hysteresis/cooldowns to avoid rapid tactical oscillation.

## Initial formations

4-3-3, 4-4-2, 4-2-3-1, 3-5-2 and 4-1-4-1. Formation slots are normalized pitch coordinates with role metadata, not hard-coded scene positions.

## Rules engine

Build incrementally: kickoff, halves, clock, goals, ball out, throw-ins, goal kicks, corners, fouls, advantage, free kicks, penalties, cards, substitutions, offside and added time. Each rule is an authoritative state transition with tests. Offside requires a documented interpretation and event timing; do not approximate it as a simple static line check.

## Match quality

Measure:
- control response time;
- pass selection and execution;
- player acceleration/turning;
- ball speed/trajectory;
- tackle success and foul frequency;
- team shape and spacing;
- goalkeeper reaction;
- AI decision frequency and CPU cost.

Use debug visualization for formation slots, tactical targets, possession, ball trajectory, collision contacts and rule decisions.

## Simulation acceptance

- Exactly 22 active player identities exist at kickoff (11 per team).
- Exactly one ball is authoritative.
- All players can transition between AI/human control ownership.
- No presentation component writes authoritative player/ball state.
- Match events and score are reproducible within a host session and tested.
- Basic match loop completes from kickoff to final whistle before advanced rules are added.

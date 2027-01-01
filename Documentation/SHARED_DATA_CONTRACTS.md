# Shared Data Contracts

**Status:** Logical contract specification; concrete C# types are created during implementation.

## Global conventions

- Stable identifiers: opaque IDs (prefer fixed-width integer or GUID-backed identifiers; select one canonical representation before implementation).
- Units: metres, seconds, metres/second, radians internally.
- Coordinate system: proposed Unity convention X/Z pitch plane, Y vertical; confirm in scene setup.
- Time: monotonic simulation tick plus elapsed simulation time; do not use wall-clock time for match physics.
- Nullability and validation: explicitly document optional fields and reject malformed external input.
- Network serialization: versioned DTOs separate from in-memory domain objects where package/transport constraints require it.

## Canonical contracts

| Contract | Required conceptual fields | Authority / writer | Consumers |
|---|---|---|---|
| PlayerIdentity | playerId, teamId, shirtNumber, role | Team setup | All systems |
| PlayerState | identity, position, rotation, velocity, stamina, attributes, action state | Host simulation | AI, animation, networking |
| PlayerInput | controlledPlayerId, sequence, tick, move vector, action flags, aim/target intent | Owning client; validated by host | Input gateway, simulation |
| PlayerMovementState | locomotion mode, speed, facing, acceleration state | Host simulation | Animation, presentation |
| PlayerAnimationState | semantic action, phase, normalized time, transition hints | Host-derived presentation state | Animator adapter |
| BallState | position, rotation, velocity, angular velocity, possession owner, mode | Host simulation | Physics, AI, presentation |
| BallInput | kick type, power, direction/target, intended player | Host-validated command | Ball simulation |
| TeamState | teamId, player IDs, formation ID, tactics, score | Match/team coordinator | AI, UI, networking |
| FormationData | formation ID, role slots, normalized pitch positions | Content/configuration | Tactical AI |
| TacticalInstructions | mentality, pressing, width, line height, tempo, defensive/attacking mode | Team controller | Tactical AI |
| MatchState | matchId, phase, tick, clock, score, possession team, pause state | Host match engine | All clients |
| MatchConfiguration | duration, half length, ruleset, teams, formation, session options | Lobby/host; frozen at kickoff | Match engine |
| NetworkPlayerState | peerId, assigned PlayerIdentity, ready/connection status | Session authority | Lobby/network |
| NetworkSnapshot | protocol version, tick, server time, entity state deltas/full baseline | Host network adapter | Client replica |
| MatchEvent | eventId, tick, type, actor IDs, payload, sequence | Host simulation/rules | UI, stats, networking |
| MatchStatistics | shots, passes, tackles, possession, saves, fouls and counters | Host stats reducer | Results/UI |

## Ownership rules

- Host is the sole writer of authoritative match state.
- A client is the sole source of its local raw input, but the host validates and accepts/rejects it.
- AI creates intent for AI-owned players; host simulation applies and validates it.
- Presentation state is derived from authoritative state plus local interpolation/prediction.
- UI can submit commands but cannot mutate MatchState directly.
- Network snapshots are transport DTOs; deserialize, validate and map them through the network/application boundary.

## Input command semantics

Inputs should be intent-oriented, not arbitrary state writes. A command contains:
- protocol/schema version;
- session and player assignment context;
- monotonically increasing sequence;
- client tick or input timestamp;
- movement vector in normalized local input space;
- action buttons/edges (pass, shoot, sprint, tackle, switch);
- optional target/aim intent.

Host validates bounds, rate, ownership, phase and stale sequence. Do not trust client-provided position, score, possession or goal results.

## Event semantics

Events represent facts that have already been validated by the host. Give events stable names, sequence numbers and simulation ticks. Important event families include match phase, kickoff, possession, pass, shot, save, tackle, foul, card, offside, corner, throw-in, goal, substitution and final whistle.

Network-critical events use reliable ordered delivery or an equivalent idempotent event mechanism. Duplicate event IDs must not increment score/statistics twice.

## Versioning

- Additive optional fields may be compatible if default behaviour is explicit.
- Breaking changes increment protocol/schema version.
- Reject unsupported protocol versions during handshake with a clear compatibility message.
- Maintain serialization tests and sample payload fixtures.
- Do not serialize Unity instance IDs, GameObject references, Animator hashes without mapping, or transient pointers.

## State update order

At each authoritative tick:
1. Collect/validate inputs.
2. Resolve human and AI intent.
3. Update tactical decisions.
4. Integrate movement and ball physics.
5. Resolve contacts/interactions.
6. Evaluate football rules and match events.
7. Update clock/statistics.
8. Publish state snapshot and events.

The exact ordering may be refined by simulation engineering but must remain documented and deterministic within a running host session.

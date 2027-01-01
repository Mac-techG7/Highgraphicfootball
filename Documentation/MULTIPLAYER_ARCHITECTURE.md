# Multiplayer Architecture — Offline Local Wi-Fi

## Product requirement

Two Android phones play a full 11v11 match without internet. One phone is host and also renders its local player view. The other is a joining client. Each human controls one selected footballer; AI controls the remaining 20. The player ownership model must later permit up to 22 human-controlled footballers.

## Topology

```mermaid
flowchart TB
  H[Host Android Phone]
  C[Client Android Phone]
  AP[Host Wi-Fi Hotspot]
  H --- AP
  C --- AP
  H --> AUTH[Authoritative Match Simulation]
  C --> INPUT[Client Input Gateway]
  INPUT -->|validated input packets| AUTH
  AUTH -->|snapshots and reliable events| C
  AUTH --> H
```

The host phone's hotspot is a network access point. The game should not assume it can silently enable hotspot or read hotspot credentials. Initially, instruct the host to enable Android hotspot through system settings; use Android APIs only where supported and permission-compliant. Client joins the hotspot through Android settings/system UI.

## Session lifecycle

1. Host selects Local Match -> Create Room.
2. Host enables hotspot manually if not already active.
3. Host starts LAN session and displays room code plus connection details.
4. Client joins hotspot and searches for the room.
5. Discovery uses a bounded UDP broadcast/multicast mechanism if supported by the hotspot. Provide manual host IP/port entry as fallback.
6. Handshake validates protocol version, room/session ID, match build version and capacity.
7. Lobby assigns each human a team and a controlled PlayerIdentity; enforce one human per team in initial release.
8. Both players confirm readiness; host freezes match configuration and starts.
9. On finish, host publishes final result and closes session cleanly.

Do not assume broadcast/multicast works on every Android hotspot. Validate on physical devices. If it fails, manual IP is mandatory fallback.

## Authority model

Host is authoritative for:
- Match clock and phase;
- player/ball simulation;
- possession and collisions;
- AI decisions;
- fouls, cards, offside and set pieces;
- goals, score and match result;
- statistics.

Client sends only input intent for its assigned PlayerIdentity. Host validates ownership, match phase, sequence, rate and legal values. Client never submits a trusted score, goal, ball position or arbitrary player transform.

## Transport and message classes

Use a transport abstraction. Evaluate NGO + Unity Transport for the actual project, and verify local-only Android connectivity and the needed discovery/manual endpoint path. Separate message classes:
- Reliable ordered: handshake, lobby, team selection, ready state, kickoff, match phase, goal, cards, substitutions, final result.
- Unreliable sequenced: frequent input and state snapshots where newer packets supersede older packets.
- Reliable or recoverable: critical events with event IDs and acknowledgements/idempotency.

Use compact binary serialization for frequent messages after correctness is established. Avoid sending meshes, textures, animation clips or full scene data over LAN.

## Timing and smoothing

Initial tuning targets (not guarantees):
- Simulation: 30–60 Hz, fixed step.
- Snapshot send: 15–30 Hz, adapt after profiling.
- Render: 30 FPS baseline / 60 FPS target on capable devices.
- Interpolation buffer: adaptive to measured jitter.
- Input sequence numbers and server tick stamps.
- Client-side prediction only for local controlled movement and only with reconciliation.
- Remote entities rendered through snapshot interpolation.
- Ball prediction is conservative; host state corrects the client.

Measure round-trip time, jitter, packet loss, snapshot age, correction magnitude and dropped input count. Never conceal poor network quality.

## Discovery and Android constraints

- Use a configurable UDP discovery port and a distinct gameplay transport port.
- Bind to the active local network interface; avoid assuming a fixed subnet or gateway address.
- Support manual IPv4 entry and a short connection diagnostic.
- Handle Android network changes, hotspot restart, app backgrounding, permission denial and battery restrictions.
- Do not require DNS or public internet access.
- Test on multiple Android vendors/hotspot implementations.
- Do not use multicast locks or platform-specific APIs without documenting permission/lifecycle handling.

## Disconnect and recovery

- Heartbeat/session timeout detects peer loss.
- Host pause policy must be explicit; initial policy may pause briefly then offer resume/forfeit.
- Client reconnect uses session token plus player assignment, validates match still active, then receives a fresh authoritative baseline.
- If host exits, the match ends in the initial release; host migration is out of scope until separately designed and tested.
- Duplicate events are idempotent; stale inputs are discarded.

## Security and abuse resistance

LAN does not mean trusted. Validate every packet's size, schema version, session, sender assignment, rate and field ranges. Do not expose arbitrary remote code paths or deserialize untrusted polymorphic object graphs. Use session-scoped tokens/nonces and avoid logging secrets. Host authority reduces cheating but does not eliminate local tampering.

## Acceptance tests

- Two devices join the same hotspot with internet disabled.
- Room discovery works where broadcast is supported; manual IP works otherwise.
- Wrong protocol version is rejected cleanly.
- Only assigned player input is accepted.
- Goals/score are host-authoritative.
- Packet loss/jitter does not cause uncontrolled state divergence.
- Disconnect and reconnect policy behaves as specified.
- 22 footballers can be synchronized within measured CPU/network budgets.

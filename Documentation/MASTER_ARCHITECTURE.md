# Master Architecture

**Status:** Proposed architecture baseline — Phase 0  
**Product:** Android-first 3D football simulation  
**Match:** 11v11 (22 footballers)  
**Initial LAN mode:** two human players, one per team; 20 AI-controlled footballers

## 1. Product boundaries

The product is a locally playable football simulation. Internet services are not part of the match critical path. The host Android device runs the authoritative match simulation and also renders its own local player view. A joining device runs a client presentation and input layer.

The architecture separates five concerns:

1. **Input:** translates touch/controller gestures into intent.
2. **Simulation:** decides authoritative football outcomes and state.
3. **Networking:** transports player intent and authoritative state.
4. **Presentation:** renders state, animation, camera, audio and UI.
5. **Platform:** Android lifecycle, device capabilities, storage and build.

Presentation must not decide match outcomes. Network packets must not directly mutate arbitrary scene objects. Game rules must not depend on UI objects.

## 2. Proposed technology

- Unity with C#.
- Universal Render Pipeline (URP) for Android-oriented scalable rendering.
- Unity Input System for touch and input abstraction.
- Mecanim Animator and Animation Rigging where justified.
- Blender-compatible FBX/glTF asset preparation pipeline.
- Unity Netcode for GameObjects (NGO) and Unity Transport are candidates, not unconditional commitments. Validate offline LAN operation, Android behaviour, host authority, packet model and package compatibility before locking versions.
- Use Unity Physics selectively for collision and rigidbody interactions. Football rules and deterministic decisions belong to the simulation layer, not arbitrary scene physics callbacks.

Record exact Unity Editor and package versions in the project manifest and this document when the Unity project is initialized. Do not silently upgrade dependencies.

## 3. Runtime composition

A single process contains these logical modules:

- **Bootstrap:** loads configuration and initializes services.
- **Match Coordinator:** owns lifecycle, phases, clock and orchestration.
- **Simulation World:** owns teams, players, ball, rules and tactical decisions.
- **Input Gateway:** validates and routes local/remote player intent.
- **Network Session:** lobby, transport, authority, snapshots and events.
- **Presentation World:** player visuals, stadium, animation, camera, audio and HUD.
- **Platform Services:** Android permissions, network status, app lifecycle and device profile.

The host runs the authoritative Simulation World. The client maintains a presentation replica and may predict only explicitly permitted local visual movement. Client prediction must never grant authority over goals, possession, fouls or match clock.

## 4. Simulation model

Use a fixed-step authoritative simulation independent of render frame rate. Begin with a configurable target of 30–60 simulation ticks/second and profile before finalizing. Rendering may run at 30/60 FPS or another device-supported rate.

All simulation positions use metres, all times use seconds, and one documented world coordinate convention must be used across every module. Prefer X/Z as the pitch plane and Y as vertical; confirm this in the Unity scene setup and document it before content production.

A match contains two Team entities, 22 Player entities (11 per team), one Ball entity, match officials/rules state, and match clock/statistics. Goalkeeper roles are explicit. Human control is an ownership/possession of input authority assigned to a PlayerIdentity, not a different player implementation. This permits later expansion to 22 human-controlled players without changing player simulation types.

## 5. System boundaries

- Match Engine owns lifecycle, clock, score, phase transitions and rule orchestration.
- Football Simulation owns authoritative player/ball state and football decisions.
- Physics owns physical integration and collision queries.
- Tactical AI produces intent for AI-controlled players; it does not directly bypass simulation validation.
- Input produces PlayerInput commands; it does not move authoritative entities directly.
- Networking serializes approved commands, snapshots and events; it does not own football rules.
- Graphics/Animation read simulation presentation data and produce visuals; animation root motion must not silently override authoritative movement.
- UI sends commands through application services and displays read-only state.
- Android/Performance modules expose capability profiles and platform services without coupling gameplay to a specific device.

## 6. Data ownership

The host owns authoritative MatchState, TeamState, PlayerState, BallState, MatchStatistics and MatchEvent sequence. Each client owns local input sampling, local UI state, camera state and visual interpolation buffers. The host validates every command against the current session, player assignment, match phase and allowed command rate.

## 7. Scene strategy

Keep scenes small and purposeful:
- Bootstrap: service registration and platform setup.
- MainMenu: navigation and settings.
- LocalLobby: host/join, team selection and readiness.
- Match: stadium, match presentation and runtime composition.
- Results: final score and statistics.

Do not make persistent gameplay state depend on scene object references. Use explicit services and data contracts.

## 8. Non-functional requirements

- Offline local match after devices connect to the same hotspot.
- Target 30 FPS baseline and 60 FPS on capable devices; these are targets, not guarantees.
- Responsive local controls, low perceived input latency and smooth remote interpolation.
- Scalable graphics tiers, memory budgets, thermal awareness and device profiling.
- Graceful handling of host/client disconnects, app pause/resume and Wi-Fi changes.
- No unverified performance or compatibility claims.

## 9. Architecture decision records

Record material decisions in `Documentation/decisions/` with context, options, decision, consequences and validation status. Initial decisions:
- ADR-001: Unity/URP/C# is the proposed engine baseline.
- ADR-002: host-authoritative local multiplayer.
- ADR-003: simulation and rendering are separate.
- ADR-004: human control is an assignment to a PlayerIdentity, not a separate entity type.

## 10. Phase 0 exit criteria

Architecture is ready for implementation only when shared contracts, dependency rules, network ownership, project version choices and test strategy have been reviewed. A document is not evidence that a feature has been implemented.

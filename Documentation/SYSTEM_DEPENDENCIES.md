# System Dependencies

## Dependency direction

The dependency graph must point inward toward stable domain contracts. Presentation and platform code may depend on application/domain interfaces; domain simulation must not depend on Unity UI, rendering, Android APIs or transport implementation details.

```mermaid
flowchart TD
  UI[UI and Mobile Controls] --> APP[Application / Match Coordinator]
  NET[Network Adapter] --> APP
  APP --> DOMAIN[Football Domain Contracts]
  SIM[Match and Football Simulation] --> DOMAIN
  AI[Tactical AI] --> DOMAIN
  PHY[Physics Adapter] --> DOMAIN
  PRES[Presentation / Animation / Camera / Audio] --> DOMAIN
  GFX[Graphics and Stadium] --> PRES
  PLATFORM[Android Platform Services] --> APP
  QA[Tests and Diagnostics] --> APP
  QA --> DOMAIN
```

## Module map

| Module | Owns | May depend on | Must not own |
|---|---|---|---|
| Core/Domain | IDs, value types, state contracts, events | BCL and approved math types | Scene objects, UI, sockets |
| Core/Application | Match lifecycle, use cases, orchestration | Domain interfaces | Rendering decisions |
| Simulation/Match | Clock, phase, score, rule sequencing | Domain, application ports | Network transport |
| Simulation/Football | Player and ball simulation | Domain, physics port | UI or packet encoding |
| Simulation/AI | Tactical intent and decision scoring | Domain, football query interfaces | Direct network writes |
| Physics | Collision and motion adapter | Domain contracts, Unity Physics adapter | Match authority policy |
| Networking | Session, serialization, transport, snapshots | Domain contracts, application ports | Football rules |
| Presentation | Visual state, animation, camera, audio | Domain read models/events | Authoritative state mutation |
| Graphics | URP, materials, stadium, crowd, effects | Presentation and asset interfaces | Match rules |
| Input | Touch mapping and command creation | Domain input contracts | Direct entity mutation |
| UI | Menus, lobby, HUD, settings | Application interfaces | Simulation internals |
| Platform | Android lifecycle, permissions, capability profile | Application/platform interfaces | Football logic |
| Diagnostics/QA | Tests, telemetry, validation | Public module interfaces | Production gameplay ownership |

## Assembly guidance

Create Unity Assembly Definition files only when the Unity project exists and the actual package graph is known. Proposed assemblies:
- Football.Domain
- Football.Application
- Football.Simulation
- Football.AI
- Football.Physics
- Football.Networking
- Football.Presentation
- Football.UI
- Football.Platform
- Football.Tests

Avoid circular references. Shared contracts live in Domain. Application defines ports/interfaces; platform/network/physics implementations adapt those ports. Keep Unity-specific code at the edges where practical.

## Cross-module communication

Use typed commands for requests and typed events for completed facts. Examples:
- Input -> `SubmitPlayerInputCommand`
- Match engine -> `MatchPhaseChangedEvent`
- Simulation -> `BallPossessionChangedEvent`
- Rules -> `GoalScoredEvent`
- Network -> `RemotePlayerInputReceivedEvent`
- Presentation consumes events/read models and never treats visual animation events as authoritative football events.

Avoid global mutable singletons. If a Unity service locator or dependency container is introduced, keep registration explicit and testable.

## Integration constraints

1. One canonical definition per shared contract.
2. No module writes another module's private state.
3. No transport types in domain contracts.
4. No scene GameObject references in serialized network contracts.
5. No frame-rate-dependent authoritative physics.
6. Changes to contracts require an ADR or documented versioned change.

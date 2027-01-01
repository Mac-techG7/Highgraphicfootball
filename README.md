# High Graphic Football

An Android-first, high-quality 3D football simulation project designed around 11v11 matches, responsive mobile controls, tactical football AI, and offline local Wi-Fi hotspot multiplayer.

## Project status

**Phase 0 — Architecture foundation.** This repository is currently establishing the shared architecture and engineering contracts. It is not yet a playable game and does not contain a compiled Unity project or production-ready football systems.

## Vision

- 22 footballers on the pitch (11 per team).
- Initial local multiplayer: two human players, one per team; AI controls the other 20 footballers.
- Host-authoritative match simulation over a local Wi-Fi hotspot, with no internet required during play.
- Console-inspired presentation scaled to Android hardware.
- Responsive eFootball-inspired controls, football physics, animation and tactical AI.
- Architecture designed to permit a future 22-human-player mode without replacing the core simulation model.

## Architecture

Read the documents in [`Documentation/`](Documentation/):

1. `MASTER_ARCHITECTURE.md` — system boundaries and overall design.
2. `SYSTEM_DEPENDENCIES.md` — dependency direction and module map.
3. `SHARED_DATA_CONTRACTS.md` — shared entities, state, events and ownership.
4. `MULTIPLAYER_ARCHITECTURE.md` — offline LAN, host authority and synchronization.
5. `FOOTBALL_SIMULATION.md` — 22-player simulation and football rules.
6. `GRAPHICS_PIPELINE.md` — URP, assets, stadium and scalability.
7. `ENGINEERING_ROADMAP.md` — twelve engineering responsibilities and staged delivery.
8. `INTEGRATION_RULES.md` — collaboration, code quality and acceptance rules.
9. `PROJECT_STATUS.md` — verified status, open decisions and next milestone.

## Proposed technology

Unity + C#, Universal Render Pipeline, Unity Input System, Mecanim/Animation Rigging, Blender-compatible asset workflow, and a validated local transport/networking solution. Exact Unity and package versions must be selected and recorded when the Unity project is initialized; do not invent or silently upgrade versions.

## Important

The architecture is a plan, not proof of implementation. No performance, graphics fidelity, network latency, Android compatibility or gameplay feature should be described as achieved until it has been implemented and tested on target devices.

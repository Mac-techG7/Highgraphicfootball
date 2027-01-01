# Engineering Roadmap — Twelve Connected Responsibilities

All roles work against the master architecture and shared contracts. One AI agent may perform multiple roles, but work ownership and acceptance criteria remain separate.

## 12 responsibilities

| Layer | Role | Purpose and dependencies | Deliverables / acceptance |
|---|---|---|---|
| 01 | Chief Architect & Technical Director | Owns system boundaries, contracts, ADRs and integration. Depends on product requirements and environment inspection. | Architecture docs, dependency map, contract baseline, roadmap, approved decisions. |
| 02 | Core Game & Match Engine | Match lifecycle, clock, phase, score, rules orchestration. Depends on Domain contracts. | Testable match state machine, match coordinator, lifecycle tests. |
| 03 | 3D Graphics & Environment | URP, stadium, pitch, materials, crowd, lighting and LOD. Depends on asset standards and presentation interfaces. | Render pipeline, stadium scene, asset import presets, device-scalable quality settings. |
| 04 | Character & Animation | Rigging, locomotion/action blend, foot placement, reactions. Depends on PlayerState and semantic animation contracts. | Validated rig, animation controller, transition tests, root-motion policy. |
| 05 | Football Physics | Ball/player collision, motion integration and contact. Depends on simulation tick and physics ports. | Ball model, kick/contact model, collision tests and profiling. |
| 06 | Gameplay & Control | Touch input, player switching, passing, shooting, dribbling and tackling commands. Depends on input contracts and player actions. | Responsive control layer, configurable layout, input validation tests. |
| 07 | Football Intelligence & Tactical AI | Formation, team shape, role behaviour, decision scoring, goalkeeper. Depends on simulation query interfaces. | 20 AI-controlled players coordinate, tactical tests and CPU profiling. |
| 08 | Networking & Multiplayer | LAN discovery, handshake, host authority, snapshots and recovery. Depends on shared DTOs and simulation ownership. | Two-device offline hotspot match, authority tests and network diagnostics. |
| 09 | Camera, Audio & Presentation | Broadcast camera, replays, crowd/ball audio and match presentation. Depends on events and visual state. | Camera modes, audio mix, replay/presentation flow. |
| 10 | UI/UX & Mobile Interaction | Menus, lobby, team selection, HUD, settings and accessibility. Depends on application interfaces. | Complete navigation, host/join flow, match HUD and responsive touch layouts. |
| 11 | Performance & Android | Build pipeline, device profiles, memory, CPU/GPU and thermal optimization. Depends on all runtime systems and target devices. | Reproducible Android builds, profiling report, quality tiers and compatibility matrix. |
| 12 | QA, Integration & Security | Cross-system validation, regressions, network and input security. Depends on all layers. | Automated tests, two-device test report, issue triage and release checklist. |

## Recommended implementation sequence

The table above lists responsibilities, not a requirement to build all visual content before gameplay. Recommended vertical-slice sequence:

1. Layer 01: approve architecture and exact Unity/package baseline.
2. Layer 02 + 05 + 06: one footballer, one ball, movement and kick prototype.
3. Layer 04: integrate locomotion and ball-action animation.
4. Layer 07: add a small tactical prototype, then scale to 22.
5. Layer 03 + 09: stadium/pitch, camera and presentation.
6. Layer 08: two-device LAN prototype, then integrate full match.
7. Layer 10: full menus, lobby and HUD.
8. Layer 11 + 12: profiling, optimization, regression and release hardening.

Networking can be prototyped early in parallel, but it must use the same contracts and authority model. Do not postpone testing hotspot assumptions until the end.

## Milestones

- M0: architecture and environment verified.
- M1: Unity project opens and Android development build runs.
- M2: single-player football vertical slice (one player, ball, movement, kick).
- M3: 22-player match simulation with basic AI.
- M4: responsive controls, animations and core match rules.
- M5: two-device offline LAN match.
- M6: stadium, graphics tiers and presentation.
- M7: optimization and release candidate.

Each milestone needs a demo, tests, known limitations and updated PROJECT_STATUS.md.

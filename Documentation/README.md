# High Graphic Football — Documentation

3D 11v11 football simulation for Android with host-authoritative local Wi-Fi multiplayer. Engine: Unity 6000.3 LTS (proposed, ADR-001), C#, URP, Netcode for GameObjects 2.14.0.

**Every engineer (human or AI) reads the documents in this order before writing code.**

| # | Document | What it answers |
|---|---|---|
| 1 | [MASTER_ARCHITECTURE](MASTER_ARCHITECTURE.md) | What are we building; the ten rules; the 18 systems and their owners; lifecycle; units and time; tick policy |
| 2 | [SHARED_DATA_CONTRACTS](SHARED_DATA_CONTRACTS.md) | Every shared type: who owns it, who writes it, how it replicates, wire sizes; change protocol |
| 3 | [SYSTEM_DEPENDENCIES](SYSTEM_DEPENDENCIES.md) | What may depend on what; assembly table; data flow; update order; pinned packages |
| 4 | [PROJECT_STRUCTURE](PROJECT_STRUCTURE.md) | Where every file lives; naming rules; scenes; asset pipeline folders; configuration; tests |
| 5 | [INTEGRATION_RULES](INTEGRATION_RULES.md) | Naming, events, lifecycle, change control, automated architecture tests, QA strategy, security baseline |
| 6 | [ENGINEERING_RESPONSIBILITY_MAP](ENGINEERING_RESPONSIBILITY_MAP.md) | The specification for each of the 12 layers, the mandatory pre-flight, the engineer prompt template |
| 7 | [ENGINEERING_ROADMAP](ENGINEERING_ROADMAP.md) | Milestones M0–M12 with exit gates, layer schedule, risk register |
| 8 | [MULTIPLAYER_ARCHITECTURE](MULTIPLAYER_ARCHITECTURE.md) | Host authority, discovery, join, snapshots, prediction, interpolation, reconciliation, reconnection, Android hotspot facts |
| 9 | [FOOTBALL_SIMULATION](FOOTBALL_SIMULATION.md) | World, tick pipeline, movement, actions, ball physics model, rules, AI, statistics, replays |
| 10 | [GRAPHICS_PIPELINE](GRAPHICS_PIPELINE.md) | Render pipeline, quality tiers, footballers and animation, stadium/crowd, Blender → Unity pipeline, cameras |
| 11 | [MOBILE_CONTROLS](MOBILE_CONTROLS.md) | Control set, input path and latency budget, aim assist, charge, buffering, switching, layouts |
| 12 | [PERFORMANCE_STRATEGY](PERFORMANCE_STRATEGY.md) | Targets, frame budgets, techniques, thermal scaling, measurement protocol, CI gates |
| 13 | [DECISIONS](DECISIONS.md) | Architecture decision records and open change requests |
| 14 | [PROJECT_STATUS](PROJECT_STATUS.md) | What exists, what is verified, what is unverified, decisions awaiting approval, next layer |

Reference material: [`reference/ENVIRONMENT_AND_PACKAGE_AUDIT.md`](reference/ENVIRONMENT_AND_PACKAGE_AUDIT.md) (environment inspection, verified package versions, Android facts), [`reference/manifest.unity-6000.3.candidate.json`](reference/manifest.unity-6000.3.candidate.json) + [`reference/README.md`](reference/README.md) (how to apply it), [`reference/contract-self-check-output.txt`](reference/contract-self-check-output.txt) (evidence).

Diagrams: Mermaid sources are embedded in the documents; pre-rendered PNGs are in [`diagrams/`](diagrams/) (`python3 scripts/render_diagrams.py`).

Status of everything: see [PROJECT_STATUS](PROJECT_STATUS.md). All documents are **v1.0 — proposed, awaiting review**.

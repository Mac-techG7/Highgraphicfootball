# Engineering Roadmap — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Method** | Incremental, testable milestones. Each milestone has an exit gate with evidence; no milestone starts before the previous gate is reviewed (parallel work inside a milestone is encouraged). |
| **Estimates** | Deliberately not given in calendar time until Layer 2 has run one milestone; then each layer estimates its own next milestone in engineering days. |

---

## 1. Milestones

| Milestone | Goal | Lead layers | Exit gate (evidence required) |
|---|---|---|---|
| **M0 Architecture** | Contracts, documents, environment audit | 1 | This document set reviewed; decisions in DECISIONS approved or amended |
| **M1 Foundation** | Unity 6000.3 project with pinned manifest, all asmdefs, `GameApp`/`AppFlow`, `SimRunner` driving a headless world, CI (EditMode tests + Android build) | 2, 11, 12 | Project opens with zero compile errors; contracts self-check and Unity tests pass in CI; APK builds |
| **M2 Headless vertical slice** | 22 footballers move, ball physics v1, pass/shot, goals/out of play/kick-off loop, simple AI (chase + formation), replays record | 2, 5, 7 | FOOTBALL_SIMULATION §10 tests green; 10-minute AI-vs-AI soak; determinism and zero-alloc tests pass |
| **M3 Network spike (GO/NO-GO)** | NGO session over a real hotspot, input/snapshot pipeline, prediction of own footballer, discovery + manual IP, Android hotspot plugin v1 | 8, 11 | Two phones move two footballers against each other with ≤ 100 ms RTT; compatibility matrix started; **decision on ADR-001 upgrade path** |
| **M4 Visual slice** | Stadium, pitch, goals/nets, crowd, lighting scenes, 22 rigged footballers with locomotion, broadcast camera | 3, 4, 9 | 30 FPS on the Low-tier reference device in a full scene (measured); asset validators in CI |
| **M5 Controls** | Full control set on touch + gamepad, switching, charge, buffering, aim assist, HUD v1 | 6, 10 | MOBILE_CONTROLS §7; latency measured on device |
| **M6 Intelligence & tactics** | Formations, team shape, roles, decisions, goalkeeper brain, difficulty levels, tactics UI | 7, 10 | AI soak statistics plausible on all difficulties; AI CPU within budget (measured) |
| **M7 Rules & presentation complete** | Offside, fouls, cards, advantage, all set pieces, period flow, audio, commentary hooks, replays, cinematics | 2, 9 | Rules tests green; every `MatchEventId` has a presentation behaviour; full match playable single-player end to end |
| **M8 Multiplayer complete** | Lobby, approval/PIN, reconnection, pause consent, 2-human match over hotspot, diagnostics | 8, 10, 11 | 10-minute 2-phone match with reconnect after Wi-Fi toggle; network tests green; compatibility matrix ≥ 6 devices |
| **M9 Performance** | Device tiers, thermal scaling, memory targets, CI perf gates, optimisation pass | 11, 3, 4 | PERFORMANCE_STRATEGY targets measured on the matrix; deviations recorded |
| **M10 QA, integration, security** | Full regression, traceability matrix, security hardening, release checklist | 12, all | Zero critical defects; security checklist signed; milestone gates re-verified |
| **M11 Content & polish** | Second stadium, more formations/teams, kit variants, settings, accessibility | 3, 4, 7, 10 | Content validators green; playtest sign-off |
| **M12 22-human validation** | Load test with 21 virtual clients + host; bandwidth and CPU measurements; fixes | 8, 11, 12 | Report with numbers; architecture confirmed or change requests filed |

---

## 2. Layer schedule

```mermaid
gantt
    title Layers per milestone (M1–M10)
    dateFormat YYYY-MM-DD
    axisFormat %m/%d
    section Milestones
    M1 Foundation           :m1, 2027-01-12, 14d
    M2 Headless slice       :m2, after m1, 21d
    M3 Network spike        :m3, after m2, 18d
    M4 Visual slice         :m4, after m2, 28d
    M5 Controls             :m5, after m4, 18d
    M6 AI and tactics       :m6, after m2, 21d
    M7 Rules and presentation :m7, after m5, 28d
    M8 Multiplayer complete :m8, after m3, 21d
    M9 Performance          :m9, after m7, 18d
    M10 QA and security     :m10, after m8, 21d
```

Dates in the chart are placeholders for sequencing only (see "Estimates"); the dependencies are the binding part: M3 and M4 and M6 can run in parallel after M2; M8 depends on M3 and M5; M10 depends on M7, M8 and M9.

---

## 3. Definition of done for every milestone

1. Code merged behind the owning layer's assembly; architecture tests green.
2. Tests listed in the layer's spec exist and pass in CI (output pasted in PROJECT_STATUS).
3. Device evidence for anything the spec calls "measured".
4. `PROJECT_STATUS.md` and touched documents updated.
5. Demo to the Technical Director (a 5-minute recorded clip for device work).

---

## 4. Risk register (top 8)

| Risk | Impact | Mitigation | Owner |
|---|---|---|---|
| Hotspot routing/broadcast fails on some OEM devices | multiplayer unusable on those devices | M3 gate on a 6-device matrix early; manual IP + system tethering fallback; `bindProcessToNetwork` | 8, 11 |
| NGO 2.x line stops receiving fixes while we stay on 6000.3 | missing fixes | NGO 2.14.0 is current (2026-11); upgrade gate to 6000.7/NGO 3.x after M3 (ADR-001) | 1 |
| 22 skinned footballers + crowd exceeds Low-tier GPU | cannot ship 30 FPS on low devices | LOD/billboard crowd from day one; M4 measures the Low tier first | 3, 4, 11 |
| Prediction code diverges from host movement code | visible corrections | single `StepPlayer` function used by both; reconciliation tests with injected latency | 2, 8 |
| Animation–simulation mismatch (foot sliding, late kicks) | feel | shared `FootballActionSpec`; `ActionPhase` alignment; playtest in M5 | 4, 6 |
| Thermal throttling in long matches | frame drops | `QualityGovernor` from M4; measured in M9 | 11 |
| Unity/package versions drift between engineers | "works on my machine" | pinned `manifest.json` + `packages-lock.json`; editor version in `ProjectSettings/ProjectVersion.txt`; CI uses the same version | 11, 12 |
| Scope creep (stadium editor, online play, licensed content) | schedule | v1 scope frozen in MASTER_ARCHITECTURE §11; changes go through DECISIONS | 1 |

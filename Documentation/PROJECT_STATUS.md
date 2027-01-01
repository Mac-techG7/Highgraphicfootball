# Project Status — High Graphic Football

| | |
|---|---|
| **Repository** | https://github.com/Mac-techG7/Highgraphicfootball (branch `main`) |
| **Last updated** | 2027-01-02 by Layer 1 (Chief Architect & Technical Director) |
| **Phase** | M0 Architecture — complete, awaiting review and approvals |

Every engineering layer appends to this file when it finishes a work session: what it built, what it verified (with evidence), what is unverified, open questions. **Never mark something verified without a number, a command output or a device name.**

---

## 1. Summary

| Area | State | Evidence |
|---|---|---|
| Architecture documents (14 documents) | **Written, proposed** | `Documentation/` |
| Shared data contracts (`HighGraphicFootball.Contracts`, 13 source files + asmdef) | **Compile-verified outside Unity; self-check 32/32 passed** | `Documentation/reference/contract-self-check-output.txt` |
| Contracts compiled inside Unity | **Not done** — Unity is not installed in the architecture environment | — |
| Unity project (`ProjectSettings/`, scenes, asmdefs other than Contracts) | **Not created** — first task of Layer 2 (M1) | — |
| Android hotspot plugin | **Not built** — design in MULTIPLAYER_ARCHITECTURE §9 | — |
| Any gameplay, graphics, AI, networking, UI code | **Not started** (by design: architecture first) | — |
| Performance measurements | **None** — all figures are targets/budgets | — |
| Multiplayer on real devices | **Unverified** | — |

## 2. What Layer 1 built and verified

- `Assets/HighGraphicFootball/Scripts/HighGraphicFootball.Contracts/` — the normative contracts: constants, identifiers, enums, player/ball/team/match/statistics/event/network structs, bit serialisation, quantisation, cross-layer interfaces. `noEngineReferences` asmdef included.
- `Tools/ContractCompile/` — `check.sh` compiles the contracts with **.NET Standard 2.1 / C# 9** (Unity's API profile) together with the official `Unity.Mathematics` 1.3.3 sources and runs a 32-assertion self-check (bit writer/reader round trip, every wire struct round trip, size budgets, quantisation error, overrun protection, clock math, identifier invariants).
- Measured facts from the self-check: full 22-player snapshot **583 bytes**; input batch **44 bytes**; player input **10 bytes**; position quantisation step 2.4 / 1.3 / 3.7 mm (X/Y/Z); velocity step 1.4 mm/s; yaw step 0.005°. Compile result: 0 warnings, 0 errors.
- Environment and package audit: `Documentation/reference/ENVIRONMENT_AND_PACKAGE_AUDIT.md`.
- Diagrams: 19 Mermaid diagrams render cleanly (`python3 scripts/render_diagrams.py`, 19/19).

## 3. Unverified / assumptions to confirm at M1

| Item | How to confirm |
|---|---|
| Contracts compile in Unity 6000.3 with `noEngineReferences` and a reference to `Unity.Mathematics` | Open project, zero console errors |
| Bundled package versions (URP, Shader Graph, uGUI) for the chosen editor | Package Manager → record in this file |
| `com.unity.transport` 2.6.0 vs 2.7.5 with NGO 2.14.0 | M3 spike |
| Android `minSdk 30` device share | product owner |
| Hotspot routing and broadcast behaviour on real phones | MULTIPLAYER_ARCHITECTURE §9.3 matrix |

## 4. Decisions awaiting approval

See [DECISIONS](DECISIONS.md). Those marked *needs approval*: **ADR-001** (Unity 6000.3 LTS + NGO 2.14.0 baseline, with a planned upgrade gate to 6000.7/NGO 3.x) and **ADR-008** (Android minimum SDK 30). **ADR-009** (project name High Graphic Football, namespace root `HighGraphicFootball.*`) was approved by the owner on 2027-01-02 and applied to the contracts, tooling and all documents.

Also to confirm with the owner: the **Low-tier reference device** that defines "30 FPS minimum" (PERFORMANCE_STRATEGY §1 lists candidate classes, no specific model), default match length (5-minute halves displaying 45:00 is the proposal), and the v1 scope freeze (MASTER_ARCHITECTURE §11).

## 5. Next engineering layer

**Layer 2 — Core Game & Match Engine Engineer**, milestone M1 (ENGINEERING_ROADMAP): create the Unity 6000.3 project from the candidate manifest, create every asmdef from SYSTEM_DEPENDENCIES §1.1, make the contracts compile in the Editor, add the architecture tests of INTEGRATION_RULES §5, implement `GameApp`/`AppFlow`/`GameServices`/`MatchRuntime`/`SimRunner` driving a headless `MatchWorld` with 22 footballers, and stand up CI (EditMode tests + Android build). Spec: ENGINEERING_RESPONSIBILITY_MAP §2.

## 6. Change log

| Date | Layer | Change |
|---|---|---|
| 2027-01-02 | 1 | Architecture v1.0 published; contracts compile-checked; self-check 32/32 |
| 2027-01-02 | 1 | Project renamed from the working title "Touchline" to High Graphic Football (ADR-009) at the owner's request; contracts re-verified (32/32) |

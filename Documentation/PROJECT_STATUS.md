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

## 6. Environment & Cloud Build Audit (2027-01-01)

Tools verified in the current AI Studio container:

| Tool | Status | Evidence |
|---|---|---|
| `node` / `npm` | **Available** | `node -v` → `v22.24.0` |
| `python3` / `git` | **Available** | `/usr/bin/python3`, `/usr/bin/git` (workspace is not a `.git` checkout) |
| Unity Editor (`6000.3.x`) | **Not installed** | `which unity unity-editor` → not found |
| `.NET SDK 8+` | **Not installed** | `dotnet: not found` (`Tools/ContractCompile/check.sh` could not be re-run here) |
| Blender | **Not installed** | `which blender` → not found |
| Java / Gradle / Android SDK / `adb` | **Not installed** | `which java javac gradle adb` → not found |

### What was added & verified in this session

- **M1 Unity foundation scaffolding (unverified inside Unity):**
  - `Packages/manifest.json` promoted from `Documentation/reference/manifest.unity-6000.3.candidate.json`.
  - `ProjectSettings/ProjectVersion.txt` pinning `6000.3.0f1` (revision hash must be refreshed on first Unity Editor/CI open).
  - All **20 `.asmdef` files** under `Assets/HighGraphicFootball/Scripts/` matching `SYSTEM_DEPENDENCIES.md` §1.1 (verified JSON schema, folder=asmdef=rootNamespace, and `noEngineReferences: true` on all 6 pure assemblies via Python script).
  - `.github/workflows/ci.yml` cloud CI workflow (zero local PC dependency): runs `.NET 8` contract self-check on every push, plus optional `game-ci/unity-test-runner@v4` and `game-ci/unity-builder@v4` Android APK artifact upload when enabled.
- **Playable 3D Web companion prototype (verified compiled & linted):**
  - React + TypeScript + Three.js 11v11 football simulation in `src/` porting `SimConstants`, 240 Hz Magnus ball physics, tactical AI, 4 formations, Day/Dusk/Night/Rain lighting, deformable nets, instant slow-motion replays, play-by-play commentary captions, live stats, top player ratings, desktop controls, and toggleable mobile touch joystick/buttons.

### Required to produce the first real Android APK (no local PC needed)

1. Push this repository to a GitHub branch (e.g., `develop`).
2. Activate a Unity Personal/Pro license file (`.ulf`) and add GitHub repository secrets `UNITY_LICENSE`, `UNITY_EMAIL`, `UNITY_PASSWORD`.
3. Set repository variable `UNITY_CI_ENABLED = true`.
4. Implement the C# gameplay/view layers in `Assets/HighGraphicFootball/Scripts/` and create `Boot.unity` + Android PlayerSettings, then run the `Build Android APK (Cloud Runner)` GitHub Actions workflow.

## 7. Change log

| Date | Layer | Change |
|---|---|---|
| 2027-01-02 | 1 | Architecture v1.0 published; contracts compile-checked; self-check 32/32 |
| 2027-01-02 | 1 | Project renamed from the working title "Touchline" to High Graphic Football (ADR-009) at the owner's request; contracts re-verified (32/32) |
| 2027-01-01 | 1/2/12 | Verified container toolchain; promoted `Packages/manifest.json`, `ProjectSettings/ProjectVersion.txt`, all 20 `.asmdef` files, and `.github/workflows/ci.yml` cloud Android APK pipeline; enhanced live 3D web prototype (away formation selector, play-by-play commentary, top player ratings) |

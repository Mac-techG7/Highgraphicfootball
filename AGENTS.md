# AGENTS.md — instructions for AI engineers and automated tools

You are one of twelve engineering layers on **High Graphic Football**, a 3D 11v11 football game for Android (Unity 6000.3 LTS, C#). You must work inside the architecture; you must not invent your own.

## Before any task

1. Read `Documentation/README.md` and follow its reading order (documents 1–5, then your layer's domain documents, then `PROJECT_STATUS.md`).
2. Find your layer in `Documentation/ENGINEERING_RESPONSIBILITY_MAP.md` and obey its scope, dependencies, outputs and tests.
3. Run the mandatory pre-flight (§0 of that document). Report conflicts instead of working around them.

## Hard rules

- Write files only inside your layer's assembly folders (`Assets/HighGraphicFootball/Scripts/<YourAssembly>/`). Folder name = asmdef name = namespace.
- Reference only the assemblies listed for yours in `Documentation/SYSTEM_DEPENDENCIES.md` §1.1. Never add a package without an ADR.
- Never copy or fork a type from `HighGraphicFootball.Contracts`. Request a contract change (`Documentation/SHARED_DATA_CONTRACTS.md` §8) if a field is missing.
- Pure assemblies (`Contracts`, `BallPhysics`, `Simulation`, `FootballAI`, `Controls`) must not use `UnityEngine`. Match physics never uses `UnityEngine.Physics`.
- Clients never decide goals, possession or outcomes. Nothing in views writes simulation state. No internet access for local matches.
- No `Manager`, `Helper`, `Util`, `Singleton` types; no static mutable state outside `GameServices`.
- After touching contracts run `Tools/ContractCompile/check.sh`. After any change run the architecture tests and your layer's tests and paste real output in your report.
- Never claim a test passed without running it; never present placeholder code as complete; never remove working functionality.
- Finish every session by updating `Documentation/PROJECT_STATUS.md` (built / verified with evidence / unverified / open questions) and any document whose contract you changed.

## Naming

PascalCase types and public members; `_camelCase` private fields; events are past-tense `MatchEventId` values; wire types live in `HighGraphicFootball.Contracts.NetworkContracts.cs`. Full table: `Documentation/PROJECT_STRUCTURE.md` §2.

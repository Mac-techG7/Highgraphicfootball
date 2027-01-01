# High Graphic Football

Realistic 3D 11v11 football for Android with host-authoritative local Wi-Fi hotspot multiplayer — no internet required for a match.

**Status: architecture phase (M0). No gameplay code exists yet.** The shared data contracts are written and compile-verified outside Unity; everything else is specified and waiting for the engineering layers.

## Start here

1. [`Documentation/README.md`](Documentation/README.md) — the reading order for every engineer.
2. [`Documentation/MASTER_ARCHITECTURE.md`](Documentation/MASTER_ARCHITECTURE.md) — the rules and the system map.
3. [`Documentation/ENGINEERING_RESPONSIBILITY_MAP.md`](Documentation/ENGINEERING_RESPONSIBILITY_MAP.md) — your layer's specification and the mandatory pre-flight.
4. [`Documentation/PROJECT_STATUS.md`](Documentation/PROJECT_STATUS.md) — what is real, what is verified, what is not.

## Repository layout

| Path | Purpose |
|---|---|
| `Assets/HighGraphicFootball/` | All first-party Unity content (scripts per assembly, art, audio, prefabs, scenes, data, settings) |
| `Assets/HighGraphicFootball/Scripts/HighGraphicFootball.Contracts/` | Normative shared data contracts (engine-free; compile with `dotnet` or Unity) |
| `Documentation/` | Architecture, decisions, status, research evidence, diagrams |
| `Tools/ContractCompile/` | `check.sh` — compiles the contracts under .NET Standard 2.1 / C# 9 and runs the self-check |
| `Tools/Android/`, `Tools/Build/` | Hotspot plugin source and build scripts (to be created by Layers 11/12) |
| `ArtSource/` | Blender and texture sources — never imported by Unity |
| `scripts/` | `render_diagrams.py` (Mermaid → PNG) |

## Verify the contracts without Unity

```bash
DOTNET=~/.dotnet/dotnet bash Tools/ContractCompile/check.sh   # needs .NET SDK 8+; fetches Unity.Mathematics sources once
```

Expected: `ALL 32 CHECKS PASSED`.

## Engineering rules (summary)

Host-authoritative simulation; rendering never feeds gameplay; one shared contract set; dependencies point one way; fixed 60 Hz tick; no internet for local matches; measure before claiming. Full rules: `Documentation/MASTER_ARCHITECTURE.md` and `Documentation/INTEGRATION_RULES.md`.

# Project Structure — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Scope** | Folder layout, assembly boundaries, namespaces, file placement, asset and scene organisation, configuration, tests, documentation. |
| **Rule** | Every file has exactly one correct home. If you cannot find it here, ask Layer 1 before creating a new top-level folder. |

The repository root **is** the Unity project root (Unity generates `ProjectSettings/` and `Packages/packages-lock.json` on first open).

---

## 1. Repository layout

```
HighGraphicFootball/                              ← repository root = Unity project root
├── Assets/
│   ├── HighGraphicFootball/                      ← ALL first-party content. Nothing first-party lives outside this folder.
│   │   ├── Scripts/                    ← one folder per assembly; folder name == asmdef name == namespace root
│   │   │   ├── HighGraphicFootball.Contracts/
│   │   │   │   ├── HighGraphicFootball.Contracts.asmdef
│   │   │   │   ├── SimConstants.cs
│   │   │   │   ├── Identifiers.cs
│   │   │   │   ├── Enums.cs
│   │   │   │   ├── PlayerContracts.cs
│   │   │   │   ├── BallContracts.cs
│   │   │   │   ├── TeamContracts.cs
│   │   │   │   ├── MatchContracts.cs
│   │   │   │   ├── StatisticsContracts.cs
│   │   │   │   ├── EventContracts.cs
│   │   │   │   ├── NetworkContracts.cs
│   │   │   │   ├── Interfaces.cs
│   │   │   │   └── Serialization/
│   │   │   │       ├── NetSerialization.cs
│   │   │   │       └── Quantization.cs
│   │   │   ├── HighGraphicFootball.BallPhysics/
│   │   │   │   ├── FootballBallPhysics.cs
│   │   │   │   ├── KickSolver.cs
│   │   │   │   └── Collision/
│   │   │   ├── HighGraphicFootball.Simulation/
│   │   │   │   ├── MatchWorld.cs
│   │   │   │   ├── SimRunner.cs            (MonoBehaviour adapter lives in Game; this is the pure stepper)
│   │   │   │   ├── SimRandom.cs
│   │   │   │   ├── Systems/
│   │   │   │   │   ├── InputGatherer.cs
│   │   │   │   │   ├── MovementSystem.cs
│   │   │   │   │   ├── PossessionSystem.cs
│   │   │   │   │   ├── ActionSystem.cs
│   │   │   │   │   ├── TackleSystem.cs
│   │   │   │   │   ├── RulesSystem.cs
│   │   │   │   │   ├── RefereeSystem.cs   (offside, fouls, cards)
│   │   │   │   │   ├── SetPieceDirector.cs
│   │   │   │   │   ├── MatchClock.cs
│   │   │   │   │   ├── StatisticsSystem.cs
│   │   │   │   │   └── AnimationStateBuilder.cs
│   │   │   │   ├── Replay/ReplayRecorder.cs, ReplayFrame.cs, ReplayPlayer.cs
│   │   │   │   └── Validation/SimulationDiagnostics.cs
│   │   │   ├── HighGraphicFootball.FootballAI/
│   │   │   │   ├── TacticalBrain.cs          (IAiBrain)
│   │   │   │   ├── DecisionScorer.cs
│   │   │   │   ├── FormationPositioning.cs
│   │   │   │   ├── GoalkeeperBrain.cs
│   │   │   │   └── Steering/AiSteering.cs    (AiDecision → PlayerInput)
│   │   │   ├── HighGraphicFootball.Controls/
│   │   │   │   ├── ControlScheme.cs
│   │   │   │   ├── CameraRelativeMapping.cs
│   │   │   │   ├── AimAssist.cs
│   │   │   │   ├── ActionBuffer.cs
│   │   │   │   ├── PlayerSwitching.cs
│   │   │   │   └── HumanInputSource.cs       (IInputSource)
│   │   │   ├── HighGraphicFootball.Networking/
│   │   │   │   ├── NetSession.cs            (owns NetworkManager usage)
│   │   │   │   ├── NetMessageRouter.cs
│   │   │   │   ├── SnapshotSender.cs
│   │   │   │   ├── SnapshotBuffer.cs
│   │   │   │   ├── InputSender.cs
│   │   │   │   ├── InputBuffer.cs           (host side)
│   │   │   │   ├── PredictionReconciler.cs
│   │   │   │   ├── ClientWorld.cs           (IPresentationWorld on clients)
│   │   │   │   ├── ConnectionApproval.cs
│   │   │   │   ├── Discovery/DiscoveryBeacon.cs, DiscoveryProbe.cs
│   │   │   │   └── Transport/UdpSocketTransport.cs (raw UDP for discovery only)
│   │   │   ├── HighGraphicFootball.Input/
│   │   │   │   ├── InputActionsAdapter.cs
│   │   │   │   ├── InputSampler.cs
│   │   │   │   └── GamepadRumble.cs
│   │   │   ├── HighGraphicFootball.Character/
│   │   │   │   ├── FootballerView.cs
│   │   │   │   ├── PlayerAnimatorDriver.cs
│   │   │   │   ├── KitMaterialApplier.cs
│   │   │   │   ├── Rig/FootIkSolver.cs, LookAtDriver.cs
│   │   │   │   └── Lod/FootballerLod.cs
│   │   │   ├── HighGraphicFootball.Graphics/
│   │   │   │   ├── Stadium/StadiumRenderer.cs, StadiumLighting.cs
│   │   │   │   ├── Pitch/PitchRenderer.cs, PitchDecalDriver.cs
│   │   │   │   ├── Crowd/CrowdRenderer.cs, CrowdAnimator.cs
│   │   │   │   ├── Effects/WeatherEffects.cs, BallTrail.cs
│   │   │   │   ├── Quality/QualityPreset.cs, QualitySettingsApplier.cs
│   │   │   │   └── RendererFeatures/ (URP renderer features, if any)
│   │   │   ├── HighGraphicFootball.Camera/
│   │   │   │   ├── MatchCameraRig.cs
│   │   │   │   ├── BroadcastCamera.cs, DynamicCamera.cs
│   │   │   │   ├── ReplayCamera.cs
│   │   │   │   └── CameraShake.cs
│   │   │   ├── HighGraphicFootball.Audio/
│   │   │   │   ├── MatchAudioDirector.cs
│   │   │   │   ├── CrowdAudioDriver.cs
│   │   │   │   ├── KickSoundMapper.cs
│   │   │   │   └── CommentaryHooks.cs
│   │   │   ├── HighGraphicFootball.Presentation/
│   │   │   │   ├── ReplayDirector.cs
│   │   │   │   ├── GoalCelebrationDirector.cs
│   │   │   │   ├── MatchPresentationDirector.cs
│   │   │   │   └── SceneTransition.cs
│   │   │   ├── HighGraphicFootball.UI/
│   │   │   │   ├── MatchHud.cs
│   │   │   │   ├── MainMenuScreen.cs, LobbyScreen.cs, ResultsScreen.cs
│   │   │   │   ├── Multiplayer/HostScreen.cs, JoinScreen.cs, ManualIpDialog.cs
│   │   │   │   ├── Touch/TouchJoystick.cs, TouchButton.cs, TouchControlLayout.cs
│   │   │   │   └── Widgets/IndicatorWidget.cs, PlayerMarker.cs, RadarWidget.cs
│   │   │   ├── HighGraphicFootball.Platform/
│   │   │   │   ├── DeviceTierDetector.cs
│   │   │   │   ├── QualityGovernor.cs
│   │   │   │   ├── ThermalMonitor.cs
│   │   │   │   ├── MemoryMonitor.cs
│   │   │   │   ├── ProfilingMarkers.cs
│   │   │   │   └── Android/AndroidHotspotBridge.cs, AndroidPermissionPrompt.cs
│   │   │   ├── HighGraphicFootball.Game/
│   │   │   │   ├── GameApp.cs, AppFlow.cs, GameServices.cs
│   │   │   │   ├── MatchRuntime.cs
│   │   │   │   ├── SimRunnerBehaviour.cs     (the MonoBehaviour that drives SimRunner)
│   │   │   │   ├── SceneLoading/SceneLoader.cs
│   │   │   │   └── Installers/              (one IServiceInstaller per layer: NetworkingInstaller.cs, GraphicsInstaller.cs, …)
│   │   │   ├── HighGraphicFootball.Tools/Editor/      (asmdef: Editor only)
│   │   │   │   ├── Validation/AsmdefRuleTests.cs, AssetReferenceValidator.cs
│   │   │   │   ├── Bake/StadiumBakeWindow.cs
│   │   │   │   └── Bench/BenchmarkRunner.cs
│   │   │   └── Tests/
│   │   │       ├── HighGraphicFootball.Tests.Simulation/ (EditMode)
│   │   │       ├── HighGraphicFootball.Tests.Networking/ (EditMode)
│   │   │       ├── HighGraphicFootball.Tests.PlayMode/
│   │   │       └── HighGraphicFootball.Tests.Editor/
│   │   ├── Art/
│   │   │   ├── Characters/    Footballers/ (fbx, materials), Kits/, Faces/, Animations/ (controller + clips)
│   │   │   ├── Environments/  Stadiums/<name>/ (meshes, materials, lightmaps), Pitch/, Props/, Sky/
│   │   │   ├── Effects/       VFX/ (particles, shaders), Decals/
│   │   │   ├── UI/            Atlases/, Fonts/, Icons/, Animation/
│   │   │   └── Crowd/         Impostors/, Cards/
│   │   ├── Audio/              Ambience/, Crowd/, Kicks/, Whistle/, UI/, Commentary/, Mixers/
│   │   ├── Prefabs/            Footballer.prefab, Ball.prefab, Goal.prefab, Stadium/<name>.prefab, UI/<screens>, FX/<effects>
│   │   ├── Scenes/             Boot.unity, MainMenu.unity, Lobby.unity, Stadium_Arena.unity, Lighting/LS_Day.unity, LS_Dusk.unity, LS_Night.unity, LS_Rain.unity
│   │   ├── Data/               Formations/, Teams/, FootballActionSpec/, AiParameters/, ControlLayouts/, QualityTiers/, CameraPresets/, AudioMixerSettings/
│   │   ├── Settings/           URP/ (UniversalRPAsset per tier), Input/ (HighGraphicFootballControls.inputactions)
│   │   └── Plugins/Android/    hgf-hotspot.aar + AndroidManifest.xml fragment (permissions)
│   └── Plugins/                ← third-party native plugins only (none expected)
├── ArtSource/                          ← NEVER imported by Unity
│   ├── Blender/                        .blend files, export presets
│   ├── TextureSource/                  .psd/.kra/.exr working files
│   └── AudioSource/                    sessions, stems
├── Documentation/                      ← this folder (architecture, decisions, research)
│   ├── diagrams/                       rendered PNGs (generated)
│   └── reference/                      audit evidence, candidate manifest
├── Tools/
│   ├── ContractCompile/                standalone dotnet compile check for Contracts
│   ├── Android/                        hotspot plugin source (Kotlin) + gradle wrapper
│   └── Build/                          build scripts (CI entry points)
├── scripts/                            repo-level helper scripts (diagram rendering, checks)
├── Packages/manifest.json              pinned package versions (candidate in Documentation/reference)
├── ProjectSettings/                    generated by Unity — commit, never hand-edit
├── .editorconfig  .gitignore  README.md  AGENTS.md
└── Documentation/README.md             index of all documents
```

---

## 2. Naming conventions (binding)

| Thing | Convention | Example |
|---|---|---|
| Assembly / asmdef | `HighGraphicFootball.<Layer>[.<Sub>]`, folder name identical | `HighGraphicFootball.FootballAI` |
| Namespace | equals assembly name; nested by feature folder | `HighGraphicFootball.Simulation.Systems` |
| Classes, methods, properties, events | PascalCase | `SnapshotBuffer`, `TryConsume` |
| Local variables, parameters | camelCase | `snapshotTick` |
| Private fields | `_camelCase` | `_inputHistory` |
| Public/serialized fields | PascalCase property or `[SerializeField] private` | |
| Interfaces | `I` + PascalCase | `IInputSource` |
| Enum types | noun + `State`/`Type`/`Id`/`Mode` suffix where ambiguous | `MatchPhase`, `KickType`, `MatchEventId` |
| Enum members | PascalCase, never prefixed with the type name | `KickType.ShortPass` ✔, `KickType.KickShortPass` ✘ |
| Flags enums | plural noun, `[Flags]` | `InputButtons`, `PlayerStateFlags` |
| Match events | past-tense verb phrase in `MatchEventId` | `GoalScored`, `FoulCommitted` |
| Network messages | noun, `NetworkMessageType` value | `InputBatch`, `Snapshot`, `JoinAccept` |
| MonoBehaviour suffixes | `…View` (reads world), `…Driver` (feeds a Unity component), `…Director` (presentation sequencing), `…Installer` (registers services), `…Behaviour` (engine adapter of a pure class) | `FootballerView`, `PlayerAnimatorDriver` |
| Assets | PascalCase, underscores for variants, type suffix | `FB_Striker_01_run.fbx`, `M_Kit_Home_A.mat`, `SO_Formation_433.asset` |
| Scenes | PascalCase; lighting scenes prefixed `LS_` | `Stadium_Arena.unity` |
| Test files | `<ClassName>Tests.cs` in the mirroring folder | `Systems/MovementSystemTests.cs` |

**Forbidden names:** `Manager` (except Unity's own `NetworkManager`), `Helper`, `Util(s)`, `Singleton`, `GodObject`. One responsibility per class; if the only name you can find is `Manager`, the class has too many responsibilities.

---

## 3. Assembly boundary rules

1. **One asmdef per folder listed in §1.** No assembly definitions inside sub-folders; sub-folders are namespaces only.
2. **`noEngineReferences: true`** for Contracts, BallPhysics, Simulation, FootballAI, Controls and their tests. These must compile with `dotnet` (Contracts already does — see `Tools/ContractCompile`).
3. **`autoReferenced: false`** on every project asmdef so nothing leaks into `Assembly-CSharp`. `Assembly-CSharp` must stay empty; the CI check fails on any `.cs` outside a project asmdef folder.
4. **References are explicit and minimal.** Add a reference only if [SYSTEM_DEPENDENCIES](SYSTEM_DEPENDENCIES.md) allows it.
5. **Editor code** goes in `HighGraphicFootball.Tools/Editor` or a sibling `Editor/` folder of the owning assembly with its own Editor-only asmdef (`HighGraphicFootball.<Layer>.Editor`).
6. **No `#if UNITY_EDITOR` inside runtime logic paths.** Editor-only behaviour is injected through `GameServices` in the Editor (e.g. cheat overlays).

---

## 4. Scene organisation

| Scene | Role | Contents |
|---|---|---|
| `Boot` | Persistent | `GameApp` only. Loaded first, never unloaded. |
| `MainMenu` | Menu | Menu UI canvas, background presentation |
| `Lobby` | Setup | Team/formation/half-length selection; host/join multiplayer UI |
| `Stadium_Arena` | Match (additive lighting scenes) | Static stadium, pitch, goals, lights, reflection probe, audio emitters, `MatchSpawnRoot` with 22 spawn markers; **no footballer or ball instances** — `MatchRuntime` instantiates them |
| `LS_Day`, `LS_Dusk`, `LS_Night`, `LS_Rain` | Lighting scenes (additive) | Lightmaps and lighting settings per time-of-day / weather |

Scene references are by `SceneReference` data assets in `Data/`, never by string literals in code.

---

## 5. Asset organisation and import rules

| Asset type | Location | Import settings owner |
|---|---|---|
| Footballer meshes (FBX) | `Art/Characters/Footballers/` | Layer 4 — Humanoid rig, no scale on transform (apply on import), `Legacy Blend Shapes` off |
| Animation clips | `Art/Characters/Animations/` | Layer 4 — in-place (no root motion), loop flags per clip |
| Kits / materials | `Art/Characters/Kits/` | Layer 4 — URP Lit, `_BaseMap` ASTC 6×6, normal maps ASTC 4×4 |
| Stadium meshes | `Art/Environments/Stadiums/<name>/` | Layer 3 — static flags on, lightmap UVs generated |
| Pitch textures | `Art/Environments/Pitch/` | Layer 3 — ASTC, mipmaps on, streaming priority high |
| Crowd | `Art/Crowd/` | Layer 3 — impostor atlas + a small set of animated cards |
| VFX | `Art/Effects/VFX/` | Layer 3 — URP particles, GPU-friendly (no soft particles on Low tier) |
| Audio | `Audio/<category>/` | Layer 9 — Vorbis for music/ambience, ADPCM for SFX; streaming for ambience loops |
| UI atlases / fonts | `Art/UI/` | Layer 10 — ASTC, sprite atlas per screen |
| Data assets (ScriptableObjects) | `Data/<category>/` | owning layer — must have a validator in `HighGraphicFootball.Tests.Editor` |
| URP assets | `Settings/URP/` | Layer 3 — one `UniversalRenderPipelineAsset` per `DeviceTier` |
| Input Actions | `Settings/Input/HighGraphicFootballControls.inputactions` | Layer 6 — single asset; layers add actions, never duplicate assets |
| Blender sources | `ArtSource/Blender/` | Layer 3 — exported with the checked-in preset `Tools/Blender/hgf-export.py` |

**Asset pipeline rules**

- Blender → FBX via a scripted export preset (unit scale 1 m, Y-up, apply modifiers, no cameras/lights, +Z forward). The `.blend` files never enter `Assets/`.
- Every mesh has an LOD chain (LOD0/1/2 + billboard for footballers; LOD0/1 for stadium sections).
- Texture budgets: footballer LOD0 ≤ 2 × 2048² atlases (body + kit), stadium ≤ 4 × 2048², pitch 1 × 4096², crowd 1 × 2048² atlas.
- No `Resources/` folder. Addressables are not used in v1 (ADR-007).
- Every prefab referenced by `MatchRuntime` is validated by `HighGraphicFootball.Tests.Editor` (required components present, layer tags correct, no missing scripts).

---

## 6. Configuration management

| Tier | Where | Changed by | Versioned |
|---|---|---|---|
| Code defaults | `*Default` members in Contracts (`MatchRules.Friendly`, `TacticalInstructions.Balanced`, `BallEnvironment.Default`) | Layer 1 via change protocol | git |
| Design data | ScriptableObjects under `Data/` | designers in the Editor | git (YAML, force text serialization) |
| Match-time configuration | `MatchConfiguration` built by the lobby | players | sent to clients, stored in replay headers |
| Device tuning | `QualityTier` assets + runtime `QualityGovernor` | Layer 11 | git |
| Build configuration | `ProjectSettings/`, `Packages/manifest.json` | Layer 11 | git |

`MatchConfiguration` is the *only* input to `MatchWorld` construction. Nothing reads `PlayerPrefs` or scene objects from simulation code.

---

## 7. Testing organisation

| Assembly | Mode | Framework | Covers |
|---|---|---|---|
| `HighGraphicFootball.Tests.Simulation` | EditMode | NUnit | movement, possession, actions, rules, clock, ball physics, AI, controls, determinism-on-one-platform, zero-allocation |
| `HighGraphicFootball.Tests.Networking` | EditMode | NUnit + NGO local pipelines | bit serialisation, snapshot buffer, interpolation, reconciliation, input redundancy, approval validation |
| `HighGraphicFootball.Tests.PlayMode` | PlayMode | NUnit | view binding, camera, HUD, device tier switching, pause flow |
| `HighGraphicFootball.Tests.Editor` | EditMode | NUnit | asmdef rules, asset validators, scene validators, forbidden-API scan |
| `Tools/ContractCompile` | standalone | `dotnet` | Contracts compile and self-check without Unity |
| Multiplayer scenarios | Editor | Multiplayer Play Mode + Network Simulator | 2 virtual clients at 30/60/120 ms RTT with 1 % loss; 22 virtual clients for the scale gate |
| Device matrix | Android | manual + `adb` scripts | hotspot connectivity, thermal, 10-minute match stability |

Test naming: `MethodName_Scenario_ExpectedResult`. One logical assertion group per test. Tests never depend on execution order.

---

## 8. Documentation standards

- Architecture documents live in `Documentation/` in Markdown. Each begins with the status table (status, date, audience, related docs).
- **A change to a contract, dependency, tick policy or naming rule is not complete until the owning document is updated in the same commit.** The document's `Status` line records the version (`v1.0`, `v1.1` …) and a changelog line is appended at the bottom.
- Decisions that change the architecture get an ADR in [DECISIONS](DECISIONS.md): context, decision, alternatives, consequences, revisit trigger.
- Code documents intent with `///` summaries on every public member in `Contracts`; elsewhere XML docs are required on public APIs that other layers call.
- Diagrams are Mermaid sources embedded in the documents. `python3 scripts/render_diagrams.py` regenerates the PNGs in `diagrams/` after editing.
- [PROJECT_STATUS](PROJECT_STATUS.md) is updated at the end of every engineering layer's work: what was built, what was measured (with numbers and device), what is unverified, open decisions.

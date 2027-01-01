# Graphics and Asset Pipeline — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Scope** | Rendering architecture (Layer 3), character and animation pipeline (Layer 4), asset production from Blender to device, quality tiers. |
| **Hard rule** | Graphics never feed gameplay. Nothing in this document may add simulation work to the frame, and visual quality is always traded before frame rate (MASTER_ARCHITECTURE rule 10). |

---

## 1. Render pipeline

| Setting | Choice | Reason |
|---|---|---|
| Pipeline | Universal Render Pipeline (bundled with the Unity editor pin) | mobile-first; renderer features; Unity 6 mobile improvements |
| Rendering path | Forward (single pass instanced on capable GPUs) | 22 skinned characters + stadium; no need for deferred bandwidth |
| Main light | 1 directional (sun) with shadows; cascade count 2, shadow distance 45 m on High, 30 m Medium, 20 m Low | player-sized shadow bubble around the camera focus |
| Additional lights | Baked into lightmaps (static); at most 4 real-time point lights for night matches (Low tier: 0) | cost control |
| Lighting | Static stadium **baked** (lightmaps + light probes for players); players lit by sun + probes + a single per-footballer rim light via shader | consistent, cheap |
| Reflections | 1 baked reflection probe (stadium) + 1 local probe on the ball | kits and ball read as glossy |
| Post-processing | Bloom (Low: off), colour grading LUT, vignette, FXAA (Low/Medium) or SMAA (High), motion blur off during gameplay (replays only) | responsiveness first |
| Resolution scaling | Dynamic render scale 0.6–1.0 driven by `QualityGovernor` | thermal safety valve |
| Target frame rate | 60 on High, 30–60 on Medium, 30 on Low (`Application.targetFrameRate` per tier; never `vSyncCount` on mobile) | §6 |

### 1.1 Quality tiers (`QualityTier` data assets, one URP asset each)

| Feature | Low | Medium | High |
|---|---|---|---|
| Target FPS | 30 | 45 | 60 |
| Footballer LOD0 triangle budget | 12 k | 20 k | 30 k |
| Footballer LODs | 2 + billboard | 3 + billboard | 3 + billboard |
| Crowd | impostor cards, 1 anim state | cards, 3 anim states | cards, 6 anim states + close-up instanced crowd |
| Shadows | 1 cascade, 1024² | 2 cascades, 2048² | 2 cascades, 4096² |
| Soft shadows | off | on | on |
| Grass detail | texture only | texture + normal | texture + normal + parallax decal near camera |
| Weather particles | rain streak overlay only | light rain particles | full rain + wet pitch reflections (probe) |
| Post | LUT + FXAA | LUT + SMAA + bloom | LUT + SMAA + bloom + DoF (replays only) |
| Texture budget (runtime) | ≤ 600 MB | ≤ 900 MB | ≤ 1.2 GB |

Tiers are selected by `DeviceTierDetector` (GPU/SoC database + RAM) and can be overridden by the player. Tiers **never** change simulation or AI.

---

## 2. Footballers (Layer 4)

| Element | Specification |
|---|---|
| Rig | Humanoid (Unity humanoid avatar from Blender; A-pose; bone names per Unity humanoid mapping), ~70 bones, 2 IK targets (hands), foot bones with distinct ball/toe |
| Meshes | Shared body mesh (LOD0/1/2) + separate head + kit as a material swap on the body (no separate kit mesh per team) |
| Materials | URP Lit, subsurface scattering off on Low; kit uses a cloth shader variant (fabric normal + sweat wetness mask, High only) |
| LOD | LOD0 ≤ 20 m from camera, LOD1 ≤ 40 m, LOD2 beyond, billboard beyond 70 m (broadcast camera sees all 22 — LOD distances are tuned so the far team is LOD2) |
| Skinning | GPU skinning; max 4 bones per vertex; LOD2 uses 2 bones |
| Animation | Animator with locomotion blend tree (idle/walk/jog/run/sprint × 8 directions × strafe), turn-in-place, action clips per `PlayerActionState`/`ActionId`, layered upper body for aiming, goalkeeping layer |
| Animation Rigging | TwoBoneIK for feet (ground contact on uneven slope, ball traps), MultiAim for head/chest (look at ball), Damped Transform for follow-through smoothing |
| Foot sliding | in-place clips; playback speed = `PlayerAnimationState.Speed / clip reference speed` clamped ±20 %, stride-matched clip set (walk 1.6, jog 3.6, run 5.6, sprint 7.8 m/s reference speeds) |
| Root motion | **Never** applied to position; footballers are moved by `FootballerView` from `IPresentationWorld` |
| Action timing | clip events are not used for gameplay; `PlayerAnimatorDriver` plays the clip whose `FootballActionSpec.AnimationClipHash` matches and normalises time to `ActionPhase` so contact frames align with the kick tick |
| Faces | 4 head variants + skin tone/hair/beard atlas; no facial animation in v1 |
| Kits | Home/Away/GK per `TeamDefinition` (colour masks on a shared texture: base, stripes/sash/halves via mask channels), number and name via `TextMesh Pro` SDF baked into a 512² per-footballer atlas |

### 2.1 Character contract with simulation

`FootballerView` (Layer 4) each frame: `IPresentationWorld.GetPlayer(id)` → interpolated position/facing → `transform`; `PlayerAnimationState` → animator parameters. The view never computes locomotion itself.

---

## 3. Stadium, pitch, crowd (Layer 3)

| Element | Specification |
|---|---|
| Stadium | 1 stadium in v1 (`Stadium_Arena`, 45 k seats) built from modular sections (8 unique stands, instanced); static geometry batched by hand or via static batching; baked lightmaps (4 × 2048² per lighting scene) |
| Pitch | 105 × 68 m + 6 m runoff; single mesh; 4096² albedo + normal + roughness; mowing stripes in texture; line markings baked into albedo; dynamic decals (footprints, ball marks, goal-line spray) via decal projector with a 32-slot atlas ring |
| Goals | posts/crossbar meshes aligned to `GoalGeometry` (posts at x = ±3.66, bar at y = 2.44, radius 0.06); **net**: cloth-simulated offline and baked to a vertex-animation clip; in-game the net deforms via a cheap shader displacement driven by ball proximity (no runtime cloth) |
| Crowd | 45 k seats: instanced impostor cards (2 triangles each) in the stands, animated via per-instance `Texture`/`GraphicsBuffer` of state (idle/cheer/wave) updated on GPU; close-up rows (≤ 15 m from camera) use a small instanced low-poly crowd; crowd reacts to `MatchEvent`s (goal → cheer state, home/away sections) |
| Lighting scenes | `LS_Day`, `LS_Dusk`, `LS_Night`, `LS_Rain` — lightmaps and lighting settings per scene; `MatchConfiguration.TimeOfDay`/`Weather` selects |
| Weather | rain: particle streaks (GPU), wet pitch (roughness/normal blend), darker sky, lower ball restitution (through `BallEnvironment`, owned by Layer 2/5); no snow in v1 |
| Sky | procedural sky + baked environment; night uses a skybox with floodlight glow |
| Billboards / ad boards | instanced emissive quads with a scrolling texture atlas; no real brands |

---

## 4. Asset pipeline (Blender → Unity)

```mermaid
flowchart LR
    BL["Blender 4.5 LTS<br/>ArtSource/Blender/*.blend"] --> EX["Scripted FBX export<br/>Tools/Blender/hgf-export.py"]
    EX --> IM["Unity import<br/>Assets/HighGraphicFootball/Art/**"]
    IM --> VAL["HighGraphicFootball.Tests.Editor validators<br/>(scale, rig, LOD chain, tex format)"]
    TS["Texture sources<br/>ArtSource/TextureSource"] --> TX["Import: ASTC compression<br/>per-platform overrides"]
    TX --> VAL
    VAL --> BK["Bake: lightmaps, probes, crowd atlas<br/>HighGraphicFootball.Tools/Editor/Bake"]
    BK --> BLD["Android build (IL2CPP, ARM64)"]
```

| Step | Rule |
|---|---|
| Modelling | metres, Z-forward/Y-up after export; transforms applied (scale 1); no cameras/lights in export; naming `FB_<part>_<variant>_lod<n>` |
| Export preset | FBX 7.4 binary, apply modifiers, smooth groups, embed textures **off**; animations exported separately as in-place clips `AN_<action>_<variant>` |
| Textures | sources in `ArtSource/TextureSource`; imported with Android override **ASTC** (6×6 for albedo/roughness, 4×4 for normals/UI); max size per §1.1 budgets; mipmaps + streaming on pitch/stadium |
| Materials | URP Lit/Complex Lit only; custom shaders via Shader Graph with GPU instancing on; no per-instance material allocations (use `MaterialPropertyBlock`) |
| Validation | `HighGraphicFootball.Tests.Editor` fails CI when: a mesh import scale ≠ 1, a footballer LOD chain is incomplete, a texture exceeds its budget, a material uses an unsupported shader, a prefab has a missing script |
| Bake | lightmaps per lighting scene via the editor bake window script (`StadiumBakeWindow`), reproducible on CI |
| Memory | textures streaming; meshes compressed (LZ4 on Android via Unity's build compression); audio streamed (ambience) |

Blender is installed in the architecture environment (Blender 4.5.18 LTS); the export preset script is a Layer 3 deliverable.

---

## 5. Cameras (Layer 9, see also MULTIPLAYER for host/client parity)

| Camera | Behaviour |
|---|---|
| Broadcast (default) | elevated side line (height 22–28 m, distance 28–36 m from the touchline), follows the ball with critical-damping (position lag 0.35 s), zooms with ball distance from the centre (FOV 28–40°), slight lateral bias toward the attacking direction |
| Dynamic | lower, closer, more lateral movement; for replays and "Dynamic" preset |
| Replay | `ReplayCamera` plays recorded states with cinematic cuts (behind-goal, low side, player close-up); slow motion 0.5× |
| Cinematics | `GoalCelebrationDirector` and `MatchPresentationDirector` choose cameras on `MatchEvent`s |

Cameras read `IPresentationWorld.Ball` and the interpolated positions only; they never query simulation systems.

---

## 6. Frame budget (rendering share)

| Tier | Frame | Simulation+AI | Animation | Views | Render (CPU) | GPU |
|---|---|---|---|---|---|---|
| High (60 FPS) | 16.7 ms | ≤ 2.0 ms | ≤ 2.5 ms | ≤ 1.0 ms | ≤ 4.0 ms | ≤ 14 ms |
| Medium (45 FPS) | 22.2 ms | ≤ 2.5 ms | ≤ 3.0 ms | ≤ 1.0 ms | ≤ 5.0 ms | ≤ 19 ms |
| Low (30 FPS) | 33.3 ms | ≤ 3.0 ms | ≤ 3.5 ms | ≤ 1.5 ms | ≤ 6.0 ms | ≤ 28 ms |

These are **budgets, not measurements**. Nothing is marked achieved until profiled on the device matrix (PERFORMANCE_STRATEGY).

---

## 7. Graphics completion criteria (Layers 3 and 4)

- Stadium, pitch, goals with nets, crowd and lighting scenes exist for `Stadium_Arena`; all three tiers render without errors on the device matrix.
- 22 footballers with kits and the ball render from the broadcast camera with the LOD chain and foot IK; no visible foot sliding at jog/run/sprint in the stride-matched clips.
- Asset validators run in CI and pass; no texture outside budget; no missing references in prefabs.
- Measured GPU frame time on the High-tier reference device ≤ 14 ms in a full match scene (recorded in PROJECT_STATUS with device and build id).

# Graphics and Asset Pipeline

## Visual goal

Console-inspired football presentation on Android, scaled to actual device capability. The target is a strong visual result, not a claim of identical console rendering. Gameplay frame pacing and control response take priority over expensive effects.

## Rendering baseline

Use Unity URP. Lock exact Unity and package versions when initializing the Unity project. Use a small number of validated render features and avoid HDRP assumptions on mobile.

## Asset categories

- Footballers: body meshes, heads/faces, hair, boots, goalkeeper variants and rigged skeletons.
- Kits: team shirts, shorts, socks, numbers, badges and material variants.
- Stadium: pitch, lines, goals, nets, stands, tunnels, benches, advertising boards and structural modules.
- Crowd: instanced/impostor representations at distance, selected animated clusters near camera.
- Environment: sky, lighting, weather and atmosphere.
- UI/presentation: icons, fonts, overlays and broadcast graphics.
- Audio: crowd loops, chants, referee, ball contact, boots, whistle and ambience.

Use original or properly licensed assets. Do not copy eFootball proprietary models, kits, logos, stadiums, audio or branding.

## Character pipeline

Blender is the source-authoring option for modelling, UVs, materials, rig preparation and mesh cleanup. Establish one canonical skeleton/retargeting standard and validate every animation against it. Import FBX or another validated format. Keep source files and optimized runtime files organized separately.

## LOD and material strategy

- LOD0 for close-up/replay players.
- LOD1 for normal match camera.
- LOD2 for distant players.
- Simplified crowd meshes/impostors for stands.
- Shared materials and atlases where appropriate.
- Texture compression selected by target GPU/device profile.
- Mesh compression and sensible polygon budgets.
- Avoid excessive unique materials and transparent overdraw.

## Stadium and lighting

Prefer baked lighting for static stadium structures. Use a limited number of dynamic lights for key gameplay needs. Use shadow distance/cascades by quality tier. Crowd and stadium detail should scale independently from player gameplay readability. Pitch grass must preserve clear ball/player visibility and avoid excessive shader cost.

## Effects

Prioritize restrained dust, turf particles, net response, weather and contact effects. Use object pooling. Avoid per-frame allocations and excessive transparent particles. Weather is optional and must not compromise performance.

## Quality tiers

| Tier | Intent | Typical policy |
|---|---|---|
| Low | broad Android compatibility | reduced resolution, shadows and crowd complexity |
| Balanced | mainstream devices | moderate shadows, mixed crowd and medium textures |
| High | capable devices | higher resolution/textures, improved shadows and crowd |
| Ultra | flagship devices | highest validated settings, still thermally bounded |

Actual settings must be determined by device profiling, not assumptions based on marketing labels.

## Performance controls

- Dynamic render scale with safe bounds.
- LOD and occlusion culling.
- GPU instancing and batching.
- Baked lighting and controlled real-time shadows.
- Texture and mesh budgets.
- Pooling for effects.
- Avoid unnecessary post-processing.
- Profile CPU, GPU, memory, draw calls, overdraw and thermal throttling.

## Asset governance

Every asset needs source/license attribution, intended use, dimensions/format, target LOD and import settings. Keep third-party asset licenses in a dedicated legal/asset register. Never commit huge generated binaries without checking repository size and Git LFS policy.

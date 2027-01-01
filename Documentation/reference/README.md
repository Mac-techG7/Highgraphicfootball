# Candidate Unity manifest — how to use it

`manifest.unity-6000.3.candidate.json` lists only packages whose versions were **verified on the Unity registry on 2027-01-02** (see [ENVIRONMENT_AND_PACKAGE_AUDIT](ENVIRONMENT_AND_PACKAGE_AUDIT.md) §3). It is a candidate, not a tested manifest: no Unity editor was available to open a project with it.

At project creation (M1, Layer 2 with Layer 11):

1. Create the project in **Unity 6000.3 LTS** (latest 6000.3.x patch) with the *Universal 3D* template.
2. Copy the `dependencies` block over the template's `Packages/manifest.json` entries of the same name; keep the template's `com.unity.render-pipelines.universal`, `com.unity.shadergraph` and `com.unity.ugui` lines **as the template wrote them** — those packages ship inside the editor and their versions were not independently verifiable from the registry.
3. Open the Package Manager and confirm no conflicts; record the resolved versions (including URP, Shader Graph, uGUI) in `PROJECT_STATUS.md`.
4. Commit `Packages/manifest.json` and `Packages/packages-lock.json`.

Development-only packages (not in the manifest, add through the Package Manager when needed): `com.unity.multiplayer.tools` 2.2.13 (Network Simulator), `com.unity.multiplayer.playmode` 2.0.2 (virtual clients). They are Editor-only tooling but are listed in the manifest when installed; that is acceptable.

Transport: NGO 2.14.0 declares `com.unity.transport` 2.6.0. If the M3 spike wants the 2.7.5 fixes, change the pin deliberately and re-run the network tests.

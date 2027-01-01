# Environment and Package Audit — 2027-01-02

Evidence collected by Layer 1 before writing the architecture. Re-run the commands at project creation (M1) and record any drift in PROJECT_STATUS.

## 1. Development environment (architecture sandbox)

| Tool | Status | Version / note |
|---|---|---|
| Unity Editor / Unity Hub | **absent** | — |
| .NET SDK / Mono | absent at start; **.NET SDK 10.0.405 installed into `/tmp`** for the contract compile check | not persistent |
| Android SDK / adb / sdkmanager | **absent** | — |
| Java | JRE only (OpenJDK 21.0.13.1), no `javac` | Gradle/Android plugin work needs a JDK |
| Blender | present | 4.5.18 LTS (build 2026-12-15) |
| Node / npm | present | v24.24.0 |
| Mermaid CLI (`mmdc`) | present | 12.2.0 (diagram rendering) |
| Python | present | 3.12.16 |
| Git | present | 2.47.3; workspace is not yet a repository |
| Hardware | 2 vCPU, 8 GB RAM, ~8 GB free disk | not suitable for Unity Editor + Android builds; a build machine is required |
| Project files / uploads | none | empty workspace |

**Consequence.** No Unity project could be created or compiled here. The architecture therefore (a) pins every package against the live registry, (b) ships the data contracts as compile-verified source (dotnet, .NET Standard 2.1, C# 9 — the same API profile Unity uses), and (c) makes "Unity compiles the contracts" the first M1 gate.

## 2. Unity editor releases (Unity release API, `stream=LTS`, platform LINUX, 2027-01-02)

| Version | Release date | Stream |
|---|---|---|
| 6000.7.1f1 | 2026-12-17 | LTS |
| 6000.7.0f1 | 2026-12-09 | LTS |
| 6000.3.31f1 | 2026-12-17 | LTS |
| 6000.3.30f1 | 2026-12-03 | LTS |
| 6000.0.85f2 | 2026-11-03 | LTS |

Android build support module for 6000.7.1f1: ~2.56 GB download. Editor download ~4.17 GB (installed ~9.4 GB).

## 3. Package registry (`https://packages.unity.com`), dist-tags and metadata

| Package | `latest` | Min Unity | Published | Note |
|---|---|---|---|---|
| com.unity.netcode.gameobjects | 3.3.1 | 6000.7 | 2026-12-18 | deps: com.unity.netcode 7.2.0, com.unity.transport 6.7.0, mono-cecil |
| com.unity.netcode.gameobjects (2.x line) | 2.14.0 | 6000.0 | 2026-11-10 | deps: com.unity.transport 2.6.0 |
| com.unity.netcode | 7.3.0 | 6000.7 | — | Netcode for Entities core (new in NGO 3.x) |
| com.unity.transport | 2.7.5 | 2022.3 | 2026-11-06 | 6.7.0 **not present** in the public registry document |
| com.unity.inputsystem | 1.20.2 | 6000.0 | — | |
| com.unity.render-pipelines.universal | 10.10.1 (tag) | — | — | URP ships with the editor; registry tag is not the editor-bundled version |
| com.unity.shadergraph | 10.10.1 (tag) | — | — | same |
| com.unity.animation.rigging | 1.4.1 | 6000.0 | — | deps: burst 1.4.1, test-framework |
| com.unity.multiplayer.tools | 2.2.13 | 6000.0 | — | Network Simulator included; no discovery component found |
| com.unity.multiplayer.playmode | 2.0.2 | 6000.3 | — | virtual clients |
| com.unity.mathematics | 1.3.3 | 2021.3 | — | used by Contracts; sources compile without UnityEngine (2 files excluded) |
| com.unity.test-framework | 1.4.6 | 2019.4 | — | |
| com.unity.formats.fbx | 5.1.7 | — | — | |
| com.unity.cinemachine | 3.1.8 | 2022.3 | — | not used (ADR-006) |
| com.unity.addressables | 2.10.4 | 6000.0 | — | not used (ADR-007) |
| com.unity.ugui | 3.0.0-exp.4 (tag) | — | — | stable uGUI 2.x is bundled with Unity 6 editors |
| com.unity.services.multiplayer | 2.6.0 | — | — | internet-based; not used |
| com.unity.llapi | not found | — | — | removed from the registry |

**How to re-verify:** `curl -s https://packages.unity.com/<package> | jq '."dist-tags", .versions["<version>"].unity, .versions["<version>"].dependencies'`.

## 4. NGO changelog facts (from the package tarballs, `CHANGELOG.md`)

- 3.0.0 (2026-09-14): "Netcode for Entities (`com.unity.netcode` 7.0.0) is now a hard dependency…"; timing types moved to `Unity.Netcode.GameObjects.Timing`; editor asmdefs renamed.
- 3.2.0 (2026-11-03): Unity CLI commands, hybrid-mode snapshot alignment (`NetworkConfig.AutoConfigureSnapshotSize`, 4096 bytes).
- 2.13.x / 2.14.0 (2026-06 → 2026-11): fixes to `NetworkTransform` half-float precision/interpolation, `NetworkAnimator` transitions, `FastBufferWriter` growth bug, client clock judder, connection-approval exception handling.
- Client anticipation documentation (2.14.0 `Documentation~/advanced-topics/client-anticipation.md`): "Netcode for GameObjects doesn't support full client-side prediction and reconciliation, but it does support client anticipation: a simplified model that lacks the full rollback-and-replay prediction loop…".

## 5. Android platform facts (developer.android.com, fetched 2027-01-02)

| Fact | Source |
|---|---|
| `startLocalOnlyHotspot` (API 26): "The network created by this method will not have Internet access."; reservation "contains a SoftApConfiguration with the SSID, security type and credentials needed to connect to the hotspot. Communicating this information is up to the application." | WifiManager reference |
| Failure codes `ERROR_NO_CHANNEL`, `ERROR_GENERIC`, `ERROR_INCOMPATIBLE_MODE`, `ERROR_TETHERING_DISALLOWED`; hotspot may be stopped by the user via Settings (`onStopped`) | WifiManager reference |
| Targeting Android 13+ requires `CHANGE_WIFI_STATE` and `NEARBY_WIFI_DEVICES`; earlier targets `CHANGE_WIFI_STATE` and `ACCESS_FINE_LOCATION` | WifiManager reference |
| `LocalOnlyHotspotReservation.getSoftApConfiguration()` added in API 30; `getWifiConfiguration()` deprecated in 30 | LocalOnlyHotspotReservation reference |
| `TetheringManager.startTethering` requires the hidden privileged permission `TETHER_PRIVILEGED` (not grantable to third-party apps) | TetheringManager reference |

## 6. Contract compile check (evidence)

`Tools/ContractCompile/check.sh` → `Documentation/reference/contract-self-check-output.txt`: build succeeded, 0 warnings, 0 errors (netstandard2.1, C# 9, Unity.Mathematics 1.3.3 sources); **32/32 checks passed** on .NET 10.0.16. Measured: full snapshot 583 bytes; input batch 44 bytes; position quantisation step 2.4 mm (X) / 1.3 mm (Y) / 3.7 mm (Z); yaw step 0.005°.

## 7. What remains unverified

- Compilation of the contracts inside Unity (no editor available).
- All package versions bundled with Unity 6000.3 (URP, Shader Graph, uGUI) — confirm at project creation.
- Android hotspot behaviour on real devices (compatibility matrix in MULTIPLAYER_ARCHITECTURE §9.3).
- Every performance target (no device measurements exist).

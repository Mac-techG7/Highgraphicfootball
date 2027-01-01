# Architecture Decision Record — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — all decisions **proposed**; those marked *needs approval* require the project owner's sign-off before Layer 2 starts |
| **Format** | Context · Decision · Alternatives considered · Consequences · Revisit trigger |

---

## ADR-001 — Unity editor line and netcode package *needs approval*

**Context.** The brief recommends Unity, URP, Input System, Animation Rigging and Netcode for GameObjects "subject to technical validation". On 2027-01-02 the Unity registry and release API showed:

- Editor LTS streams: **6000.7.1f1** (released 2026-12-17), 6000.3.31f1 (2026-12-17), 6000.0.85f2 (2026-11-03).
- `com.unity.netcode.gameobjects`: **2.14.0** (2026-11-10, min Unity 6000.0, depends on `com.unity.transport` 2.6.0) and **3.3.1** (2026-12-17, min Unity 6000.7, depends on the new `com.unity.netcode` 7.2.0 — Netcode for Entities — and `com.unity.transport` 6.7.0, which is not published on the public registry and is therefore assumed to ship inside the 6000.7 editor).
- NGO 3.0.0 changelog: "Netcode for Entities (`com.unity.netcode` 7.0.0) is now a hard dependency, so installing Netcode for GameObjects also brings it, and its own dependencies (Entities, Burst, Collections), into the project", plus namespace moves of the timing types.

**Decision (proposed).** Baseline on **Unity 6000.3 LTS (latest 6000.3.x patch at project creation)** with **NGO 2.14.0 + Unity Transport 2.6.0**, Input System 1.20.2, Animation Rigging 1.4.1, Multiplayer Tools 2.2.13, Multiplayer Play Mode 2.0.2. Confine all NGO usage to `HighGraphicFootball.Networking`. Re-evaluate the move to **6000.7 + NGO 3.x** at the M3 gate (network spike) and again at M9.

**Alternatives.** (a) Start on 6000.7.1f1/NGO 3.3.1 — newest and longest-supported, but the editor line is two weeks old, NGO 3.x is three months old and in architectural transition (Entities dependency, namespace moves), and its dependency chain could not be fully verified from the public registry. (b) Unity 6000.0 LTS — older, no benefit. (c) No NGO: raw Unity Transport or custom sockets — more plumbing to own (approval, disconnect reasons, reliability); not justified.

**Consequences.** A planned editor upgrade mid-project (6000.3 → 6000.7 is a minor-version upgrade; NGO 2 → 3 needs a namespace migration the changelog says is automated). NGO 2.x must keep receiving fixes for the first milestones — it was current two months before this document.

**Revisit trigger.** M3 gate; or if NGO 2.x stops receiving patches; or if a required fix exists only in 3.x.

---

## ADR-002 — Custom football physics instead of PhysX authority

**Context.** Responsive football needs tunable ball flight, predictable dribble touches and identical movement code on host and client for prediction.

**Decision.** Ball and footballer motion are integrated by our own fixed-step code (`HighGraphicFootball.BallPhysics`, `MovementSystem`), engine-free. PhysX is not used for anything that changes match state.

**Alternatives.** Unity Rigidbody + colliders + forces — frame-rate and solver dependent, hard to predict identically on clients, difficult to tune for football feel; still usable for purely decorative physics later.

**Consequences.** We own sweeps and collision code (posts, players, net) and their tests. In exchange: headless testing, determinism on one platform, and prediction for free.

**Revisit trigger.** Never for match state; revisit only for decorative physics.

---

## ADR-003 — NGO for session and messaging only; custom snapshots, prediction and interpolation

**Context.** NGO's documentation (client anticipation page, 2.14.0 package) states: "Netcode for GameObjects doesn't support full client-side prediction and reconciliation, but it does support client anticipation: a simplified model that lacks the full rollback-and-replay prediction loop".

**Decision.** NGO provides connection lifecycle, approval, client ids, reliable/unreliable delivery and disconnect reasons. Match state travels in our `NetworkSnapshot`/`InputBatch`/`MatchEventBatch` messages; prediction, reconciliation and interpolation are our own (`HighGraphicFootball.Networking`).

**Alternatives.** NGO `NetworkTransform`/`NetworkVariable` replication — too heavy at 22 × 60 Hz, no control over quantisation, no prediction loop. `AnticipatedNetworkTransform` — anticipation without input replay; insufficient for a sports game.

**Consequences.** We maintain a snapshot buffer, reconciler and a ~600-byte wire format (already specified and compile-checked).

**Revisit trigger.** If NGO 3.x/Echo or another Unity package provides a production-grade input prediction loop; or if the raw-transport path proves simpler in the M3 spike.

---

## ADR-004 — Prediction scope: own footballer (+ ball while carrying); interpolate the rest

**Decision.** Clients predict only the selected footballer's movement and the ball while that footballer is the carrier. All other footballers and the ball are interpolated at an adaptive 50–200 ms delay.

**Alternatives.** Full-world prediction — much more complex, risks visible disagreement with the host on rules; not needed at hotspot latencies.

**Consequences.** Remote players appear with interpolation delay (invisible to each player because each device's own footballer is instant). Reconciliation errors are smoothed visually.

---

## ADR-005 — uGUI for all runtime UI

**Decision.** UGUI (bundled) for HUD, menus and touch controls; Input System `OnscreenControl`s for the touch widgets.

**Alternatives.** UI Toolkit — excellent for editor and data-driven UI, but on-screen joystick/button controls are more mature in UGUI; mixing two UI stacks is a maintenance cost.

**Revisit trigger.** Unity's UI Toolkit runtime matures on-screen controls; or tooling needs demand it.

---

## ADR-006 — Custom camera rig, no Cinemachine

**Decision.** `MatchCameraRig` with damped springs and broadcast logic; replay cameras are explicit.

**Alternatives.** Cinemachine 3.1.8 — general purpose; a football broadcast camera needs custom zoom/lag logic anyway.

**Revisit trigger.** If presentation needs complex blends or timeline-driven cameras beyond what the rig provides.

---

## ADR-007 — No Addressables in v1

**Decision.** Direct references and scene loads; no `Resources/` folder.

**Alternatives.** Addressables 2.10.4 — adds complexity without benefit for a handful of scenes and prefabs.

**Revisit trigger.** Downloadable content or memory pressure that streaming would solve.

---

## ADR-008 — Android minimum SDK 30 *needs approval*

**Context (verified).** `LocalOnlyHotspotReservation.getSoftApConfiguration()` was added in API level 30 (Android reference, fetched 2027-01-02). `startLocalOnlyHotspot` exists since API 26, but reading the generated SSID/password through the public API is only possible from 30.

**Decision.** `minSdkVersion = 30`. `targetSdkVersion` set to the store requirement at release time (verify then).

**Alternatives.** minSdk 26 with reflection on 26–29 — fragile and against platform guidance; minSdk 24+ with manual tethering only — worse UX.

**Consequences.** Devices on Android 10 or older are excluded (market share to be confirmed with the owner).

---

## ADR-009 — Project name "High Graphic Football" and namespace root `HighGraphicFootball` *approved 2027-01-02*

**Context.** The architecture was drafted under the working title "Touchline". The owner's repository is named High Graphic Football, and the owner confirmed that name before any code depended on it.

**Decision.** Product name *High Graphic Football*; namespace root `HighGraphicFootball.*`; folder root `Assets/HighGraphicFootball/`. Compiler symbols and file names use the short form `HGF` (`HGF_DEBUG`, `hgf-hotspot.aar`, `hgf-export.py`); no other identifiers are abbreviated.

**Consequences.** The rename was applied to the contracts, tooling and every document before the first commit to the repository, so no migration remains.

---

## ADR-010 — Engine-free simulation and contracts compiled outside Unity

**Decision.** `Contracts`, `BallPhysics`, `Simulation`, `FootballAI`, `Controls` have no engine references and are compiled and tested with plain `dotnet` as well as in Unity.

**Consequences.** Slightly more discipline (no `Mathf`, `Vector3`); in return, fast CI, headless soak tests, and contracts that were compile-verified before the Unity project existed.

---

## Open change requests

| # | Requested by | Type | Status |
|---|---|---|---|
| — | — | — | — |

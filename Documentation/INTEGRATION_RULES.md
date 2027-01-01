# Integration Rules — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review |
| **Purpose** | The binding rules that keep twelve engineering layers compatible: naming, events, lifecycle, change control, integration checklist, automated architecture tests, QA strategy and security baseline. |
| **Enforcement** | Rules marked **[CI]** are checked automatically (§5). Rules marked **[Review]** are checked at milestone review. |

---

## 1. Naming and conventions (binding)

| Item | Rule |
|---|---|
| Namespaces | `HighGraphicFootball.<Assembly>[.<Feature>]`; one root namespace per assembly |
| Types | PascalCase; suffixes `View`, `Driver`, `Director`, `Installer`, `Behaviour`, `System` (pure simulation step), `Tests` |
| Events | `MatchEventId` values are past-tense verb phrases (`GoalScored`). Handlers: `OnMatchEvent(in MatchEvent)`; specific handlers `OnGoalScored(in MatchEvent)` as extension or switch |
| Network messages | `NetworkMessageType` nouns; payload types named in MULTIPLAYER_ARCHITECTURE §6 table |
| Flags | `[Flags] enum` with plural names; check with `HasFlag` or bit masks, never `==` for multi-bit values |
| Booleans | `Is`, `Has`, `Can`, `Should` prefixes |
| Async/time | durations end in `Seconds` or `Ticks`; rates in `Hz`; avoid `float time` ambiguity |
| Constants | all shared constants in `SimConstants`; per-system tunables in data assets, never magic numbers |
| Files | one public type per file (small related structs may share a `*Contracts.cs` file); file name = type name |

---

## 2. Event system rules

1. Events are raised **only** by the host simulation and only **after** the state change they announce.
2. Handlers are synchronous, on the main thread, in subscription order, after the tick completes. They must complete in well under 0.1 ms each and must not allocate.
3. Handlers **never** write to `MatchWorld` (compile-time: views do not reference Simulation, so they cannot reach it).
4. Event order is tick order; the client relays host events through the same bus after it has applied the snapshot of that tick (so a handler reading `IPresentationWorld` sees consistent state).
5. New events: add at the end of `MatchEventId`, document in SHARED_DATA_CONTRACTS §6, give every new event a presentation behaviour in Layer 9's table (or an explicit "none").

---

## 3. Lifecycle rules

| Object | Created by | Destroyed by | May hold references to |
|---|---|---|---|
| `GameApp`, `AppFlow`, `GameServices` | scene `Boot` (once) | never (app exit) | services only |
| `MatchRuntime` and everything per match (`MatchWorld`/`ClientWorld`, `NetSession`, views, `ReplayRecorder`, event bus) | `AppFlow` on `MatchLoading` | `AppFlow` on leaving `Results` | each other, never `GameApp` |
| Views (footballers, ball, markers) | `MatchRuntime` from prefabs/pools | `MatchRuntime` | `IPresentationWorld`, event bus |
| NGO `NetworkManager` | `NetworkingInstaller` in `Boot` scene | never; started/stopped per session | — |
| Static mutable state | **forbidden** outside `GameServices` **[CI]** | — | — |

- Subscribing to the event bus or `GameServices` events requires a matching unsubscribe in `Dispose`/`OnDestroy` **[Review]**.
- Scene changes go through `SceneLoader`; no `SceneManager.LoadScene` calls elsewhere **[CI]**.
- A match may be started in single-player, host or client mode; the only difference is which `IPresentationWorld` implementation `MatchRuntime` builds.

---

## 4. Change control

### 4.1 What counts as a contract change

Any of: adding/removing/renaming a public member in `HighGraphicFootball.Contracts`; changing a `SimConstants` value; changing an enum value; changing a wire struct; adding a reference between assemblies not listed in SYSTEM_DEPENDENCIES; changing Script Execution Order; changing the tick policy.

### 4.2 Procedure

1. **Change request** in `PROJECT_STATUS.md` → Layer 1 writes an ADR entry in DECISIONS (approved / rejected / deferred) within one working session.
2. **Implement** in the owning assembly only, with the self-check (`Tools/ContractCompile/check.sh`) and architecture tests green.
3. **Document** in the same commit: owning document + SHARED_DATA_CONTRACTS if a contract moved.
4. **Announce** in `PROJECT_STATUS.md` "Contract changes" with the affected layers.
5. **Bump** `ProtocolVersion` for any wire change.

### 4.3 Backward compatibility

- Wire: old clients are rejected with `ProtocolMismatch` (no mixed-version play).
- Replays: a replay stores `ProtocolVersion`; the player refuses mismatches rather than guessing.
- Save data: versioned with a checksum; unknown versions are ignored, never corrupted.

---

## 5. Automated architecture tests (`HighGraphicFootball.Tests.Editor`) **[CI]**

| Test | Fails when |
|---|---|
| `AsmdefRuleTests.References_AreAllowed` | an asmdef references an assembly not listed in SYSTEM_DEPENDENCIES §1.1 (table kept as a data asset `AsmdefRules`) |
| `AsmdefRuleTests.PureAssemblies_HaveNoEngineReferences` | a pure assembly's asmdef lacks `noEngineReferences: true` |
| `AsmdefRuleTests.NoScriptsOutsideProjectAssemblies` | a `.cs` exists outside a project asmdef folder (`Assembly-CSharp` non-empty) |
| `NamingTests.NoForbiddenTypeNames` | a type name contains `Manager` (except `NetworkManager`), `Helper`, `Util`, `Singleton` |
| `SceneTests.BootSceneContainsGameApp` | `Boot.unity` lacks `GameApp` |
| `SceneTests.MatchScenesContainNoFootballers` | a stadium scene contains footballer/ball instances |
| `AssetValidator` family | texture budgets, LOD chains, import scale, missing scripts, unsupported shaders |
| `ExecutionOrderTests` | the Script Execution Order values differ from SYSTEM_DEPENDENCIES §3 |
| `ContractTests` (EditMode) | written size ≠ declared `BitLength`, budgets exceeded, round-trip failures (mirrors the dotnet self-check) |
| `ForbiddenApiTests` | `UnityEngine.Physics` or `Rigidbody` used in Simulation/BallPhysics; `SceneManager.LoadScene` outside `SceneLoader`; `static` mutable fields outside `GameServices` |
| `AllocationTests` | any GC allocation during 3,600 headless ticks |

---

## 6. Integration checklist (before declaring a layer's milestone done) **[Review]**

- [ ] All new files are inside the layer's assembly folders; namespaces match.
- [ ] No new package dependencies (or approved in DECISIONS).
- [ ] `Tools/ContractCompile/check.sh` passes; architecture tests pass; the layer's tests pass (output pasted).
- [ ] Layer works in all three modes where applicable: single player, host, client.
- [ ] No per-frame allocations in new runtime code (verified with the Profiler once in Editor).
- [ ] Public API documented with XML comments; `PROJECT_STATUS.md` updated.
- [ ] Demo recorded or reproducible steps provided.

---

## 7. QA strategy (owned by Layer 12, executed by everyone)

| Level | Scope | Automation | Cadence |
|---|---|---|---|
| Unit | every pure system | EditMode NUnit, dotnet self-check | every commit |
| Integration | view binding, scene flow, network session in Editor | PlayMode + Multiplayer Play Mode (2 virtual clients at 30/60/120 ms, 1 % loss) | every merge to main |
| System | full match flows (kick-off → goals → set pieces → full time; 2-phone match) | scripted bots + manual | every milestone |
| Device | frame time, memory, thermal, hotspot, reconnect, mistouch | `adb` scripts + manual checklist | every milestone |
| Regression | all of the above | CI pipeline | every release candidate |

**Traceability matrix** (Layer 12): every requirement line in this documentation maps to at least one test or a manual checklist item; maintained in `Documentation/reference/TRACEABILITY.md` from M1.

**Defect severity**: *Critical* (crash, data loss, cannot play), *Major* (feature broken, visible desync), *Minor* (cosmetic/feel), *Trivial*. Release requires zero Critical/Major.

---

## 8. Security baseline (Layer 12, with Layers 8 and 11)

| Threat | Control |
|---|---|
| Neighbour joins without permission | 6-digit session PIN shown only on the host screen; required in `JoinRequest`; rate-limited (5 attempts / minute / IP) |
| Protocol confusion / fuzzed messages | host validates `ProtocolVersion`, message type, declared length vs. remaining bytes, enum ranges; every `Read` is bounds-checked (`NetSerializationException` → drop) |
| Input flooding / spoofed ticks | per-controller rate limit; tick window check; inputs for non-owned footballers ignored |
| Oversized datagrams | datagram size cap (1,500 B) at the socket adapter; header length must match payload |
| Cheating by modified client | clients never decide outcomes; all rules host-side; statistics host-side |
| Replay/file tampering | checksum + version on replays and saves |
| Data privacy | no analytics or network calls outside the LAN in match; no personal data stored except local settings; privacy policy required by stores |
| Build hygiene | IL2CPP, stripping level medium+, no debug symbols in release, `HGF_DEBUG` features compiled out |
| Permissions | minimum set (MULTIPLAYER §9.2 item 8); runtime prompts explained in UI |

---

## 9. Review process

- **Contract reviews**: Layer 1, within one working session of a change request.
- **Milestone reviews**: Technical Director + lead layers; evidence per ENGINEERING_ROADMAP §3.
- **Architecture drift audit**: Layer 12 runs the §5 tests and a manual dependency review before every milestone; findings become change requests.

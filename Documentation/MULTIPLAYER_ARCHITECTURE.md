# Multiplayer Architecture — High Graphic Football

| | |
|---|---|
| **Status** | v1.0 — proposed, awaiting review. Android platform facts verified against developer.android.com on 2027-01-02 (§9). |
| **Scope** | Local Wi-Fi hotspot multiplayer, host-authoritative, 2 humans today, designed for 22. |
| **Owner** | Layer 8 (Networking & Multiplayer). Depends on Contracts and `HighGraphicFootball.Simulation` (prediction replay). |

---

## 1. Requirements (from the brief) and how they are met

| Requirement | Mechanism | Section |
|---|---|---|
| One phone hosts; it provides the hotspot | Host = NGO server + local player. Hotspot via Android `LocalOnlyHotspot` (automatic) or user-enabled tethering | §9 |
| Second phone connects and joins | App-requested hotspot credentials shown as text/QR on host; client joins in-app | §3 |
| Room discovery | UDP beacon + probe on the LAN, plus manual IP entry | §4 |
| No internet required | All traffic is UDP on the hotspot interface; no Relay, no matchmaking, no analytics in match | §2 |
| Host authority | Only the host runs `MatchWorld`. Clients send inputs and render snapshots | §5 |
| State synchronisation | 583-byte snapshots at 20 Hz + reliable events | §6 |
| Smoothness despite latency | Prediction of own footballer, interpolation of everything else, adaptive delay | §7 |
| Disconnection and reconnection | NGO disconnect callbacks, 20 s slot reservation, reconnect token | §8 |
| Manual IP fallback | `ManualIpDialog` → `NetworkManager` connect to `ip:port` | §4.3 |

---

## 2. Topology and roles

```mermaid
flowchart LR
    subgraph HOTSPOT["Wi-Fi hotspot LAN (no internet)"]
        H["Host phone<br/>Player A · Team A<br/>NGO server + client 0<br/>MatchWorld (authoritative)"]
        C["Client phone<br/>Player B · Team B<br/>NGO client N<br/>ClientWorld (predicted + interpolated)"]
        H -- "Snapshot 20 Hz (583 B)<br/>MatchEventBatch (reliable)<br/>Pong" --> C
        C -- "InputBatch 60 Hz (44 B)<br/>ControllerCommand (reliable)<br/>Ping" --> H
    end
```

- **Host** (`ControllerId` 0): runs the complete simulation, validates every message, produces snapshots and events, decides outcomes, owns the lobby, and plays locally with zero transport latency.
- **Client** (`ControllerId` = NGO client id): sends inputs and commands; receives snapshots; predicts only its own selected footballer; raises a local fault if the stream stalls.
- **Transport**: Netcode for GameObjects 2.14.0 over Unity Transport (UDP). NGO is used for **connection lifecycle, connection approval, client ids, reliable/unreliable delivery and disconnect reasons only**. All match data travels in our own `NetworkMessageType` messages (Contracts), routed by `NetMessageRouter`.
- **No NGO `NetworkTransform`, `NetworkVariable` or `NetworkAnimator`** carries match state. NGO's tick system is not used for gameplay time.

**Scalability to 22 humans.** Every human is a `ControllerId` with a `HumanSlot`. Snapshots are per-client unicast; inputs are per-client. The only host-side per-client costs are one input buffer and one snapshot serialisation pass per tick-rate interval. The design has no per-pair communication, so 22 clients means 22 input streams in and 22 snapshot streams out — a bandwidth/load question (M12 load gate), not an architectural one.

---

## 3. Session lifecycle

```mermaid
sequenceDiagram
    participant HN as Host NetSession
    participant HC as Host UI / Lobby
    participant CN as Client NetSession
    participant CU as Client UI
    HN->>HN: start hotspot (Android bridge) or ask user to enable tethering
    HN->>HN: read local IPv4, start NGO host (0.0.0.0:7777), start beacon
    HN->>HC: show PIN, session name, IP, QR
    CU->>CN: user selects discovered host (or types IP)
    CN->>HN: NGO connect request → ConnectionApproval (PIN? protocol? capacity?)
    alt rejected
        HN-->>CN: NGO approval denied + reason (JoinReject semantics)
        CN->>CU: show reason (wrong PIN / version / full)
    else approved
        HN-->>CN: JoinAccept (team, player, slot, reconnect token, rates)
        HN-->>CN: MatchConfiguration (reliable) when lobby starts
        CN->>CN: build ClientWorld, pre-fill SnapshotBuffer
        HN->>HN: MatchWorld created, lobby → MatchLoading → PreMatch
        loop every tick while connected
            CN->>HN: InputBatch (unreliable, 3 records)
            HN-->>CN: NetworkSnapshot (every 3rd tick)
        end
        HN-->>CN: MatchEventBatch on every discrete event (reliable)
    end
```

**Connection approval (host).** NGO `NetworkConfig.ConnectionApproval = true`. The approval callback runs `ConnectionApproval.Validate(JoinRequest)`:
1. `Protocol == ProtocolVersion.Current`, else `ProtocolMismatch`.
2. `SessionPin` equals the host's PIN, else `WrongPin`.
3. Free `HumanSlot` on the requested team, else `SessionFull`.
4. Match in `PreMatch`/lobby, **or** a valid `ReconnectToken` for a reserved slot (§8), else `MatchInProgress` / `UnknownReconnectToken`.

A join that does not deliver a `JoinRequest` within 10 s of connection is dropped. Approved clients receive `JoinAccept` and a `ReconnectToken` (random `ulong`, per controller, never reused).

**Lobby → match.** The host's lobby produces `MatchConfiguration` (two `HumanSlot`s: host = Home, client = Away unless swapped). It is sent reliably; on receive the client constructs `ClientWorld` and loads the stadium scene. The host starts the match only after every client reports `SceneReady` (reliable `ControllerCommand`-style message, 15 s timeout → client dropped).

---

## 4. Discovery

### 4.1 Beacon and probe (automatic)

- Host broadcasts `DiscoveryPayload{Kind=Beacon}` to `255.255.255.255:47777` every 500 ms and also to the hotspot subnet's broadcast address. Payload: protocol, game port, `SessionNonce`, flags (slot free, in lobby).
- Clients listen on UDP 47777. To survive devices that filter broadcast, clients **also** send `Kind=Probe` every 1 s; the host answers each probe **unicast** with a Beacon. Either direction working is enough.
- The client UI lists hosts by `SessionNonce` + host device name + RTT estimate; stale entries (no beacon for 3 s) disappear.

### 4.2 Why we do not rely on mDNS or Unity Relay

Unity Relay and the NGO multiplayer services need internet. mDNS/multicast on Android requires a `MulticastLock` and is filtered on several OEM builds. Plain UDP broadcast/unicast is the simplest mechanism that works on a hotspot and is fully under our control.

### 4.3 Manual IP fallback

If no host appears within 5 s, the UI shows "Enter host address". The host screen permanently displays its IPv4 (detected in §9.2) and port. The client connects with NGO's `UnityTransport` `Address/Port` set to the typed value, skipping discovery. Manual connection is the **required recovery path** and is exercised in every device test.

---

## 5. Authority model — what a client may and may not decide

| Decision | Host | Client |
|---|---|---|
| Footballer position, velocity, facing | authoritative for all 22 | predicts **only its own selected footballer**; corrected by snapshots |
| Ball state | authoritative | interpolates; predicts only while its footballer is `IsBallCarrier` |
| Possession / ball owner | authoritative | displays snapshot value; may show a *visual* touch anticipation but never the HUD possession state |
| Goals, out of play, offside, fouls, cards, restarts | authoritative (events) | renders events after they arrive |
| Match clock, score, phase | authoritative | displays snapshot values |
| Player switching (which footballer a human controls) | validates (own team, on pitch, not GK unless enabled) then applies from the tick requested | applies locally immediately for responsiveness; reconciles on next snapshot |
| Tactics changes, substitution requests | validates and applies | requests via `ControllerCommand` |
| Pause | decides; in multiplayer only with both humans' consent or for reconnection | requests |

**Input validation (host).** Per controller: at most `MaxInputsPerSecondPerController` batches; `Tick` must be within [hostTick − 60, hostTick + 8]; `MoveX/Y` are sbytes by type; `Pressed` bits not also set in `Held` are accepted only for the tick they arrive; `Player` must be in the controller's team and human-controlled; unknown enum values are clamped to `None`. Violations drop the message and increment `NetDiagnostics`.

---

## 6. Snapshot handling

**Host side — `SnapshotSender`.** Every third tick (20 Hz) it builds one `NetworkSnapshot` per client (pooled): tick, sequence, `LastProcessedInputTick` for *that* client, measured RTT, then match/ball/22 players from `MatchWorld`. Sent unreliable on NGO's unreliable channel. Full snapshots (no delta coding) are the v1 baseline; delta coding is an optimisation gate after M8 only if measurements demand it.

**Client side — `SnapshotBuffer`.** A ring of 64 snapshots keyed by `Tick`. On receive:
1. Discard if `Tick` ≤ newest (out-of-order datagram).
2. Decode via `INetSerializable.Read`; deserialisation exceptions drop the datagram.
3. Store; detect `Sequence` gaps for diagnostics; detect **stall** (no snapshot for 1.5 s) → raise `TransportFault` → UI shows a reconnecting overlay; after 8 s the client leaves to the menu with the result "connection lost".

**Snapshot fields → `ClientWorld`.** Non-controlled footballers and the ball are **interpolated** between the two snapshots bracketing *render time* = `newest.Tick − InterpolationDelayTicks`. Velocities are carried so extrapolation can cover at most one snapshot interval when a snapshot is missing.

---

## 7. Responsiveness: prediction, interpolation, reconciliation

### 7.1 Input path (client)

```mermaid
sequenceDiagram
    participant T as Touch / Input
    participant C as Controls
    participant P as ClientWorld (prediction)
    participant S as InputSender
    participant H as Host InputBuffer
    T->>C: stick + buttons (render rate)
    C->>C: latch presses, camera-relative → world axes
    C->>P: PlayerInput for next tick
    P->>P: MovementSystem.StepPlayer (same code as host)
    P->>S: InputRecord{Tick, Input}
    S->>H: InputBatch [T, T-1, T-2] (unreliable, 60 Hz)
    S->>S: keep copy in InputHistory (128 ticks)
```

- Input is produced at render rate but **consumed per tick**; `Pressed` latches guarantee no tap is lost at 30 FPS.
- Each datagram repeats the last three inputs, so losing one datagram loses nothing.
- The local footballer moves the moment the stick moves (next tick ≤ 16.7 ms at 60 Hz, ≤ 33 ms at 30 FPS), independent of network latency.

### 7.2 Host input buffer

`InputBuffer` holds one `PlayerInput` per tick per human controller. The host consumes tick T's input if present; otherwise it repeats tick T−1's input and counts a "missing input" (the client's tick clock runs ahead by a configurable **input lead** of 1 tick by default, so at hotspot RTT ≤ 30 ms almost every input is on time). The host records the highest tick it consumed per controller into `NetworkSnapshot.LastProcessedInputTick`.

### 7.3 Reconciliation (client)

On each snapshot with `LastProcessedInputTick = A`:
1. Compare the authoritative `PlayerState` for the controlled footballer at tick A with the client's stored prediction for tick A.
2. If position error ≤ 5 cm and yaw error ≤ 5°: nothing happens (the common case).
3. Otherwise: set the predicted state to the authoritative one, then **replay** stored inputs for ticks A+1…now through `MovementSystem.StepPlayer` (at most RTT worth of ticks; history holds 2 s).
4. The visual correction is smoothed: the error vector decays to zero over 100 ms so the player never sees a snap.

The ball is predicted only while the local footballer is the ball carrier (dribble touch model); otherwise it is interpolated, so a client can never "carry" a ball the host has awarded elsewhere for longer than one RTT.

### 7.4 Interpolation delay (adaptive)

Start at 100 ms (6 ticks). Every 2 s: if any snapshot arrived later than the delay allowed (starvation), increase by 16 ms up to 200 ms; if the buffer never dropped below 2× the delay, decrease by 16 ms down to 50 ms. `HostRttMs` in each snapshot seeds the initial value after a reconnect.

### 7.5 Clock alignment

The client's tick clock is slaved to the host: `clientTick = hostSnapshot.Tick + InputLead + (timeSinceSnapshot / TickInterval)`. Drift beyond ±2 ticks is corrected by inserting or skipping a tick in the prediction loop (never by changing tick duration).

### 7.6 Why not NGO's built-in features

NGO's documentation states it "doesn't support full client-side prediction and reconciliation" and offers *client anticipation* (`AnticipatedNetworkTransform`, `AnticipatedNetworkVariable`) without the rollback-and-replay loop. Our controlled-footballer prediction needs that loop, and the whole snapshot format must be ours for bandwidth control (24 bytes per footballer). NGO's anticipation types are therefore not used for match state.

---

## 8. Disconnection and reconnection

```mermaid
stateDiagram-v2
    [*] --> Connected
    Connected --> Suspended: NGO OnClientDisconnectCallback (host) / stall (client)
    Suspended --> Reserved: match in progress, grace 20 s
    Reserved --> Reconnected: ReconnectRequest with valid token
    Reserved --> Forfeited: grace expired or DisconnectNotice
    Suspended --> LeftGracefully: DisconnectNotice before match start
    Reconnected --> Connected: slot restored, AI hands footballer back
    Forfeited --> [*]
    LeftGracefully --> [*]
```

- **Detection.** Host: NGO `OnClientDisconnectCallback`. Client: NGO `OnClientDisconnectedCallback` or the 1.5 s snapshot stall (§6).
- **While suspended.** The footballer's `ControlMode` becomes `Disconnected`; AI controls it. In a friendly match the host **pauses** (`PauseReason = Reconnect`) for up to 20 s; in competitive settings the match continues (lobby option).
- **Reconnection.** The client stores its `ReconnectToken` in memory (and on disk for app suspension). It reconnects to the same IP, sends `JoinRequest{ReconnectToken}`; the host validates the token, restores the slot, sends `ReconnectAccept` + a fresh `NetworkSnapshot` + the missed `MatchEventBatch`es are *not* replayed (state is in the snapshot; the client UI resyncs from `MatchState`).
- **Host leaving.** If the host app is backgrounded or exits, clients receive `DisconnectNotice` or hit the stall; the match is abandoned with the current score shown as "abandoned". Host migration is **not supported** in v1 (the authoritative world lives only on the host); the transport abstraction leaves room for it later.

---

## 9. Android hotspot platform facts (verified) and design consequences

Sources: Android `WifiManager` reference — https://developer.android.com/reference/android/net/wifi/WifiManager ; `TetheringManager` reference — https://developer.android.com/reference/android/net/TetheringManager (both fetched 2027-01-02).

### 9.1 Verified facts

| Fact (from the official reference) | Consequence |
|---|---|
| `WifiManager.startLocalOnlyHotspot` (API 26+) lets an app request a hotspot: "The network created by this method will not have Internet access." | The app can create the hotspot itself; no carrier tethering needed. |
| "The `LocalOnlyHotspotCallback.onStarted` callback supplies the requestor with a `LocalOnlyHotspotReservation` that contains a `SoftApConfiguration` with the SSID, security type and credentials needed to connect… Communicating this information is up to the application." | The host must show/pass the SSID + password (text + QR). `getSoftApConfiguration()` is public from API 30. |
| Failures: `ERROR_NO_CHANNEL`, `ERROR_GENERIC`, `ERROR_INCOMPATIBLE_MODE`, `ERROR_TETHERING_DISALLOWED`; "if the user is currently using Wifi Tethering … LocalOnlyHotspot may not start". "The user may also stop the LocalOnlyHotspot through the Settings UI; it is not guaranteed to stay up." | Every failure path must end in the **manual tethering fallback**; `onStopped` must be handled as a transport fault. |
| "Applications targeting `TIRAMISU` or later need … `CHANGE_WIFI_STATE` and `NEARBY_WIFI_DEVICES`. Applications targeting `S` or prior … `CHANGE_WIFI_STATE` and `ACCESS_FINE_LOCATION`." | Manifest permissions + a runtime prompt for `NEARBY_WIFI_DEVICES` on Android 13+. |
| `TetheringManager.startTethering` requires the privileged permission `TETHER_PRIVILEGED` (hidden; not grantable to third-party apps). | The app **cannot** switch on the regular system hotspot programmatically. It can only open the tether settings panel (`Settings.Panel`) and instruct the user. |

### 9.2 Design consequences

1. **Two hotspot paths, one flow.** (a) *Automatic*: `LocalOnlyHotspot` via a small Kotlin plugin (`Tools/Android`, packaged as `hgf-hotspot.aar`), exposing start/stop, SSID/password, the hotspot interface's IPv4 and `onStopped`. (b) *Manual*: user enables system hotspot; host shows its IP; client joins by beacon or manual IP. Path (b) is the compatibility floor and is always available.
2. **Minimum SDK 30** (ADR-008) so the password can be read from the public API. On API 26–29 only the manual path would work, so those versions are excluded.
3. **Host IP detection.** Enumerate network interfaces for a non-loopback IPv4 in the private ranges that is *not* the default (cellular) network. Display it; allow manual override.
4. **Routing risk (client side).** Android may route an app's traffic over cellular when Wi-Fi has no internet, and shows a "no internet" prompt on such networks. Mitigations: the client plugin binds the process to the Wi-Fi `Network` (`ConnectivityManager.bindProcessToNetwork`) while in a match; the UI instructs "Stay connected" on the system prompt. Verified on hardware in the M3 spike.
5. **Routing risk (host side).** The hotspot downstream interface is not the host's default network. Packets from an unbound UDP socket to the client's subnet must route via the hotspot interface. This is the behaviour LAN server apps rely on, but it is OEM-sensitive: the M3 spike measures it on the device matrix; the plugin can bind the host socket to the hotspot interface address if needed.
6. **Broadcast filtering.** Some devices drop UDP broadcast without a `MulticastLock`. The plugin acquires `WifiManager.MulticastLock` during discovery; the probe/unicast fallback (§4.1) covers the rest.
7. **Foreground requirement.** Hotspot and sockets are maintained only while the app is in the foreground; backgrounding triggers the suspension flow (§8). The UI warns before the user leaves the app.
8. **Permissions declared** (`AndroidManifest` fragment in `Assets/HighGraphicFootball/Plugins/Android`): `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `CHANGE_WIFI_STATE`, `NEARBY_WIFI_DEVICES`. No location permission is requested on API 33+.

### 9.3 Hotspot compatibility matrix (to be filled by M3 spike)

| Device / Android version | Path | Host beacon received | Client→host routing | Host→client routing | RTT (ms) | Notes |
|---|---|---|---|---|---|---|
| _pending hardware_ | automatic (LocalOnlyHotspot) | | | | | |
| _pending hardware_ | manual (system tethering) | | | | | |

Until this table has entries, **hotspot multiplayer is unverified** (see [PROJECT_STATUS](PROJECT_STATUS.md)).

---

## 10. Testing strategy (networking)

| Level | Tool | Scenario | Pass criteria |
|---|---|---|---|
| Unit (EditMode) | NUnit | `NetWriter/NetReader` random bit streams; every wire struct round trip; size budgets | exact round trip; snapshot ≤ 768 B; input batch ≤ 64 B |
| Unit (EditMode) | NUnit | `SnapshotBuffer` ordering, gaps, stall detection | deterministic |
| Unit (EditMode) | NUnit | `PredictionReconciler` with injected 0/50/150 ms delay and 2 % loss | local footballer position error after reconciliation < 5 cm within 3 snapshots |
| Editor integration | Multiplayer Play Mode 2.0.2 + Network Simulator 2.2.13 | host + 1 virtual client at 30/60/120 ms RTT, 1 % loss, 10-minute match | no stalls > 200 ms; no desync events; reconciliation rate < 1/s |
| Editor scale | Multiplayer Play Mode | host + 21 virtual clients (bots) | host frame time within budget; 22 snapshot streams sustained |
| Device | 2 physical phones over real hotspot | discovery, join, PIN rejection, manual IP, 10-minute match, mid-match Wi-Fi off/on (reconnect), host backgrounding | all paths complete; RTT and stall statistics recorded |
| Security | Editor + device | wrong PIN, wrong protocol, 23rd join, input flood 200/s, forged tick numbers, oversized datagrams | all rejected; host unaffected |

---

## 11. Networking deliverables checklist (Layer 8)

- [ ] `NetSession` (NGO adapter, approval, message routing) with unit tests on the router table
- [ ] `SnapshotSender` / `SnapshotBuffer` / `ClientWorld`
- [ ] `InputSender` / `InputBuffer` / `PredictionReconciler`
- [ ] `DiscoveryBeacon` / `DiscoveryProbe` / manual IP path
- [ ] Reconnect flow with token persistence
- [ ] Android plugin (`LocalOnlyHotspot`, IP detection, `MulticastLock`, `bindProcessToNetwork`) — with Layer 11
- [ ] `NetDiagnostics` overlay (RTT, jitter, snapshot gaps, reconciliation count) under `HGF_DEBUG`
- [ ] Compatibility matrix (§9.3) filled with measured data

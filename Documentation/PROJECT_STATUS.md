# Project Status

**Last updated:** 2027-01-01  
**Current phase:** M0 — Architecture foundation  
**Repository:** Highgraphicfootball  
**Default branch:** main

## Verified repository state

- Repository was confirmed accessible and writable by the connected GitHub account.
- Repository was empty before the initial README commit.
- README has been committed.
- This architecture documentation is being added as the first project foundation.

## Implemented

- Repository overview and product vision.
- Architecture baseline and engineering responsibility plan (documentation only).

## Not yet implemented

- No Unity project files or pinned Unity Editor version.
- No C# gameplay code.
- No player or ball controller.
- No stadium or 3D footballer assets.
- No animation library.
- No tactical AI implementation.
- No LAN discovery or multiplayer transport.
- No Android APK.
- No device performance measurements.

## Open decisions

1. Exact Unity Editor LTS version and compatible package versions.
2. Whether NGO + Unity Transport meets offline hotspot discovery/connection needs on the target Android devices.
3. Target Android API/minimum device capability and graphics memory budget.
4. Initial asset source, licenses and character rig standard.
5. Simulation tick and network snapshot rates after profiling.
6. Host pause/forfeit policy and reconnect window.

## Next milestone: M0 exit

- Review architecture and data contracts.
- Inspect the actual development environment.
- Select and pin Unity/package versions.
- Create the Unity project and Android build configuration.
- Add a minimal build verification scene.
- Record actual editor/device versions and successful test output.

## Quality statement

All FPS, latency, graphics fidelity and Android compatibility values are targets until verified on physical devices. Architecture documentation is not a playable game.

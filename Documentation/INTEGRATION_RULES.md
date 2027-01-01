# Integration Rules

## Source of truth

The architecture documents and shared contracts are the canonical technical agreement. Every engineering task must read relevant documents before changing code. If code and docs disagree, stop and report the mismatch; do not silently choose one.

## Branch and change discipline

- Use focused branches for substantial subsystem work.
- Keep commits small and descriptive.
- Do not force-push or rewrite shared history.
- Do not merge unreviewed changes.
- Never commit secrets, signing keys, credentials or private user data.
- Preserve existing functionality; inspect before editing.
- Update tests and documentation with contract changes.

## Code standards

- Use clear C# namespaces and single-purpose classes.
- Prefer composition over deep inheritance.
- Avoid giant manager classes and hidden global state.
- Keep domain logic testable outside scene rendering where practical.
- Validate all external/network input.
- Avoid allocations in hot simulation/render loops.
- Use explicit units and coordinate conversions.
- Do not use animation root motion as an unreviewed source of authoritative movement.
- Use object pooling for repeated transient effects where profiling supports it.

## Interface change process

1. Identify affected modules and data contracts.
2. Describe backward compatibility impact.
3. Add/update ADR or contract document.
4. Update all producers/consumers in one coherent change.
5. Add serialization and integration tests.
6. Run relevant tests and record results.
7. Update PROJECT_STATUS.md.

## Test pyramid

- Unit: math, rules, state transitions, command validation and tactical scoring.
- Integration: match coordinator, physics adapter, AI-to-simulation, network serialization.
- Play mode: scene lifecycle, animation/presentation and UI flows.
- Device: Android performance, app lifecycle and real hotspot connectivity.
- Soak: extended match, memory, thermal and reconnect behaviour.

## Completion report

Every task report must state:
- files changed;
- systems/interfaces touched;
- tests run and actual outcomes;
- device/editor/package versions used;
- known limitations;
- follow-up work.

Never report success based solely on code generation or static inspection.

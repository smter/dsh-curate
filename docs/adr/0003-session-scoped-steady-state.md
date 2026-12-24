# 0003. Session-scoped observations, guarded disabled, and steady-state accounting

Status: accepted (2026-12-19), amended by 0005 (2026-12-24)

> Amended by [0005](0005-tools-sdk-sectioned-format.md): DSH 0.4 replaced the single TypeScript maps with a preamble plus one subsection per tool. `renderSdk` now regenerates per-tool subsections, contract tests use text rendered by the installed 0.4.0-alpha.1 renderer, and the observation/session scoping described here is unchanged.

## Context

The v0 review found one design fault behind several symptoms: a global "last assembly" was used as the source for per-session tool discovery and snapshots. Native assemblies could erase a PTC preview, agents could read another session's observation, and maps grew without ownership. The review also found that steady-state prompt bytes were presented as immediate context savings even though DSH admits changed sections as replacement system messages and keeps earlier messages until compaction.

DSH 0.3.0-rc.4 provides the needed seams: `AssembleContext` carries `agent`, `session`, `scope`, and `toolStep`; `ctx.tools.guard()` is a monotonic pre-dispatch denial; `configEditor.edit()` calls its `change(current)` callback inside its exclusive lock. The PTC registry's bindings remain unavailable through a public reader, so the rendered SDK remains the disclosure source.

## Decision

1. **Policy is global; observation is scoped.** Each plugin instance keeps a WeakMap store keyed by Agent/session, scope, and `toolStep`. Lookup prefers the exact `toolStep`, then the agent, then its session, and never falls back to another scope. A process-wide latest PTC observation exists only for the global settings page; it is labelled with its session and is never consulted by bridge tools. Native and session-less assemblies do not overwrite it.
2. **Capture before transforming.** The waterfall input supplies any `complete` section, because DSH restores that captured section after the waterfall. Raw sections keep `complete` and `retire`. If a complete section is present, the listener does not claim prompt or SDK changes and the snapshot reports `promptLockedByComplete`.
3. **Independent failure domains.** Prompt policy and SDK policy run in separate `try/catch` blocks. The parser reports a `complete` flag and issues for unknown lines, and requires the host's preamble and tail markers; only a fully accounted-for SDK is rendered. An unknown, partial or render-failed SDK leaves the official text unchanged, clears that Agent's derived catalog, and is visible as `parseStatus`. Prompt policy still applies.
4. **Rendering matches the visible set.** `renderSdk` regenerates both declaration maps and removes the host's conditional bash example and fixed read example when those bindings are not kept; a hidden binding still mentioned by the preamble fails the render instead of leaking. Contract tests use text rendered by the installed rc.4 renderer.
5. **Disabled is enforced for PTC program calls.** One plugin-scoped `ctx.tools.guard()` denies a nested PTC call (`exec.parent !== undefined`) whose name the active policy marks `disabled`. On-demand stays callable by name and is still disclosure-only. Bridge tools and native direct calls are exempt. The snapshot records `enforcement: 'guarded'`, or `'disclosure-only'` if the Host exposes no guard.
6. **Report steady-state prompt bytes, not realized savings.** Snapshot stats use `steadyPromptBytes`, `steadySdkBytes`, `steadyNonSdkPromptBytes`, `steadySavedBytes` (as "smaller" in UI), and their raw counterparts. A `measurement` field names the basis and the retention caveat. `buildSnapshot` never reports a realized saving; the UI and `curate_snapshot` state that reductions appear in a new session or after compaction.
7. **Conflict-safe save.** The normalized policy hash is SHA-256 over canonical JSON with sorted keys. `isStaleSave` treats a missing/empty hash as stale. `save` requires a hash and compares it inside `configEditor.edit()`'s `change(current)` callback, so the check shares the editor lock with the write.
8. **The settings page is explicit.** It names the latest-PTC source session, reports parse and guard failures, labels draft bytes as estimates, and disables prompt controls when a complete section locks them.

## Consequences

- The only per-scope retained value is one observation; old parsed catalogs cannot survive an unparseable SDK because catalogs are derived at read time.
- A plugin reload after Save keeps the last raw PTC preview for the settings page, but bridge tools start unavailable until the next assembly. The page confirms the saved active config hash, not a fresh observation.
- Applying `disabled` now takes execution effect for PTC program calls. A saved policy reload applies the new guard immediately, even to a step whose prompt was assembled before the reload; this is deliberately fail-closed for disabled calls.
- Steady-state bytes exclude retired section text (zero) and include appended sections. A retirement notice is still a real system message, so the number is not a promise of immediate token reduction.
- Text parsing remains a version-shaped adapter. DSH can make a future renderer shape unknown; Curate reports it and leaves the SDK byte-identical rather than guessing.

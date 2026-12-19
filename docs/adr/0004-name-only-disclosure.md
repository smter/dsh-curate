# 0004. Name-only capability disclosure

Status: accepted (2026-12-19)

## Context

The `summary` disclosure truncates an eager binding's JSDoc to one line but keeps the complete `ToolArgsMap` entry and `ToolOutputMap` entry. Large argument and return shapes dominate its bytes. The next smaller existing tier, `on-demand`, removes even the name from `tools:sdk`, so a model must already know to search for it. The missing middle is a stable name list with declaration lookup on demand.

The exposure decision is also derived in several places: `index.js` builds hidden and summarized name sets, `snapshot.js` builds its own sets and labels, and `catalog.js` reads the pair directly. `curate_search` prints only availability, which mislabels summarized and bridge tools. Adding one more pair-only tier without one resolver would repeat that divergence.

## Decision

1. Add `name` to the `capabilities.disclosure` values `full`, `summary`, and `name`. Availability stays `eager`, `on-demand`, or `disabled`. An eager name-only binding has no entry in either TypeScript map and no `ToolName` member. A plain-text block after the closing code fence has one fixed header and one `- name` line per binding. It tells the model to call `curate_describe` for a declaration before using the binding. The dynamic bash and fixed read preamble examples follow typed (full or summary) presence only. Hidden wins over name-only.
2. `exposureOf(policy, name)` is the single effective-exposure resolver. It returns `{ tier, availability, disclosure, locked }` and forces bridge tools to `eager:full`. `exposureLabel(tier)` returns the display label `eager`, `eager/summary`, `eager/name`, `on-demand`, or `disabled`. `sdkExposureSets(entries, policy)` partitions parsed entries once into hidden, summarized, and name-only sets. Snapshot, catalog, the execution guard, `curate_search`, and `curate_prompt` consume these helpers. `curate_search` rows add `tier` and its text uses the tier label, which also corrects the bridge and summary labels.
3. The settings page exposes five single-axis tiers: Visible (full), Summary only, Name only, On demand, and Disabled. Default, per-tool, group, and filtered batch selects use the same tier table. The contextual disclosure note appears for any non-full effective exposure, and `mcp:*` or `tool:*` prompt sections get a name-only hint. The persisted profile schema stays the existing `{ availability, disclosure }` pair.
4. Byte accounting adds per-tool `nameBytes` (the bytes of `- name` plus its newline) and `nameOnlyOverheadBytes` (the shared newlines and header) to snapshot stats. Typed entries account for `2n + 2` map newlines. Steady-state bytes come from the rendered SDK text; the draft estimate adds the name-only header only when any name-only binding is kept and keeps the existing approximation for bash/read preamble examples.
5. Name-only stays discoverable. The catalog excludes only disabled capabilities, and `curate_describe` returns the complete declaration from the raw observation. This tier changes disclosure, not authorization.

## Consequences

- Name-only costs much less than summary for large signatures while keeping the binding discoverable. It is linear in the number of names and remains larger than on-demand, which has no static name list.
- The SDK text Curate emits is not a complete TypeScript view of every callable binding: `ToolName` and both maps omit name-only entries. The plain list and `curate_describe` are the contract; the PTC runtime executes type-stripped programs and still binds the name.
- The single exposure resolver removes duplicated availability and disclosure branches. Bridge tools remain fixed at eager/full, and search labels now agree with the snapshot and settings page.
- The browser bundle keeps a small mirror of the five tier strings because it cannot import Host modules. Contract tests pin the mirror. The draft byte estimate still does not charge for preamble examples that return when bash or read becomes typed; saved snapshots report the exact render.
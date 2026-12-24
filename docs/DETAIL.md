# Curate

Curate controls two surfaces of the official PTC environment.

## Prompt sections

The plugin listens on `system-prompt/assemble` and applies, in order:

1. hide sections by name;
2. replace a section's text;
3. append new sections.

Edits apply to the next assembly. A hidden section is retired, so a session that already admitted it receives a retirement notice on the next request. No host file is modified.

A `complete` prompt section is captured from the waterfall input. DSH restores it as the sole section after the waterfall; Curate returns the presentation unchanged and marks prompt policy as inactive instead of claiming edits or savings.

## Observation scope

Policy is global. Observations belong to the Agent/session and tool step that assembled them. `curate_search`, `curate_describe`, `curate_prompt` and `curate_snapshot` read only the calling Agent's observation. If none exists they say so; they never fall back to another session.

The settings page is global and reads the latest PTC observation in the Host process, labelled with its source session. Native or session-less assemblies do not replace it. The page keeps the last raw PTC observation across a plugin reload, but agent tools never consult that cache.

## Settings page

**Settings → Curate** (Chinese nav label: **设置 → 上下文精简**) reads the latest PTC observation and organizes both surfaces with a top **Steady-state prompt size** bar and segmented **Capabilities** and **Prompt sections** tabs.

### Steady-state prompt size

The bar reports UTF-8 bytes of the prompt a fresh assembly would have under the active policy: other prompt text, Built-in SDK, and MCP SDK. While editing it shows an estimate from the last observed text.

These are not tokens, do not include conversation or tool results, and are not immediately realized savings. DSH appends replacement system messages and keeps earlier ones until compaction. The page says so next to the number. A `complete` section counts only itself and disables prompt-policy editing.

### Capabilities tab

- **Single-axis 5-tier control**: **Visible (full)** (`eager` + `full`), **Summary only** (`eager` + `summary`), **Name only** (`eager` + `name`), **On demand** (`on-demand`), and **Disabled** (`disabled`).
- **Source groups & batch actions**: Built-in tools, per-server **MCP · `<server>`**, and **Curate (fixed)** bridge tools; group-level and filtered batch edits.
- **Sorting, filtering, presets**: sort by byte size or name; filter by text or status; apply quick-start presets.
- **Semantics**: on-demand removes the tool subsection but a known name stays callable. Name-only removes the tool subsection and lists just the name after the SDK; the model calls `curate_describe` for its declaration. Summary keeps the tool subsection and truncates its description paragraph to one line. Disabled removes it from discovery and denies PTC program calls through `ctx.tools.guard`. DSH permissions remain the security boundary. Warnings explain these tiers and appear if the Host lacks the guard. Bridge tools are fixed and exempt.
- **Parse failure**: if `tools:sdk` cannot be fully accounted for, the official text is left unchanged, the tab reports the parse status, and search returns a note rather than a stale catalog.

### Prompt sections tab

- **Read-only preview & inline editing**: expand observed sections, including `tools:sdk` and retired sections. **Edit text** syncs directly with the draft; **Reset** clears the override.
- **Ordered timeline & placement presets**: official and appended sections share an `order` timeline with **Top instructions (100)**, **Before tools (4500)**, **End of prompt (9900)**, or **Custom order**.
- **Empty folding & tool hints**: unedited `0 B` sections fold by default; `mcp:*` and `tool:*` sections show passive status hints when their tools are name-only, on demand, or disabled.
- **Complete lock**: a persistent banner names the complete section, marks it locked, and disables prompt policy controls for that observation.

### Draft safety and saving

- **Draft preservation**: unsaved edits stay in memory across Settings navigation and modal reopens. Drift detection compares the loaded config hash with the latest snapshot.
- **Inline confirmations**: discard and refresh confirmations stay inline; `Escape` cancels.
- **Conflict-safe save**: **Save** requires the loaded config hash and compares it inside `configEditor.edit()`'s locked `change(current)` callback using the normalized config. Missing or stale hashes fail with `config/conflict`; a concurrent writer is never silently overwritten. Saving restarts the plugin; the page polls for the restarted active config while keeping the old preview visible.
- A request during the restart window sees the official, uncurated assembly. The next request observes the saved policy.

`curate_snapshot` returns the same projection for the calling Agent. `curate_prompt` lists that Agent's effective sections and active policy.

## Capability disclosure

DSH 0.4 renders `tools:sdk` as a shared preamble code block (`JsonValue`, `Image`, `inspect`, `ToolCallError`) followed by one subsection per tool: ``Available `run_code` tool `<name>`:``, a one-line description, and a `tools.<name>: (args: ...) => Promise<...>` signature. The official PTC registry exposes no publicly retrievable binding reader, so Curate parses that rendered section and omits subsections whose availability is `on-demand` or `disabled`. For `eager` bindings, disclosure `full` keeps the subsection, `summary` truncates its description paragraph to one line, and `name` removes its subsection and lists only the name in a plain block after the code fence. That block tells the model to call `curate_describe` before using the binding. The conditional bash example and fixed read example only remain for typed declarations. The same parse serves four bridge tools:

- `curate_search`: search non-disabled capabilities known to this Agent; returns names, availability, tier and short descriptions.
- `curate_describe`: return a declaration and the matching `tools.<name>` or `tools["..."]` call form.
- `curate_prompt`: list this Agent's effective prompt sections and active policy.
- `curate_snapshot`: report this Agent's snapshot with steady-state byte estimates.

Name-only and on-demand entries remain in the catalog with their complete declarations, so `curate_describe` works for them. The program calls a disclosed capability directly, for example `await tools.web_search({ queries: ["..."] })`; non-identifier names use `await tools["my-tool"](arguments)`.

## Limits

Disclosure is not authorization. On-demand bindings remain callable by name. Name-only bindings keep their runtime binding, and `curate_describe` returns their declaration. `disabled` is enforced by the guard for PTC program calls, not by removing the runtime binding, and it does not replace DSH permissions. Native presets are not rewritten.

Earlier system messages remain until compaction; a hidden declaration, retirement notice or previously learned tool name may stay in history. The steady-state bytes do not claim those back.

Bridge tools are fixed and exempt from policy. Only the official PTC surface is curated. The parser is shaped for the DSH 0.4 per-tool section format: an unknown, legacy (0.3 maps) or partial `tools:sdk` is reported and returned unchanged; prompt policy can still apply independently.

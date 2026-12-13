# Curate

Curate controls two surfaces of the official PTC environment.

## Prompt sections

The plugin listens on `system-prompt/assemble` and applies, in order:

1. hide sections by name;
2. replace a section's text;
3. append new sections.

Edits apply to the next assembly. A hidden section is retired, so a session that
already admitted it receives a retirement notice on the next request. No host
file is modified.

## Settings page

**Settings → Curate** (Chinese nav label: **设置 → 上下文精简**) reads the last
assembly from the Host and organizes both surfaces in DSH's Settings panel with
a top **Context budget** bar and segmented **Capabilities** and **Prompt
sections** tabs.

### Context budget

The **Context budget** bar reports one consistent total context size
(`Prompt text + Built-in SDK + MCP SDK`, reflecting curated `tools:sdk`), byte
and percentage savings against the raw assembly, and a breakdown of observed and
hidden tools. While editing before saving, the total updates in real time with a
`≈` estimate.

### Capabilities tab

- **Single-axis 4-tier control**: each tool and the default policy use one
  selector mapped to the unchanged YAML `availability` and `disclosure` fields:
  **Visible (full)** (`eager` + `full`), **Summary only** (`eager` + `summary`),
  **On demand** (`on-demand`), and **Disabled** (`disabled`).
- **Collapsible source groups & batch actions**: tools are grouped into
  **Built-in tools**, per-server **MCP · `<server>`**, and **Curate (fixed)**.
  Editable groups expose a group-level tier selector, and active text or status
  filters show a batch bar to set all matched tools at once.
- **Sorting, filtering, and presets**: sort by byte size (default, largest
  first) or name (A–Z); filter by text or status (**All**, **Custom**,
  **Visible**, **Disabled**); or apply quick-start presets (**All visible**,
  **Core tools visible · rest on demand**, **All on demand**).
- **Contextual disclosure notice**: whenever any tool is disabled (by default
  or per-tool rule), the tab displays the disclosure-vs-authorization reminder.

### Prompt sections tab

- **Read-only preview & single-layer inline editing**: expand any observed
  section — including `tools:sdk` and hidden sections — to inspect its text
  (with original/override switching when overridden). **Edit text** opens an
  inline editor synced directly to the draft, and **Reset** clears the override.
- **Unified ordered timeline & placement presets**: observed and appended
  sections are listed together by `order`. Appended sections support semantic
  placement presets (**Top instructions (100)**, **Before tools (4500)**, **End
  of prompt (9900)**) or a **Custom order**.
- **Collapsed empty sections & tool-status hints**: unedited `0 B` empty
  sections fold behind a toggle by default, and `mcp:*` / `tool:*` sections show
  passive status hints (**Tools on demand** or **Tools disabled**) when their
  corresponding tools are no longer eagerly visible.

### Draft safety and saving

- **In-memory draft preservation**: unsaved edits stay in memory when switching
  Settings sections or closing and reopening the modal. If the saved profile
  changed in the meantime, drift detection lets you either load the latest
  policy or keep editing your draft.
- **Inline confirmations**: discarding unsaved edits or refreshing over a dirty
  draft uses inline confirmation banners (with `Escape` to cancel) instead of
  browser dialogs.
- **Conflict-safe saving & confirmation**: **Save** writes the profile patch
  through the Host configuration editor using the loaded config hash, so a
  concurrent writer fails with a conflict instead of silently overwriting it.
  Because the configuration is an ordinary Cordis field, saving restarts the
  plugin; the page polls briefly to confirm the restarted snapshot (offering a
  retry check if still pending) while retaining the last assembly so the view
  does not blank. A request arriving inside that restart window sees the
  official, uncurated assembly; the next request observes the saved policy.

`curate_snapshot` returns the same projection to the Agent for self-checks.

## Capability disclosure

The official PTC registry renders every program binding into `tools:sdk`, and publishes no reader for the binding definitions. Curate parses that rendered section, removes bindings whose availability is `on-demand` or `disabled`, and serves four bridge tools:

- `curate_search`: find a hidden capability by name or description.
- `curate_describe`: return its TypeScript declaration and call form.
- `curate_prompt`: list the latest prompt sections and the active policy.
- `curate_snapshot`: print the same projection the settings page renders.

The bridge tools stay visible even when the page edits another tool's
availability; the page groups them under **Curate (fixed)** and marks them
**Fixed**.

The program then calls the capability directly, for example `await tools["web_search"]({ queries: ["..."] })`.

## Limits

Disclosure is not authorization. Hidden bindings remain callable by name because the retained runtime still binds them. Use DSH permissions for security boundaries.

A `complete` prompt section is restored after the assembly waterfall and cannot
be hidden, overridden, or extended.

Hiding a prompt section retires it: sessions that already admitted the section
receive a retirement notice instead of silently keeping the old instructions.

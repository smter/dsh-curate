# dsh-curate

Curate what the official PTC environment shows to the model.

- **Prompt sections**: inspect, hide, rewrite, or append sections inside the official `system-prompt/assemble` waterfall.
- **Capability disclosure**: keep a small SDK visible, and let the model discover the rest through `curate_search` and `curate_describe`.

## Configuration

The settings page (**Settings → Curate**, or **设置 → 上下文精简** in Chinese)
edits both blocks, previews the latest assembly, and saves through the profile
patch. The YAML below is the same configuration when edited by hand.

```yaml
- id: curate
  name: dsh-curate
  config:
    prompt:
      hidden: ['tool:web_search']
      overrides:
        'deployment:persona-prefix': 'You are a coding agent.'
      append:
        - name: 'curate:rules'
          order: 9900
          text: 'Prefer minimal diffs.'
    capabilities:
      defaultAvailability: eager
      defaultDisclosure: full
      items:
        web_search: { availability: on-demand }
        read_image: { availability: eager }
        cua: { availability: disabled }
```

Availability:

- `eager`: declared in the SDK.
- `on-demand`: removed from the SDK, discoverable through `curate_search`.
- `disabled`: removed from the SDK, absent from search.

`defaultDisclosure: summary` keeps an eager binding's declaration but truncates
its JSDoc to one line of at most 96 characters. Per-item `disclosure` overrides
it; short one-line descriptions have nothing left to trim.

In the settings UI, `availability` and `disclosure` are combined into four
single-axis tiers: **Visible (full)** (`eager` + `full`), **Summary only**
(`eager` + `summary`), **On demand** (`on-demand`), and **Disabled**
(`disabled`).

## Settings page

**Settings → Curate** reads the most recent assembly and combines a unified top
budget bar with segmented **Capabilities** and **Prompt sections** tabs:

- **Context budget**: one consistent total context size (`Prompt text` +
  `Built-in SDK` + `MCP SDK`, reflecting curated `tools:sdk`), percentage
  saved, and real-time `≈` estimation while editing before saving.
- **Capabilities tab**: collapsible source groups (**Built-in tools**,
  per-server **MCP · `<server>`**, and **Curate (fixed)** bridge tools) with
  4-tier controls, group-level and filtered batch actions, sorting by byte size
  (default) or name, status filters (**All**, **Custom**, **Visible**,
  **Disabled**), quick presets (**All visible**, **Core tools visible · rest on
  demand**, **All on demand**), and a contextual disclosure-vs-authorization
  notice whenever any tool is disabled.
- **Prompt sections tab**: read-only expandable previews for any observed
  section (including `tools:sdk` and hidden sections), single-layer inline
  override editing synced directly to the draft, collapsible `0 B` empty
  sections, a unified `order`-sorted timeline for official and appended sections
  with semantic placement presets (**Top instructions (100)**, **Before tools
  (4500)**, **End of prompt (9900)**, or **Custom order**), and passive
  tool-status hints on `mcp:*` and `tool:*` sections.
- **Draft safety**: in-memory draft preservation across Settings navigation and
  modal reopens (with drift detection if the profile changed), inline
  confirmations instead of browser dialogs, and smooth post-save snapshot
  confirmation.

`curate_snapshot` prints the same projection for the Agent. Changes stay local
until **Save**, which writes the profile patch and restarts the plugin; the
next request observes the new policy.

## Limits

Hiding a binding is disclosure, not authorization. The retained PTC runtime still binds every tool, so a program that already knows a name can call it. Use DSH permissions for security boundaries.

A `complete` prompt section replaces the assembly after the waterfall runs, so
it cannot be hidden, overridden, or extended by this plugin.

Hiding a section retires it: sessions that already admitted the section receive
a retirement notice instead of silently keeping the old instructions.

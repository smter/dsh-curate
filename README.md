# dsh-curate

Curate what the official PTC environment shows to the model.

- **Prompt sections**: inspect, hide, rewrite, or append sections inside the official `system-prompt/assemble` waterfall.
- **Capability disclosure**: keep a small SDK visible, expose selected eager tools by name only, and let the model discover declarations through `curate_search` and `curate_describe`.

## Install

Published to npm as [dsh-curate](https://www.npmjs.com/package/dsh-curate). Install through the app's **Plugins → Add plugin** by typing `dsh-curate`, or from the command line:

```sh
dsh plugin --profile <profile> add dsh-curate
```

The GitHub Release tarball installs without npm:

```sh
dsh plugin --profile <profile> add https://github.com/smter/dsh-curate/releases/latest/download/dsh-curate-0.1.1.tgz
```

For development, install a local checkout by absolute path: `dsh plugin --profile <profile> add /path/to/dsh-curate`.

Requires DSH `^0.4.0-alpha.1` (verified on 0.4.0-alpha.1).

## Configuration

The settings page (**Settings → Curate**, or **设置 → 上下文精简** in Chinese) edits both blocks, previews the latest observed PTC assembly, and saves through the profile patch. The YAML below is the same configuration when edited by hand.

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
        read_image: { availability: eager, disclosure: name }
        cua: { availability: disabled }
```

Availability:

- `eager`: present in the SDK.
- `on-demand`: removed from the SDK, discoverable through `curate_search`, and still callable by name from a program that already knows it.
- `disabled`: removed from the SDK and search; PTC program calls to it are denied by Curate's `ctx.tools.guard` registration. DSH permissions remain the security boundary.

Disclosure applies to eager capabilities:

- `full`: show the complete binding declaration.
- `summary`: keep the tool subsection and truncate its description paragraph to one line of at most 96 characters. Short one-line descriptions have nothing left to trim.
- `name`: omit the tool subsection from the SDK and list only its name in a plain block after the SDK code fence. The model calls `curate_describe` for the declaration before using the binding. One fixed header is shared by every name.

DSH 0.4 renders `tools:sdk` as a shared preamble code block (`JsonValue`, `Image`, `inspect`, `ToolCallError`) followed by one subsection per tool: ``Available `run_code` tool `<name>`:`` with a one-line description and a `tools.<name>: (args: ...) => Promise<...>` signature. Non-identifier names use `tools["my-tool"]`, and `curate_describe` returns the same binding form.

`defaultDisclosure` sets the default and per-item `disclosure` overrides it. On-demand and disabled capabilities ignore disclosure.

In the settings UI, `availability` and `disclosure` are combined into five single-axis tiers: **Visible (full)** (`eager` + `full`), **Summary only** (`eager` + `summary`), **Name only** (`eager` + `name`), **On demand** (`on-demand`), and **Disabled** (`disabled`).

## Scope and observation

Policy is one profile-scoped configuration. An observation belongs to the Agent/session and tool step that assembled it. The four bridge tools resolve only the caller's observation; there is no cross-session seed or fallback.

The settings page is global, so it shows the latest PTC observation in the Host process and names its source session. Native or session-less assemblies do not replace that preview. A plugin reload keeps the last raw PTC observation for the page, but agent tools never read it.

## Steady-state prompt bytes

The top bar reports **steady-state prompt size** in UTF-8 bytes: the prompt Curate would assemble after this policy, split into other prompt text, Built-in SDK, and MCP SDK. It is not token usage and does not include conversation or tool results.

DSH admits prompt changes incrementally: a changed section appends a replacement system message, and earlier messages stay in the session until compaction. Hiding a section appends a retirement notice. Therefore a smaller steady-state number is not an immediate saving in an existing session. Actual reductions are realized in a new session or after compaction. The page and `curate_snapshot` state this caveat.

While editing, the page shows an estimate based on the last observed text. A `complete` prompt section is restored by DSH after the waterfall; the page then marks prompt policy as inactive and does not count policy edits as savings.

## Settings page

**Settings → Curate** reads the latest PTC observation and combines the steady-state bar with segmented **Capabilities** and **Prompt sections** tabs:

- **Capabilities tab**: collapsible source groups (**Built-in tools**, per-server **MCP · `<server>`**, and **Curate (fixed)** bridge tools) with 5-tier controls, group-level and filtered batch edits, sorting by byte size (default) or name, filters (**All**, **Custom**, **Eager**, **On demand**, **Disabled**), quick presets, and a contextual disclosure/authorization notice whenever a tool is not fully visible. A guard-mode warning appears if the Host does not expose `ctx.tools.guard`.
- **Prompt sections tab**: read-only expandable previews for observed sections (including `tools:sdk` and retired sections), single-layer inline override editing, collapsible `0 B` sections, an `order`-sorted timeline for official and appended sections with semantic placement presets, and passive tool-status hints on `mcp:*` and `tool:*` sections. A persistent banner disables prompt editing while a `complete` section is active.
- **Draft safety**: in-memory draft preservation across Settings navigation and modal reopens, drift detection when the saved profile changes, inline confirmations instead of browser dialogs, and post-save confirmation while the plugin restarts.
- **Failure visibility**: an SDK shape the parser cannot fully account for is left unchanged and reported with its parse status; other prompt policy still applies.

`curate_snapshot` and `curate_prompt` report the calling Agent's observation. `curate_search` lists names, availability, tier and short descriptions; `curate_describe` returns full declarations and the matching `tools.<name>` or `tools["..."]` call form for any discoverable capability, including name-only ones. Changes stay local until **Save**, which writes the profile patch and restarts the plugin; the next request observes the new policy.

## Saving

**Save** writes normalized `prompt` and `capabilities` blocks through `ctx.configEditor.edit()`. The page sends the config hash it loaded. The Host requires that hash and compares it inside the configuration editor's locked `change(current)` callback; missing, stale or non-matching hashes return `config/conflict` instead of overwriting a concurrent writer. Saving restarts the plugin, so the page confirms the saved hash after restart.

## Limits

On-demand and name-only are disclosure, not authorization: the retained PTC runtime still binds those tools, so a program that knows a name can call it. A name-only binding's declaration is still available through `curate_describe`. `disabled` denies PTC program calls through the guard; it is not a security boundary, and bridge tools are exempt from policy. Native presets are not rewritten.

Earlier system messages stay in an existing session until compaction, so a hidden declaration, retirement notice or already-learned tool name can remain in history. The steady-state number does not claim those bytes back.

A `complete` prompt section replaces the assembly after the waterfall runs, so this plugin cannot hide, override, or extend it. The page detects the section from the waterfall input and shows the lock.

The parser depends on the official renderer's text shape. It only applies a render when it can account for every preamble declaration and every per-tool subsection, and removes the renderer's conditional bash example and fixed read example when those bindings are not visible. An unknown, legacy or partial shape is reported and left byte-identical.

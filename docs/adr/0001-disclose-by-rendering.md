# Disclose by Rendering

Status: accepted (2026-12-12), amended by 0003 and 0004 (2026-12-19), 0005 (2026-12-24)

> Amended by [0005](0005-tools-sdk-sectioned-format.md): DSH 0.4 renders one subsection per tool with a `tools.<name>` signature, and the direct call form follows that binding (`tools.<name>` or `tools["my-tool"]`) instead of always using `tools["name"]`.

## Context

The official PTC environment renders every program binding into one `tools:sdk` system-prompt section and exposes no reader for the binding definitions. `ctx.tools.getAll(agent)` returns only the `run_code` entry; the registry keeps its bindings private. `ctx.tools.restrict({allow, deny})` can hide inherited tools, but it also removes them from the registry's bindings, so an on-demand call could not run afterwards. The LLM layer's `deferLoading` and `tool-addition` mechanism is driven by model-step tool declarations, which PTC bindings never enter.

A second surface is independent: `system-prompt/assemble` receives every assembled section and lets a listener rewrite it. Section registration alone cannot override a preset-scoped section because the nearest scope wins.

## Decision

Curate two surfaces without taking execution ownership:

1. **Prompt sections.** A listener on `system-prompt/assemble` applies `hidden`, `overrides`, and `append` after `next()`, then returns the modified presentation. No host file is touched.
2. **Capability disclosure.** Parse the rendered `tools:sdk` text into per-declaration blocks, rebuild it without bindings whose availability is `on-demand` or `disabled`, and serve `curate_search` / `curate_describe` from the same parse. The program calls a disclosed binding directly as `tools["name"](arguments)`.

`ctx.tools.restrict` is not used. On-demand remains a disclosure policy, not an authorization boundary. Since DSH exposes `ctx.tools.guard`, `disabled` is also enforced for PTC program calls; see ADR 0003.

## Consequences

- Prompt hiding works at the prompt level and requires no private API. The retained runtime still binds on-demand tools, so a program that already knows a name can call them. Disabled PTC program calls are denied by the guard added in ADR 0003.
- Only the PTC preset is targeted. Native presets have no `tools:sdk` section, so curation is a no-op there.
- The parser depends on the official renderer's text shape. A complete parse is required before rendering; unknown or partial text is reported by `parseStatus`, left byte-identical, and does not suppress prompt policy.
- Bridge tools are ordinary registered tools. They appear in the SDK like any other binding and are exempt from their own hiding.
- Steady-state byte estimates and a settings page were added later; they are not realized token savings. See ADR 0003.

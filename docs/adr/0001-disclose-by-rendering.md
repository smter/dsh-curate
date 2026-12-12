# Disclose by Rendering

Status: accepted (2026-12-12)

## Context

The official PTC environment renders every program binding into one `tools:sdk` system-prompt section and exposes no reader for the binding definitions. `ctx.tools.getAll(agent)` returns only the `run_code` entry; the registry keeps its bindings private. `ctx.tools.restrict({allow, deny})` can hide inherited tools, but it also removes them from the registry's bindings, so an on-demand call could not run afterwards. The LLM layer's `deferLoading` and `tool-addition` mechanism is driven by model-step tool declarations, which PTC bindings never enter.

A second surface is independent: `system-prompt/assemble` receives every assembled section and lets a listener rewrite it. Section registration alone cannot override a preset-scoped section because the nearest scope wins.

## Decision

Curate two surfaces without taking execution ownership:

1. **Prompt sections.** A listener on `system-prompt/assemble` applies `hidden`, `overrides`, and `append` after `next()`, then returns the modified presentation. No host file is touched.
2. **Capability disclosure.** Parse the rendered `tools:sdk` text into per-declaration blocks, rebuild it without bindings whose availability is `on-demand` or `disabled`, and serve `curate_search` / `curate_describe` from the same parse. The program calls a disclosed binding directly as `tools["name"](arguments)`.

`ctx.tools.restrict` is not used. Availability is a disclosure policy, not an authorization boundary.

## Consequences

- Hiding works at the prompt level and requires no private API. The retained runtime still binds hidden tools, so a program that already knows a name can call it. Documented in README and DETAIL.
- Only the PTC preset is targeted. Native presets have no `tools:sdk` section, so curation is a no-op there.
- The parser depends on the official renderer's text shape. `parseSdk` returns `undefined` when the shape is unknown, and the assembly is returned unchanged.
- Bridge tools are ordinary registered tools. They appear in the SDK like any other binding and are exempt from their own hiding.
- No statistics, budget, recovery, or permissions are implemented in v0.

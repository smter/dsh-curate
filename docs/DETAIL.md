# Curate

Curate controls two surfaces of the official PTC environment.

## Prompt sections

The plugin listens on `system-prompt/assemble` and applies, in order:

1. hide sections by name;
2. replace a section's text;
3. append new sections.

Edits apply to the next assembly. No host file is modified.

## Capability disclosure

The official PTC registry renders every program binding into `tools:sdk`, and publishes no reader for the binding definitions. Curate parses that rendered section, removes bindings whose availability is `on-demand` or `disabled`, and serves two bridge tools:

- `curate_search`: find a hidden capability by name or description.
- `curate_describe`: return its TypeScript declaration and call form.

The program then calls the capability directly, for example `await tools["web_search"]({ queries: ["..."] })`.

## Limits

Disclosure is not authorization. Hidden bindings remain callable by name because the retained runtime still binds them. Use DSH permissions for security boundaries.

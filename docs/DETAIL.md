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

**Settings → Curate** reads the last assembly from the Host and offers the same
two surfaces in one page. It shows every observed tool with an availability and
description-depth control, and every observed prompt section with its order and
size. Selecting **Edit text** fetches the section's raw text for an override;
**Hide** removes it; appended sections get their own name, order, and text.

The page previews hidden and summarized counts plus prompt byte changes before
saving, and updates predicted SDK bytes once saved. **Save** writes the profile patch through the
Host configuration editor, which restarts the plugin. The page reloads the
snapshot afterwards, using the retained last assembly so it does not blank.

`curate_snapshot` returns the same projection to the Agent for self-checks.
Saving sends the config hash the page loaded; a concurrent writer makes the
write fail with a conflict instead of silently overwriting it.

Saving restarts the plugin because the configuration is an ordinary Cordis
field. A request that arrives inside that restart window sees the official,
uncurated assembly; the next request observes the saved policy.

## Capability disclosure

The official PTC registry renders every program binding into `tools:sdk`, and publishes no reader for the binding definitions. Curate parses that rendered section, removes bindings whose availability is `on-demand` or `disabled`, and serves four bridge tools:

- `curate_search`: find a hidden capability by name or description.
- `curate_describe`: return its TypeScript declaration and call form.
- `curate_prompt`: list the latest prompt sections and the active policy.
- `curate_snapshot`: print the same projection the settings page renders.

The bridge tools stay visible even when the page edits another tool's
availability; the page marks them **Fixed**.

The program then calls the capability directly, for example `await tools["web_search"]({ queries: ["..."] })`.

## Limits

Disclosure is not authorization. Hidden bindings remain callable by name because the retained runtime still binds them. Use DSH permissions for security boundaries.

A `complete` prompt section is restored after the assembly waterfall and cannot
be hidden, overridden, or extended.

# dsh-curate

Curate what the official PTC environment shows to the model.

- **Prompt sections**: hide, rewrite, or append sections inside the official `system-prompt/assemble` waterfall.
- **Capability disclosure**: keep a small SDK visible, and let the model discover the rest through `curate_search` and `curate_describe`.

## Configuration

The settings page (**Settings → Curate**) edits both blocks, previews the last
assembly, and saves through the profile patch. The YAML below is the same
configuration when edited by hand.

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

## Settings page

The page reads the most recent assembly and shows:

- tool declarations with availability and description depth, plus predicted SDK
  bytes under the edited policy;
- prompt sections with order, size, hidden/overridden state, raw text fetch for
  overriding, and appended sections;
- `curate_snapshot`, a tool the Agent can call to print the same projection.

Changes stay local until **Save**. Saving writes the profile patch and restarts
the plugin; the next request observes the new policy.

## Limits

Hiding a binding is disclosure, not authorization. The retained PTC runtime still binds every tool, so a program that already knows a name can call it. Use DSH permissions for security boundaries.

A `complete` prompt section replaces the assembly after the waterfall runs, so
it cannot be hidden, overridden, or extended by this plugin.

Hiding a section retires it: sessions that already admitted the section receive
a retirement notice instead of silently keeping the old instructions.

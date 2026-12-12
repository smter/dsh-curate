# dsh-curate

Curate what the official PTC environment shows to the model.

- **Prompt sections**: hide, rewrite, or append sections inside the official `system-prompt/assemble` waterfall.
- **Capability disclosure**: keep a small SDK visible, and let the model discover the rest through `curate_search` and `curate_describe`.

## Configuration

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

## Limits

Hiding a binding is disclosure, not authorization. The retained PTC runtime still binds every tool, so a program that already knows a name can call it. Use DSH permissions for security boundaries.

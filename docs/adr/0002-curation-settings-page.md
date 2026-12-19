# 0002. Settings page over a self-owned Remote channel

Status: accepted (2026-12-13), amended by 0003 (2026-12-19)
Date: 2026-12-13

## Context

v0 shipped a host-only plugin configured by editing `cordis.patch.yml`. The
map's remaining work named a settings page as the missing user surface: users
could not see which prompt sections or bindings the last assembly produced, so
every policy change required guessing names and byte effects.

The Host already carries the two pieces a page needs: the last assembly
(observed inside `system-prompt/assemble`) and a configuration editor
(`ctx.configEditor`). The Client is a separate Cordis environment and cannot
read Host memory directly.

## Decision

1. The Client registers one `settings.section` entry (`curate`) and renders the
   page with its own controls, theme tokens, and locale dictionaries. It does
   not import Harness Client packages.
2. The Host publishes one Remote service, `curateRpc.invoke(operation, payload)`,
   with a hand-written Typert descriptor. The plugin has no Host package
   imports, so the descriptor publishes its own strict codecs.
3. Operations are `snapshot`, `section`, and `save`. The page snapshot reads the
   labelled latest PTC observation; the `curate_snapshot` tool reads only the
   calling Agent's observation (ADR 0003).
4. `save` writes the normalized `prompt` and `capabilities` blocks through
   `configEditor.edit()`, which persists into the profile patch. Ordinary
   fields restart the plugin, so the Client reloads the snapshot after a save
   and treats a matching post-save snapshot as success when the reply is lost.
5. The last raw PTC observation survives a plugin restart only for the settings
   page; agent tools never read it. The next PTC assembly replaces it (ADR 0003).

## Consequences

- The page shows what the last assembly actually contained, not a static list.
- A saved policy is previewed immediately: `buildSnapshot` re-renders the raw
  SDK text under the edited policy to estimate steady-state bytes and counts.
  It is not treated as realized context savings (ADR 0003).
- The plugin keeps zero runtime dependencies. The descriptor is a compatibility
  surface: if DSH changes the strict codec shape, this file changes with it.
- On-demand remains disclosure, not authorization. `disabled` is denied by the
  PTC guard added in ADR 0003; DSH permissions remain the security boundary.
- A `complete` prompt section still replaces the assembly after the waterfall;
  the page states that limitation rather than offering a toggle that cannot
  work.
- Hiding retires a section (`retire: true` plus a short notice) instead of
  omitting it, because the Host admits removals as retirements. Earlier system
  messages stay until compaction, so the page reports steady-state bytes only.
- Saving sends the policy hash the page loaded. The Host rejects a stale hash,
  so two open pages cannot silently overwrite each other.

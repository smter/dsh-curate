# 0005. DSH 0.4 per-tool SDK sections and Cordis colon service keys

Status: accepted (2026-12-24)

## Context

DSH `0.4.0-alpha.1` changed two host contracts Curate depends on. The PTC `tools:sdk` prompt section no longer renders `ToolArgsMap` / `ToolOutputMap` / `declare const tools` in one TypeScript block; it renders a shared preamble code block (`JsonValue`, `Image`, `inspect`, `ToolCallError`) followed by one subsection per tool:

~~~text
Available `run_code` tool `<name>`:

<one-line description>
```ts
tools.<name>: (args: <params>) => Promise<<output>>
```
~~~

Non-identifier names use `tools["my-tool"]`. The plugin also must declare `engines.dsh: "^0.4.0-alpha.1"` because the old range excluded 0.4.0-alpha.1; 0.3.x formats are no longer supported. Cordis 4.2.2-alpha.3 associates services with `:` (`remote:curateRpc`), while `ctx.remote.<namespace>` property access and the legacy `.` spelling remain temporarily compatible. The 0.4 presets also add `behavior:progress-updates` and remove workflow/ralph sections; Curate observes sections dynamically and does not hardcode them.

## Decision

1. **Single-support 0.4.** `package.json` declares `engines.dsh: "^0.4.0-alpha.1"`. The parser recognizes only the per-tool section shape; legacy 0.3 text (which still contains `ToolArgsMap` / `ToolOutputMap` / `declare const tools`) returns `undefined` and is reported as `unknown-format`, leaving the official SDK byte-identical.
2. **Strict section parser.** `parseSdk` finds the preamble fence, validates the preamble markers, and reads each ``Available `run_code` tool `<name>`:`` subsection (heading, optional one-line description, `ts` signature fence). Signature parsing splits `binding: (args: <params>) => Promise<<output>>` with a scanner that tracks brackets, comments, and string literals, so nested object types, JSDoc, and literal strings containing `) => Promise<` do not corrupt the split. An entry carries `name`, `binding`, `description`, `args`, `output`, `block`, and `section`. `complete` is true only when every preamble declaration and every subsection is accounted for; unknown trailing text, broken fences, binding/heading mismatches, and un-collapsed descriptions make the parse incomplete and unrenderable. The opening fence must immediately follow the marker with whitespace only; a malformed or variant opening fence (character damage, trailing space, CRLF) returns `undefined`, and a preamble that contains a tool heading is also rejected as unknown format so the first tool section is never swallowed.
3. **Section renderer.** `renderSdk` rebuilds the preamble plus the selected typed subsections joined by one blank line, then appends the shared name-only block. `full` keeps the subsection byte-identically; `summary` replaces only the description paragraph with a 96-character clipped line (`summarizeEntry`); `name` removes the subsection and lists `- <name>`. Hidden wins over name-only and name-only wins over summary. The conditional bash example and fixed read example are removed whenever those bindings are not typed, and a remaining `tools.bash` / `tools.read` reference fails the render. Rendering all entries hidden yields the preamble-only overhead used for steady-state accounting.
4. **Byte accounting.** Because a 0.4 subsection already contains its heading, description, arguments, and return type, snapshot `bytes` and `fullBytes` are the subsection bytes and `summaryBytes` is the `summarizeEntry` bytes; no separate `outputLine` is added. The client draft estimate charges `typedCount * 2` separator bytes (preamble→first section plus section-to-section blank lines). The bash/read preamble examples still make the draft estimate conservative when those bindings become typed: on the real 0.4.0-alpha.1 host fixture the bash example is 245 B and the read example sentence is 103 B, so default-full estimates 2736 B against the exact 2981 B; saved snapshots report the exact `renderSdk` output. If a preamble example can no longer be rewritten, `buildSnapshot` catches the render failure, reports `render-failed`, and leaves `steadySdkBytes` at `sdkBytes` instead of failing the snapshot RPC.
5. **Call form.** Catalog rows carry `binding`. `curate_describe` prints `await tools.<name>(arguments)` or `await tools["my-tool"](arguments)` from that binding instead of always using the quoted form.
6. **Colon Remote key.** `client.js` resolves `ctx.get('remote:' + RPC_SERVICE)` and keeps `ctx.remote?.[RPC_SERVICE]` as a fallback. `remote:curateRpc` is not added to static `inject`, because the service is mounted by the plugin's own `ctx.remote.$mount(...)` and waiting on it would deadlock. The browser descriptor still mirrors `lib/rpc.js`, and a test compares the mounted contribution with `RPC_REMOTE`.

## Consequences

- DSH 0.3.x is no longer supported; 0.1.1 remains the last release for that line. The 0.4 migration ships as 0.2.0.
- The parser stays deliberately strict: a name-only appendix produced by Curate is not a complete declaration set, and the observation source remains the official raw SDK, never Curate's own output. Unknown or partial text is reported and left unchanged while prompt policy still applies. The process-wide settings-page cache carries `sdkFormat: 'sectioned'`, so a plugin reload after upgrading from 0.1.1 ignores a legacy cached observation instead of seeding the new parser.
- Descriptions are stored unescaped for catalog/UI use and re-escaped when a summary is emitted, so leading `#` or triple-backtick descriptions round-trip through summary mode.
- The 0.4 renderer's `programFormat` and confinement variants do not need special cases; the parser reads any `args`/`output` type text and only requires the preamble markers and per-tool headings.
- `sdkOverheadBytes` keeps its "preamble with examples removed" meaning; the client estimate does not charge for bash/read examples that return when those bindings are typed (245 B / 103 B on the host fixture), as recorded in ADR 0004. A render failure during snapshot accounting degrades to `render-failed` with no claimed savings.

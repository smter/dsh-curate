import assert from 'node:assert/strict'
import test from 'node:test'
import { bindingFor, NAME_ONLY_HEADER, parseSdk, renderSdk, summarizeBlock, summarizeEntry } from '../lib/sdk.js'
import { buildSdkText } from './sdk-builder.js'
import { SDK_TEXT } from './fixture-sdk.js'
import { HOST_SDK_TEXT } from './fixture-host-sdk.js'

const HOST_TOOLS = [
  {
    name: 'bash',
    description: 'Run a shell command in the workspace.',
    args: '{\n  /** The command to run. */\n  command: string;\n  /** A short description of what the command does. */\n  description: string;\n}',
    output: '{\n  stdout: string;\n  exitCode?: number;\n}',
  },
  {
    name: 'mcp__sample__long_tool',
    description: 'An MCP fixture whose description is deliberately longer than ninety-six characters so summary mode has something real to truncate.',
    args: '{\n  /** The query. */\n  query: string;\n}',
    output: 'string',
  },
  {
    name: 'read_image',
    description: 'Read an image and return it to inspect.',
    args: '{\n  file_path: string;\n}',
    output: 'Image',
  },
  {
    name: 'web_search',
    description: 'Search the web and return ranked sources and snippets.',
    args: '{\n  queries: string[];\n  limit?: number;\n}',
    output: '{\n  results: {\n    title: string;\n    url: string;\n  }[];\n}',
  },
]

const SIMPLE_TOOLS = [
  { name: 'read', description: 'Read a file from disk.', args: '{\n  file_path: string;\n}', output: 'string' },
  { name: 'web_search', description: 'Search the web.', args: '{\n  queries: string[];\n}', output: '{\n  sources: string[];\n}' },
]

test('parseSdk reads real 0.4 per-tool sections and their signatures', () => {
  const parsed = parseSdk(SDK_TEXT)
  assert.ok(parsed)
  assert.equal(parsed.complete, true)
  assert.deepEqual(parsed.issues, [])
  assert.deepEqual(parsed.entries.map(entry => entry.name), ['read', 'web_search'])
  assert.deepEqual(parsed.entries.map(entry => entry.binding), ['tools.read', 'tools.web_search'])
  assert.equal(parsed.entries[0].description, 'Read a file from disk.')
  assert.equal(parsed.entries[0].args, '{\n  file_path: string;\n}')
  assert.equal(parsed.entries[0].output, 'string')
  assert.equal(parsed.entries[1].args, '{\n  queries: string[];\n}')
  assert.equal(parsed.entries[1].output, '{\n  sources: string[];\n}')
  assert.equal(parsed.entries[0].block, parsed.entries[0].section)
  assert.match(parsed.entries[0].block, /^Available `run_code` tool `read`:\n\nRead a file from disk\.\n```ts\ntools\.read: \(args: \{/)
  assert.match(parsed.entries[1].block, /```$/)
})

test('parseSdk accounts for the real 0.4 host fixture and the builder reproduces both fixtures', () => {
  assert.equal(buildSdkText({ tools: SIMPLE_TOOLS }), SDK_TEXT)
  assert.equal(buildSdkText({ tools: HOST_TOOLS, bashExample: true }), HOST_SDK_TEXT)
  const parsed = parseSdk(HOST_SDK_TEXT)
  assert.ok(parsed)
  assert.equal(parsed.complete, true)
  assert.deepEqual(parsed.entries.map(entry => entry.name), ['bash', 'mcp__sample__long_tool', 'read_image', 'web_search'])
  assert.equal(parsed.entries[0].description, 'Run a shell command in the workspace.')
  assert.match(parsed.entries[0].args, /\/\*\* The command to run\. \*\//)
  assert.equal(parsed.entries[2].output, 'Image')
  assert.match(parsed.before, /When no separate `bash` schema is supplied/)
  assert.match(parsed.before, /Inspecting a tool result directly shows/)
})

test('full render is byte-identical when every declared binding is typed', () => {
  assert.equal(renderSdk(parseSdk(SDK_TEXT), [], [], []), SDK_TEXT)
  for (const programFormat of ['repl', 'script', 'scoped-repl']) {
    const text = buildSdkText({ tools: SIMPLE_TOOLS, programFormat })
    assert.match(text, /the program to execute/)
    const parsed = parseSdk(text)
    assert.equal(parsed.complete, true)
    assert.equal(renderSdk(parsed, [], [], []), text)
  }
})

test('renderSdk removes one tool section and keeps the rest', () => {
  const parsed = parseSdk(SDK_TEXT)
  const rendered = renderSdk(parsed, new Set(['web_search']))
  assert.doesNotMatch(rendered, /web_search/)
  assert.doesNotMatch(rendered, /sources: string\[\]/)
  assert.match(rendered, /Available `run_code` tool `read`:/)
  assert.match(rendered, /tools\.read: \(args: \{/)
  const reparsed = parseSdk(rendered)
  assert.equal(reparsed.complete, true)
  assert.deepEqual(reparsed.entries.map(entry => entry.name), ['read'])

  const onlyPreamble = renderSdk(parsed, ['read', 'web_search'])
  assert.doesNotMatch(onlyPreamble, /Available `run_code` tool/)
  assert.doesNotMatch(onlyPreamble, /tools\.read/)
  const empty = parseSdk(onlyPreamble)
  assert.equal(empty.complete, true)
  assert.deepEqual(empty.entries, [])
})

test('renderSdk summarizes a long description without touching the signature JSDoc', () => {
  const parsed = parseSdk(HOST_SDK_TEXT)
  const entry = parsed.entries.find(candidate => candidate.name === 'mcp__sample__long_tool')
  const clipped = entry.description.slice(0, 95) + '…'
  const rendered = renderSdk(parsed, [], new Set(['mcp__sample__long_tool']))
  assert.ok(rendered.includes(clipped))
  assert.equal(rendered.includes(entry.description), false)
  assert.match(rendered, /\/\*\* The query\. \*\//)
  assert.match(rendered, /tools\.mcp__sample__long_tool: \(args: \{/)
  assert.equal(parseSdk(rendered).complete, true)
  assert.equal(summarizeEntry(entry), summarizeBlock(entry.block, entry.description))
  assert.equal(summarizeEntry(entry), entry.block.replace(entry.description, clipped))
})

test('summarizeEntry leaves short descriptions unchanged and clips at 96 characters', () => {
  const short = 'Short description.'
  const exact = 'x'.repeat(96)
  const longer = 'y'.repeat(97)
  const blockFor = description => 'Available `run_code` tool `t`:\n\n' + description + '\n```ts\ntools.t: (args: {}) => Promise<string>\n```'
  assert.equal(summarizeEntry({ block: blockFor(short), description: short }), blockFor(short))
  assert.equal(summarizeEntry({ block: blockFor(exact), description: exact }), blockFor(exact))
  const clipped = summarizeEntry({ block: blockFor(longer), description: longer })
  assert.ok(clipped.includes('y'.repeat(95) + '…'))
  assert.equal(clipped.includes(longer), false)
  assert.equal(summarizeEntry({ block: 'no description here', description: '' }), 'no description here')
})

test('renderSdk name-only removes sections, lists names after the SDK, and trims examples', () => {
  const parsed = parseSdk(HOST_SDK_TEXT)
  const rendered = renderSdk(parsed, [], [], ['bash'])
  assert.doesNotMatch(rendered, /When no separate `bash` schema is supplied/)
  assert.doesNotMatch(rendered, /tools\.bash/)
  assert.doesNotMatch(rendered, /Available `run_code` tool `bash`:/)
  assert.match(rendered, /^- bash$/m)
  assert.match(rendered, /Available `run_code` tool `web_search`:/)
  assert.match(rendered, /Available `run_code` tool `read_image`:/)
  assert.ok(rendered.endsWith(NAME_ONLY_HEADER + '\n- bash\n'))
  assert.equal(rendered.includes('bash: (args:'), false)

  const withRead = HOST_SDK_TEXT.replaceAll('read_image', 'read')
  const parsedRead = parseSdk(withRead)
  assert.ok(parsedRead.entries.some(entry => entry.name === 'read'))
  assert.match(HOST_SDK_TEXT, /tools\.read/)
  const readNameOnly = renderSdk(parsedRead, [], [], ['read'])
  assert.doesNotMatch(readNameOnly, /tools\.read/)
  assert.doesNotMatch(readNameOnly, /Available `run_code` tool `read`:/)
  assert.match(readNameOnly, /^- read$/m)
  assert.match(readNameOnly, /Inspecting a tool result directly shows the text that tool call returns\./)
  assert.match(readNameOnly, /Available `run_code` tool `bash`:/)
})

test('name-only wins over summary and hidden wins over name-only', () => {
  const parsed = parseSdk(SDK_TEXT)
  const nameOnly = renderSdk(parsed, [], ['web_search'], ['web_search'])
  assert.equal(nameOnly, renderSdk(parsed, [], undefined, ['web_search']))
  assert.doesNotMatch(nameOnly, /Search the web\./)
  assert.match(nameOnly, /^- web_search$/m)
  assert.match(nameOnly, /Available `run_code` tool `read`:/)

  const hiddenWins = renderSdk(parsed, ['web_search'], ['web_search'], ['web_search'])
  assert.equal(hiddenWins, renderSdk(parsed, ['web_search']))
  assert.doesNotMatch(hiddenWins, /web_search/)
  assert.equal(hiddenWins.includes(NAME_ONLY_HEADER), false)
})

test('a name-only appendix is not mistaken for a complete declaration set', () => {
  const rendered = renderSdk(parseSdk(SDK_TEXT), [], [], ['web_search'])
  const reparsed = parseSdk(rendered)
  assert.ok(reparsed)
  assert.equal(reparsed.complete, false)
  assert.ok(reparsed.issues.some(issue => issue.includes('Name-only bindings')))
})

test('parseSdk handles exotic tool names, quoted bindings, and empty descriptions', () => {
  const exoticName = 'a"b`c'
  const slashTick = 'a\\`b'
  const newlineName = 'line\nbreak'
  const tools = [
    { name: 'cua', description: 'Computer use.', args: '{\n  action: string;\n}', output: 'Image | {\n  ok?: boolean;\n}' },
    { name: 'my-tool', description: '', args: '{\n  "x-y"?: string;\n}', output: 'null' },
    { name: exoticName, description: 'Quoted `tool`.', args: '{}', output: 'string' },
    { name: slashTick, description: 'Backslash and tick.', args: '{}', output: 'string' },
    { name: newlineName, description: 'Collapsed name.', args: '{}', output: 'string' },
  ]
  const text = buildSdkText({ tools })
  const parsed = parseSdk(text)
  assert.ok(parsed)
  assert.equal(parsed.complete, true)
  assert.deepEqual(parsed.entries.map(entry => entry.name).sort(), [exoticName, slashTick, 'cua', 'line\nbreak', 'my-tool'].sort())
  const myTool = parsed.entries.find(entry => entry.name === 'my-tool')
  assert.equal(myTool.binding, 'tools["my-tool"]')
  assert.equal(myTool.description, '')
  assert.equal(myTool.args, '{\n  "x-y"?: string;\n}')
  assert.equal(myTool.output, 'null')
  const quoted = parsed.entries.find(entry => entry.name === exoticName)
  assert.equal(quoted.binding, bindingFor(exoticName))
  assert.equal(quoted.binding, 'tools["a\\"b`c"]')
  assert.equal(quoted.description, 'Quoted `tool`.')
  const backslash = parsed.entries.find(entry => entry.name === slashTick)
  assert.equal(backslash.binding, bindingFor(slashTick))
  assert.equal(backslash.binding, 'tools["a\\\\`b"]')
  assert.equal(backslash.description, 'Backslash and tick.')
  const cua = parsed.entries.find(entry => entry.name === 'cua')
  assert.equal(cua.output, 'Image | {\n  ok?: boolean;\n}')
  const collapsed = parsed.entries.find(entry => entry.name === newlineName)
  assert.equal(collapsed.binding, bindingFor(newlineName))
  assert.equal(collapsed.description, 'Collapsed name.')
})


test('parseSdk handles nested types, comments, and separators inside strings', () => {
  const args = '{\n  /** Choose ) => Promise<{ x: number }> and *\\/ not close */\n  mode: "fast ) => Promise<" | "slow";\n  nested: {\n    items: (string | { deep: { value: number } })[];\n    extra: Record<string, JsonValue>;\n  };\n}'
  const output = '{\n  ok: boolean;\n  note: "a > b";\n  data: Record<string, JsonValue>;\n}'
  const text = buildSdkText({ tools: [
    { name: 'read', description: 'Read a file from disk.', args: '{\n  file_path: string;\n}', output: 'string' },
    { name: 'nested', description: 'Nested { braces } in prose.', args, output },
  ] })
  const parsed = parseSdk(text)
  assert.ok(parsed)
  assert.equal(parsed.complete, true)
  const entry = parsed.entries.find(candidate => candidate.name === 'nested')
  assert.equal(entry.args, args)
  assert.equal(entry.output, output)
  assert.equal(entry.description, 'Nested { braces } in prose.')
  assert.equal(renderSdk(parsed, [], [], []), text)
})

test('parseSdk sees descriptions collapsed to one line and rejects un-collapsed prose', () => {
  const text = buildSdkText({ tools: [{ name: 'read', description: 'Line one\nline two\twith   spaces', args: '{}', output: 'string' }] })
  const parsed = parseSdk(text)
  assert.equal(parsed.complete, true)
  assert.equal(parsed.entries[0].description, 'Line one line two with spaces')
  assert.ok(text.includes('\n\nLine one line two with spaces\n```ts\n'))
  const broken = text.replace('Line one line two with spaces', 'Line one\nline two')
  const brokenParsed = parseSdk(broken)
  assert.ok(brokenParsed)
  assert.equal(brokenParsed.complete, false)
  assert.ok(brokenParsed.issues.some(issue => issue.includes('signature fence')))
})

test('parseSdk round-trips escaped leading # and triple-backtick descriptions', () => {
  const longHash = '# ' + 'h'.repeat(120)
  const tick = '```js code ' + 't'.repeat(110)
  const text = buildSdkText({ tools: [
    { name: 'hash', description: longHash, args: '{}', output: 'string' },
    { name: 'tick', description: tick, args: '{}', output: 'string' },
  ] })
  assert.ok(text.includes('\n\n\\' + longHash + '\n'))
  assert.ok(text.includes('\n\n\\' + tick + '\n'))
  const parsed = parseSdk(text)
  assert.equal(parsed.complete, true)
  assert.equal(parsed.entries.find(entry => entry.name === 'hash').description, longHash)
  assert.equal(parsed.entries.find(entry => entry.name === 'tick').description, tick)
  const hashClip = longHash.slice(0, 95) + '…'
  const tickClip = tick.slice(0, 95) + '…'
  const summarized = renderSdk(parsed, [], ['hash', 'tick'])
  assert.ok(summarized.includes('\n\n\\' + hashClip + '\n'))
  assert.ok(summarized.includes('\n\n\\' + tickClip + '\n'))
  const reparsed = parseSdk(summarized)
  assert.equal(reparsed.complete, true)
  assert.equal(reparsed.entries.find(entry => entry.name === 'hash').description, hashClip)
  assert.equal(reparsed.entries.find(entry => entry.name === 'tick').description, tickClip)
})

test('parseSdk returns undefined for unknown and legacy 0.3 shapes', () => {
  assert.equal(parseSdk('no sdk here'), undefined)
  assert.equal(parseSdk(''), undefined)
  assert.equal(parseSdk(null), undefined)
  assert.equal(parseSdk(42), undefined)
  const legacy = [
    '## Writing code for run_code',
    '',
    'Program-only SDK bindings:',
    '',
    '```ts',
    'type JsonValue = null | boolean | number | string',
    'interface ToolArgsMap {',
    '  read: { file_path: string; };',
    '}',
    'interface ToolOutputMap {',
    '  read: string;',
    '}',
    'type ToolName = keyof ToolOutputMap',
    'declare const tools: {',
    '  [K in ToolName]: (args: ToolArgsMap[K]) => Promise<ToolOutputMap[K]>;',
    '}',
    '```',
  ].join('\n')
  assert.equal(parseSdk(legacy), undefined)
})

test('parseSdk reports incomplete shapes and renderSdk refuses to rewrite them', () => {
  const cases = [
    {
      label: 'missing closing preamble fence',
      text: '## Writing code for run_code\n\nProgram-only SDK bindings:\n\n```ts\ntype JsonValue = 1',
      issue: 'unterminated SDK preamble fence',
    },
    {
      label: 'missing preamble marker',
      text: SDK_TEXT.replace('declare function inspect(...values: unknown[]): void;\n\n', ''),
      issue: 'missing SDK preamble marker: declare function inspect',
    },
    {
      label: 'missing signature separator',
      text: SDK_TEXT.replace('}) => Promise<string>', '}) => string'),
      issue: 'cannot split arguments and return type for read',
    },
    {
      label: 'binding does not match heading',
      text: SDK_TEXT.replace('tools.read: (args:', 'tools.other: (args:'),
      issue: 'SDK tool heading does not match its binding',
    },
    {
      label: 'unterminated signature fence',
      text: SDK_TEXT.slice(0, SDK_TEXT.lastIndexOf('\n```')),
      issue: 'unterminated SDK signature fence: web_search',
    },
    {
      label: 'unrecognized trailing text',
      text: SDK_TEXT + '\n\nExtra trailing text',
      issue: 'unrecognized text after the SDK preamble',
    },
    {
      label: 'stray text between preamble and first section',
      text: SDK_TEXT.replace('\n\nAvailable `run_code` tool `read`:', '\n\nStray\n\nAvailable `run_code` tool `read`:'),
      issue: 'unrecognized text after the SDK preamble: Stray',
    },
    {
      label: 'missing blank line between sections',
      text: SDK_TEXT.replace('```\n\nAvailable `run_code` tool `web_search`:', '```\nAvailable `run_code` tool `web_search`:'),
      issue: 'missing blank line between SDK tool sections',
    },
    {
      label: 'extra blank line between sections',
      text: SDK_TEXT.replace('```\n\nAvailable `run_code` tool `web_search`:', '```\n\n\nAvailable `run_code` tool `web_search`:'),
      issue: 'unexpected blank lines between SDK tool sections',
    },
  ]
  for (const { label, text, issue } of cases) {
    const parsed = parseSdk(text)
    assert.ok(parsed, label + ' should still return a parse result')
    assert.equal(parsed.complete, false, label)
    assert.ok(parsed.issues.some(message => message.includes(issue)), label + ': ' + parsed.issues.join('; '))
    assert.throws(() => renderSdk(parsed, []), /SDK section/, label)
  }
})

test('a malformed preamble opening fence is not mistaken for the first tool signature fence', () => {
  const cases = [
    SDK_TEXT.replace('Program-only SDK bindings:\n\n```ts', 'Program-only SDK bindings:\n\na``ts'),
    SDK_TEXT.replace('Program-only SDK bindings:\n\n```ts\n', 'Program-only SDK bindings:\n\n```ts \n'),
    SDK_TEXT.replace('Program-only SDK bindings:\n\n```ts\n', 'Program-only SDK bindings:\r\n\r\n```ts\r\n'),
    SDK_TEXT.replaceAll('\n', '\r\n'),
  ]
  for (const text of cases) assert.equal(parseSdk(text), undefined)
})

test('a preamble fence that would swallow a tool section is rejected as unknown format', () => {
  const swallowed = SDK_TEXT.replace('\n```\n\nAvailable `run_code` tool `read`:', '\n\nAvailable `run_code` tool `read`:')
  assert.equal(parseSdk(swallowed), undefined)
})

test('parseSdk tolerates trailing whitespace after the last section and preserves it on render', () => {
  for (const suffix of ['\n', '\n\n']) {
    const text = SDK_TEXT + suffix
    const parsed = parseSdk(text)
    assert.ok(parsed)
    assert.equal(parsed.complete, true)
    assert.equal(parsed.after, suffix)
    assert.equal(renderSdk(parsed, [], [], []), text)
  }
})

test('parseSdk accepts an empty tool list and REPL/script preambles', () => {
  for (const programFormat of ['function-body', 'repl', 'script']) {
    const text = buildSdkText({ tools: [], programFormat })
    const parsed = parseSdk(text)
    assert.ok(parsed)
    assert.equal(parsed.complete, true)
    assert.deepEqual(parsed.entries, [])
    assert.equal(parsed.before, text)
    assert.equal(parsed.after, '')
    const rendered = renderSdk(parsed, [], [], [])
    assert.doesNotMatch(rendered, /tools\.read/)
    assert.doesNotMatch(rendered, /Available `run_code` tool/)
    assert.equal(parseSdk(rendered).complete, true)
  }
  assert.match(buildSdkText({ tools: [], programFormat: 'repl' }), /the program to execute/)
  assert.match(buildSdkText({ tools: [], programFormat: 'script' }), /the program to execute/)
})

test('bridge names are ordinary sections when the policy keeps them typed', () => {
  const bridgeNames = ['curate_search', 'curate_describe', 'curate_prompt', 'curate_snapshot']
  const tools = [
    { name: 'read', description: 'Read a file from disk.', args: '{}', output: 'string' },
    ...bridgeNames.map(name => ({ name, description: name + ' declaration.', args: '{ value: string; }', output: 'string' })),
  ]
  const text = buildSdkText({ tools })
  const parsed = parseSdk(text)
  assert.equal(parsed.complete, true)
  const rendered = renderSdk(parsed, ['read'], [], [])
  assert.doesNotMatch(rendered, /Available `run_code` tool `read`:/)
  for (const name of bridgeNames) assert.ok(rendered.includes('Available `run_code` tool `' + name + '`:'))
})

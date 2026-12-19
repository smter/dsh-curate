import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSdk, renderSdk } from '../lib/sdk.js'
import { SDK_TEXT } from './fixture-sdk.js'
import { HOST_SDK_TEXT } from './fixture-host-sdk.js'

test('parseSdk extracts declarations and descriptions', () => {
  const parsed = parseSdk(SDK_TEXT)
  assert.ok(parsed)
  assert.deepEqual(parsed.entries.map(entry => entry.name), ['read', 'web_search'])
  assert.equal(parsed.entries[0].description, 'Read a file from disk.')
  assert.match(parsed.entries[0].args, /file_path: string;/)
  assert.equal(parsed.entries[1].output, '{\n    sources: string[];\n  }')
})

test('renderSdk removes one declaration from both maps and keeps the rest', () => {
  const parsed = parseSdk(SDK_TEXT)
  const rendered = renderSdk(parsed, new Set(['web_search']))
  assert.match(rendered, /read: \{/)
  assert.doesNotMatch(rendered, /web_search/)
  assert.doesNotMatch(rendered, /sources: string\[\]/)
  assert.match(rendered, /type ToolName = keyof ToolOutputMap/)
  assert.match(rendered, /```/)
})

test('parseSdk returns undefined for text without the maps', () => {
  assert.equal(parseSdk('no sdk here'), undefined)
})

test('renderSdk collapses a summarized description to one line', () => {
  const parsed = parseSdk(SDK_TEXT)
  const rendered = renderSdk(parsed, new Set(), new Set(['web_search']))
  assert.match(rendered, /\/\*\* Search the web\. \*\//)
  assert.doesNotMatch(rendered, /\*\n\s*\* Search the web/)
})

test('renderSdk truncates a long one-line description that the real renderer emits', () => {
  const long = 'Read a file from disk and return its complete contents with metadata and diagnostics for the caller.'
  const text = [
    '## Writing code for run_code',
    '',
    'Program-only SDK bindings:',
    '',
    '```ts',
    'interface ToolArgsMap {',
    `  /** ${long} */`,
    '  read: {',
    '    file_path: string;',
    '  };',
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
  const parsed = parseSdk(text)
  const rendered = renderSdk(parsed, new Set(), new Set(['read']))
  assert.ok(rendered.length < text.length)
  assert.match(rendered, /… \*\//)
})
test('parses the real rc.4 renderer output without losing entries', () => {
  const parsed = parseSdk(HOST_SDK_TEXT)
  assert.ok(parsed)
  assert.equal(parsed.complete, true)
  assert.deepEqual(parsed.entries.map(entry => entry.name), ['bash', 'mcp__sample__long_tool', 'read_image', 'web_search'])
  assert.match(parsed.entries[0].description, /shell command/)
})

test('hiding bash also removes the dynamic bash example from the SDK preamble', () => {
  assert.match(HOST_SDK_TEXT, /tools\.bash/)
  const parsed = parseSdk(HOST_SDK_TEXT)
  const rendered = renderSdk(parsed, new Set(['bash']))
  assert.doesNotMatch(rendered, /tools\.bash/)
  assert.doesNotMatch(rendered, /bash schema is supplied/)
  assert.doesNotMatch(rendered, /^  bash:/m)
  assert.match(rendered, /^  web_search:/m)
  assert.doesNotMatch(rendered, /tools\.read/)
  assert.match(rendered, /Inspecting a tool result directly shows the text that tool call returns\./)
})

test('rejects a section whose interface contains lines the parser does not understand', () => {
  const broken = HOST_SDK_TEXT.replace('interface ToolArgsMap {\n', 'interface ToolArgsMap {\n  [computed]: string;\n')
  const parsed = parseSdk(broken)
  assert.ok(parsed)
  assert.equal(parsed.complete, false)
  assert.ok(parsed.issues.length > 0)
  assert.throws(() => renderSdk(parsed, new Set()), /SDK section/)
})

test('braces inside a nested property description do not corrupt entry boundaries', () => {
  const text = [
    '## Writing code for run_code',
    '',
    'Program-only SDK bindings:',
    '',
    '```ts',
    'interface ToolArgsMap {',
    '  first: {',
    '    /** Open { placeholder */',
    '    value: string;',
    '  };',
    '  second: string;',
    '}',
    'interface ToolOutputMap {',
    '  first: string;',
    '  second: string;',
    '}',
    'type ToolName = keyof ToolOutputMap',
    'declare const tools: {',
    '  [K in ToolName]: (args: ToolArgsMap[K]) => Promise<ToolOutputMap[K]>;',
    '}',
    '```',
  ].join('\n')
  const parsed = parseSdk(text)
  assert.ok(parsed)
  assert.equal(parsed.complete, true)
  assert.deepEqual(parsed.entries.map(entry => entry.name), ['first', 'second'])
})
test('a truncated SDK tail is incomplete and is never rendered over the official text', () => {
  const marker = 'type ToolName = keyof ToolOutputMap'
  const truncated = HOST_SDK_TEXT.slice(0, HOST_SDK_TEXT.indexOf(marker) + marker.length)
  const parsed = parseSdk(truncated)
  assert.ok(parsed)
  assert.equal(parsed.complete, false)
  assert.ok(parsed.issues.some(issue => issue.includes('SDK tail')))
  assert.throws(() => renderSdk(parsed, new Set()), /SDK section/)
})

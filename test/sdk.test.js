import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSdk, renderSdk } from '../lib/sdk.js'
import { SDK_TEXT } from './fixture-sdk.js'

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

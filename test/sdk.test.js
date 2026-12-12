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

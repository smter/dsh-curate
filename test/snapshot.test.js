import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSnapshot, classifyToolGroup, describeSnapshot, hashConfig, isStaleSave } from '../lib/snapshot.js'
import { normalizePolicy } from '../lib/policy.js'
import { normalizePromptPolicy } from '../lib/prompt.js'
import { parseSdk, renderSdk } from '../lib/sdk.js'
import { SDK_TEXT } from './fixture-sdk.js'

function lastAssembly() {
  const parsed = parseSdk(SDK_TEXT)
  const sections = [
    { name: 'harness:identity', order: -1000, text: 'identity' },
    { name: 'tool:web_search', order: 2000, text: 'search' },
    { name: 'tools:sdk', order: 5000, text: SDK_TEXT },
  ]
  return {
    at: 1700000000000,
    sections,
    entries: parsed.entries,
    sdkText: SDK_TEXT,
    sdkBytes: Buffer.byteLength(SDK_TEXT, 'utf8'),
    visibleSdkBytes: Buffer.byteLength(renderSdk(parsed, new Set(['web_search'])), 'utf8'),
  }
}

test('buildSnapshot projects policy, sizes, and appended sections', () => {
  const snapshot = buildSnapshot({
    config: {
      prompt: normalizePromptPolicy({ hidden: ['tool:web_search'], append: [{ name: 'curate:rules', text: 'terse', order: 9900 }] }),
      capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }),
    },
    last: lastAssembly(),
  })
  assert.equal(snapshot.observedAt, 1700000000000)
  assert.equal(typeof snapshot.configHash, 'string')
  assert.equal(snapshot.configHash, buildSnapshot({ config: snapshot.config, last: lastAssembly() }).configHash)
  assert.equal(snapshot.sections.find(section => section.name === 'curate:rules').appended, true)
  assert.equal(snapshot.sections.find(section => section.name === 'tools:sdk').locked, true)
  assert.equal(snapshot.sections.find(section => section.name === 'tool:web_search').hidden, true)
  assert.equal(snapshot.tools.find(tool => tool.name === 'web_search').availability, 'on-demand')
  assert.equal(snapshot.stats.toolCount, 2)
  assert.equal(snapshot.stats.hiddenToolCount, 1)
  assert.ok(snapshot.stats.savedBytes > 0)
  assert.ok(snapshot.stats.promptVisibleBytes < snapshot.stats.promptBytes)
})

test('buildSnapshot survives an empty observation', () => {
  const snapshot = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() },
    last: { at: null, sections: [], entries: [], sdkBytes: 0, visibleSdkBytes: 0 },
  })
  assert.equal(snapshot.observedAt, null)
  assert.deepEqual(snapshot.tools, [])
  assert.equal(snapshot.stats.savedBytes, 0)
})

test('buildSnapshot predicts bytes from the policy it is given, not the last render', () => {
  const base = {
    prompt: normalizePromptPolicy(),
    capabilities: normalizePolicy(),
  }
  const eager = buildSnapshot({ config: base, last: lastAssembly() })
  const hidden = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }) },
    last: lastAssembly(),
  })
  assert.ok(hidden.stats.visibleSdkBytes < eager.stats.visibleSdkBytes)
  assert.ok(hidden.stats.savedBytes > eager.stats.savedBytes)
})

test('describeSnapshot names the observation and the savings', () => {
  const snapshot = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() },
    last: lastAssembly(),
  })
  const text = describeSnapshot(snapshot)
  assert.match(text, /Observed: 2023-11-14T22:13:20\.000Z/)
  assert.match(text, /web_search  eager/)
  assert.match(text, /SDK \d+ B -> \d+ B/)
  assert.match(text, /hidden bindings remain callable/i)
})

test('a save is stale only when it carries an old hash', () => {
  const current = hashConfig({ prompt: {}, capabilities: {} })
  assert.equal(isStaleSave(undefined, current), false)
  assert.equal(isStaleSave(current, current), false)
  assert.equal(isStaleSave('00000000', current), true)
})

test('buildSnapshot keeps locked bridge tools eager and excludes them from hidden counts', () => {
  const base = lastAssembly()
  const withBridge = {
    ...base,
    entries: [
      ...base.entries,
      { name: 'curate_search', description: 'Search curated tools', block: '  curate_search: {};' },
    ],
  }
  const snapshot = buildSnapshot({
    config: {
      prompt: normalizePromptPolicy(),
      capabilities: normalizePolicy({ defaultAvailability: 'on-demand', defaultDisclosure: 'summary' }),
    },
    last: withBridge,
  })
  const bridge = snapshot.tools.find(tool => tool.name === 'curate_search')
  assert.equal(bridge.locked, true)
  assert.equal(bridge.availability, 'eager')
  assert.equal(bridge.disclosure, 'full')
  assert.equal(snapshot.stats.hiddenToolCount, 2)
  assert.equal(snapshot.stats.summarizedToolCount, 0)
})

test('promptVisibleBytes reflects curated visibleSdkBytes and hidden tools:sdk accurately', () => {
  const base = lastAssembly()
  const eager = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() },
    last: base,
  })
  const curated = buildSnapshot({
    config: {
      prompt: normalizePromptPolicy(),
      capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }),
    },
    last: base,
  })
  assert.equal(curated.stats.promptVisibleBytes, curated.stats.nonSdkPromptVisibleBytes + curated.stats.visibleSdkBytes)
  assert.ok(curated.stats.promptVisibleBytes < eager.stats.promptVisibleBytes)
  assert.equal(curated.stats.totalSavedBytes, curated.stats.promptBytes - curated.stats.promptVisibleBytes)
  assert.equal(curated.stats.totalSavedBytes, curated.stats.savedBytes)
  assert.ok(curated.stats.sdkOverheadBytes > 0)

  const sdkHidden = buildSnapshot({
    config: { prompt: normalizePromptPolicy({ hidden: ['tools:sdk'] }), capabilities: normalizePolicy() },
    last: base,
  })
  assert.equal(sdkHidden.stats.promptVisibleBytes, sdkHidden.stats.nonSdkPromptVisibleBytes)
  assert.ok(sdkHidden.stats.totalSavedBytes >= base.sdkBytes)
})

test('classifyToolGroup and snapshot tool byte metrics classify builtin, MCP, and bridge tools', () => {
  assert.deepEqual(classifyToolGroup('read', false), { id: 'builtin', kind: 'builtin', server: null, shortName: 'read' })
  assert.deepEqual(classifyToolGroup('curate_search', true), { id: 'curate', kind: 'curate', server: null, shortName: 'curate_search' })
  assert.deepEqual(classifyToolGroup('mcp__rea__open_binary', false), { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'open_binary' })
  assert.deepEqual(
    classifyToolGroup('mcp__codebase-memory-mcp__search_code', false),
    { id: 'mcp:codebase-memory-mcp', kind: 'mcp', server: 'codebase-memory-mcp', shortName: 'search_code' },
  )

  const base = lastAssembly()
  const longDescEntry = {
    name: 'mcp__rea__analyze_function',
    description: 'Line one of a very long description that keeps going past ninety-six characters to force truncation in summary mode.\nSecond line.',
    block: '  /**\n   * Line one of a very long description that keeps going past ninety-six characters to force truncation in summary mode.\n   * Second line.\n   */\n  mcp__rea__analyze_function: { addr: string };',
    outputLine: '  mcp__rea__analyze_function: string;',
  }
  const snap = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() },
    last: { ...base, entries: [...base.entries, longDescEntry] },
  })
  const mcpTool = snap.tools.find(tool => tool.name === 'mcp__rea__analyze_function')
  assert.equal(mcpTool.group.id, 'mcp:rea')
  assert.equal(mcpTool.group.shortName, 'analyze_function')
  assert.ok(mcpTool.fullBytes > mcpTool.bytes)
  assert.ok(mcpTool.summaryBytes < mcpTool.fullBytes)
})

test('describeSnapshot omits /summary for non-eager tools', () => {
  const snap = buildSnapshot({
    config: {
      prompt: normalizePromptPolicy(),
      capabilities: normalizePolicy({ defaultAvailability: 'on-demand', defaultDisclosure: 'summary' }),
    },
    last: lastAssembly(),
  })
  const text = describeSnapshot(snap)
  assert.equal(text.includes('on-demand/summary'), false)
  assert.match(text, /web_search  on-demand/)
  assert.match(text, /\(\d+ B saved\)/)
})

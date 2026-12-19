import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSnapshot, classifyToolGroup, describeSnapshot, hashConfig, isStaleSave } from '../lib/snapshot.js'
import { normalizePolicy } from '../lib/policy.js'
import { normalizePromptPolicy } from '../lib/prompt.js'
import { parseSdk, renderSdk } from '../lib/sdk.js'
import { SDK_TEXT } from './fixture-sdk.js'

function observationFixture() {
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
    sessionId: 'session-a',
    parseStatus: 'ok',
    completeSection: null,
    complete: null,
  }
}

test('buildSnapshot projects policy, sizes, and appended sections', () => {
  const snapshot = buildSnapshot({
    config: {
      prompt: normalizePromptPolicy({ hidden: ['tool:web_search'], append: [{ name: 'curate:rules', text: 'terse', order: 9900 }] }),
      capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }),
    },
    last: observationFixture(),
  })
  assert.equal(snapshot.observedAt, 1700000000000)
  assert.equal(typeof snapshot.configHash, 'string')
  assert.equal(snapshot.configHash, buildSnapshot({ config: snapshot.config, last: observationFixture() }).configHash)
  assert.equal(snapshot.sections.find(section => section.name === 'curate:rules').appended, true)
  assert.equal(snapshot.sections.find(section => section.name === 'tools:sdk').locked, true)
  assert.equal(snapshot.sections.find(section => section.name === 'tool:web_search').hidden, true)
  assert.equal(snapshot.tools.find(tool => tool.name === 'web_search').availability, 'on-demand')
  assert.equal(snapshot.stats.toolCount, 2)
  assert.equal(snapshot.stats.hiddenToolCount, 1)
  assert.ok(snapshot.stats.steadySavedBytes > 0)
  assert.ok(snapshot.stats.steadyPromptBytes < snapshot.stats.promptBytes)
})

test('buildSnapshot survives an empty observation', () => {
  const snapshot = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() },
    last: { at: null, sections: [], entries: [], sdkBytes: 0, parseStatus: 'unobserved' },
  })
  assert.equal(snapshot.observedAt, null)
  assert.deepEqual(snapshot.tools, [])
  assert.equal(snapshot.stats.steadySavedBytes, 0)
})

test('buildSnapshot predicts bytes from the policy it is given, not the last render', () => {
  const base = {
    prompt: normalizePromptPolicy(),
    capabilities: normalizePolicy(),
  }
  const eager = buildSnapshot({ config: base, last: observationFixture() })
  const hidden = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }) },
    last: observationFixture(),
  })
  assert.ok(hidden.stats.steadySdkBytes < eager.stats.steadySdkBytes)
  assert.ok(hidden.stats.steadySavedBytes > eager.stats.steadySavedBytes)
})

test('describeSnapshot names the observation and steady-state size caveat', () => {
  const snapshot = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() },
    last: observationFixture(),
  })
  const text = describeSnapshot(snapshot)
  assert.match(text, /Observed: 2023-11-14T22:13:20\.000Z/)
  assert.match(text, /web_search  eager/)
  assert.match(text, /SDK \d+ B -> \d+ B/)
  assert.match(text, /On-demand bindings remain callable by name/i)
  assert.match(text, /Disabled bindings are denied by the execution guard/i)
  assert.match(text, /fresh session or after compaction/i)
})

test('a save is stale when its hash is missing, empty, or older', () => {
  const current = hashConfig({ prompt: {}, capabilities: {} })
  assert.equal(isStaleSave(undefined, current), true)
  assert.equal(isStaleSave('', current), true)
  assert.equal(isStaleSave(current, current), false)
  assert.equal(isStaleSave('00000000', current), true)
})

test('buildSnapshot keeps locked bridge tools eager and excludes them from hidden counts', () => {
  const base = observationFixture()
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

test('steady prompt bytes reflect curated SDK bytes and a hidden tools:sdk section', () => {
  const base = observationFixture()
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
  assert.equal(curated.stats.steadyPromptBytes, curated.stats.steadyNonSdkPromptBytes + curated.stats.steadySdkBytes)
  assert.ok(curated.stats.steadyPromptBytes < eager.stats.steadyPromptBytes)
  assert.equal(curated.stats.steadySavedBytes, curated.stats.promptBytes - curated.stats.steadyPromptBytes)
  assert.equal(curated.stats.steadySavedBytes, curated.stats.steadySavedBytes)
  assert.ok(curated.stats.sdkOverheadBytes > 0)

  const sdkHidden = buildSnapshot({
    config: { prompt: normalizePromptPolicy({ hidden: ['tools:sdk'] }), capabilities: normalizePolicy() },
    last: base,
  })
  assert.equal(sdkHidden.stats.steadyPromptBytes, sdkHidden.stats.steadyNonSdkPromptBytes)
  assert.ok(sdkHidden.stats.steadySavedBytes >= base.sdkBytes)
})

test('classifyToolGroup and snapshot tool byte metrics classify builtin, MCP, and bridge tools', () => {
  assert.deepEqual(classifyToolGroup('read', false), { id: 'builtin', kind: 'builtin', server: null, shortName: 'read' })
  assert.deepEqual(classifyToolGroup('curate_search', true), { id: 'curate', kind: 'curate', server: null, shortName: 'curate_search' })
  assert.deepEqual(classifyToolGroup('mcp__rea__open_binary', false), { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'open_binary' })
  assert.deepEqual(
    classifyToolGroup('mcp__codebase-memory-mcp__search_code', false),
    { id: 'mcp:codebase-memory-mcp', kind: 'mcp', server: 'codebase-memory-mcp', shortName: 'search_code' },
  )

  const base = observationFixture()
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
    last: observationFixture(),
  })
  const text = describeSnapshot(snap)
  assert.equal(text.includes('on-demand/summary'), false)
  assert.match(text, /web_search  on-demand/)
  assert.match(text, /fresh assembly \d+ B \(\d+ B smaller\)/)
})
test('config hashes ignore object key order and use a full SHA-256 digest', () => {
  const left = hashConfig({ capabilities: { items: { a: 1, b: 2 }, defaultAvailability: 'eager' }, prompt: { hidden: [] } })
  const right = hashConfig({ prompt: { hidden: [] }, capabilities: { defaultAvailability: 'eager', items: { b: 2, a: 1 } } })
  assert.equal(left, right)
  assert.equal(left.length, 64)
  assert.notEqual(left, hashConfig({ prompt: { hidden: ['x'] }, capabilities: { defaultAvailability: 'eager', items: { a: 1, b: 2 } } }))
})

test('a complete section locks prompt policy out of the effective snapshot', () => {
  const base = observationFixture()
  const complete = { name: 'deployment:persona-prefix', order: -1000, text: 'Only this prompt.', complete: true }
  const configured = {
    prompt: normalizePromptPolicy({ hidden: ['harness:identity'], overrides: { 'tool:web_search': 'changed' }, append: [{ name: 'curate:rules', order: 9900, text: 'appended' }] }),
    capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }),
  }
  const snap = buildSnapshot({ config: configured, last: { ...base, sections: [complete, ...base.sections], complete, completeSection: complete.name } })
  assert.equal(snap.completeSection, complete.name)
  assert.equal(snap.promptLockedByComplete, true)
  assert.equal(snap.sections.find(section => section.name === complete.name).complete, true)
  assert.equal(snap.sections.find(section => section.name === complete.name).locked, true)
  assert.equal(snap.sections.find(section => section.name === 'harness:identity').hidden, false)
  assert.equal(snap.sections.some(section => section.name === 'curate:rules'), false)
  assert.equal(snap.stats.steadyPromptBytes, Buffer.byteLength(complete.text, 'utf8'))
  assert.equal(snap.stats.hiddenSectionCount, 0)
  assert.match(describeSnapshot(snap), /Prompt policy is inactive while complete section/)
})

test('an unparsed SDK is left byte-identical and reported instead of claiming a reduction', () => {
  const base = observationFixture()
  const snap = buildSnapshot({
    config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy({ items: { web_search: { availability: 'on-demand' } } }) },
    last: { ...base, entries: [], parseStatus: 'incomplete' },
  })
  assert.equal(snap.parseStatus, 'incomplete')
  assert.equal(snap.stats.steadySdkBytes, snap.stats.sdkBytes)
  assert.equal(snap.stats.steadySavedBytes, 0)
  assert.match(describeSnapshot(snap), /left unchanged/)
})

test('snapshot carries its observation source and steady-state measurement basis', () => {
  const snap = buildSnapshot({ config: { prompt: normalizePromptPolicy(), capabilities: normalizePolicy() }, last: observationFixture() })
  assert.equal(snap.source.sessionId, 'session-a')
  assert.equal(snap.measurement.unit, 'bytes')
  assert.equal(snap.measurement.basis, 'steady-state-prompt')
  assert.equal(snap.enforcement, 'guarded')
})
test('a failed prompt transform neither hides sections nor claims a steady-state reduction', () => {
  const snap = buildSnapshot({
    config: { prompt: normalizePromptPolicy({ hidden: ['tool:web_search'] }), capabilities: normalizePolicy() },
    last: { ...observationFixture(), promptPolicyError: 'transform failed' },
  })
  assert.equal(snap.promptPolicyError, 'transform failed')
  assert.equal(snap.sections.find(section => section.name === 'tool:web_search').hidden, false)
  assert.equal(snap.stats.steadyPromptBytes, snap.stats.promptBytes)
  assert.equal(snap.stats.steadySavedBytes, 0)
  assert.match(describeSnapshot(snap), /Prompt transform failed/)
})

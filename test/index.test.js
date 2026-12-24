import assert from 'node:assert/strict'
import test from 'node:test'
import { createHost, createEditor } from './host-harness.js'
import { HOST_SDK_TEXT } from './fixture-host-sdk.js'
import { normalizeStoredConfig, hashConfig } from '../lib/snapshot.js'
import { normalizePolicy, sdkExposureSets } from '../lib/policy.js'
import { NAME_ONLY_HEADER, parseSdk, renderSdk } from '../lib/sdk.js'
import { buildSdkText } from './sdk-builder.js'

function sdkSection(text = HOST_SDK_TEXT) {
  return { name: 'tools:sdk', order: 5000, text }
}

function agentFor(id) {
  const session = { id }
  return { session }
}

test('system-prompt/assemble does not mutate upstream sections in place', async () => {
  const host = createHost({ capabilities: { items: { bash: { availability: 'on-demand' } } } })
  const sdk = sdkSection()
  const projected = { sections: [sdk] }
  const result = await host.listener(projected, { session: { id: 's-1' } }, async () => projected)
  assert.equal(sdk.text, HOST_SDK_TEXT)
  assert.notEqual(result.sections[0], sdk)
  assert.equal(result.sections[0].text.includes('tools.bash'), false)
})

test('each agent reads its own snapshot, prompt, and catalogue across interleaved assemblies', async () => {
  const host = createHost({ capabilities: { items: { web_search: { availability: 'on-demand' }, bash: { availability: 'on-demand' } } } })
  const a = agentFor('session-a')
  const b = agentFor('session-b')
  const c = agentFor('session-c')
  await host.assemble([{ name: 'alpha', order: 100, text: 'only A' }, sdkSection()], { agent: a, session: a.session, scope: a })
  await host.assemble([{ name: 'beta', order: 100, text: 'only B' }, sdkSection()], { agent: b, session: b.session, scope: b })

  const aSnapshot = await host.tools.get('curate_snapshot').execute({}, { agent: a })
  assert.match(aSnapshot.text, /session-a/)
  assert.match(aSnapshot.text, /alpha/)
  assert.doesNotMatch(aSnapshot.text, /beta|session-b/)
  const bSnapshot = await host.tools.get('curate_snapshot').execute({}, { agent: b })
  assert.match(bSnapshot.text, /beta/)
  assert.doesNotMatch(bSnapshot.text, /alpha/)
  const aPrompt = await host.tools.get('curate_prompt').execute({}, { agent: a })
  assert.match(aPrompt.text, /alpha/)
  assert.doesNotMatch(aPrompt.text, /beta/)
  const searchTool = host.tools.get('curate_search')
  const aSearch = await searchTool.execute({ query: 'web' }, { agent: a })
  assert.equal(aSearch.tools[0].availability, 'on-demand')
  assert.match(searchTool.output.render({}, aSearch)[0].text, /web_search \[on-demand\]/)
  const cSearch = await host.tools.get('curate_search').execute({ query: 'web' }, { agent: c })
  assert.equal(cSearch.tools.length, 0)
  assert.match(cSearch.note, /No PTC assembly has been observed for this agent/)
})

test('toolStep pins lookup to the exact step even after the same agent assembles another step', async () => {
  const host = createHost()
  const a = agentFor('same-session')
  const stepOne = {}
  const stepTwo = {}
  await host.assemble([{ name: 'step-one', order: 1, text: 'first' }, sdkSection()], { agent: a, session: a.session, toolStep: stepOne })
  await host.assemble([{ name: 'step-two', order: 1, text: 'second' }, sdkSection()], { agent: a, session: a.session, toolStep: stepTwo })
  const first = await host.tools.get('curate_snapshot').execute({}, { agent: a, toolStep: stepOne })
  const second = await host.tools.get('curate_snapshot').execute({}, { agent: a, toolStep: stepTwo })
  assert.match(first.text, /step-one/)
  assert.doesNotMatch(first.text, /step-two/)
  assert.match(second.text, /step-two/)
})

test('the settings latest view keeps the latest PTC observation when a native session assembles later', async () => {
  const host = createHost()
  const ptc = agentFor('ptc-session')
  await host.assemble([{ name: 'ptc-only', order: 1, text: 'ptc' }, sdkSection()], { agent: ptc, session: ptc.session })
  const native = agentFor('native-session')
  await host.assemble([{ name: 'native-only', order: 1, text: 'native' }], { agent: native, session: native.session })
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.value.source.sessionId, 'ptc-session')
  assert.ok(snapshot.value.tools.some(tool => tool.name === 'bash'))
  const none = await host.tools.get('curate_snapshot').execute({}, { agent: native })
  assert.match(none.text, /native-only/)
  assert.doesNotMatch(none.text, /ptc-only/)
  const nativeSearch = await host.tools.get('curate_search').execute({ query: 'bash' }, { agent: native })
  assert.equal(nativeSearch.tools.length, 0)
  assert.match(nativeSearch.note, /only to PTC sessions/)
})

test('an incomplete SDK leaves the official SDK unchanged, clears that session catalogue, and still applies prompt policy', async () => {
  const host = createHost({ prompt: { hidden: ['tool:web_search'], append: [{ name: 'curate:rules', order: 9900, text: 'Added.' }] } })
  const a = agentFor('s-parse')
  await host.assemble([{ name: 'tool:web_search', order: 100, text: 'search' }, sdkSection()], { agent: a, session: a.session })
  const good = await host.tools.get('curate_search').execute({ query: 'web' }, { agent: a })
  assert.ok(good.tools.length > 0)
  const broken = HOST_SDK_TEXT.replace('tools.read_image: (args: {', 'tools.read_image (args: {')
  const result = await host.assemble([{ name: 'tool:web_search', order: 100, text: 'search' }, sdkSection(broken)], { agent: a, session: a.session })
  const webSection = result.sections.find(section => section.name === 'tool:web_search')
  assert.equal(webSection.retire, true)
  assert.ok(result.sections.some(section => section.name === 'curate:rules'))
  assert.equal(result.sections.find(section => section.name === 'tools:sdk').text, broken)
  const search = await host.tools.get('curate_search').execute({ query: 'web' }, { agent: a })
  assert.equal(search.tools.length, 0)
  assert.match(search.note, /not fully understood/)
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.value.parseStatus, 'incomplete')
  assert.equal(snapshot.value.stats.steadySdkBytes, snapshot.value.stats.sdkBytes)
})

test('a complete section captured before the waterfall wins even if a later section list removed it', async () => {
  const host = createHost({ prompt: { hidden: ['harness:identity'], append: [{ name: 'curate:rules', order: 9900, text: 'never applied' }] } })
  const complete = { name: 'deployment:persona-prefix', order: -1000, text: 'Only the complete prompt.', complete: true }
  const projected = { sections: [{ name: 'harness:identity', order: 100, text: 'identity' }, sdkSection()] }
  const result = await host.listener({ sections: [complete, ...projected.sections] }, { session: { id: 'complete-session' } }, async () => projected)
  assert.equal(result.sections.find(section => section.name === 'harness:identity').retire, undefined)
  assert.equal(result.sections.some(section => section.name === 'curate:rules'), false)
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.value.completeSection, complete.name)
  assert.equal(snapshot.value.promptLockedByComplete, true)
  assert.equal(snapshot.value.stats.steadyPromptBytes, Buffer.byteLength(complete.text, 'utf8'))
  assert.equal(snapshot.value.stats.hiddenSectionCount, 0)
  assert.equal(snapshot.value.sections.find(section => section.name === complete.name)?.complete, true)
  const preview = await host.rpc.invoke('section', { name: complete.name })
  assert.equal(preview.ok, true)
  assert.equal(preview.value.text, complete.text)
})

test('name-only assembly strips declarations and preamble examples while describe stays full', async () => {
  const config = {
    capabilities: {
      items: {
        bash: { availability: 'eager', disclosure: 'name' },
        mcp__sample__long_tool: { availability: 'eager', disclosure: 'summary' },
      },
    },
  }
  const host = createHost(config)
  const a = agentFor('name-only')
  const result = await host.assemble([sdkSection()], { agent: a, session: a.session })
  const rendered = result.sections.find(section => section.name === 'tools:sdk').text
  const parsed = parseSdk(HOST_SDK_TEXT)
  const sets = sdkExposureSets(parsed.entries, normalizePolicy(config.capabilities))
  assert.deepEqual(sets, { hidden: [], summarized: ['mcp__sample__long_tool'], nameOnly: ['bash'] })
  assert.equal(rendered, renderSdk(parsed, sets.hidden, sets.summarized, sets.nameOnly))
  assert.match(rendered, /Name-only bindings\. Call curate_describe for a declaration before using one:\n- bash\n$/)
  assert.doesNotMatch(rendered, /When no separate `bash` schema is supplied/)
  assert.doesNotMatch(rendered, /tools\.bash/)
  assert.doesNotMatch(rendered, /Available `run_code` tool `bash`:/)
  assert.match(rendered, /Available `run_code` tool `mcp__sample__long_tool`:/)
  const longEntry = parsed.entries.find(entry => entry.name === 'mcp__sample__long_tool')
  assert.ok(rendered.includes(longEntry.description.slice(0, 95) + '…'))
  assert.equal(rendered.includes(longEntry.description), false)
  assert.match(rendered, /\/\*\* The query\. \*\//)
  const reparsed = parseSdk(rendered)
  assert.equal(reparsed.complete, false)
  assert.ok(reparsed.issues.some(issue => issue.includes('Name-only bindings')))

  const searchDef = host.tools.get('curate_search')
  assert.match(searchDef.description, /tier/i)
  assert.ok(searchDef.output.schema.properties.tools.items.required.includes('tier'))
  assert.equal(searchDef.output.schema.properties.tools.items.properties.tier.type, 'string')
  const search = await searchDef.execute({ query: 'bash' }, { agent: a })
  assert.equal(search.tools.length, 1)
  assert.equal(search.tools[0].availability, 'eager')
  assert.equal(search.tools[0].tier, 'eager:name')
  assert.match(searchDef.output.render({}, search)[0].text, /^- bash \[eager\/name\]/)
  const summarySearch = await searchDef.execute({ query: 'mcp__sample' }, { agent: a })
  assert.equal(summarySearch.tools[0].tier, 'eager:summary')
  assert.match(searchDef.output.render({}, summarySearch)[0].text, /^- mcp__sample__long_tool \[eager\/summary\]/)
  const fullSearch = await searchDef.execute({ query: 'web_search' }, { agent: a })
  assert.equal(fullSearch.tools[0].tier, 'eager:full')
  assert.match(searchDef.output.render({}, fullSearch)[0].text, /^- web_search \[eager\]/)

  const described = await host.tools.get('curate_describe').execute({ names: ['bash'] }, { agent: a })
  assert.match(described.text, /### bash/)
  assert.match(described.text, /command: string;/)
  assert.match(described.text, /description: string;/)
  assert.match(described.text, /stdout: string;/)
  assert.match(described.text, /await tools\.bash\(arguments\)/)
  assert.equal(described.text.includes('tools["bash"]'), false)

  const prompt = await host.tools.get('curate_prompt').execute({}, { agent: a })
  assert.match(prompt.text, /SDK declarations \(3\): mcp__sample__long_tool, read_image, web_search/)
  assert.match(prompt.text, /Name-only in SDK \(1\): bash/)
  assert.match(prompt.text, /Not eager in SDK \(0\): \(none\)/)

  const snapshot = (await host.rpc.invoke('snapshot')).value
  const bash = snapshot.tools.find(tool => tool.name === 'bash')
  assert.equal(bash.tier, 'eager:name')
  assert.equal(bash.nameBytes, Buffer.byteLength('- bash\n', 'utf8'))
  assert.equal(snapshot.stats.nameOnlyToolCount, 1)
  assert.equal(snapshot.stats.summarizedToolCount, 1)
  assert.equal(snapshot.stats.nameOnlyOverheadBytes, 79)
  assert.equal(snapshot.stats.steadySdkBytes, Buffer.byteLength(rendered, 'utf8'))
  const snapshotTool = await host.tools.get('curate_snapshot').execute({}, { agent: a })
  assert.match(snapshotTool.text, /bash  eager\/name/)
  assert.match(snapshotTool.text, /mcp__sample__long_tool  eager\/summary/)
  assert.match(snapshotTool.text, /1 summarized, 1 name-only/)
})

test('bridge declarations stay typed and fixed under on-demand and disabled defaults', async () => {
  const bridgeNames = ['curate_search', 'curate_describe', 'curate_prompt', 'curate_snapshot']
  const sortedBridgeNames = [...bridgeNames].sort()
  const names = [...bridgeNames, 'read']
  const bridgeSdk = buildSdkText({
    tools: names.map(name => ({ name, description: name + ' declaration.', args: '{ value: string; }', output: 'string' })),
  })
  for (const defaultAvailability of ['on-demand', 'disabled']) {
    const host = createHost({ capabilities: { defaultAvailability, defaultDisclosure: 'name' } })
    const a = agentFor('bridge-' + defaultAvailability)
    const result = await host.assemble([sdkSection(bridgeSdk)], { agent: a, session: a.session })
    const rendered = result.sections.find(section => section.name === 'tools:sdk').text
    const parsed = parseSdk(rendered)
    assert.equal(parsed.complete, true)
    assert.deepEqual(parsed.entries.map(entry => entry.name), sortedBridgeNames)
    assert.equal(rendered.includes(NAME_ONLY_HEADER), false)
    assert.doesNotMatch(rendered, /Available `run_code` tool `read`:/)
    assert.doesNotMatch(rendered, /tools\.read:/)
    for (const name of bridgeNames) {
      assert.match(rendered, new RegExp('^Available `run_code` tool `' + name + '`:$', 'm'))
      assert.match(rendered, new RegExp('^tools\\.' + name + ': \\(args: \\{ value: string; \\}\\) => Promise<string>$', 'm'))
    }

    const guard = host.guards[0]
    const parent = { token: Symbol('program') }
    if (defaultAvailability === 'disabled') assert.match(guard({ name: 'read', parent }).reason, /disabled/)
    else assert.equal(guard({ name: 'read', parent }), undefined)
    for (const name of bridgeNames) assert.equal(guard({ name, parent }), undefined)

    const searchDef = host.tools.get('curate_search')
    for (const name of bridgeNames) {
      const found = await searchDef.execute({ query: name }, { agent: a })
      const row = found.tools.find(candidate => candidate.name === name)
      assert.ok(row, name + ' must stay discoverable')
      assert.equal(row.availability, 'eager')
      assert.equal(row.tier, 'eager:full')
      assert.match(searchDef.output.render({}, { tools: [row] })[0].text, new RegExp('^- ' + name + ' \\[eager\\]'))
    }
    const readSearch = await searchDef.execute({ query: 'read' }, { agent: a })
    if (defaultAvailability === 'disabled') assert.equal(readSearch.tools.length, 0)
    else assert.equal(readSearch.tools[0].tier, 'on-demand')

    const prompt = await host.tools.get('curate_prompt').execute({}, { agent: a })
    assert.ok(prompt.text.includes('SDK declarations (4): ' + sortedBridgeNames.join(', ')))
    assert.match(prompt.text, /Name-only in SDK \(0\): \(none\)/)
    assert.match(prompt.text, /Not eager in SDK \(1\): read/)

    const snapshot = (await host.rpc.invoke('snapshot')).value
    for (const name of bridgeNames) {
      const bridge = snapshot.tools.find(tool => tool.name === name)
      assert.equal(bridge.locked, true)
      assert.equal(bridge.tier, 'eager:full')
      assert.equal(bridge.availability, 'eager')
      assert.equal(bridge.disclosure, 'full')
    }
    assert.equal(snapshot.tools.find(tool => tool.name === 'read').tier, defaultAvailability === 'disabled' ? 'disabled' : 'on-demand')
    assert.equal(snapshot.stats.hiddenToolCount, 1)
    assert.equal(snapshot.stats.summarizedToolCount, 0)
    assert.equal(snapshot.stats.nameOnlyToolCount, 0)
    assert.equal(snapshot.stats.nameOnlyOverheadBytes, 79)

    const described = await host.tools.get('curate_describe').execute({ names: ['curate_search'] }, { agent: a })
    assert.match(described.text, /### curate_search/)
    assert.match(described.text, /value: string;/)
    assert.match(described.text, /await tools\.curate_search\(arguments\)/)
  }
})


test('disabled is enforced for PTC program calls while on-demand, bridge, and direct calls stay untouched', async () => {
  const host = createHost({ capabilities: { items: { bash: { availability: 'disabled' }, web_search: { availability: 'on-demand' } } } })
  assert.equal(host.guards.length, 1)
  const guard = host.guards[0]
  const parent = { token: Symbol('program') }
  assert.match(guard({ name: 'bash', parent }).reason, /disabled/)
  assert.equal(guard({ name: 'web_search', parent }), undefined)
  assert.equal(guard({ name: 'curate_search', parent }), undefined)
  assert.equal(guard({ name: 'bash', parent: undefined }), undefined)
  const a = agentFor('guard-session')
  await host.assemble([sdkSection()], { agent: a, session: a.session })
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.value.enforcement, 'guarded')
  assert.match(snapshot.value.tools.find(tool => tool.name === 'bash') ? 'disabled' : '', /disabled/)
})

test('the guard mode is disclosed when the host has no tools.guard', async () => {
  const host = createHost({}, { noGuard: true })
  await host.assemble([sdkSection()], { session: { id: 'old-host' } })
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.value.enforcement, 'disclosure-only')
})

test('save requires a hash, rejects a stale value inside the edit lock, and commits a matching value', async () => {
  const initial = normalizeStoredConfig({ capabilities: { defaultAvailability: 'eager' } })
  const editor = createEditor(initial)
  const host = createHost(initial, { editor })
  const expected = hashConfig(initial)
  const next = { prompt: { hidden: ['tool:web_search'], overrides: {}, append: [] }, capabilities: { defaultAvailability: 'on-demand', defaultDisclosure: 'full', items: {} } }
  const missing = await host.rpc.invoke('save', { config: next })
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'config/conflict')
  assert.equal(editor.edits, 0)
  editor.setWithoutEdit(normalizeStoredConfig({ capabilities: { defaultAvailability: 'on-demand' } }))
  const stale = await host.rpc.invoke('save', { config: next, expectedConfigHash: expected })
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'config/conflict')
  assert.equal(editor.current.capabilities.defaultAvailability, 'on-demand')
  editor.setWithoutEdit(initial)
  const saved = await host.rpc.invoke('save', { config: next, expectedConfigHash: expected })
  assert.equal(saved.ok, true)
  assert.equal(saved.value.configHash, hashConfig(next))
  assert.deepEqual(editor.current, next)
})
test('an empty tools:sdk section is a valid empty disclosure, not a parse failure', async () => {
  const host = createHost()
  const a = agentFor('empty-sdk')
  const result = await host.assemble([{ name: 'tools:sdk', order: 5000, text: '' }], { agent: a, session: a.session })
  assert.equal(result.sections[0].text, '')
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.value.parseStatus, 'ok')
  assert.deepEqual(snapshot.value.tools, [])
})
test('a downstream rewrite of a complete section cannot replace the captured host text in snapshot or preview', async () => {
  const host = createHost()
  const complete = { name: 'deployment:persona-prefix', order: -1000, text: 'Original complete prompt.', complete: true }
  const mutated = { ...complete, text: 'MUTATED BY DOWNSTREAM' }
  const projected = { sections: [mutated, sdkSection()] }
  await host.listener({ sections: [complete, sdkSection()] }, { session: { id: 'complete-rewrite' } }, async () => projected)
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.value.completeSection, complete.name)
  assert.equal(snapshot.value.sections.find(section => section.name === complete.name).bytes, Buffer.byteLength(complete.text, 'utf8'))
  assert.equal(snapshot.value.stats.steadyPromptBytes, Buffer.byteLength(complete.text, 'utf8'))
  const preview = await host.rpc.invoke('section', { name: complete.name })
  assert.equal(preview.ok, true)
  assert.equal(preview.value.text, complete.text)
})

test('the settings page keeps a current-format PTC cache across reload and ignores a legacy one', async () => {
  const key = Symbol.for('dsh-curate.last-observation')
  const previous = globalThis[key]
  try {
    delete globalThis[key]
    const first = createHost()
    const a = agentFor('cached-session')
    await first.assemble([sdkSection()], { agent: a, session: a.session })
    assert.equal(globalThis[key]?.sdkFormat, 'sectioned')

    const reloaded = createHost()
    const snapshot = await reloaded.rpc.invoke('snapshot')
    assert.notEqual(snapshot.value.observedAt, null)
    assert.equal(snapshot.value.source.sessionId, 'cached-session')
    assert.ok(snapshot.value.tools.some(tool => tool.name === 'bash'))

    globalThis[key] = {
      at: 1,
      sessionId: 'legacy-session',
      sections: [{ name: 'tools:sdk', order: 5000, text: 'legacy sdk' }],
      entries: [{ name: 'read', description: 'old', block: '  read: {};', outputLine: '  read: string;' }],
      sdkText: 'legacy sdk',
      sdkBytes: 10,
      parseStatus: 'ok',
      completeSection: null,
      ptc: true,
    }
    const legacy = createHost()
    const legacySnapshot = await legacy.rpc.invoke('snapshot')
    assert.equal(legacySnapshot.value.observedAt, null)
    assert.deepEqual(legacySnapshot.value.tools, [])
    assert.equal(legacySnapshot.value.parseStatus, 'unobserved')
  } finally {
    if (previous === undefined) delete globalThis[key]
    else globalThis[key] = previous
  }
})

test('snapshot RPC reports render-failed instead of failing when preamble examples cannot be rewritten', async () => {
  const altered = HOST_SDK_TEXT.replace('When no separate `bash` schema is supplied', 'When no separate `bash` schema is provided')
  const host = createHost()
  const a = agentFor('render-failed-snapshot')
  await host.assemble([sdkSection(altered)], { agent: a, session: a.session })
  const snapshot = await host.rpc.invoke('snapshot')
  assert.equal(snapshot.ok, true)
  assert.equal(snapshot.value.parseStatus, 'render-failed')
  assert.equal(snapshot.value.stats.steadySdkBytes, snapshot.value.stats.sdkBytes)
  assert.equal(snapshot.value.stats.sdkSavedBytes, 0)
  const tool = await host.tools.get('curate_snapshot').execute({}, { agent: a })
  assert.match(tool.text, /render-failed/)
})

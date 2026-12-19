import assert from 'node:assert/strict'
import test from 'node:test'
import { createHost, createEditor } from './host-harness.js'
import { HOST_SDK_TEXT } from './fixture-host-sdk.js'
import { normalizeStoredConfig, hashConfig } from '../lib/snapshot.js'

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
  const broken = HOST_SDK_TEXT.replace('interface ToolArgsMap {\n', 'interface ToolArgsMap {\n  [computed]: string;\n')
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

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { exposureOf, normalizePolicy } from '../lib/policy.js'
import { RPC_REMOTE } from '../lib/rpc.js'

function createReactHarness() {
  let states = []
  let refs = []
  let callbacks = []
  let stateIndex = 0
  let refIndex = 0
  let callbackIndex = 0
  let pendingEffects = []
  let prevDeps = []
  let effectIndex = 0
  let activeTree = null
  let currentRender = null
  let rendering = false
  let needsRerender = false
  const depsChanged = (prior, deps) => prior === undefined || deps === undefined || deps.length !== prior.length || deps.some((d, i) => !Object.is(d, prior[i]))
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() }),
    useState(initial) {
      const index = stateIndex++
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
      const setState = value => {
        const next = typeof value === 'function' ? value(states[index]) : value
        if (!Object.is(next, states[index])) {
          states[index] = next
          if (rendering) { needsRerender = true; return }
          if (currentRender !== null) activeTree = render(currentRender.component, currentRender.props)
        }
      }
      return [states[index], setState]
    },
    useRef(initial) {
      const index = refIndex++
      if (!(index in refs)) refs[index] = { current: initial }
      return refs[index]
    },
    useCallback(fn, deps) {
      const index = callbackIndex++
      const prior = callbacks[index]
      if (prior === undefined || depsChanged(prior.deps, deps)) callbacks[index] = { fn, deps }
      return callbacks[index].fn
    },
    useEffect(fn, deps) {
      const index = effectIndex++
      const prior = prevDeps[index]
      if (depsChanged(prior, deps)) {
        prevDeps[index] = deps
        pendingEffects.push(fn)
      }
    },
  }
  function render(component, props) {
    currentRender = { component, props }
    rendering = true
    let effects
    try {
      do {
        needsRerender = false
        stateIndex = 0
        refIndex = 0
        callbackIndex = 0
        effectIndex = 0
        pendingEffects = []
        activeTree = component(props)
      } while (needsRerender)
      effects = pendingEffects.splice(0)
    } finally {
      rendering = false
    }
    for (const effect of effects) effect()
    return activeTree
  }
  return { React, render, getTree: () => activeTree }
}

function loadClient(React) {
  let plugin
  const runtime = React ?? {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() }),
    useState: value => [value, () => {}],
    useRef: value => ({ current: value }),
    useEffect: () => {},
    useCallback: fn => fn,
  }
  const context = vm.createContext({
    window: { __ModuleLoader__: { load: entry => { plugin = entry.factory(specifier => specifier === 'react' ? runtime : undefined) } } },
    setTimeout,
    clearTimeout,
    console,
  })
  vm.runInContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), context)
  return plugin
}

function flattenNodes(node, out = []) {
  if (node === null || node === undefined || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') { out.push(node); return out }
  if (Array.isArray(node)) { for (const child of node) flattenNodes(child, out); return out }
  if (typeof node.type === 'function') {
    flattenNodes(node.type(node.props), out)
    return out
  }
  out.push(node)
  for (const child of node.children ?? []) flattenNodes(child, out)
  return out
}

function createClientContext(invoke) {
  const registrations = []
  const dictionaries = []
  let mountCount = 0
  let injectCalls = 0
  const services = new Map()
  const mounted = []
  const getKeys = []
  const remote = {
    async $mount(contribution) {
      mountCount += 1
      mounted.push(contribution)
      const ns = { invoke }
      services.set('remote:curateRpc', ns)
      remote.curateRpc = ns
      return async () => { services.delete('remote:curateRpc'); delete remote.curateRpc }
    },
  }
  const ctx = {
    remote,
    get: key => { getKeys.push(key); return services.get(key) },
    inject: (_deps, fn) => { injectCalls += 1; fn(ctx) },
    locale: {
      bind: () => key => dictionaries[0]?.copy?.en?.[key] ?? key,
      register: (ns, copy) => { dictionaries.push({ ns, copy }); return () => {} },
    },
    slots: {
      inject: (_name, register) => { register(); return () => {} },
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      },
    },
    effect: fn => { fn(); return () => {} },
  }
  return { ctx, registrations, dictionaries, mounted, getKeys, stats: () => ({ mountCount, injectCalls }) }
}

const SAMPLE_SNAPSHOT = {
  observedAt: 1700000000000,
  source: { sessionId: 'ptc-session' },
  completeSection: null,
  promptLockedByComplete: false,
  promptPolicyError: null,
  parseStatus: 'ok',
  enforcement: 'guarded',
  measurement: { unit: 'bytes', basis: 'steady-state-prompt', caveat: 'existing-sessions-keep-earlier-system-messages-until-compaction' },
  configHash: 'abcd1234',
  config: {
    prompt: { hidden: [], overrides: {}, append: [] },
    capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} },
  },
  sections: [{ name: 'harness:identity', order: -1000, bytes: 48, hidden: false, overridden: false, appended: false, locked: false }],
  tools: [{ name: 'web_search', description: 'Search web', availability: 'eager', disclosure: 'full', bytes: 2048, fullBytes: 2048, summaryBytes: 1900, group: { id: 'builtin', kind: 'builtin', server: null, shortName: 'web_search' }, locked: false }],
  stats: {
    toolCount: 1,
    hiddenToolCount: 0,
    summarizedToolCount: 0,
    sdkBytes: 2048,
    steadySdkBytes: 2048,
    sdkOverheadBytes: 0,
    sdkSavedBytes: 0,
    promptBytes: 4096,
    steadyPromptBytes: 4096,
    steadySavedBytes: 0,
    nonSdkPromptBytes: 2048,
    steadyNonSdkPromptBytes: 2048,
    hiddenSectionCount: 0,
    overriddenSectionCount: 0,
    appendedCount: 0,
  },
}

test('the client module registers one Curate settings page without shadowing locale t', () => {
  const plugin = loadClient()
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'remote'])

  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: SAMPLE_SNAPSHOT } }))
  plugin.apply(ctx)

  const section = registrations.find(entry => entry.options.name === 'settings.section')
  assert.equal(section?.options.id, 'curate')
  assert.equal(section?.options.order, 60)
  assert.equal(section?.options.locale, 'curate')
  assert.equal(typeof section?.options.label, 'function')
  assert.equal(typeof section?.component, 'function')
  const injected = section.options.inject()
  assert.equal(typeof injected.rpc, 'function')
  assert.equal('t' in injected, false)

  const icon = registrations.find(entry => entry.options.name === 'settings.section.icon')
  assert.equal(icon?.options.id, 'curate')
  assert.equal(typeof icon?.component, 'function')

  assert.equal(dictionaries.length, 1)
  assert.equal(dictionaries[0].ns, 'curate')
  assert.equal(dictionaries[0].copy.en.nav, 'Curate')
  assert.equal(dictionaries[0].copy.zh.nav, '上下文精简')
})

test('rpc unwraps the Typert gateway RemoteResult envelope for success, business errors, and transient retries', async () => {
  let calls = 0
  const { ctx, registrations, stats, getKeys } = createClientContext(async (operation, payload) => {
    calls += 1
    if (operation === 'snapshot' && calls === 1) {
      return { ok: false, error: { code: 'gateway/service-unavailable', message: 'restarting' } }
    }
    if (operation === 'snapshot') {
      return { ok: true, value: { ok: true, value: SAMPLE_SNAPSHOT } }
    }
    if (operation === 'save') {
      return { ok: true, value: { ok: false, error: { code: 'config/conflict', message: 'stale hash' } } }
    }
    return { ok: true, value: { ok: true, value: { name: payload.name, text: 'raw text' } } }
  })
  const plugin = loadClient()
  plugin.apply(ctx)
  const { rpc } = registrations.find(entry => entry.options.name === 'settings.section').options.inject()

  const snap = await rpc('snapshot')
  assert.equal(snap.ok, true)
  assert.equal(snap.value.configHash, 'abcd1234')
  assert.equal(snap.value.config.capabilities.defaultAvailability, 'eager')
  assert.equal(calls, 2)
  assert.equal(stats().mountCount, 1)
  assert.equal(stats().injectCalls, 0)
  assert.deepEqual([...new Set(getKeys)], ['remote:curateRpc'])

  const conflict = await rpc('save', { config: SAMPLE_SNAPSHOT.config, expectedConfigHash: 'old' })
  assert.equal(conflict.ok, false)
  assert.equal(conflict.error.code, 'config/conflict')
  assert.equal(conflict.error.message, 'stale hash')

  const sec = await rpc('section', { name: 'harness:identity' })
  assert.equal(sec.ok, true)
  assert.equal(sec.value.text, 'raw text')
})

test('the client mounts the same Remote descriptor as the Host publishes and resolves the colon service key', async () => {
  const { ctx, registrations, mounted, getKeys } = createClientContext(async () => ({ ok: true, value: { ok: true, value: SAMPLE_SNAPSHOT } }))
  const plugin = loadClient()
  plugin.apply(ctx)
  const { rpc } = registrations.find(entry => entry.options.name === 'settings.section').options.inject()
  const result = await rpc('snapshot')
  assert.equal(result.ok, true)
  assert.equal(mounted.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(mounted[0])), JSON.parse(JSON.stringify(RPC_REMOTE)))
  assert.ok(getKeys.includes('remote:curateRpc'))
  assert.equal(getKeys.includes('remote.curateRpc'), false)
})

test('CurateSection loads gateway-wrapped snapshot, translates on-demand, avoids duplicate units, and handles empty order', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({
    ok: true,
    value: { ok: true, value: SAMPLE_SNAPSHOT },
  }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN locale key: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH locale key: ' + key); return en[key] }

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const nodes = flattenNodes(harness.getTree())
  const texts = nodes.filter(n => typeof n === 'string')
  assert.equal(texts.some(text => text.includes('not valid JSON')), false)
  assert.equal(texts.some(text => text.includes('KB B') || text.includes('B B')), false)
  assert.ok(texts.includes('On demand'))
  assert.equal(texts.includes('on-demand'), false)

  const promptTab = nodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.id === 'curate-tab-prompt')
  assert.ok(promptTab)
  promptTab.props.onClick()
  const promptNodes = flattenNodes(harness.getTree())
  const addButton = promptNodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Add section'))
  assert.ok(addButton)
  addButton.props.onClick()
  const afterAdd = flattenNodes(harness.getTree())
  const orderInput = afterAdd.find(n => n && typeof n === 'object' && n.type === 'input' && n.props?.type === 'number')
  assert.ok(orderInput)
  orderInput.props.onChange({ target: { value: '' } })
  const afterClear = flattenNodes(harness.getTree())
  const clearedOrderInput = afterClear.find(n => n && typeof n === 'object' && n.type === 'input' && n.props?.type === 'number')
  assert.equal(Number.isNaN(clearedOrderInput.props.value), false)
  assert.equal(clearedOrderInput.props.value, '')
})

test('CurateSection keeps configuration cards accessible before the first PTC assembly', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const emptySnapshot = { ...SAMPLE_SNAPSHOT, observedAt: null, sections: [], tools: [] }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({
    ok: true,
    value: { ok: true, value: emptySnapshot },
  }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const t = key => en[key] ?? key

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const nodes = flattenNodes(harness.getTree())
  const tabs = nodes.filter(n => n && typeof n === 'object' && n.props?.role === 'tab')
  assert.equal(tabs.length, 2)
  assert.ok(nodes.some(n => n && typeof n === 'object' && n.props?.id === 'curate-panel-capabilities'))
  tabs[1].props.onClick()
  const promptNodes = flattenNodes(harness.getTree())
  assert.ok(promptNodes.some(n => n && typeof n === 'object' && n.props?.id === 'curate-panel-prompt'))
})

test('CurateSection keeps locked bridge tools eager, allows restoring hidden tools:sdk, and distinguishes filter empty state', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const richSnapshot = {
    ...SAMPLE_SNAPSHOT,
    config: {
      prompt: { hidden: ['tools:sdk'], overrides: {}, append: [] },
      capabilities: { defaultAvailability: 'on-demand', defaultDisclosure: 'summary', items: { web_search: { availability: 'eager', disclosure: 'summary' } } },
    },
    sections: [
      ...SAMPLE_SNAPSHOT.sections,
      { name: 'tools:sdk', order: 5000, bytes: 2048, hidden: true, overridden: false, appended: false, locked: true },
    ],
    tools: [
      ...SAMPLE_SNAPSHOT.tools,
      { name: 'curate_search', description: 'Bridge search', availability: 'eager', disclosure: 'full', bytes: 256, locked: true },
    ],
  }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({
    ok: true,
    value: { ok: true, value: richSnapshot },
  }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const nodes = flattenNodes(harness.getTree())

  const curateToggle = nodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.className === 'curate-group-toggle' && flattenNodes(n).includes('Curate (fixed)'))
  assert.ok(curateToggle)
  curateToggle.props.onClick()
  const withCurate = flattenNodes(harness.getTree())
  const bridgeSelect = withCurate.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Exposure for curate_search')
  assert.equal(bridgeSelect?.props.value, 'eager:full')
  assert.equal(bridgeSelect?.props.disabled, true)

  const resetBtn = withCurate.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Reset web_search')
  assert.ok(resetBtn)
  resetBtn.props.onClick()
  const afterReset = flattenNodes(harness.getTree())
  assert.equal(afterReset.some(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Reset web_search'), false)

  const filterInput = afterReset.find(n => n && typeof n === 'object' && n.type === 'input' && n.props?.className === 'curate-input')
  filterInput.props.onChange({ target: { value: 'zzzz-no-match' } })
  const afterFilter = flattenNodes(harness.getTree())
  assert.ok(afterFilter.includes('No tools match the filter.'))

  const promptTab = afterFilter.find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt')
  promptTab.props.onClick()
  const promptNodes = flattenNodes(harness.getTree())
  const restoreSdk = promptNodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Restore tools:sdk')
  assert.ok(restoreSdk)
  assert.equal(restoreSdk.props.disabled, false)
})

test('CurateSection renders the steady-state prompt size bar with an honest live estimate and keyboard tab switching', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const budgetSnapshot = {
    ...SAMPLE_SNAPSHOT,
    sections: [
      { name: 'harness:identity', order: -1000, bytes: 1000, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'tools:sdk', order: 5000, bytes: 10000, hidden: false, overridden: false, appended: false, locked: true },
    ],
    tools: [
      { name: 'web_search', description: 'Search web', availability: 'eager', disclosure: 'full', bytes: 3000, fullBytes: 3000, summaryBytes: 2500, group: { id: 'builtin', kind: 'builtin', server: null, shortName: 'web_search' }, locked: false },
      { name: 'mcp__rea__open', description: 'Open binary', availability: 'eager', disclosure: 'full', bytes: 6000, fullBytes: 6000, summaryBytes: 5500, group: { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'open' }, locked: false },
    ],
    stats: {
      toolCount: 2, hiddenToolCount: 0, summarizedToolCount: 0,
      sdkBytes: 10000, steadySdkBytes: 10000, sdkOverheadBytes: 1000, sdkSavedBytes: 0,
      promptBytes: 11000, steadyPromptBytes: 11000, steadySavedBytes: 0,
      nonSdkPromptBytes: 1000, steadyNonSdkPromptBytes: 1000,
      hiddenSectionCount: 0, overriddenSectionCount: 0, appendedCount: 0,
    },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({
    ok: true,
    value: { ok: true, value: budgetSnapshot },
  }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const initialNodes = flattenNodes(harness.getTree())
  const initialTexts = initialNodes.filter(n => typeof n === 'string')
  assert.ok(initialTexts.includes('Steady-state prompt size'))
  assert.ok(initialTexts.includes(en.budgetNote))
  assert.ok(initialTexts.some(text => text.includes('Other prompt text')))
  assert.ok(initialTexts.some(text => text.includes('MCP SDK')))
  assert.ok(initialTexts.includes(en.budgetUnchanged))
  assert.ok(initialTexts.some(text => text.includes('of 10.7 KB raw')))
  assert.equal(initialTexts.some(text => text.startsWith('≈ ')), false)
  assert.ok(initialTexts.some(text => text.includes('Other prompt text') && text.includes('1000 B')))
  assert.ok(initialTexts.some(text => text.includes('Built-in SDK') && text.includes('3.3 KB')))
  assert.ok(initialTexts.some(text => text.includes('MCP SDK') && text.includes('6.5 KB')))

  const mcpSelect = initialNodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Exposure for mcp__rea__open')
  mcpSelect.props.onChange({ target: { value: 'on-demand' } })
  const afterEditNodes = flattenNodes(harness.getTree())
  const afterEditTexts = afterEditNodes.filter(n => typeof n === 'string')
  assert.ok(afterEditTexts.some(text => text.startsWith('≈ ')))
  assert.ok(afterEditTexts.includes('estimate'))
  assert.ok(afterEditTexts.includes('smaller 5.9 KB (55%)'))
  assert.ok(afterEditTexts.some(text => text.includes('Other prompt text') && text.includes('1000 B')))
  assert.ok(afterEditTexts.some(text => text.includes('Built-in SDK') && text.includes('3.9 KB')))
  assert.ok(afterEditTexts.some(text => text.includes('MCP SDK') && text.includes('0 B')))

  const tablist = afterEditNodes.find(n => n && typeof n === 'object' && n.props?.role === 'tablist')
  tablist.props.onKeyDown({ key: 'ArrowRight', preventDefault() {} })
  const switchedNodes = flattenNodes(harness.getTree())
  assert.ok(switchedNodes.some(n => n && typeof n === 'object' && n.props?.id === 'curate-panel-prompt'))
})

test('CurateSection supports source grouping, batch tier edits, byte sorting, status filters, presets, and contextual disclosure notice', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const manyTools = [
    { name: 'read', description: 'Read file', availability: 'eager', disclosure: 'full', bytes: 500, fullBytes: 500, summaryBytes: 400, group: { id: 'builtin', kind: 'builtin', server: null, shortName: 'read' }, locked: false },
    { name: 'bash', description: 'Run shell', availability: 'eager', disclosure: 'full', bytes: 2000, fullBytes: 2000, summaryBytes: 1500, group: { id: 'builtin', kind: 'builtin', server: null, shortName: 'bash' }, locked: false },
    { name: 'mcp__rea__open', description: 'Open bin', availability: 'eager', disclosure: 'full', bytes: 4000, fullBytes: 4000, summaryBytes: 3500, group: { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'open' }, locked: false },
    { name: 'mcp__rea__dump', description: 'Dump mem', availability: 'eager', disclosure: 'full', bytes: 3000, fullBytes: 3000, summaryBytes: 2800, group: { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'dump' }, locked: false },
    { name: 'curate_search', description: 'Search', availability: 'eager', disclosure: 'full', bytes: 200, fullBytes: 200, summaryBytes: 200, group: { id: 'curate', kind: 'curate', server: null, shortName: 'curate_search' }, locked: true },
  ]
  const snap = {
    ...SAMPLE_SNAPSHOT,
    tools: manyTools,
    stats: {
      ...SAMPLE_SNAPSHOT.stats,
      toolCount: manyTools.length,
      sdkBytes: 10000, steadySdkBytes: 10000, sdkOverheadBytes: 300, sdkSavedBytes: 0,
      promptBytes: 10048, steadyPromptBytes: 10048, steadySavedBytes: 0,
      nonSdkPromptBytes: 48, steadyNonSdkPromptBytes: 48,
    },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: snap } }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const nodes = flattenNodes(harness.getTree())

  // Disclosure warning hidden until something is not eager
  assert.equal(nodes.includes(en.disclosureNote), false)
  // Groups sorted by byte size descending: MCP · rea (7000) before Built-in tools (2500), Curate (fixed) last
  const groupLabels = nodes
    .filter(n => n && typeof n === 'object' && n.props?.className === 'curate-group-toggle')
    .map(n => flattenNodes(n).find(x => typeof x === 'string' && x !== '▾' && x !== '▸'))
  assert.deepEqual(groupLabels, ['MCP · rea', 'Built-in tools', 'Curate (fixed)'])

  // Tools inside Built-in sorted by bytes desc: bash (2000) before read (500)
  const renderedNames = nodes.filter(n => n && typeof n === 'object' && n.props?.className === 'curate-name').map(n => n.props.title)
  assert.ok(renderedNames.indexOf('bash') < renderedNames.indexOf('read'))

  // Batch set MCP · rea to disabled -> triggers contextual disclosure notice
  const mcpBatch = nodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Set group tier MCP · rea')
  assert.ok(mcpBatch)
  mcpBatch.props.onChange({ target: { value: 'disabled' } })
  const afterBatch = flattenNodes(harness.getTree())
  assert.ok(afterBatch.includes(en.disclosureNote))

  // Status filter 'Custom' shows only the 2 MCP tools
  const customPill = afterBatch.find(n => n && typeof n === 'object' && n.props?.className === 'curate-pill' && flattenNodes(n).some(x => typeof x === 'string' && x.startsWith('Custom')))
  customPill.props.onClick()
  const customOnly = flattenNodes(harness.getTree())
  const customNames = customOnly.filter(n => n && typeof n === 'object' && n.props?.className === 'curate-name').map(n => n.props.title)
  assert.deepEqual(customNames.sort(), ['mcp__rea__dump', 'mcp__rea__open'])

  // Preset 'all-on-demand' sets default on-demand (so the disclosure note shows) without auto-saving
  const presetSelect = customOnly.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Quick presets')
  presetSelect.props.onChange({ target: { value: 'all-on-demand' } })
  const afterPreset = flattenNodes(harness.getTree())
  const defaultSelect = afterPreset.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Default policy')
  assert.equal(defaultSelect.props.value, 'on-demand')
  assert.ok(afterPreset.includes(en.disclosureNote))
})

test('CurateSection supports read-only section preview, empty section folding, single-layer editing, semantic append placement, and tool hints', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  let sectionFetches = 0
  const promptSnap = {
    ...SAMPLE_SNAPSHOT,
    config: {
      prompt: { hidden: [], overrides: {}, append: [] },
      capabilities: { defaultAvailability: 'on-demand', defaultDisclosure: 'full', items: {} },
    },
    sections: [
      { name: 'harness:identity', order: -1000, bytes: 48, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'plan:policy', order: 500, bytes: 0, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'mcp:rea', order: 3100, bytes: 973, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'tools:sdk', order: 5000, bytes: 2048, hidden: false, overridden: false, appended: false, locked: true },
    ],
    tools: [
      { name: 'mcp__rea__open', description: 'Open', availability: 'on-demand', disclosure: 'full', bytes: 1000, fullBytes: 1000, summaryBytes: 900, group: { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'open' }, locked: false },
    ],
  }
  const { ctx, registrations, dictionaries } = createClientContext(async (operation, payload) => {
    if (operation === 'snapshot') return { ok: true, value: { ok: true, value: promptSnap } }
    if (operation === 'section') {
      sectionFetches += 1
      return { ok: true, value: { ok: true, value: { name: payload.name, text: 'RAW:' + payload.name } } }
    }
    return { ok: true, value: { ok: true, value: {} } }
  })
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const tab = flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt')
  tab.props.onClick()
  const promptNodes = flattenNodes(harness.getTree())

  // 0 B section folded by default; passive hint shown for mcp:rea
  assert.equal(promptNodes.includes('▸ plan:policy'), false)
  assert.ok(promptNodes.includes('Show empty sections (1)'))
  assert.ok(promptNodes.some(x => typeof x === 'string' && x.includes('Tools on demand')))

  // Preview locked tools:sdk works in read-only mode without dirtying draft
  const previewSdk = promptNodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Preview tools:sdk')
  assert.ok(previewSdk)
  previewSdk.props.onClick()
  await new Promise(resolve => setTimeout(resolve, 20))
  const afterSdkPreview = flattenNodes(harness.getTree())
  assert.ok(afterSdkPreview.includes('RAW:tools:sdk'))
  assert.equal(afterSdkPreview.some(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar'), false)
  assert.equal(sectionFetches, 1)

  // Single-layer edit syncs straight to draft with no competing primary Apply button
  const editIdentity = afterSdkPreview.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Edit text harness:identity')
  editIdentity.props.onClick()
  await new Promise(resolve => setTimeout(resolve, 20))
  const editingNodes = flattenNodes(harness.getTree())
  assert.equal(editingNodes.some(n => n && typeof n === 'object' && n.type === 'button' && n.props?.className?.includes('curate-button-primary') && flattenNodes(n).includes('Apply')), false)
  const textarea = editingNodes.find(n => n && typeof n === 'object' && n.type === 'textarea')
  textarea.props.onChange({ target: { value: 'Custom identity text' } })
  const afterEdit = flattenNodes(harness.getTree())
  assert.ok(afterEdit.some(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar'))

  // Add appended section and move it to 'start' (order 100) via semantic placement selector
  const addBtn = afterEdit.find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Add section'))
  addBtn.props.onClick()
  const afterAdd = flattenNodes(harness.getTree())
  const placementSelect = afterAdd.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Placement curate:custom-1')
  assert.ok(placementSelect)
  assert.equal(placementSelect.props.value, 'end')
  placementSelect.props.onChange({ target: { value: 'start' } })
  const afterMove = flattenNodes(harness.getTree())
  const orderInput = afterMove.find(n => n && typeof n === 'object' && n.type === 'input' && n.props?.type === 'number')
  assert.equal(orderInput.props.value, 100)
})

test('client.js uses inline confirmation (never window.confirm) and preserves unsaved draft across unmount/remount with drift detection', async () => {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  assert.equal(source.includes('window.confirm'), false)

  let activeSnap = {
    ...SAMPLE_SNAPSHOT,
    configHash: 'hash-v1',
    config: { prompt: { hidden: [], overrides: {}, append: [] }, capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} } },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async (operation) => {
    if (operation === 'snapshot') return { ok: true, value: { ok: true, value: activeSnap } }
    return { ok: true, value: { ok: true, value: {} } }
  })
  const en = dictionaries[0]?.copy?.en
  const harness1 = createReactHarness()
  const plugin = loadClient(harness1.React)
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const injected = section.options.inject()
  assert.ok(injected.store)
  const enDict = dictionaries[0].copy.en
  const zhDict = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(enDict, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zhDict, key), 'missing ZH: ' + key); return enDict[key] }

  // First mount: edit default policy and switch to prompt tab
  harness1.render(section.component, { t, ...injected })
  await new Promise(resolve => setTimeout(resolve, 20))
  const nodes1 = flattenNodes(harness1.getTree())
  const defSelect = nodes1.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Default policy')
  defSelect.props.onChange({ target: { value: 'on-demand' } })
  const promptTab = flattenNodes(harness1.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt')
  promptTab.props.onClick()

  // Inline confirm on Discard (no window.confirm) and Escape cancels it
  const discardBtn = flattenNodes(harness1.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Discard'))
  discardBtn.props.onClick()
  const confirming = flattenNodes(harness1.getTree())
  assert.ok(confirming.includes('Discard unsaved changes?'))
  const savebar = confirming.find(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar')
  savebar.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.equal(flattenNodes(harness1.getTree()).includes('Confirm discard'), false)

  // Simulate unmount & remount with same configHash -> draft & activeTab preserved
  const harness2 = createReactHarness()
  const plugin2 = loadClient(harness2.React)
  const { ctx: ctx2, registrations: regs2 } = createClientContext(async () => ({ ok: true, value: { ok: true, value: activeSnap } }))
  plugin2.apply(ctx2)
  const section2 = regs2.find(entry => entry.options.name === 'settings.section')
  harness2.render(section2.component, { t, rpc: injected.rpc, store: injected.store })
  await new Promise(resolve => setTimeout(resolve, 20))
  const remounted = flattenNodes(harness2.getTree())
  assert.ok(remounted.some(n => n && typeof n === 'object' && n.props?.id === 'curate-panel-prompt'))
  assert.ok(remounted.some(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar'))
  assert.equal(remounted.includes(enDict.draftDriftNotice), false)

  // Simulate backend configHash drift -> surfaces non-destructive drift banner
  activeSnap = { ...activeSnap, configHash: 'hash-v2' }
  const harness3 = createReactHarness()
  const plugin3 = loadClient(harness3.React)
  const { ctx: ctx3, registrations: regs3 } = createClientContext(async () => ({ ok: true, value: { ok: true, value: activeSnap } }))
  plugin3.apply(ctx3)
  const section3 = regs3.find(entry => entry.options.name === 'settings.section')
  harness3.render(section3.component, { t, rpc: injected.rpc, store: injected.store })
  await new Promise(resolve => setTimeout(resolve, 20))
  const drifted = flattenNodes(harness3.getTree())
  assert.ok(drifted.includes(enDict.draftDriftNotice))
  const useLatestBtn = drifted.find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Use latest'))
  useLatestBtn.props.onClick()
  const resolved = flattenNodes(harness3.getTree())
  assert.equal(resolved.includes(enDict.draftDriftNotice), false)
  assert.equal(resolved.some(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar'), false)
})

test('UX review regressions: 0B section edit, Escape preventDefault, drift Save guard, empty override guard, append Save jump, EN/ZH parity', async () => {
  let saveCalls = 0
  let snapObj = {
    ...SAMPLE_SNAPSHOT,
    configHash: 'h1',
    sections: [
      { name: 'harness:identity', order: -1000, bytes: 48, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'plan:policy', order: 500, bytes: 0, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'tools:sdk', order: 5000, bytes: 2048, hidden: false, overridden: false, appended: false, locked: true },
    ],
  }
  const { ctx, registrations, dictionaries } = createClientContext(async (operation, payload) => {
    if (operation === 'snapshot') return { ok: true, value: { ok: true, value: snapObj } }
    if (operation === 'section') return { ok: true, value: { ok: true, value: { name: payload.name, text: payload.name === 'plan:policy' ? '' : 'orig' } } }
    if (operation === 'save') { saveCalls += 1; return { ok: true, value: { ok: true, value: { config: payload.config, configHash: 'h2' } } } }
    return { ok: true, value: { ok: true, value: {} } }
  })
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const injected = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort())
  assert.ok(en.errConflict.includes('Refresh snapshot'))
  assert.ok(zh.errConflict.includes('刷新快照'))
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, ...injected })
  await new Promise(resolve => setTimeout(resolve, 20))

  // 1. Editing 0B empty section promotes it and mounts textarea
  flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt').props.onClick()
  flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Show empty sections (1)')).props.onClick()
  flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Edit text plan:policy').props.onClick()
  await new Promise(resolve => setTimeout(resolve, 20))
  const emptyEditNodes = flattenNodes(harness.getTree())
  const emptyTextarea = emptyEditNodes.find(n => n && typeof n === 'object' && n.type === 'textarea' && n.props?.['aria-label'] === 'Section text for plan:policy')
  assert.ok(emptyTextarea)

  // 2. Whitespace-only override blocks Save with explicit emptyOverride error instead of silently reverting
  emptyTextarea.props.onChange({ target: { value: '   ' } })
  const saveBtn1 = flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Save'))
  assert.equal(saveBtn1.props.disabled, false)
  saveBtn1.props.onClick()
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(saveCalls, 0)
  assert.ok(flattenNodes(harness.getTree()).includes(en.emptyOverride))

  // 3. Inline discard Escape calls preventDefault()
  flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Discard')).props.onClick()
  let prevented = false
  const savebar = flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar')
  savebar.props.onKeyDown({ key: 'Escape', preventDefault() { prevented = true }, stopPropagation() {} })
  assert.equal(prevented, true)

  // 4. Draft drift blocks Save until user chooses Use latest or Keep my draft
  snapObj = { ...snapObj, configHash: 'h-drifted' }
  const harness2 = createReactHarness()
  const plugin2 = loadClient(harness2.React)
  const { ctx: ctx2, registrations: regs2 } = createClientContext(async () => ({ ok: true, value: { ok: true, value: snapObj } }))
  plugin2.apply(ctx2)
  const sec2 = regs2.find(entry => entry.options.name === 'settings.section')
  harness2.render(sec2.component, { t, rpc: injected.rpc, store: injected.store })
  await new Promise(resolve => setTimeout(resolve, 20))
  const saveBtnDrifted = flattenNodes(harness2.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Save'))
  assert.equal(saveBtnDrifted.props.disabled, true)

  // 5. Add section with empty text -> switching to Capabilities -> clicking Save reveals error & jumps to Prompt tab
  flattenNodes(harness2.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Use latest')).props.onClick()
  flattenNodes(harness2.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt').props.onClick()
  flattenNodes(harness2.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Add section')).props.onClick()
  flattenNodes(harness2.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-capabilities').props.onClick()
  const saveBtnFromCaps = flattenNodes(harness2.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Save'))
  assert.equal(saveBtnFromCaps.props.disabled, false)
  saveBtnFromCaps.props.onClick()
  await new Promise(resolve => setTimeout(resolve, 10))
  const jumped = flattenNodes(harness2.getTree())
  assert.ok(jumped.some(n => n && typeof n === 'object' && n.props?.id === 'curate-panel-prompt'))
  assert.ok(jumped.includes(en.invalidAppend))
  assert.equal(saveCalls, 0)
})

test('steady-state bar reports observed steady sizes, new stats fields, source session, note, and saved wording', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const observedSnapshot = {
    ...SAMPLE_SNAPSHOT,
    source: { sessionId: 'ptc-session-7' },
    stats: {
      ...SAMPLE_SNAPSHOT.stats,
      toolCount: 1,
      sdkBytes: 8000,
      steadySdkBytes: 5000,
      sdkOverheadBytes: 500,
      sdkSavedBytes: 3000,
      promptBytes: 10000,
      steadyPromptBytes: 6000,
      steadySavedBytes: 4000,
      nonSdkPromptBytes: 2000,
      steadyNonSdkPromptBytes: 1000,
    },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({
    ok: true,
    value: { ok: true, value: observedSnapshot },
  }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const texts = flattenNodes(harness.getTree()).filter(n => typeof n === 'string')
  assert.ok(texts.includes('Steady-state prompt size'))
  assert.ok(texts.includes(en.budgetNote))
  assert.ok(en.budgetNote.includes('UTF-8 system-prompt bytes after a fresh assembly'))
  assert.ok(en.budgetNote.includes('existing sessions keep earlier system messages until compaction'))
  assert.ok(en.budgetNote.includes('bytes are not tokens or the whole conversation'))
  assert.ok(texts.some(text => text.includes('Latest PTC source session') && text.includes('ptc-session-7')))
  assert.ok(texts.includes('5.9 KB'))
  assert.ok(texts.includes('of 9.8 KB raw'))
  assert.ok(texts.includes('smaller 3.9 KB (40%)'))
  assert.equal(texts.includes(en.budgetUnchanged), false)
  assert.ok(texts.some(text => text.includes('Other prompt text') && text.includes('1000 B')))
  assert.ok(texts.some(text => text.includes('Built-in SDK') && text.includes('4.9 KB')))
  assert.ok(texts.some(text => text.includes('MCP SDK') && text.includes('0 B')))
})

test('EN/ZH copy and the disclosure note reflect enforced Disabled, on-demand callability, retirement, and deferred savings', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({
    ok: true,
    value: { ok: true, value: SAMPLE_SNAPSHOT },
  }))
  plugin.apply(ctx)
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort())
  assert.ok(en.promptNote.includes('retired'))
  assert.equal(en.promptNote.includes('removed'), false)
  assert.ok(en.saved.includes('new session') && en.saved.includes('after compaction'))
  assert.ok(en.disclosureNote.includes('On-demand hides the declaration'))
  assert.ok(en.disclosureNote.includes('Disabled is denied at execution for PTC program calls'))
  assert.ok(en.disclosureNote.includes('DSH permissions remain the security boundary'))
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const t = key => en[key]
  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const before = flattenNodes(harness.getTree())
  assert.equal(before.includes(en.disclosureNote), false)
  const defaultSelect = before.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Default policy')
  defaultSelect.props.onChange({ target: { value: 'on-demand' } })
  const after = flattenNodes(harness.getTree())
  assert.ok(after.includes(en.disclosureNote))
})

test('a complete prompt section locks prompt policy, disables prompt controls, and keeps the observed steady size', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const completeSnap = {
    ...SAMPLE_SNAPSHOT,
    completeSection: 'deployment:persona-prefix',
    promptLockedByComplete: true,
    config: {
      prompt: { hidden: ['harness:identity'], overrides: { 'tools:sdk': 'override ignored' }, append: [{ name: 'curate:rules', order: 9900, text: 'draft append ignored' }] },
      capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} },
    },
    sections: [
      { name: 'deployment:persona-prefix', order: -2000, bytes: 1234, complete: true, hidden: false, overridden: false, appended: false, locked: true },
      { name: 'harness:identity', order: -1000, bytes: 48, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'tools:sdk', order: 5000, bytes: 2048, hidden: false, overridden: false, appended: false, locked: true },
    ],
    stats: {
      ...SAMPLE_SNAPSHOT.stats,
      promptBytes: 3330,
      steadyPromptBytes: 1234,
      steadySavedBytes: 2096,
      nonSdkPromptBytes: 1282,
      steadyNonSdkPromptBytes: 1234,
      sdkBytes: 2048,
      steadySdkBytes: 0,
      sdkSavedBytes: 2048,
      sdkOverheadBytes: 0,
      hiddenSectionCount: 0,
      overriddenSectionCount: 0,
      appendedCount: 0,
    },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async (operation, payload) => {
    if (operation === 'section') return { ok: true, value: { ok: true, value: { name: payload.name, text: 'observed section text' } } }
    return { ok: true, value: { ok: true, value: completeSnap } }
  })
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const injected = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => { assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key); assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key); return en[key] }

  harness.render(section.component, { t, ...injected })
  await new Promise(resolve => setTimeout(resolve, 20))
  let nodes = flattenNodes(harness.getTree())
  let texts = nodes.filter(n => typeof n === 'string')
  assert.ok(texts.includes('1.2 KB'))
  assert.ok(texts.includes('of 3.3 KB raw'))
  assert.ok(texts.includes('smaller 2.0 KB (63%)'))

  // Dirtying the capability draft must not turn the complete section's steady size into a prompt-policy estimate.
  const defaultSelect = nodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Default policy')
  defaultSelect.props.onChange({ target: { value: 'on-demand' } })
  nodes = flattenNodes(harness.getTree())
  texts = nodes.filter(n => typeof n === 'string')
  assert.equal(texts.some(text => text.startsWith('≈ ')), false)
  assert.ok(texts.includes('1.2 KB'))
  assert.ok(texts.includes('smaller 2.0 KB (63%)'))
  assert.equal(injected.store.draft?.prompt.hidden.includes('harness:identity'), true)
  assert.equal(injected.store.draft?.prompt.append?.[0]?.name, 'curate:rules')
  assert.ok(nodes.some(n => n && typeof n === 'object' && n.props?.className === 'curate-savebar'))

  const promptTab = nodes.find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt')
  promptTab.props.onClick()
  const promptNodes = flattenNodes(harness.getTree())
  const promptTexts = promptNodes.filter(n => typeof n === 'string')
  assert.ok(promptTexts.includes(en.promptLockedBanner.replace('{name}', 'deployment:persona-prefix')))
  assert.ok(promptTexts.some(text => text.includes('deployment:persona-prefix') && text.includes('waterfall') && text.includes('prompt policy is inactive')))
  const button = label => promptNodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === label)
  assert.equal(button('Hide harness:identity')?.props.disabled, true)
  assert.equal(button('Edit text harness:identity')?.props.disabled, true)
  assert.equal(button('Hide deployment:persona-prefix')?.props.disabled, true)
  assert.equal(button('Edit text deployment:persona-prefix')?.props.disabled, true)
  const addBtn = promptNodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Add section'))
  assert.ok(addBtn)
  assert.equal(addBtn.props.disabled, true)
  assert.ok(promptTexts.includes(en.completeLocked))
  assert.equal(promptTexts.some(text => text.includes(' · Hidden')), false)
  assert.equal(promptTexts.some(text => text.includes(' · Overridden')), false)
  assert.equal(promptTexts.some(text => text.includes('override ignored')), false)
  assert.equal(promptTexts.some(text => text.includes('draft append ignored')), false)
  assert.equal(promptNodes.some(n => n && typeof n === 'object' && n.props?.className === 'curate-append'), false)
})

test('capability tab warns when the official tools:sdk could not be parsed or rendered and reports the parse status', async () => {
  for (const status of ['unknown-format', 'incomplete', 'render-failed']) {
    const harness = createReactHarness()
    const plugin = loadClient(harness.React)
    const snap = {
      ...SAMPLE_SNAPSHOT,
      parseStatus: status,
      stats: { ...SAMPLE_SNAPSHOT.stats, steadySdkBytes: SAMPLE_SNAPSHOT.stats.sdkBytes, sdkSavedBytes: 0, steadySavedBytes: 0 },
    }
    const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: snap } }))
    plugin.apply(ctx)
    const section = registrations.find(entry => entry.options.name === 'settings.section')
    const { rpc } = section.options.inject()
    const en = dictionaries[0].copy.en
    const t = key => en[key]
    harness.render(section.component, { t, rpc })
    await new Promise(resolve => setTimeout(resolve, 20))
    const nodes = flattenNodes(harness.getTree())
    const texts = nodes.filter(n => typeof n === 'string')
    assert.ok(texts.some(text => text.includes('tools:sdk') && text.includes('left unchanged')), 'parse warning for ' + status)
    assert.ok(texts.some(text => text.includes('(' + status + ')')), 'parse status shown for ' + status)
    assert.ok(nodes.some(n => n && typeof n === 'object' && n.props?.role === 'alert' && flattenNodes(n).some(x => typeof x === 'string' && x.includes('left unchanged'))))
  }
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: SAMPLE_SNAPSHOT } }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  harness.render(section.component, { t: key => en[key], rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const texts = flattenNodes(harness.getTree()).filter(n => typeof n === 'string')
  assert.equal(texts.some(text => text.includes('left unchanged')), false)
})

test('capability tab warns that Disabled is not enforced on a disclosure-only host', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const disclosureOnly = { ...SAMPLE_SNAPSHOT, enforcement: 'disclosure-only' }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: disclosureOnly } }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const t = key => en[key]
  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const nodes = flattenNodes(harness.getTree())
  const texts = nodes.filter(n => typeof n === 'string')
  assert.ok(texts.includes(en.enforcementWarning))
  assert.ok(texts.some(text => text.includes('Disabled is not enforced on this host')))
  assert.equal(texts.includes(en.disclosureNote), false)

  const guardedHarness = createReactHarness()
  const guardedPlugin = loadClient(guardedHarness.React)
  const guarded = createClientContext(async () => ({ ok: true, value: { ok: true, value: SAMPLE_SNAPSHOT } }))
  guardedPlugin.apply(guarded.ctx)
  const guardedSection = guarded.registrations.find(entry => entry.options.name === 'settings.section')
  guardedHarness.render(guardedSection.component, { t, rpc: guardedSection.options.inject().rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const guardedTexts = flattenNodes(guardedHarness.getTree()).filter(n => typeof n === 'string')
  assert.equal(guardedTexts.some(text => text.includes('Disabled is not enforced on this host')), false)
})

test('page warns when the prompt transform failed and the upstream prompt was left unchanged', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const failed = { ...SAMPLE_SNAPSHOT, promptPolicyError: 'section transform exploded' }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: failed } }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const t = key => en[key]
  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  let texts = flattenNodes(harness.getTree()).filter(n => typeof n === 'string')
  assert.ok(texts.some(text => text.includes(en.promptPolicyErrorWarning) && text.includes('section transform exploded')))
  assert.ok(texts.some(text => text.includes('upstream prompt was left unchanged')))
  flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt').props.onClick()
  texts = flattenNodes(harness.getTree()).filter(n => typeof n === 'string')
  assert.ok(texts.some(text => text.includes(en.promptPolicyErrorWarning) && text.includes('section transform exploded')))
})

test('client exposes the fifth name-only tier in tool and default selects and round-trips its policy values', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  let activeSnapshot = {
    ...SAMPLE_SNAPSHOT,
    configHash: 'hash-name',
    config: {
      prompt: { hidden: [], overrides: {}, append: [] },
      capabilities: {
        defaultAvailability: 'eager',
        defaultDisclosure: 'full',
        items: { web_search: { availability: 'eager', disclosure: 'name' } },
      },
    },
    tools: [{ ...SAMPLE_SNAPSHOT.tools[0], tier: 'eager:name', nameBytes: 13 }],
    stats: { ...SAMPLE_SNAPSHOT.stats, nameOnlyToolCount: 1, nameOnlyOverheadBytes: 79 },
  }
  let savedConfig
  const { ctx, registrations, dictionaries } = createClientContext(async (operation, payload) => {
    if (operation === 'snapshot') return { ok: true, value: { ok: true, value: activeSnapshot } }
    if (operation === 'save') {
      savedConfig = payload.config
      activeSnapshot = { ...activeSnapshot, config: payload.config, configHash: 'hash-saved' }
      return { ok: true, value: { ok: true, value: { config: payload.config, configHash: 'hash-saved' } } }
    }
    return { ok: true, value: { ok: true, value: {} } }
  })
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const injected = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => {
    assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key)
    assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key)
    return en[key]
  }
  assert.equal(en.tierName, 'Name only')
  assert.equal(zh.tierName, '仅名称')
  assert.equal(en.filterEager, 'Eager')
  assert.equal(zh.filterEager, '常驻')
  assert.equal(en.statNameOnly, 'name only')
  assert.equal(zh.statNameOnly, '仅名称')
  const plain = value => JSON.parse(JSON.stringify(value))
  harness.render(section.component, { t, ...injected })
  await new Promise(resolve => setTimeout(resolve, 20))
  const selectFor = label => flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === label)
  const defaultSelect = selectFor(en.defaultTier)
  assert.equal(defaultSelect.props.value, 'eager:full')
  const optionNodes = flattenNodes(defaultSelect).filter(n => n && typeof n === 'object' && n.type === 'option')
  assert.deepEqual(optionNodes.map(option => option.props.value), ['eager:full', 'eager:summary', 'eager:name', 'on-demand', 'disabled'])
  assert.deepEqual(optionNodes.map(option => option.children.join('')), [en.tierFull, en.tierSummary, en.tierName, en.tierOnDemand, en.tierDisabled])
  const nodes = flattenNodes(harness.getTree())
  const pills = nodes.filter(n => n && typeof n === 'object' && n.props?.className === 'curate-pill')
  assert.equal(pills.length, 5)
  const pillTexts = pills.map(pill => flattenNodes(pill).filter(x => typeof x === 'string').join(''))
  assert.ok(pillTexts.some(text => text.startsWith(en.filterEager + ' (')))
  assert.equal(pillTexts.some(text => text.startsWith('Name only')), false)
  const toolLabel = en.toolTierLabel + ' web_search'
  let toolSelect = selectFor(toolLabel)
  assert.equal(toolSelect.props.value, 'eager:name')
  toolSelect.props.onChange({ target: { value: 'eager:full' } })
  assert.deepEqual(plain(injected.store.draft.capabilities.items), {})
  toolSelect = selectFor(toolLabel)
  assert.equal(toolSelect.props.value, 'eager:full')
  toolSelect.props.onChange({ target: { value: 'eager:name' } })
  assert.equal(selectFor(toolLabel).props.value, 'eager:name')
  selectFor(en.defaultTier).props.onChange({ target: { value: 'eager:name' } })
  assert.deepEqual(plain(injected.store.draft.capabilities), { defaultAvailability: 'eager', defaultDisclosure: 'name', items: {} })
  assert.equal(selectFor(en.defaultTier).props.value, 'eager:name')
  assert.equal(selectFor(toolLabel).props.value, 'eager:name')
  const saveButton = flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'button' && n.children?.includes('Save'))
  assert.ok(saveButton)
  saveButton.props.onClick()
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.ok(savedConfig)
  assert.deepEqual(plain(savedConfig.capabilities), { defaultAvailability: 'eager', defaultDisclosure: 'name', items: {} })
  assert.deepEqual(plain(savedConfig.prompt), { hidden: [], overrides: {}, append: [] })
})

test('draft budget adds nameBytes and one shared header with exact typed newlines and legend count', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const budgetSnapshot = {
    ...SAMPLE_SNAPSHOT,
    configHash: 'hash-budget',
    config: {
      prompt: { hidden: [], overrides: {}, append: [] },
      capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} },
    },
    sections: [
      { name: 'tools:sdk', order: 5000, bytes: 1000, hidden: false, overridden: false, appended: false, locked: true },
    ],
    tools: [
      { name: 'alpha', description: 'Alpha tool', availability: 'eager', disclosure: 'full', tier: 'eager:full', bytes: 35, fullBytes: 40, summaryBytes: 30, nameBytes: 7, group: { id: 'builtin', kind: 'builtin', server: null, shortName: 'alpha' }, locked: false },
      { name: 'mcp__srv__beta', description: 'Beta tool', availability: 'eager', disclosure: 'full', tier: 'eager:full', bytes: 45, fullBytes: 50, summaryBytes: 35, nameBytes: 8, group: { id: 'mcp:srv', kind: 'mcp', server: 'srv', shortName: 'beta' }, locked: false },
    ],
    stats: {
      ...SAMPLE_SNAPSHOT.stats,
      toolCount: 2, hiddenToolCount: 0, summarizedToolCount: 0, nameOnlyToolCount: 0,
      sdkBytes: 1000, steadySdkBytes: 1000, sdkOverheadBytes: 100, sdkSavedBytes: 0,
      promptBytes: 1000, steadyPromptBytes: 1000, steadySavedBytes: 0,
      nonSdkPromptBytes: 0, steadyNonSdkPromptBytes: 0,
      hiddenSectionCount: 0, overriddenSectionCount: 0, appendedCount: 0,
      nameOnlyOverheadBytes: 79,
    },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: budgetSnapshot } }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const injected = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  const t = key => {
    assert.ok(Object.hasOwn(en, key), 'missing EN: ' + key)
    assert.ok(Object.hasOwn(zh, key), 'missing ZH: ' + key)
    return en[key]
  }
  harness.render(section.component, { t, ...injected })
  await new Promise(resolve => setTimeout(resolve, 20))
  const selectFor = label => flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === label)
  const plain = value => JSON.parse(JSON.stringify(value))
  const texts = () => flattenNodes(harness.getTree()).filter(n => typeof n === 'string')
  const metas = () => flattenNodes(harness.getTree())
    .filter(n => n && typeof n === 'object' && n.props?.className === 'curate-group-meta')
    .map(n => flattenNodes(n).filter(x => typeof x === 'string').join(''))
  assert.ok(texts().includes('2 tools · 0 hidden'))
  let betaSelect = selectFor(en.toolTierLabel + ' mcp__srv__beta')
  assert.equal(betaSelect.props.value, 'eager:full')
  betaSelect.props.onChange({ target: { value: 'eager:name' } })
  assert.deepEqual(plain(injected.store.draft.capabilities.items), { mcp__srv__beta: { availability: 'eager', disclosure: 'name' } })
  let currentTexts = texts()
  assert.ok(currentTexts.includes('≈ 229 B'))
  assert.ok(currentTexts.includes('smaller 771 B (77%)'))
  assert.ok(currentTexts.includes('Built-in SDK 191 B'))
  assert.ok(currentTexts.includes('MCP SDK 38 B'))
  assert.ok(currentTexts.includes('2 tools · 0 hidden · 1 name only'))
  let currentMetas = metas()
  assert.ok(currentMetas.includes('1 · 40 B'))
  assert.ok(currentMetas.some(meta => meta.startsWith('1 · 8 B / 50 B')))

  selectFor(en.defaultTier).props.onChange({ target: { value: 'eager:name' } })
  assert.deepEqual(plain(injected.store.draft.capabilities), { defaultAvailability: 'eager', defaultDisclosure: 'name', items: {} })
  assert.equal(selectFor(en.defaultTier).props.value, 'eager:name')
  assert.equal(selectFor(en.toolTierLabel + ' mcp__srv__beta').props.value, 'eager:name')
  currentTexts = texts()
  assert.ok(currentTexts.includes('≈ 194 B'))
  assert.ok(currentTexts.includes('smaller 806 B (81%)'))
  assert.ok(currentTexts.includes('Built-in SDK 91 B'))
  assert.ok(currentTexts.includes('MCP SDK 103 B'))
  assert.ok(currentTexts.includes('2 tools · 0 hidden · 2 name only'))
  currentMetas = metas()
  assert.ok(currentMetas.includes('1 · 7 B / 40 B'))
  assert.ok(currentMetas.includes('1 · 8 B / 50 B'))

  selectFor(en.defaultTier).props.onChange({ target: { value: 'eager:full' } })
  currentTexts = texts()
  assert.ok(currentTexts.includes('1000 B'))
  assert.equal(currentTexts.some(text => text.startsWith('≈ ')), false)
  assert.ok(currentTexts.includes('2 tools · 0 hidden'))
  currentMetas = metas()
  assert.ok(currentMetas.includes('1 · 40 B'))
  assert.ok(currentMetas.includes('1 · 50 B'))

  betaSelect = selectFor(en.toolTierLabel + ' mcp__srv__beta')
  betaSelect.props.onChange({ target: { value: 'eager:summary' } })
  assert.deepEqual(plain(injected.store.draft.capabilities.items), { mcp__srv__beta: { availability: 'eager', disclosure: 'summary' } })
  currentTexts = texts()
  assert.ok(currentTexts.includes('≈ 179 B'))
  assert.ok(currentTexts.includes('Built-in SDK 95 B'))
  assert.ok(currentTexts.includes('MCP SDK 84 B'))
  assert.ok(currentTexts.includes('2 tools · 0 hidden'))
  assert.ok(metas().some(meta => meta.startsWith('1 · 35 B / 50 B')))
})

test('disclosure note covers summary and name-only and appears for every non-full effective tier including default', async () => {
  const inspectCapabilities = async capabilities => {
    const harness = createReactHarness()
    const plugin = loadClient(harness.React)
    const snapshot = {
      ...SAMPLE_SNAPSHOT,
      configHash: 'hash-note',
      config: { prompt: { hidden: [], overrides: {}, append: [] }, capabilities },
      tools: [{ ...SAMPLE_SNAPSHOT.tools[0], tier: 'eager:full', nameBytes: 13 }],
      stats: { ...SAMPLE_SNAPSHOT.stats, nameOnlyToolCount: 0, nameOnlyOverheadBytes: 79 },
    }
    const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: snapshot } }))
    plugin.apply(ctx)
    const section = registrations.find(entry => entry.options.name === 'settings.section')
    const { rpc } = section.options.inject()
    const en = dictionaries[0].copy.en
    const zh = dictionaries[0].copy.zh
    harness.render(section.component, { t: key => en[key], rpc })
    await new Promise(resolve => setTimeout(resolve, 20))
    return { texts: flattenNodes(harness.getTree()).filter(n => typeof n === 'string'), en, zh }
  }
  const full = await inspectCapabilities({ defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} })
  assert.equal(full.texts.includes(full.en.disclosureNote), false)
  assert.ok(full.en.disclosureNote.includes('Name only lists the binding name and removes its declaration; call curate_describe first.'))
  assert.ok(full.en.disclosureNote.includes('Summary only keeps the declaration with a one-line description.'))
  assert.ok(full.zh.disclosureNote.includes('仅名称') && full.zh.disclosureNote.includes('仅摘要'))
  for (const [label, item] of [
    ['summary', { availability: 'eager', disclosure: 'summary' }],
    ['name-only', { availability: 'eager', disclosure: 'name' }],
    ['on-demand', { availability: 'on-demand', disclosure: 'name' }],
    ['disabled', { availability: 'disabled', disclosure: 'name' }],
  ]) {
    const result = await inspectCapabilities({ defaultAvailability: 'eager', defaultDisclosure: 'full', items: { web_search: item } })
    assert.ok(result.texts.includes(result.en.disclosureNote), label)
  }
  const defaultName = await inspectCapabilities({
    defaultAvailability: 'eager',
    defaultDisclosure: 'name',
    items: { web_search: { availability: 'eager', disclosure: 'full' } },
  })
  assert.ok(defaultName.texts.includes(defaultName.en.disclosureNote))
})

test('prompt tool hints use name-only copy when every matching tool is name-only', async () => {
  const harness = createReactHarness()
  const plugin = loadClient(harness.React)
  const hintSnapshot = {
    ...SAMPLE_SNAPSHOT,
    configHash: 'hash-hint',
    config: {
      prompt: { hidden: [], overrides: {}, append: [] },
      capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'name', items: {} },
    },
    sections: [
      { name: 'tool:read', order: 100, bytes: 20, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'mcp:rea', order: 200, bytes: 20, hidden: false, overridden: false, appended: false, locked: false },
      { name: 'tools:sdk', order: 5000, bytes: 2048, hidden: false, overridden: false, appended: false, locked: true },
    ],
    tools: [
      { name: 'read', description: 'Read file', availability: 'eager', disclosure: 'name', tier: 'eager:name', bytes: 200, fullBytes: 200, summaryBytes: 180, nameBytes: 7, group: { id: 'builtin', kind: 'builtin', server: null, shortName: 'read' }, locked: false },
      { name: 'mcp__rea__open', description: 'Open file', availability: 'eager', disclosure: 'name', tier: 'eager:name', bytes: 300, fullBytes: 300, summaryBytes: 280, nameBytes: 18, group: { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'open' }, locked: false },
      { name: 'mcp__rea__dump', description: 'Dump file', availability: 'eager', disclosure: 'name', tier: 'eager:name', bytes: 300, fullBytes: 300, summaryBytes: 280, nameBytes: 18, group: { id: 'mcp:rea', kind: 'mcp', server: 'rea', shortName: 'dump' }, locked: false },
      { name: 'curate_search', description: 'Search', availability: 'eager', disclosure: 'full', tier: 'eager:full', bytes: 200, fullBytes: 200, summaryBytes: 200, nameBytes: 14, group: { id: 'curate', kind: 'curate', server: null, shortName: 'curate_search' }, locked: true },
    ],
    stats: { ...SAMPLE_SNAPSHOT.stats, toolCount: 4, nameOnlyToolCount: 3, nameOnlyOverheadBytes: 79 },
  }
  const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: hintSnapshot } }))
  plugin.apply(ctx)
  const section = registrations.find(entry => entry.options.name === 'settings.section')
  const { rpc } = section.options.inject()
  const en = dictionaries[0].copy.en
  const zh = dictionaries[0].copy.zh
  assert.equal(en.toolsNameOnlyHint, 'Tools available by name only')
  assert.equal(zh.toolsNameOnlyHint, '对应工具仅按名称可见')
  const t = key => en[key]
  harness.render(section.component, { t, rpc })
  await new Promise(resolve => setTimeout(resolve, 20))
  const promptTab = flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.props?.id === 'curate-tab-prompt')
  promptTab.props.onClick()
  const texts = flattenNodes(harness.getTree()).filter(n => typeof n === 'string')
  assert.equal(texts.filter(text => text.includes(en.toolsNameOnlyHint)).length, 2)
  assert.equal(texts.some(text => text.includes(en.toolsOnDemandHint)), false)
})

test('client tier mirror matches exposureOf for all five server tiers in both directions', async () => {
  const modes = [
    { availability: 'eager', disclosure: 'full' },
    { availability: 'eager', disclosure: 'summary' },
    { availability: 'eager', disclosure: 'name' },
    { availability: 'on-demand', disclosure: 'full' },
    { availability: 'disabled', disclosure: 'full' },
  ]
  for (const mode of modes) {
    const capabilities = { defaultAvailability: mode.availability, defaultDisclosure: mode.disclosure, items: {} }
    const tier = exposureOf(normalizePolicy(capabilities), 'web_search').tier
    const harness = createReactHarness()
    const plugin = loadClient(harness.React)
    const snapshot = {
      ...SAMPLE_SNAPSHOT,
      configHash: 'hash-parity-' + tier,
      config: { prompt: { hidden: [], overrides: {}, append: [] }, capabilities },
      tools: [{ ...SAMPLE_SNAPSHOT.tools[0], tier }],
      stats: { ...SAMPLE_SNAPSHOT.stats, nameOnlyOverheadBytes: 79 },
    }
    const { ctx, registrations, dictionaries } = createClientContext(async () => ({ ok: true, value: { ok: true, value: snapshot } }))
    plugin.apply(ctx)
    const section = registrations.find(entry => entry.options.name === 'settings.section')
    const injected = section.options.inject()
    const en = dictionaries[0].copy.en
    harness.render(section.component, { t: key => en[key], ...injected })
    await new Promise(resolve => setTimeout(resolve, 20))
    const nodes = flattenNodes(harness.getTree())
    const selectFor = label => nodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === label)
    const defaultSelect = selectFor(en.defaultTier)
    assert.equal(defaultSelect.props.value, tier)
    assert.equal(selectFor(en.toolTierLabel + ' web_search').props.value, tier)
    defaultSelect.props.onChange({ target: { value: tier } })
    const draftCapabilities = injected.store.draft?.capabilities ?? snapshot.config.capabilities
    assert.equal(exposureOf(normalizePolicy(draftCapabilities), 'web_search').tier, tier)
    const after = flattenNodes(harness.getTree()).find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === en.defaultTier)
    assert.equal(after.props.value, tier)
  }
})

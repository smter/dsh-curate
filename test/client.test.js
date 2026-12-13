import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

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
  const remote = {
    async $mount() {
      mountCount += 1
      const ns = { invoke }
      services.set('remote.curateRpc', ns)
      remote.curateRpc = ns
      return async () => { services.delete('remote.curateRpc'); delete remote.curateRpc }
    },
  }
  const ctx = {
    remote,
    get: key => services.get(key),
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
  return { ctx, registrations, dictionaries, stats: () => ({ mountCount, injectCalls }) }
}

const SAMPLE_SNAPSHOT = {
  observedAt: 1700000000000,
  configHash: 'abcd1234',
  config: {
    prompt: { hidden: [], overrides: {}, append: [] },
    capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} },
  },
  sections: [{ name: 'harness:identity', order: -1000, bytes: 48, hidden: false, overridden: false, appended: false, locked: false }],
  tools: [{ name: 'web_search', description: 'Search web', availability: 'eager', disclosure: 'full', bytes: 2048, locked: false }],
  stats: {
    toolCount: 1,
    hiddenToolCount: 0,
    summarizedToolCount: 0,
    sdkBytes: 2048,
    visibleSdkBytes: 2048,
    savedBytes: 0,
    promptBytes: 4096,
    promptVisibleBytes: 4096,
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
  const { ctx, registrations, stats } = createClientContext(async (operation, payload) => {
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

  const conflict = await rpc('save', { config: SAMPLE_SNAPSHOT.config, expectedConfigHash: 'old' })
  assert.equal(conflict.ok, false)
  assert.equal(conflict.error.code, 'config/conflict')
  assert.equal(conflict.error.message, 'stale hash')

  const sec = await rpc('section', { name: 'harness:identity' })
  assert.equal(sec.ok, true)
  assert.equal(sec.value.text, 'raw text')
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

  const bridgeSelect = nodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Availability curate_search')
  assert.equal(bridgeSelect?.props.value, 'eager')
  assert.equal(bridgeSelect?.props.disabled, true)

  const resetBtn = nodes.find(n => n && typeof n === 'object' && n.type === 'button' && n.props?.['aria-label'] === 'Reset web_search')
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

test('CurateSection renders unified budget bar with live estimation and keyboard tab switching', async () => {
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
      sdkBytes: 10000, visibleSdkBytes: 10000, sdkOverheadBytes: 1000, savedBytes: 0,
      promptBytes: 11000, promptVisibleBytes: 11000, totalSavedBytes: 0,
      nonSdkPromptBytes: 1000, nonSdkPromptVisibleBytes: 1000,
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
  assert.ok(initialTexts.some(text => text.includes('Prompt text')))
  assert.ok(initialTexts.some(text => text.includes('MCP SDK')))

  const mcpSelect = initialNodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Availability mcp__rea__open')
  mcpSelect.props.onChange({ target: { value: 'on-demand' } })
  const afterEditNodes = flattenNodes(harness.getTree())
  const afterEditTexts = afterEditNodes.filter(n => typeof n === 'string')
  assert.ok(afterEditTexts.some(text => text.startsWith('≈ ')))
  assert.ok(afterEditTexts.some(text => text.includes('saved') && text.includes('%')))

  const tablist = afterEditNodes.find(n => n && typeof n === 'object' && n.props?.role === 'tablist')
  tablist.props.onKeyDown({ key: 'ArrowRight', preventDefault() {} })
  const switchedNodes = flattenNodes(harness.getTree())
  assert.ok(switchedNodes.some(n => n && typeof n === 'object' && n.props?.id === 'curate-panel-prompt'))
})

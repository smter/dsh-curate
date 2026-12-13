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

  const mcpSelect = initialNodes.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Exposure for mcp__rea__open')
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
      sdkBytes: 10000, visibleSdkBytes: 10000, sdkOverheadBytes: 300,
      promptBytes: 10048, promptVisibleBytes: 10048, nonSdkPromptBytes: 48, nonSdkPromptVisibleBytes: 48,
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

  // Disclosure warning hidden until something is disabled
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

  // Preset 'core-only' sets default on-demand and keeps read/bash eager without auto-saving
  const presetSelect = customOnly.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Quick presets')
  presetSelect.props.onChange({ target: { value: 'core-only' } })
  const afterPreset = flattenNodes(harness.getTree())
  const defaultSelect = afterPreset.find(n => n && typeof n === 'object' && n.type === 'select' && n.props?.['aria-label'] === 'Default policy')
  assert.equal(defaultSelect.props.value, 'on-demand')
  assert.equal(afterPreset.includes(en.disclosureNote), false)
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

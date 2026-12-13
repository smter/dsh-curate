/**
 * dsh-curate: curate what the official PTC environment shows.
 *
 * Two surfaces:
 * 1. Prompt sections: hide, rewrite, or append sections inside the
 *    `system-prompt/assemble` waterfall. Section registration alone cannot
 *    override a preset-scoped section.
 * 2. Capability disclosure: the official PTC registry renders every program
 *    binding into `tools:sdk` and exposes no binding reader. Curation edits
 *    that rendered section and serves search/describe from the same parse.
 *
 * Hiding a binding is disclosure, not authorization: the retained runtime still
 * binds it, so a program that already knows the name can call it.
 */

import { applyPromptPolicy, normalizePromptPolicy } from './lib/prompt.js'
import { availabilityOf, disclosureOf, normalizePolicy } from './lib/policy.js'
import { buildCatalog, describeEntry, searchCatalog } from './lib/catalog.js'
import { isBridgeTool } from './lib/bridge.js'
import { buildSnapshot, describeSnapshot, hashConfig, isStaleSave } from './lib/snapshot.js'
import { RPC_PACKAGE, RPC_REMOTE, RPC_SERVICE, rpcBinding } from './lib/rpc.js'
import { parseSdk, renderSdk } from './lib/sdk.js'

/** Cordis plugin name. */
export const name = 'dsh-curate'
/** Services this plugin reads. */
export const inject = ['tools', 'systemPrompt']

// The last completed assembly outlives a plugin reload, so saving configuration
// does not blank the settings page until the next model request. A process-wide
// symbol survives module re-evaluation; a Host restart clears it.
const LAST_ASSEMBLY = Symbol.for('dsh-curate.last-assembly')
let lastAssembly = globalThis[LAST_ASSEMBLY]
  ?? { at: null, sections: [], entries: [], sdkText: '', sdkBytes: 0, visibleSdkBytes: 0 }

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

function sessionKey(context) {
  const id = context?.session?.id
  return typeof id === 'string' && id.length > 0 ? id : 'unknown-session'
}

function clip(value, max) {
  if (typeof value !== 'string') return ''
  return value.length <= max ? value : value.slice(0, max) + '…'
}

function textResult(text) {
  return [{ type: 'text', text }]
}

function toolDefinition({ name: toolName, description, parameters, output, execute }) {
  return {
    name: toolName,
    description,
    parameters,
    output: { schema: output.schema, render: output.render },
    host: 'independent',
    isConcurrencySafe: () => true,
    execute,
  }
}

function hiddenFor(parsed, policy) {
  const hidden = new Set()
  for (const entry of parsed.entries) {
    if (isBridgeTool(entry.name)) continue
    if (availabilityOf(policy, entry.name) !== 'eager') hidden.add(entry.name)
  }
  return hidden
}

function summarizedFor(parsed, policy) {
  const summarized = new Set()
  for (const entry of parsed.entries) {
    if (isBridgeTool(entry.name)) continue
    if (availabilityOf(policy, entry.name) === 'eager' && disclosureOf(policy, entry.name) === 'summary') {
      summarized.add(entry.name)
    }
  }
  return summarized
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{prompt?: unknown, capabilities?: unknown}} config - row configuration.
 */
export function apply(ctx, config) {
  const promptPolicy = normalizePromptPolicy(config?.prompt)
  const policy = normalizePolicy(config?.capabilities)
  const state = {
    catalogs: new Map(),
    sections: new Map(),
    sdk: new Map(),
    last: lastAssembly,
  }
  // A restart (including a settings save) empties per-instance maps. Seed the
  // last observed projection so bridge tools and the page keep answering.
  const seedCatalog = lastAssembly.entries.length === 0 ? undefined : buildCatalog({ entries: lastAssembly.entries }, policy)
  const seedSections = lastAssembly.sections

  ctx.on('system-prompt/assemble', async (assembly, context, next) => {
    const projected = await next()
    try {
      const rawSections = projected.sections.map(section => ({
        name: section.name,
        order: section.order,
        text: typeof section.text === 'string' ? section.text : '',
      }))
      const sections = applyPromptPolicy(projected.sections, promptPolicy)
      const sdkIndex = sections.findIndex(section => section.name === 'tools:sdk')
      const sdk = sdkIndex === -1 ? undefined : sections[sdkIndex]
      let entries = []
      let sdkBytes = 0
      let visibleSdkBytes = 0
      let sdkText = ''
      if (sdk !== undefined && typeof sdk.text === 'string' && sdk.text.length > 0) {
        sdkText = sdk.text
        sdkBytes = Buffer.byteLength(sdk.text, 'utf8')
        const parsed = parseSdk(sdk.text)
        if (parsed !== undefined) {
          entries = parsed.entries
          const catalog = buildCatalog(parsed, policy)
          const hidden = hiddenFor(parsed, policy)
          const summarized = summarizedFor(parsed, policy)
          state.catalogs.set(sessionKey(context), catalog)
          const sdkInfo = {
            declared: parsed.entries.filter(entry => !hidden.has(entry.name)).map(entry => entry.name),
            hidden: [...hidden],
          }
          state.sdk.set(sessionKey(context), sdkInfo)
          const renderedSdk = renderSdk(parsed, hidden, summarized)
          sections[sdkIndex] = { ...sdk, text: renderedSdk }
          visibleSdkBytes = Buffer.byteLength(renderedSdk, 'utf8')
        } else {
          visibleSdkBytes = sdkBytes
        }
      }
      const sectionRows = sections.map(section => ({
        name: section.name,
        order: section.order,
        text: typeof section.text === 'string' ? section.text : '',
      }))
      state.sections.set(sessionKey(context), sectionRows)
      lastAssembly = { at: Date.now(), sections: rawSections, entries, sdkText, sdkBytes, visibleSdkBytes }
      globalThis[LAST_ASSEMBLY] = lastAssembly
      state.last = lastAssembly
      return { ...projected, sections }
    } catch (error) {
      ctx.logger?.warn?.('curate: assembly transform failed; leaving the official assembly unchanged', error)
      return projected
    }
  })

  const searchTool = toolDefinition({
    name: 'curate_search',
    description: 'Search capabilities hidden by curation. Returns names and short descriptions; call curate_describe for signatures before using one.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string', description: 'Case-insensitive literal matched against names and descriptions; omit to list everything discoverable.' },
        limit: { type: 'number', description: 'Maximum rows, 1 to 50. Defaults to 20.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['tools'],
        properties: {
          tools: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['name', 'availability'],
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
                availability: { type: 'string' },
              },
            },
          },
          note: { type: 'string' },
        },
      },
      render: (_args, value) => textResult(
        value.tools.length === 0
          ? value.note ?? 'No discoverable capabilities matched.'
          : value.tools.map(tool => '- ' + tool.name + (tool.description.length > 0 ? ': ' + tool.description : '')).join('\n')
            + (value.note === undefined ? '' : '\n\n' + value.note),
      ),
    },
    async execute(args, exec) {
      const catalog = state.catalogs.get(exec?.agent?.session?.id) ?? seedCatalog
      if (catalog === undefined) return { tools: [], note: 'No PTC assembly has been observed yet; retry on the next program call.' }
      const limit = Number.isFinite(args.limit) ? Math.max(1, Math.min(50, Math.trunc(args.limit))) : 20
      const rows = searchCatalog(catalog, typeof args.query === 'string' ? args.query : '', limit)
      const result = {
        tools: rows.map(row => ({
          name: row.name,
          description: clip(row.description.replaceAll('\n', ' '), 200),
          availability: row.availability,
        })),
      }
      if (rows.length === 0) result.note = 'No matching capability. Broaden the query or check that the name is not disabled.'
      return result
    },
  })

  const describeTool = toolDefinition({
    name: 'curate_describe',
    description: 'Return the TypeScript declaration and call form for curated capabilities. Use the returned name with tools["name"](arguments).',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['names'],
      properties: {
        names: { type: 'array', items: { type: 'string' }, description: 'Capability names returned by curate_search.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: { text: { type: 'string' } },
      },
      render: (_args, value) => textResult(value.text),
    },
    async execute(args, exec) {
      const catalog = state.catalogs.get(exec?.agent?.session?.id) ?? seedCatalog
      if (catalog === undefined) return { text: 'No PTC assembly has been observed yet; retry on the next program call.' }
      const requested = Array.isArray(args.names) ? args.names.filter(value => typeof value === 'string') : []
      const found = []
      const missing = []
      for (const name of requested) {
        const entry = catalog.get(name)
        if (entry === undefined) missing.push(name)
        else found.push(describeEntry(entry))
      }
      const body = found.length === 0 ? 'No requested capability is catalogued.' : found.join('\n\n')
      return {
        text: missing.length === 0
          ? body
          : body + '\n\nNot found or not discoverable: ' + missing.join(', '),
      }
    },
  })

  const promptTool = toolDefinition({
    name: 'curate_prompt',
    description: 'List the system-prompt sections of the latest assembly with their order and size, plus the active curation policy.',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: { text: { type: 'string' } },
      },
      render: (_args, value) => textResult(value.text),
    },
    async execute(_args, exec) {
      const sections = state.sections.get(exec?.agent?.session?.id) ?? seedSections
      if (sections === undefined) return { text: 'No assembly observed yet.' }
      const rows = sections.map(section => section.order + '  ' + section.name + '  (' + Buffer.byteLength(section.text, 'utf8') + ' B)')
      const sdkInfo = state.sdk.get(exec?.agent?.session?.id)
      const sdkLines = sdkInfo === undefined
        ? ['SDK: (not observed)']
        : ['SDK declared (' + sdkInfo.declared.length + '): ' + sdkInfo.declared.join(', '),
          'Hidden from SDK (' + sdkInfo.hidden.length + '): ' + (sdkInfo.hidden.length === 0 ? '(none)' : sdkInfo.hidden.join(', '))]
      return {
        text: 'Sections:\n' + rows.join('\n')
          + '\n' + sdkLines.join('\n')
          + '\n\nPolicy:\n  default availability: ' + policy.defaultAvailability
          + '\n  default disclosure: ' + policy.defaultDisclosure
          + '\n  items: ' + (Object.keys(policy.items).length === 0 ? '(none)' : JSON.stringify(policy.items))
          + '\n  hidden sections: ' + (promptPolicy.hidden.length === 0 ? '(none)' : promptPolicy.hidden.join(', '))
          + '\n  overrides: ' + (Object.keys(promptPolicy.overrides).length === 0 ? '(none)' : Object.keys(promptPolicy.overrides).join(', '))
          + '\n  appended: ' + (promptPolicy.append.length === 0 ? '(none)' : promptPolicy.append.map(entry => entry.name).join(', ')),
      }
    },
  })

  const snapshotTool = toolDefinition({
    name: 'curate_snapshot',
    description: 'Report the latest assembly: prompt sections with sizes, capability availability, and SDK byte savings.',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: { text: { type: 'string' } },
      },
      render: (_args, value) => textResult(value.text),
    },
    async execute() {
      return { text: describeSnapshot(currentSnapshot()) }
    },
  })

  function currentSnapshot() {
    return buildSnapshot({ config: { prompt: promptPolicy, capabilities: policy }, last: state.last })
  }

  function failure(code, message) {
    return { ok: false, error: { code, message } }
  }

  async function savePolicy(raw, expectedConfigHash) {
    const entry = ctx.fiber?.entry
    const editor = ctx.get('configEditor')
    if (entry === undefined || editor === undefined) {
      return failure('config/unavailable', 'This profile cannot persist plugin configuration.')
    }
    const next = {
      prompt: normalizePromptPolicy(raw?.prompt),
      capabilities: normalizePolicy(raw?.capabilities),
    }
    const currentHash = hashConfig({ prompt: promptPolicy, capabilities: policy })
    if (isStaleSave(expectedConfigHash, currentHash)) {
      return failure('config/conflict', 'Another writer changed the curation policy. Select Read latest and apply the edit again.')
    }
    try {
      await editor.edit(entry, current => ({ ...(isObject(current) ? current : {}), ...next }))
    } catch (error) {
      return failure('config/rejected', error instanceof Error ? error.message : String(error))
    }
    return { ok: true, value: { config: next, configHash: hashConfig(next) } }
  }

  async function invokeRpc(operation, payload) {
    try {
      if (operation === 'snapshot') return { ok: true, value: currentSnapshot() }
      if (operation === 'section') {
        const name = isObject(payload) && typeof payload.name === 'string' ? payload.name : ''
        const section = state.last.sections.find(candidate => candidate.name === name)
        return section === undefined
          ? failure('section/unknown', 'No observed section named ' + JSON.stringify(name) + '.')
          : { ok: true, value: { name, text: section.text } }
      }
      if (operation === 'save') return await savePolicy(payload?.config, payload?.expectedConfigHash)
      return failure('rpc/unknown', 'Unknown curate operation ' + JSON.stringify(operation) + '.')
    } catch (error) {
      return failure('rpc/failed', error instanceof Error ? error.message : String(error))
    }
  }

  ctx.effect(function* () {
    yield ctx.tools.register(searchTool)
    yield ctx.tools.register(describeTool)
    yield ctx.tools.register(promptTool)
    yield ctx.tools.register(snapshotTool)
  })

  const service = { invoke: invokeRpc }
  service.typertRemote = rpcBinding(service)
  ctx.effect(function* () {
    yield ctx.provide(RPC_SERVICE, service)
  }, 'curate: settings Remote service')

  ctx.inject(['typert'], scope => {
    scope.effect(() => scope.typert.register({
      package: RPC_PACKAGE,
      face: 'host',
      schemas: [],
      model: { services: [], events: [], objects: [] },
      invocations: RPC_REMOTE.descriptors,
    }), 'curate: settings Remote definition')
  })

  ctx.logger?.info?.('curate: active (' + policy.defaultAvailability + ' default, ' + Object.keys(policy.items).length + ' item rules)')
}

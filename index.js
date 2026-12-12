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
import { availabilityOf, normalizePolicy } from './lib/policy.js'
import { buildCatalog, describeEntry, searchCatalog } from './lib/catalog.js'
import { parseSdk, renderSdk } from './lib/sdk.js'

/** Cordis plugin name. */
export const name = 'dsh-curate'
/** Services this plugin reads. */
export const inject = ['tools', 'systemPrompt']

const BRIDGE_NAMES = Object.freeze(['curate_search', 'curate_describe', 'curate_prompt'])
const SESSION_KEY = 'global'

function sessionKey(context) {
  const id = context?.session?.id
  return typeof id === 'string' && id.length > 0 ? id : SESSION_KEY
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
    if (BRIDGE_NAMES.includes(entry.name)) continue
    if (availabilityOf(policy, entry.name) !== 'eager') hidden.add(entry.name)
  }
  return hidden
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{prompt?: unknown, capabilities?: unknown}} config - row configuration.
 */
export function apply(ctx, config) {
  const promptPolicy = normalizePromptPolicy(config?.prompt)
  const policy = normalizePolicy(config?.capabilities)
  const state = { catalogs: new Map(), sections: new Map(), sdk: new Map() }

  ctx.on('system-prompt/assemble', async (assembly, context, next) => {
    const projected = await next()
    try {
      const sections = applyPromptPolicy(projected.sections, promptPolicy)
      const sdk = sections.find(section => section.name === 'tools:sdk')
      if (sdk !== undefined && typeof sdk.text === 'string' && sdk.text.length > 0) {
        const parsed = parseSdk(sdk.text)
        if (parsed !== undefined) {
          const catalog = buildCatalog(parsed, policy)
          const hidden = hiddenFor(parsed, policy)
          state.catalogs.set(sessionKey(context), catalog)
          state.catalogs.set(SESSION_KEY, catalog)
          const sdkInfo = {
            declared: parsed.entries.filter(entry => !hidden.has(entry.name)).map(entry => entry.name),
            hidden: [...hidden],
          }
          state.sdk.set(sessionKey(context), sdkInfo)
          state.sdk.set(SESSION_KEY, sdkInfo)
          sdk.text = renderSdk(parsed, hidden)
        }
      }
      const sectionRows = sections.map(section => ({
        name: section.name,
        order: section.order,
        text: typeof section.text === 'string' ? section.text : '',
      }))
      state.sections.set(sessionKey(context), sectionRows)
      state.sections.set(SESSION_KEY, sectionRows)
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
      const catalog = state.catalogs.get(exec?.agent?.session?.id) ?? state.catalogs.get(SESSION_KEY)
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
      const catalog = state.catalogs.get(exec?.agent?.session?.id) ?? state.catalogs.get(SESSION_KEY)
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
      const sections = state.sections.get(exec?.agent?.session?.id) ?? state.sections.get(SESSION_KEY)
      if (sections === undefined) return { text: 'No assembly observed yet.' }
      const rows = sections.map(section => section.order + '  ' + section.name + '  (' + Buffer.byteLength(section.text, 'utf8') + ' B)')
      const sdkInfo = state.sdk.get(exec?.agent?.session?.id) ?? state.sdk.get(SESSION_KEY)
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

  ctx.effect(function* () {
    yield ctx.tools.register(searchTool)
    yield ctx.tools.register(describeTool)
    yield ctx.tools.register(promptTool)
  })

  ctx.logger?.info?.('curate: active (' + policy.defaultAvailability + ' default, ' + Object.keys(policy.items).length + ' item rules)')
}
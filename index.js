/**
 * dsh-curate: curate what the official PTC environment shows.
 *
 * Policy is global and durable. An observation belongs to the Agent/session
 * that assembled it; the settings page keeps only an explicitly labelled
 * latest-PTC observation that no agent tool reads.
 */

import { applyPromptPolicy, normalizePromptPolicy } from './lib/prompt.js'
import { exposureLabel, exposureOf, normalizePolicy, sdkExposureSets } from './lib/policy.js'
import { buildCatalog, describeEntry, searchCatalog } from './lib/catalog.js'
import { buildSnapshot, describeSnapshot, hashConfig, isStaleSave, normalizeStoredConfig } from './lib/snapshot.js'
import { createObservationStore } from './lib/observations.js'
import { RPC_PACKAGE, RPC_REMOTE, RPC_SERVICE, rpcBinding } from './lib/rpc.js'
import { parseSdk, renderSdk } from './lib/sdk.js'

/** Cordis plugin name. */
export const name = 'dsh-curate'
/** Services this plugin reads. */
export const inject = ['tools', 'systemPrompt']

const LAST_OBSERVATION = Symbol.for('dsh-curate.last-observation')
const OBSERVATION_FORMAT = 'sectioned'
const EMPTY_OBSERVATION = Object.freeze({
  at: null,
  sessionId: null,
  sections: [],
  effectiveSections: [],
  entries: [],
  sdkText: '',
  sdkBytes: 0,
  parseStatus: 'unobserved',
  completeSection: null,
  ptc: false,
})

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const textBytes = text => typeof text === 'string' ? Buffer.byteLength(text, 'utf8') : 0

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

function rawSectionsOf(sections) {
  return sections.map(section => ({
    name: section.name,
    order: section.order,
    text: typeof section.text === 'string' ? section.text : '',
    ...(section.complete === true ? { complete: true } : {}),
    ...(section.retire === true ? { retire: true } : {}),
  }))
}

function publicSectionsOf(sections) {
  return sections.map(section => ({
    name: section.name,
    order: section.order,
    text: typeof section.text === 'string' ? section.text : '',
    ...(section.complete === true ? { complete: true } : {}),
    ...(section.retire === true ? { retire: true } : {}),
  }))
}

class StaleConfigError extends Error {}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {{prompt?: unknown, capabilities?: unknown}} config - row configuration.
 */
export function apply(ctx, config) {
  const promptPolicy = normalizePromptPolicy(config?.prompt)
  const policy = normalizePolicy(config?.capabilities)
  const guardAvailable = typeof ctx.tools?.guard === 'function'
  const enforcement = guardAvailable ? 'guarded' : 'disclosure-only'
  const cached = globalThis[LAST_OBSERVATION]
  const observations = createObservationStore(cached?.sdkFormat === OBSERVATION_FORMAT ? cached : null)

  ctx.on('system-prompt/assemble', async (assembly, context, next) => {
    const restoredComplete = rawSectionsOf(assembly?.sections ?? []).find(section => section.complete === true && section.retire !== true) ?? null
    const projected = await next()
    try {
      const rawSections = rawSectionsOf(projected.sections)
      if (restoredComplete !== null) {
        const restored = { ...restoredComplete, complete: true }
        const existing = rawSections.findIndex(section => section.name === restored.name)
        if (existing === -1) rawSections.push(restored)
        else rawSections[existing] = restored
      }
      const completeSection = restoredComplete?.name ?? null
      const rawSdk = rawSections.find(section => section.name === 'tools:sdk')
      const sdkText = typeof rawSdk?.text === 'string' ? rawSdk.text : ''
      const sdkBytes = textBytes(sdkText)
      let parseStatus = rawSdk === undefined ? 'absent' : sdkText.length === 0 ? 'ok' : 'unknown-format'
      let parsed
      let entries = []
      if (sdkText.length > 0) {
        parsed = parseSdk(sdkText)
        if (parsed !== undefined) {
          parseStatus = parsed.complete === true ? 'ok' : 'incomplete'
          if (parsed.complete === true) entries = parsed.entries
        }
      }

      let sections = projected.sections
      let promptPolicyError = null
      if (completeSection === null) {
        try {
          sections = applyPromptPolicy(projected.sections, promptPolicy)
        } catch (error) {
          promptPolicyError = error instanceof Error ? error.message : String(error)
          sections = projected.sections
          ctx.logger?.warn?.('curate: prompt transform failed; leaving upstream prompt sections unchanged', error)
        }
      }

      if (completeSection === null && parseStatus === 'ok' && parsed?.complete === true) {
        const sdkIndex = sections.findIndex(section => section.name === 'tools:sdk')
        const promptHidesSdk = promptPolicy.hidden.includes('tools:sdk')
        const promptOverridesSdk = Object.hasOwn(promptPolicy.overrides, 'tools:sdk')
        if (sdkIndex !== -1 && !promptHidesSdk && !promptOverridesSdk) {
          try {
            const sets = sdkExposureSets(entries, policy)
            const rendered = renderSdk(parsed, sets.hidden, sets.summarized, sets.nameOnly)
            sections = sections.map((section, index) => index === sdkIndex ? { ...section, text: rendered } : section)
          } catch (error) {
            parseStatus = 'render-failed'
            entries = []
            ctx.logger?.warn?.('curate: SDK transform failed; leaving the official SDK unchanged', error)
          }
        }
      }

      const effectiveSections = restoredComplete !== null
        ? publicSectionsOf([restoredComplete])
        : publicSectionsOf(sections)
      const observation = {
        at: Date.now(),
        sessionId: typeof context?.session?.id === 'string' ? context.session.id : null,
        sections: rawSections,
        effectiveSections,
        entries,
        sdkText,
        sdkBytes,
        parseStatus,
        sdkFormat: OBSERVATION_FORMAT,
        completeSection,
        complete: restoredComplete,
        promptPolicyError,
        ptc: rawSdk !== undefined,
      }
      observations.set(context ?? {}, observation)
      if (observation.ptc) globalThis[LAST_OBSERVATION] = observation
      return { ...projected, sections }
    } catch (error) {
      ctx.logger?.warn?.('curate: assembly observation failed; leaving the official assembly unchanged', error)
      return projected
    }
  })

  function observationFor(exec) {
    return observations.forExecution(exec)
  }

  function catalogNote(observation) {
    if (observation === undefined) return 'No PTC assembly has been observed for this agent yet; retry on the next program call.'
    if (observation.parseStatus === 'absent') return 'This agent has no tools:sdk section; capability discovery applies only to PTC sessions.'
    if (observation.parseStatus === 'unknown-format' || observation.parseStatus === 'incomplete' || observation.parseStatus === 'render-failed') {
      return 'The latest tools:sdk was not fully understood; capabilities were left unchanged.'
    }
    return undefined
  }

  const searchTool = toolDefinition({
    name: 'curate_search',
    description: 'Search non-disabled capabilities known to this agent. Returns names, availability, exposure tier, and short descriptions; call curate_describe for signatures before using one.',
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
              required: ['name', 'availability', 'tier'],
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
                availability: { type: 'string' },
                tier: { type: 'string' },
              },
            },
          },
          note: { type: 'string' },
        },
      },
      render: (_args, value) => textResult(
        value.tools.length === 0
          ? value.note ?? 'No discoverable capabilities matched.'
          : value.tools.map(tool => '- ' + tool.name + ' [' + exposureLabel(tool.tier) + ']' + (tool.description.length > 0 ? ': ' + tool.description : '')).join('\n')
            + (value.note === undefined ? '' : '\n\n' + value.note),
      ),
    },
    async execute(args, exec) {
      const observation = observationFor(exec)
      const note = catalogNote(observation)
      if (observation === undefined) return { tools: [], note }
      const catalog = buildCatalog(observation, policy)
      const limit = Number.isFinite(args.limit) ? Math.max(1, Math.min(50, Math.trunc(args.limit))) : 20
      const rows = searchCatalog(catalog, typeof args.query === 'string' ? args.query : '', limit)
      const result = {
        tools: rows.map(row => ({
          name: row.name,
          description: clip(row.description.replaceAll('\n', ' '), 200),
          availability: row.availability,
          tier: row.tier,
        })),
      }
      if (rows.length === 0) result.note = note ?? 'No matching capability. Broaden the query or check that the name is not disabled.'
      return result
    },
  })

  const describeTool = toolDefinition({
    name: 'curate_describe',
    description: 'Return the TypeScript declaration and call form for capabilities known to this agent. Use the returned binding to call it from the program, for example `await tools.<name>(arguments)`.',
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
      const observation = observationFor(exec)
      if (observation === undefined) return { text: 'No PTC assembly has been observed for this agent yet; retry on the next program call.' }
      const catalog = buildCatalog(observation, policy)
      const requested = Array.isArray(args.names) ? args.names.filter(value => typeof value === 'string') : []
      const found = []
      const missing = []
      for (const name of requested) {
        const entry = catalog.get(name)
        if (entry === undefined) missing.push(name)
        else found.push(describeEntry(entry))
      }
      const note = catalogNote(observation)
      const body = found.length === 0 ? (note ?? 'No requested capability is catalogued.') : found.join('\n\n')
      return {
        text: missing.length === 0
          ? body
          : body + '\n\nNot found or not discoverable: ' + missing.join(', '),
      }
    },
  })

  const promptTool = toolDefinition({
    name: 'curate_prompt',
    description: 'List the effective system-prompt sections for this agent with their order and size, plus the active curation policy.',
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
      const observation = observationFor(exec)
      if (observation === undefined) return { text: 'No PTC assembly has been observed for this agent yet.' }
      const rows = (observation.effectiveSections ?? []).map(section => section.order + '  ' + section.name + '  (' + textBytes(section.text) + ' B)' + (section.retire === true ? '  [retired]' : '') + (section.complete === true ? '  [complete]' : ''))
      const sets = sdkExposureSets(observation.entries, policy)
      const hiddenSet = new Set(sets.hidden)
      const nameOnlySet = new Set(sets.nameOnly)
      const declaredNames = observation.entries
        .filter(entry => !hiddenSet.has(entry.name) && !nameOnlySet.has(entry.name))
        .map(entry => entry.name)
      const sdkLines = observation.completeSection !== null
        ? ['SDK: superseded by complete section ' + observation.completeSection]
        : observation.parseStatus === 'unknown-format' || observation.parseStatus === 'incomplete' || observation.parseStatus === 'render-failed'
          ? ['SDK: not understood (' + observation.parseStatus + '); official text left unchanged']
          : observation.entries.length === 0
            ? ['SDK: (not observed)']
          : ['SDK declarations (' + declaredNames.length + '): ' + (declaredNames.length === 0 ? '(none)' : declaredNames.join(', ')),
            'Name-only in SDK (' + sets.nameOnly.length + '): ' + (sets.nameOnly.length === 0 ? '(none)' : sets.nameOnly.join(', ')),
            'Not eager in SDK (' + sets.hidden.length + '): ' + (sets.hidden.length === 0 ? '(none)' : sets.hidden.join(', '))]
      return {
        text: 'Sections:\n' + rows.join('\n')
          + (observation.completeSection === null ? '' : '\nComplete section ' + observation.completeSection + ' replaces the assembled prompt after this waterfall.')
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
    description: 'Report the effective snapshot for this agent: prompt sections with sizes, capability availability, and steady-state prompt-byte estimates.',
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
      return { text: describeSnapshot(buildSnapshot({ config: { prompt: promptPolicy, capabilities: policy }, last: observationFor(exec) ?? EMPTY_OBSERVATION, enforcement })) }
    },
  })

  function currentSnapshot(observation = observations.latest() ?? EMPTY_OBSERVATION) {
    return buildSnapshot({ config: { prompt: promptPolicy, capabilities: policy }, last: observation, enforcement })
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
    if (typeof expectedConfigHash !== 'string' || expectedConfigHash.length === 0) {
      return failure('config/conflict', 'The saved policy version is missing. Refresh the snapshot and edit again.')
    }
    const next = normalizeStoredConfig(raw)
    try {
      await editor.edit(entry, current => {
        if (isStaleSave(expectedConfigHash, hashConfig(normalizeStoredConfig(current)))) throw new StaleConfigError()
        return { ...(isObject(current) ? current : {}), ...next }
      })
    } catch (error) {
      if (error instanceof StaleConfigError) {
        return failure('config/conflict', 'Another writer changed the curation policy. Refresh the snapshot and apply the edit again.')
      }
      return failure('config/rejected', error instanceof Error ? error.message : String(error))
    }
    return { ok: true, value: { config: next, configHash: hashConfig(next) } }
  }

  async function invokeRpc(operation, payload) {
    try {
      const latest = observations.latest() ?? EMPTY_OBSERVATION
      if (operation === 'snapshot') return { ok: true, value: currentSnapshot(latest) }
      if (operation === 'section') {
        const name = isObject(payload) && typeof payload.name === 'string' ? payload.name : ''
        const section = latest.sections.find(candidate => candidate.name === name)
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
    if (guardAvailable) {
      yield ctx.tools.guard(execution => {
        const target = execution?.name
        if (execution?.parent === undefined) return undefined
        if (typeof target !== 'string') return undefined
        const exposure = exposureOf(policy, target)
        if (exposure.locked || exposure.tier !== 'disabled') return undefined
        const reason = 'Capability "' + target + '" is disabled by the active Curate policy.'
        return { reason, info: { name: 'CurateToolDisabledError', code: 'CURATE_TOOL_DISABLED' } }
      })
    }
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

  ctx.logger?.info?.('curate: active (' + policy.defaultAvailability + ' default, ' + Object.keys(policy.items).length + ' item rules, ' + enforcement + ')')
}

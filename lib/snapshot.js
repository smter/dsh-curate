/** Read-only view of one observed assembly, shared by the settings page and the agent tools. */
import { createHash } from 'node:crypto'
import { applyPromptPolicy, normalizePromptPolicy } from './prompt.js'
import { exposureLabel, exposureOf, normalizePolicy, sdkExposureSets } from './policy.js'
import { NAME_ONLY_HEADER, nameOnlyLine, parseSdk, renderSdk, summarizeEntry } from './sdk.js'

const EMPTY_LAST = Object.freeze({
  at: null,
  sessionId: null,
  sections: [],
  entries: [],
  sdkText: '',
  sdkBytes: 0,
  parseStatus: 'unobserved',
  completeSection: null,
})

function textBytes(text) {
  return typeof text === 'string' ? Buffer.byteLength(text, 'utf8') : 0
}

const NAME_ONLY_OVERHEAD_BYTES = textBytes('\n\n' + NAME_ONLY_HEADER + '\n')

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]))
  }
  return value
}

/** Normalize an untrusted profile entry into the two durable policy blocks. */
export function normalizeStoredConfig(raw) {
  return {
    prompt: normalizePromptPolicy(raw?.prompt),
    capabilities: normalizePolicy(raw?.capabilities),
  }
}

/** Canonical JSON order gives semantic configs one identity. */
export function canonicalConfigJson(config) {
  return JSON.stringify(canonicalize(config))
}

/** Stable SHA-256 of a normalized policy, used to reject stale saves. */
export function hashConfig(config) {
  return createHash('sha256').update(canonicalConfigJson(config)).digest('hex')
}

/** Whether a save carries no usable version or a version older than the policy. */
export function isStaleSave(expectedConfigHash, activeConfigHash) {
  return typeof expectedConfigHash !== 'string' || expectedConfigHash.length === 0 || expectedConfigHash !== activeConfigHash
}

/** Classify one tool name into its source group for UI grouping and budget breakdown. */
export function classifyToolGroup(name, locked = false) {
  if (locked === true) return { id: 'curate', kind: 'curate', server: null, shortName: name }
  const match = /^mcp__(.+?)__(.+)$/.exec(name)
  if (match !== null) {
    return { id: 'mcp:' + match[1], kind: 'mcp', server: match[1], shortName: match[2] }
  }
  return { id: 'builtin', kind: 'builtin', server: null, shortName: name }
}

function observedParseStatus(observed, parsed) {
  if (typeof observed.parseStatus === 'string') return observed.parseStatus
  if (typeof observed.sdkText !== 'string' || observed.sdkText.length === 0) return 'absent'
  if (parsed === undefined) return 'unknown-format'
  return parsed.complete === true ? 'ok' : 'incomplete'
}

/**
 * Project one observation into the shape the settings page renders.
 * `steady*` sizes describe the system prompt after a fresh assembly of this
 * policy. They are bytes, not tokens, and do not include conversation history.
 *
 * @param {object} input - observation, active policy, and enforcement mode.
 * @returns {object} snapshot for the wire and the tool.
 */
export function buildSnapshot({ config, last, enforcement = 'guarded' }) {
  const observed = last ?? EMPTY_LAST
  const prompt = config?.prompt ?? { hidden: [], overrides: {}, append: [] }
  const capabilities = config?.capabilities ?? { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} }
  const hiddenSections = new Set(Array.isArray(prompt.hidden) ? prompt.hidden : [])
  const overrides = prompt.overrides ?? {}
  const rawSections = Array.isArray(observed.sections) ? observed.sections : []
  const entries = Array.isArray(observed.entries) ? observed.entries : []
  const completeSource = observed.complete ?? (typeof observed.completeSection === 'string'
    ? rawSections.find(section => section.name === observed.completeSection)
    : undefined)
  const completeSection = completeSource?.name ?? null
  const promptPolicyError = typeof observed.promptPolicyError === 'string' ? observed.promptPolicyError : null
  const promptPolicyActive = completeSection === null && promptPolicyError === null

  const sections = rawSections.map(section => ({
    name: section.name,
    order: section.order,
    bytes: textBytes(section.text),
    complete: section.name === completeSection,
    hidden: promptPolicyActive && hiddenSections.has(section.name),
    overridden: promptPolicyActive && Object.hasOwn(overrides, section.name),
    appended: false,
    locked: section.name === 'tools:sdk' || section.name === completeSection,
  }))
  if (promptPolicyActive) {
    for (const entry of prompt.append ?? []) {
      sections.push({ name: entry.name, order: entry.order, bytes: textBytes(entry.text), complete: false, hidden: false, overridden: false, appended: true, locked: false })
    }
  }
  sections.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

  const tools = entries.map(entry => {
    const exposure = exposureOf(capabilities, entry.name)
    const locked = exposure.locked
    const blockText = typeof entry.block === 'string' ? entry.block : ''
    const descriptionText = typeof entry.description === 'string' ? entry.description : ''
    // The 0.4 subsection already contains its heading, description, arguments,
    // and return type, so the section bytes are the full cost; never add a
    // separate output line on top of it.
    const blockBytes = textBytes(blockText)
    const summaryBytes = blockText.length > 0 ? textBytes(summarizeEntry(entry)) : 0
    return {
      name: entry.name,
      description: descriptionText.replaceAll('\n', ' ').slice(0, 300),
      availability: exposure.availability,
      disclosure: exposure.disclosure,
      tier: exposure.tier,
      bytes: blockBytes,
      fullBytes: blockBytes,
      summaryBytes,
      nameBytes: textBytes(nameOnlyLine(entry.name)),
      group: classifyToolGroup(entry.name, locked),
      locked,
    }
  })
  tools.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)

  const promptBytes = rawSections.reduce((total, section) => total + textBytes(section.text), 0)
  const nonSdkPromptBytes = rawSections
    .filter(section => section.name !== 'tools:sdk')
    .reduce((total, section) => total + textBytes(section.text), 0)
  const sdkBytes = Number.isFinite(observed.sdkBytes)
    ? observed.sdkBytes
    : textBytes(typeof observed.sdkText === 'string' ? observed.sdkText : '')
  const parsed = typeof observed.sdkText === 'string' && observed.sdkText.length > 0 ? parseSdk(observed.sdkText) : undefined
  let parseStatus = observedParseStatus(observed, parsed)

  let steadyNonSdkPromptBytes = 0
  let steadySdkBytes = 0
  let sdkOverheadBytes = 0
  if (completeSource !== undefined) {
    steadySdkBytes = completeSource.name === 'tools:sdk' ? textBytes(completeSource.text) : 0
    steadyNonSdkPromptBytes = completeSource.name === 'tools:sdk' ? 0 : textBytes(completeSource.text)
  } else {
    const curatedSections = promptPolicyActive ? applyPromptPolicy(rawSections, prompt) : rawSections
    steadyNonSdkPromptBytes = curatedSections
      .filter(section => section.name !== 'tools:sdk')
      .reduce((total, section) => total + (section.retire === true ? 0 : textBytes(section.text)), 0)
    const sdkPromptHidden = promptPolicyActive && hiddenSections.has('tools:sdk')
    const sdkPromptOverridden = promptPolicyActive && Object.hasOwn(overrides, 'tools:sdk')
    if (!rawSections.some(section => section.name === 'tools:sdk') || sdkPromptHidden) {
      steadySdkBytes = 0
    } else if (sdkPromptOverridden) {
      steadySdkBytes = textBytes(overrides['tools:sdk'])
    } else if (parseStatus === 'ok' && parsed?.complete === true) {
      try {
        sdkOverheadBytes = textBytes(renderSdk(parsed, parsed.entries.map(entry => entry.name)))
        const sets = sdkExposureSets(parsed.entries, capabilities)
        steadySdkBytes = textBytes(renderSdk(parsed, sets.hidden, sets.summarized, sets.nameOnly))
      } catch {
        // If the preamble still references a binding the renderer cannot remove,
        // report the failure instead of throwing from the snapshot RPC.
        parseStatus = 'render-failed'
        sdkOverheadBytes = 0
        steadySdkBytes = sdkBytes
      }
    } else {
      steadySdkBytes = sdkBytes
    }
  }
  const steadyPromptBytes = steadyNonSdkPromptBytes + steadySdkBytes
  const hiddenTools = tools.filter(tool => tool.tier === 'on-demand' || tool.tier === 'disabled')

  return {
    observedAt: observed.at ?? null,
    source: { sessionId: typeof observed.sessionId === 'string' ? observed.sessionId : null },
    configHash: hashConfig({ prompt, capabilities }),
    config: { prompt, capabilities },
    completeSection,
    promptLockedByComplete: completeSection !== null,
    promptPolicyError,
    parseStatus,
    enforcement,
    measurement: {
      unit: 'bytes',
      basis: 'steady-state-prompt',
      caveat: 'existing-sessions-keep-earlier-system-messages-until-compaction',
    },
    sections,
    tools,
    stats: {
      toolCount: tools.length,
      hiddenToolCount: hiddenTools.length,
      summarizedToolCount: tools.filter(tool => tool.tier === 'eager:summary').length,
      nameOnlyToolCount: tools.filter(tool => tool.tier === 'eager:name').length,
      sdkBytes,
      steadySdkBytes,
      sdkOverheadBytes,
      nameOnlyOverheadBytes: NAME_ONLY_OVERHEAD_BYTES,
      sdkSavedBytes: Math.max(0, sdkBytes - steadySdkBytes),
      promptBytes,
      steadyPromptBytes,
      steadySavedBytes: Math.max(0, promptBytes - steadyPromptBytes),
      nonSdkPromptBytes,
      steadyNonSdkPromptBytes,
      hiddenSectionCount: sections.filter(section => section.hidden).length,
      overriddenSectionCount: sections.filter(section => section.overridden).length,
      appendedCount: sections.filter(section => section.appended).length,
    },
  }
}

/** One-paragraph report of the snapshot for the agent tool. */
export function describeSnapshot(snapshot) {
  const { stats } = snapshot
  const observed = snapshot.observedAt === null
    ? 'none yet: send one message in a PTC session, then call this tool again'
    : new Date(snapshot.observedAt).toISOString() + (snapshot.source?.sessionId ? ' (session ' + snapshot.source.sessionId + ')' : '')
  const sectionRows = snapshot.sections.length === 0
    ? '  (no sections observed)'
    : snapshot.sections.map(section => '  ' + section.order + '  ' + section.name + '  (' + section.bytes + ' B)'
      + (section.complete ? ' [complete]' : '')
      + (section.hidden ? ' [hidden]' : '')
      + (section.overridden ? ' [overridden]' : '')
      + (section.appended ? ' [appended]' : '')).join('\n')
  const listedTools = snapshot.tools.filter(tool => !tool.locked).slice(0, 60)
  const toolRows = snapshot.tools.length === 0
    ? '  (no tools observed)'
    : listedTools.map(tool => '  ' + tool.name + '  ' + exposureLabel(tool.tier) + '  (' + tool.bytes + ' B)').join('\n')
      + (snapshot.tools.length > listedTools.length
        ? '\n  … ' + (snapshot.tools.length - listedTools.length) + ' more; open Settings > Curate for the full list'
        : '')
  const parseLine = snapshot.parseStatus === 'unknown-format' || snapshot.parseStatus === 'incomplete' || snapshot.parseStatus === 'render-failed'
    ? 'SDK parse: ' + snapshot.parseStatus + '; the official SDK was left unchanged.'
    : null
  const completeLine = snapshot.completeSection !== null
    ? 'Prompt policy is inactive while complete section ' + snapshot.completeSection + ' replaces the assembled prompt.'
    : null
  const policyErrorLine = snapshot.promptPolicyError === null
    ? null
    : 'Prompt transform failed (' + snapshot.promptPolicyError + '); upstream prompt was left unchanged.'
  const limits = snapshot.enforcement === 'guarded'
    ? 'On-demand bindings remain callable by name. Disabled bindings are denied by the execution guard. Earlier system messages stay in existing sessions until compaction.'
    : 'On-demand and disabled bindings remain callable by name on this host. Earlier system messages stay in existing sessions until compaction.'
  return [
    'Observed: ' + observed,
    'Prompt (steady-state system-prompt bytes, not tokens or the whole conversation): raw ' + stats.promptBytes + ' B, fresh assembly '
      + stats.steadyPromptBytes + ' B (' + stats.steadySavedBytes + ' B smaller); '
      + stats.hiddenSectionCount + ' hidden, ' + stats.overriddenSectionCount + ' overridden, ' + stats.appendedCount + ' appended',
    ...(completeLine === null ? [] : [completeLine]),
    ...(policyErrorLine === null ? [] : [policyErrorLine]),
    ...(parseLine === null ? [] : [parseLine]),
    sectionRows,
    'Capabilities: ' + stats.toolCount + ' declared, ' + stats.hiddenToolCount + ' not eager, '
      + stats.summarizedToolCount + ' summarized, ' + stats.nameOnlyToolCount + ' name-only; SDK ' + stats.sdkBytes + ' B -> ' + stats.steadySdkBytes + ' B',
    toolRows,
    'Savings apply to a fresh session or after compaction. ' + limits,
  ].join('\n')
}

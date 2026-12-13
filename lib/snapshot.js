/** Read-only view of the last assembly, shared by the settings page and the agent tool. */
import { applyPromptPolicy } from './prompt.js'
import { availabilityOf, disclosureOf } from './policy.js'
import { parseSdk, renderSdk, summarizeBlock } from './sdk.js'
import { isBridgeTool } from './bridge.js'

const EMPTY_LAST = Object.freeze({ at: null, sections: [], entries: [], sdkText: '', sdkBytes: 0, visibleSdkBytes: 0 })

function textBytes(text) {
  return typeof text === 'string' ? Buffer.byteLength(text, 'utf8') : 0
}

/** Stable FNV-1a hash of the normalized policy, used to reject stale saves. */
export function hashConfig(config) {
  const text = JSON.stringify(config)
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
  }
  return (hash >>> 0).toString(16)
}

/** Whether a save carries a hash that no longer matches the active policy. */
export function isStaleSave(expectedConfigHash, activeConfigHash) {
  return typeof expectedConfigHash === 'string' && expectedConfigHash !== activeConfigHash
}

function sectionNameSet(names) {
  return new Set(Array.isArray(names) ? names : [])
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

/**
 * Project the last assembly into the shape the settings page renders.
 * Pure: callers pass the observed pieces and the active policy.
 *
 * @param {object} input - observed assembly and active policy.
 * @param {{prompt: object, capabilities: object}} input.config - normalized policy.
 * @param {object} [input.last] - `{ at, sections, entries, sdkBytes, visibleSdkBytes }`.
 * @returns {object} snapshot for the wire and the tool.
 */
export function buildSnapshot({ config, last }) {
  const observed = last ?? EMPTY_LAST
  const prompt = config?.prompt ?? { hidden: [], overrides: {}, append: [] }
  const capabilities = config?.capabilities ?? { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} }
  const hiddenSections = sectionNameSet(prompt.hidden)
  const overrides = prompt.overrides ?? {}
  const rawSections = Array.isArray(observed.sections) ? observed.sections : []
  const entries = Array.isArray(observed.entries) ? observed.entries : []

  const sections = rawSections.map(section => ({
    name: section.name,
    order: section.order,
    bytes: textBytes(section.text),
    hidden: hiddenSections.has(section.name),
    overridden: Object.hasOwn(overrides, section.name),
    appended: false,
    locked: section.name === 'tools:sdk',
  }))
  for (const entry of prompt.append ?? []) {
    sections.push({ name: entry.name, order: entry.order, bytes: textBytes(entry.text), hidden: false, overridden: false, appended: true, locked: false })
  }
  sections.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

  const tools = entries.map(entry => {
    const locked = isBridgeTool(entry.name)
    const blockText = typeof entry.block === 'string' ? entry.block : ''
    const descriptionText = typeof entry.description === 'string' ? entry.description : ''
    const outputBytes = typeof entry.outputLine === 'string' ? textBytes(entry.outputLine) : 0
    const blockBytes = textBytes(blockText)
    const summaryBlockBytes = blockText.length > 0 ? textBytes(summarizeBlock(blockText, descriptionText)) : 0
    return {
      name: entry.name,
      description: descriptionText.replaceAll('\n', ' ').slice(0, 300),
      availability: locked ? 'eager' : availabilityOf(capabilities, entry.name),
      disclosure: locked ? 'full' : disclosureOf(capabilities, entry.name),
      bytes: blockBytes,
      fullBytes: blockBytes + outputBytes,
      summaryBytes: summaryBlockBytes + outputBytes,
      group: classifyToolGroup(entry.name, locked),
      locked,
    }
  })
  tools.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)

  const curatedSections = applyPromptPolicy(rawSections, prompt)
  const promptBytes = rawSections.reduce((total, section) => total + textBytes(section.text), 0)
  const nonSdkPromptBytes = rawSections
    .filter(section => section.name !== 'tools:sdk')
    .reduce((total, section) => total + textBytes(section.text), 0)
  const nonSdkPromptVisibleBytes = curatedSections
    .filter(section => section.name !== 'tools:sdk')
    .reduce((total, section) => total + (section.retire === true ? 0 : textBytes(section.text)), 0)
  const sdkBytes = observed.sdkBytes ?? 0
  let visibleSdkBytes = observed.visibleSdkBytes ?? 0
  let sdkOverheadBytes = 0
  if (typeof observed.sdkText === 'string' && observed.sdkText.length > 0) {
    const parsed = parseSdk(observed.sdkText)
    if (parsed !== undefined) {
      sdkOverheadBytes = textBytes(renderSdk(parsed, parsed.entries.map(entry => entry.name)))
      const hidden = new Set(entries
        .filter(entry => !isBridgeTool(entry.name) && availabilityOf(capabilities, entry.name) !== 'eager')
        .map(entry => entry.name))
      const summarized = new Set(entries
        .filter(entry => !isBridgeTool(entry.name) && availabilityOf(capabilities, entry.name) === 'eager' && disclosureOf(capabilities, entry.name) === 'summary')
        .map(entry => entry.name))
      visibleSdkBytes = textBytes(renderSdk(parsed, hidden, summarized))
    }
  }
  const sdkSection = curatedSections.find(section => section.name === 'tools:sdk')
  const effectiveSdkPromptBytes = sdkSection === undefined || sdkSection.retire === true
    ? 0
    : Object.hasOwn(overrides, 'tools:sdk')
      ? textBytes(sdkSection.text)
      : visibleSdkBytes
  const promptVisibleBytes = nonSdkPromptVisibleBytes + effectiveSdkPromptBytes
  const totalSavedBytes = Math.max(0, promptBytes - promptVisibleBytes)
  const hiddenTools = tools.filter(tool => tool.availability !== 'eager')

  return {
    observedAt: observed.at ?? null,
    configHash: hashConfig({ prompt, capabilities }),
    config: { prompt, capabilities },
    sections,
    tools,
    stats: {
      toolCount: tools.length,
      hiddenToolCount: hiddenTools.length,
      summarizedToolCount: tools.filter(tool => tool.availability === 'eager' && tool.disclosure === 'summary').length,
      sdkBytes,
      visibleSdkBytes,
      sdkOverheadBytes,
      savedBytes: Math.max(0, sdkBytes - visibleSdkBytes),
      promptBytes,
      promptVisibleBytes,
      totalSavedBytes,
      nonSdkPromptBytes,
      nonSdkPromptVisibleBytes,
      hiddenSectionCount: sections.filter(section => section.hidden).length,
      overriddenSectionCount: sections.filter(section => section.overridden).length,
      appendedCount: sections.filter(section => section.appended).length,
    },
  }
}

/**
 * One-paragraph report of the snapshot for the agent tool.
 * @param {object} snapshot - result of {@link buildSnapshot}.
 * @returns {string} report text.
 */
export function describeSnapshot(snapshot) {
  const { stats } = snapshot
  const observed = snapshot.observedAt === null
    ? 'none yet: send one message in a PTC session, then call this tool again'
    : new Date(snapshot.observedAt).toISOString()
  const sectionRows = snapshot.sections.length === 0
    ? '  (no sections observed)'
    : snapshot.sections.map(section => '  ' + section.order + '  ' + section.name + '  (' + section.bytes + ' B)'
      + (section.hidden ? ' [hidden]' : '')
      + (section.overridden ? ' [overridden]' : '')
      + (section.appended ? ' [appended]' : '')).join('\n')
  const listedTools = snapshot.tools.filter(tool => !tool.locked).slice(0, 60)
  const toolRows = snapshot.tools.length === 0
    ? '  (no tools observed)'
    : listedTools.map(tool => '  ' + tool.name + '  ' + tool.availability
      + (tool.availability === 'eager' && tool.disclosure === 'summary' ? '/summary' : '') + '  (' + tool.bytes + ' B)').join('\n')
      + (snapshot.tools.length > listedTools.length
        ? '\n  … ' + (snapshot.tools.length - listedTools.length) + ' more; open Settings > Curate for the full list'
        : '')
  return [
    'Observed: ' + observed,
    'Prompt sections: ' + stats.promptBytes + ' B raw, ' + stats.promptVisibleBytes + ' B visible (' + stats.totalSavedBytes + ' B saved), '
      + stats.hiddenSectionCount + ' hidden, ' + stats.overriddenSectionCount + ' overridden, '
      + stats.appendedCount + ' appended',
    sectionRows,
    'Capabilities: ' + stats.toolCount + ' declared, ' + stats.hiddenToolCount + ' hidden, '
      + stats.summarizedToolCount + ' summarized; SDK ' + stats.sdkBytes + ' B -> '
      + stats.visibleSdkBytes + ' B (' + stats.savedBytes + ' B saved)',
    toolRows,
    'Limits: hidden bindings remain callable by name; use DSH permissions for authorization.',
  ].join('\n')
}

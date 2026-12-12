/** Section-level prompt curation applied inside the assembly waterfall. */

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const RETIRE_NOTICE = 'Curate hid this prompt section.'

/**
 * Normalize untrusted prompt configuration.
 * @param {unknown} raw - the `prompt` config block.
 * @returns {{hidden: string[], overrides: Record<string, string>, append: {name: string, order: number, text: string}[]}}
 */
export function normalizePromptPolicy(raw) {
  const input = isObject(raw) ? raw : {}
  const hidden = Array.isArray(input.hidden)
    ? input.hidden.filter(name => typeof name === 'string' && name.length > 0)
    : []
  const overrides = {}
  if (isObject(input.overrides)) {
    for (const [name, text] of Object.entries(input.overrides)) {
      if (name.trim().length === 0 || typeof text !== 'string') continue
      overrides[name] = text
    }
  }
  const append = []
  const appended = new Set()
  if (Array.isArray(input.append)) {
    for (const entry of input.append) {
      if (!isObject(entry) || typeof entry.name !== 'string' || typeof entry.text !== 'string') continue
      const name = entry.name.trim()
      if (name.length === 0 || appended.has(name)) continue
      appended.add(name)
      const order = Number.isFinite(entry.order) ? entry.order : 9900
      append.push({ name, order, text: entry.text })
    }
  }
  return { hidden, overrides, append }
}

/**
 * Apply hidden sections, text overrides, and appended sections.
 * @param {readonly object[]} sections - assembled section objects.
 * @param {object} policy - normalized prompt policy.
 * @returns {object[]} transformed sections.
 */
export function applyPromptPolicy(sections, policy) {
  const hidden = new Set(policy.hidden)
  const result = []
  for (const section of sections) {
    if (hidden.has(section.name)) {
      // The host admits removals by retirement, not omission; an omitted
      // section stays in the session. Empty text plus retire retracts it.
      result.push({ ...section, text: RETIRE_NOTICE, retire: true, interpolate: false })
      continue
    }
    if (Object.hasOwn(policy.overrides, section.name)) {
      result.push({ ...section, text: policy.overrides[section.name], interpolate: false })
      continue
    }
    result.push(section)
  }
  const names = new Set(result.map(section => section.name))
  for (const entry of policy.append) {
    if (names.has(entry.name)) continue
    names.add(entry.name)
    result.push({ name: entry.name, order: entry.order, text: entry.text, interpolate: false })
  }
  return result
}

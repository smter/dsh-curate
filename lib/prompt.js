/** Section-level prompt curation applied inside the assembly waterfall. */

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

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
      if (name.length === 0 || typeof text !== 'string') continue
      overrides[name] = text
    }
  }
  const append = []
  if (Array.isArray(input.append)) {
    for (const entry of input.append) {
      if (!isObject(entry) || typeof entry.name !== 'string' || typeof entry.text !== 'string') continue
      const order = Number.isFinite(entry.order) ? entry.order : 9900
      append.push({ name: entry.name, order, text: entry.text })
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
    if (hidden.has(section.name)) continue
    if (Object.hasOwn(policy.overrides, section.name)) {
      result.push({ ...section, text: policy.overrides[section.name] })
      continue
    }
    result.push(section)
  }
  for (const entry of policy.append) {
    result.push({ name: entry.name, order: entry.order, text: entry.text, interpolate: false })
  }
  return result
}

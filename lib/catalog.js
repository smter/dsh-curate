/** Discoverable capability catalog built from a parsed SDK section. */
import { exposureOf } from './policy.js'
import { bindingFor } from './sdk.js'

/**
 * Build the catalog from parsed SDK entries.
 * @param {{entries: object[]}} parsed - result of parseSdk().
 * @param {object} policy - normalized capability policy.
 * @returns {Map<string, object>} catalog keyed by tool name.
 */
export function buildCatalog(parsed, policy) {
  const catalog = new Map()
  for (const entry of parsed.entries) {
    const exposure = exposureOf(policy, entry.name)
    if (exposure.tier === 'disabled') continue
    catalog.set(entry.name, {
      name: entry.name,
      binding: typeof entry.binding === 'string' && entry.binding.length > 0 ? entry.binding : bindingFor(entry.name),
      description: entry.description,
      args: entry.args,
      output: entry.output,
      availability: exposure.availability,
      disclosure: exposure.disclosure,
      tier: exposure.tier,
    })
  }
  return catalog
}

/**
 * Search discoverable capabilities.
 * @param {Map<string, object>} catalog - built catalog.
 * @param {string} query - case-insensitive literal query.
 * @param {number} limit - maximum rows.
 * @returns {object[]} matching rows.
 */
export function searchCatalog(catalog, query, limit) {
  const needle = (query ?? '').trim().toLowerCase()
  const rows = []
  for (const entry of catalog.values()) {
    if (entry.tier === 'disabled') continue
    if (needle.length > 0 && !entry.name.toLowerCase().includes(needle) && !entry.description.toLowerCase().includes(needle)) continue
    rows.push(entry)
  }
  rows.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  return rows.slice(0, limit)
}

/**
 * Render one entry's declaration text for the model.
 * @param {object} entry - catalog row.
 * @returns {string} describe text.
 */
export function describeEntry(entry) {
  const description = entry.description.length > 0 ? entry.description + '\n\n' : ''
  const binding = typeof entry.binding === 'string' && entry.binding.length > 0 ? entry.binding : bindingFor(entry.name)
  return '### ' + entry.name + '\n\n'
    + description
    + '```ts\n' + entry.args + '\n\n// returns\n' + entry.output + '\n```\n\n'
    + 'Call it from the program as `await ' + binding + '(arguments)`.'
}

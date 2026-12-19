/** Capability disclosure policy: which program bindings stay visible. */
import { isBridgeTool } from './bridge.js'

export const AVAILABILITY = Object.freeze(['eager', 'on-demand', 'disabled'])
export const DISCLOSURE = Object.freeze(['full', 'summary', 'name'])

export const EXPOSURE_LABELS = Object.freeze({
  'eager:full': 'eager',
  'eager:summary': 'eager/summary',
  'eager:name': 'eager/name',
  'on-demand': 'on-demand',
  disabled: 'disabled',
})

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Normalize untrusted plugin configuration into a closed policy.
 * @param {unknown} raw - the `capabilities` config block.
 * @returns {{defaultAvailability: string, defaultDisclosure: string, items: Record<string, {availability: string, disclosure: string}>}}
 */
export function normalizePolicy(raw) {
  const input = isObject(raw) ? raw : {}
  const defaultAvailability = AVAILABILITY.includes(input.defaultAvailability) ? input.defaultAvailability : 'eager'
  const defaultDisclosure = DISCLOSURE.includes(input.defaultDisclosure) ? input.defaultDisclosure : 'full'
  const items = {}
  if (isObject(input.items)) {
    for (const [name, value] of Object.entries(input.items)) {
      if (name.length === 0 || !isObject(value)) continue
      items[name] = {
        availability: AVAILABILITY.includes(value.availability) ? value.availability : defaultAvailability,
        disclosure: DISCLOSURE.includes(value.disclosure) ? value.disclosure : defaultDisclosure,
      }
    }
  }
  return { defaultAvailability, defaultDisclosure, items }
}

/**
 * Resolve one binding's availability.
 * @param {object} policy - normalized policy.
 * @param {string} name - binding name.
 * @returns {string} `eager`, `on-demand`, or `disabled`.
 */
export function availabilityOf(policy, name) {
  return policy.items[name]?.availability ?? policy.defaultAvailability
}

/**
 * Resolve one binding's disclosure depth.
 * @param {object} policy - normalized policy.
 * @param {string} name - binding name.
 * @returns {string} `full`, `summary`, or `name`.
 */
export function disclosureOf(policy, name) {
  return policy.items[name]?.disclosure ?? policy.defaultDisclosure
}

function tierOf(availability, disclosure) {
  if (availability === 'disabled') return 'disabled'
  if (availability === 'on-demand') return 'on-demand'
  if (disclosure === 'summary') return 'eager:summary'
  if (disclosure === 'name') return 'eager:name'
  return 'eager:full'
}

/**
 * Effective exposure after policy lookup and the fixed bridge override.
 * @param {object} policy - normalized policy.
 * @param {string} name - binding name.
 * @returns {{tier: string, availability: string, disclosure: string, locked: boolean}}
 */
export function exposureOf(policy, name) {
  if (isBridgeTool(name)) {
    return { tier: 'eager:full', availability: 'eager', disclosure: 'full', locked: true }
  }
  const availability = availabilityOf(policy, name)
  const disclosure = disclosureOf(policy, name)
  return { tier: tierOf(availability, disclosure), availability, disclosure, locked: false }
}

/** @param {string} tier - one of the five effective exposure tiers. @returns {string} label text. */
export function exposureLabel(tier) {
  return EXPOSURE_LABELS[tier] ?? tier
}

/**
 * Partition parsed entries for renderSdk. The three arrays are disjoint.
 * @param {{name: string}[]} entries - parsed SDK entries in declaration order.
 * @param {object} policy - normalized policy.
 * @returns {{hidden: string[], summarized: string[], nameOnly: string[]}}
 */
export function sdkExposureSets(entries, policy) {
  const hidden = []
  const summarized = []
  const nameOnly = []
  for (const entry of entries) {
    const exposure = exposureOf(policy, entry.name)
    if (exposure.tier === 'on-demand' || exposure.tier === 'disabled') hidden.push(entry.name)
    else if (exposure.tier === 'eager:summary') summarized.push(entry.name)
    else if (exposure.tier === 'eager:name') nameOnly.push(entry.name)
  }
  return { hidden, summarized, nameOnly }
}

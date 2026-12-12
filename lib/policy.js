/** Capability disclosure policy: which program bindings stay visible. */

export const AVAILABILITY = Object.freeze(['eager', 'on-demand', 'disabled'])
export const DISCLOSURE = Object.freeze(['full', 'summary'])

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
 * @returns {string} `full` or `summary`.
 */
export function disclosureOf(policy, name) {
  return policy.items[name]?.disclosure ?? policy.defaultDisclosure
}

/**
 * Names omitted from the rendered SDK.
 * @param {object} policy - normalized policy.
 * @returns {Set<string>} hidden binding names.
 */
export function hiddenNames(policy) {
  const hidden = new Set()
  for (const [name, item] of Object.entries(policy.items)) {
    if (item.availability !== 'eager') hidden.add(name)
  }
  if (policy.defaultAvailability !== 'eager') {
    for (const name of policy.knownNames ?? []) {
      if (availabilityOf(policy, name) !== 'eager') hidden.add(name)
    }
  }
  return hidden
}
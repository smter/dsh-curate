import assert from 'node:assert/strict'
import test from 'node:test'
import { availabilityOf, DISCLOSURE, disclosureOf, EXPOSURE_LABELS, exposureLabel, exposureOf, normalizePolicy, sdkExposureSets } from '../lib/policy.js'
import { BRIDGE_NAMES } from '../lib/bridge.js'

test('normalizePolicy fills defaults and drops invalid values', () => {
  const policy = normalizePolicy({ items: { a: { availability: 'on-demand' }, b: { availability: 'nope' }, c: 3 } })
  assert.equal(policy.defaultAvailability, 'eager')
  assert.equal(policy.items.a.availability, 'on-demand')
  assert.equal(policy.items.b.availability, 'eager')
  assert.equal(policy.items.c, undefined)
  assert.equal(availabilityOf(policy, 'missing'), 'eager')
  assert.equal(disclosureOf(policy, 'a'), 'full')
})

test('normalizePolicy accepts name disclosure for defaults and item rules', () => {
  assert.deepEqual(DISCLOSURE, ['full', 'summary', 'name'])
  const policy = normalizePolicy({
    defaultDisclosure: 'name',
    items: {
      a: { disclosure: 'name' },
      b: { disclosure: 'summary' },
      c: { disclosure: 'unknown' },
    },
  })
  assert.equal(policy.defaultDisclosure, 'name')
  assert.equal(disclosureOf(policy, 'a'), 'name')
  assert.equal(disclosureOf(policy, 'b'), 'summary')
  assert.equal(disclosureOf(policy, 'c'), 'name')
  assert.equal(disclosureOf(policy, 'missing'), 'name')
})

test('exposureOf derives all five tiers and fixes every bridge to eager full', () => {
  const policy = normalizePolicy({
    items: {
      full: { availability: 'eager', disclosure: 'full' },
      summary: { availability: 'eager', disclosure: 'summary' },
      name: { availability: 'eager', disclosure: 'name' },
      demand: { availability: 'on-demand', disclosure: 'name' },
      off: { availability: 'disabled', disclosure: 'summary' },
    },
  })
  assert.deepEqual(exposureOf(policy, 'full'), { tier: 'eager:full', availability: 'eager', disclosure: 'full', locked: false })
  assert.deepEqual(exposureOf(policy, 'summary'), { tier: 'eager:summary', availability: 'eager', disclosure: 'summary', locked: false })
  assert.deepEqual(exposureOf(policy, 'name'), { tier: 'eager:name', availability: 'eager', disclosure: 'name', locked: false })
  assert.deepEqual(exposureOf(policy, 'demand'), { tier: 'on-demand', availability: 'on-demand', disclosure: 'name', locked: false })
  assert.deepEqual(exposureOf(policy, 'off'), { tier: 'disabled', availability: 'disabled', disclosure: 'summary', locked: false })
  assert.deepEqual(exposureOf(policy, 'missing'), { tier: 'eager:full', availability: 'eager', disclosure: 'full', locked: false })

  const overridden = normalizePolicy({
    defaultAvailability: 'disabled',
    defaultDisclosure: 'name',
    items: Object.fromEntries(BRIDGE_NAMES.map(name => [name, { availability: 'on-demand', disclosure: 'summary' }])),
  })
  for (const name of BRIDGE_NAMES) {
    assert.deepEqual(exposureOf(overridden, name), { tier: 'eager:full', availability: 'eager', disclosure: 'full', locked: true })
  }
})

test('exposureLabel maps the five canonical tiers', () => {
  assert.deepEqual(EXPOSURE_LABELS, {
    'eager:full': 'eager',
    'eager:summary': 'eager/summary',
    'eager:name': 'eager/name',
    'on-demand': 'on-demand',
    disabled: 'disabled',
  })
  assert.equal(exposureLabel('eager:full'), 'eager')
  assert.equal(exposureLabel('eager:summary'), 'eager/summary')
  assert.equal(exposureLabel('eager:name'), 'eager/name')
  assert.equal(exposureLabel('on-demand'), 'on-demand')
  assert.equal(exposureLabel('disabled'), 'disabled')
  const policy = normalizePolicy({ defaultDisclosure: 'name' })
  assert.equal(exposureOf(policy, 'anything').tier, 'eager:name')
})

test('sdkExposureSets partitions entries and leaves fixed bridges outside the sets', () => {
  const policy = normalizePolicy({
    items: {
      full: { availability: 'eager', disclosure: 'full' },
      summary: { availability: 'eager', disclosure: 'summary' },
      named: { availability: 'eager', disclosure: 'name' },
      demand: { availability: 'on-demand', disclosure: 'summary' },
      off: { availability: 'disabled', disclosure: 'full' },
      curate_search: { availability: 'disabled', disclosure: 'name' },
    },
  })
  const entries = ['full', 'summary', 'named', 'demand', 'off', 'curate_search'].map(name => ({ name }))
  const sets = sdkExposureSets(entries, policy)
  assert.deepEqual(sets, { hidden: ['demand', 'off'], summarized: ['summary'], nameOnly: ['named'] })
  const all = [...sets.hidden, ...sets.summarized, ...sets.nameOnly]
  assert.equal(new Set(all).size, all.length)
  assert.equal(all.includes('full'), false)
  assert.equal(all.includes('curate_search'), false)
})

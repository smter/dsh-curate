import assert from 'node:assert/strict'
import test from 'node:test'
import { availabilityOf, disclosureOf, normalizePolicy } from '../lib/policy.js'

test('normalizePolicy fills defaults and drops invalid values', () => {
  const policy = normalizePolicy({ items: { a: { availability: 'on-demand' }, b: { availability: 'nope' }, c: 3 } })
  assert.equal(policy.defaultAvailability, 'eager')
  assert.equal(policy.items.a.availability, 'on-demand')
  assert.equal(policy.items.b.availability, 'eager')
  assert.equal(policy.items.c, undefined)
  assert.equal(availabilityOf(policy, 'missing'), 'eager')
  assert.equal(disclosureOf(policy, 'a'), 'full')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { applyPromptPolicy, normalizePromptPolicy } from '../lib/prompt.js'

test('applyPromptPolicy hides, overrides, and appends without mutating input', () => {
  const sections = [
    { name: 'harness:identity', order: -1000, text: 'identity' },
    { name: 'tool:web_search', order: 2000, text: 'search' },
    { name: 'tools:sdk', order: 5000, text: 'sdk' },
  ]
  const policy = normalizePromptPolicy({
    hidden: ['tool:web_search'],
    overrides: { 'harness:identity': 'custom identity' },
    append: [{ name: 'curate:rules', order: 9900, text: 'be terse' }],
  })
  const result = applyPromptPolicy(sections, policy)
  assert.deepEqual(result.map(section => section.name), ['harness:identity', 'tools:sdk', 'curate:rules'])
  assert.equal(result[0].text, 'custom identity')
  assert.equal(sections[0].text, 'identity')
})

test('normalizePromptPolicy ignores malformed entries', () => {
  const policy = normalizePromptPolicy({ hidden: ['ok', 1], overrides: { a: 'x', b: 2 }, append: [{ name: 'n' }, { name: 'm', text: 't' }] })
  assert.deepEqual(policy.hidden, ['ok'])
  assert.deepEqual(Object.keys(policy.overrides), ['a'])
  assert.deepEqual(policy.append.map(entry => entry.name), ['m'])
  assert.equal(policy.append[0].order, 9900)
})

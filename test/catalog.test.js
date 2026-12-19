import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCatalog, describeEntry, searchCatalog } from '../lib/catalog.js'
import { normalizePolicy } from '../lib/policy.js'
import { parseSdk } from '../lib/sdk.js'
import { SDK_TEXT } from './fixture-sdk.js'

test('catalog keeps on-demand entries discoverable and drops disabled ones', () => {
  const parsed = parseSdk(SDK_TEXT)
  const policy = normalizePolicy({ items: { web_search: { availability: 'on-demand' }, read: { availability: 'disabled' } } })
  const catalog = buildCatalog(parsed, policy)
  assert.deepEqual([...catalog.keys()], ['web_search'])
  const rows = searchCatalog(catalog, 'web', 10)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].availability, 'on-demand')
})

test('describeEntry returns a declaration and a call form', () => {
  const parsed = parseSdk(SDK_TEXT)
  const catalog = buildCatalog(parsed, normalizePolicy({}))
  const text = describeEntry(catalog.get('read'))
  assert.match(text, /### read/)
  assert.match(text, /file_path: string;/)
  assert.match(text, /tools\["read"\]/)
})

test('catalog rows carry tiers and keep full declarations for name-only entries', () => {
  const parsed = parseSdk(SDK_TEXT)
  const policy = normalizePolicy({
    items: {
      read: { availability: 'eager', disclosure: 'summary' },
      web_search: { availability: 'eager', disclosure: 'name' },
    },
  })
  const catalog = buildCatalog(parsed, policy)
  const summary = catalog.get('read')
  assert.equal(summary.availability, 'eager')
  assert.equal(summary.disclosure, 'summary')
  assert.equal(summary.tier, 'eager:summary')
  const nameOnly = catalog.get('web_search')
  assert.equal(nameOnly.availability, 'eager')
  assert.equal(nameOnly.disclosure, 'name')
  assert.equal(nameOnly.tier, 'eager:name')
  const rows = searchCatalog(catalog, 'web', 10)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].tier, 'eager:name')
  const text = describeEntry(nameOnly)
  assert.match(text, /queries: string\[\];/)
  assert.match(text, /sources: string\[\];/)
  assert.match(text, /tools\["web_search"\]/)
})

test('catalog fixes bridge exposure under on-demand and disabled defaults', () => {
  const parsed = {
    entries: [
      ...parseSdk(SDK_TEXT).entries,
      {
        name: 'curate_search',
        description: 'Search curated tools.',
        args: 'curate_search: { query: string; };',
        output: '{ tools: string[]; }',
      },
    ],
  }
  for (const defaultAvailability of ['on-demand', 'disabled']) {
    const policy = normalizePolicy({
      defaultAvailability,
      defaultDisclosure: 'name',
      items: {
        curate_search: { availability: defaultAvailability === 'on-demand' ? 'disabled' : 'on-demand', disclosure: 'name' },
        read: { availability: 'eager', disclosure: 'name' },
      },
    })
    const catalog = buildCatalog(parsed, policy)
    const bridge = catalog.get('curate_search')
    assert.ok(bridge, defaultAvailability + ' must keep the bridge catalogued')
    assert.equal(bridge.availability, 'eager')
    assert.equal(bridge.disclosure, 'full')
    assert.equal(bridge.tier, 'eager:full')
    const row = searchCatalog(catalog, 'curate', 10).find(candidate => candidate.name === 'curate_search')
    assert.ok(row)
    assert.equal(row.tier, 'eager:full')
    assert.equal(catalog.get('read').tier, 'eager:name')
    assert.match(describeEntry(bridge), /query: string;/)
  }
})

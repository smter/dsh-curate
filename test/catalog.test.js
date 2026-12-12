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

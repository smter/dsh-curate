import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCatalog, describeEntry, searchCatalog } from '../lib/catalog.js'
import { normalizePolicy } from '../lib/policy.js'
import { parseSdk } from '../lib/sdk.js'
import { buildSdkText } from './sdk-builder.js'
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

test('describeEntry returns a declaration and the 0.4 binding call form', () => {
  const parsed = parseSdk(SDK_TEXT)
  const catalog = buildCatalog(parsed, normalizePolicy({}))
  const read = catalog.get('read')
  assert.equal(read.binding, 'tools.read')
  const text = describeEntry(read)
  assert.match(text, /### read/)
  assert.match(text, /file_path: string;/)
  assert.match(text, /\/\/ returns\nstring/)
  assert.match(text, /await tools\.read\(arguments\)/)
  assert.equal(text.includes('tools["read"]'), false)
})

test('describeEntry uses a quoted binding for non-identifier tool names', () => {
  const parsed = parseSdk(buildSdkText({ tools: [
    { name: 'my-tool', description: 'A hyphenated tool.', args: '{\n  "x-y"?: string;\n}', output: 'null' },
  ] }))
  const catalog = buildCatalog(parsed, normalizePolicy({}))
  const entry = catalog.get('my-tool')
  assert.equal(entry.binding, 'tools["my-tool"]')
  const text = describeEntry(entry)
  assert.match(text, /### my-tool/)
  assert.match(text, /"x-y"\?: string;/)
  assert.match(text, /await tools\["my-tool"\]\(arguments\)/)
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
  assert.match(text, /await tools\.web_search\(arguments\)/)
})

test('catalog fixes bridge exposure under on-demand and disabled defaults', () => {
  const parsed = {
    entries: [
      ...parseSdk(SDK_TEXT).entries,
      {
        name: 'curate_search',
        binding: 'tools.curate_search',
        description: 'Search curated tools.',
        args: '{ query: string; }',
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
    const text = describeEntry(bridge)
    assert.match(text, /query: string;/)
    assert.match(text, /await tools\.curate_search\(arguments\)/)
  }
})

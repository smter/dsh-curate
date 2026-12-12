import assert from 'node:assert/strict'
import test from 'node:test'
import { apply } from '../index.js'
import { SDK_TEXT } from './fixture-sdk.js'

test('system-prompt/assemble does not mutate upstream tools:sdk section objects in place', async () => {
  let listener
  const ctx = {
    on(event, fn) { if (event === 'system-prompt/assemble') listener = fn },
    effect(fn) { const it = fn(); if (it && typeof it[Symbol.iterator] === 'function') { for (const _ of it) {} } },
    tools: { register: () => () => {} },
    provide: () => () => {},
    inject: () => {},
    logger: { info() {}, warn() {} },
  }
  apply(ctx, { capabilities: { defaultAvailability: 'eager', items: { web_search: { availability: 'on-demand' } } } })
  const sdkSection = { name: 'tools:sdk', order: 5000, text: SDK_TEXT }
  const projected = { sections: [sdkSection] }
  const result = await listener(projected, { session: { id: 's-1' } }, async () => projected)
  assert.equal(sdkSection.text, SDK_TEXT)
  assert.notEqual(result.sections[0], sdkSection)
  assert.equal(result.sections[0].text.includes('web_search:'), false)
})
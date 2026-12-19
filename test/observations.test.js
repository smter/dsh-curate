import assert from 'node:assert/strict'
import test from 'node:test'
import { createObservationStore } from '../lib/observations.js'

const observation = (name, ptc = true) => ({ at: 1, sessionId: name, sections: [], entries: [], sdkText: '', sdkBytes: 0, parseStatus: 'absent', completeSection: null, ptc })

test('observations are found by the exact agent, session, and tool step that produced them', () => {
  const store = createObservationStore()
  const session = { id: 's-1' }
  const agent = { session }
  const stepOne = {}
  const stepTwo = {}
  const first = observation('first')
  const second = observation('second')
  store.set({ agent, session, scope: agent, toolStep: stepOne }, first)
  store.set({ agent, session, scope: agent, toolStep: stepTwo }, second)
  assert.equal(store.forExecution({ agent, toolStep: stepOne }), first)
  assert.equal(store.forExecution({ agent, toolStep: stepTwo }), second)
  assert.equal(store.forExecution({ agent }), second)
  assert.equal(store.forExecution({ session }), second)
  assert.equal(store.forExecution({ agent: { session: { id: 's-1' } } }), undefined)
  assert.equal(store.latest(), second)
})

test('native observations never replace the settings page latest PTC observation', () => {
  const store = createObservationStore()
  const ptc = observation('ptc', true)
  store.set({ agent: {}, session: { id: 'ptc' } }, ptc)
  store.set({ agent: {}, session: { id: 'native' } }, observation('native', false))
  assert.equal(store.latest(), ptc)
})

test('a seeded latest observation is only a display seed and never resolves a tool caller', () => {
  const seed = observation('seeded', true)
  const store = createObservationStore(seed)
  assert.equal(store.latest(), seed)
  assert.equal(store.forExecution({ agent: { session: { id: 'seeded' } } }), undefined)
})

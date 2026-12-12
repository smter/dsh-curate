import assert from 'node:assert/strict'
import test from 'node:test'
import { RPC_DESCRIPTOR, RPC_PACKAGE, RPC_REMOTE, RPC_SERVICE, rpcBinding } from '../lib/rpc.js'

test('the Remote descriptor names the one endpoint the client mounts', () => {
  assert.equal(RPC_DESCRIPTOR.id, RPC_PACKAGE + '#' + RPC_SERVICE + '/invoke')
  assert.equal(RPC_DESCRIPTOR.service, RPC_SERVICE)
  assert.equal(RPC_DESCRIPTOR.namespace, RPC_SERVICE)
  assert.equal(RPC_DESCRIPTOR.method, 'invoke')
  assert.deepEqual(RPC_DESCRIPTOR.parameters.map(parameter => parameter.wire), ['operation', 'payload'])
  assert.equal(RPC_DESCRIPTOR.parameters.find(parameter => parameter.wire === 'payload').acceptsUndefined, true)
  assert.equal(RPC_REMOTE.descriptors.length, 1)
})

test('the gateway accepts a snapshot call that omits payload', () => {
  const expected = new Set(RPC_DESCRIPTOR.parameters.map(parameter => parameter.wire))
  const acceptsMissing = new Set(RPC_DESCRIPTOR.parameters
    .filter(parameter => parameter.source === 'json' && parameter.acceptsUndefined === true)
    .map(parameter => parameter.wire))
  const args = { operation: 'snapshot' }
  const missing = [...expected].filter(key => !Object.hasOwn(args, key) && !acceptsMissing.has(key))
  assert.deepEqual(missing, [])
})

test('every strict codec carries the factory the Host evaluates', () => {
  const codecs = [...RPC_DESCRIPTOR.parameters.map(parameter => parameter.codec), RPC_DESCRIPTOR.result]
  for (const codec of codecs) {
    assert.equal(codec.mode, 'strict')
    assert.equal(codec.create().parse({ any: ['json'] }).any[0], 'json')
    assert.equal(codec.schema.parse(7), 7)
  }
})

test('the binding matches the shape the gateway validates', () => {
  const service = { invoke() {} }
  const binding = rpcBinding(service)
  assert.equal(binding.service, service)
  assert.equal(binding.serviceKey, RPC_SERVICE)
  assert.equal(binding.namespace, RPC_SERVICE)
  assert.ok(Object.isFrozen(binding))
})

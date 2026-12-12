/**
 * The settings page's Remote contract.
 *
 * DSH discovers Remote methods through Typert descriptors. The plugin imports
 * nothing from the Host, so the descriptor is written by hand; its codecs accept
 * any JSON value and each side validates the business payload. client.js
 * duplicates this descriptor because the browser module cannot import it.
 */

export const RPC_PACKAGE = 'dsh-curate'
export const RPC_SERVICE = 'curateRpc'

function jsonCodec(typeSymbol) {
  const parse = value => value
  const decoder = { parse }
  return { mode: 'strict', typeSymbol, schema: decoder, create: () => decoder }
}

export const RPC_DESCRIPTOR = Object.freeze({
  id: RPC_PACKAGE + '#' + RPC_SERVICE + '/invoke',
  service: RPC_SERVICE,
  namespace: RPC_SERVICE,
  method: 'invoke',
  invocation: { kind: 'direct' },
  parameters: [
    { name: 'operation', wire: 'operation', source: 'json', codec: jsonCodec('dsh-curate#RpcOperation') },
    { name: 'payload', wire: 'payload', source: 'json', acceptsUndefined: true, codec: jsonCodec('dsh-curate#RpcPayload') },
  ],
  cancellation: { parameter: 'signal' },
  result: jsonCodec('dsh-curate#RpcResult'),
})

export const RPC_REMOTE = Object.freeze({
  package: RPC_PACKAGE,
  descriptors: [RPC_DESCRIPTOR],
})

/**
 * Build the Remote binding a Cordis service publishes for Typert dispatch.
 * @param {object} service - the service instance.
 * @returns {object} frozen binding.
 */
export function rpcBinding(service) {
  return Object.freeze({ service, serviceKey: RPC_SERVICE, namespace: RPC_SERVICE })
}

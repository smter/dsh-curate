/** Per-agent observations of an assembled prompt. The settings page gets a separate latest-PTC view. */

function isKey(value) {
  return (typeof value === 'object' && value !== null) || typeof value === 'function'
}

/**
 * Weak ownership keeps per-session state until the agent/session is collected.
 * `latest` is UI-only: it is intentionally not consulted by agent tools.
 */
export function createObservationStore(seed = null) {
  const byAgent = new WeakMap()
  const bySession = new WeakMap()
  const byScope = new WeakMap()
  const byStep = new WeakMap()
  let latest = seed

  function set(context, observation) {
    if (isKey(context?.agent)) byAgent.set(context.agent, observation)
    if (isKey(context?.session)) bySession.set(context.session, observation)
    if (isKey(context?.scope)) byScope.set(context.scope, observation)
    if (isKey(context?.toolStep)) byStep.set(context.toolStep, observation)
    if (observation.ptc === true) latest = observation
    return observation
  }

  function lookup(candidate) {
    if (!isKey(candidate)) return undefined
    return byAgent.get(candidate) ?? bySession.get(candidate) ?? byScope.get(candidate) ?? byStep.get(candidate)
  }

  function forContext(context) {
    return lookup(context?.agent) ?? lookup(context?.session) ?? lookup(context?.scope)
  }

  function forExecution(exec) {
    return lookup(exec?.toolStep) ?? lookup(exec?.agent) ?? lookup(exec?.agent?.session) ?? lookup(exec?.session)
  }

  return {
    set,
    forContext,
    forExecution,
    latest: () => latest,
  }
}

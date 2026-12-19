import { apply } from '../index.js'

export function createHost(config = {}, options = {}) {
  const tools = new Map()
  const guards = []
  const listeners = new Map()
  const disposers = []
  let rpc
  const editor = options.editor
  const entry = { id: 'curate' }
  function runEffect(fn) {
    const value = fn()
    if (value !== null && typeof value === 'object' && typeof value[Symbol.iterator] === 'function') {
      for (const disposer of value) if (typeof disposer === 'function') disposers.push(disposer)
    } else if (typeof value === 'function') {
      disposers.push(value)
    }
  }
  const ctx = {
    on(event, fn) { listeners.set(event, fn) },
    effect: runEffect,
    tools: {
      register(definition) { tools.set(definition.name, definition); return () => tools.delete(definition.name) },
      ...(options.noGuard === true ? {} : { guard(fn) { guards.push(fn); return () => {} } }),
    },
    provide(name, service) { if (name === 'curateRpc') rpc = service; return () => {} },
    inject() {},
    get(key) { return key === 'configEditor' ? editor : undefined },
    fiber: { entry },
    logger: { info() {}, warn() {} },
  }
  apply(ctx, config)
  const listener = listeners.get('system-prompt/assemble')
  return {
    ctx,
    entry,
    listener,
    tools,
    guards,
    rpc,
    dispose() { for (const disposer of disposers.reverse()) disposer() },
    async assemble(sections, context = {}) {
      const projected = { sections }
      const result = await listener(projected, context, async () => projected)
      return result
    },
  }
}

export function createEditor(initial = {}) {
  let current = structuredClone(initial)
  let edits = 0
  return {
    get current() { return current },
    get edits() { return edits },
    async edit(entry, change) {
      edits += 1
      const next = change(structuredClone(current))
      current = structuredClone(next)
    },
    setWithoutEdit(value) { current = structuredClone(value) },
  }
}

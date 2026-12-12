import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function loadClient() {
  let plugin
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: value => [value, () => {}],
    useEffect: () => {},
    useCallback: fn => fn,
  }
  const context = vm.createContext({
    window: { __ModuleLoader__: { load: entry => { plugin = entry.factory(specifier => specifier === 'react' ? React : undefined) } } },
    setTimeout,
    clearTimeout,
    console,
  })
  vm.runInContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), context)
  return plugin
}

test('the client module registers one Curate settings page and its icon', () => {
  const plugin = loadClient()
  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale', 'remote'])

  const registrations = []
  const dictionaries = []
  const ctx = {
    locale: {
      bind: () => key => key,
      register: (ns, copy) => { dictionaries.push({ ns, copy }); return () => {} },
    },
    slots: {
      inject: (name, register) => { register(); return () => {} },
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      },
    },
    effect: fn => { fn(); return () => {} },
  }
  plugin.apply(ctx)

  const section = registrations.find(entry => entry.options.name === 'settings.section')
  assert.equal(section?.options.id, 'curate')
  assert.equal(section?.options.order, 60)
  assert.equal(typeof section?.options.label, 'function')
  assert.equal(typeof section?.component, 'function')

  const icon = registrations.find(entry => entry.options.name === 'settings.section.icon')
  assert.equal(icon?.options.id, 'curate')
  assert.equal(typeof icon?.component, 'function')

  const page = section.component({ t: key => key, rpc: async () => ({ ok: false }) })
  assert.equal(page.type, 'div')
  assert.equal(page.props.className, 'curate-page')

  assert.equal(dictionaries.length, 1)
  assert.equal(dictionaries[0].ns, 'curate')
  assert.equal(dictionaries[0].copy.en.nav, 'Curate')
  assert.equal(dictionaries[0].copy.zh.nav, 'Curate')
  assert.equal(typeof dictionaries[0].copy.en.save, 'string')
  assert.equal(typeof dictionaries[0].copy.zh.save, 'string')
})

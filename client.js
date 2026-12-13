window.__ModuleLoader__.load({
  id: 'dsh-curate',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'curate'
    const RPC_PACKAGE = 'dsh-curate'
    const RPC_SERVICE = 'curateRpc'
    // Mirrors lib/rpc.js; the browser module cannot import Host files.
    const RPC_REMOTE = {
      package: RPC_PACKAGE,
      descriptors: [{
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
      }],
    }

    function jsonCodec(typeSymbol) {
      const parse = value => value
      const decoder = { parse }
      return { mode: 'strict', typeSymbol, schema: decoder, create: () => decoder }
    }

    const EN = {
      nav: 'Curate',
      title: 'Curate what PTC shows',
      subtitle: 'Trim the system prompt and decide which program bindings stay in the SDK.',
      refresh: 'Read latest',
      retry: 'Retry',
      loading: 'Reading the latest assembly…',
      loadFailed: 'Could not read the curation snapshot.',
      noAssembly: 'No assembly observed yet. Send one message in a PTC session, then select Read latest.',
      observed: 'Latest assembly across sessions',
      projected: 'Projected from the last assembly',
      custom: 'Custom',
      confirmDiscard: 'Discard unsaved changes?',
      savedUnconfirmed: 'Saved, but the new snapshot has not loaded yet. Select Read latest to confirm the projected numbers.',
      bridgeNote: 'Curate bridge tools stay visible so search and describe always work.',
      invalidAppend: 'Every appended section needs a non-empty name and text, a finite order, and a unique name.',
      appendConflict: 'Appended section names cannot collide with an existing prompt section.',
      savedLabel: 'saved',
      recalcOnSave: 'recalculated on save',
      capabilities: 'Capabilities',
      capabilitiesNote: 'Visible tools stay in the SDK. On demand tools move behind curate_search. Disabled tools disappear from the SDK and from search.',
      defaults: 'Defaults',
      availability: 'Availability',
      disclosure: 'Description',
      eager: 'Visible',
      onDemand: 'On demand',
      disabled: 'Disabled',
      full: 'Full',
      summary: 'Summary',
      filter: 'Filter tools',
      noTools: 'No tools observed yet.',
      noMatchingTools: 'No tools match the filter.',
      unobserved: 'Not in the latest assembly',
      fixed: 'Fixed',
      resetTool: 'Reset',
      prompt: 'Prompt sections',
      promptNote: 'Hidden sections are removed. An override replaces the section text. Appended sections follow the official ones at their order.',
      noSections: 'No sections observed yet.',
      hide: 'Hide',
      restore: 'Restore',
      hiddenState: 'Hidden',
      overriddenState: 'Overridden',
      editOverride: 'Edit text',
      resetOverride: 'Reset',
      appended: 'Appended',
      addSection: 'Add section',
      name: 'Name',
      order: 'Order',
      text: 'Text',
      remove: 'Remove',
      save: 'Save',
      apply: 'Apply',
      cancel: 'Cancel',
      saving: 'Saving…',
      discard: 'Discard',
      unsaved: 'Unsaved changes',
      saved: 'Saved. Curation restarts with the new policy.',
      saveFailed: 'Could not save configuration.',
      disclosureNote: 'Hiding is disclosure, not authorization. A program that already knows a hidden name can still call it; use DSH permissions for boundaries.',
      completeNote: 'A complete prompt section replaces the assembled prompt after this plugin runs, so it cannot be hidden or extended here.',
      sdkWarning: 'Hiding tools:sdk removes every program binding from the next request, including Curate bridge tools.',
      statTools: 'tools declared',
      statHidden: 'hidden',
      statSummarized: 'summarized',
      statSdk: 'SDK bytes',
      statPrompt: 'prompt bytes',
      rawLabel: 'raw',
      overrideFor: 'Section text for',
      notObserved: 'Not observed',
      errConflict: 'Another writer changed the curation policy. Select Read latest and apply the edit again.',
      errUnavailable: 'This profile cannot persist plugin configuration.',
      errSectionUnknown: 'This section is not in the latest assembly.',
      errTransport: 'The Curate Remote service is unavailable. Enable the plugin and try again.',
    }

    const ZH = {
      nav: 'Curate',
      title: '管理 PTC 暴露给模型的内容',
      subtitle: '精简系统提示词，并决定哪些程序绑定保留在 SDK 中。',
      refresh: '读取最新装配',
      retry: '重试',
      loading: '正在读取最近一次装配…',
      loadFailed: '读取 Curate 快照失败。',
      noAssembly: '还没有观测到装配。先在 PTC 会话说一句话，再点“读取最新装配”。',
      observed: '跨会话的最近一次装配',
      projected: '按最近一次装配推算',
      custom: '自定义',
      confirmDiscard: '放弃未保存的改动？',
      savedUnconfirmed: '已保存，但新快照尚未取回。点“读取最新装配”确认推算的数字。',
      bridgeNote: 'Curate 的桥工具始终可见，检索与描述才能一直工作。',
      invalidAppend: '每个追加段落都需要非空名称与文本、有限的顺序值，并且名称不能重复。',
      appendConflict: '追加段落的名称不能与已有提示词段落重名。',
      savedLabel: '已节省',
      recalcOnSave: '保存后重算',
      capabilities: '能力',
      capabilitiesNote: '可见工具保留在 SDK 中；按需工具移到 curate_search 之后；禁用工具从 SDK 与检索中一起消失。',
      defaults: '默认值',
      availability: '可见性',
      disclosure: '描述',
      eager: '可见',
      onDemand: '按需',
      disabled: '禁用',
      full: '完整',
      summary: '摘要',
      filter: '筛选工具',
      noTools: '还没有观测到工具。',
      noMatchingTools: '没有匹配的工具。',
      unobserved: '不在最近一次装配中',
      fixed: '固定',
      resetTool: '重置',
      prompt: '提示词段落',
      promptNote: '关闭会移除段落；覆盖会替换段落文本；追加段落在官方段落之后按顺序排列。',
      noSections: '还没有观测到段落。',
      hide: '关闭',
      restore: '恢复',
      hiddenState: '已关闭',
      overriddenState: '已覆盖',
      editOverride: '编辑文本',
      resetOverride: '重置',
      appended: '追加',
      addSection: '添加段落',
      name: '名称',
      order: '顺序',
      text: '文本',
      remove: '移除',
      save: '保存',
      apply: '应用',
      cancel: '取消',
      saving: '保存中…',
      discard: '放弃',
      unsaved: '有未保存的改动',
      saved: '已保存，新的策略会随 Curate 重启生效。',
      saveFailed: '保存配置失败。',
      disclosureNote: '隐藏只是披露控制，不是授权。知道隐藏名字的程序仍然可以调用它；安全边界请使用 DSH 权限。',
      completeNote: 'complete 提示词段落会在本插件之后替换整个装配，因此这里无法关闭或追加它。',
      sdkWarning: '关闭 tools:sdk 会让下一次请求失去全部程序绑定，包括 Curate 的桥工具。',
      statTools: '个工具声明',
      statHidden: '个已隐藏',
      statSummarized: '个摘要',
      statSdk: 'SDK 字节',
      statPrompt: '提示词字节',
      rawLabel: '原始',
      overrideFor: '段落文本：',
      notObserved: '未观测',
      errConflict: '配置已被其他写入方修改，请点击“读取最新装配”后重新编辑。',
      errUnavailable: '当前 profile 不支持持久化插件配置。',
      errSectionUnknown: '最近一次装配中未包含该段落。',
      errTransport: 'Curate Remote 服务不可用，请确认插件已启用后重试。',
    }

    const EMPTY = { prompt: { hidden: [], overrides: {}, append: [] }, capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} } }
    const clone = value => JSON.parse(JSON.stringify(value))
    const available = ['eager', 'on-demand', 'disabled']
    const AVAILABILITY_LABEL = { eager: 'eager', 'on-demand': 'onDemand', disabled: 'disabled' }
    const disclosed = ['full', 'summary']
    const RETRYABLE_RPC_CODES = new Set([
      'gateway/service-unavailable',
      'gateway/definition-unavailable',
      'gateway/invocation-unavailable',
      'gateway/internal',
    ])

    function sameConfig(left, right) {
      return JSON.stringify(left) === JSON.stringify(right)
    }

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

    function formatBytes(value) {
      if (!Number.isFinite(value)) return '0 B'
      if (value < 1024) return value + ' B'
      return (value / 1024).toFixed(1) + ' KB'
    }

    const UTF8 = typeof TextEncoder === 'function' ? new TextEncoder() : null
    function byteLength(text) {
      if (typeof text !== 'string' || text.length === 0) return 0
      return UTF8 !== null ? UTF8.encode(text).length : text.length
    }

    function formatRpcError(error, t, fallbackKey) {
      if (error?.code === 'config/conflict') return t('errConflict')
      if (error?.code === 'config/unavailable') return t('errUnavailable')
      if (error?.code === 'section/unknown') return t('errSectionUnknown')
      if (error?.transport === true) return t('errTransport')
      return error?.message ?? t(fallbackKey)
    }

    function union(observed, configured) {
      const names = new Set(observed)
      for (const name of configured) names.add(name)
      return [...names].sort((a, b) => a < b ? -1 : a > b ? 1 : 0)
    }

    function normalizeCandidate(value) {
      const next = clone(value)
      if (Array.isArray(next.prompt?.append)) {
        next.prompt.append = next.prompt.append.map(entry => ({
          name: typeof entry.name === 'string' ? entry.name.trim() : '',
          order: entry.order,
          text: entry.text,
        }))
      }
      return next
    }

    function createRpc(ctx) {
      let mounting = null
      function ensureMounted() {
        if (mounting === null) {
          mounting = ctx.remote.$mount(RPC_REMOTE).catch(error => {
            mounting = null
            throw error
          })
        }
        return mounting
      }
      function resolveService() {
        const service = ctx.get?.('remote.' + RPC_SERVICE) ?? ctx.remote?.[RPC_SERVICE]
        if (service === undefined || typeof service.invoke !== 'function') return undefined
        return service
      }
      return async function call(operation, payload) {
        const maxAttempts = operation === 'save' ? 1 : 3
        for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
          try {
            await ensureMounted()
            const service = resolveService()
            if (service === undefined) {
              throw new Error('The Curate Remote service is unavailable. Enable the plugin and try again.')
            }
            const wire = await service.invoke(operation, payload)
            if (wire?.ok !== true) {
              const code = wire?.error?.code
              const message = wire?.error?.message ?? 'The Curate Remote service is unavailable.'
              if (attempt + 1 < maxAttempts && RETRYABLE_RPC_CODES.has(code)) {
                await sleep(250 * (attempt + 1))
                continue
              }
              return { ok: false, error: { code: code ?? 'rpc/transport', message, transport: true } }
            }
            const inner = wire.value
            if (inner === null || typeof inner !== 'object' || typeof inner.ok !== 'boolean') {
              return { ok: false, error: { code: 'rpc/malformed', message: 'Curate returned an unexpected response shape.' } }
            }
            return inner
          } catch (error) {
            if (attempt + 1 >= maxAttempts) {
              return {
                ok: false,
                error: { code: 'rpc/failed', message: error instanceof Error ? error.message : String(error), transport: true },
              }
            }
            await sleep(250 * (attempt + 1))
          }
        }
        return { ok: false, error: { code: 'rpc/failed', message: 'The Curate Remote service is unavailable.', transport: true } }
      }
    }

    function styles() {
      return h('style', null, [
        '.curate-page{display:flex;flex-direction:column;gap:18px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.5}',
        '.curate-head{display:flex;flex-direction:column;gap:4px}',
        '.curate-head h2{margin:0;font-size:18px;font-weight:600}',
        '.curate-head p{margin:0;color:var(--dsw-alias-label-tertiary)}',
        '.curate-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}',
        '.curate-stat{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px 14px;background:var(--dsw-alias-settings-card-fill,transparent)}',
        '.curate-stat strong{display:block;font-size:18px;font-weight:600}',
        '.curate-stat span{color:var(--dsw-alias-label-tertiary);font-size:12px}',
        '.curate-card{border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:12px}',
        '.curate-card h3{margin:0;font-size:15px;font-weight:600}',
        '.curate-note{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px}',
        '.curate-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px;padding:10px 0;border-top:1px solid var(--dsw-alias-border-l2)}',
        '.curate-main{min-width:0;display:flex;flex-direction:column;gap:2px}',
        '.curate-name{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;overflow-wrap:anywhere}',
        '.curate-desc{color:var(--dsw-alias-label-tertiary);font-size:12px;overflow-wrap:anywhere}',
        '.curate-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;flex-shrink:0}',
        '.curate-button{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);border-radius:8px;padding:4px 10px;font-size:12px;cursor:pointer}',
        '.curate-button:not([disabled]):hover{background:var(--dsw-alias-interactive-bg-hover)}',
        '.curate-button[disabled]{opacity:.5;cursor:default}',
        '.curate-button-primary{border-color:var(--dsw-alias-button-primary-fill);background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}',
        '.curate-button-primary:not([disabled]):hover{background:var(--dsw-alias-button-primary-hover)}',
        '.curate-button:focus-visible,.curate-select:focus-visible,.curate-input:focus-visible,.curate-textarea:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:1px}',
        '.curate-select,.curate-input{background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:4px 8px;font-size:12px;min-width:0}',
        '.curate-input{width:100%;box-sizing:border-box}',
        '.curate-textarea{width:100%;box-sizing:border-box;min-height:120px;resize:vertical;background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5}',
        '.curate-chip{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}',
        '.curate-banner{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
        '.curate-banner-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
        '.curate-banner-success{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}',
        '.curate-savebar{position:sticky;bottom:0;z-index:2;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-3)}',
        '.curate-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}',
        '.curate-grid{display:grid;grid-template-columns:minmax(120px,1fr) 100px;gap:8px}',
        '.curate-append{border:1px dashed var(--dsw-alias-border-l3);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px}',
        '.curate-empty{color:var(--dsw-alias-label-tertiary);font-size:13px;padding:8px 0}',
      ].join('\n'))
    }

    function Stat({ label, value, hint }) {
      return h('div', { className: 'curate-stat' }, h('strong', null, value), h('span', null, label), hint ? h('span', null, ' · ' + hint) : null)
    }

    const PAGE_STYLE = styles()

    function ToolRow({ name, row, explicit, effective, onAvailability, onDisclosure, onReset, t }) {
      const availability = effective.availability
      const disclosure = effective.disclosure
      return h('div', { className: 'curate-row' },
        h('div', { className: 'curate-main' },
          h('span', { className: 'curate-name' }, name),
          row?.description ? h('span', { className: 'curate-desc' }, row.description) : null,
          row === undefined ? h('span', { className: 'curate-desc' }, t('unobserved')) : null),
        h('div', { className: 'curate-actions' },
          row !== undefined ? h('span', { className: 'curate-chip' }, formatBytes(row.bytes)) : null,
          explicit ? h('span', { className: 'curate-chip' }, t('custom')) : null,
          explicit && row?.locked !== true ? h('button', {
            type: 'button', className: 'curate-button', 'aria-label': t('resetTool') + ' ' + name,
            onClick: () => onReset(name),
          }, t('resetTool')) : null,
          row?.locked === true ? h('span', { className: 'curate-chip' }, t('fixed')) : null,
          h('select', {
            className: 'curate-select', value: availability, disabled: row?.locked === true, 'aria-label': t('availability') + ' ' + name,
            onChange: event => onAvailability(name, event.target.value),
          }, available.map(value => h('option', { key: value, value }, t(AVAILABILITY_LABEL[value])))),
          h('select', {
            className: 'curate-select', value: disclosure, disabled: row?.locked === true || availability !== 'eager',
            'aria-label': t('disclosure') + ' ' + name,
            onChange: event => onDisclosure(name, event.target.value),
          }, disclosed.map(value => h('option', { key: value, value }, t(value))))))
    }

    function AppendEditor({ entry, index, onChange, onRemove, t }) {
      return h('div', { className: 'curate-append' },
        h('div', { className: 'curate-grid' },
          h('label', { className: 'curate-field' }, t('name'),
            h('input', { className: 'curate-input', value: entry.name, onChange: event => onChange(index, { name: event.target.value }) })),
          h('label', { className: 'curate-field' }, t('order'),
            h('input', { className: 'curate-input', type: 'number', value: Number.isFinite(entry.order) ? entry.order : '', onChange: event => onChange(index, { order: event.target.value === '' ? Number.NaN : Number(event.target.value) }) }))),
        h('label', { className: 'curate-field' }, t('text'),
          h('textarea', { className: 'curate-textarea', value: entry.text, onChange: event => onChange(index, { text: event.target.value }) })),
        h('div', { className: 'curate-actions' },
          h('button', { type: 'button', className: 'curate-button', onClick: () => onRemove(index) }, t('remove'))))
    }

    function CurateSection(props) {
      const { t, rpc } = props
      const [snapshot, setSnapshot] = React.useState(null)
      const [draft, setDraft] = React.useState(null)
      const [status, setStatus] = React.useState('loading')
      const [refreshing, setRefreshing] = React.useState(false)
      const [error, setError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [filter, setFilter] = React.useState('')
      const [editing, setEditing] = React.useState(null)
      const [appendTouched, setAppendTouched] = React.useState(false)
      const tRef = React.useRef(t)
      tRef.current = t
      const loadSeqRef = React.useRef(0)
      const editSeqRef = React.useRef(0)
      const mountedRef = React.useRef(true)

      const load = React.useCallback(async () => {
        const seq = ++loadSeqRef.current
        setRefreshing(true)
        setError(null)
        try {
          const result = await rpc('snapshot')
          if (seq !== loadSeqRef.current) return
          if (result?.ok !== true) throw new Error(formatRpcError(result?.error, tRef.current, 'loadFailed'))
          const value = result.value
          if (value === null || typeof value !== 'object' || value.config === undefined) {
            throw new Error(tRef.current('loadFailed'))
          }
          setSnapshot(value)
          setDraft(clone(value.config))
          setAppendTouched(false)
          setStatus('ready')
        } catch (cause) {
          if (seq !== loadSeqRef.current) return
          setError(cause instanceof Error ? cause.message : String(cause))
          setStatus(current => current === 'ready' ? 'ready' : 'error')
        } finally {
          if (seq === loadSeqRef.current) setRefreshing(false)
        }
      }, [rpc])

      React.useEffect(() => {
        mountedRef.current = true
        void load()
        return () => { mountedRef.current = false; loadSeqRef.current += 1; editSeqRef.current += 1 }
      }, [load])

      const dirty = snapshot !== null && draft !== null && !sameConfig(draft, snapshot.config)
      const editorDirty = editing !== null && editing.loading !== true && editing.error === undefined
        && editing.text !== editing.initial

      function patch(mutator) {
        setDraft(current => {
          if (current === null) return current
          const next = clone(current)
          mutator(next)
          return next
        })
        setNotice(null)
        setError(null)
      }

      function effectiveTool(name, row) {
        if (row?.locked === true) return { availability: 'eager', disclosure: 'full' }
        const item = draft?.capabilities.items?.[name]
        return {
          availability: item?.availability ?? draft?.capabilities.defaultAvailability ?? 'eager',
          disclosure: item?.disclosure ?? draft?.capabilities.defaultDisclosure ?? 'full',
        }
      }

      function setTool(name, key, value) {
        patch(next => {
          const item = next.capabilities.items[name] ?? {
            availability: next.capabilities.defaultAvailability,
            disclosure: next.capabilities.defaultDisclosure,
          }
          item[key] = value
          if (item.availability !== 'eager') item.disclosure = next.capabilities.defaultDisclosure
          if (item.availability === next.capabilities.defaultAvailability
            && (item.availability !== 'eager' || item.disclosure === next.capabilities.defaultDisclosure)) {
            delete next.capabilities.items[name]
          } else {
            next.capabilities.items[name] = item
          }
        })
      }

      function resetTool(name) {
        patch(next => { delete next.capabilities.items[name] })
      }

      function toggleHidden(name) {
        if (editing !== null && editing.name === name && !draft?.prompt.hidden.includes(name)) {
          editSeqRef.current += 1
          setEditing(null)
        }
        patch(next => {
          const index = next.prompt.hidden.indexOf(name)
          if (index === -1) next.prompt.hidden.push(name)
          else next.prompt.hidden.splice(index, 1)
        })
      }

      function applyEditor(base) {
        if (base === null) return base
        if (editing === null || editing.loading === true || editing.error !== undefined) return clone(base)
        const next = clone(base)
        if (!Object.hasOwn(next.prompt.overrides, editing.name) && editing.text === editing.initial) {
          return next
        }
        if (editing.text.trim().length === 0) delete next.prompt.overrides[editing.name]
        else next.prompt.overrides[editing.name] = editing.text
        return next
      }

      async function beginOverride(name) {
        const seq = ++editSeqRef.current
        if (editing !== null && editing.name !== name) {
          setDraft(current => applyEditor(current))
        }
        const existing = draft?.prompt.overrides?.[name]
        if (typeof existing === 'string') {
          setEditing({ name, text: existing, initial: existing, loading: false })
          return
        }
        setEditing({ name, text: '', initial: '', loading: true })
        try {
          const result = await rpc('section', { name })
          if (seq !== editSeqRef.current) return
          if (result?.ok !== true) throw new Error(formatRpcError(result?.error, tRef.current, 'loadFailed'))
          setEditing({ name, text: result.value.text, initial: result.value.text, loading: false })
        } catch (cause) {
          if (seq !== editSeqRef.current) return
          setEditing({ name, text: '', initial: '', loading: false, error: cause instanceof Error ? cause.message : String(cause) })
        }
      }

      function saveOverride() {
        if (editing === null) return
        setDraft(current => applyEditor(current))
        setEditing(null)
      }

      function resetOverride(name) {
        patch(next => { delete next.prompt.overrides[name] })
        setEditing(null)
      }

      function appendProblem(value, existingNames) {
        const names = new Set()
        for (const entry of value.prompt.append ?? []) {
          const name = typeof entry.name === 'string' ? entry.name.trim() : ''
          if (name.length === 0 || typeof entry.text !== 'string' || entry.text.trim().length === 0
            || !Number.isFinite(entry.order) || names.has(name)) return 'invalidAppend'
          if (existingNames.has(name)) return 'appendConflict'
          names.add(name)
        }
        return null
      }

      async function save() {
        if (draft === null || saving) return
        const candidate = normalizeCandidate(applyEditor(draft))
        const problem = appendProblem(candidate, existingSectionSet)
        if (problem !== null) {
          setAppendTouched(true)
          setError(t(problem))
          return
        }
        setSaving(true)
        setError(null)
        setNotice(null)
        const confirm = async target => {
          for (let attempt = 0; attempt < 6; attempt += 1) {
            try {
              const check = await rpc('snapshot')
              if (check?.ok === true && sameConfig(check.value.config, target)) return check.value
            } catch { /* the plugin is restarting; retry */ }
            await sleep(250)
          }
          return undefined
        }
        try {
          const result = await rpc('save', { config: candidate, expectedConfigHash: snapshot?.configHash })
          if (!mountedRef.current) return
          if (result?.ok === true) {
            setSnapshot(current => current === null ? current : { ...current, config: result.value.config, configHash: result.value.configHash })
            setDraft(clone(result.value.config))
            setEditing(null)
            setAppendTouched(false)
            const confirmed = await confirm(result.value.config)
            if (!mountedRef.current) return
            if (confirmed !== undefined) {
              setSnapshot(confirmed)
              setNotice(tRef.current('saved'))
            } else {
              setNotice(tRef.current('savedUnconfirmed'))
            }
          } else if (result?.error?.transport === true) {
            const confirmed = await confirm(candidate)
            if (!mountedRef.current) return
            if (confirmed !== undefined) {
              setSnapshot(confirmed)
              setDraft(clone(confirmed.config))
              setEditing(null)
              setAppendTouched(false)
              setNotice(tRef.current('saved'))
            } else {
              throw new Error(formatRpcError(result?.error, tRef.current, 'saveFailed'))
            }
          } else {
            throw new Error(formatRpcError(result?.error, tRef.current, 'saveFailed'))
          }
        } catch (cause) {
          if (!mountedRef.current) return
          setError(cause instanceof Error ? cause.message : String(cause))
        } finally {
          if (mountedRef.current) setSaving(false)
        }
      }

      const tools = snapshot === null || draft === null ? [] : union(
        snapshot.tools.map(tool => tool.name),
        Object.keys(draft.capabilities.items),
      )
      const needle = filter.trim().toLowerCase()
      const visibleTools = tools.filter(name => {
        if (needle.length === 0) return true
        const row = snapshot?.tools.find(tool => tool.name === name)
        return name.toLowerCase().includes(needle) || (row?.description ?? '').toLowerCase().includes(needle)
      })
      const rows = new Map((snapshot?.sections ?? []).map(section => [section.name, section]))
      const existingSectionSet = new Set((snapshot?.sections ?? []).filter(section => section.appended !== true).map(section => section.name))
      const sectionNames = (snapshot === null || draft === null ? [] : union(
        snapshot.sections.filter(section => section.appended !== true).map(section => section.name),
        [...draft.prompt.hidden, ...Object.keys(draft.prompt.overrides)],
      )).sort((left, right) => {
        const leftRow = rows.get(left)
        const rightRow = rows.get(right)
        if (leftRow !== undefined && rightRow !== undefined) return (leftRow.order ?? 0) - (rightRow.order ?? 0)
        if (leftRow !== undefined) return -1
        if (rightRow !== undefined) return 1
        return left < right ? -1 : left > right ? 1 : 0
      })
      const stats = snapshot?.stats
      const draftHiddenTools = snapshot === null || draft === null ? (stats?.hiddenToolCount ?? 0)
        : snapshot.tools.filter(tool => !tool.locked && effectiveTool(tool.name, tool).availability !== 'eager').length
      const draftSummarizedTools = snapshot === null || draft === null ? (stats?.summarizedToolCount ?? 0)
        : snapshot.tools.filter(tool => !tool.locked && effectiveTool(tool.name, tool).availability === 'eager' && effectiveTool(tool.name, tool).disclosure === 'summary').length
      const draftPromptVisibleBytes = snapshot === null || draft === null ? (stats?.promptVisibleBytes ?? 0)
        : snapshot.sections.filter(section => section.appended !== true).reduce((total, section) => {
          if (draft.prompt.hidden.includes(section.name)) return total
          if (Object.hasOwn(draft.prompt.overrides, section.name)) return total + byteLength(draft.prompt.overrides[section.name])
          return total + (section.bytes ?? 0)
        }, 0) + (draft.prompt.append ?? []).reduce((total, entry) => total + byteLength(entry.text), 0)
      const toolHint = draftHiddenTools + ' ' + t('statHidden') + (draftSummarizedTools > 0 ? ' · ' + draftSummarizedTools + ' ' + t('statSummarized') : '')
      const sdkHint = dirty ? t('recalcOnSave') : formatBytes(stats?.savedBytes ?? 0) + ' ' + t('savedLabel')
      const appendIssue = draft === null ? null : appendProblem(draft, existingSectionSet)
      const saveBlocked = saving || appendIssue !== null

      function confirmDiscard() {
        return dirty || editorDirty ? window.confirm(t('confirmDiscard')) : true
      }

      return h('div', { className: 'curate-page' },
        PAGE_STYLE,
        h('div', { className: 'curate-head' },
          h('div', { style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 } },
            h('div', null, h('h2', null, t('title')), h('p', null, t('subtitle'))),
            h('button', {
              type: 'button', className: 'curate-button', disabled: refreshing || saving,
              onClick: () => { if (confirmDiscard()) void load() },
            }, t('refresh')))),
        status === 'ready' && snapshot?.observedAt != null
          ? h('p', { className: 'curate-note' }, t('observed') + ': ' + new Date(snapshot.observedAt).toLocaleString())
          : null,
        refreshing ? h('div', { className: 'curate-banner', role: 'status' }, t('loading')) : null,
        status === 'error' ? h('div', { className: 'curate-banner curate-banner-error' },
          h('div', null, error ?? t('loadFailed')),
          h('div', { style: { marginTop: 8 } },
            h('button', { type: 'button', className: 'curate-button', onClick: () => { void load() } }, t('retry')))) : null,
        notice !== null ? h('div', { className: 'curate-banner curate-banner-success', role: 'status' }, notice) : null,
        error !== null && status !== 'error' ? h('div', { className: 'curate-banner curate-banner-error', role: 'alert' }, error) : null,
        status === 'ready' && snapshot?.observedAt === null ? h('div', { className: 'curate-banner' }, t('noAssembly')) : null,
        status === 'ready' && stats !== undefined ? h('div', null,
          h('div', { className: 'curate-stats' },
            h(Stat, { label: t('statTools'), value: String(stats.toolCount), hint: toolHint }),
            h(Stat, { label: t('statSdk'), value: formatBytes(stats.visibleSdkBytes), hint: sdkHint }),
            h(Stat, { label: t('statPrompt'), value: formatBytes(draftPromptVisibleBytes), hint: formatBytes(stats.promptBytes) + ' ' + t('rawLabel') })),
          h('p', { className: 'curate-note' }, t('projected'))) : null,
        status === 'ready' && draft !== null ? h('section', { className: 'curate-card' },
          h('div', { className: 'curate-head' }, h('h3', null, t('capabilities')), h('p', { className: 'curate-note' }, t('capabilitiesNote'))),
          h('p', { className: 'curate-note' }, t('bridgeNote')),
          h('div', { className: 'curate-actions', style: { justifyContent: 'flex-start', flexWrap: 'wrap' } },
            h('label', { className: 'curate-field' }, t('defaults') + ' · ' + t('availability'),
              h('select', {
                className: 'curate-select', value: draft.capabilities.defaultAvailability,
                onChange: event => patch(next => { next.capabilities.defaultAvailability = event.target.value }),
              }, available.map(value => h('option', { key: value, value }, t(AVAILABILITY_LABEL[value]))))),
            h('label', { className: 'curate-field' }, t('defaults') + ' · ' + t('disclosure'),
              h('select', {
                className: 'curate-select', value: draft.capabilities.defaultDisclosure,
                onChange: event => patch(next => { next.capabilities.defaultDisclosure = event.target.value }),
              }, disclosed.map(value => h('option', { key: value, value }, t(value))))),
            h('label', { className: 'curate-field', style: { flex: '1 1 180px' } }, t('filter'),
              h('input', { className: 'curate-input', value: filter, onChange: event => setFilter(event.target.value) }))),
          visibleTools.length === 0 ? h('div', { className: 'curate-empty' }, tools.length === 0 ? t('noTools') : t('noMatchingTools')) : null,
          visibleTools.map(name => {
            const row = snapshot.tools.find(tool => tool.name === name)
            return h(ToolRow, {
              key: name,
              name,
              row,
              explicit: Object.hasOwn(draft.capabilities.items, name),
              effective: effectiveTool(name, row),
              onAvailability: (toolName, value) => setTool(toolName, 'availability', value),
              onDisclosure: (toolName, value) => setTool(toolName, 'disclosure', value),
              onReset: resetTool,
              t,
            })
          })) : null,
        status === 'ready' && draft !== null ? h('section', { className: 'curate-card' },
          h('div', { className: 'curate-head' }, h('h3', null, t('prompt')), h('p', { className: 'curate-note' }, t('promptNote'))),
          sectionNames.length === 0 ? h('div', { className: 'curate-empty' }, t('noSections')) : null,
          sectionNames.map(name => {
            const row = rows.get(name)
            const hidden = draft.prompt.hidden.includes(name)
            const overridden = Object.hasOwn(draft.prompt.overrides, name)
            return h('div', { key: name },
              h('div', { className: 'curate-row' },
                h('div', { className: 'curate-main' },
                  h('span', { className: 'curate-name' }, name),
                  h('span', { className: 'curate-desc' },
                    (row === undefined ? t('notObserved') : row.order + ' · ' + formatBytes(row.bytes))
                    + (hidden ? ' · ' + t('hiddenState') : '')
                    + (overridden ? ' · ' + t('overriddenState') : ''))),
                h('div', { className: 'curate-actions' },
                  row?.locked === true ? h('span', { className: 'curate-chip' }, t('fixed')) : null,
                  h('button', {
                    type: 'button', className: 'curate-button', disabled: row?.locked === true && !hidden,
                    'aria-label': (hidden ? t('restore') : t('hide')) + ' ' + name,
                    onClick: () => toggleHidden(name),
                  }, hidden ? t('restore') : t('hide')),
                  h('button', {
                    type: 'button', className: 'curate-button', disabled: hidden || row?.locked === true,
                    'aria-label': t('editOverride') + ' ' + name,
                    onClick: () => { void beginOverride(name) },
                  }, t('editOverride')),
                  overridden ? h('button', {
                    type: 'button', className: 'curate-button', 'aria-label': t('resetOverride') + ' ' + name,
                    onClick: () => resetOverride(name),
                  }, t('resetOverride')) : null)),
              editing !== null && editing.name === name ? h('div', { className: 'curate-append', style: { marginBottom: 8 } },
                h('div', { className: 'curate-note' }, t('overrideFor') + ' ' + name),
                editing.loading ? h('div', { className: 'curate-empty' }, t('loading')) : null,
                !editing.loading && editing.error === undefined ? h('textarea', {
                  className: 'curate-textarea', value: editing.text,
                  'aria-label': t('overrideFor') + ' ' + name,
                  onChange: event => setEditing(current => current === null ? current : { ...current, text: event.target.value }),
                }) : null,
                editing.error ? h('div', { className: 'curate-banner curate-banner-error' }, editing.error) : null,
                h('div', { className: 'curate-actions' },
                  editing.error !== undefined ? h('button', { type: 'button', className: 'curate-button', onClick: () => { void beginOverride(name) } }, t('retry')) : null,
                  h('button', { type: 'button', className: 'curate-button curate-button-primary', disabled: editing.loading || editing.error !== undefined, onClick: saveOverride }, t('apply')),
                  h('button', { type: 'button', className: 'curate-button', onClick: () => { editSeqRef.current += 1; setEditing(null) } }, t('cancel')))) : null)
          }),
          h('div', { className: 'curate-head' }, h('h3', null, t('appended'))),
          (draft.prompt.append ?? []).map((entry, index) => h(AppendEditor, {
            key: index, entry, index, t,
            onChange: (at, change) => { setAppendTouched(true); patch(next => { Object.assign(next.prompt.append[at], change) }) },
            onRemove: at => patch(next => { next.prompt.append.splice(at, 1) }),
          })),
          h('div', { className: 'curate-actions', style: { justifyContent: 'flex-start' } },
            h('button', {
              type: 'button', className: 'curate-button',
              onClick: () => { setAppendTouched(false); patch(next => {
                let index = 1
                while (next.prompt.append.some(entry => entry.name === 'curate:custom-' + index)) index += 1
                next.prompt.append.push({ name: 'curate:custom-' + index, order: 9900, text: '' })
              }) },
            }, t('addSection'))),
          appendTouched && appendIssue !== null ? h('p', { className: 'curate-banner curate-banner-error', role: 'alert' }, t(appendIssue)) : null,
          h('p', { className: 'curate-note' }, t('completeNote')),
          draft.prompt.hidden.includes('tools:sdk')
            ? h('p', { className: 'curate-banner curate-banner-error' }, t('sdkWarning'))
            : null,
          h('p', { className: 'curate-note' }, t('disclosureNote'))) : null,
        saving || dirty || editorDirty ? h('div', { className: 'curate-savebar' },
          h('span', { role: 'status' }, saving ? t('saving') : (error ?? t('unsaved'))),
          h('div', { className: 'curate-actions' },
            h('button', {
              type: 'button', className: 'curate-button', disabled: saving,
              onClick: () => { if (confirmDiscard()) { setDraft(clone(snapshot.config)); setNotice(null); setError(null); setEditing(null); setAppendTouched(false) } },
            }, t('discard')),
            h('button', { type: 'button', className: 'curate-button curate-button-primary', disabled: saveBlocked, onClick: () => { void save() } }, saving ? t('saving') : t('save')))) : null)
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'curate: settings dictionaries')
        const rpc = createRpc(ctx)
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'curate',
          order: 60,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({ rpc }),
        }, CurateSection))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: 'curate', locale: NS,
        }, ({ size, active }) => h('svg', {
          width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
          stroke: 'currentColor', strokeWidth: active ? 2 : 1.6, strokeLinecap: 'round',
          strokeLinejoin: 'round', 'aria-hidden': true,
        }, h('path', { d: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1' }),
        h('circle', { cx: 15, cy: 6, r: 2 }), h('circle', { cx: 9, cy: 12, r: 2 }), h('circle', { cx: 17, cy: 18, r: 2 }))))
      },
    }
  },
})

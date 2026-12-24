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
      title: 'Context curation',
      subtitle: 'Trim system prompt sections and disclose tool definitions on demand.',
      refresh: 'Refresh snapshot',
      retry: 'Retry',
      loading: 'Loading latest snapshot…',
      loadFailed: 'Could not read the curation snapshot.',
      noAssembly: 'No context snapshot yet. Send one message in a session, then click Refresh snapshot.',
      capturedJustNow: 'Captured just now',
      capturedMinutesAgo: 'm ago',
      capturedHoursAgo: 'h ago',
      capturedAt: 'Captured',
      budgetOf: 'of',
      budgetTitle: 'Steady-state prompt size',
      budgetRaw: 'raw',
      budgetNote: 'UTF-8 system-prompt bytes after a fresh assembly; existing sessions keep earlier system messages until compaction; bytes are not tokens or the whole conversation.',
      budgetEstimated: 'estimate',
      budgetSmaller: 'smaller',
      budgetAdded: 'larger',
      budgetUnchanged: 'No steady-state reduction',
      budgetPromptText: 'Other prompt text',
      budgetBuiltinSdk: 'Built-in SDK',
      budgetMcpSdk: 'MCP SDK',
      budgetToolsSummary: 'tools',
      sourceSession: 'Latest PTC source session',
      tabCapabilities: 'Capabilities',
      tabPrompt: 'Prompt sections',
      tierFull: 'Visible (full)',
      tierSummary: 'Summary only',
      tierName: 'Name only',
      tierOnDemand: 'On demand',
      tierDisabled: 'Disabled',
      tierFollowDefault: 'Follow default',
      tierMixed: 'Mixed · set all…',
      defaultTier: 'Default policy',
      quickPresets: 'Quick presets',
      presetPlaceholder: 'Apply preset…',
      presetAllVisible: 'All visible (default)',
      presetAllOnDemand: 'All on demand',
      sortBy: 'Sort',
      sortBytes: 'Size (largest)',
      sortName: 'Name (A–Z)',
      filterAll: 'All',
      filterCustom: 'Custom',
      filterEager: 'Eager',
      filterOnDemand: 'On demand',
      filterDisabled: 'Disabled',
      groupBuiltin: 'Built-in tools',
      groupCurate: 'Curate (fixed)',
      groupBatchLabel: 'Set group tier',
      filteredBatchPrefix: 'Matching',
      filteredBatchAction: 'Set matched…',
      toolTierLabel: 'Exposure for',
      previewSection: 'Preview',
      closePreview: 'Hide preview',
      doneEditing: 'Done editing',
      viewOriginal: 'View original',
      viewOverride: 'View override',
      previewTruncated: 'Preview truncated to first 8,000 characters',
      emptySectionText: '(empty section)',
      showEmptySections: 'Show empty sections',
      hideEmptySections: 'Hide empty sections',
      placement: 'Placement',
      placeStart: 'Top instructions (100)',
      placeBeforeTools: 'Before tools (4500)',
      placeEnd: 'End of prompt (9900)',
      placeCustom: 'Custom order',
      toolsOnDemandHint: 'Tools on demand',
      toolsNameOnlyHint: 'Tools available by name only',
      toolsDisabledHint: 'Tools disabled',
      advancedNotes: 'Notes & limits',
      custom: 'Custom',
      confirmDiscard: 'Discard unsaved changes?',
      confirmDiscardAction: 'Confirm discard',
      confirmRefresh: 'Refreshing will overwrite your unsaved changes.',
      confirmRefreshAction: 'Overwrite & refresh',
      draftDriftNotice: 'The saved policy changed while this panel was closed. Choose whether to load the latest policy or keep editing your draft.',
      useLatestConfig: 'Use latest',
      keepDraft: 'Keep my draft',
      retryConfirm: 'Retry check',
      savedUnconfirmed: 'Changes were saved, but the updated snapshot is still loading.',
      invalidAppend: 'Every appended section needs a non-empty name and text, a finite order, and a unique name.',
      appendConflict: 'Appended section names cannot collide with an existing prompt section.',
      emptyOverride: 'Override text cannot be empty. Use Hide to remove a section, or Reset to restore the original.',
      filter: 'Filter tools',
      noTools: 'No tools observed yet.',
      noMatchingTools: 'No tools match the filter.',
      unobserved: 'Not in the latest assembly',
      fixed: 'Fixed',
      resetTool: 'Reset',
      prompt: 'Prompt sections',
      promptNote: 'Hidden sections are retired with a retirement notice. An override replaces the section text. Appended sections follow the official ones at their order.',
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
      cancel: 'Cancel',
      saving: 'Saving and applying policy…',
      discard: 'Discard',
      unsaved: 'Unsaved changes',
      saved: 'Saved. Policy applies to the next assembly; savings appear in a new session or after compaction.',
      saveFailed: 'Could not save configuration.',
      disclosureNote: 'Name only lists the binding name and removes its declaration; call curate_describe first. Summary only keeps the declaration with a one-line description. On-demand hides the declaration but a program that knows the name may still call it; Disabled is denied at execution for PTC program calls; DSH permissions remain the security boundary.',
      enforcementWarning: 'This host has no PTC execution guard: Disabled is not enforced on this host, so disabled capabilities remain callable by name.',
      parseWarning: 'The official tools:sdk was left unchanged: its format was not fully understood or could not be rendered ({status}). Capability disclosure edits do not apply to it.',
      promptLockedBanner: 'The complete section "{name}" replaces the assembled prompt after the waterfall, so prompt policy is inactive.',
      promptPolicyErrorWarning: 'The prompt transform failed, so the upstream prompt was left unchanged.',
      completeNote: 'A complete prompt section is restored after the waterfall and replaces the assembled prompt, so prompt policy is inactive while it is present.',
      completeLocked: 'Complete · locked',
      sdkWarning: 'Hiding tools:sdk removes every program binding from the next request, including Curate bridge tools.',
      statHidden: 'hidden',
      statNameOnly: 'name only',
      overrideFor: 'Section text for',
      notObserved: 'Not observed',
      errConflict: 'Another writer changed the curation policy. Select Refresh snapshot and apply the edit again.',
      errUnavailable: 'This profile cannot persist plugin configuration.',
      errSectionUnknown: 'This section is not in the latest assembly.',
      errTransport: 'The Curate Remote service is unavailable. Enable the plugin and try again.',
    }

    const ZH = {
      nav: '上下文精简',
      title: '精简发给模型的上下文',
      subtitle: '按需暴露工具定义，并裁剪或改写系统提示词段落。',
      refresh: '刷新快照',
      retry: '重试',
      loading: '正在读取最近一次上下文快照…',
      loadFailed: '读取 Curate 快照失败。',
      noAssembly: '还没有捕获到上下文快照。先在任意会话发送一条消息，再点击“刷新快照”。',
      capturedJustNow: '刚刚捕获',
      capturedMinutesAgo: '分钟前捕获',
      capturedHoursAgo: '小时前捕获',
      capturedAt: '捕获于',
      budgetOf: '/',
      budgetTitle: '稳态提示词大小',
      budgetRaw: '原始',
      budgetNote: 'UTF-8 系统提示词字节数，按全新装配计算；已有会话在压缩前仍保留早先的系统消息；字节数不等于 token 数，也不包含整段对话。',
      budgetEstimated: '估算',
      budgetSmaller: '减少',
      budgetAdded: '增大',
      budgetUnchanged: '稳态无减少',
      budgetPromptText: '其他提示词正文',
      budgetBuiltinSdk: '内置工具 SDK',
      budgetMcpSdk: 'MCP SDK',
      budgetToolsSummary: '个工具',
      sourceSession: '最近 PTC 来源会话',
      tabCapabilities: '能力披露',
      tabPrompt: '提示词段落',
      tierFull: '完整可见',
      tierSummary: '仅摘要',
      tierName: '仅名称',
      tierOnDemand: '按需检索',
      tierDisabled: '隐藏禁用',
      tierFollowDefault: '跟随默认',
      tierMixed: '混合 · 整组设为…',
      defaultTier: '默认档位',
      quickPresets: '快捷策略',
      presetPlaceholder: '套用预设…',
      presetAllVisible: '全部可见（默认）',
      presetAllOnDemand: '全部按需',
      sortBy: '排序',
      sortBytes: '按字节降序',
      sortName: '按名称',
      filterAll: '全部',
      filterCustom: '已自定义',
      filterEager: '常驻',
      filterOnDemand: '按需',
      filterDisabled: '已禁用',
      groupBuiltin: '内置工具',
      groupCurate: 'Curate 固定',
      groupBatchLabel: '整组批量设置',
      filteredBatchPrefix: '当前匹配',
      filteredBatchAction: '批量设为…',
      toolTierLabel: '暴露档位：',
      previewSection: '查看',
      closePreview: '收起',
      doneEditing: '完成编辑',
      viewOriginal: '查看原文',
      viewOverride: '查看覆盖文本',
      previewTruncated: '已截断预览，仅展示前 8,000 字符',
      emptySectionText: '（空段落）',
      showEmptySections: '显示空段落',
      hideEmptySections: '收起空段落',
      placement: '插入位置',
      placeStart: '开头指令区 (100)',
      placeBeforeTools: '工具说明之前 (4500)',
      placeEnd: '系统提示词末尾 (9900)',
      placeCustom: '自定义顺序',
      toolsOnDemandHint: '对应工具已按需',
      toolsNameOnlyHint: '对应工具仅按名称可见',
      toolsDisabledHint: '对应工具已禁用',
      advancedNotes: '限制说明',
      custom: '自定义',
      confirmDiscard: '放弃未保存的改动？',
      confirmDiscardAction: '确认放弃',
      confirmRefresh: '刷新快照将覆盖当前未保存的改动。',
      confirmRefreshAction: '覆盖并刷新',
      draftDriftNotice: '后台配置在你离开期间已变更，请选择采用最新配置或继续编辑当前草稿。',
      useLatestConfig: '采用最新配置',
      keepDraft: '继续编辑草稿',
      retryConfirm: '重试确认',
      savedUnconfirmed: '策略已保存，但新快照仍在加载中。',
      invalidAppend: '每个追加段落都需要非空名称与文本、有限的顺序值，并且名称不能重复。',
      appendConflict: '追加段落的名称不能与已有提示词段落重名。',
      emptyOverride: '覆盖文本不能为空；如需移除段落请点击“关闭”，或点击“重置”恢复原文。',
      filter: '筛选工具',
      noTools: '还没有观测到工具。',
      noMatchingTools: '没有匹配的工具。',
      unobserved: '不在最近一次装配中',
      fixed: '固定',
      resetTool: '重置',
      prompt: '提示词段落',
      promptNote: '关闭的段落会以退出提示标记为已退役；覆盖会替换段落文本；追加段落在官方段落之后按顺序排列。',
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
      cancel: '取消',
      saving: '正在保存并应用策略…',
      discard: '放弃',
      unsaved: '有未保存的改动',
      saved: '已保存。策略会在下一次装配生效；节省量需在新会话或压缩后才会出现。',
      saveFailed: '保存配置失败。',
      disclosureNote: '仅名称只列出绑定名称并移除声明；使用前请先调用 curate_describe。仅摘要保留声明，但只保留一行描述。按需会隐藏声明，但知道名字的程序仍可能调用它；禁用会在 PTC 程序调用执行时被拒绝；DSH 权限仍是安全边界。',
      enforcementWarning: '当前宿主没有 PTC 执行守卫：“禁用”在此宿主上不会被执行，已禁用的能力仍可按名称调用。',
      parseWarning: '官方 tools:sdk 保持原样：其格式未被完全理解或无法渲染（{status}）。能力披露修改不会应用到它上面。',
      promptLockedBanner: 'complete 段落“{name}”会在瀑布流之后替换整个已装配提示词，因此提示词策略不生效。',
      promptPolicyErrorWarning: '提示词转换失败，上游提示词保持不变。',
      completeNote: 'complete 提示词段落会在瀑布流之后恢复并替换已装配的提示词，因此存在时提示词策略不生效。',
      completeLocked: 'complete · 已锁定',
      sdkWarning: '关闭 tools:sdk 会让下一次请求失去全部程序绑定，包括 Curate 的桥工具。',
      statHidden: '个已隐藏',
      statNameOnly: '仅名称',
      overrideFor: '段落文本：',
      notObserved: '未观测',
      errConflict: '配置已被其他写入方修改，请点击“刷新快照”后重新编辑。',
      errUnavailable: '当前 profile 不支持持久化插件配置。',
      errSectionUnknown: '最近一次装配中未包含该段落。',
      errTransport: 'Curate Remote 服务不可用，请确认插件已启用后重试。',
    }

    const EMPTY = { prompt: { hidden: [], overrides: {}, append: [] }, capabilities: { defaultAvailability: 'eager', defaultDisclosure: 'full', items: {} } }
    const clone = value => JSON.parse(JSON.stringify(value))
    const TIERS = ['eager:full', 'eager:summary', 'eager:name', 'on-demand', 'disabled']
    const TIER_LABEL = { 'eager:full': 'tierFull', 'eager:summary': 'tierSummary', 'eager:name': 'tierName', 'on-demand': 'tierOnDemand', disabled: 'tierDisabled' }
    const PREVIEW_CHAR_LIMIT = 8000
    const PLACEMENT_PRESETS = [
      { id: 'start', order: 100, labelKey: 'placeStart' },
      { id: 'before-tools', order: 4500, labelKey: 'placeBeforeTools' },
      { id: 'end', order: 9900, labelKey: 'placeEnd' },
    ]

    function placementForOrder(order) {
      const match = PLACEMENT_PRESETS.find(preset => preset.order === order)
      return match !== undefined ? match.id : 'custom'
    }

    function promptToolHint(sectionName, snapshotTools, effectiveTool, t) {
      if (typeof sectionName !== 'string' || !Array.isArray(snapshotTools) || snapshotTools.length === 0) return null
      let matched = []
      if (sectionName.startsWith('mcp:')) {
        const server = sectionName.slice(4)
        matched = snapshotTools.filter(tool => !tool.locked && classifyGroup(tool.name, tool).id === 'mcp:' + server)
      } else if (sectionName.startsWith('tool:')) {
        const target = sectionName.slice(5)
        matched = snapshotTools.filter(tool => !tool.locked && tool.name === target)
      }
      if (matched.length === 0) return null
      const tiers = matched.map(tool => {
        const exposure = effectiveTool(tool.name, tool)
        return toTier(exposure.availability, exposure.disclosure)
      })
      if (tiers.every(tier => tier === 'disabled')) return t('toolsDisabledHint')
      if (tiers.every(tier => tier === 'eager:name')) return t('toolsNameOnlyHint')
      if (tiers.every(tier => tier === 'on-demand' || tier === 'disabled')) return t('toolsOnDemandHint')
      return null
    }

    function toTier(availability, disclosure) {
      if (availability === 'disabled') return 'disabled'
      if (availability === 'on-demand') return 'on-demand'
      if (disclosure === 'summary') return 'eager:summary'
      if (disclosure === 'name') return 'eager:name'
      return 'eager:full'
    }

    function fromTier(tier) {
      if (tier === 'disabled') return { availability: 'disabled', disclosure: 'full' }
      if (tier === 'on-demand') return { availability: 'on-demand', disclosure: 'full' }
      if (tier === 'eager:summary') return { availability: 'eager', disclosure: 'summary' }
      if (tier === 'eager:name') return { availability: 'eager', disclosure: 'name' }
      return { availability: 'eager', disclosure: 'full' }
    }

    function classifyGroup(name, row) {
      if (row?.group && typeof row.group.id === 'string') return row.group
      if (row?.locked === true) return { id: 'curate', kind: 'curate', server: null, shortName: name }
      const match = /^mcp__(.+?)__(.+)$/.exec(name)
      if (match !== null) return { id: 'mcp:' + match[1], kind: 'mcp', server: match[1], shortName: match[2] }
      return { id: 'builtin', kind: 'builtin', server: null, shortName: name }
    }

    function groupDisplayName(group, t) {
      if (group.kind === 'curate') return t('groupCurate')
      if (group.kind === 'mcp') return 'MCP · ' + group.server
      return t('groupBuiltin')
    }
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

    function formatRelativeTime(timestamp, t) {
      if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return ''
      const deltaMs = Date.now() - timestamp
      if (deltaMs < 60_000) return t('capturedJustNow')
      const mins = Math.floor(deltaMs / 60_000)
      if (mins < 60) return mins + ' ' + t('capturedMinutesAgo')
      const hours = Math.floor(mins / 60)
      if (hours < 24) return hours + ' ' + t('capturedHoursAgo')
      return t('capturedAt') + ' ' + new Date(timestamp).toLocaleString()
    }

    function inferGroupKind(tool) {
      if (tool?.group?.kind) return tool.group.kind
      if (tool?.locked === true) return 'curate'
      if (typeof tool?.name === 'string' && /^mcp__.+?__.+$/.test(tool.name)) return 'mcp'
      return 'builtin'
    }

    function visibleBytes(tool, exposure) {
      const tier = toTier(exposure.availability, exposure.disclosure)
      if (tier === 'eager:full') return tool?.fullBytes ?? tool?.bytes ?? 0
      if (tier === 'eager:summary') return tool?.summaryBytes ?? tool?.fullBytes ?? tool?.bytes ?? 0
      if (tier === 'eager:name') return tool?.nameBytes ?? 0
      return 0
    }

    function estimateBudget(snapshot, draft, effectiveTool, estimated) {
      const stats = snapshot?.stats ?? {}
      const sections = snapshot?.sections ?? []
      const tools = snapshot?.tools ?? []
      const lockedByComplete = snapshot?.promptLockedByComplete === true
      const parseStatus = snapshot?.parseStatus ?? 'ok'
      const rawNonSdk = Number.isFinite(stats.nonSdkPromptBytes)
        ? stats.nonSdkPromptBytes
        : sections
          .filter(s => s.appended !== true && s.name !== 'tools:sdk')
          .reduce((sum, s) => sum + (s.bytes ?? 0), 0)
      const rawSdk = Number.isFinite(stats.sdkBytes)
        ? stats.sdkBytes
        : (sections.find(s => s.name === 'tools:sdk')?.bytes ?? 0)
      const promptBytes = Number.isFinite(stats.promptBytes) ? stats.promptBytes : rawNonSdk + rawSdk
      const observedSteady = Number.isFinite(stats.steadyPromptBytes) ? stats.steadyPromptBytes : promptBytes
      const observedSdk = Number.isFinite(stats.steadySdkBytes)
        ? stats.steadySdkBytes
        : Math.max(0, observedSteady - (Number.isFinite(stats.steadyNonSdkPromptBytes) ? stats.steadyNonSdkPromptBytes : 0))
      const observedNonSdk = Number.isFinite(stats.steadyNonSdkPromptBytes)
        ? stats.steadyNonSdkPromptBytes
        : Math.max(0, observedSteady - observedSdk)

      let typedCount = 0
      let hiddenTools = 0
      let summarizedTools = 0
      let nameOnlyTools = 0
      let builtinWeights = 0
      let mcpWeights = 0
      for (const tool of tools) {
        const eff = effectiveTool(tool.name, tool)
        const tier = toTier(eff.availability, eff.disclosure)
        if (tier === 'on-demand' || tier === 'disabled') {
          if (!tool.locked) hiddenTools += 1
          continue
        }
        if (!tool.locked && tier === 'eager:summary') summarizedTools += 1
        if (!tool.locked && tier === 'eager:name') nameOnlyTools += 1
        if (tier === 'eager:full' || tier === 'eager:summary') typedCount += 1
        const entryBytes = visibleBytes(tool, eff)
        if (inferGroupKind(tool) === 'mcp') mcpWeights += entryBytes
        else builtinWeights += entryBytes
      }

      let steadyNonSdkPromptBytes = observedNonSdk
      let steadySdkBytes = observedSdk
      if (estimated && !lockedByComplete && draft !== null) {
        const observedSectionNames = new Set(sections.filter(s => s.appended !== true).map(s => s.name))
        steadyNonSdkPromptBytes = sections
          .filter(s => s.appended !== true && s.name !== 'tools:sdk')
          .reduce((sum, s) => {
            if (draft.prompt.hidden.includes(s.name)) return sum
            if (Object.hasOwn(draft.prompt.overrides, s.name)) return sum + byteLength(draft.prompt.overrides[s.name])
            return sum + (s.bytes ?? 0)
          }, 0)
          + (draft.prompt.append ?? []).reduce((sum, entry) => observedSectionNames.has(entry.name) ? sum : sum + byteLength(entry.text), 0)

        const sdkHidden = draft.prompt.hidden.includes('tools:sdk')
        const hasSdk = sections.some(s => s.name === 'tools:sdk')
        if (!hasSdk || sdkHidden) {
          steadySdkBytes = 0
        } else if (Object.hasOwn(draft.prompt.overrides, 'tools:sdk')) {
          steadySdkBytes = byteLength(draft.prompt.overrides['tools:sdk'])
        } else if (parseStatus === 'ok') {
          const overhead = Number.isFinite(stats.sdkOverheadBytes) ? stats.sdkOverheadBytes : 0
          const entryEstimate = builtinWeights + mcpWeights
          const nameOnlyOverhead = Number.isFinite(stats.nameOnlyOverheadBytes) ? stats.nameOnlyOverheadBytes : 0
          // 0.4 puts one blank line between the preamble and the first section and
          // between each pair of sections, so typed sections cost typedCount separators.
          const typedNewlines = typedCount * 2
          const nameOnlyHeader = nameOnlyTools > 0 ? nameOnlyOverhead : 0
          const nextEstimate = overhead + entryEstimate + typedNewlines + nameOnlyHeader
          steadySdkBytes = Math.min(rawSdk, Math.max(0, nextEstimate))
        } else {
          steadySdkBytes = rawSdk
        }
      }

      const steadyPromptBytes = lockedByComplete
        ? observedSteady
        : (estimated ? steadyNonSdkPromptBytes + steadySdkBytes : observedSteady)
      if (lockedByComplete || !estimated) {
        steadyNonSdkPromptBytes = observedNonSdk
        steadySdkBytes = observedSdk
      }
      const steadySavedBytes = (!estimated || lockedByComplete) && Number.isFinite(stats.steadySavedBytes)
        ? stats.steadySavedBytes
        : Math.max(0, promptBytes - steadyPromptBytes)
      const steadySavedPct = promptBytes > 0 ? Math.round((steadySavedBytes / promptBytes) * 100) : 0

      let builtinSdkBytes = 0
      let mcpSdkBytes = 0
      if (steadySdkBytes > 0) {
        const weightTotal = builtinWeights + mcpWeights
        if (lockedByComplete || weightTotal === 0) {
          builtinSdkBytes = steadySdkBytes
        } else {
          builtinSdkBytes = Math.round(steadySdkBytes * (builtinWeights / weightTotal))
          mcpSdkBytes = Math.max(0, steadySdkBytes - builtinSdkBytes)
        }
      }

      return {
        promptBytes,
        steadyPromptBytes,
        steadySavedBytes,
        steadySavedPct,
        steadyNonSdkPromptBytes,
        steadySdkBytes,
        builtinSdkBytes,
        mcpSdkBytes,
        hiddenTools,
        summarizedTools,
        nameOnlyTools,
        toolCount: tools.length,
      }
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
      if (next.prompt?.overrides && typeof next.prompt.overrides === 'object') {
        for (const [key, text] of Object.entries(next.prompt.overrides)) {
          if (typeof text !== 'string' || text.trim().length === 0) delete next.prompt.overrides[key]
        }
      }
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
        const service = ctx.get?.('remote:' + RPC_SERVICE) ?? ctx.remote?.[RPC_SERVICE]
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

    function createUiStore() {
      const state = {
        draft: null,
        baseConfigHash: null,
        activeTab: 'capabilities',
        filter: '',
        sortMode: 'bytes',
        statusFilter: 'all',
        expandedGroups: {},
        showEmptySections: false,
        reset() {
          this.draft = null
          this.baseConfigHash = null
          this.activeTab = 'capabilities'
          this.filter = ''
          this.sortMode = 'bytes'
          this.statusFilter = 'all'
          this.expandedGroups = {}
          this.showEmptySections = false
        },
      }
      return state
    }

    function styles() {
      return h('style', null, [
        '.curate-page{display:flex;flex-direction:column;gap:14px;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.5}',
        '.curate-head{flex:1;min-width:200px;display:flex;flex-direction:column;gap:2px}',
        '.curate-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}',
        '.curate-meta-row{display:flex;align-items:center;gap:8px;flex-shrink:0}',
        '.curate-head h2{margin:0;font-size:18px;font-weight:600}',
        '.curate-head p{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px}',
        '.curate-budget{border:1px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2));border-radius:12px;padding:12px 14px;background:var(--dsw-alias-settings-card-fill,transparent);display:flex;flex-direction:column;gap:8px}',
        '.curate-budget-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 10px}',
        '.curate-budget-main{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}',
        '.curate-budget-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
        '.curate-budget-main strong{font-size:18px;font-weight:600;letter-spacing:-0.01em}',
        '.curate-budget-raw{color:var(--dsw-alias-label-tertiary);font-size:12px}',
        '.curate-budget-saved{display:inline-flex;align-items:center;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:500;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-success-primary)}',
        '.curate-budget-added{display:inline-flex;align-items:center;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:500;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-warn-label)}',
        '.curate-budget-bar{display:flex;height:6px;border-radius:999px;overflow:hidden;background:var(--dsw-alias-bg-module-platform);gap:1px}',
        '.curate-seg-prompt{background:var(--dsw-alias-button-primary-fill);height:100%}',
        '.curate-seg-builtin{background:var(--dsw-alias-state-success-primary);height:100%}',
        '.curate-seg-mcp{background:var(--dsw-alias-state-warn-label);height:100%}',
        '.curate-budget-legend{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:11px;color:var(--dsw-alias-label-tertiary)}',
        '.curate-legend-item{display:inline-flex;align-items:center;gap:5px}',
        '.curate-dot{width:7px;height:7px;border-radius:999px;display:inline-block;flex-shrink:0}',
        '.curate-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;border-radius:10px;background:var(--dsw-alias-bg-module-platform);border:1px solid var(--dsw-alias-border-l2)}',
        '.curate-tab{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:none;border-radius:8px;padding:6px 10px;font-size:13px;font-weight:500;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}',
        '.curate-tab:hover{color:var(--dsw-alias-label-primary)}',
        '.curate-tab[aria-selected="true"]{background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px var(--dsw-alias-border-l2)}',
        '.curate-tab:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:1px}',
        '.curate-tab-count{font-size:11px;color:var(--dsw-alias-label-tertiary);font-weight:400}',
        '.curate-card{border:1px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2));border-radius:12px;padding:14px;background:var(--dsw-alias-settings-card-fill,transparent);display:flex;flex-direction:column;gap:12px}',
        '.curate-card h3{margin:0;font-size:15px;font-weight:600}',
        '.curate-note{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px}',
        '.curate-toolbar{display:flex;flex-direction:column;gap:8px}',
        '.curate-toolbar-row{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px}',
        '.curate-pills{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
        '.curate-pill{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:999px;padding:2px 10px;font-size:11px;cursor:pointer}',
        '.curate-pill:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
        '.curate-pill[aria-pressed="true"]{border-color:var(--dsw-alias-button-primary-fill);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);font-weight:500}',
        '.curate-pill:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:1px}',
        '.curate-batch-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-bg-module-platform);font-size:12px;color:var(--dsw-alias-label-secondary)}',
        '.curate-group{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;overflow:hidden}',
        '.curate-group-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:var(--dsw-alias-bg-module-platform)}',
        '.curate-group-toggle{flex:1;min-width:0;display:flex;align-items:center;gap:8px;border:none;background:transparent;color:var(--dsw-alias-label-primary);padding:0;text-align:left;cursor:pointer;font-size:13px;font-weight:600}',
        '.curate-group-toggle:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:2px;border-radius:4px}',
        '.curate-group-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.curate-group-meta{font-size:11px;font-weight:400;color:var(--dsw-alias-label-tertiary);white-space:nowrap;flex-shrink:0}',
        '.curate-group-body{padding:0 10px}',
        '.curate-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;padding:8px 0;border-top:1px solid var(--dsw-alias-border-l2)}',
        '.curate-group-body > .curate-row:first-child{border-top:none}',
        '.curate-main{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px}',
        '.curate-name{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.curate-desc{color:var(--dsw-alias-label-tertiary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.curate-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;flex-shrink:0}',
        '.curate-button{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);border-radius:8px;padding:4px 10px;font-size:12px;cursor:pointer}',
        '.curate-button:not([disabled]):hover{background:var(--dsw-alias-interactive-bg-hover)}',
        '.curate-button[disabled]{opacity:.5;cursor:default}',
        '.curate-button-primary{border-color:var(--dsw-alias-button-primary-fill);background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}',
        '.curate-button-primary:not([disabled]):hover{background:var(--dsw-alias-button-primary-hover)}',
        '.curate-button:focus-visible,.curate-select:focus-visible,.curate-input:focus-visible,.curate-textarea:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:1px}',
        '.curate-select,.curate-input{background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:4px 8px;font-size:12px;min-width:0}',
        '.curate-select:disabled{opacity:.5;cursor:default}',
        '.curate-input{width:100%;box-sizing:border-box}',
        '.curate-textarea{width:100%;box-sizing:border-box;min-height:120px;resize:vertical;background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5}',
        '.curate-chip{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}',
        '.curate-banner{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
        '.curate-banner-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
        '.curate-banner-success{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}',
        '.curate-savebar{position:sticky;bottom:0;z-index:2;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-3)}',
        '.curate-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-tertiary)}',
        '.curate-grid{display:grid;grid-template-columns:minmax(110px,1fr) minmax(130px,auto) 82px;gap:8px}',
        '.curate-append{border:1px dashed var(--dsw-alias-border-l3);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px}',
        '.curate-preview-box{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:var(--dsw-alias-bg-module-platform);display:flex;flex-direction:column;gap:8px}',
        '.curate-pre{margin:0;max-height:240px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-primary)}',
        '.curate-section-trigger{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px;border:none;background:transparent;padding:0;text-align:left;cursor:pointer;color:inherit}',
        '.curate-section-trigger:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:2px;border-radius:4px}',
        '.curate-details{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
        '.curate-details summary{cursor:pointer;user-select:none}',
        '.curate-details summary:focus-visible{outline:2px solid var(--dsw-alias-button-primary-fill);outline-offset:2px;border-radius:4px}',
        '.curate-details p{margin:6px 0 0}',
        '.curate-empty{color:var(--dsw-alias-label-tertiary);font-size:13px;padding:8px 0}',
      ].join('\n'))
    }

    function BudgetBar({ budget, dirty, t }) {
      const total = budget.steadyPromptBytes
      const denom = total > 0 ? total : 1
      const promptPct = total > 0 ? Math.max(0, (budget.steadyNonSdkPromptBytes / denom) * 100) : 0
      const builtinPct = total > 0 ? Math.max(0, (budget.builtinSdkBytes / denom) * 100) : 0
      const mcpPct = total > 0 ? Math.max(0, (budget.mcpSdkBytes / denom) * 100) : 0
      const netAdded = Math.max(0, total - budget.promptBytes)
      return h('div', { className: 'curate-budget' },
        h('div', { className: 'curate-budget-head' },
          h('div', { className: 'curate-budget-main' },
            h('span', { className: 'curate-budget-title' }, t('budgetTitle')),
            h('strong', null, (dirty ? '≈ ' : '') + formatBytes(total)),
            h('span', { className: 'curate-budget-raw' }, t('budgetOf') + ' ' + formatBytes(budget.promptBytes) + ' ' + t('budgetRaw')),
            dirty ? h('span', { className: 'curate-chip' }, t('budgetEstimated')) : null),
          budget.steadySavedBytes > 0
            ? h('span', { className: 'curate-budget-saved' },
                t('budgetSmaller') + ' ' + formatBytes(budget.steadySavedBytes) + ' (' + budget.steadySavedPct + '%)')
            : netAdded > 0
              ? h('span', { className: 'curate-budget-added' }, '+' + formatBytes(netAdded) + ' ' + t('budgetAdded'))
              : h('span', { className: 'curate-budget-raw' }, t('budgetUnchanged'))),
        h('p', { className: 'curate-note' }, t('budgetNote')),
        h('div', { className: 'curate-budget-bar', 'aria-hidden': true },
          promptPct > 0 ? h('div', { className: 'curate-seg-prompt', style: { width: promptPct.toFixed(1) + '%' } }) : null,
          builtinPct > 0 ? h('div', { className: 'curate-seg-builtin', style: { width: builtinPct.toFixed(1) + '%' } }) : null,
          mcpPct > 0 ? h('div', { className: 'curate-seg-mcp', style: { width: mcpPct.toFixed(1) + '%' } }) : null),
        h('div', { className: 'curate-budget-legend' },
          h('span', { className: 'curate-legend-item' },
            h('span', { className: 'curate-dot curate-seg-prompt' }),
            t('budgetPromptText') + ' ' + formatBytes(budget.steadyNonSdkPromptBytes)),
          h('span', { className: 'curate-legend-item' },
            h('span', { className: 'curate-dot curate-seg-builtin' }),
            t('budgetBuiltinSdk') + ' ' + formatBytes(budget.builtinSdkBytes)),
          h('span', { className: 'curate-legend-item' },
            h('span', { className: 'curate-dot curate-seg-mcp' }),
            t('budgetMcpSdk') + ' ' + formatBytes(budget.mcpSdkBytes)),
          h('span', { className: 'curate-legend-item', style: { marginLeft: 'auto' } },
            budget.toolCount + ' ' + t('budgetToolsSummary') + ' · ' + budget.hiddenTools + ' ' + t('statHidden')
            + (budget.nameOnlyTools > 0 ? ' · ' + budget.nameOnlyTools + ' ' + t('statNameOnly') : ''))))
    }

    const PAGE_STYLE = styles()

    function ToolRow({ name, displayName, row, explicit, effective, onTier, onReset, t }) {
      const tier = toTier(effective.availability, effective.disclosure)
      const displayBytes = row?.fullBytes ?? row?.bytes
      return h('div', { className: 'curate-row' },
        h('div', { className: 'curate-main' },
          h('span', { className: 'curate-name', title: name }, displayName ?? name),
          row?.description ? h('span', { className: 'curate-desc', title: row.description }, row.description) : null,
          row === undefined ? h('span', { className: 'curate-desc' }, t('unobserved')) : null),
        h('div', { className: 'curate-actions' },
          row !== undefined ? h('span', { className: 'curate-chip' }, formatBytes(displayBytes)) : null,
          explicit && row?.locked !== true ? h('button', {
            type: 'button', className: 'curate-button', 'aria-label': t('resetTool') + ' ' + name,
            onClick: () => onReset(name),
          }, t('resetTool')) : null,
          row?.locked === true ? h('span', { className: 'curate-chip' }, t('fixed')) : null,
          h('select', {
            className: 'curate-select', value: tier, disabled: row?.locked === true,
            'aria-label': t('toolTierLabel') + ' ' + name,
            onChange: event => onTier(name, event.target.value),
          }, TIERS.map(value => h('option', { key: value, value }, t(TIER_LABEL[value]))))))
    }

    function AppendEditor({ entry, index, onChange, onRemove, t }) {
      const placement = placementForOrder(entry.order)
      return h('div', { className: 'curate-append' },
        h('div', { className: 'curate-grid' },
          h('label', { className: 'curate-field' }, t('name'),
            h('input', { className: 'curate-input', value: entry.name, onChange: event => onChange(index, { name: event.target.value }) })),
          h('label', { className: 'curate-field' }, t('placement'),
            h('select', {
              className: 'curate-select', value: placement, 'aria-label': t('placement') + ' ' + entry.name,
              onChange: event => {
                const preset = PLACEMENT_PRESETS.find(item => item.id === event.target.value)
                if (preset !== undefined) onChange(index, { order: preset.order })
              },
            },
              PLACEMENT_PRESETS.map(preset => h('option', { key: preset.id, value: preset.id }, t(preset.labelKey))),
              h('option', { value: 'custom' }, t('placeCustom')))),
          h('label', { className: 'curate-field' }, t('order'),
            h('input', { className: 'curate-input', type: 'number', value: Number.isFinite(entry.order) ? entry.order : '', onChange: event => onChange(index, { order: event.target.value === '' ? Number.NaN : Number(event.target.value) }) }))),
        h('label', { className: 'curate-field' }, t('text'),
          h('textarea', { className: 'curate-textarea', value: entry.text, onChange: event => onChange(index, { text: event.target.value }) })),
        h('div', { className: 'curate-actions' },
          h('span', { className: 'curate-chip' }, t('appended') + ' · ' + formatBytes(byteLength(entry.text))),
          h('button', { type: 'button', className: 'curate-button', onClick: () => onRemove(index) }, t('remove'))))
    }

    function CurateSection(props) {
      const { t, rpc } = props
      const storeRef = React.useRef(null)
      if (storeRef.current === null) storeRef.current = props.store ?? createUiStore()
      const uiStore = storeRef.current
      const [snapshot, setSnapshot] = React.useState(null)
      const [draft, setDraft] = React.useState(() => uiStore.draft === null ? null : clone(uiStore.draft))
      const [status, setStatus] = React.useState('loading')
      const [refreshing, setRefreshing] = React.useState(false)
      const [error, setError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [confirmAction, setConfirmAction] = React.useState(null)
      const [draftDrift, setDraftDrift] = React.useState(false)
      const [unconfirmedTarget, setUnconfirmedTarget] = React.useState(null)
      const [filter, setFilter] = React.useState(() => uiStore.filter)
      const [sectionPanel, setSectionPanel] = React.useState(null)
      const [sectionCache, setSectionCache] = React.useState({})
      const [showEmptySections, setShowEmptySections] = React.useState(() => uiStore.showEmptySections)
      const [appendTouched, setAppendTouched] = React.useState(false)
      const [activeTab, setActiveTab] = React.useState(() => uiStore.activeTab)
      const [sortMode, setSortMode] = React.useState(() => uiStore.sortMode)
      const [statusFilter, setStatusFilter] = React.useState(() => uiStore.statusFilter)
      const [expandedGroups, setExpandedGroups] = React.useState(() => uiStore.expandedGroups)
      const tRef = React.useRef(t)
      tRef.current = t
      const loadSeqRef = React.useRef(0)
      const editSeqRef = React.useRef(0)
      const mountedRef = React.useRef(true)
      const snapshotRef = React.useRef(null)
      snapshotRef.current = snapshot
      const capTabRef = React.useRef(null)
      const promptTabRef = React.useRef(null)
      const confirmCancelRef = React.useRef(null)

      const load = React.useCallback(async (options) => {
        const forceReset = options?.forceReset === true
        const seq = ++loadSeqRef.current
        setRefreshing(true)
        setError(null)
        setConfirmAction(null)
        try {
          const result = await rpc('snapshot')
          if (seq !== loadSeqRef.current) return
          if (result?.ok !== true) throw new Error(formatRpcError(result?.error, tRef.current, 'loadFailed'))
          const value = result.value
          if (value === null || typeof value !== 'object' || value.config === undefined) {
            throw new Error(tRef.current('loadFailed'))
          }
          setSnapshot(value)
          if (forceReset || uiStore.draft === null) {
            setDraft(clone(value.config))
            uiStore.draft = null
            uiStore.baseConfigHash = null
            setDraftDrift(false)
          } else {
            setDraft(clone(uiStore.draft))
            setDraftDrift(uiStore.baseConfigHash !== null && uiStore.baseConfigHash !== value.configHash)
          }
          setUnconfirmedTarget(null)
          setSectionPanel(null)
          setSectionCache({})
          setAppendTouched(false)
          setStatus('ready')
        } catch (cause) {
          if (seq !== loadSeqRef.current) return
          setError(cause instanceof Error ? cause.message : String(cause))
          setStatus(current => current === 'ready' ? 'ready' : 'error')
        } finally {
          if (seq === loadSeqRef.current) setRefreshing(false)
        }
      }, [rpc, uiStore])

      React.useEffect(() => {
        mountedRef.current = true
        void load()
        return () => { mountedRef.current = false; loadSeqRef.current += 1; editSeqRef.current += 1 }
      }, [load])

      React.useEffect(() => {
        if (snapshot === null || draft === null) return
        if (sameConfig(draft, snapshot.config)) {
          uiStore.draft = null
          uiStore.baseConfigHash = null
        } else {
          uiStore.draft = clone(draft)
          if (uiStore.baseConfigHash === null) uiStore.baseConfigHash = snapshot.configHash
        }
      }, [draft, snapshot, uiStore])

      React.useEffect(() => {
        if (confirmAction === null) return undefined
        confirmCancelRef.current?.focus?.()
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
        const onEscape = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            setConfirmAction(null)
          }
        }
        window.addEventListener('keydown', onEscape, true)
        return () => window.removeEventListener('keydown', onEscape, true)
      }, [confirmAction])

      uiStore.activeTab = activeTab
      uiStore.filter = filter
      uiStore.sortMode = sortMode
      uiStore.statusFilter = statusFilter
      uiStore.expandedGroups = expandedGroups
      uiStore.showEmptySections = showEmptySections

      const dirty = snapshot !== null && draft !== null && !sameConfig(draft, snapshot.config)
      const promptLocked = snapshot?.promptLockedByComplete === true

      function patch(mutator) {
        setDraft(current => {
          if (current === null) return current
          const next = clone(current)
          mutator(next)
          return next
        })
        setNotice(null)
        setError(null)
        setConfirmAction(null)
        setUnconfirmedTarget(null)
      }

      function effectiveTool(name, row) {
        if (row?.locked === true) return { availability: 'eager', disclosure: 'full' }
        const item = draft?.capabilities.items?.[name]
        return {
          availability: item?.availability ?? draft?.capabilities.defaultAvailability ?? 'eager',
          disclosure: item?.disclosure ?? draft?.capabilities.defaultDisclosure ?? 'full',
        }
      }

      function setDefaultTier(tier) {
        const parsed = fromTier(tier)
        patch(next => {
          next.capabilities.defaultAvailability = parsed.availability
          next.capabilities.defaultDisclosure = parsed.disclosure
          for (const [toolName, item] of Object.entries(next.capabilities.items)) {
            if (toTier(item.availability, item.disclosure) === tier) delete next.capabilities.items[toolName]
          }
        })
      }

      function setToolTier(name, tier) {
        const parsed = fromTier(tier)
        patch(next => {
          const defTier = toTier(next.capabilities.defaultAvailability, next.capabilities.defaultDisclosure)
          if (tier === defTier) delete next.capabilities.items[name]
          else next.capabilities.items[name] = parsed
        })
      }

      function setToolsTier(names, tier) {
        patch(next => {
          const defTier = toTier(next.capabilities.defaultAvailability, next.capabilities.defaultDisclosure)
          for (const toolName of names) {
            if (tier === 'default' || tier === defTier) delete next.capabilities.items[toolName]
            else next.capabilities.items[toolName] = fromTier(tier)
          }
        })
      }

      function applyPreset(presetId) {
        if (!presetId) return
        patch(next => {
          if (presetId === 'all-visible') {
            next.capabilities.defaultAvailability = 'eager'
            next.capabilities.defaultDisclosure = 'full'
            next.capabilities.items = {}
          } else if (presetId === 'all-on-demand') {
            next.capabilities.defaultAvailability = 'on-demand'
            next.capabilities.defaultDisclosure = 'full'
            next.capabilities.items = {}
          }
        })
      }

      function resetTool(name) {
        patch(next => { delete next.capabilities.items[name] })
      }

      function toggleHidden(name) {
        if (promptLocked) return
        if (sectionPanel !== null && sectionPanel.name === name && sectionPanel.mode === 'edit' && !draft?.prompt.hidden.includes(name)) {
          setSectionPanel({ name, mode: 'preview', showRaw: false })
        }
        patch(next => {
          const index = next.prompt.hidden.indexOf(name)
          if (index === -1) next.prompt.hidden.push(name)
          else next.prompt.hidden.splice(index, 1)
        })
      }

      async function fetchSectionText(name) {
        const cached = sectionCache[name]
        if (cached?.text !== undefined) return cached.text
        const seq = ++editSeqRef.current
        setSectionCache(current => ({ ...current, [name]: { loading: true } }))
        try {
          const result = await rpc('section', { name })
          if (seq !== editSeqRef.current || !mountedRef.current) return undefined
          if (result?.ok !== true) throw new Error(formatRpcError(result?.error, tRef.current, 'loadFailed'))
          setSectionCache(current => ({ ...current, [name]: { loading: false, text: result.value.text } }))
          return result.value.text
        } catch (cause) {
          if (seq !== editSeqRef.current || !mountedRef.current) return undefined
          setSectionCache(current => ({ ...current, [name]: { loading: false, error: cause instanceof Error ? cause.message : String(cause) } }))
          return undefined
        }
      }

      function togglePreviewSection(name, observed) {
        if (sectionPanel !== null && sectionPanel.name === name) {
          setSectionPanel(null)
          return
        }
        setSectionPanel({ name, mode: 'preview', showRaw: false })
        if (observed) void fetchSectionText(name)
      }

      function beginOverride(name, observed) {
        if (promptLocked) return
        setSectionPanel({ name, mode: 'edit', showRaw: false })
        if (observed && sectionCache[name]?.text === undefined) void fetchSectionText(name)
      }

      function updateOverrideText(name, value) {
        if (promptLocked) return
        const rawText = sectionCache[name]?.text
        patch(next => {
          if (rawText !== undefined && value === rawText) delete next.prompt.overrides[name]
          else next.prompt.overrides[name] = value
        })
      }

      function resetOverride(name) {
        if (promptLocked) return
        patch(next => { delete next.prompt.overrides[name] })
        if (sectionPanel !== null && sectionPanel.name === name && sectionPanel.mode === 'edit') {
          setSectionPanel({ name, mode: 'preview', showRaw: false })
        }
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
        if (draft === null || saving || draftDrift) return
        const emptyOverrideName = Object.entries(draft.prompt.overrides ?? {}).find(([, text]) => typeof text === 'string' && text.trim().length === 0)?.[0]
        if (emptyOverrideName !== undefined) {
          setActiveTab('prompt')
          setSectionPanel({ name: emptyOverrideName, mode: 'edit', showRaw: false })
          setError(t('emptyOverride'))
          return
        }
        const candidate = normalizeCandidate(draft)
        const problem = appendProblem(candidate, existingSectionSet)
        if (problem !== null) {
          setAppendTouched(true)
          setActiveTab('prompt')
          setError(t(problem))
          return
        }
        setSaving(true)
        setError(null)
        setNotice(null)
        setConfirmAction(null)
        setUnconfirmedTarget(null)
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
          const result = await rpc('save', { config: candidate, expectedConfigHash: uiStore.baseConfigHash ?? snapshot?.configHash })
          if (!mountedRef.current) return
          if (result?.ok === true) {
            setSnapshot(current => current === null ? current : { ...current, config: result.value.config, configHash: result.value.configHash })
            setDraft(clone(result.value.config))
            uiStore.draft = null
            uiStore.baseConfigHash = null
            setDraftDrift(false)
            setSectionPanel(null)
            setAppendTouched(false)
            const confirmed = await confirm(result.value.config)
            if (!mountedRef.current) return
            if (confirmed !== undefined) {
              setSnapshot(confirmed)
              setUnconfirmedTarget(null)
              setNotice(tRef.current('saved'))
            } else {
              setUnconfirmedTarget(result.value.config)
              setNotice(tRef.current('savedUnconfirmed'))
            }
          } else if (result?.error?.transport === true) {
            const confirmed = await confirm(candidate)
            if (!mountedRef.current) return
            if (confirmed !== undefined) {
              setSnapshot(confirmed)
              setDraft(clone(confirmed.config))
              uiStore.draft = null
              uiStore.baseConfigHash = null
              setDraftDrift(false)
              setUnconfirmedTarget(null)
              setSectionPanel(null)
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

      async function retryConfirmSave() {
        if (unconfirmedTarget === null || refreshing || saving) return
        setRefreshing(true)
        setError(null)
        try {
          const check = await rpc('snapshot')
          if (!mountedRef.current) return
          if (check?.ok === true && sameConfig(check.value.config, unconfirmedTarget)) {
            setSnapshot(check.value)
            setDraft(clone(check.value.config))
            setUnconfirmedTarget(null)
            setNotice(tRef.current('saved'))
          } else if (check?.ok === true) {
            setNotice(tRef.current('savedUnconfirmed'))
          } else {
            setError(formatRpcError(check?.error, tRef.current, 'loadFailed'))
          }
        } finally {
          if (mountedRef.current) setRefreshing(false)
        }
      }

      function applyDiscard() {
        if (snapshot === null) return
        setDraft(clone(snapshot.config))
        uiStore.draft = null
        uiStore.baseConfigHash = null
        setDraftDrift(false)
        setConfirmAction(null)
        setNotice(null)
        setError(null)
        setSectionPanel(null)
        setAppendTouched(false)
      }

      const tools = snapshot === null || draft === null ? [] : union(
        snapshot.tools.map(tool => tool.name),
        Object.keys(draft.capabilities.items),
      )
      const toolByName = new Map((snapshot?.tools ?? []).map(tool => [tool.name, tool]))
      const defaultTier = draft === null ? 'eager:full' : toTier(draft.capabilities.defaultAvailability, draft.capabilities.defaultDisclosure)
      const needle = filter.trim().toLowerCase()
      let eagerFilterCount = 0
      let onDemandFilterCount = 0
      let disabledFilterCount = 0
      for (const name of tools) {
        const row = toolByName.get(name)
        const eff = effectiveTool(name, row)
        if (eff.availability === 'eager') eagerFilterCount += 1
        if (eff.availability === 'on-demand') onDemandFilterCount += 1
        if (eff.availability === 'disabled') disabledFilterCount += 1
      }
      const visibleTools = tools.filter(name => {
        const row = toolByName.get(name)
        const eff = effectiveTool(name, row)
        if (statusFilter === 'custom' && !Object.hasOwn(draft.capabilities.items, name)) return false
        if (statusFilter === 'eager' && eff.availability !== 'eager') return false
        if (statusFilter === 'on-demand' && eff.availability !== 'on-demand') return false
        if (statusFilter === 'disabled' && eff.availability !== 'disabled') return false
        if (needle.length === 0) return true
        return name.toLowerCase().includes(needle) || (row?.description ?? '').toLowerCase().includes(needle)
      })
      const groupMap = new Map()
      for (const name of visibleTools) {
        const row = toolByName.get(name)
        const group = classifyGroup(name, row)
        let bucket = groupMap.get(group.id)
        if (bucket === undefined) {
          bucket = { group, items: [], rawBytes: 0, visibleBytes: 0, customCount: 0, editableNames: [], tiers: new Set() }
          groupMap.set(group.id, bucket)
        }
        const eff = effectiveTool(name, row)
        const tier = toTier(eff.availability, eff.disclosure)
        const fullB = row?.fullBytes ?? row?.bytes ?? 0
        const visB = visibleBytes(row, eff)
        bucket.items.push({ name, row, group, eff, tier, fullBytes: fullB })
        bucket.rawBytes += fullB
        bucket.visibleBytes += visB
        if (Object.hasOwn(draft.capabilities.items, name)) bucket.customCount += 1
        if (row?.locked !== true) {
          bucket.editableNames.push(name)
          bucket.tiers.add(tier)
        }
      }
      const toolGroups = [...groupMap.values()].sort((left, right) => {
        if (left.group.kind === 'curate' && right.group.kind !== 'curate') return 1
        if (right.group.kind === 'curate' && left.group.kind !== 'curate') return -1
        if (right.rawBytes !== left.rawBytes) return right.rawBytes - left.rawBytes
        if (left.group.kind === 'builtin' && right.group.kind !== 'builtin') return -1
        if (right.group.kind === 'builtin' && left.group.kind !== 'builtin') return 1
        return left.group.id < right.group.id ? -1 : left.group.id > right.group.id ? 1 : 0
      })
      for (const bucket of toolGroups) {
        bucket.items.sort((a, b) => {
          if (sortMode === 'bytes' && b.fullBytes !== a.fullBytes) return b.fullBytes - a.fullBytes
          return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
        })
      }
      const filteredEditableNames = visibleTools.filter(name => toolByName.get(name)?.locked !== true)
      const hasNonFullExposure = draft !== null && (
        defaultTier !== 'eager:full'
        || tools.some(name => {
          const eff = effectiveTool(name, toolByName.get(name))
          return toTier(eff.availability, eff.disclosure) !== 'eager:full'
        })
      )
      function isGroupExpanded(group) {
        if (Object.hasOwn(expandedGroups, group.id)) return expandedGroups[group.id]
        if (needle.length > 0 || statusFilter !== 'all') return true
        if (group.kind === 'curate') return false
        return tools.length <= 20
      }
      function toggleGroup(group) {
        const nextOpen = !isGroupExpanded(group)
        setExpandedGroups(current => ({ ...current, [group.id]: nextOpen }))
      }
      const rows = new Map((snapshot?.sections ?? []).map(section => [section.name, section]))
      const existingSectionSet = new Set((snapshot?.sections ?? []).filter(section => section.appended !== true).map(section => section.name))
      const sectionNames = (snapshot === null || draft === null ? [] : union(
        snapshot.sections.filter(section => section.appended !== true).map(section => section.name),
        promptLocked ? [] : [...draft.prompt.hidden, ...Object.keys(draft.prompt.overrides)],
      )).sort((left, right) => {
        const leftRow = rows.get(left)
        const rightRow = rows.get(right)
        if (leftRow !== undefined && rightRow !== undefined) return (leftRow.order ?? 0) - (rightRow.order ?? 0)
        if (leftRow !== undefined) return -1
        if (rightRow !== undefined) return 1
        return left < right ? -1 : left > right ? 1 : 0
      })
      const emptySectionNames = []
      const activeSectionNames = []
      for (const name of sectionNames) {
        const row = rows.get(name)
        const hidden = !promptLocked && draft?.prompt.hidden.includes(name) === true
        const overridden = !promptLocked && draft !== null && Object.hasOwn(draft.prompt.overrides, name)
        const focused = sectionPanel !== null && sectionPanel.name === name
        if (row !== undefined && row.bytes === 0 && !hidden && !overridden && !focused) emptySectionNames.push(name)
        else activeSectionNames.push(name)
      }
      const timelineItems = [
        ...activeSectionNames.map(name => ({
          kind: 'section',
          key: 'sec:' + name,
          name,
          order: rows.get(name)?.order ?? Number.MAX_SAFE_INTEGER,
        })),
        ...(promptLocked ? [] : (draft?.prompt.append ?? []).map((entry, index) => ({
          kind: 'append',
          key: 'app:' + index,
          entry,
          index,
          name: entry.name,
          order: Number.isFinite(entry.order) ? entry.order : 9900,
        }))),
      ].sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order
        if (a.kind !== b.kind) return a.kind === 'section' ? -1 : 1
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
      })
      const budgetEstimated = (dirty || saving || unconfirmedTarget !== null) && !promptLocked
      const budget = snapshot === null ? null : estimateBudget(snapshot, draft, effectiveTool, budgetEstimated)
      const customToolCount = draft === null ? 0 : Object.keys(draft.capabilities.items).length
      const modifiedPromptCount = draft === null || promptLocked ? 0
        : draft.prompt.hidden.length + Object.keys(draft.prompt.overrides).length + (draft.prompt.append?.length ?? 0)
      const appendIssue = draft === null || promptLocked ? null : appendProblem(draft, existingSectionSet)
      const saveBlocked = saving || draftDrift

      function onInlineConfirmKeyDown(event) {
        if (event.key === 'Escape') {
          event.preventDefault?.()
          event.stopPropagation?.()
          setConfirmAction(null)
        }
      }

      function onTabKeyDown(event) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End') {
          event.preventDefault?.()
          const nextTab = event.key === 'Home'
            ? 'capabilities'
            : event.key === 'End'
              ? 'prompt'
              : (activeTab === 'capabilities' ? 'prompt' : 'capabilities')
          setActiveTab(nextTab)
          ;(nextTab === 'capabilities' ? capTabRef : promptTabRef).current?.focus?.()
        }
      }

      return h('div', { className: 'curate-page' },
        PAGE_STYLE,
        h('div', { className: 'curate-top' },
          h('div', { className: 'curate-head' }, h('h2', null, t('title')), h('p', null, t('subtitle'))),
          h('div', { className: 'curate-meta-row' },
            status === 'ready' && snapshot?.observedAt != null && snapshot?.source?.sessionId
              ? h('span', { className: 'curate-chip', title: t('sourceSession'), style: { maxWidth: '340px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('sourceSession') + ' · ' + snapshot.source.sessionId)
              : null,
            status === 'ready' && snapshot?.observedAt != null
              ? h('span', { className: 'curate-note', title: new Date(snapshot.observedAt).toLocaleString() }, formatRelativeTime(snapshot.observedAt, t))
              : null,
            h('button', {
              type: 'button', className: 'curate-button', disabled: refreshing || saving,
              onClick: () => { if (dirty) setConfirmAction('refresh'); else void load({ forceReset: true }) },
            }, t('refresh')))),
        confirmAction === 'refresh' ? h('div', {
          className: 'curate-banner', role: 'alert', onKeyDown: onInlineConfirmKeyDown,
          style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
        },
          h('span', null, t('confirmRefresh')),
          h('div', { className: 'curate-actions' },
            h('button', { type: 'button', className: 'curate-button curate-button-primary', onClick: () => { void load({ forceReset: true }) } }, t('confirmRefreshAction')),
            h('button', { ref: confirmCancelRef, type: 'button', className: 'curate-button', onClick: () => setConfirmAction(null) }, t('cancel')))) : null,
        draftDrift ? h('div', {
          className: 'curate-banner curate-banner-error', role: 'alert',
          style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
        },
          h('span', null, t('draftDriftNotice')),
          h('div', { className: 'curate-actions' },
            h('button', { type: 'button', className: 'curate-button curate-button-primary', onClick: applyDiscard }, t('useLatestConfig')),
            h('button', {
              type: 'button', className: 'curate-button',
              onClick: () => { uiStore.baseConfigHash = snapshot?.configHash ?? null; setDraftDrift(false) },
            }, t('keepDraft')))) : null,
        refreshing ? h('div', { className: 'curate-banner', role: 'status' }, t('loading')) : null,
        status === 'error' ? h('div', { className: 'curate-banner curate-banner-error', role: 'alert' },
          h('div', null, error ?? t('loadFailed')),
          h('div', { style: { marginTop: 8 } },
            h('button', { type: 'button', className: 'curate-button', onClick: () => { void load({ forceReset: false }) } }, t('retry')))) : null,
        notice !== null ? h('div', {
          className: 'curate-banner ' + (unconfirmedTarget !== null ? '' : 'curate-banner-success'), role: 'status',
          style: unconfirmedTarget !== null ? { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 } : undefined,
        },
          h('span', null, notice),
          unconfirmedTarget !== null ? h('button', { type: 'button', className: 'curate-button', disabled: refreshing, onClick: () => { void retryConfirmSave() } }, t('retryConfirm')) : null) : null,
        error !== null && status !== 'error' ? h('div', { className: 'curate-banner curate-banner-error', role: 'alert' }, error) : null,
        status === 'ready' && snapshot?.observedAt === null ? h('div', { className: 'curate-banner' }, t('noAssembly')) : null,
        status === 'ready' && typeof snapshot?.promptPolicyError === 'string'
          ? h('div', { className: 'curate-banner curate-banner-error', role: 'alert' }, t('promptPolicyErrorWarning') + ' ' + snapshot.promptPolicyError)
          : null,
        status === 'ready' && budget !== null && snapshot?.observedAt !== null
          ? h(BudgetBar, { budget, dirty: budgetEstimated, t })
          : null,
        status === 'ready' && draft !== null ? h('div', { className: 'curate-tabs', role: 'tablist', 'aria-label': t('title'), onKeyDown: onTabKeyDown },
          h('button', {
            ref: capTabRef, type: 'button', role: 'tab', className: 'curate-tab',
            id: 'curate-tab-capabilities', 'aria-controls': 'curate-panel-capabilities',
            'aria-selected': activeTab === 'capabilities' ? 'true' : 'false',
            tabIndex: activeTab === 'capabilities' ? 0 : -1,
            onClick: () => setActiveTab('capabilities'),
          }, t('tabCapabilities'), h('span', { className: 'curate-tab-count' }, '(' + tools.length + (customToolCount > 0 ? ' · ' + customToolCount : '') + ')')),
          h('button', {
            ref: promptTabRef, type: 'button', role: 'tab', className: 'curate-tab',
            id: 'curate-tab-prompt', 'aria-controls': 'curate-panel-prompt',
            'aria-selected': activeTab === 'prompt' ? 'true' : 'false',
            tabIndex: activeTab === 'prompt' ? 0 : -1,
            onClick: () => setActiveTab('prompt'),
          }, t('tabPrompt'), h('span', { className: 'curate-tab-count' }, '(' + sectionNames.length + (modifiedPromptCount > 0 ? ' · ' + modifiedPromptCount : '') + ')'))) : null,
        status === 'ready' && draft !== null && activeTab === 'capabilities' ? h('section', {
          className: 'curate-card', role: 'tabpanel', id: 'curate-panel-capabilities', 'aria-labelledby': 'curate-tab-capabilities',
        },
          snapshot.enforcement === 'disclosure-only'
            ? h('div', { className: 'curate-banner curate-banner-error', role: 'alert' }, t('enforcementWarning'))
            : null,
          snapshot.parseStatus === 'unknown-format' || snapshot.parseStatus === 'incomplete' || snapshot.parseStatus === 'render-failed'
            ? h('div', { className: 'curate-banner curate-banner-error', role: 'alert' }, t('parseWarning').replace('{status}', snapshot.parseStatus))
            : null,
          h('div', { className: 'curate-toolbar' },
            h('div', { className: 'curate-toolbar-row' },
              h('label', { className: 'curate-field', style: { flex: '1 1 140px' } }, t('defaultTier'),
                h('select', {
                  className: 'curate-select', value: defaultTier, 'aria-label': t('defaultTier'),
                  onChange: event => setDefaultTier(event.target.value),
                }, TIERS.map(value => h('option', { key: value, value }, t(TIER_LABEL[value]))))),
              h('label', { className: 'curate-field', style: { flex: '1 1 180px' } }, t('quickPresets'),
                h('select', {
                  className: 'curate-select', value: '', 'aria-label': t('quickPresets'),
                  onChange: event => applyPreset(event.target.value),
                },
                  h('option', { value: '' }, t('presetPlaceholder')),
                  h('option', { value: 'all-visible' }, t('presetAllVisible')),
                  h('option', { value: 'all-on-demand' }, t('presetAllOnDemand'))))),
            h('div', { className: 'curate-toolbar-row' },
              h('label', { className: 'curate-field', style: { flex: '1 1 200px' } }, t('filter'),
                h('input', { className: 'curate-input', value: filter, 'aria-label': t('filter'), onChange: event => setFilter(event.target.value) })),
              h('label', { className: 'curate-field' }, t('sortBy'),
                h('select', {
                  className: 'curate-select', value: sortMode, 'aria-label': t('sortBy'),
                  onChange: event => setSortMode(event.target.value),
                },
                  h('option', { value: 'bytes' }, t('sortBytes')),
                  h('option', { value: 'name' }, t('sortName'))))),
            h('div', { className: 'curate-pills' },
              [
                ['all', t('filterAll') + ' (' + tools.length + ')'],
                ['custom', t('filterCustom') + ' (' + customToolCount + ')'],
                ['eager', t('filterEager') + ' (' + eagerFilterCount + ')'],
                ['on-demand', t('filterOnDemand') + ' (' + onDemandFilterCount + ')'],
                ['disabled', t('filterDisabled') + ' (' + disabledFilterCount + ')'],
              ].map(([id, label]) => h('button', {
                key: id, type: 'button', className: 'curate-pill',
                'aria-pressed': statusFilter === id ? 'true' : 'false',
                onClick: () => setStatusFilter(id),
              }, label)))),
          hasNonFullExposure ? h('div', { className: 'curate-banner' }, t('disclosureNote')) : null,
          (needle.length > 0 || statusFilter !== 'all') && filteredEditableNames.length > 0
            ? h('div', { className: 'curate-batch-bar' },
                h('span', null, t('filteredBatchPrefix') + ' ' + filteredEditableNames.length),
                h('select', {
                  className: 'curate-select', value: '', 'aria-label': t('filteredBatchAction'),
                  onChange: event => { if (event.target.value) setToolsTier(filteredEditableNames, event.target.value) },
                },
                  h('option', { value: '' }, t('filteredBatchAction')),
                  h('option', { value: 'default' }, t('tierFollowDefault')),
                  TIERS.map(value => h('option', { key: value, value }, t(TIER_LABEL[value])))))
            : null,
          visibleTools.length === 0 ? h('div', { className: 'curate-empty' }, tools.length === 0 ? t('noTools') : t('noMatchingTools')) : null,
          toolGroups.map(bucket => {
            const expanded = isGroupExpanded(bucket.group)
            const label = groupDisplayName(bucket.group, t)
            const uniformTier = bucket.tiers.size === 1 ? [...bucket.tiers][0] : 'mixed'
            return h('div', { key: bucket.group.id, className: 'curate-group' },
              h('div', { className: 'curate-group-head' },
                h('button', {
                  type: 'button', className: 'curate-group-toggle',
                  'aria-expanded': expanded ? 'true' : 'false',
                  onClick: () => toggleGroup(bucket.group),
                },
                  h('span', { 'aria-hidden': true }, expanded ? '▾' : '▸'),
                  h('span', { className: 'curate-group-label', title: label }, label),
                  h('span', { className: 'curate-group-meta' },
                    bucket.items.length + ' · ' + formatBytes(bucket.visibleBytes)
                    + (bucket.visibleBytes !== bucket.rawBytes ? ' / ' + formatBytes(bucket.rawBytes) : '')
                    + (bucket.customCount > 0 ? ' · ' + bucket.customCount + ' ' + t('custom') : ''))),
                bucket.group.kind !== 'curate' && bucket.editableNames.length > 0 ? h('select', {
                  className: 'curate-select', value: uniformTier,
                  'aria-label': t('groupBatchLabel') + ' ' + label,
                  onChange: event => { if (event.target.value !== 'mixed') setToolsTier(bucket.editableNames, event.target.value) },
                },
                  uniformTier === 'mixed' ? h('option', { value: 'mixed' }, t('tierMixed')) : null,
                  h('option', { value: 'default' }, t('tierFollowDefault')),
                  TIERS.map(value => h('option', { key: value, value }, t(TIER_LABEL[value])))) : null),
              expanded ? h('div', { className: 'curate-group-body' },
                bucket.items.map(item => h(ToolRow, {
                  key: item.name,
                  name: item.name,
                  displayName: item.group.kind === 'mcp' ? item.group.shortName : item.name,
                  row: item.row,
                  explicit: Object.hasOwn(draft.capabilities.items, item.name),
                  effective: item.eff,
                  onTier: setToolTier,
                  onReset: resetTool,
                  t,
                }))) : null)
          })) : null,
        status === 'ready' && draft !== null && activeTab === 'prompt' ? h('section', {
          className: 'curate-card', role: 'tabpanel', id: 'curate-panel-prompt', 'aria-labelledby': 'curate-tab-prompt',
        },
          promptLocked
            ? h('div', { className: 'curate-banner', role: 'status' }, t('promptLockedBanner').replace('{name}', snapshot.completeSection ?? ''))
            : null,
          h('div', { className: 'curate-top' },
            h('div', { className: 'curate-head' }, h('h3', null, t('prompt')), h('p', { className: 'curate-note' }, t('promptNote'))),
            h('button', {
              type: 'button', className: 'curate-button',
              disabled: promptLocked,
              onClick: () => {
                if (promptLocked) return
                setAppendTouched(false)
                patch(next => {
                  let index = 1
                  while (next.prompt.append.some(entry => entry.name === 'curate:custom-' + index)) index += 1
                  next.prompt.append.push({ name: 'curate:custom-' + index, order: 9900, text: '' })
                })
              },
            }, t('addSection'))),
          !promptLocked && draft.prompt.hidden.includes('tools:sdk')
            ? h('p', { className: 'curate-banner curate-banner-error', role: 'alert' }, t('sdkWarning'))
            : null,
          appendTouched && appendIssue !== null ? h('p', { className: 'curate-banner curate-banner-error', role: 'alert' }, t(appendIssue)) : null,
          timelineItems.length === 0 && emptySectionNames.length === 0 ? h('div', { className: 'curate-empty' }, t('noSections')) : null,
          timelineItems.map(item => {
            if (item.kind === 'append') {
              return h('div', { key: item.key, style: { paddingTop: 8, borderTop: '1px solid var(--dsw-alias-border-l2)' } },
                h(AppendEditor, {
                  entry: item.entry, index: item.index, t,
                  onChange: (at, change) => { setAppendTouched(true); patch(next => { Object.assign(next.prompt.append[at], change) }) },
                  onRemove: at => patch(next => { next.prompt.append.splice(at, 1) }),
                }))
            }
            const name = item.name
            const row = rows.get(name)
            const observed = row !== undefined
            const rowLocked = row?.locked === true || row?.complete === true
            const hidden = !promptLocked && draft.prompt.hidden.includes(name)
            const overridden = !promptLocked && Object.hasOwn(draft.prompt.overrides, name)
            const isOpen = sectionPanel !== null && sectionPanel.name === name
            const isEditing = isOpen && sectionPanel.mode === 'edit'
            const cached = sectionCache[name]
            const toolHint = promptToolHint(name, snapshot?.tools ?? [], effectiveTool, t)
            const activeText = overridden && !(isOpen && sectionPanel.showRaw) ? draft.prompt.overrides[name] : cached?.text
            const displayBytes = overridden ? byteLength(draft.prompt.overrides[name]) : row?.bytes
            const sizeLabel = row === undefined
              ? t('notObserved')
              : (name === 'tools:sdk' && !promptLocked && !hidden && !overridden && budget !== null && budget.steadySdkBytes !== row.bytes
                ? row.order + ' · ' + formatBytes(budget.steadySdkBytes) + ' / ' + formatBytes(row.bytes)
                : row.order + ' · ' + formatBytes(displayBytes))
            const truncated = typeof activeText === 'string' && activeText.length > PREVIEW_CHAR_LIMIT
            return h('div', { key: item.key },
              h('div', { className: 'curate-row' },
                h('button', {
                  type: 'button', className: 'curate-section-trigger',
                  'aria-expanded': isOpen ? 'true' : 'false',
                  onClick: () => togglePreviewSection(name, observed),
                },
                  h('span', { className: 'curate-name', title: name }, h('span', { 'aria-hidden': true }, isOpen ? '▾ ' : '▸ '), name),
                  h('span', { className: 'curate-desc' },
                    sizeLabel
                    + (hidden ? ' · ' + t('hiddenState') : '')
                    + (overridden ? ' · ' + t('overriddenState') : '')
                    + (toolHint !== null ? ' · ' + toolHint : ''))),
                h('div', { className: 'curate-actions' },
                  row?.complete === true
                    ? h('span', { className: 'curate-chip' }, t('completeLocked'))
                    : rowLocked ? h('span', { className: 'curate-chip' }, t('fixed')) : null,
                  h('button', {
                    type: 'button', className: 'curate-button',
                    'aria-label': (isOpen ? t('closePreview') : t('previewSection')) + ' ' + name,
                    onClick: () => togglePreviewSection(name, observed),
                  }, isOpen ? t('closePreview') : t('previewSection')),
                  h('button', {
                    type: 'button', className: 'curate-button', disabled: promptLocked || (rowLocked && !hidden),
                    'aria-label': (hidden ? t('restore') : t('hide')) + ' ' + name,
                    onClick: () => toggleHidden(name),
                  }, hidden ? t('restore') : t('hide')),
                  h('button', {
                    type: 'button', className: 'curate-button', disabled: promptLocked || hidden || rowLocked,
                    'aria-label': t('editOverride') + ' ' + name,
                    onClick: () => beginOverride(name, observed),
                  }, t('editOverride')),
                  overridden && !promptLocked ? h('button', {
                    type: 'button', className: 'curate-button', 'aria-label': t('resetOverride') + ' ' + name,
                    onClick: () => resetOverride(name),
                  }, t('resetOverride')) : null)),
              isOpen ? h('div', { className: 'curate-preview-box' },
                cached?.loading && !(overridden && !sectionPanel.showRaw) ? h('div', { className: 'curate-empty' }, t('loading')) : null,
                cached?.error && !(overridden && !sectionPanel.showRaw) ? h('div', { className: 'curate-banner curate-banner-error' },
                  h('div', null, cached.error),
                  h('div', { style: { marginTop: 6 } },
                    h('button', { type: 'button', className: 'curate-button', onClick: () => { void fetchSectionText(name) } }, t('retry')))) : null,
                isEditing && !(cached?.loading && !overridden) && !(cached?.error && !overridden)
                  ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                      h('textarea', {
                        className: 'curate-textarea',
                        value: overridden ? draft.prompt.overrides[name] : (cached?.text ?? ''),
                        'aria-label': t('overrideFor') + ' ' + name,
                        onChange: event => updateOverrideText(name, event.target.value),
                      }),
                      h('div', { className: 'curate-actions' },
                        h('button', { type: 'button', className: 'curate-button', onClick: () => setSectionPanel({ name, mode: 'preview', showRaw: false }) }, t('doneEditing')),
                        overridden ? h('button', { type: 'button', className: 'curate-button', onClick: () => resetOverride(name) }, t('resetOverride')) : null))
                  : null,
                !isEditing && typeof activeText === 'string'
                  ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                      h('pre', { className: 'curate-pre' },
                        activeText.length === 0 ? t('emptySectionText') : (truncated ? activeText.slice(0, PREVIEW_CHAR_LIMIT) + '…' : activeText)),
                      truncated ? h('span', { className: 'curate-note' }, t('previewTruncated') + ' (' + activeText.length + ')') : null,
                      h('div', { className: 'curate-actions' },
                        overridden && observed ? h('button', {
                          type: 'button', className: 'curate-button',
                          onClick: () => {
                            const nextRaw = !sectionPanel.showRaw
                            setSectionPanel({ name, mode: 'preview', showRaw: nextRaw })
                            if (nextRaw && sectionCache[name]?.text === undefined) void fetchSectionText(name)
                          },
                        }, sectionPanel.showRaw ? t('viewOverride') : t('viewOriginal')) : null,
                        !promptLocked && !hidden && !rowLocked ? h('button', {
                          type: 'button', className: 'curate-button',
                          onClick: () => beginOverride(name, observed),
                        }, t('editOverride')) : null))
                  : null) : null)
          }),
          emptySectionNames.length > 0 ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
            h('div', { className: 'curate-actions', style: { justifyContent: 'flex-start' } },
              h('button', {
                type: 'button', className: 'curate-button',
                'aria-expanded': showEmptySections ? 'true' : 'false',
                onClick: () => setShowEmptySections(v => !v),
              }, (showEmptySections ? t('hideEmptySections') : t('showEmptySections')) + ' (' + emptySectionNames.length + ')')),
            showEmptySections ? emptySectionNames.map(name => {
              const row = rows.get(name)
              return h('div', { key: name, className: 'curate-row' },
                h('div', { className: 'curate-main' },
                  h('span', { className: 'curate-name' }, name),
                  h('span', { className: 'curate-desc' }, row.order + ' · 0 B')),
                h('div', { className: 'curate-actions' },
                  row?.complete === true ? h('span', { className: 'curate-chip' }, t('completeLocked')) : null,
                  h('button', { type: 'button', className: 'curate-button', disabled: promptLocked || row?.locked === true, 'aria-label': t('hide') + ' ' + name, onClick: () => toggleHidden(name) }, t('hide')),
                  h('button', { type: 'button', className: 'curate-button', disabled: promptLocked || row?.locked === true, 'aria-label': t('editOverride') + ' ' + name, onClick: () => beginOverride(name, true) }, t('editOverride'))))
            }) : null) : null,
          h('details', { className: 'curate-details' },
            h('summary', null, t('advancedNotes')),
            h('p', null, t('completeNote')))) : null,
        saving || dirty ? h('div', { className: 'curate-savebar', onKeyDown: confirmAction === 'discard' ? onInlineConfirmKeyDown : undefined },
          confirmAction === 'discard'
            ? h('span', { role: 'status' }, t('confirmDiscard'))
            : h('span', { role: 'status' }, saving ? t('saving') : (error ?? (appendTouched && appendIssue !== null ? t(appendIssue) : t('unsaved')))),
          confirmAction === 'discard'
            ? h('div', { className: 'curate-actions' },
                h('button', { ref: confirmCancelRef, type: 'button', className: 'curate-button', onClick: () => setConfirmAction(null) }, t('cancel')),
                h('button', { type: 'button', className: 'curate-button curate-button-primary', onClick: applyDiscard }, t('confirmDiscardAction')))
            : h('div', { className: 'curate-actions' },
                h('button', {
                  type: 'button', className: 'curate-button', disabled: saving,
                  onClick: () => setConfirmAction('discard'),
                }, t('discard')),
                h('button', { type: 'button', className: 'curate-button curate-button-primary', disabled: saveBlocked, onClick: () => { void save() } }, saving ? t('saving') : t('save')))) : null)
    }

    return {
      inject: ['slots', 'locale', 'remote'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { en: EN, zh: ZH }), 'curate: settings dictionaries')
        const rpc = createRpc(ctx)
        const store = createUiStore()
        ctx.effect(() => () => store.reset(), 'curate: ui draft store')
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'curate',
          order: 60,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({ rpc, store }),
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

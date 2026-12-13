# 端到端集成验证、UX 专家评审与设置页重构验收

Status: closed
Labels: enhancement, ready-for-agent
Type: task
Blocked by: 05

## 背景与目标

在 `01`–`05` 全部落地后，按 `dsh-doc/references/verification.md` 与 `AGENTS.md` 完成真实 DSH 环境集成验证、UX 评审与收口验收，确认无回归、无残留注册、无未验证盲区隐瞒。

## 具体要求

1. **自动化测试全量通过**：
   - 运行 `npm test`（覆盖 `policy`、`sdk`、`prompt`、`catalog`、`snapshot`、`rpc`、`index`、`client`）。
   - 运行针对真实 DSH 0.3.0 模块的端到端集成校验（`TypertRegistry` + `TypertGatewayService` + `ClientRemoteService` + `SlotRegistry` + 模拟重启与草稿恢复）。
2. **运行态热重载与在线验证**：
   - 通过 `plugin_manager` 在当前 profile 触发重载，确认 `application: applied`、无加载告警。
   - 在线调用 `curate_snapshot` / `curate_prompt` / `curate_search` / `curate_describe`，验证修正后的总上下文字节统计、工具分组和输出格式。
   - 验证关闭插件后无 UI 或注册残留，恢复至用户原有配置。
3. **UI/UX 专家评审（遵循 `dsh-doc/references/verification.md`）**：
   - 启动独立评审子代理（如不可用则显式说明并自评），核查：564px 窄列可发现性、主任务流顺畅度、反馈诚实度、亮/暗主题 Token 唯一性（无硬编码色值、无宿主 Client 私有包导入）、无障碍焦点与键盘操作。
   - 修复评审指出的实质性问题并复验。
   - 如仍无浏览器控制权，如实报告“未做实机浏览器亮/暗主题与原生 `<select>` 视觉截屏验收”。
4. **收口 `.scratch/settings-ux/map.md`**：
   - 汇总全部验收数据与量化对比，待用户明确声明本轮优化完成后，再按 `AGENTS.md` 归档 `.scratch/settings-ux/`。

## 验收标准

- `npm test` 全绿且无控制台未捕获异常或 slot 崩溃风险。
- `curate_snapshot` 在线数据证明总上下文字节口径一致，配置读写往返无破坏。
- 产出完整的验证与 UX 评审记录写入本工单 `## Answer`。

## Answer

已完成全量单元测试、真实 DSH 0.3.0-rc.1 模块端到端集成校验、独立子代理 UI/UX 评审、评审发现项修复复验及运行态热重载验收：

1. **真实 DSH 模块 E2E 集成校验（`e2e-verifier` 子代理，6/6 套件全绿）**：
   - 加载真实 `@deepseek-ai/cordis`、`@deepseek-ai/dsh-typert-registry`、`@deepseek-ai/dsh-api-gateway`、`@deepseek-ai/dsh-system-prompt`、`@deepseek-ai/dsh-client-ui-slots`；
   - 250 工具 SDK（30 内置 + 196 `mcp__rea__*` + 20 `mcp__codebase-memory-mcp__*` + 4 `curate_*`）经真实 TypertGateway RPC 往返 12 次，验证 `promptVisibleBytes === nonSdkPromptVisibleBytes + visibleSdkBytes`、MCP 组批量切换、锁定 `tools:sdk` 只读截断预览、覆写保存 + 模拟插件重启轮询恢复、卸载重挂载保草稿与 `configHash` 漂移处理；
   - 全部 9 个 JS 模块通过 `node --check`，临时目录 `tmp/` 已清理干净。
2. **独立 UI/UX 专家评审与修复收口（`ux-reviewer` 子代理）**：
   - 评审确认：零宿主 Client 包导入、100% 合法 `--dsw-alias-*` 主题 Token、EN/ZH 字典键全量对等、预算估算误差 ≤ 2 B；
   - 针对评审指出的 9 项 Must-fix 及多项优化全部完成修复并新增回归单测：
     1. 修复 0 B 空段落点击「编辑文本」无法展开编辑器的问题（激活编辑时自动提升出折叠组）；
     2. 修复 `--dsw-alias-bg-layer-2`/`3` 在亮暗主题下的对比度反转（凹陷轨道/分组头/预览框改用 `--dsw-alias-bg-module-platform`，激活 Tab 用 `--dsw-alias-bg-layer-3`）；
     3. 修复内联确认条按 `Escape` 会连带关闭整个 DSH 设置弹窗并丢失焦点的问题（补 capture-phase `preventDefault()` 与自动聚焦取消按钮）；
     4. 修复草稿漂移横幅未拦截保存的问题（`saveBlocked` 包含 `draftDrift` 并使用 `uiStore.baseConfigHash` 乐观锁）；
     5. 修复保存确认期预算条回跳到旧 SDK 字节与 `retryConfirmSave` 提前清空重试态的问题；
     6. 补齐 Segmented Tabs 键盘切换时的 `.focus()` 焦点跟随与 `tablist` `aria-label`；
     7. 补齐 564px 窄列下的组名省略截断与提示词行换行保护（将工具状态提示移入副标题避免压扁段落名）；
     8. 修复「添加段落」后静默禁用保存按钮与空白覆盖静默回退的问题（点击保存时跳转提示词 Tab 显式报错，空白覆盖提示改用「关闭/重置」）；
     9. 修复 `errConflict` 文案中残留的旧按钮名（「读取最新装配」→「刷新快照」），同步补齐 `按需` 状态筛选 pill、净增字节 `+X KB` 展示、`tools:sdk` 裁剪后字节展示与 StrictMode 纯度。
3. **全量单测与在线热重载验收**：
   - `npm test` **37/37** 通过；9/9 源文件 `node --check` 通过；
   - 在当前 profile 中执行 `include:curate` 停用→启用热重载无报错，用户原有配置完好保留；
   - 在线调用 `curate_snapshot` 实测：`Prompt sections: 255906 B raw, 32995 B visible (222911 B saved)`、`Capabilities: 277 declared, 273 hidden, 0 summarized; SDK 225140 B -> 3353 B (221787 B saved)`，无 `on-demand/summary` 残留，`curate_search` 响应正常。
4. **未验证项（如实声明）**：
   - 未做实机浏览器截屏验收（未操控桌面窗口打开亮/暗主题页面与原生 `<select>` 弹出样式）。

## Closing note

已完成：全部 6 张工单收口、评审问题清零、37/37 单测与真实 DSH 集成验证及在线热重载验收。待用户确认后按 `AGENTS.md` 归档 `.scratch/settings-ux/`。

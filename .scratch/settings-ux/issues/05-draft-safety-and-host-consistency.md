# 防错与宿主一致性收口：内联确认、切页保草稿、平滑保存反馈与文档同步

Status: closed
Labels: enhancement, ready-for-agent
Type: task
Blocked by: 03, 04

## 背景与问题

1. **原生 `window.confirm()` 破坏体验**：放弃改动或有草稿时刷新快照会弹出浏览器原生弹窗，与 DSH 暗色主题和自定义窗框割裂。
2. **切换设置页或关闭弹窗静默丢草稿**：DSH `SettingsPanel` 切换导航项或按 `Esc` 关闭弹窗会直接卸载 `CurateSection`，未保存编辑直接丢失且无提示。
3. **保存重启文案暴露内部实现**：保存触发插件重启时，轮询提示直接暴露「随 Curate 重启生效」「新快照尚未取回」等内部机制语言。
4. **文档滞后**：完成 UI 重构后需同步更新 `docs/DETAIL.md`、`README.md`、`locale/zh.json`、`locale/en.json`。

## 改造范围

- `client.js`（草稿持久化 store、内联二次确认、保存/重启反馈优化）
- `docs/DETAIL.md`、`README.md`、`locale/zh.json`、`locale/en.json`
- `test/client.test.js`

## 具体要求

1. **移除全部 `window.confirm()`，改用内联二次确认**：
   - 页底保存栏点击「放弃」时，切换为内联确认态（`确认放弃未保存的改动？` + `[确认放弃]` `[取消]`），支持 `Esc` 取消。
   - 存在未保存改动时点击「刷新快照」，在页头展示内联确认条（`刷新将覆盖当前未保存改动` + `[覆盖并刷新]` `[取消]`）。
2. **跨卸载保草稿（客户端会话内状态保持）**：
   - 将未保存的 `draft`、当前 `activeTab`、搜索/排序/筛选态提升至插件 `apply(ctx)` 作用域的轻量 store（随插件卸载自动清理，不污染全局且符合 `ctx.effect` 生命周期）。
   - 重新打开 **设置 → Curate** 时：若服务端 `configHash` 与草稿基线一致，自动恢复未保存草稿并保留底部保存栏；若服务端配置已被其他方式修改，保留用户草稿的同时弹出明确横幅，提供 `[采用最新配置]` 或 `[继续编辑草稿]`，杜绝静默覆盖或静默丢失。
3. **优化保存与插件重启期间的反馈**：
   - 保存中显示明确状态（如 `正在保存并应用策略…`），期间继续显示预计的预算条数字不闪烁归零。
   - 保存确认成功后显示清晰用户语言（如 `已保存，将在下一轮对话生效`）；若重启窗口超时未拉回新快照，提供带一键 `[重试确认]` 按钮的友好提示。
4. **同步面向用户的文档与插件元数据**：
   - 更新 `docs/DETAIL.md`、`README.md`、`locale/zh.json`、`locale/en.json`，使其准确反映新的预算条、双 Tab、分组四档、提示词预览与草稿保护行为。

## 验收标准

- `client.js` 中不再出现 `window.confirm` 调用。
- 测试模拟 `CurateSection` 卸载并重新挂载：未保存草稿、当前 Tab 与筛选态完整恢复；基线 `configHash` 变更时出现冲突选择提示而非静默覆盖。
- 保存成功与重启超时分支均有清晰的状态文案与可执行操作。
- `npm test` 全部通过，文档与代码实现一致。

## Answer

- `client.js`: 完全移除 `window.confirm()`，改为内联二次确认（保存栏放弃确认与页头刷新覆盖确认，均支持 `Escape` 取消）；引入挂载于 `apply(ctx)` 作用域、随 `ctx.effect` 清理的轻量 `createUiStore()`，切页或关闭设置弹窗后再进入完整保留未保存草稿、当前 Tab 与筛选态，若服务端 `configHash` 变更则弹出非破坏性选择横幅（`采用最新配置` / `继续编辑草稿`）；优化保存与重启确认提示并提供「重试确认」按钮。
- `docs/DETAIL.md`、`README.md`、`locale/zh.json`、`locale/en.json`（由 `docs-sync` 子代理并行完成）：同步新版上下文预算条、双 Tab、分组四档、提示词预览/语义追加与草稿保护说明。
- `test/client.test.js`: 断言源码不含 `window.confirm`，覆盖内联确认与 `Escape` 取消、跨卸载重挂载保草稿与 `configHash` 漂移检测。`npm test` 36/36 通过。

## Closing note

已完成：内联确认、跨卸载保草稿、保存确认反馈优化与文档/locale 同步。

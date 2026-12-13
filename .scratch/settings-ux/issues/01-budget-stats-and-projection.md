# 修复总上下文统计口径冲突并扩展快照分组与估算字段

Status: closed
Labels: bug, ready-for-agent
Type: task

## 背景与问题

当前 `lib/snapshot.js` 存在三处数据口径与投影缺口，直接导致设置页评估失真：

1. **总提示词字节口径自相矛盾**：`stats.promptVisibleBytes` 累加的是 `rawSections` 里未裁剪前的 `tools:sdk`（如 221.3 KB），未代入裁剪后的 `visibleSdkBytes`（如 3.3 KB）。结果页面同时展示「SDK 已节省 212.8 KB」与「提示词 225.2 KB / 226.3 KB 原始」，严重误导用户。
2. **无效组合暴露**：`describeSnapshot` 对 `on-demand` / `disabled` 工具在 `defaultDisclosure: summary` 时仍输出 `on-demand/summary`，但摘要仅对 `eager` 工具生效。
3. **客户端无法实时估算 SDK 节省量**：目前快照里每个工具只带 `bytes`（`entry.block` 字节数），缺少 `outputLine` 字节数、`summaryBytes` 与来源分组字段，导致前端修改工具档位时只能显示「保存后重算」，且无法按 MCP / 内置分组汇总预算。

## 改造范围

- `lib/snapshot.js`（以及必要的 `lib/sdk.js` 辅助函数）
- `test/snapshot.test.js`

## 具体要求

1. **统一 `promptVisibleBytes` 口径**：
   - 当 `tools:sdk` 未被隐藏时，其对 `promptVisibleBytes` 的贡献应为 `visibleSdkBytes`（若 `tools:sdk` 被隐藏，则贡献为 `0`）。
   - 保持 `stats.promptBytes` 为原始总提示词字节（含原始 `tools:sdk`），并增补 `stats.totalSavedBytes`（`Math.max(0, promptBytes - promptVisibleBytes)`）以及 `stats.nonSdkPromptBytes` / `stats.nonSdkPromptVisibleBytes`，方便前端拆分展示「提示词正文 vs SDK」。
2. **增补工具分组与字节明细字段（向后兼容增量字段）**：
   - 为 `snapshot.tools[i]` 增补：
     - `group`: `{ id, kind, label }` 或规范化分组键（规则：锁定桥工具 → `curate`；匹配 `^mcp__([^_](?:.*?)?)__(.+)$`（精确按双下划线 `mcp__<server>__<tool>` 解析）→ `mcp:<server>`；其余 → `builtin`）。
     - `fullBytes`: 该工具留在 SDK 时占用的完整字节数（`entry.block` + `entry.outputLine` 及换行开销，与 `renderSdk` 行为一致）。
     - `summaryBytes`: 该工具以 `eager + summary` 留在 SDK 时占用的字节数（复用 `lib/sdk.js` 摘要逻辑，确保前端草稿估算与服务端 `renderSdk` 误差在极小范围内）。
   - 保留原有 `bytes` 字段不破坏既有消费者与测试。
   - 在 `snapshot.stats` 中增补 `sdkOverheadBytes`（SDK 骨架文本除各工具声明外的固定字节数，用于前端精确推算草稿 `visibleSdkBytes`）。
3. **修复 `describeSnapshot` 输出**：
   - 仅当 `tool.availability === 'eager' && tool.disclosure === 'summary'` 时追加 `/summary`。
   - 首行摘要准确反映 `promptVisibleBytes`（已计入 SDK 裁剪）与总节省字节数。

## 验收标准

- 单测覆盖：隐藏部分工具后，`stats.promptVisibleBytes` 同步下降，且与 `nonSdkPromptVisibleBytes + visibleSdkBytes` 一致；隐藏 `tools:sdk` 后，`promptVisibleBytes` 不再计入 SDK。
- 单测覆盖：`mcp__rea__open_binary`、`mcp__codebase-memory-mcp__search_code`、`read`、`curate_search` 的分组归类正确；带多行 JSDoc 的工具 `summaryBytes < fullBytes`，短单行描述工具 `summaryBytes === fullBytes`。
- 单测覆盖：`defaultAvailability: 'on-demand', defaultDisclosure: 'summary'` 下，`describeSnapshot` 不输出 `on-demand/summary`。
- `npm test` 全部通过，现有 RPC 契约向后兼容。

## Answer

- `lib/sdk.js`: 导出 `summarizeBlock`，供快照复用精确的摘要字节计算。
- `lib/snapshot.js`: 新增 `classifyToolGroup`（按 `curate` / `mcp:<server>` / `builtin` 归类）；为工具行增补 `fullBytes`、`summaryBytes`、`group` 字段；修复 `promptVisibleBytes` 口径使其在 `tools:sdk` 未隐藏且未覆盖时计入裁剪后的 `visibleSdkBytes`（隐藏时计为 `0`），并增补 `totalSavedBytes`、`nonSdkPromptBytes`、`nonSdkPromptVisibleBytes`、`sdkOverheadBytes`；修复 `describeSnapshot` 不再对非 `eager` 工具打印 `/summary`。
- `test/snapshot.test.js`: 补充口径一致性、隐藏 `tools:sdk`、来源分组与摘要字节、`describeSnapshot` 格式化单测。`npm test` 32/32 通过。

## Closing note

已完成：总上下文统计口径修复、工具分组与客户端估算所需字段扩展及单测验证。

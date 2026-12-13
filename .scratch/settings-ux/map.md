# Map: dsh-curate settings-ux

## Destination

将 `dsh-curate` 的设置页（**设置 → Curate**）从「YAML 配置 Schema 的 1:1 表单映射」重构为「适配 DSH `824×800` 弹窗（内容列宽 `564px`）与 270+ 工具规模的上下文治理工作台」，在 **100% 兼容现有配置 Schema 与 ADR-0001 / ADR-0002 架构边界**的前提下完成以下目标：

1. **账单诚实**：总上下文字节与节省量口径一致（`tools:sdk` 裁剪结果计入总提示词字节），编辑时即时估算变化。
2. **结构分层**：用 Segmented Tabs 分离「能力披露」与「提示词段落」，不再被数百行工具淹没。
3. **规模友好**：能力按来源（内置 / 各 MCP 服务 / 固定桥工具）自动分组折叠，支持整组与筛选批量操作、按字节降序排序、状态筛选，以及单轴 4 档（完整 / 摘要 / 按需 / 禁用）选择。
4. **先看后改**：提示词段落支持只读展开预览原文（含锁定与已隐藏段落）、收纳 0 B 空段落、消除「应用 vs 保存」双主按钮摩擦，并将追加段落融入有序时间线与语义位置选择。
5. **防错与一致**：去除原生 `window.confirm()`，切换设置项或关闭弹窗后保草稿不静默丢失，术语去工程黑话化，中英文文案一致。

完成判据（falsifiable）：
- `buildSnapshot` 与 `curate_snapshot` 中 `promptVisibleBytes` 与 `visibleSdkBytes` 口径完全自洽；非 `eager` 工具不再输出 `on-demand/summary`。
- 272+ 工具规模下，在 `564px` 内容宽内无需滚动即可在「能力披露」与「提示词段落」间切换；支持按 MCP/内置分组一键切换档位与按字节降序排序。
- 任意提示词段落（含 `tools:sdk` 与已隐藏段落）均可在不触发覆盖编辑的前提下预览内容。
- 现有 `cordis.patch.yml` 的 `prompt` 与 `capabilities` Schema 零破坏性变更，单测与真实 DSH 模块集成测试全绿。
- 遵循 `dsh-doc` 约束：零宿主 Client 包运行时导入、仅使用 `--dsw-alias-*` 主题 Token、完整清理 `ctx.effect` 注册。

## Notes

- 宿主约束：DSH 0.3.0-rc.1 设置壳层 `SettingsRoot.module.css` 固定弹窗 `824px × min(800px, ...)`，左侧导航 `212px`，右侧 `.options` 左右 padding `24px`，有效内容宽 **`564px`**。
- 真实规模样本（当前运行态 `curate_snapshot`）：272 个工具（200+ `mcp__rea__*`、17 `mcp__codebase-memory-mcp__*`、40+ 内置工具、4 固定桥工具），31 个提示词段落（含 4 个 `0 B` 空段落），`tools:sdk` 占 221.3 KB / 226.3 KB（95%+）。
- 既有架构基线：`docs/adr/0001-disclose-by-rendering.md`、`docs/adr/0002-curation-settings-page.md`。
- 依赖顺序：`01` → `02` → (`03` || `04`) → `05` → `06`。

## Decisions so far

- 2026-12-13: 保留 `settings.section` 入口与 `curateRpc.invoke` 单通道架构（不违背 ADR-0002），通过前端分层与快照字段增量扩展解决问题，不引入新的配置文件 Schema 字段。
- 2026-12-13: 工具编辑从「可见性 × 描述」二维下拉框收口为单轴 4 档（`完整可见` / `仅摘要` / `按需检索` / `禁用`），序列化回原有 `availability` + `disclosure` 字段保持 100% 兼容。
- 2026-12-13: 拆分为 6 张聚焦工单（`.scratch/settings-ux/issues/01`–`06`），按 frontier 逐单推进、每次状态变更独立提交。
- 2026-12-13: 完成 `01`（`.scratch/settings-ux/issues/01-budget-stats-and-projection.md`）：修复 `promptVisibleBytes` 口径冲突与 `/summary` 输出，增量扩展 `group`/`fullBytes`/`summaryBytes`/`sdkOverheadBytes`/`nonSdkPrompt*`。
- 2026-12-13: 完成 `02`（`.scratch/settings-ux/issues/02-budget-header-and-tabs.md`）：落地统一上下文预算条（含实时估算与分段占比条）、Segmented Tabs 双工作区，中文导航定名「上下文精简」。
- 2026-12-13: 完成 `03`（`.scratch/settings-ux/issues/03-capability-groups-and-single-axis.md`）：落地来源分组折叠、整组与筛选批量操作、单轴 4 档选择、按字节降序排序、状态筛选、快捷预设（核心工具：`read`/`write`/`edit`/`apply_patch`/`bash`/`glob`/`grep`）与情境化安全提示。
- 2026-12-13: 完成 `04`（`.scratch/settings-ux/issues/04-prompt-preview-and-timeline.md`）：落地任意段落只读展开预览与缓存、0 B 空段收纳、单层实时编辑、有序时间线语义追加位置与工具↔段落被动关联提示。
- 2026-12-13: 完成 `05`（`.scratch/settings-ux/issues/05-draft-safety-and-host-consistency.md`）：移除 `window.confirm()` 改内联确认，落地 `apply(ctx)` 作用域跨卸载保草稿与 `configHash` 漂移处理，并同步文档与 locale。
- 2026-12-13: 完成 `06`（`.scratch/settings-ux/issues/06-ux-verification-and-closure.md`）：完成真实 DSH 模块 E2E 验证（6/6）、独立 UX 评审并修复全部 9 项 Must-fix（`npm test` 37/37）、运行态热重载在线验收（`255,906 B → 32,995 B`，节省 `222,911 B`）。

## Not yet specified

- 中文导航名称最终措辞（候选：`上下文精简` / `Curate 精简` / `提示词与能力`），在 `02` 认领时拍板。
- 快捷起步预设清单的具体核心内置工具集合（如 `read / write / edit / apply_patch / bash / glob / grep`），在 `03` 认领时确认。
- 是否在后续版本支持「一键联动隐藏某 MCP 对应的提示词段落」，本轮 `04` 仅做被动关联状态提示。

## Out of scope

- 更改 `cordis.patch.yml` 的持久化 Schema 或引入多套命名 profile 预设存储。
- 把设置页迁出 `settings.section` 到独立侧边栏页面或新开独立窗口。
- 真正的工具执行权限拦截（仍由 DSH 权限体系负责，见 ADR-0001）。
- 修改 DSH 宿主安装目录或 `app.asar`。

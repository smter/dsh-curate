# AGENTS.md

本文件是本仓库的 agent 操作约定（唯一入口，不要另建 CLAUDE.md）。
工程类技能（`to-tickets` / `to-spec` / `to-prd` / `triage` / `wayfinder` / `implement-tickets` 等）在动手前必须先读本文件，以及 `docs/agents/` 下的对应配置。

## Agent skills

### Issue tracker

工单存在本仓库的**本地 Markdown 工单系统**里：`.scratch/<slug>/`，一个功能一个 slug。详见 `docs/agents/issue-tracker.md`。

### Triage labels

分类标签沿用 GitHub 默认标签（`bug`、`enhancement`、`documentation`、`question`、`duplicate`、`invalid`、`wontfix` 等），状态位沿用 `triage` 的五个角色标签（`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`）。工单的开关由显式的 `Status:` 行给出，缺失时按标签回退推断——不允许出现"看不出来开着还是关着"的工单。详见 `docs/agents/triage-labels.md`。

### Domain docs

单上下文（single-context）布局：仓库根目录的 `GLOSSARY.md` + `docs/adr/`。详见 `docs/agents/domain.md`。

## 工作规则

### 1. 工单状态变更，就要提交相关代码

每当工单状态发生变化（`open` → `claimed` → `closed`，或 triage 角色迁移），必须把**与该工单相关的那一部分代码**提交（commit）掉。

- 一次状态变更 = 一次聚焦的提交，不要攒成一坨；
- 提交里不要混入与该工单无关的改动；
- 提交信息里带上工单路径，例如 `feat(.scratch/xxx/issues/03-yyy): ...`。

### 2. 多轮任务用 wayfinder 追踪

凡是**会持续多轮、一个会话装不下**的任务，一律用 `wayfinder` 作为流程追踪工具：

- 把该任务当作一个 **slug**，建立工单地图 `.scratch/<slug>/map.md`；
- 把还没定的决策拆成子工单 `.scratch/<slug>/issues/NN-<slug>.md`，按 frontier 逐个推进；
- 每次会话开始，先读 map（低分辨率视图），再挑工单；挑中后先 `claim` 再动工。

### 3. 工单平时不被追踪

`.scratch/` 默认被 `.gitignore` 忽略，**工单平时不进入版本历史**。
只有当**一个工单 slug 内的全部工单都已完成**，并且**用户明确声明该功能开发完成**时，才提交该 slug 的内容：

```pwsh
git add -f .scratch/<slug>
git add <相关代码路径>
git commit -m "chore(.scratch/<slug>): archive completed tickets"
```

在此之前，不要为了让工单"留痕"而提交它。

### 4. 临时产物不要乱放

草稿、截图、构建输出、日志、一次性脚本、格式转换的中间文件——一律放进仓库根目录的 `tmp/`。`tmp/` 已被 gitignore，不要把它提交上去，也不要在仓库其它地方随手新建临时文件。

## 目录速查

| 路径 | 用途 | 是否入库 |
| --- | --- | --- |
| `.scratch/<slug>/map.md` | wayfinder 工单地图 | 默认否，slug 完成后 `-f` 提交 |
| `.scratch/<slug>/issues/NN-<slug>.md` | 单个工单 | 默认否，同上 |
| `.scratch/<slug>/spec.md` | 该 slug 的规格 | 默认否，同上 |
| `docs/agents/*.md` | 技能读取的仓库配置 | 是 |
| `docs/adr/` | 架构决策记录 | 是 |
| `GLOSSARY.md` | 领域词汇表 | 是 |
| `tmp/` | 临时产物 | 否 |

## 提交前自检

- [ ] 这次改动对应哪个工单？状态位更新了吗？
- [ ] 相关代码是否随状态变更一起提交了？
- [ ] 有没有把临时文件放到了 `tmp/` 以外？
- [ ] 这次提交是否只是"完成并归档"一个 slug（用户已声明完成）？

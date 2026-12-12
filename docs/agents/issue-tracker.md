# Issue tracker: 本地 Markdown

本仓库的工单、规格、工单地图都存在仓库内的本地 Markdown 文件里，不使用 GitHub / GitLab Issues。

## 位置与命名

- 一个功能一个目录：`.scratch/<slug>/`
- 该功能的规格：`.scratch/<slug>/spec.md`
- 工单：`.scratch/<slug>/issues/<NN>-<slug>.md`，从 `01` 编号，一单一文件，**绝不合并成一个 tickets 文件**
- 多轮任务的工单地图：`.scratch/<slug>/map.md`（见下方「Wayfinding 操作」）

## 每个工单文件的头部

工单必须自带可机读的状态位，避免"看不出开着还是关着"：

```markdown
# <工单标题>

Status: open
Labels: bug, needs-triage
Type: grilling
Blocked by: 01, 02

<正文 / 问题描述>
```

- `Status`：`open`（可开工）/ `claimed`（有人在做）/ `closed`（已关闭）
- `Labels`：一个分类标签 + 至多一个状态标签，取值见 `triage-labels.md`
- `Type`：wayfinder 用，`research` / `prototype` / `grilling` / `task`
- `Blocked by`：阻塞它的工单编号，逗号分隔；全部 `closed` 才算解除阻塞

关闭工单时：在正文末尾补 `## Closing note` 说明关闭原因（已完成 / wontfix / 重复 / 超范围），再把 `Status` 改成 `closed`。

## 评论与历史

新评论追加到文件底部的 `## Comments` 标题下，最新的在最上面。

## 当技能说「发布到 issue tracker」

在 `.scratch/<slug>/` 下新建文件（必要时先建目录），按上面的头部格式写。

## 当技能说「取回相关工单」

读用户给出的那个路径 / 工单编号对应的文件。用户通常会直接给路径或 `<slug>#03` 形式的编号。

## 与 git 的关系

`.scratch/` 已被 `.gitignore` 忽略，工单**平时不进版本历史**。只有当某个 slug 内全部工单完成、且用户声明功能开发完成时，才 `git add -f .scratch/<slug>` 连同相关代码一起提交。详见根目录 `AGENTS.md`。

## Wayfinding 操作

供 `/wayfinder` 使用。**map** 是一个文件，每个工单是它的一个子文件。

- **Map**：`.scratch/<effort>/map.md`，含 Destination / Notes / Decisions so far / Not yet specified / Out of scope 五节
- **子工单**：`.scratch/<effort>/issues/NN-<slug>.md`，从 `01` 编号；`Type:` 记录类型，`Status:` 记录 `open`/`claimed`/`closed`
- **阻塞**：头部 `Blocked by: NN, NN`；所列工单全部 `closed` 才算解除阻塞
- **Frontier（前沿）**：扫 `.scratch/<effort>/issues/`，取 `Status: open`、未被阻塞、未被认领的工单，编号最小者优先
- **认领（claim）**：动工前先把 `Status` 改成 `claimed` 并保存
- **解出（resolve）**：在正文追加 `## Answer` 写出结论，`Status` 改成 `closed`，再到 `map.md` 的 Decisions so far 里追加一行"要点 + 链接"

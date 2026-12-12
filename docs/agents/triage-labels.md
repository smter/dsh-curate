# Triage Labels

技能用五个**规范状态角色**说话，实际写进工单 `Labels:` 行的是本表右侧的字符串。

## 一、状态角色（来自 triage）

| 规范角色 | 本仓库写法 | 含义 |
| --- | --- | --- |
| `needs-triage` | `needs-triage` | 待维护者评估 |
| `needs-info` | `needs-info` | 等报告人补充信息 |
| `ready-for-agent` | `ready-for-agent` | 规格完整，可交给 AFK agent |
| `ready-for-human` | `ready-for-human` | 需要人来实现 |
| `wontfix` | `wontfix` | 不予处理 |

## 二、分类标签（沿用 GitHub 默认标签）

| 标签 | 含义 |
| --- | --- |
| `bug` | 有东西坏了 |
| `enhancement` | 新功能或改进 |
| `documentation` | 文档相关 |
| `question` | 需要澄清/答疑 |
| `duplicate` | 与已有工单重复 |
| `invalid` | 不是有效问题 |
| `wontfix` | 不予处理（同时是状态角色） |
| `help wanted` | 欢迎外部贡献 |
| `good first issue` | 适合新手入口 |

一个工单应同时带**恰好一个分类标签**和**至多一个状态标签**。状态标签冲突（例如同时挂 `ready-for-agent` 和 `needs-info`）视为异常：先向维护者确认，再动。

## 三、开/关状态位（本地工单必需）

GitHub 类工单自带 open/closed 状态位，本地 Markdown 工单没有。因此：

1. **首选**：读工单头部的 `Status:` 行（`open` / `claimed` / `closed`）。
2. **缺失时按标签回退推断**：

| 观察到的情况 | 判定 |
| --- | --- |
| 有 `Status:` | 直接采信 |
| 无 `Status:`，且挂 `wontfix` / `invalid` / `duplicate` | 视为 **closed** |
| 无 `Status:`，且正文有 `## Answer` 或 `## Closing note` | 视为 **closed** |
| 无 `Status:`，且挂 `needs-info` | 视为 **open（阻塞在报告人）** |
| 无 `Status:`，其余情况 | 视为 **open，且未 triage** |

3. 一旦按回退规则做出判定，**顺手把 `Status:` 行补上**，让下一个人不用再猜。

## 四、状态迁移

未打标签的工单先走 `needs-triage`，之后可去 `needs-info` / `ready-for-agent` / `ready-for-human` / `wontfix`；`needs-info` 在报告人回复后回到 `needs-triage`。维护者可随时覆盖；看起来反常的迁移先问再动。

每次迁移都要同步更新 `Status:` 行，并按 `AGENTS.md` 的「工单状态变更，就要提交相关代码」提交相关代码。

# Domain Docs

工程类技能在探索代码库之前，应如何消费本仓库的领域文档。

## 探索之前先读

- 仓库根目录的 **`GLOSSARY.md`**，或
- 若存在根目录 **`GLOSSARY-MAP.md`**：它指向每个上下文各自的 `GLOSSARY.md`，读与当前话题相关的那几个。
- **`docs/adr/`**：读与即将改动的区域相关的 ADR。多上下文仓库里还要看 `src/<context>/docs/adr/`。

这些文件不存在时**静默继续**：不要提示缺失，也不要主动建议现在就建。`/domain-modeling` 技能（经 `/grill-with-docs` 和 `/improve-codebase-architecture` 触达）会在术语或决策真正落定时惰性创建它们。

## 文件结构

单上下文仓库（本仓库采用）：

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

多上下文仓库（根目录存在 `GLOSSARY-MAP.md` 时）：

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← 系统级决策
└── src/
    ├── ordering/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← 上下文级决策
    └── billing/
        ├── GLOSSARY.md
        └── docs/adr/
```

## 使用词汇表的词汇

当输出里出现领域概念（工单标题、重构提案、假设、测试名），使用 `GLOSSARY.md` 中的术语，不要漂移到它明确回避的同义词。

需要的概念还不在词汇表里，这本身是个信号：要么你在发明项目并不使用的说法（重新考虑），要么确实有缺口（记下来交给 `/domain-modeling`）。

## 标记 ADR 冲突

如果输出与既有 ADR 矛盾，明确说出来，而不是悄悄覆盖：

> _Contradicts ADR-0007 (event-sourced orders)，但值得重开，因为……_

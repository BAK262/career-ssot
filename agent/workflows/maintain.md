# maintain：增量维护经历档案

> 轻量编辑 → [workflows/patch.md](patch.md)。

## 维护

1. 阅读现有经历档案、`constraints` 和[事实规则](../rules/core.md)。将新证据写入相应字段，新缩写先进入 `term_registry` 草稿。
2. 有冲突时保留各方证据。用户裁决后更新权威字段与 `constraints`，从待解决清单移除已裁决项。已有[主张账本](../references/claim-evidence-ledger.md)同步确认状态与风险说明。
3. 有内容变化时按[版本规则](../schema/ssot.md#版本)更新并运行 `python scripts/validate_ssot.py "_内部/经历档案.json"`。完整 JSON 留在工作区。
4. 简报变化与校验结果。确需裁决时先问最关键的一项。

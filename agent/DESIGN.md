# 设计立场

个人事实长期复用，当前机会和决策随时记录，阶段在回顾时划分。求职流程服务于其中的就业机会。[阶段边界与归档](workflows/career.md)。

简历由助手依据个人事实、当前 JD 和[简历规则](rules/resume.md)选材与编排。HTML 模板提供结构，既有定稿按需参考。经历档案记录事实与边界，用户裁决争议。脚本负责校验、导出、看板合并与阶段快照。

[任务入口](ROUTER.md)统一说明路径和工作流。可投岗位、投递进度和 Offer 条件分别维护，按[渠道和实际进度](workflows/offer.md#看板联动)关联。个人材料保留在工作区。

## 前身与致谢

本 kit **整合并重写**了以下 Agent Skill 的工作流（非官方 fork，无隶属关系）：

| 来源 | 贡献 |
|------|------|
| [resume-master](https://github.com/wangyafu/resume-skills/tree/main/skills/resume-master) | HTML 简历、写作规范、PDF 导出脚本 |
| [ASu Resume Skills](https://github.com/Claycui828/ASu-resume-skills) | JD 定制、证据/Scope、投递进度、经历表达与开场、面试追问（精髓已写入本包 `resume`/`rules`/`offer`/`interview`） |

PDF 相关脚本改编自 resume-master。完整说明见 [ACKNOWLEDGEMENTS.md](../ACKNOWLEDGEMENTS.md)。

## 对人类用户

- 入口仅 [README.md](../README.md)（人类单页 prompt）
- **禁止**要求用户读 `agent/`、`schema`、`workflows`、文件名如 `_内部/经历档案.json` / `简历源稿.html`
- 对用户只说：经历档案、通用版、投递版、网申文本、可投岗位表、投递进度表、面试准备、面试复盘、暴露台账

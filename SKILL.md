---
name: career-ssot
metadata:
  version: "3.3.4"
  disable-model-invocation: "false"
description: >-
  Maintain lifelong career evidence, explore jobs, internal moves and
  founding opportunities, compare choices, and archive career stages.
  Support informal exploration without a job search. Manage tailored resumes,
  applications, recruiter communication, interview preparation
  and debriefs, offer-stage company and team research, offer comparisons,
  and mainland China salary estimates.
  Use when the task concerns the user's employment or career decisions.
  Routine project management, generic writing and research reviews alone
  do not trigger this skill.
license: MIT
---

# career-ssot（Agent 入口）

人类只读 README.md；禁止对用户暴露 agent/ 与内部术语。

**人类用户** → [README.md](README.md) · 示例 [在线预览](https://bak262.github.io/career-ssot/fixtures/example-resume.html)

**Agent 安装** → [agent/INSTALL.md](agent/INSTALL.md)

**Agent 操作手册** → [agent/ROUTER.md](agent/ROUTER.md)（路由与智能默认，唯一权威）

内部文档均在 `agent/`、`scripts/`、`templates/`、`fixtures/`。**不要**让用户阅读这些路径。

## 对用户怎么说


| 内部                         | 对外                 |
| -------------------------- | ------------------ |
| _内部/经历档案.json                  | 经历档案（AI 维护，不用打开）   |
| 03 通用简历/版本名/简历源稿.html         | 通用版简历              |
| 04 机会档案/公司 - 岗位/简历源稿.html       | 投递版简历              |
| 网申文本.txt                       | 网申粘贴文本             |
| 01 机会看板/可投岗位.html    | 可投岗位表              |
| 01 机会看板/投递进度.html   | 投递进度表              |
| 01 机会看板/Offer对比.html      | Offer 对比看板          |
| _内部/职业画像.json     | 职业画像（技能/偏好）   |
| YYYY-MM-DD_事项_复盘.md          | 面试复盘（单岗）           |
| 05 职业决策/跨岗位面试复盘.md | 暴露台账（跨岗）         |


## 快速路由


| 意图                  | 读                                                          |
| ------------------- | ---------------------------------------------------------- |
| 任何任务开始前             | [agent/ROUTER.md](agent/ROUTER.md)                         |
| 记录机会、职业选择、阶段归档、复用历史 | [职业阶段](agent/workflows/career.md) |
| 从 GitHub 安装            | [agent/INSTALL.md](agent/INSTALL.md)                       |
| 设计边界 / legacy skill | [agent/DESIGN.md](agent/DESIGN.md)                         |
| 初始化                 | [agent/workflows/init.md](agent/workflows/init.md)         |
| 维护事实                | [agent/workflows/maintain.md](agent/workflows/maintain.md) |
| 写简历 / 定位开场 / 要点包装 | [agent/workflows/resume.md](agent/workflows/resume.md) + [agent/rules/resume.md](agent/rules/resume.md) |
| 轻量编辑               | [agent/workflows/patch.md](agent/workflows/patch.md)       |
| 总结技能 / 求职偏好 / 优势赛道 | [agent/workflows/candidate-profile.md](agent/workflows/candidate-profile.md) |
| 搜可投岗位 / 刷新岗位表     | [agent/workflows/candidate-profile.md](agent/workflows/candidate-profile.md) + [agent/workflows/job-match.md](agent/workflows/job-match.md)（多渠道实搜；local Chrome first） |
| 投递进度 / Offer         | [agent/workflows/offer.md](agent/workflows/offer.md)       |
| 进入 Offer 阶段（含录用意向） / 公司、业务与团队公开调研 / 同步调研链接到对比看板 | [agent/workflows/offer-comparison.md](agent/workflows/offer-comparison.md#公开信息调研) |
| Offer 对比 / 谈薪 / 薪酬拆解 / 五险一金 | [agent/workflows/offer-comparison.md](agent/workflows/offer-comparison.md) |
| Offer 阶段新增消息 / 文件 / 复盘 / 员工反馈 | [agent/workflows/offer-comparison.md](agent/workflows/offer-comparison.md)（主动提取并更新对比表） |
| JD 拆解 / 单岗分析 | [agent/rules/role.md](agent/rules/role.md) |
| 面试准备 / 预测 / 追问 / 复盘 / 暴露台账 | [agent/workflows/interview.md](agent/workflows/interview.md) |


更新看板或关联求职资料时，执行 [当前信息复核](agent/ROUTER.md#当前信息复核)：以已确认信息替换旧说法，并联动本地资料与链接。

## Website access

For website reading and interaction in this skill, prefer connected local Google Chrome and its existing signed-in profile. Follow [agent/ROUTER.md](agent/ROUTER.md#website-access) for login checks, access failures, and fallback tools.

变更记录 → [CHANGELOG.md](CHANGELOG.md)

---
name: career-ssot
metadata:
  version: "3.5.0"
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

# career-ssot

先读 [操作入口](agent/ROUTER.md)，按任务选读流程。工作区保留个人材料，技能目录只放通用规则、脚本、模板和虚构样例。

- 用户说明见 [README](README.md) · [简历示例](https://bak262.github.io/career-ssot/fixtures/example-resume.html)。
- [安装](agent/INSTALL.md) · [设计边界](agent/DESIGN.md) · [变更记录](CHANGELOG.md)。
- 维护机会、投递进度或 Offer 时执行[当前信息复核](agent/ROUTER.md#当前信息复核)。每次新增或更新 Offer 都做[横向复核](agent/workflows/offer-comparison.md#每次新增或更新的横向复核)。首次建档开展[公开调研](agent/workflows/offer-comparison.md#公开信息调研)，后续按变化同步。
- 网站访问遵循[浏览器与登录规则](agent/ROUTER.md#website-access)。

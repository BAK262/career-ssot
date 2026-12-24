# 任务入口

先确认用户要处理的对象和写入范围。当前职业空间持续可用，无需先建立求职轮次。日常项目管理不在范围内。招聘流程仅用于就业机会。历史阶段按需引用，默认不纳入当前复核、批量扫描、搜岗去重或改名联动。

## 工作区

以用户已有约定为先。新工作区按需创建下面的目录。所有资料路径从工作区根目录解析，Markdown 和 HTML 的链接从所在文件解析。

| 位置 | 内容 |
| --- | --- |
| `01 机会看板/` | `可投岗位.html`、`投递进度.html`、`Offer对比.html` |
| `02 个人资料/` | 01 照片、02 学历与学籍、03 资格与技能、04 荣誉与奖励、05 科研与学术成果、06 实习与任职证明 |
| `03 通用简历/版本名/` | 产业版、央国企版、学术版等，各版独立 |
| `04 机会档案/公司 - 岗位/` | 每个机会一层，非招聘机会按主体和事项命名。岗位材料包括简历、岗位说明、笔面试、沟通、录用及签约资料平铺 |
| `05 职业决策/` | 跨岗位面试复盘.md、跨岗位讨论和咨询，有附件的事件可按日期与主题建一层 |
| `06 参考资料/` | 他人简历等参考材料，与本人经历分开 |
| `07 历史阶段/起止年份 阶段名/` | 阶段总结、看板快照、已结束的机会与决策、当时使用的简历和画像 |
| `_内部/` | 经历档案.json、项目配置.json、职业画像.json，必要的本地工具 |

- 下文所有默认路径以实际工作区为准。旧称 `01 求职看板`、`04 岗位档案`、`求职画像.json` 仍可读取并原位维护。新旧并存先核对差异，禁止双写。
- 先查 `_内部/项目配置.json` 和现存文件。旧工作区沿用已有配置、档案和看板，未获迁移请求时不另建副本。模板、脚本和测试留在技能目录。
- 岗位目录以实际公司和岗位为准。重名时仅补必要的部门、城市或招聘编号。进度变化不改目录名。先查已有目录和投递记录，避免同岗重复建档。
- 通用版与单岗简历使用 `简历源稿.html`、`网申文本.txt` 和可直接发送的 PDF。多版本加相同用途后缀，已发送文件保留原名。PDF 输出显式指定名字。照片按 photo_path 查找，写相对路径并检查能否显示。
- 岗位材料用 `YYYY-MM-DD_事项_材料类型.扩展名`。同一事件共用前缀，例如 `2026-09-10_一面_复盘.md`、`2026-09-10_一面_原始录音.m4a`、`2026-09-10_一面_录音转写.txt`。同日同类事件用对象或序号区分。未知日期不猜，采用整理日期时在纪要注明。无事件日期的岗位说明、简历等直接按用途命名。
- 纪要链接对应原件。姓名、轮次、日期、录音时长冲突时先核对。保留独立证据和可编辑成品。确有内部依赖的作业材料可打包成单个附件，须核验包内文件与引用。预览、缓存和检索中间件使用临时位置，结束清理本次临时文件。
- 路径含空格时命令参数加引号，Markdown 链接中的空格编码为 %20。迁移时保留记录 ID、状态、时间、版本和原有功能，检查资料来源、照片、看板互链及相对路径。浏览器草稿和文件授权可能绑定旧路径，写回前先核对本地差异。
- 共享脚本从技能目录运行，参数使用工作区绝对路径。下文示例中的工作区相对路径应先补齐到对应根目录。

## 按任务选读

| 任务 | 入口与默认动作 |
|---|---|
| 机会探索、决策、转段与历史回顾 | [职业阶段](workflows/career.md)。无具体机会也能记录职业思考。归档先核实生效时间与范围。 |
| 首次整理个人经历 | [初始化](workflows/init.md)与[档案结构](schema/ssot.md)。有旧简历先扫描，只有口述时分轮补齐，首轮给草稿摘要。 |
| 新增或修正事实 | [经历维护](workflows/maintain.md)与[事实边界](rules/core.md)。纯措辞修改走[局部编辑](workflows/patch.md)。 |
| 通用版、学术版、投递版、定位或开场 | [简历流程](workflows/resume.md)与[简历规则](rules/resume.md)。有旧简历和 JD 可直接制作投递版。只要开场或要点用 pitch，不出文件。 |
| 总结技能、偏好与方向 | [职业画像](workflows/candidate-profile.md) |
| 搜岗、扩面、刷新或同步可投表 | [岗位匹配](workflows/job-match.md)。搜岗先核对画像，再检索、筛选和去重。 |
| JD 拆解、单岗分析 | [岗位分析](rules/role.md) |
| 面试准备、预测、追问、复盘 | [面试流程](workflows/interview.md)。实战复盘关联进度表与跨岗位面试复盘。 |
| 简历定稿、平台沟通、投递进度 | [投递进度与看板联动](workflows/offer.md)。按渠道和实际发送状态更新。 |
| 录用意向、Offer 变更、谈薪、签约、员工反馈或薪酬测算 | [Offer 对比](workflows/offer-comparison.md)。首次建档回查材料并开展独立调研，每次变更当轮复核对比项。 |
| 新增或修订岗位公开调研 | [公开信息调研](workflows/offer-comparison.md#公开信息调研)，同步看板链接和相关维度。 |
| 安装、导出或脚本排错 | [安装](INSTALL.md) · [脚本说明](../scripts/README.md) |

更新看板嵌入的 JOBS、initialRecords 和 offer-data 时用标准 JSON，转义 HTML 脚本结束标签，保证静态快照可安全读取。

## 当前信息复核

更新可投岗位表、投递进度表、Offer 对比看板或关联求职资料时，先读取现值与已有证据，维护一份准确的当前状态，不能只在备注末尾追加消息。单岗更新覆盖该岗的所有关联材料；用户要求更新三个表或全面复核时，检查全部记录及关联资料。

1. **当前名称与归属**：核对实际用人单位、品牌、部门、团队、岗位和工作地。已确认的信息原位替换旧名称、旧猜测及已解决的“待确认”；公司、部门栏不混入平台展示名、招聘渠道或早期联系人所属部门。实际用人单位与签约主体分别依据证据填写。
2. **过时备注与行动**：通读备注、下一步、候补原因、岗位说明及职业画像，清理已被后续事实取代的等待事项、排期和判断。保留有用的日期与依据，将历史过程压缩为清晰的时间线；尚无结果的过期邀约不能推定已完成，面试通过、录用意向和正式方案保持证据层级。
3. **本地资料联动**：检查目录、文件名、页面标题、正文、简历及导出文件是否仍沿用旧称；按已确认身份同步更正。需要改简历时同步 HTML、文本和 PDF，并核对版式。原始录音、截图、邮件、转写及有历史用途的已发送版本保留原貌，明确其日期与用途；必要的历史依据不删除，当前展示不反复夹带已纠正说法。
4. **链接与标识**：重命名前查找引用，完成后更新三个表、画像、复盘及说明页中的路径和链接。保持 immutable id、trackerId、boardId 及实际状态发生时间，不能因名称校正新建重复记录或重置停留计时；写入更新时间并遵守各表已有的浏览器编辑合并规则。
5. **交付前核验**：回读所有修改后的当前字段与资料，搜索旧名称、过时判断和旧路径；逐项判断剩余命中是否属于原始证据或必要历史。验证关联文件及本地链接可达、跨表去重、阶段和统计一致，检查本次修改涉及的页面数据或导出产物。完成标准是已确认信息在所有当前展示中一致，而非新增了一条更正备注。仅凭本地资料核对时，不将外部岗位状态标记为重新验证。

## Website access

- Scope: website reading and interaction for this skill, including job platforms (BOSS Zhipin, Liepin, Zhilian), employer portals, supplied JD links, and recruitment webmail. An explicit user browser or tab selection takes precedence.
- Prefer connected local Google Chrome with the user's existing profile. In Codex, select the Chrome browser control entry (`@Chrome`), rather than the built-in `@Browser` entry. Verify that the available tool can control that browser; installed Chrome alone does not establish a connection.
- Before reading account-dependent content or taking action, check the visible login state and whether the full required content is accessible. If signed out or prompted to log in, remind the user to sign in to that site in the connected Chrome profile. Wait for the user, then verify access again before continuing the affected operation. The user completes passwords, MFA, and CAPTCHA in the browser.
- If Chrome control is unavailable, report the connection issue and ask the user to connect Chrome or provide the JD content. Use another browser or platform MCP/CLI when the user chooses that fallback. An unauthenticated preview is insufficient evidence for a full JD.
- Reuse opened pages and already collected JD details; keep platform requests sequential and limited to the task. Platform MCP/CLI is an optional fallback, not the default search route. On CAPTCHA, rate limiting, or a risk-control warning, stop requests to the affected site and notify the user; do not retry in a loop or switch tools to bypass the restriction. Resume after user resolution and a successful access check.

## 何时读 references（默认不读）

| 条件 | 读 |
|------|-----|
| 商业分析 / 经营分析 / WFM / 增长类经历 | [references/business-analysis-evidence.md](references/business-analysis-evidence.md) |
| 跨会话强主张 / 多岗版本共用基线 | [references/claim-evidence-ledger.md](references/claim-evidence-ledger.md) |
| 用户要邮箱巡检进度 | [references/email-monitoring.md](references/email-monitoring.md) |

## 交付

用用户熟悉的名称简短说明更新、可见结果和待核实项。通常只给最相关的 1–3 个文件入口。不要让用户阅读内部手册、运行例行命令或理解内部术语。经历档案与职业画像由助手维护。跨岗位问题统一称“跨岗位面试复盘”。

简历交付按[简历流程](workflows/resume.md)执行。私人定稿仅作参考，无历史稿时使用[虚构经历样例](../fixtures/example-ssot.json)与[简历示例](../fixtures/example-resume.html)。

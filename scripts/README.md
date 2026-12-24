# Scripts（Agent / 贡献者用）

> 人类用户见 [README.md](../README.md)。勿要求用户阅读本文。

## Requirements

| 组件 | 必需？ | 说明 |
|------|--------|------|
| Python | 校验 / 自动 PDF / plain 导出时 | 3.10+；无 Python 时用户可浏览器打印 HTML→PDF |
| Google Chrome | PDF 时 | headless 渲染 HTML → PDF |
| `pypdf` / `pymupdf` | 否 | 预览 PNG 与页数统计；`pip install -r scripts/requirements-pdf.txt` |

## Quick commands

Offer 看板（Node.js 18+，无第三方依赖）：

```bash
node scripts/render_offer_board.js --input fixtures/example-offers.json --out "/private/workspace/01 机会看板/Offer对比.html"
node scripts/render_offer_board.js --input "/private/workspace/01 机会看板/Offer对比.html" --merge /private/export.json --out "/private/workspace/01 机会看板/Offer对比.html"
node tests/test_offer_board.js
node tests/test_offer_app.js
```

新建页面从模板组装，脚本会核对模板占位符与唯一的 `offer-data` 数据块。调研链接使用各记录的 `cells.researchPath.value`，填写相对 HTML 路径。

首次示例仅用于测试。真实板用私有材料建立，保持 boardId 不变；冲突需先核实。目录含空格时将路径整体加引号。定制过的看板仅更新已有数据，保留其自有页面逻辑。

```bash
# Validate career archive JSON
python scripts/validate_ssot.py fixtures/example-ssot.json

# HTML → PDF + optional preview PNGs
python scripts/render_resume.py --in "03 通用简历/产业版/简历源稿.html" --out "03 通用简历/产业版/姓名_学校.pdf" --preview-dir "_内部/临时/预览"

# Plain text for ATS (prefer --from-html on tailored resumes)
python scripts/export_plain.py --from-html "04 机会档案/公司 - 岗位/简历源稿.html" --in _内部/经历档案.json --out "04 机会档案/公司 - 岗位/网申文本.txt"

# Smoke tests (no Chrome required)
python tests/test_scripts.py
```

通用版与投递版成品使用 **`--from-html`**，与 PDF 一致；同时传入的 `--in _内部/经历档案.json` 供 `term_registry` 过滤。单独 `--in` 导出的是选材用事实清单，未经过叙事与栏目编排。

## Script reference

| Script | Purpose |
|--------|---------|
| `validate_ssot.py` | Top-level keys, disclosure enums, id uniqueness |
| `export_plain.py` | HTML or SSOT → `.txt`; filters `internal` terms |
| `render_pdf.py` | HTML → PDF via Chrome |
| `render_resume.py` | PDF + optional preview PNGs |
| `pdf_page_count.py` | Page count (`pdfinfo` or `pypdf`) |
| `pdf_to_images.py` | PDF → PNG previews |

## Common failures

| Error | Fix |
|-------|-----|
| Chrome not found | Install Google Chrome; ensure `chrome` / `google-chrome` on PATH |
| `pypdf not available` | `pip install pypdf` or skip preview pipeline |
| `validate_ssot.py` exit 1 | Read stderr; fix missing keys or invalid `disclosure` in SSOT |
| PDF blank / wrong font | Open HTML in browser first; check `@page` margins and web fonts |

## Agent workflow

After editing HTML: `render_resume.py` → read preview PNG for page count and overflow → adjust CSS or content before delivery.

See also [CONTRIBUTING.md](../CONTRIBUTING.md) for schema change checklist.

## 阶段快照

已保存为标准内嵌 JSON 的个人看板，先核对草稿与文件差异。逐表选择，输出目录须已存在。示例路径运行前补齐为绝对路径。

```bash
python scripts/stage_snapshot.py "01 机会看板/投递进度.html" "07 历史阶段/阶段名/01 机会看板/投递进度.html" --id example-a --id example-b
```

整表归档才用 `--all` 替换 ID 参数。快照仅供私下查阅，展开行可见全部原始字段，含薪酬等隐私。仅取落盘数据，不执行脚本，不覆盖已有文件，不删除当前记录。非标准数据或重复 ID 先核实，禁止执行未知 JS 提取记录。

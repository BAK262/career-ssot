"""Export selected embedded board rows as an inert, exclusive-create snapshot."""
import argparse
import html
import json
import re
from pathlib import Path


def read_board(path):
    text = path.read_text(encoding="utf-8-sig")
    if path.name == "Offer对比.html":
        match = re.search(r'<script\b[^>]*\bid=["\x27]offer-data["\x27][^>]*>', text)
        key = "records"
    else:
        key = {"投递进度.html": "initialRecords", "可投岗位.html": "JOBS"}[path.name]
        match = re.search(r"\bconst\s+" + key + r"\s*=\s*", text)
    if not match:
        raise ValueError("Missing board data")
    data, _ = json.JSONDecoder().raw_decode(text[match.end():].lstrip())
    if key == "records":
        rows = data["records"]
        meta = {k: data[k] for k in ("schema", "boardId", "updatedAt") if k in data}
    else:
        rows, meta = data, {}
    if not isinstance(rows, list) or any(not row.get("id") for row in rows):
        raise ValueError("Expected rows with IDs")
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("Duplicate row ID")
    return meta, rows


def snapshot(source, target, ids):
    meta, rows = read_board(source)
    if ids is not None:
        selected = set(ids)
        rows = [r for r in rows if r["id"] in selected]
        if not selected or len(rows) != len(selected) or len(ids) != len(selected):
            raise ValueError("Empty, duplicate or unknown selection")
    title = html.escape(source.stem)
    body = [f'<!doctype html><meta charset="utf-8"><title>{title}</title>',
            '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;">',
            f'<h1>{title} · 历史快照（{len(rows)}）</h1>',
            '<p>包含私人资料，仅供本人查阅。</p>']
    if meta:
        body.append(html.escape(json.dumps(meta, ensure_ascii=False)))
    for row in rows:
        label = " · ".join(str(row[k]) for k in ("company", "role", "position", "id") if row.get(k))
        payload = json.dumps(row, ensure_ascii=False, indent=2)
        body.append(f"<details><summary>{html.escape(label)}</summary><pre>{html.escape(payload)}</pre></details>")
    with target.open("x", encoding="utf-8") as out:
        out.write("\n".join(body))
    return len(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    scope = parser.add_mutually_exclusive_group(required=True)
    scope.add_argument("--all", action="store_true")
    scope.add_argument("--id", action="append")
    args = parser.parse_args()
    print(snapshot(args.source, args.target, args.id))

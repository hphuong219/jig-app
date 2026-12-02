#!/usr/bin/env python3
"""ledger_snapshot.py — PreCompact: chụp mọi thứ còn mở ra pack/<vòng>/OPEN.md trước khi gấp.

Không chặn. Trạng thái ở đây là bản rút gọn (đơn vị chưa có biên lai GIU còn hiệu lực, nợ mở),
đủ để sống qua compact; trạng thái đầy đủ do `shield gate` tính.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def receipts_of_round(root: Path, rnd: int) -> list[dict]:
    """Mọi biên lai trong receipts/<vòng>/*.jsonl.
    vd: 2 file, 3 dòng hợp lệ → list 3 dict
    """
    d = C.state_dir(root) / "receipts" / str(rnd)
    out: list[dict] = []
    if not d.exists():
        return out
    for f in sorted(d.glob("*.jsonl")):
        for ln in f.read_text(encoding="utf-8").splitlines():
            try:
                out.append(json.loads(ln))
            except Exception:
                continue
    return out


def open_debts(root: Path) -> list[dict]:
    """Nợ còn mở từ debt.jsonl: open chưa close, kèm số lần dời.
    vd: open D-07, move D-07 → [{"id":"D-07","moves":1,...}]
    """
    p = C.state_dir(root) / "debt.jsonl"
    state: dict[str, dict] = {}
    if not p.exists():
        return []
    for ln in p.read_text(encoding="utf-8").splitlines():
        try:
            e = json.loads(ln)
        except Exception:
            continue
        i = str(e.get("id"))
        op = e.get("op")
        if op == "open":
            state[i] = {**e, "moves": 0}
        elif op == "move" and i in state:
            state[i]["moves"] += 1
            state[i]["target"] = e.get("target", state[i].get("target"))
        elif op == "close":
            state.pop(i, None)
    return list(state.values())


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    if root is None:
        C.allow()
    rnd = C.current_round(root)
    held = {r.get("unit") for r in receipts_of_round(root, rnd) if r.get("verdict") == "GIU"}
    refuted = {r.get("unit") for r in receipts_of_round(root, rnd) if r.get("verdict") == "BAC"}
    lines = [f"# OPEN — vòng {rnd} (chụp trước compact {C.now_iso()})", "",
             "> Bản rút gọn, không thay `shield gate`. Mọi dòng dưới đây còn mở, compact không được xoá.", "",
             "## Đơn vị chưa có biên lai GIU"]
    for u in C.units(root):
        uid = u.get("id")
        if uid in held and uid not in refuted:
            continue
        tag = "BỊ BÁC" if uid in refuted else "chưa có"
        lines.append(f"- {uid} [{u.get('type')}] {u.get('title', '')} — {tag}; lệnh: `{u.get('receipt_cmd', '')}`")
    lines += ["", "## Nợ mở"]
    for d in open_debts(root):
        lines.append(f"- {d.get('id')} → {d.get('unit')} · sinh vòng {d.get('round')} · đích {d.get('target')} · dời {d.get('moves')} lần")
    (C.pack_dir(root, rnd) / "OPEN.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    C.log_fire(root, "ledger_snapshot", "allow", f"OPEN.md {len(lines)} dòng", payload)
    C.allow()


if __name__ == "__main__":
    main()

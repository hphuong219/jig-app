#!/usr/bin/env python3
"""receipt_check.py — SubagentStop: khẳng định của lăng kính vừa dừng phải đủ schema và đủ phủ.

Lens lấy từ env SHIELD_LENS, từ `agent_type` trong payload (tên agent tuỳ biến, theo tài liệu hook
SubagentStop của Claude Code), không thì mọi file claims của vòng đã đổi
trong phiên. Thiếu đơn vị lens phải phủ, hoặc dòng sai schema → trả agent về làm tiếp.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

KINDS = {"DO", "DOC", "SUY"}
VERDICTS = {"GIU", "BAC", "CHUA_RO"}
BY_RE = re.compile(r"^(agent:[^@\s]+@\S+|nguoi:\S+)$")
LOC_RE = re.compile(r"^.+:\d+(-\d+)?$")


def validate_claim(obj: dict, unit_map: dict, lens_id: str) -> list[str]:
    """Lỗi schema của một khẳng định theo SPEC §4; [] là hợp lệ.
    vd: thiếu reproduce ở kind DO → ["thiếu reproduce"]
    """
    errs: list[str] = []
    u = obj.get("unit")
    if u not in unit_map:
        errs.append(f"unit `{u}` không có trong units.toml")
    if not str(obj.get("claim") or "").strip():
        errs.append("thiếu claim")
    kind = obj.get("kind")
    if kind not in KINDS:
        errs.append(f"kind `{kind}` không hợp lệ")
    verdict = obj.get("verdict")
    if verdict not in VERDICTS:
        errs.append(f"verdict `{verdict}` không hợp lệ")
    if obj.get("lens") != lens_id:
        errs.append(f"lens `{obj.get('lens')}` không khớp file `{lens_id}`")
    if kind in {"DO", "DOC"} and not str(obj.get("reproduce") or "").strip():
        errs.append("thiếu reproduce")
    if kind == "DOC":
        loc = str(obj.get("loc") or "")
        if not LOC_RE.match(loc):
            errs.append("DOC cần loc dạng path:line")
        if not str(obj.get("quote") or "").strip():
            errs.append("DOC cần quote")
    if kind == "DO" and not str(obj.get("evidence") or "").strip():
        errs.append("DO cần evidence")
    if not BY_RE.match(str(obj.get("by") or "")):
        errs.append("by phải là agent:<tên>@<run> hoặc nguoi:<tên>")
    if not str(obj.get("snapshot") or "").strip():
        errs.append("thiếu snapshot")
    if u in unit_map and unit_map[u].get("type") in {"AD", "L"} and not str(obj.get("falsifier_tried") or "").strip():
        errs.append("đơn vị AD/L cần falsifier_tried")
    if verdict == "CHUA_RO" and not str(obj.get("chuaro_reason") or "").strip():
        errs.append("CHUA_RO cần chuaro_reason là đường dẫn log máy")
    return errs


def check_file(path: Path, lens: dict, unit_map: dict, rnd: int) -> list[str]:
    """Kiểm một file claims: schema từng dòng + độ phủ theo lens.covers.
    vd: lens covers ["AD"], units có AD-7 nhưng file trống → ["lens state thiếu: AD-7"]
    """
    problems: list[str] = []
    seen: set[str] = set()
    if path.exists():
        for i, ln in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not ln.strip():
                continue
            try:
                obj = json.loads(ln)
            except json.JSONDecodeError:
                problems.append(f"{path.name}:{i}: không phải JSON")
                continue
            errs = validate_claim(obj, unit_map, lens["id"])
            if errs:
                problems.append(f"{path.name}:{i}: " + "; ".join(errs))
            else:
                seen.add(obj["unit"])
    covers = set(lens.get("covers") or [])
    if not covers and not seen and not problems:
        problems.append(f"lens `{lens['id']}` (săn) không nộp khẳng định nào: không tìm thấy gì cũng là một khẳng định GIU kèm phạm vi đã soi")
    if covers:
        need = [u["id"] for u in unit_map.values()
                if u.get("type") in covers and int(u.get("round_born", 1)) <= rnd and not u.get("candidate")]
        missing = [u for u in need if u not in seen]
        if missing:
            problems.append(f"lens `{lens['id']}` thiếu khẳng định cho: {', '.join(missing)} "
                            "(kể cả dòng GIU sạch có loc)")
    return problems


def pick_lenses(root: Path, payload: dict, rnd: int, all_lenses: list[dict]) -> list[dict]:
    """Lens cần kiểm: SHIELD_LENS, tên agent trong payload, hoặc file claims đổi trong phiên.
    vd: SHIELD_LENS=state → [lens state]
    """
    lid = os.environ.get("SHIELD_LENS")
    if lid:
        return [l for l in all_lenses if l.get("id") == lid]
    name = next((str(payload.get(k)) for k in ("agent_name", "agent_type", "subagent_type") if payload.get(k)), None)
    if name:
        hit = [l for l in all_lenses if l.get("agent") == name or l.get("id") == name]
        # Biết tên mà không phải lăng kính (chủ màn, Explore…) thì không có claims để kiểm. Trước đây rơi xuống
        # nhánh dưới với start=0 khi phiên chưa ghi log, nên mọi tệp claims cũ của vòng bị kiểm và chặn agent.
        return hit
    cdir = C.state_dir(root) / "claims" / str(rnd)
    if not cdir.exists():
        return []
    log = C.read_log(root)
    sid = payload.get("session_id")
    start = min((e.get("t", 0) for e in log if e.get("session") == sid), default=0)
    out = []
    for l in all_lenses:
        f = cdir / f"{l.get('id')}.jsonl"
        if f.exists() and f.stat().st_mtime >= start:
            out.append(l)
    return out


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    if root is None or payload.get("stop_hook_active"):
        C.allow()
    rnd = C.current_round(root)
    all_lenses = C.lenses(root)
    unit_map = {u["id"]: u for u in C.units(root) if u.get("id")}
    problems: list[str] = []
    for lens in pick_lenses(root, payload, rnd, all_lenses):
        f = C.state_dir(root) / "claims" / str(rnd) / f"{lens['id']}.jsonl"
        problems += check_file(f, lens, unit_map, rnd)
    if problems:
        reason = "Khẳng định chưa đạt, làm tiếp rồi mới dừng:\n- " + "\n- ".join(problems[:20])
        C.log_fire(root, "receipt_check", "block", f"{len(problems)} vấn đề", payload)
        C.block_json(reason)
    C.log_fire(root, "receipt_check", "allow", "đủ schema và độ phủ", payload)
    C.allow()


if __name__ == "__main__":
    main()

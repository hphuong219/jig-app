#!/usr/bin/env python3
"""gia.py — giá năng lực: thu hoạch dòng tự khai của mọi công cụ thành MỘT chỉ mục.

Lý do tồn tại: 22/9/2026 factory-agent quên `twins.py` (đúng bộ dò cho lớp lỗi «vá một chỗ,
quên chỗ song song») trong khi nhớ đủ 19 vai shield-* — biến duy nhất khác nhau là 19 vai CÓ bảng
tra trong memory, 16 bộ dò thì không. Chỉ mục thay cho ký ức, và sinh từ docstring nên không cũ.

vd: gia.py                       → viết GIA.md
    gia.py --tra "song sinh"     → công cụ nào khớp triệu chứng
    gia.py --json                → cho máy khác dùng
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

GOC = Path(__file__).resolve().parents[2]
MEM = Path.home() / ".claude/projects" / str(Path.home() / "projects/phuonglh/factory-agent").replace("/", "-") / "memory"


def _khai_py(p: Path) -> tuple[str, str]:
    """(dòng đầu docstring, TOÀN văn docstring) — tra trên toàn văn, hiện dòng đầu."""
    t = p.read_text(errors="ignore")
    m = re.search(r'"""(.*?)"""', t, re.S)
    if not m:
        return "", ""
    tho = m.group(1)
    dong1 = next((l.strip() for l in tho.splitlines() if l.strip()), "")
    return dong1, re.sub(r"\s+", " ", tho).strip()


def _khai_md(p: Path) -> tuple[str, str]:
    """(name, description) trong frontmatter YAML đơn giản."""
    t = p.read_text(errors="ignore")
    if not t.startswith("---"):
        return p.stem, ""
    fm = t.split("---", 2)[1]
    ten = re.search(r"^name:\s*(.+)$", fm, re.M)
    mo = re.search(r"^description:\s*(.+?)(?=\n\w+:|\Z)", fm, re.M | re.S)
    d = (mo.group(1) if mo else "").strip().strip('"').replace("\n", " ")
    return (ten.group(1).strip() if ten else p.stem), re.sub(r"\s+", " ", d)


def _khai_dau(p: Path) -> tuple[str, str]:
    """(dòng đầu, TOÀN khối chú thích mở đầu) của .mjs/.sh/.sql — `// …`, `# …`, `-- …`."""
    khoi = []
    for ln in p.read_text(errors="ignore").splitlines()[:12]:
        m = re.match(r"^\s*(?://|#|--)\s*(.*)$", ln)
        if m is None:
            if khoi:
                break
            continue
        if m.group(1).startswith("!"):
            continue
        khoi.append(m.group(1).strip())
    if not khoi:
        return "", ""
    return khoi[0], re.sub(r"\s+", " ", " ".join(khoi)).strip()


def thu_hoach() -> list[dict]:
    ra: list[dict] = []
    def add(loai, ten, mo, p, day=None):
        ra.append({"loai": loai, "ten": ten, "mo_ta": mo, "khai_day": day or mo,
                   "duong_dan": str(p.relative_to(GOC)) if GOC in p.parents else str(p)})
    for p in sorted(GOC.glob(".claude/agents/*.md")):
        ten, mo = _khai_md(p)
        add("vai", ten, mo, p)
    for p in sorted(GOC.glob(".claude/commands/*.md")):
        ten, mo = _khai_md(p)
        add("lệnh", "/" + p.stem, mo, p)
    for p in sorted(GOC.glob(".claude/skills/*/SKILL.md")):
        ten, mo = _khai_md(p)
        add("skill", ten or p.parent.name, mo, p)
    for p in sorted(GOC.glob("shield/fitness/*.py")):
        if p.name in {"_common.py", "run.py"}:
            continue
        mo, day = _khai_py(p)
        add("phép cấu trúc", p.stem, mo, p, day)
    for p in sorted(GOC.glob("shield/catalog/*/detect.py")):
        mo, day = _khai_py(p)
        add("bộ dò", p.parent.name, mo, p, day)
    for p in sorted(GOC.glob("shield/phep-do/*")):
        if p.suffix in {".mjs", ".py", ".sh", ".sql"}:
            if p.suffix == ".py":
                mo, day = _khai_py(p)
            else:
                mo, day = _khai_dau(p)
            add("phép đo", p.stem, mo, p, day)
    if MEM.is_dir():
        for p in sorted(MEM.glob("*.md")):
            if p.name == "MEMORY.md":
                continue
            ten, mo = _khai_md(p)
            add("sổ", ten, mo, p)
    return ra


def _pheo(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def tra(muc: list[dict], tu: str) -> list[dict]:
    k = _pheo(tu)
    return [m for m in muc if k in _pheo(m["ten"] + " " + m.get("khai_day", m["mo_ta"]))]


def viet(muc: list[dict]) -> str:
    d = ["# GIA — giá năng lực factory-agent", "",
         "> Sinh bằng `python3 shield/scripts/gia.py`. **Không sửa tay.** Mô tả lấy từ dòng tự khai của",
         "> chính công cụ, nên bảng này không bao giờ cũ. Tra bằng triệu chứng:",
         "> `python3 shield/scripts/gia.py --tra \"song sinh\"`", ""]
    for loai in ["phép đo", "phép cấu trúc", "bộ dò", "vai", "lệnh", "skill", "sổ"]:
        hang = [m for m in muc if m["loai"] == loai]
        if not hang:
            continue
        d += [f"## {loai} ({len(hang)})", "", "| tên | dùng khi | đường dẫn |", "|---|---|---|"]
        for m in hang:
            mo = m["mo_ta"][:150] + ("…" if len(m["mo_ta"]) > 150 else "")
            d.append(f"| `{m['ten']}` | {mo.replace('|', '¦')} | `{m['duong_dan']}` |")
        d.append("")
    d += [f"_Tổng: {len(muc)} năng lực._"]
    return "\n".join(d) + "\n"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--tra")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    muc = thu_hoach()
    if a.tra:
        kq = tra(muc, a.tra)
        if a.json:
            print(json.dumps(kq, ensure_ascii=False, indent=2))
        else:
            for m in kq:
                print(f"[{m['loai']}] {m['ten']}\n    {m['mo_ta'][:160]}\n    {m['duong_dan']}")
            print(f"— {len(kq)}/{len(muc)} khớp «{a.tra}»")
        sys.exit(0 if kq else 1)
    if a.json:
        print(json.dumps(muc, ensure_ascii=False, indent=2))
    else:
        (GOC / "GIA.md").write_text(viet(muc))
        print(f"→ GIA.md · {len(muc)} năng lực")

#!/usr/bin/env python3
"""guard_twin.py — PreToolUse Write|Edit: file có bản song sinh thì phải sửa cả hai trong vòng.

Song sinh = cùng đuôi đường dẫn (3 thành phần cuối), ≥95% dòng giống. Cho qua khi bản kia đã
nằm trong pack/<vòng>/TOUCHED.md, hoặc có dòng quyết định `twin` nhắc tới nó. Chống khuôn K1.
"""
from __future__ import annotations

import difflib
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

THRESHOLD = 0.95
MAX_BYTES = 200_000


def similarity(a: Path, b: Path) -> float:
    """Tỉ lệ dòng giống giữa hai file theo difflib.
    vd: hai file khác 2/100 dòng → ~0.98
    """
    try:
        la = a.read_text(encoding="utf-8", errors="ignore").splitlines()
        lb = b.read_text(encoding="utf-8", errors="ignore").splitlines()
    except Exception:
        return 0.0
    if not la or not lb:
        return 0.0
    return difflib.SequenceMatcher(None, la, lb, autojunk=False).ratio()


def twins_via_fitness(root: Path, rel: str) -> list[str] | None:
    """Hỏi fitness/twins.py --json nếu có; trả list path song sinh hoặc None khi không có script.
    vd: [{"a":"x/consumer.go","b":"y/consumer.go","similarity":0.98}] → ["y/consumer.go"]
    """
    script = C.fitness_script(root, "twins.py")
    if script is None:
        return None
    try:
        # Hợp đồng twins.py: root positional, --for <file>, --json → {"findings":[{"data":{a,b,ratio}}]}
        r = subprocess.run([sys.executable, str(script), str(root), "--json", "--for", rel,
                            "--threshold", str(THRESHOLD)],
                           capture_output=True, text=True, timeout=120, cwd=str(root))
        doc = json.loads(r.stdout or "{}")
    except Exception:
        return None
    pairs = doc.get("findings", doc) if isinstance(doc, dict) else doc
    out = []
    for f in pairs or []:
        p = f.get("data") or f
        a, b = p.get("a"), p.get("b")
        if float(p.get("ratio", p.get("similarity", 0)) or 0) < THRESHOLD:
            continue
        if a == rel:
            out.append(b)
        elif b == rel:
            out.append(a)
    return out


def twins_local(root: Path, rel: str) -> list[str]:
    """Tự dò: file khác cùng 3 thành phần cuối đường dẫn, similarity ≥ ngưỡng.
    vd: srcroot/boundaries/a/adapter/kafka/consumer.go ↔ .../b/adapter/kafka/consumer.go
    """
    me = root / rel
    if not me.exists() or me.stat().st_size > MAX_BYTES:
        return []
    parts = Path(rel).parts
    tail = Path(*parts[-3:]) if len(parts) >= 3 else Path(rel)
    out = []
    for cand in root.rglob(tail.name):
        if not cand.is_file() or cand.resolve() == me.resolve():
            continue
        if any(s in cand.relative_to(root).parts for s in C.SKIP_DIRS):
            continue
        crel = cand.relative_to(root).as_posix()
        if not crel.endswith(tail.as_posix()):
            continue
        if cand.stat().st_size > MAX_BYTES:
            continue
        if similarity(me, cand) >= THRESHOLD:
            out.append(crel)
    return out


def has_decision(root: Path, rnd: int, rel: str, twin: str) -> bool:
    """Có dòng quyết định twin cho cặp này chưa (DECISIONS.md của context hoặc pack).
    vd: dòng "twin: consumer.go giữ khác nhau vì ..." → True
    """
    for p in (root / "context" / "DECISIONS.md", C.state_dir(root) / "pack" / str(rnd) / "DECISIONS.md"):
        if not p.exists():
            continue
        for ln in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            if "twin" in ln.lower() and (twin in ln or rel in ln or Path(twin).name in ln):
                return True
    return False


def main() -> None:
    payload = C.read_payload()
    root = C.find_root(payload)
    ti = payload.get("tool_input") or {}
    fp = str(ti.get("file_path") or "")
    if root is None or not fp:
        C.allow()
    rel = C.rel_path(root, fp)
    if not C.is_code(rel) or rel.startswith(".shield/"):
        C.log_fire(root, "guard_twin", "allow", "không phải file mã", payload)
        C.allow()
    rnd = C.current_round(root)
    # fitness chỉ so giữa module có go.mod/package.json; dò cục bộ bọc thêm để không bỏ sót.
    tw = sorted(set(twins_via_fitness(root, rel) or []) | set(twins_local(root, rel)))
    if not tw:
        C.log_fire(root, "guard_twin", "allow", "không có song sinh", payload)
        C.allow()
    if C.spike_active(root):
        C.log_fire(root, "guard_twin", "allow", f"spike:{C.spike_active(root)} nhắc song sinh {','.join(tw)}", payload)
        print(f"[spike] {rel} có bản song sinh: {', '.join(tw)}. Không chặn trong spike.", file=sys.stderr)
        C.allow()
    touched = C.touched_set(root, rnd)
    pending = [t for t in tw if t not in touched and not has_decision(root, rnd, rel, t)]
    if not pending:
        C.log_fire(root, "guard_twin", "allow", f"song sinh đã chạm: {','.join(tw)}", payload)
        C.allow()
    C.log_fire(root, "guard_twin", "block", f"{rel} ↔ {','.join(pending)}", payload)
    C.block([f"TWIN: {rel} có bản song sinh ≥95% giống ở: {', '.join(pending)}",
             "Sửa cả hai trong vòng này (bản kia phải xuất hiện trong pack/TOUCHED.md trước),",
             f"hoặc ghi một dòng quyết định chứa chữ `twin` và `{pending[0]}` vào context/DECISIONS.md."])


if __name__ == "__main__":
    main()

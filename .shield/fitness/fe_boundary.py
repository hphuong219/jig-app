#!/usr/bin/env python3
"""FIT-fe-boundary — app React không có ErrorBoundary hay error.tsx: một lỗi render làm trắng cả trang.

Review vòng 4 §7.2: admin-console-web 0 ErrorBoundary; marketplace-web có app/error.tsx.
vd: package.json có "react" nhưng src/ không có ErrorBoundary và không có error.tsx → phát hiện
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from _common import Finding, read, rel, run  # noqa: E402


def check(root: Path, args) -> list[Finding]:
    out: list[Finding] = []
    for pj in root.rglob("package.json"):
        if "node_modules" in pj.parts:
            continue
        try:
            d = json.loads(read(pj))
        except Exception:
            continue
        deps = {**(d.get("dependencies") or {}), **(d.get("devDependencies") or {})}
        if "react" not in deps:
            continue
        app = pj.parent
        src = app / "src" if (app / "src").is_dir() else app
        has_boundary = any(re.search(r"\bErrorBoundary\b|componentDidCatch|getDerivedStateFromError", read(p))
                           for p in src.rglob("*.tsx") if "node_modules" not in p.parts)
        has_error_route = any(p.name in ("error.tsx", "error.js", "global-error.tsx") for p in src.rglob("*") if "node_modules" not in p.parts)
        if not has_boundary and not has_error_route:
            out.append(Finding(rel(root, pj), 1, "app React không có ErrorBoundary hay error.tsx: lỗi render làm trắng cả trang", {"kind": "no-boundary"}))
    return out


if __name__ == "__main__":
    run(check, {"id": "FIT-fe-boundary", "title": "app React không có ErrorBoundary",
                "fix": "bọc router bằng ErrorBoundary hoặc thêm error.tsx; khuôn lỗi phải nói được lỗi gì và thử lại"})

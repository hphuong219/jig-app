#!/usr/bin/env python3
"""FIT-tests-honest — test xanh vô điều kiện: target test không thể đỏ.

Review vòng 4 §8.8: 5/8 target `make test` xanh vô điều kiện. Bốn dạng:
  (a) package.json "test" có --passWithNoTests, echo, true
  (b) Makefile target test là @true / echo / exit 0
  (c) module có target test nhưng 0 file test
  (d) file _test.go không có một lời gọi assert nào (t.Error, t.Fatal, require., assert.)
vd: "test": "vitest run --passWithNoTests" → phát hiện
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from _common import Finding, modules, read, rel, run  # noqa: E402

ASSERT_RE = re.compile(r"\bt\.(Error|Errorf|Fatal|Fatalf|Fail|FailNow)\b|\brequire\.|\bassert\.|\bexpect\(")
FAKE_RECIPE = re.compile(r"^\s*@?(true|echo\b|exit\s+0)")

# Thư mục KHÔNG phải mã sản phẩm — bộ chấm không được chấm chúng.
#
# `node_modules` và `vendor` là thư viện người khác viết. `.shield` là chính bộ kiểm chứng: đặt một
# `package.json` vào `.shield/kich-ban/` (để chạy kịch bản trình duyệt) là lập tức thành «phát hiện»
# thứ ba của bộ chấm, tức bộ chấm tự chấm đồ nghề của mình.
BO_QUA = {"node_modules", "vendor", ".shield", ".git"}


def bo_qua(p: Path) -> bool:
    return bool(BO_QUA & set(p.parts))


def check(root: Path, args) -> list[Finding]:
    out: list[Finding] = []
    for pj in root.rglob("package.json"):
        if bo_qua(pj):
            continue
        try:
            scripts = json.loads(read(pj)).get("scripts", {}) or {}
        except Exception:
            continue
        t = str(scripts.get("test", ""))
        if re.search(r"--passWithNoTests|^\s*(echo|true)\b", t):
            out.append(Finding(rel(root, pj), 1, f"script test xanh vô điều kiện: {t}", {"kind": "package.json"}))
    for mk in root.rglob("Makefile"):
        if bo_qua(mk):
            continue
        lines = read(mk).splitlines()
        for i, l in enumerate(lines):
            if re.match(r"^test:", l):
                recipe = [x for x in lines[i + 1:i + 4] if x.startswith("\t")]
                if recipe and all(FAKE_RECIPE.match(x.lstrip("\t")) for x in recipe):
                    out.append(Finding(rel(root, mk), i + 1, "target test là true/echo/exit 0", {"kind": "makefile"}))
                break
    for d, meta in modules(root).items():
        has_target = (d / "Makefile").exists() and re.search(r"^test:", read(d / "Makefile"), re.M)
        if not has_target:
            continue
        tests = [p for p in d.rglob("*") if p.is_file() and not bo_qua(p)
                 and re.search(r"(_test\.go|\.(spec|test)\.[jt]sx?|Test\.java|test_.*\.py)$", p.name)]
        if not tests:
            out.append(Finding(rel(root, d / "Makefile"), 1, "có target test nhưng 0 file test: go test ./... xanh vì không có gì để chạy", {"kind": "no-tests"}))
    for p in root.rglob("*_test.go"):
        if bo_qua(p):
            continue
        txt = read(p)
        if "func Test" in txt and not ASSERT_RE.search(txt):
            out.append(Finding(rel(root, p), 1, "file test không có một assert nào: không thể đỏ", {"kind": "no-assert"}))
    return out


if __name__ == "__main__":
    run(check, {"id": "FIT-tests-honest", "title": "test xanh vô điều kiện",
                "fix": "bỏ --passWithNoTests, target test phải chạy test thật, file test phải có assert; module chưa có test thì ghi là nợ có tên"})

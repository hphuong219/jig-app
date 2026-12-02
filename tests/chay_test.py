"""FR-215: chạy test theo màn.

  python3 tests/chay_test.py --man <màn>   (make test-man MAN=<màn>) test của màn (man/<màn>/tests/TESTS) và test hợp đồng của mọi nguon/<nguồn>
                                            mà man/<màn>/cau nạp (nguon/<nguồn>/TESTS)
  python3 tests/chay_test.py --doi         (make test-doi) suy màn bị chạm từ git diff (so với HEAD, kể cả tệp mới chưa add):
                                            man/<màn>/ → test của màn đó; ui/, nguon/, cau/ lõi, shell.html, app/, tệp gốc → test của mọi màn
                                            và tests/LOI; tests/<tệp> → test của màn có tệp đó; docs/, *.md, .shield/, .sas-jig/ → không chạy gì
  python3 tests/chay_test.py --in ...       chỉ in danh sách sẽ chạy, không chạy

Mỗi dòng của tệp danh sách: đường tệp test (từ gốc cfm-devops-console), có thể kèm tham số; # là chú thích.
Test .py chạy lần lượt bằng python3, test .test.cjs gom một lần node --test. Thoát 1 khi có test đỏ.
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

G = Path(os.environ.get("GOC") or Path(__file__).resolve().parent.parent)
sys.path.append(str(G / "tests"))  # cuối danh sách: tests/to_chuc.py không được che to_chuc.py gốc
from ranh_gioi import SCREENS, read_list  # noqa: E402

NO_TESTS = ("docs/", ".shield/", ".sas-jig/", ".bmv/", "tests/mau/")


def screen_list(s: str) -> list[str]:
    return read_list(G / "man" / s / "tests" / "TESTS")


def sources_of(s: str) -> list[str]:
    """nguon/<nguồn> mà man/<s>/cau nạp."""
    found = set()
    for p in (G / "man" / s / "cau").rglob("*.py"):
        found |= set(re.findall(r"^\s*(?:from|import)\s+nguon[.](\w+)", p.read_text(encoding="utf-8"), re.M))
        found |= set(re.findall(r"^\s*from\s+nguon\s+import\s+(\w+)", p.read_text(encoding="utf-8"), re.M))
    return sorted(found)


def source_list(src: str) -> list[str]:
    f = G / "nguon" / src / "TESTS"
    return read_list(f) if f.exists() else []


def for_screen(s: str) -> list[str]:
    out = screen_list(s)
    for src in sources_of(s):
        out += source_list(src)
    return out


def everything() -> list[str]:
    out = read_list(G / "tests" / "LOI")
    for s in SCREENS:
        out += for_screen(s)
    return out


def changed() -> list[str]:
    def git(*a):
        return subprocess.run(["git", *a], cwd=G, capture_output=True, text=True, check=True).stdout.split("\n")
    files = git("diff", "--name-only", "--relative", "HEAD") + git("ls-files", "--others", "--exclude-standard")
    return sorted({f for f in files if f})


def from_diff(files: list[str]) -> tuple[list[str], list[str]]:
    """(lệnh test, lý do)."""
    out, why = [], []
    owners = {s: screen_list(s) for s in SCREENS}
    for f in files:
        if f.startswith(NO_TESTS) or f.endswith(".md"):
            continue
        m = re.match(r"man/([a-z]+)/", f)
        if m and m.group(1) in SCREENS:
            if not f.endswith("ranh_gioi_no.json"):
                out += for_screen(m.group(1))
                why.append(f"{f} → màn {m.group(1)}")
            continue
        if f.startswith("tests/") and not f.endswith(("chay_test.py", "ranh_gioi.py", "ranh_gioi_loi.py", "LOI")):
            hit = [s for s, ls in owners.items() if any(x.split()[0] == f for x in ls)]
            core = [x for x in read_list(G / "tests" / "LOI") if x.split()[0] == f]
            for s in hit:
                out += for_screen(s)
            out += core
            if hit or core:
                why.append(f"{f} → {', '.join(hit) or 'lõi'}")
                continue
            if not f.endswith((".py", ".cjs", ".js")):
                continue
        why.append(f"{f} → mọi màn (phần chung)")
        return everything(), why
    return out, why


def dedupe(xs: list[str]) -> list[str]:
    seen, out = set(), []
    for x in xs:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def run(lines: list[str]) -> int:
    py = [x for x in lines if x.split()[0].endswith(".py")]
    js = [x.split()[0] for x in lines if x.split()[0].endswith(".test.cjs")]
    hong = []
    for x in py:
        print(f"\n$ python3 {x}", flush=True)
        if subprocess.run([sys.executable, *x.split()], cwd=G).returncode:
            hong.append(x)
    if js:
        print(f"\n$ node --test {' '.join(js)}", flush=True)
        if subprocess.run(["node", "--test", *js], cwd=G).returncode:
            hong.append("node --test (" + str(len(js)) + " tệp)")
    print(f"\n{'✗' if hong else '✓'} {len(py)} test Python, {len(js)} tệp node:test" + (": đỏ " + "; ".join(hong) if hong else ", xanh"))
    return 1 if hong else 0


def main() -> int:
    a = sys.argv[1:]
    only_print = "--in" in a
    if "--man" in a:
        s = a[a.index("--man") + 1] if a.index("--man") + 1 < len(a) else ""
        if s not in SCREENS:
            print(f"MAN phải là một trong: {' '.join(SCREENS)}", file=sys.stderr)
            return 2
        lines = for_screen(s)
        print(f"màn {s}: man/{s}/tests/TESTS" + "".join(f" + nguon/{x}/TESTS" for x in sources_of(s) if source_list(x)))
    elif "--doi" in a:
        lines, why = from_diff(changed())
        print("\n".join(why) or "không có tệp mã nào đổi so với HEAD")
    else:
        print(__doc__)
        return 2
    lines = dedupe(lines)
    if only_print:
        print("\n".join(lines))
        return 0
    return run(lines) if lines else 0


if __name__ == "__main__":
    sys.exit(main())

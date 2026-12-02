"""FR-215, AC-313: máy kiểm ranh giới giữa các màn (`make ranh-gioi`, chạy trong `make check`).

Đỏ khi:
  1. tệp của man/A import, require hay nạp tệp của man/B, hay gọi JIG.<B> của màn khác;
  2. nguon/ hay ui/ import hay nạp tệp của man/;
  3. đường của cầu khai ngoài thư mục màn của nó (cau/core.py giữ đường mang tiền tố của một màn, màn A giữ đường mang tiền tố của màn B,
     tên mới không mang tiền tố của màn, hay một tệp khác ngoài cau/core.py và man/<màn>/cau/__init__.py khai bảng đường), hai màn khai cùng một đường;
  4. CSS của màn có selector không mang tiền tố của màn; JS của màn tạo tên toàn cục khác JIG (JIG.<màn>);
  5. một đường của màn không có trong bảng phạm vi của màn (cau.routes.collect báo RouteError);
  6. danh sách test: tệp test nào `make check` chạy mà không thuộc danh sách nào (man/<màn>/tests/TESTS, nguon/<nguồn>/TESTS, tests/LOI),
     hay danh sách nêu tệp không có.

Mục 4 có nợ của 1.22: selector và tên toàn cục đã có trước khi tách ghi ở man/<màn>/tests/ranh_gioi_no.json. Thêm mới ngoài nợ thì đỏ;
nợ đã gỡ khỏi mã mà còn trong tệp nợ cũng đỏ (chạy `python3 tests/ranh_gioi.py --gon-no` để bỏ dòng thừa; lệnh này không bao giờ thêm nợ).
Nợ chỉ được giảm: màn nào dựng lại theo prototype (FR-167 trở đi) thì mang tiền tố và bỏ nợ của mình.

GOC=<thư mục> chạy trên bản chép (tests/ranh_gioi_loi.py dùng). Không mạng, không ghi gì ngoài tệp nợ khi có --gon-no.
"""

from __future__ import annotations

import ast
import json
import os
import re
import subprocess
import sys
from pathlib import Path

G = Path(os.environ.get("GOC") or Path(__file__).resolve().parent.parent)
SCREENS = ("cho", "jenkins", "git", "argo", "secret", "ssh", "api", "setup")
CSS_PREFIX = {"cho": "ch", "jenkins": "jk", "git": "gl", "argo": "ag", "secret": "sm", "ssh": "sh", "api": "ap", "setup": "st"}  # theo prototype
ALLOWED_GLOBALS = {"JIG"}
FRONT = (".js", ".html", ".css")
loi: list[str] = []


def bad(msg: str) -> None:
    loi.append(msg)


def files(d: Path, exts: tuple[str, ...]) -> list[Path]:
    if not d.is_dir():
        return []
    return sorted(p for p in d.rglob("*") if p.is_file() and p.suffix in exts and "__pycache__" not in p.parts and "vendor" not in p.parts)


def rel(p: Path) -> str:
    return p.relative_to(G).as_posix()


# ---------- 1, 2: nạp chéo ----------

def py_refs(p: Path) -> list[tuple[int, str]]:
    """(dòng, tên module hay chuỗi) mà tệp Python nạp: import, from … import, và chuỗi không phải docstring (import_module, đường tệp)."""
    t = ast.parse(p.read_text(encoding="utf-8"), str(p))
    docs = set()
    for n in ast.walk(t):
        if isinstance(n, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) and n.body and isinstance(n.body[0], ast.Expr) and isinstance(n.body[0].value, ast.Constant):
            docs.add(id(n.body[0].value))
    out = []
    for n in ast.walk(t):
        if isinstance(n, ast.Import):
            out += [(n.lineno, a.name) for a in n.names]
        elif isinstance(n, ast.ImportFrom) and n.module:
            out += [(n.lineno, n.module)] + [(n.lineno, f"{n.module}.{a.name}") for a in n.names]
        elif isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs:
            out.append((n.lineno, n.value))
    return out


COMMENT = re.compile(r"/\*.*?\*/|<!--.*?-->|(?<![:\\'\"`])//[^\n]*", re.S)


def front_text(p: Path) -> str:
    """Mã trang bỏ chú thích, giữ số dòng."""
    return COMMENT.sub(lambda m: "\n" * m.group(0).count("\n"), p.read_text(encoding="utf-8"))


def screen_ref(s: str, others: tuple[str, ...]) -> str | None:
    m = re.search(r"\bman[./](" + "|".join(others) + r")\b", s)
    return m.group(1) if m else None


def check_imports() -> None:
    for a in SCREENS:
        others = tuple(b for b in SCREENS if b != a)
        base = G / "man" / a
        for p in files(base, (".py",)):
            for ln, s in py_refs(p):
                b = screen_ref(s, others)
                if b:
                    bad(f"{rel(p)}:{ln}: màn {a} nạp mã của màn {b} ({s!r}); dữ liệu chung lấy qua nguon/, helper qua ui/ hay cau/ lõi")
        for p in files(base / "trang", FRONT):
            txt = front_text(p)
            for m in re.finditer(r"\bman/(" + "|".join(others) + r")/", txt):
                bad(f"{rel(p)}:{txt.count(chr(10), 0, m.start()) + 1}: màn {a} nạp tệp của màn {m.group(1)}")
            for m in re.finditer(r"\bJIG\.(" + "|".join(others) + r")\b", txt):
                bad(f"{rel(p)}:{txt.count(chr(10), 0, m.start()) + 1}: màn {a} gọi JIG.{m.group(1)} của màn khác")
    for d in ("nguon", "ui"):
        for p in files(G / d, (".py",)):
            for ln, s in py_refs(p):
                if re.match(r"man(\.|$)", s) or re.search(r"\bman/", s):
                    bad(f"{rel(p)}:{ln}: {d}/ không được nạp mã của man/ ({s!r})")
        for p in files(G / d, FRONT):
            txt = front_text(p)
            for m in re.finditer(r"\bman/[a-z]+/", txt):
                bad(f"{rel(p)}:{txt.count(chr(10), 0, m.start()) + 1}: {d}/ không được nạp tệp của man/")


# ---------- 3, 5: đường ----------

ROUTE_LIT = re.compile(r"""\(\s*["'](GET|POST)["']\s*,\s*["'](/[^"']*)["']\s*\)""")


def check_routes() -> None:
    sys.path.insert(0, str(G))
    os.environ.setdefault("PYTHONDONTWRITEBYTECODE", "1")
    try:
        import importlib

        import man

        routes = importlib.import_module("cau.routes")
    except Exception as e:  # RouteError lúc nạp: trùng đường, thiếu phạm vi, bí danh lạ
        bad(f"cau.routes không nạp được: {type(e).__name__}: {e}")
        return
    if tuple(man.SCREENS) != SCREENS:
        bad(f"man.SCREENS {man.SCREENS} khác danh sách tám màn của FR-215 {SCREENS}")
    mods = routes.owners()
    try:
        routes.collect(mods)
    except routes.RouteError as e:
        bad(f"bảng đường: {e}")
    prefixes = {s: tuple(getattr(mods[s], "PREFIX", ())) for s in SCREENS}
    for s in SCREENS:
        if not prefixes[s]:
            bad(f"man/{s}/cau/__init__.py không khai PREFIX")

    def owner_of(path: str) -> str | None:
        for s, ps in prefixes.items():
            if any(path == p or path.startswith(p + "/") for p in ps):
                return s
        return None

    for name, m in mods.items():
        keys = [k[1] for k in getattr(m, "ROUTES", {})] + list(getattr(m, "RAW_POST", {}))
        for path in keys:
            o = owner_of(path)
            if o and o != name:
                where = "cau/core.py" if name == "core" else f"man/{name}/cau"
                bad(f"{where} khai {path}, đường mang tiền tố của màn {o}: khai ở man/{o}/cau/__init__.py")
        for new in getattr(m, "NEW", {}):
            if name != "core" and owner_of(new) != name:
                bad(f"man/{name}/cau: tên mới {new} không mang tiền tố {prefixes[name]} của màn")
    # Bảng đường chỉ khai ở cau/core.py và man/<màn>/cau/__init__.py; server.py không khai đường nào.
    allowed = {G / "cau" / "core.py", *(G / "man" / s / "cau" / "__init__.py" for s in SCREENS)}
    for p in [G / "devops_cau.py", *files(G / "cau", (".py",)), *files(G / "man", (".py",)), *files(G / "nguon", (".py",))]:
        if p in allowed or "tests" in p.relative_to(G).parts:
            continue
        txt = p.read_text(encoding="utf-8")
        m = ROUTE_LIT.search(txt) or re.search(r"^(ROUTES|RAW_POST|SCOPE)\s*=\s*\{", txt, re.M)
        if m:
            bad(f"{rel(p)}:{txt.count(chr(10), 0, m.start()) + 1}: khai đường ngoài cau/core.py và man/<màn>/cau/__init__.py")


# ---------- 4: CSS tiền tố, JS toàn cục ----------

def css_selectors(css: str) -> list[str]:
    """Selector của mọi luật (kể cả trong @media, @supports); bỏ @keyframes, @font-face."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out, i, start, depth, skip = [], 0, 0, 0, -1
    while i < len(css):
        c = css[i]
        if c == "{":
            pre = css[start:i].strip()
            if skip < 0:
                if pre.startswith("@"):
                    if re.match(r"@(-\w+-)?(keyframes|font-face|page|property)", pre):
                        skip = depth
                elif pre:
                    depth_paren, cur = 0, ""
                    for ch in pre:
                        depth_paren += ch == "("
                        depth_paren -= ch == ")"
                        if ch == "," and depth_paren == 0:
                            out.append(cur.strip())
                            cur = ""
                        else:
                            cur += ch
                    out.append(cur.strip())
            depth += 1
            start = i + 1
        elif c == "}":
            depth -= 1
            if depth == skip:
                skip = -1
            start = i + 1
        elif c == ";":
            start = i + 1
        i += 1
    return [" ".join(s.split()) for s in out if s]


def style_blocks(p: Path) -> str:
    t = p.read_text(encoding="utf-8")
    if p.suffix == ".css":
        return t
    # Bỏ chỗ giữ __MIDNIGHT__, __PAGE_CSS__… của khuôn trang (ui/README.md): cầu điền lúc phục vụ, không phải selector của màn.
    return "\n".join(re.sub(r"__[A-Z][A-Z0-9_]*__", "", b) for b in re.findall(r"<style[^>]*>(.*?)</style>", t, re.S))


def script_blocks(p: Path) -> str:
    t = p.read_text(encoding="utf-8")
    if p.suffix == ".js":
        return t
    return "\n".join(m for m in re.findall(r"<script(?![^>]*\bsrc=)(?![^>]*type=[\"']module)[^>]*>(.*?)</script>", t, re.S))


DECL = re.compile(r"^(?:async\s+)?(?:function\*?\s+([A-Za-z_$][\w$]*)|class\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([^=;]+?)\s*(?:=|;|$))", re.M)


MODULE = re.compile(r"^(?:import\s[^\n]*from\s|import\s*['\"{*]|export\s)", re.M)


def js_globals(js: str) -> set[str]:
    """Tên toàn cục mà script thường (không phải module) tạo: khai ở cột 0 (Biome định dạng), window.X =, globalThis.X =.
    FR-169: tệp là ES module (có import, export ở cột 0) thì khai ở cột 0 thuộc module, không phải toàn cục; chỉ đếm window.X =."""
    js = COMMENT.sub("", js)
    names = set()
    if MODULE.search(js):
        names.update(re.findall(r"\b(?:window|globalThis|self)\.([A-Za-z_$][\w$]*)\s*=(?!=)", js))
        return {n for n in names if re.fullmatch(r"[A-Za-z_$][\w$]*", n)}
    for m in DECL.finditer(js):
        if m.group(1) or m.group(2):
            names.add(m.group(1) or m.group(2))
        else:
            names.update(re.findall(r"[A-Za-z_$][\w$]*", re.sub(r":\s*[A-Za-z_$][\w$]*(?=\s*[,}])", "", m.group(3))) if m.group(3)[0] in "{[" else [m.group(3).strip()])
    names.update(re.findall(r"\b(?:window|globalThis|self)\.([A-Za-z_$][\w$]*)\s*=(?!=)", js))
    return {n for n in names if re.fullmatch(r"[A-Za-z_$][\w$]*", n)}


def scan_screen(s: str) -> dict:
    """{"css": ["tệp|selector"...], "global": ["tệp|tên"...]} vi phạm mục 4 của màn s."""
    pre = CSS_PREFIX[s]
    css, glob = set(), set()
    for p in files(G / "man" / s / "trang", (".css", ".html")):
        for sel in css_selectors(style_blocks(p)):
            if not re.search(r"[.#]" + pre + r"-", sel):
                css.add(f"{rel(p)}|{sel}")
    for p in files(G / "man" / s / "trang", (".js", ".html")):
        for n in js_globals(script_blocks(p)):
            if n not in ALLOWED_GLOBALS:
                glob.add(f"{rel(p)}|{n}")
    return {"css": sorted(css), "global": sorted(glob)}


def no_file(s: str) -> Path:
    return G / "man" / s / "tests" / "ranh_gioi_no.json"


def check_prefix(gon: bool) -> dict:
    tong = {"css": 0, "global": 0}
    for s in SCREENS:
        now = scan_screen(s)
        f = no_file(s)
        no = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"css": [], "global": []}
        for k, what in (("css", "selector CSS không mang tiền tố ." + CSS_PREFIX[s] + "-"), ("global", "tên toàn cục khác JIG")):
            moi = sorted(set(now[k]) - set(no.get(k, [])))
            for x in moi:
                tep, ten = x.split("|", 1)
                bad(f"{tep}: {what}: {ten}")
            thua = sorted(set(no.get(k, [])) - set(now[k]))
            if thua and not gon:
                bad(f"{rel(f)}: {len(thua)} nợ {k} đã gỡ khỏi mã mà còn trong tệp nợ (chạy python3 tests/ranh_gioi.py --gon-no), vd {thua[0]}")
            tong[k] += len(set(now[k]) & set(no.get(k, [])))
        if gon and f.exists():
            giu = {k: sorted(set(no.get(k, [])) & set(now[k])) for k in ("css", "global")}
            f.write_text(json.dumps(giu, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return tong


# ---------- 6: danh sách test ----------

def read_list(p: Path) -> list[str]:
    return [ln.split("#", 1)[0].strip() for ln in p.read_text(encoding="utf-8").splitlines() if ln.split("#", 1)[0].strip()]


def lists() -> dict[str, Path]:
    out = {f"man/{s}": G / "man" / s / "tests" / "TESTS" for s in SCREENS}
    out.update({f"nguon/{d.name}": d / "TESTS" for d in sorted((G / "nguon").iterdir()) if d.is_dir() and d.name != "__pycache__"})
    out["tests/LOI"] = G / "tests" / "LOI"
    return out


def check_test_lists() -> None:
    seen: dict[str, list[str]] = {}
    for name, p in lists().items():
        if not p.exists():
            if name.startswith("man/") or name == "tests/LOI":
                bad(f"thiếu {rel(p)}")
            continue
        for line in read_list(p):
            tep = line.split()[0]
            if not (G / tep).is_file():
                bad(f"{rel(p)}: không có tệp {tep}")
            seen.setdefault(tep, []).append(name)
    mk = (G / "Makefile").read_text(encoding="utf-8")
    run = set(re.findall(r"^\tpython3 (tests/[\w./-]+\.py)", mk, re.M))
    run |= {rel(p) for p in (G / "tests").glob("*.test.cjs")}
    run |= {rel(p) for p in (G / "man").glob("*/tests/*.test.cjs")}
    run -= {"tests/ranh_gioi.py", "tests/chay_test.py"}  # máy kiểm và bộ chạy, không phải test
    for t in sorted(run - set(seen)):
        bad(f"{t}: make check chạy mà không thuộc danh sách test nào (man/<màn>/tests/TESTS, nguon/<nguồn>/TESTS hay tests/LOI)")


MA = "AC-313"  # đơn vị chấm trong .shield/units.toml (FR-215)


def main() -> int:
    gon = "--gon-no" in sys.argv
    check_imports()
    check_routes()
    tong = check_prefix(gon)
    check_test_lists()
    for x in loi:
        print("✗", x)
    if loi:
        print(f"{MA} ranh-gioi: {len(loi)} lỗi")
        return 1
    print(f"✓ {MA} ranh-gioi: {len(SCREENS)} màn, không nạp chéo, đường khai đúng màn, mọi test có chủ (nợ 1.22: {tong['css']} selector CSS, {tong['global']} tên toàn cục)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

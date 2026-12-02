#!/usr/bin/env python3
"""envvars.py — biến môi trường code đọc so với deployment/.env.example.

`.env.example` tự khai là "danh sách TÊN biến cho cả hệ" nhưng lệch hai chiều (review-techlead §8.10,
review-architect D8): code đọc WEB_ORIGIN mà example không có; example có SENTRY_DSN mà không code nào đọc.

Tên biến hiếm khi nằm thẳng trong `os.Getenv("...")`. Ba đường vòng phải theo, nếu không cả trăm
biến bị báo oan là "không code Go nào đọc" (đo trên classforme-viper 03b8271, xem catalog/NOTES.md):
  1. hàm bọc có gói: `shared.Getenv("WEB_ORIGIN", mặc_định)`, `shared.MustEnv(log, "KEYCLOAK_URL")`
     → so tên hàm bằng đoạn cuối, không phân biệt hoa thường; tên biến là đối số ĐẦU TIÊN hình dạng ENV
  2. hằng chuỗi cùng package: `const envHost = "DB_HOST"` rồi `os.Getenv(envHost)`
  3. hàm bọc bắc cầu, kể cả khác package: `doc := func(k string) { os.Getenv(k) }` rồi `doc(envHost)`;
     `shareddb.SchemaFromEnv("DB_SCHEMA_INT", …)`, `shared.BasePath("FILE_ASSET_BASE_PATH")`.
     Bắc cầu tới khi không thêm được tên nào nữa, nên bọc nhiều tầng vẫn thấy.

Chiều "code đọc, example thiếu" BỎ QUA tên mà chính `.env.example` đem ra bàn trong chú thích:
`DB_SCHEMA` trần và `KAFKA_BROKERS` (tên cũ) bị cấm khai có chủ ý, code đọc chúng chỉ để báo lỗi cho
người vận hành. Cố ý ghi ra thì không phải trôi dạt. Chiều "example thừa" KHÔNG bỏ qua gì.

vd: code có getenv("WEB_ORIGIN"), example thiếu → vi phạm "code đọc, example thiếu"
    example có POSTHOG_KEY, code không đọc → vi phạm "example thừa" (bỏ qua VITE_/NEXT_PUBLIC_ vì là frontend)
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import SKIP_DIRS, Finding, go_files, modules, read, rel, run  # noqa: E402

BASE_READERS = {"getenv", "lookupenv", "mustenv", "envor", "envint", "envbool", "envduration", "envlist"}
CALL = re.compile(r"\b([A-Za-z_][\w.]*)\s*\(")
# Khai hằng/biến chuỗi: `envHost = "DB_HOST"` (trong khối const), `const envPort = "..."`,
# `envHost string = "..."`, `k := "..."`.
STR_CONST = re.compile(r"^\s*(?:(?:const|var)\s+)?([A-Za-z_]\w*)\s*(?:[A-Za-z_][\w.]*\s*)?:?=\s*\"([^\"]*)\"", re.M)
# Định nghĩa hàm hoặc closure: `func doc(` / `func (r *T) doc(` / `doc := func(`.
FUNC_DEF = re.compile(r"^\s*(?:func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*\(|([A-Za-z_]\w*)\s*:?=\s*func\s*\()", re.M)
ENV_NAME = re.compile(r"^[A-Z][A-Z0-9_]*$")
EXAMPLE_LINE = re.compile(r"^([A-Z][A-Z0-9_]+)=", re.M)
COMMENT_NAME = re.compile(r"^\s*#.*$", re.M)
TEN_HOA = re.compile(r"\b[A-Z][A-Z0-9_]{3,}\b")
FRONTEND_PREFIX = ("VITE_", "NEXT_PUBLIC_")


def khoi(src: str, mo: int) -> str:
    """Đoạn trong cặp ngoặc bắt đầu ở `mo` (chỉ số của `(` hoặc `{`), đếm ngoặc, bỏ qua chuỗi và `//`."""
    mo_c, dong_c = src[mo], {"(": ")", "{": "}"}[src[mo]]
    i, sau = mo + 1, 1
    while i < len(src) and sau:
        c = src[i]
        if c in "\"'`":
            het = src.find(c, i + 1)
            i = len(src) if het < 0 else het + 1
            continue
        if src.startswith("//", i):
            i = src.find("\n", i) + 1 or len(src)
            continue
        sau += (c == mo_c) - (c == dong_c)
        i += 1
    return src[mo + 1:i - 1]


def doi_so(s: str) -> list[str]:
    """Tách đối số ở mức ngoài cùng: `log, "K"` → ['log', '"K"']."""
    out, cur, sau, i = [], "", 0, 0
    while i < len(s):
        c = s[i]
        if c in "\"'`":
            het = s.find(c, i + 1)
            het = len(s) - 1 if het < 0 else het
            cur += s[i:het + 1]
            i = het + 1
            continue
        if c in "([{":
            sau += 1
        elif c in ")]}":
            sau -= 1
        if c == "," and sau == 0:
            out.append(cur.strip())
            cur = ""
        else:
            cur += c
        i += 1
    if cur.strip():
        out.append(cur.strip())
    return out


def la_reader(ten: str, them: set[str]) -> bool:
    """`os.Getenv`, `shared.MustEnv`, `getenv` — so đoạn cuối, không phân biệt hoa thường."""
    duoi = ten.rsplit(".", 1)[-1]
    return duoi.lower() in BASE_READERS or duoi in them or ten in them


def than_ham(src: dict[Path, str]) -> list[tuple[str, str]]:
    """(tên hàm, thân hàm) của mọi func và closure trong kho."""
    out = []
    for s in src.values():
        for mo in FUNC_DEF.finditer(s):
            ten = mo.group(1) or mo.group(2)
            i = s.find("{", mo.end() - 1)
            if ten and i >= 0:
                out.append((ten, khoi(s, i)))
    return out


def readers_bac_cau(src: dict[Path, str]) -> set[str]:
    """Hàm nào có thân đọc env thì chính nó là hàm đọc env; lặp tới điểm bất động cho bọc nhiều tầng."""
    hams, them = than_ham(src), set()
    while True:
        moi = {t for t, b in hams if t not in them and any(la_reader(c.group(1), them) for c in CALL.finditer(b))}
        if not moi:
            return them
        them |= moi


def go_roots(root: Path) -> list[Path]:
    """Module Go của boundaries/bff (như các fitness khác) + mọi go.mod khác dưới srcroot, vd `shared`."""
    ds = set(modules(root))
    for gm in (root / "srcroot").rglob("go.mod"):
        if not (set(gm.parts) & SKIP_DIRS):
            ds.add(gm.parent)
    return sorted(ds)


def ten_bien(args: list[str], hang: dict[str, str]) -> str:
    """Đối số đầu tiên hình dạng tên biến môi trường: chuỗi trần, hoặc hằng chuỗi cùng package."""
    for a in args:
        val = a[1:-1] if len(a) > 1 and a[0] == a[-1] == '"' else hang.get(a, "")
        if val and ENV_NAME.match(val):
            return val
    return ""


def check(root: Path, args) -> list[Finding]:
    example = root / args.example
    if not example.exists():
        return [Finding(args.example, 1, "không có file .env.example để đối chiếu")]
    vd_src = read(example)
    declared = set(EXAMPLE_LINE.findall(vd_src))
    ban_trong_chu_thich = {t for l in COMMENT_NAME.findall(vd_src) for t in TEN_HOA.findall(l)}

    files = sorted({f for d in go_roots(root) for f in go_files(d)})
    src = {f: read(f) for f in files}
    hang: dict[Path, dict[str, str]] = {}  # hằng chuỗi theo package = theo thư mục
    for f in files:
        hang.setdefault(f.parent, {}).update(dict(STR_CONST.findall(src[f])))

    them = readers_bac_cau(src)
    used: dict[str, tuple[str, int]] = {}
    for f in files:
        s = src[f]
        for mo in CALL.finditer(s):
            if not la_reader(mo.group(1), them):
                continue
            ten = ten_bien(doi_so(khoi(s, mo.end() - 1)), hang[f.parent])
            if ten:
                used.setdefault(ten, (rel(root, f), s.count("\n", 0, mo.start()) + 1))

    out = []
    for name, (p, ln) in sorted(used.items()):
        if name not in declared and name not in ban_trong_chu_thich:
            out.append(Finding(p, ln, f"code đọc {name} nhưng {args.example} không khai"))
    ex_lines = {m.group(1): i + 1 for i, l in enumerate(read(example).splitlines()) for m in [EXAMPLE_LINE.match(l)] if m}
    for name in sorted(declared - set(used)):
        if name.startswith(FRONTEND_PREFIX):
            continue
        out.append(Finding(args.example, ex_lines.get(name, 1), f"{args.example} khai {name} nhưng không code Go nào đọc"))
    return out


def extra(ap):
    ap.add_argument("--example", default="deployment/.env.example")


if __name__ == "__main__":
    run(check, {"id": "FIT-envvars", "title": "biến môi trường code so với .env.example",
                "fix": "một nguồn: script sinh .env.example từ code, hoặc kiểm hai chiều trong make check"}, extra)

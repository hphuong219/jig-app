#!/usr/bin/env python3
"""overview.py — phần máy của overview kiến trúc (BMV-PATTERN §1, SPEC §13).

Quét một dự án theo layout `srcroot/{boundaries,bff,web-experiences}/*` và sinh
bảng dữ kiện: module, đồ thị import, route, event, bảng + ràng buộc, env var,
file song sinh, mật độ test, cộng bản nháp đơn vị `units.draft.toml`.

    python3 shield/scripts/overview.py --root _shield-trial/cfm-clean --round 4
    → .shield/pack/4/overview.json · overview.md · units.draft.toml

Chỉ stdlib. Không ghi đè `units.toml`. Không kết luận, chỉ bảng.
"""
from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import sys
from pathlib import Path

SKIP_DIRS = {".git", "node_modules", "vendor", "dist", "build", ".next", "_bmad", ".shield", ".claude"}
GROUPS = ("boundaries", "bff", "web-experiences", "mobile-experiences")


def find_root(arg: str | None) -> Path:
    """Gốc dự án: --root, rồi $SHIELD_ROOT, rồi cwd. vd: None + SHIELD_ROOT=/p → /p."""
    if arg:
        return Path(arg).resolve()
    if os.environ.get("SHIELD_ROOT"):
        return Path(os.environ["SHIELD_ROOT"]).resolve()
    return Path.cwd().resolve()


def walk_files(root: Path, suffixes: tuple[str, ...]) -> list[Path]:
    """Mọi file có đuôi cho trước, bỏ thư mục rác. vd: (".go",) → [.../main.go, ...]"""
    out: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for f in filenames:
            if f.endswith(suffixes):
                out.append(Path(dirpath) / f)
    return sorted(out)


def rel(root: Path, p: Path) -> str:
    return str(p.relative_to(root)).replace(os.sep, "/")


def group_of(relpath: str) -> str:
    """Nhóm target theo đường dẫn. vd: 'srcroot/bff/bff-portal/go.mod' → 'bff'."""
    parts = relpath.split("/")
    for g in GROUPS:
        if g in parts:
            return g
    return "other"


# ---------- modules ----------

def scan_modules(root: Path) -> list[dict]:
    """go.mod + package.json → [{name, path, group, lang}]. vd: → [{'name':'classforme.vn/x','path':'srcroot/boundaries/x',...}]"""
    mods: list[dict] = []
    for gm in walk_files(root, ("go.mod",)):
        first = gm.read_text(errors="ignore").splitlines()[0] if gm.stat().st_size else ""
        m = re.match(r"module\s+(\S+)", first)
        name = m.group(1) if m else gm.parent.name
        mods.append({"name": name, "path": rel(root, gm.parent), "group": group_of(rel(root, gm)), "lang": "go"})
    for pj in walk_files(root, ("package.json",)):
        if "node_modules" in pj.parts:
            continue
        try:
            name = json.loads(pj.read_text(errors="ignore")).get("name") or pj.parent.name
        except Exception:
            name = pj.parent.name
        mods.append({"name": name, "path": rel(root, pj.parent), "group": group_of(rel(root, pj)), "lang": "ts"})
    return mods


def go_files_of(root: Path, mod_path: str) -> list[Path]:
    return [p for p in walk_files(root / mod_path, (".go",))]


# ---------- imports ----------

def parse_imports(text: str) -> list[str]:
    """Import Go trong file. vd: 'import (\\n "fmt"\\n "a/b"\\n)' → ['fmt', 'a/b']"""
    out: list[str] = []
    for block in re.finditer(r"import\s*\((.*?)\)", text, re.S):
        out += re.findall(r'"([^"]+)"', block.group(1))
    out += re.findall(r'^import\s+(?:\w+\s+)?"([^"]+)"', text, re.M)
    return out


def scan_imports(root: Path, mods: list[dict]) -> dict:
    """Đồ thị import giữa module Go + vi phạm xuyên boundary.
    vd: file trong mod A import path của mod B → violations có {from:A, to:B, file}"""
    go_mods = [m for m in mods if m["lang"] == "go"]
    graph: dict[str, set[str]] = {m["name"]: set() for m in go_mods}
    violations: list[dict] = []
    for m in go_mods:
        for f in go_files_of(root, m["path"]):
            for imp in parse_imports(f.read_text(errors="ignore")):
                for other in go_mods:
                    if other["name"] == m["name"]:
                        continue
                    if imp == other["name"] or imp.startswith(other["name"] + "/"):
                        graph[m["name"]].add(other["name"])
                        if m["group"] == "boundaries" and other["group"] == "boundaries":
                            violations.append({"from": m["name"], "to": other["name"], "file": rel(root, f), "import": imp})
    return {"graph": {k: sorted(v) for k, v in graph.items()}, "violations": violations}


# ---------- routes ----------

ROUTE_RE = re.compile(r"\b(\w+)\.(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS|Any)\(\s*\"([^\"]+)\"")
GROUP_RE = re.compile(r"\b(\w+)\s*:?=\s*(\w+)\.Group\(\s*\"([^\"]+)\"")


FUNC_GROUP_RE = re.compile(r"^func\s+(?:\([^)]*\)\s*)?(\w+)\s*\(\s*(\w+)\s+\*echo\.Group\b", re.M)
SLICE_GROUP_RE = re.compile(r"(\w+)\s*:?=\s*\[\]\*echo\.Group\{([^}]*)\}")
LIT_GROUP_RE = re.compile(r"\.Group\(\s*\"([^\"]+)\"")
RANGE_RE = re.compile(r"for\s+\w+\s*,\s*(\w+)\s*:?=\s*range\s+(\w+)")
CALL_LIT_RE = re.compile(r"\b(\w+)\s*\(\s*\w+\.Group\(\s*\"([^\"]+)\"")
CALL_VAR_RE = re.compile(r"\b(\w+)\s*\(\s*(\w+)\s*\)")


def than_ham_go(src: str, mo_ngoac: int) -> tuple[int, int]:
    """(đầu, cuối) của thân hàm tính từ `{` ở `mo_ngoac`, đếm ngoặc, bỏ qua chuỗi và `//`."""
    i, sau = mo_ngoac + 1, 1
    while i < len(src) and sau:
        c = src[i]
        if c in "\"'`":
            het = src.find(c, i + 1)
            i = len(src) if het < 0 else het + 1
            continue
        if src.startswith("//", i):
            i = src.find("\n", i) + 1 or len(src)
            continue
        sau += (c == "{") - (c == "}")
        i += 1
    return mo_ngoac, i


def tien_to_bien(text: str) -> dict[str, list[str]]:
    """Biến giữ `*echo.Group` → các tiền tố CHỮ NGUYÊN VĂN nó mang.

    Ba khuôn: `g := e.Group("/x")`, `gs := []*echo.Group{e.Group("/x")}`, và `for _, g := range gs`.
    Tiền tố ghép từ biến (`e.Group(coSo+"/internal")`) KHÔNG phân giải — bỏ qua chứ không đoán.
    """
    out: dict[str, list[str]] = {}
    for var, parent, p in GROUP_RE.findall(text):
        out[var] = [b + p for b in out.get(parent, [""])]
    for m in SLICE_GROUP_RE.finditer(text):
        lits = LIT_GROUP_RE.findall(m.group(2))
        if lits:
            out[m.group(1)] = lits
    for bien, nguon in RANGE_RE.findall(text):
        if nguon in out:
            out[bien] = out[nguon]
    return out


def scan_routes(root: Path) -> list[dict]:
    """Route Echo + prefix Group. vd: g := e.Group('/internal'); g.GET('/x') → {method:GET, path:'/internal/x'}

    Xử luôn khuôn «đăng ký gián tiếp»: danh sách route nằm trong một hàm nhận `*echo.Group`, rồi được
    gọi với `e.Group("/internal", …)` hoặc với biến duyệt từ một mảng group — khuôn classforme dùng để
    khai MỘT danh sách cho nhiều lối vào. Bản cũ chỉ thấy `g.GET("/deliveries")` với `g` là THAM SỐ nên
    ghi đường `/deliveries`: vừa thiếu đường thật `/internal/deliveries` mà sổ BC khai, vừa bịa ra một
    đường không tồn tại — hai phát hiện sai cho cùng một route.

    Phân giải theo GÓI (thư mục), không theo file. Bản cũ giới hạn «hàm đăng ký và chỗ gọi phải cùng
    file», mà classforme để `func (h *Handler) registerCatalogNoiBo(g *echo.Group)` ở
    `catalog_handler.go` còn lời gọi ở `handler.go`. Hậu quả đo được ở vòng 7: 117 đơn vị C mang
    đường thiếu tiền tố, probe gọi vào 404 và ghi BÁC — 117 lời buộc tội sai cho mã hoàn toàn đúng.
    Gói là ranh giới tự nhiên vì Go chỉ cho gọi hàm không xuất khẩu trong cùng gói.

    Tiền tố của BIẾN vẫn tra theo từng file: hai file cùng gói hay dùng lại tên `g`, gộp bảng biến
    lại là gán nhầm tiền tố của file này cho route của file kia.

    Hàm đăng ký mà không phân giải nổi tiền tố thì route vẫn ghi với tiền tố rỗng: mất route còn tệ
    hơn ghi thiếu tiền tố.
    """
    goi_file: dict[Path, list[Path]] = {}
    for f in walk_files(root, (".go",)):
        if not f.name.endswith("_test.go"):
            goi_file.setdefault(f.parent, []).append(f)

    routes: list[dict] = []
    for _, files in sorted(goi_file.items()):
        text_of = {f: f.read_text(errors="ignore") for f in sorted(files)}
        if not any(".GET(" in t or ".POST(" in t or ".Group(" in t for t in text_of.values()):
            continue
        pfx_of = {f: tien_to_bien(t) for f, t in text_of.items()}

        # Hàm đăng ký: tên → (file, tên tham số group, đầu thân, cuối thân). Cả gói.
        dang_ky: dict[str, tuple[Path, str, int, int]] = {}
        for f, text in text_of.items():
            for m in FUNC_GROUP_RE.finditer(text):
                i = text.find("{", m.end() - 1)
                if i >= 0:
                    dang_ky[m.group(1)] = (f, m.group(2), *than_ham_go(text, i))

        # Lời gọi: tiền tố lấy theo bảng biến của CHÍNH file gọi.
        goi: dict[str, list[str]] = {}
        for f, text in text_of.items():
            for ten, p in CALL_LIT_RE.findall(text):
                if ten in dang_ky:
                    goi.setdefault(ten, []).append(p)
            for ten, bien in CALL_VAR_RE.findall(text):
                if ten in dang_ky and bien in pfx_of[f]:
                    goi.setdefault(ten, []).extend(pfx_of[f][bien])

        for f, text in text_of.items():
            pfx = pfx_of[f]
            trong_ham = [(a, b) for _, (g, _, a, b) in dang_ky.items() if g == f]
            vi_tri = 0
            for i, line in enumerate(text.splitlines(), 1):
                dau_dong, vi_tri = vi_tri, vi_tri + len(line) + 1
                if any(a <= dau_dong < b for a, b in trong_ham):
                    continue          # để vòng dưới gắn tiền tố thật
                for var, method, path in ROUTE_RE.findall(line):
                    routes.append({"method": method, "path": (pfx.get(var, [""])[0]) + path,
                                   "file": f"{rel(root, f)}:{i}"})

        for ten, (f, bien, a, b) in dang_ky.items():
            text = text_of[f]
            than, dong_dau = text[a:b], text.count("\n", 0, a) + 1
            for p in dict.fromkeys(goi.get(ten) or [""]):
                for j, line in enumerate(than.splitlines()):
                    for var, method, path in ROUTE_RE.findall(line):
                        if var == bien:
                            routes.append({"method": method, "path": p + path,
                                           "file": f"{rel(root, f)}:{dong_dau + j}"})
    return routes


def scan_graphql(root: Path) -> list[dict]:
    """Root field GraphQL. vd: 'type Query {\\n me: Me!\\n}' → [{root:'Query', field:'me'}]"""
    fields: list[dict] = []
    for f in walk_files(root, (".graphqls", ".graphql")):
        text = f.read_text(errors="ignore")
        for m in re.finditer(r"type\s+(Query|Mutation)\s*\{(.*?)\n\}", text, re.S):
            for line in m.group(2).splitlines():
                fm = re.match(r"\s*(\w+)\s*[(:]", line)
                if fm:
                    fields.append({"root": m.group(1), "field": fm.group(1), "file": rel(root, f)})
    return fields


# ---------- events ----------

EVENT_CONST_RE = re.compile(r"\b(Event\w+)\s*=\s*\"([A-Za-z0-9_.]+)\"")
CASE_CONST_RE = re.compile(r"case\s+(?:\w+\.)?(Event\w+)\s*[:,]")
CASE_STR_RE = re.compile(r"case\s+\"([A-Za-z0-9_.]+)\"")


def scan_events(root: Path) -> dict:
    """Hằng event ở phía phát + nhánh case ở phía nhận; event không ai nhận.
    vd: const EventX = "X" và không có case EventX / case "X" → orphans có 'X'."""
    consts: dict[str, dict] = {}
    consumed_names: set[str] = set()
    consumed_values: set[str] = set()
    for f in walk_files(root, (".go",)):
        if f.name.endswith("_test.go"):
            continue
        text = f.read_text(errors="ignore")
        for i, line in enumerate(text.splitlines(), 1):
            for name, value in EVENT_CONST_RE.findall(line):
                consts.setdefault(value, {"value": value, "names": set(), "defined_at": []})
                consts[value]["names"].add(name)
                consts[value]["defined_at"].append(f"{rel(root, f)}:{i}")
            consumed_names.update(CASE_CONST_RE.findall(line))
            consumed_values.update(CASE_STR_RE.findall(line))
    events = []
    for value, d in sorted(consts.items()):
        has_consumer = bool(d["names"] & consumed_names) or value in consumed_values
        events.append({"value": value, "names": sorted(d["names"]), "defined_at": d["defined_at"], "has_consumer": has_consumer})
    return {"events": events, "orphans": [e["value"] for e in events if not e["has_consumer"]]}


# ---------- tables ----------

# Nửa `Down` của migration mô tả cách GỠ, không mô tả schema đang chạy. Đọc cả hai nửa thì mỗi
# lượt nắn ràng buộc bị đếm hai lần và cái bị gỡ lại tưởng là cái đang có.
XUONG_RE = re.compile(r"^\s*--\s*(\+goose\s+Down|\+migrate\s+Down|---- *create above)", re.M | re.I)
ALTER_ADD_RE = re.compile(
    r"ALTER TABLE(?:\s+IF EXISTS)?\s+([\w.]+)\s+ADD CONSTRAINT\s+(\w+)\s+"
    r"(CHECK\s*\((.*?)\)\s*(?:NOT VALID)?\s*;|UNIQUE\s*\(([^)]*)\)\s*;)", re.S | re.I)
ALTER_DROP_RE = re.compile(
    r"ALTER TABLE(?:\s+IF EXISTS)?\s+([\w.]+)\s+DROP CONSTRAINT(?:\s+IF EXISTS)?\s+(\w+)", re.I)


def _tach_muc(than: str) -> list[str]:
    """Tách thân CREATE TABLE thành từng mục theo DẤU PHẨY ở độ sâu 0, không theo DÒNG.

    Tách theo dòng thì mọi ràng buộc viết nhiều dòng bị bỏ sạch. Đo trên classforme: kho có 46
    CHECK trong nửa `Up`, bảng đơn vị chỉ có 44 — hai cái mất là bất biến nghiệp vụ thật
    (`ck_listing_quarantine`, `ck_pricing_valid_range`), và không có đơn vị thì không lăng kính
    nào phải trả lời về chúng.
    vd: "a INT,\n  CHECK (\n    x > 0\n  )" → ["a INT", "CHECK ( x > 0 )"]
    """
    muc, sau, dem = [], 0, []
    for ch in than:
        if ch == "(":
            sau += 1
        elif ch == ")":
            sau -= 1
        if ch == "," and sau == 0:
            muc.append("".join(dem))
            dem = []
            continue
        dem.append(ch)
    muc.append("".join(dem))
    ra = []
    for x in muc:
        # Bỏ chú thích cuối dòng rồi gộp về một dòng; giữ nguyên chuỗi trong nháy.
        sach = " ".join(l.split("--")[0] if "'" not in l.split("--")[0] else l for l in x.splitlines())
        sach = " ".join(sach.split()).strip().rstrip(",")
        if sach:
            ra.append(sach)
    return ra


def _nua_len(text: str) -> str:
    """Chỉ nửa `Up` của migration.  vd: "CREATE …\n-- +goose Down\nDROP …" → phần trước Down"""
    m = XUONG_RE.search(text)
    return text[:m.start()] if m else text


def scan_tables(root: Path) -> list[dict]:
    """Bảng + ràng buộc từ migration SQL, ĐÃ ÁP các lượt nắn về sau.

    vd: CREATE TABLE t (id UUID UNIQUE) → {name:t, uniques:['id']}

    Bản cũ chỉ đọc `CREATE TABLE` nên tả schema của ngày đầu, không tả schema đang chạy. Đo trên
    classforme vòng 7: 5 ô trong bảng đơn vị mô tả CHECK đã bị `ALTER TABLE … DROP/ADD CONSTRAINT`
    nắn lại — `teacher_page_reviews.ck.1` còn khai `'hoso','nangluc'` trong khi schema thật đã đổi
    sang `'profile','competency'`. Năm ô ấy KHÔNG THỂ `GIU` dù schema hoàn toàn lành, và ai đọc
    kết quả thô sẽ tưởng có năm chỗ hỏng.

    Migration đọc theo thứ tự tên tệp (`00001…`, `00002…`) để lượt nắn sau đè lượt trước.
    """
    tables: dict[str, dict] = {}

    def boundary_of(src: str) -> str:
        m = re.search(r"(?:boundaries|bff)/([\w-]+)/", src)
        return m.group(1) if m else src.split("/")[0]

    def get(src: str, name: str) -> dict:
        name = name.split(".")[-1]
        key = f"{boundary_of(src)}.{name}"
        return tables.setdefault(key, {"name": name, "boundary": boundary_of(src), "migration": src,
                                       "columns": 0, "uniques": [], "checks": [], "triggers": [],
                                       "_ck_ten": [], "_uq_ten": [], "_ck_src": [], "_uq_src": []})

    for f in sorted((x for x in walk_files(root, (".sql",)) if "migrations" in x.parts),
                    key=lambda x: (x.parent.as_posix(), x.name)):
        text = _nua_len(f.read_text(errors="ignore"))
        src = rel(root, f)
        for m in re.finditer(r"CREATE TABLE(?: IF NOT EXISTS)?\s+([\w.]+)\s*\((.*?)\)\s*;", text, re.S | re.I):
            t = get(src, m.group(1))
            for s in _tach_muc(m.group(2)):
                if not s or s.startswith("--"):
                    continue
                cm = re.search(r"CHECK\s*\((.*)\)", s, re.I)
                if cm:
                    ten = re.match(r"CONSTRAINT\s+(\w+)", s, re.I)
                    t["checks"].append(cm.group(1)[:80])
                    t["_ck_ten"].append(ten.group(1) if ten else None)
                    t["_ck_src"].append(src)
                um = re.match(r"(?:CONSTRAINT\s+(\w+)\s+)?(UNIQUE|PRIMARY KEY)\s*\(([^)]*)\)", s, re.I)
                if um:
                    tag = "" if um.group(2).upper() == "UNIQUE" else " [pk]"
                    t["uniques"].append(um.group(3).replace(" ", "") + tag)
                    t["_uq_ten"].append(um.group(1))
                    t["_uq_src"].append(src)
                    continue
                if re.match(r"(PRIMARY|FOREIGN|CONSTRAINT|UNIQUE|CHECK)\b", s, re.I):
                    continue
                colm = re.match(r"([a-z_][\w]*)\s+\w", s)
                if colm:
                    t["columns"] += 1
                    if re.search(r"\bPRIMARY KEY\b", s, re.I):
                        t["uniques"].append(colm.group(1) + " [pk]")
                        t["_uq_ten"].append(None)
                        t["_uq_src"].append(src)
                    elif re.search(r"\bUNIQUE\b", s, re.I):
                        t["uniques"].append(colm.group(1))
                        t["_uq_ten"].append(None)
                        t["_uq_src"].append(src)
        for m in re.finditer(r"CREATE UNIQUE INDEX\s+(\w+)\s+ON\s+([\w.]+)\s*\(([^)]*)\)", text, re.I):
            t = get(src, m.group(2))
            t["uniques"].append(m.group(3).replace(" ", "") + f" [{m.group(1)}]")
            t["_uq_ten"].append(m.group(1))
            t["_uq_src"].append(src)
        # Lượt NẮN về sau: gỡ ràng buộc cũ rồi thêm ràng buộc mới. Bỏ qua hai dòng này là tả
        # schema của ngày đầu chứ không tả schema đang chạy.
        for m in ALTER_DROP_RE.finditer(text):
            t, ten = get(src, m.group(1)), m.group(2)
            xong = False
            for khoa, ds, ng in (("_ck_ten", "checks", "_ck_src"), ("_uq_ten", "uniques", "_uq_src")):
                if ten in t[khoa]:
                    i = t[khoa].index(ten)
                    t[khoa].pop(i)
                    t[ds].pop(i)
                    t[ng].pop(i)
                    xong = True
                    break
            if xong:
                continue
            # Ràng buộc viết THẲNG ở dòng cột không có tên trong SQL; Postgres tự đặt
            # `<bảng>_<cột>_check` và `<bảng>_<cột…>_key`. Migration gỡ bằng đúng tên tự sinh ấy,
            # nên không biết luật đặt tên thì mọi lượt nắn đều trượt và ràng buộc CŨ ở lại.
            # Đo trên classforme: `teacher_page_reviews.ck.1` giữ nguyên `'hoso','nangluc'` trong
            # khi `00008` đã đổi sang `'profile','competency'` — ô ấy không thể GIU dù schema lành.
            goc = re.sub(r"^" + re.escape(t["name"]) + r"_", "", ten)
            for hau, khoa, ds, ng in (("_check", "_ck_ten", "checks", "_ck_src"),
                                      ("_key", "_uq_ten", "uniques", "_uq_src")):
                if not goc.endswith(hau):
                    continue
                cot = goc[: -len(hau)]
                for i, (tn, gt) in enumerate(zip(t[khoa], t[ds])):
                    if tn is None and re.match(r"\s*" + re.escape(cot) + r"\b", gt, re.I):
                        t[khoa].pop(i)
                        t[ds].pop(i)
                        t[ng].pop(i)
                        break
        # `DO $$ … EXECUTE format('ALTER TABLE … DROP CONSTRAINT %I', c)` là SQL ĐỘNG: bộ trích
        # tĩnh không giải được tên bị gỡ. classforme dùng đúng khuôn ấy ở `00008` để đổi
        # `kind IN ('hoso','nangluc')` thành `kind IN ('profile','competency')`. Giữ cả hai là
        # tả một cột không giá trị nào thoả — vô lý — và ô đơn vị ấy không bao giờ GIU được.
        # Quy tắc hẹp: cùng MỘT TỆP vừa có `DROP CONSTRAINT` (tĩnh hay động) vừa `ADD CONSTRAINT`
        # trên một cột đã có CHECK KHÔNG TÊN thì đó là lượt THAY. Không có dấu vết gỡ trong tệp
        # thì để nguyên cả hai — thêm CHECK thứ hai lên cùng cột là chuyện hợp lệ.
        co_go = bool(re.search(r"DROP CONSTRAINT", text, re.I))
        for m in ALTER_ADD_RE.finditer(text):
            t, ten = get(src, m.group(1)), m.group(2)
            if m.group(4) is not None:
                bt = " ".join(m.group(4).split())[:80]
                cot = re.match(r"([a-z_][\w]*)\b", bt)
                if co_go and cot:
                    for i, (tn, gt) in enumerate(zip(list(t["_ck_ten"]), list(t["checks"]))):
                        if tn is None and re.match(r"\s*" + re.escape(cot.group(1)) + r"\b", gt, re.I):
                            t["_ck_ten"].pop(i)
                            t["checks"].pop(i)
                            t["_ck_src"].pop(i)
                            break
                t["checks"].append(bt)
                t["_ck_ten"].append(ten)
                t["_ck_src"].append(src)
            elif m.group(5) is not None:
                t["uniques"].append(m.group(5).replace(" ", "") + f" [{ten}]")
                t["_uq_ten"].append(ten)
                t["_uq_src"].append(src)
        for m in re.finditer(r"CREATE(?: OR REPLACE)? TRIGGER\s+(\w+).*?\bON\s+([\w.]+)", text, re.S | re.I):
            get(src, m.group(2))["triggers"].append(m.group(1))
    for t in tables.values():
        # `migration` là tệp dựng bảng; `ck_src`/`uq_src` là tệp chạm ràng buộc LẦN CUỐI. Đơn vị
        # phải lấy scope từ hai cái sau, nếu không thì `title` tả schema sau ALTER còn `scope`
        # trỏ migration cũ — hai trường trong một đơn vị nói về hai thời điểm khác nhau, và
        # `scope_hash` (thứ quyết định biên lai còn hiệu lực không) tính trên tệp sai.
        t["ck_ten"] = t.pop("_ck_ten", [])
        t["uq_ten"] = t.pop("_uq_ten", [])
        t["ck_src"] = t.pop("_ck_src", [])
        t["uq_src"] = t.pop("_uq_src", [])
    return [tables[k] for k in sorted(tables)]


# ---------- env ----------

ENV_RE = re.compile(r"\b(?:os\.Getenv|getenv|mustEnv)\(\s*(?:\w+,\s*)?\"([A-Z][A-Z0-9_]*)\"")


def scan_env(root: Path) -> list[dict]:
    """Biến env code đọc. vd: mustEnv(log, "DATABASE_URL") → {name:'DATABASE_URL', at:[...]}"""
    found: dict[str, list[str]] = {}
    for f in walk_files(root, (".go",)):
        if f.name.endswith("_test.go"):
            continue
        for i, line in enumerate(f.read_text(errors="ignore").splitlines(), 1):
            for name in ENV_RE.findall(line):
                found.setdefault(name, []).append(f"{rel(root, f)}:{i}")
    example = root / "deployment" / ".env.example"
    declared: set[str] = set()
    if example.exists():
        declared = set(re.findall(r"^([A-Z][A-Z0-9_]*)=", example.read_text(errors="ignore"), re.M))
    return [{"name": n, "at": at, "in_example": (n in declared) if declared else None} for n, at in sorted(found.items())]


# ---------- twins ----------

def scan_twins(root: Path, mods: list[dict], min_ratio: float = 0.5) -> list[dict]:
    """Cặp file cùng tên tương đối ở hai module, tỉ lệ dòng giống.
    vd: a/adapter/kafka/consumer.go ~ b/adapter/kafka/consumer.go 0.98 → {ratio:0.98}"""
    by_rel: dict[str, list[tuple[str, Path]]] = {}
    for m in mods:
        if m["lang"] != "go" or m["group"] not in ("boundaries", "bff"):
            continue
        base = root / m["path"]
        for f in go_files_of(root, m["path"]):
            if f.name.endswith("_test.go") or f.name == "generated.go":
                continue
            by_rel.setdefault(str(f.relative_to(base)).replace(os.sep, "/"), []).append((m["name"], f))
    twins: list[dict] = []
    for relp, items in by_rel.items():
        if len(items) < 2 or relp in ("go.mod", "main.go"):
            continue
        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                a, b = items[i][1].read_text(errors="ignore").splitlines(), items[j][1].read_text(errors="ignore").splitlines()
                ratio = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
                if ratio >= min_ratio:
                    twins.append({"rel": relp, "a": rel(root, items[i][1]), "b": rel(root, items[j][1]), "ratio": round(ratio, 3)})
    return sorted(twins, key=lambda t: -t["ratio"])


# ---------- test density ----------

def scan_density(root: Path, mods: list[dict]) -> list[dict]:
    """Dòng _test.go / dòng Go (trừ generated.go) theo module. vd: 300/3000 → density 0.1"""
    out = []
    for m in mods:
        if m["lang"] != "go":
            continue
        test = code = 0
        for f in go_files_of(root, m["path"]):
            if f.name == "generated.go":
                continue
            n = sum(1 for _ in f.open(errors="ignore"))
            if f.name.endswith("_test.go"):
                test += n
            else:
                code += n
        out.append({"module": m["name"], "code_lines": code, "test_lines": test, "density": round(test / code, 3) if code else 0.0})
    return out


# ---------- units draft ----------

def section(text: str, header_re: str) -> str:
    """Nội dung từ heading khớp tới heading cùng cấp kế. vd: '## 3. ' → thân §3 (dừng trước '## 3b')."""
    m = re.search(rf"^{header_re}.*?$", text, re.M)
    if not m:
        return ""
    rest = text[m.end():]
    nxt = re.search(r"^## ", rest, re.M)
    return rest[: nxt.start()] if nxt else rest


def strip_md(s: str) -> str:
    return re.sub(r"[`*_~]", "", s).strip()


def table_rows(body: str, id_re: str) -> list[tuple[str, list[str]]]:
    """Dòng bảng có ô đầu khớp id. vd: '| AC-1 | title | ...' → ('AC-1', ['title', ...])"""
    rows = []
    for line in body.splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not cells:
            continue
        m = re.match(id_re, strip_md(cells[0]))
        if m:
            rows.append((m.group(0), [strip_md(c) for c in cells[1:]]))
    return rows


INVARIANT_KW = re.compile(r"\b(UNIQUE|unique|append-only|trigger|CHECK|bất biến|duy nhất|không được|không bao giờ)\b", re.I)


def split_blocks(cell: str) -> list[str]:
    """Tách ô "Thông tin bắt buộc" của PROTOTYPE §1 thành các khối theo mũi tên "→".
    Bỏ markdown đậm, cắt mỗi khối còn 80 ký tự để làm tiêu đề.
    vd: "3 StatCard (a · b) → bảng 7 cột → nút Replay" → ["3 StatCard (a · b)", "bảng 7 cột", "nút Replay"]
    """
    text = re.sub(r"\*\*", "", cell or "")
    parts = [p.strip(" -–") for p in re.split(r"\s*(?:→|->)\s*", text)]
    return [p[:80] for p in parts if len(p) >= 3]


def draft_units(root: Path, round_no: int) -> list[dict]:
    """Nháp đơn vị từ context/*.md. vd: PRD §3 '| AC-3 | SnS đẩy... |' → {id:'AC-3', type:'AC'}"""
    units: list[dict] = []
    ctx = root / "context"

    def add(uid: str, utype: str, title: str, src: str) -> None:
        if any(u["id"] == uid for u in units):
            return
        units.append({"id": uid, "type": utype, "round_born": round_no, "title": title[:140], "source": src})

    prd = ctx / "PRD.md"
    if prd.exists():
        for uid, cells in table_rows(section(prd.read_text(errors="ignore"), r"## 3\.\s"), r"AC-\d+"):
            add(uid, "AC", cells[0] if cells else "", "context/PRD.md §3")
    proto = ctx / "PROTOTYPE.md"
    if proto.exists():
        for uid, cells in table_rows(section(proto.read_text(errors="ignore"), r"## 1\.\s"), r"S\d+[a-z]?"):
            screen = cells[0] if cells else ""
            # Đơn vị S ở cấp KHỐI, không phải màn (BMV-PATTERN §2): cột "Thông tin bắt buộc" liệt kê
            # các khối theo thứ tự, ngăn bằng "→". Mỗi khối một đơn vị S-<màn>.<k>; màn không tách được
            # thì giữ một đơn vị S-<màn> để không mất phủ.
            blocks = split_blocks(cells[2]) if len(cells) > 2 else []
            if len(blocks) >= 2:
                for k, blk in enumerate(blocks, 1):
                    add(f"S-{uid[1:]}.{k}", "S", f"{screen}: {blk}", "context/PROTOTYPE.md §1")
            else:
                add(f"S-{uid[1:]}", "S", screen, "context/PROTOTYPE.md §1")
    arch = ctx / "ARCHITECTURE.md"
    if arch.exists():
        atext = arch.read_text(errors="ignore")
        for uid, cells in table_rows(section(atext, r"## 5\.\s"), r"C-\d+"):
            add(uid, "C", " · ".join(cells[:2]), "context/ARCHITECTURE.md §5")
        n = 0
        for line in section(atext, r"## 6\.\s").splitlines():
            s = strip_md(line)
            if s.startswith("#") or not INVARIANT_KW.search(s):
                continue
            n += 1
            add(f"AD-{n}", "AD", s[:140], "context/ARCHITECTURE.md §6")
    return units


def toml_str(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)


def write_units_draft(units: list[dict], out: Path) -> None:
    lines = ["# units.draft.toml — NHÁP do overview.py sinh. Chưa dùng được: receipt_cmd = \"TODO\".",
             "# Chép sang units.toml sau khi điền lệnh tạo biên lai và phản chứng (AD). Không tự ghi đè units.toml.", ""]
    for u in units:
        lines += ["[[unit]]", f"id = {toml_str(u['id'])}", f"type = {toml_str(u['type'])}", f"round_born = {u['round_born']}",
                  f"title = {toml_str(u['title'])}", "scope = []", 'receipt_cmd = "TODO"']
        if u["type"] in ("AD", "L"):
            lines.append('falsifier = "TODO"')
        lines += ["needs = []", "touches = []", "tier_override = 0", f"# nguồn: {u['source']}", ""]
    out.write_text("\n".join(lines))


# ---------- render ----------

def md_table(headers: list[str], rows: list[list[str]]) -> str:
    if not rows:
        return "_(trống)_\n"
    h = "| " + " | ".join(headers) + " |\n|" + "---|" * len(headers) + "\n"
    return h + "".join("| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |\n" for r in rows)


def render_md(ov: dict, round_no: int) -> str:
    L = [f"# Overview máy sinh — vòng {round_no}", "",
         f"> Sinh bởi `overview.py`, gốc `{ov['root']}`. Chỉ bảng dữ kiện, không kết luận. "
         "Đơn vị nháp ở `units.draft.toml` **chưa dùng được** cho tới khi điền `receipt_cmd` và `falsifier`.", ""]
    L += ["## Module", md_table(["Tên", "Nhóm", "Ngôn ngữ", "Đường dẫn"], [[m["name"], m["group"], m["lang"], m["path"]] for m in ov["modules"]])]
    g = ov["imports"]["graph"]
    L += ["## Đồ thị import Go", md_table(["Module", "Import module khác"], [[k, ", ".join(v) or "-"] for k, v in g.items()]),
          f"Vi phạm boundary import boundary: **{len(ov['imports']['violations'])}**", ""]
    if ov["imports"]["violations"]:
        L.append(md_table(["Từ", "Tới", "File"], [[v["from"], v["to"], v["file"]] for v in ov["imports"]["violations"]]))
    L += ["## Route HTTP", md_table(["Method", "Path", "Ở"], [[r["method"], r["path"], r["file"]] for r in ov["routes"]])]
    L += ["## Root field GraphQL", md_table(["Root", "Field", "File"], [[q["root"], q["field"], q["file"]] for q in ov["graphql"]])]
    L += ["## Event", md_table(["Event", "Hằng", "Có consumer", "Khai ở"], [[e["value"], ", ".join(e["names"]), "có" if e["has_consumer"] else "**không**", e["defined_at"][0]] for e in ov["events"]["events"]]),
          f"Event không có consumer: {', '.join(ov['events']['orphans']) or 'không'}", ""]
    L += ["## Bảng và ràng buộc", md_table(["Boundary", "Bảng", "Cột", "UNIQUE / PK", "CHECK", "TRIGGER", "Migration"], [[t["boundary"], t["name"], t["columns"], "; ".join(t["uniques"]) or "-", len(t["checks"]), ", ".join(t["triggers"]) or "-", t["migration"]] for t in ov["tables"]])]
    L += ["## Biến env code đọc", md_table(["Biến", "Trong .env.example", "Ở"], [[e["name"], {True: "có", False: "**thiếu**", None: "?"}[e["in_example"]], e["at"][0]] for e in ov["env"]])]
    L += ["## File song sinh (tỉ lệ dòng giống ≥ 0.9)", md_table(["Đường dẫn tương đối", "A", "B", "Tỉ lệ"], [[t["rel"], t["a"], t["b"], t["ratio"]] for t in ov["twins"] if t["ratio"] >= 0.9])]
    L += ["## Mật độ test theo module", md_table(["Module", "Dòng mã", "Dòng test", "Mật độ"], [[d["module"], d["code_lines"], d["test_lines"], d["density"]] for d in ov["density"]])]
    L += ["## Đơn vị nháp", md_table(["ID", "Loại", "Tiêu đề", "Nguồn"], [[u["id"], u["type"], u["title"][:80], u["source"]] for u in ov["units_draft"]])]
    return "\n".join(L)


def build(root: Path, round_no: int) -> dict:
    mods = scan_modules(root)
    return {
        "root": str(root), "round": round_no,
        "modules": mods,
        "imports": scan_imports(root, mods),
        "routes": scan_routes(root),
        "graphql": scan_graphql(root),
        "events": scan_events(root),
        "tables": scan_tables(root),
        "env": scan_env(root),
        "twins": scan_twins(root, mods),
        "density": scan_density(root, mods),
        "units_draft": draft_units(root, round_no),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Overview máy sinh cho một dự án Shield")
    ap.add_argument("--root")
    ap.add_argument("--round", type=int, required=True)
    ap.add_argument("--out", help="thư mục ghi, mặc định <root>/.shield/pack/<round>")
    ap.add_argument("--json", action="store_true", help="in overview.json ra stdout")
    a = ap.parse_args(argv)
    root = find_root(a.root)
    if not root.is_dir():
        print(f"[ERR] gốc không tồn tại: {root}", file=sys.stderr)
        return 3
    out = Path(a.out).resolve() if a.out else root / ".shield" / "pack" / str(a.round)
    out.mkdir(parents=True, exist_ok=True)
    ov = build(root, a.round)
    (out / "overview.json").write_text(json.dumps(ov, ensure_ascii=False, indent=1))
    (out / "overview.md").write_text(render_md(ov, a.round))
    write_units_draft(ov["units_draft"], out / "units.draft.toml")
    if a.json:
        print(json.dumps(ov, ensure_ascii=False))
    else:
        print(f"OK — {len(ov['modules'])} module · {len(ov['routes'])} route · {len(ov['events']['events'])} event "
              f"({len(ov['events']['orphans'])} không consumer) · {len(ov['tables'])} bảng · {len(ov['twins'])} cặp song sinh · "
              f"{len(ov['units_draft'])} đơn vị nháp → {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

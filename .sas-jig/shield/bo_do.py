"""bo_do.py — bộ dò và phép đo của Shield-Jig. Mỗi mục sinh từ một lỗi đã lọt ở Jig, ghi ở catalog.toml.

Một mục là một hàm `(goc: Path) -> list[Phat]`. Không đọc gì ngoài cây của Jig, không mở mạng, chỉ dùng stdlib
(trừ J-JS gọi `node --check`, như `make check` của Jig vẫn làm).

vd: do_rsync(Path("cfm-devops-console")) → [Phat("deploy.sh", 5, "rsync -az --exclude .git …", "…")] khi thiếu --force
"""
from __future__ import annotations

import ast
import importlib.util
import os
import re
import shlex
import subprocess
import tempfile
import tomllib
from dataclasses import dataclass
from pathlib import Path

BO_THU_MUC = {".git", "node_modules", "build", "__pycache__", ".shield", ".bmv", ".sas-jig", ".claude", "dist"}


@dataclass
class Phat:
    path: str
    line: int
    snippet: str
    msg: str


def duyet(goc: Path, duoi: tuple[str, ...], ten: tuple[str, ...] = ()):
    for d, ds, fs in os.walk(goc):
        ds[:] = sorted(x for x in ds if x not in BO_THU_MUC and not x.startswith(".bmv"))
        for f in sorted(fs):
            if f.endswith(duoi) or f in ten:
                yield Path(d) / f


def dong_cua(chu: str, vi_tri: int) -> int:
    return chu.count("\n", 0, vi_tri) + 1


# ── J-RSYNC-1 ────────────────────────────────────────────────────────────────────────────────────
RSYNC = re.compile(r"(?<![\w-])rsync\s+([^\n;&|]*)")
XA = re.compile(r"(?:^|\s)[\"']?[\w.@-]+:[^\s]*")


def do_rsync(goc: Path) -> list[Phat]:
    """rsync -a sang máy khác mà không có --force hay --delete: thư mục bên đích đã thành symlink hay tệp ở nguồn
    thì rsync không xoá được thư mục còn tệp, thoát mã 23, `set -e` làm cả lượt deploy dừng."""
    ra = []
    for p in duyet(goc, (".sh",), ("Makefile",)):
        chu = p.read_text(encoding="utf-8", errors="replace")
        for m in RSYNC.finditer(chu):
            dong = chu[chu.rfind("\n", 0, m.start()) + 1:chu.find("\n", m.start()) if chu.find("\n", m.start()) >= 0 else len(chu)]
            if dong.lstrip().startswith("#"):
                continue
            tham = m.group(1)
            try:
                tu = shlex.split(tham, comments=True)
            except ValueError:
                tu = tham.split()
            co = [t for t in tu if t.startswith("-")]
            luu_tru = any(t == "--archive" or (re.fullmatch(r"-[A-Za-z]+", t) and "a" in t) for t in co)
            xa = any(XA.search(" " + t) and not t.startswith("-") for t in tu)
            if luu_tru and xa and not any(t == "--force" or t.startswith("--delete") for t in co):
                ra.append(Phat(str(p.relative_to(goc)), dong_cua(chu, m.start()), dong.strip()[:200],
                               "rsync -a sang máy khác thiếu --force: thư mục đích bị thay bằng symlink thì rsync thoát 23"))
    return ra


# ── J-READ-ERR-1 ─────────────────────────────────────────────────────────────────────────────────
GOI = re.compile(r"\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*await\s+(?:lay|gui)\(")
CAT = re.compile(r"\bawait\s+(?:lay|gui)\(|\bfunction\b|\basync\s*\(|\basync\s+[A-Za-z_$]")
TAM = 700


def ma_js(goc: Path):
    """(tệp, vị trí bắt đầu, chữ JS) của mọi đoạn JS mà Jig chạy: <script> trong .html, chuỗi trong .py, tệp .js viết tay."""
    for p in duyet(goc, (".html",)):
        chu = p.read_text(encoding="utf-8", errors="replace")
        yield p, 0, chu
    for p in duyet(goc, (".py",)):
        chu = p.read_text(encoding="utf-8", errors="replace")
        if "await lay(" in chu or "await gui(" in chu:
            yield p, 0, chu
    for p in duyet(goc, (".js",)):  # trang tách khỏi chuỗi Python, vd ssh/trang.js (FR-70)
        if p.name in JS_ROI_BO or "tests" in p.relative_to(goc).parts:
            continue
        chu = p.read_text(encoding="utf-8", errors="replace")
        if "await lay(" in chu or "await gui(" in chu:
            yield p, 0, chu


def do_doc_loi(goc: Path) -> list[Phat]:
    """Kết quả của lay()/gui() được bóc bằng `k.x||[]` (hoặc `||{}`, `||0`) mà trong đoạn đó không nhìn `k.loi`:
    cầu báo lỗi thì trang thành danh sách rỗng hay số 0, người dùng tưởng là không có gì."""
    ra = []
    for p, _, chu in ma_js(goc):
        for m in GOI.finditer(chu):
            v = re.escape(m.group(1))
            sau = chu[m.end():m.end() + TAM]
            k = CAT.search(sau)
            doan = sau[:k.start()] if k else sau
            boc = re.search(rf"(?<![\w$.]){v}\.(?!loi\b)\w+\s*\|\|\s*(\[\]|\{{\}}|0\b)", doan)  # ||'' cho chữ báo thì vô hại
            if boc and not re.search(rf"(?<![\w$.]){v}\.loi\b", doan):  # .catch() chỉ đỡ lỗi mạng, lỗi của cầu vẫn về dạng {loi}
                vt = m.end() + boc.start()
                ra.append(Phat(str(p.relative_to(goc)), dong_cua(chu, vt), chu[vt:vt + 80].split("\n")[0],
                               f"bóc {m.group(1)}.… bằng giá trị rỗng mà không xét {m.group(1)}.loi: cầu lỗi thành 'không có gì'"))
    return ra


# ── P-FIT-J-DO ───────────────────────────────────────────────────────────────────────────────────
TEP_DO = re.compile(r"(?:^|\s)((?:man/[\w-]+/)?tests/[\w./-]+\.(?:py|cjs|mjs|js|sh|swift))")  # D-GH-4 (+swift 2026-12-15, AC-634): cả test theo màn man/<màn>/tests/…


def don_vi(goc: Path) -> list[dict]:
    p = goc / ".shield" / "units.toml"
    return tomllib.loads(p.read_text(encoding="utf-8")).get("unit", []) if p.is_file() else []


def do_phep_do(goc: Path) -> list[Phat]:
    """Đơn vị AC/AD phải có phép đo thật: receipt_cmd trỏ tệp test có thật và tệp đó nhắc đúng mã đơn vị."""
    ra, khai = [], {}
    utoml = goc / ".shield" / "units.toml"
    chu_u = utoml.read_text(encoding="utf-8") if utoml.is_file() else ""
    for u in don_vi(goc):
        uid = str(u.get("id", ""))
        khai[uid] = u
        if u.get("type") not in ("AC", "AD") or u.get("retired"):
            continue
        cmd = str(u.get("receipt_cmd", ""))
        vt = chu_u.find(f'id = "{uid}"')
        dong = dong_cua(chu_u, vt) if vt >= 0 else 1
        tep = TEP_DO.findall(cmd)
        if not tep:
            if not re.search(r"\b(assert|kiem|test)\b", cmd):
                ra.append(Phat(".shield/units.toml", dong, cmd[:160], f"{uid}: receipt_cmd không chạy tệp test nào và không có phép kiểm"))
            continue
        for t in tep:
            f = goc / t
            if not f.is_file():
                ra.append(Phat(".shield/units.toml", dong, cmd[:160], f"{uid}: receipt_cmd trỏ {t} không có"))
            elif not re.search(rf"(?<![\w-]){re.escape(uid)}(?![0-9])", f.read_text(encoding="utf-8", errors="replace")):
                ra.append(Phat(".shield/units.toml", dong, cmd[:160], f"{uid}: {t} không chấm mã này, biên lai xanh vô điều kiện"))
    return ra + do_do_chuoi(goc)


# Mở rộng (ADR-5 điểm 6, AC-129): kiểm mới không được là dò chuỗi mã của trang, `"…" in C.PAGE_SSH`. Đo hành vi bằng
# node:test nạp module thật (tests/nap_ssh.cjs) hay e2e trên Mac. Màn SSH: 0 chỗ, cấm hẳn. Trang khác (Jenkins, Secret,
# API, phần chung) còn kiểm cũ: không được tăng quá trần ghi ở đây, trả dần thì hạ trần. Chỉ bắt dạng viết thẳng
# `<chữ> in X.PAGE…`; gán trang vào biến rồi dò biến thì bộ dò không thấy (giới hạn đã biết).
DO_CHUOI = re.compile(r"""(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')\s+(?:not\s+)?in\s+(?:[A-Za-z_]\w*\.)?(PAGE_SSH|PAGE_SM|PAGE_API|PAGE|JS_SHARED|ssh_js\(\))(?![\w(])""")
TRAN_DO_CHUOI = {"tests/cai_dat.py": 7}  # 23/11/2026: D.PAGE, D.JS_SHARED của trang Jenkins, Setup


def do_do_chuoi(goc: Path) -> list[Phat]:
    ra = []
    for p in sorted((goc / "tests").glob("*.py")) if (goc / "tests").is_dir() else []:
        ten = str(p.relative_to(goc))
        chu = p.read_text(encoding="utf-8", errors="replace")
        ds = list(DO_CHUOI.finditer(chu))
        ssh = [m for m in ds if m.group(1) in ("PAGE_SSH", "ssh_js()")]
        for m in ssh:
            ra.append(Phat(ten, dong_cua(chu, m.start()), m.group(0)[:120], "dò chuỗi mã màn SSH: đo hành vi bằng node:test nạp ssh/js (tests/nap_ssh.cjs) hay e2e (ADR-5)"))
        khac = [m for m in ds if m not in ssh]
        if len(khac) > TRAN_DO_CHUOI.get(ten, 0):
            m = khac[-1]
            ra.append(Phat(ten, dong_cua(chu, m.start()), m.group(0)[:120],
                           f"{len(khac)} kiểm dò chuỗi trang, trần {TRAN_DO_CHUOI.get(ten, 0)}: kiểm mới phải đo hành vi (ADR-5)"))
    return ra


def do_phep_do_nguoc(goc: Path) -> list[Phat]:
    """Mã AC/AD mà test chấm (kiem/test) nhưng units.toml không khai: gate không bao giờ đòi biên lai cho nó."""
    ra, khai = [], {str(u.get("id", "")) for u in don_vi(goc)}
    for p in duyet(goc / "tests", (".py", ".cjs", ".mjs", ".js")) if (goc / "tests").is_dir() else ():
        chu = p.read_text(encoding="utf-8", errors="replace")
        for m in re.finditer(r"(?:kiem|test)\(\s*['\"]((?:AC|AD)-\d+)\b", chu):
            if m.group(1) not in khai:
                ra.append(Phat(str(p.relative_to(goc)), dong_cua(chu, m.start()), chu[m.start():m.start() + 80].split("\n")[0],
                               f"{m.group(1)} được chấm nhưng units.toml không khai"))
    gop = {}
    for f in ra:  # một mã chấm nhiều lần chỉ báo một lần
        gop.setdefault((f.path, f.msg), f)
    return list(gop.values())


# ── P-FIT-J-JS ───────────────────────────────────────────────────────────────────────────────────
SCRIPT = re.compile(r"<script(?:\s(?![^>]*\bsrc=)[^>\[\\(]*)?>(.*?)</script>", re.S | re.I)  # thẻ thật: thuộc tính không có [ \\ ( như trong regex
TEN_JS = re.compile(r"^JS(_|$)")  # JS_CHUNG được chèn vào trang; DUONG_JS là regex nên không xét theo đuôi tên


JS_ROI_BO = {"ssh_cm.js"}  # bản đóng gói CodeMirror do esbuild sinh, không phải mã viết tay


def doan_js(goc: Path):
    """(tệp, dòng, chữ JS): tệp .js/.cjs/.mjs rời, <script> trong .html và trong chuỗi Python, và chuỗi Python đặt tên
    JS_* được chèn vào trang. Tệp rời ngoài tests/ đứng dòng 1; ssh_cm/entry.js không nằm trong ba tệp `make check` kiểm."""
    for p in duyet(goc, (".js", ".cjs", ".mjs")):
        if p.name in JS_ROI_BO or p.relative_to(goc).parts[0] == "tests":
            continue
        yield str(p.relative_to(goc)), 1, p.read_text(encoding="utf-8", errors="replace")
    for p in duyet(goc, (".html",)):
        chu = p.read_text(encoding="utf-8", errors="replace")
        for m in SCRIPT.finditer(chu):
            if m.group(1).strip():
                yield str(p.relative_to(goc)), dong_cua(chu, m.start(1)), m.group(1)
    for p in duyet(goc, (".py",)):
        if p.relative_to(goc).parts[0] == "tests":
            continue  # chuỗi trong test là mẫu cố ý, không phải trang Jig chạy
        try:
            cay = ast.parse(p.read_text(encoding="utf-8", errors="replace"))
        except SyntaxError:
            continue
        ten = {id(n.value): n.targets[0].id for n in ast.walk(cay) if isinstance(n, ast.Assign) and len(n.targets) == 1
               and isinstance(n.targets[0], ast.Name) and isinstance(n.value, ast.Constant)}
        for n in ast.walk(cay):
            if not (isinstance(n, ast.Constant) and isinstance(n.value, str)):
                continue
            if TEN_JS.search(ten.get(id(n), "")):
                yield str(p.relative_to(goc)), n.lineno, n.value
            elif "<script" in n.value:
                for m in SCRIPT.finditer(n.value):
                    if m.group(1).strip():
                        yield str(p.relative_to(goc)), n.lineno + n.value.count("\n", 0, m.start(1)), m.group(1)


def do_js(goc: Path) -> list[Phat]:
    """JS nằm trong chuỗi Python và trong trang HTML không qua `node --check` của make check (retro 1.5.0, Bảo trì):
    một dấu ngoặc thiếu làm cả trang chết mà test Python vẫn xanh."""
    ra = []
    with tempfile.TemporaryDirectory() as tm:
        for i, (tep, dong, js) in enumerate(doan_js(goc)):
            duoi = Path(tep).suffix if dong == 1 and tep.endswith((".cjs", ".mjs")) else ".js"  # node đọc kiểu module theo đuôi
            f = Path(tm) / f"d{i}{duoi}"
            f.write_text(js, encoding="utf-8")
            try:
                r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True, timeout=60)
            except FileNotFoundError:
                return [Phat(".", 1, "node", "không có node để kiểm JS")]
            if r.returncode:
                m = re.search(rf"{re.escape(str(f))}:(\d+)", r.stderr)
                lech = int(m.group(1)) - 1 if m else 0
                loi = next((x for x in r.stderr.splitlines() if "Error" in x), r.stderr.strip()[:120])
                ra.append(Phat(tep, dong + lech, js.splitlines()[lech][:120] if lech < len(js.splitlines()) else "", "JS hỏng cú pháp: " + loi))
    return ra


# ── JG-* : bộ dò khuôn JS/Python, mỗi bộ một catalog/P-<id>/detect.py (chạy riêng được) ───────────────────
def tu_tep(id_: str):
    """Hàm đo cho mục có `script` trong catalog.toml: nạp detect.py, gọi scan(goc), đổi Finding thành Phat."""
    def do(goc: Path) -> list[Phat]:
        f = Path(__file__).resolve().parent / "catalog" / f"P-{id_}" / "detect.py"
        spec = importlib.util.spec_from_file_location(f"sas_jig_{id_.replace('-', '_')}", f)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return [Phat(x.path, x.line, x.snippet, x.msg) for x in mod.scan(goc)]
    return do


DO = {"J-RSYNC-1": do_rsync, "J-READ-ERR-1": do_doc_loi, "FIT-J-DO": do_phep_do, "FIT-J-DO-NGUOC": do_phep_do_nguoc, "FIT-J-JS": do_js}
DO.update({i: tu_tep(i) for i in ("JG-HAI-1", "JG-AWAIT-1", "JG-TIMEOUT-1", "JG-DLG-1")})

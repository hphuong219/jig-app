#!/usr/bin/env python3
"""tach_cau.py — ADR-2 (AC-128): tách devops_cau.py bản b1f37e6 thành gói cau/ và chứng minh không đổi hành vi.

    python3 tests/tach_cau.py           kiểm: bản tách hiện tại so với bản gốc b1f37e6 (thoát 1 khi lệch)
    python3 tests/tach_cau.py chuyen    sinh lại cau/ và cau/trang/ từ bản gốc theo bảng SPEC (ghi đè)
    python3 tests/tach_cau.py bang      in bảng tên → module

Chuyển bằng máy: mỗi định nghĩa cấp module giữ nguyên chữ (kể cả comment phía trên nó), chỉ chèn `module.` trước tên
thuộc module khác, để `C.x = …` trong test (đi qua vỏ devops_cau.py) tác động đúng chỗ mọi module đọc.
Kiểm:
  1. Tập tên cấp module của bản gốc = tập tên các module của gói (trừ import, docstring, khối __main__).
  2. ast.dump từng định nghĩa sau khi chuẩn hoá `module.tên → tên` trùng bản gốc. Ngoại lệ liệt kê ở NGOAI_LE.
  3. sha256 mọi trang ghép ra (PAGE, PAGE_SM, PAGE_SSH, JS_SHARED, CSS, UI và trang /, /cai-dat, /api) trùng bản gốc.
  4. Tập tuyến đường GET/POST (mọi so sánh `path == "…"`, `self.path == "…"`, `startswith`) trùng bản gốc.
  5. Mỗi tên có đúng một module chủ, vỏ chuyển get/set đúng chủ, mỗi module ≤ 800 dòng, ssh/* không import jenkins, sm, argo.
"""
from __future__ import annotations

import ast
import copy
import hashlib
import importlib
import io
import json
import re
import subprocess
import sys
import tokenize
import types
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent  # cfm-devops-console/
BAN_GOC = "b1f37e6"
UNIT = "AC-128"
TRAN_DONG = 800

# ── Bảng tên → module ────────────────────────────────────────────────────────────────────────────────────────────────
# Mỗi mục: tên module trong gói, docstring, danh sách tên. "a..b" là mọi định nghĩa cấp module từ a tới b theo thứ tự
# của bản gốc, trừ tên đã ghi rõ ở module khác. Hằng không ghi ở đâu thì về module duy nhất dùng nó, nhiều module dùng
# thì về config (hàm `chu_hang`).
SPEC: list[tuple[str, str, list[str]]] = [
    ("config", "Đường dẫn, biến môi trường và hằng dùng ở nhiều module. Không import module nào của gói.", []),
    ("activity", "Nhật ký cầu (log_event) và nhật ký thao tác: đọc, lọc, xuất CSV (AC-90).",
     ["log_text", "log_event", "ACTIONS_FILE..log_csv"]),
    ("codes", "Mã xác nhận: băm scrypt, kiểm, khoá sau nhiều lần sai, đặt lại từ Setup (AC-63, AC-82).",
     ["code_lock", "wrong_streak", "hash_code..check_code", "setup_set_code", "setup_reset_code"]),
    ("runner", "Gọi skill, phân loại lỗi, bộ đệm đọc theo thế hệ project.",
     ["memory", "read_ok", "generation", "run..delete_buffer", "after_project_switch"]),
    ("jenkins", "Bảng Status, gate, duyệt build, MR, merge, kế hoạch và chạy lô, tag (AC-69, AC-73, AC-75, AC-107, AC-110, AC-112).",
     ["plans", "jobs", "job_lock", "tag_lock", "tag_plans", "save_jobs", "load_jobs", "history..argo_list", "suggest_tag..view_build",
      "build_plan..begin"]),
    ("sm", "Secrets Manager: fetch, đối chiếu env, đẩy, điền key thiếu (AC-97, AC-104, AC-105, AC-111).",
     ["measured", "sm_plans", "push_plans", "sm_lock", "compare_lock", "compare_running", "run_sm..sm_fetch", "parse_diff..sm_fields",
      "write_current_file..view_compare"]),
    ("export", "Bản xuất cấu hình (devops_xuat.py) gọi từ Setup.", ["export_view..setup_export"]),
    ("argo", "Đăng nhập Argo và danh sách app (AC-127).",
     ["argo_children", "argo_lock", "argo_reports", "argo_app", "argo_app_lock", "argo_list", "argo_app_state..argo_cancel"]),
    ("project", "Đổi, xoá, dò và thêm project (du_an.py).", ["released..added"]),
    ("setup", "Màn Setup: trạng thái, token, khoá app, kiểm dịch vụ, Argo.",
     ["APP_KEY", "setup_status", "make_app_key..setup_argo"]),
    ("api", "Cầu sang goi_api: trang API, biến theo env, gửi (AC-101 đến AC-103).", ["PAGE_API..api_send"]),
    ("ssh.machines", "Host từ ~/.ssh/config, tên phiên tmux, đổi tên phiên cũ (AC-19, AC-52).", ["ssh_machine..change_old_session"]),
    ("ssh.mac_tmux", "tmux trên Mac: phiên, tab, móc, bộ hẹn tắt Phiên, tab Claude (AC-27, AC-49, AC-109).",
     ["TAB_NAME_MAX..opened_at", "claude_tab_name..ssh_tabs"]),
    ("ssh.host_tmux", "tmux trên Host: script dựng, liệt kê, tắt, thư mục, chép; nhận lại phiên (AC-114, AC-119).",
     ["HOST_KEEP..script_host_tmux", "CLAUDE_COMMAND", "CLAUDE_WAIT", "script_host_tmux_list..script_host_tmux_copy",
      "HOST_ADOPT_WAIT..host_tmux_adopt"]),
    ("ssh.terminal", "Lệnh của terminal và ttyd; lệnh dài đi qua tệp (TTYD_COMMAND_MAX).",
     ["TTYD_COMMAND_MAX", "host_command_file", "terminal_command", "start_ttyd"]),
    ("ssh.sessions", "Mở, gia hạn, nối lại, đóng Phiên; tắt trên Host (AC-29, AC-113).",
     ["ssh_sessions", "ssh_lock", "ssh_open", "ssh_extend..reconnect_tabs", "ssh_end_on_host", "ssh_close"]),
    ("ssh.remote_run", "Chạy lệnh trên Host qua ControlMaster, lỗi dễ đọc (AC-17, AC-18).",
     ["ssh_commands..ssh_remote", "connect_remote", "bridge_error"]),
    ("ssh.files", "Cây tệp và tệp trên Host: đọc, lưu, tạo, đổi tên, xoá, tải lên, tải về (AC-9, AC-10, AC-39 đến AC-46).",
     ["ssh_fetch", "ssh_delete_pending", "valid_path..ssh_dir", "ssh_files", "cksum_posix..valid_new_name", "check_parent..ssh_delete"]),
    ("ssh.finder", "Tìm tên tệp và tìm chữ trên Host, huỷ được (AC-24, AC-25).", ["ssh_search_running", "script_search..ssh_search"]),
    ("ssh.preview", "Đọc tài nguyên cho bản xem trước HTML (AC-34 đến AC-36, AC-54).", ["ssh_view_preview"]),
    ("ssh.workdir", "Thư mục hiện hành của từng tab, nhớ qua lần mở app (AC-48, AC-83).", ["script_cwd..ssh_cwd"]),
    ("ssh.copy_paste", "Chép từ tmux, gõ vào terminal, dán ảnh (AC-85, AC-108).", ["ssh_just_sent", "SSH_COPY_SECONDS..ssh_type", "SSH_IMAGE_MAX..ssh_paste_image"]),
    ("ssh.network", "Theo dõi mạng, địa chỉ Mac, tự nối lại (AC-113).", ["IFCONFIG..network_tick"]),
    ("ssh.ports", "Ports: mở, đóng, mở lại tunnel, cổng đang nghe trên Host (AC-81, AC-94, AC-96).", ["SSH_PORT_MAX..ssh_port_listening"]),
    ("ssh.workspace", "Không gian làm việc và lệnh lưu sẵn (AC-93, AC-95).", ["WORKSPACE_FILE..ssh_command_type"]),
    ("pages", "Ghép trang lúc khởi động (FR-70): Jenkins, Secret, SSH và phần dùng chung. Mã trang nằm ở cau/trang/ và ssh/.",
     ["UI..PAGE_SM"]),
    ("server", "Handler HTTP: kiểm Host, Origin, CSP, mọi tuyến đường GET/POST.", ["Handler"]),
    ("main", "Khởi động cầu: luồng nền, khoá app, server. Gọi từ vỏ devops_cau.py.", ["__main__"]),
]
# Hai bước, mỗi bước một commit ≤ 30 tệp mã (ADR-2 «ssh/* trước»): bước 1 tách config, activity, ssh/*, phần còn lại
# tạm ở cau/remaining.py (một module dài, chưa qua luật 800 dòng); bước 2 tách tiếp remaining và đưa trang ra cau/trang/.
GIAI_DOAN = 2
SPEC_1 = [x for x in SPEC if x[0] in ("config", "activity") or x[0].startswith("ssh.")] + [
    ("remaining", "Phần cầu chưa tách ở bước 1 của ADR-2: Jenkins, Secret, Argo, Setup, trang, Handler, khởi động.", ["*"])]
if GIAI_DOAN == 1:
    SPEC = SPEC_1
CO_TRANG = any(m == "pages" for m, _, _ in SPEC)
TRANG = {  # hằng trang → (tệp html, tệp css, tệp js) trong cau/trang/
    "PAGE": "jenkins",
    "PAGE_SM": "secret",
}
DAU_CSS, DAU_JS = "__PAGE_CSS__", "__PAGE_JS__"
NGOAI_LE = {  # tên → lý do ast khác bản gốc (ngoài chuẩn hoá module.tên)
    "JS_SHARED": "chuỗi hằng thành đọc cau/trang/chung.js; kiểm bằng sha256 giá trị",
    "PAGE": "chuỗi hằng thành ghép cau/trang/jenkins.*; kiểm bằng sha256 giá trị",
    "PAGE_SM": "chuỗi hằng thành ghép cau/trang/secret.*; kiểm bằng sha256 giá trị",
    # AC-129 (ADR-5, sau tách cầu): JS màn SSH là các module ssh/js/ nối bằng pages.ssh_js(). `chuyen` vẫn sinh bản
    # trước AC-129 (đọc ssh/trang.js); chạy lại thì phải giữ ssh_js() của cau/pages.py.
    "PAGE_SSH": "ghép ssh/js/*.js theo ssh/js/THU_TU (FR-72, AC-129) thay cho ssh/trang.js; kiểm bằng sha256 giá trị",
} if CO_TRANG else {}
# __file__ của bản gốc là devops_cau.py; trong gói là config.BRIDGE_FILE (cùng đường dẫn). Chuẩn hoá đổi ngược lại.
BRIDGE_FILE = "BRIDGE_FILE"


def ban_goc() -> str:
    return subprocess.run(["git", "-C", str(GOC), "show", f"{BAN_GOC}:cfm-devops-console/devops_cau.py"],
                          capture_output=True, text=True, check=True).stdout


# ── Tầm tên: tên nào trong một định nghĩa trỏ tới biến cấp module ──────────────────────────────────────────────────────
class Tam:
    def __init__(self, kieu: str, cha: "Tam | None"):
        self.kieu, self.cha, self.buoc, self.glob, self.nonloc = kieu, cha, set(), set(), set()

    def gan(self, ten: str):
        if ten in self.glob:
            return
        self.buoc.add(ten)


def thu_tam(goc: ast.AST) -> list[tuple[ast.Name, Tam]]:
    """Mọi nút Name kèm tầm của nó. Gọi la_toan_cuc sau khi duyệt xong (gán có thể nằm sau chỗ dùng)."""
    ra: list[tuple[ast.Name, Tam]] = []
    module = Tam("module", None)

    def gan_ham(t: Tam) -> Tam:  # NamedExpr trong comprehension gán vào tầm hàm gần nhất
        while t.kieu == "comp":
            t = t.cha
        return t

    def tham_so(a: ast.arguments, t: Tam):
        for x in a.posonlyargs + a.args + a.kwonlyargs + [y for y in (a.vararg, a.kwarg) if y]:
            t.gan(x.arg)

    def chu_thich(a: ast.arguments, t: Tam):
        for x in a.posonlyargs + a.args + a.kwonlyargs + [y for y in (a.vararg, a.kwarg) if y]:
            if x.annotation:
                di(x.annotation, t)

    def di(n: ast.AST, t: Tam):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
            t.gan(n.name)
            for d in n.decorator_list + n.args.defaults + [x for x in n.args.kw_defaults if x]:
                di(d, t)
            chu_thich(n.args, t)
            if n.returns:
                di(n.returns, t)
            m = Tam("func", t)
            tham_so(n.args, m)
            for s in n.body:
                di(s, m)
        elif isinstance(n, ast.Lambda):
            for d in n.args.defaults + [x for x in n.args.kw_defaults if x]:
                di(d, t)
            m = Tam("func", t)
            tham_so(n.args, m)
            di(n.body, m)
        elif isinstance(n, ast.ClassDef):
            t.gan(n.name)
            for d in n.decorator_list + n.bases + [k.value for k in n.keywords]:
                di(d, t)
            m = Tam("class", t)
            for s in n.body:
                di(s, m)
        elif isinstance(n, (ast.ListComp, ast.SetComp, ast.GeneratorExp, ast.DictComp)):
            di(n.generators[0].iter, t)
            m = Tam("comp", t)
            for i, g in enumerate(n.generators):
                if i:
                    di(g.iter, m)
                di(g.target, m)
                for c in g.ifs:
                    di(c, m)
            for x in ((n.key, n.value) if isinstance(n, ast.DictComp) else (n.elt,)):
                di(x, m)
        elif isinstance(n, ast.Name):
            if isinstance(n.ctx, (ast.Store, ast.Del)):
                t.gan(n.id)
            ra.append((n, t))
        elif isinstance(n, ast.Global):
            t.glob |= set(n.names)
        elif isinstance(n, ast.Nonlocal):
            t.nonloc |= set(n.names)
        elif isinstance(n, (ast.Import, ast.ImportFrom)):
            for a in n.names:
                t.gan((a.asname or a.name).split(".")[0])
        elif isinstance(n, ast.ExceptHandler):
            if n.name:
                t.gan(n.name)
            for c in ast.iter_child_nodes(n):
                di(c, t)
        elif isinstance(n, ast.NamedExpr):
            gan_ham(t).gan(n.target.id)
            ra.append((n.target, gan_ham(t)))
            di(n.value, t)
        elif isinstance(n, (ast.MatchAs, ast.MatchStar)) and n.name:
            t.gan(n.name)
            for c in ast.iter_child_nodes(n):
                di(c, t)
        else:
            for c in ast.iter_child_nodes(n):
                di(c, t)

    if isinstance(goc, ast.Module):
        for s in goc.body:
            di(s, module)
    else:
        di(goc, module)
    return ra


def la_toan_cuc(ten: str, t: Tam) -> bool:
    if ten in t.glob:
        return True
    if t.kieu == "module":
        return True
    if ten in t.nonloc or ten in t.buoc:
        return False
    p = t.cha
    while p is not None:
        if p.kieu == "module":
            return True
        if p.kieu != "class":
            if ten in p.glob:
                return True
            if ten in p.buoc or ten in p.nonloc:
                return False
        p = p.cha
    return True


def ten_toan_cuc(n: ast.AST) -> list[ast.Name]:
    return [x for x, t in thu_tam(n) if la_toan_cuc(x.id, t)]


# ── Bản gốc: các định nghĩa cấp module ───────────────────────────────────────────────────────────────────────────────
class DinhNghia:
    def __init__(self, ten: str, nut: ast.stmt, dau: int, cuoi: int):
        self.ten, self.nut, self.dau, self.cuoi = ten, nut, dau, cuoi  # dau..cuoi: dòng (1-based) kể cả comment phía trên


def ten_cua(n: ast.stmt) -> str | None:
    if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
        return n.name
    if isinstance(n, ast.Assign):
        t = n.targets[0]
        return (t.elts[0] if isinstance(t, ast.Tuple) else t).id
    if isinstance(n, (ast.AnnAssign, ast.AugAssign)):
        return n.target.id + ("+=" if isinstance(n, ast.AugAssign) else "")
    if isinstance(n, ast.If) and ast.unparse(n.test) == "__name__ == '__main__'":
        return "__main__"
    return None


def cac_ten_gan(n: ast.stmt) -> list[str]:
    if isinstance(n, ast.Assign):
        ra = []
        for t in n.targets:
            ra += [x.id for x in ([t] if isinstance(t, ast.Name) else t.elts)]
        return ra
    if isinstance(n, ast.AnnAssign):
        return [n.target.id]
    if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
        return [n.name]
    return []


def doc_goc(src: str):
    cay = ast.parse(src)
    dong = src.splitlines(keepends=True)
    defs: list[DinhNghia] = []
    imports: list[ast.stmt] = []
    truoc = 0
    for n in cay.body:
        if isinstance(n, (ast.Import, ast.ImportFrom)):
            imports.append(n)
            truoc = n.end_lineno
            continue
        if isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant) and n is cay.body[0]:
            truoc = n.end_lineno
            continue
        ten = ten_cua(n)
        if ten is None:
            raise SystemExit(f"không biết đặt dòng {n.lineno}: {ast.unparse(n)[:80]}")
        dau = truoc + 1
        while dau < n.lineno and not dong[dau - 1].strip():
            dau += 1
        if defs and defs[-1].cuoi >= n.lineno:
            raise SystemExit(f"hai câu lệnh chung một dòng {n.lineno}")
        defs.append(DinhNghia(ten, n, dau, n.end_lineno))
        truoc = n.end_lineno
    return cay, dong, defs, imports


# ── Chia tên vào module ──────────────────────────────────────────────────────────────────────────────────────────────
def chia(defs: list[DinhNghia], imports: list[ast.stmt]) -> dict[str, str]:
    """Bảng tên định nghĩa (DinhNghia.ten) → module."""
    thu_tu = [d.ten for d in defs]
    chu: dict[str, str] = {}
    for mod, _, ds in SPEC:  # tên ghi rõ trước, khoảng sau
        for x in ds:
            if ".." not in x and x != "*":
                if x not in thu_tu:
                    raise SystemExit(f"SPEC: không có {x}")
                if x in chu:
                    raise SystemExit(f"SPEC: {x} ở hai module")
                chu[x] = mod
    for mod, _, ds in SPEC:
        for x in ds:
            if ".." in x:
                a, b = x.split("..")
                for t in thu_tu[thu_tu.index(a): thu_tu.index(b) + 1]:
                    chu.setdefault(t, mod)
    for mod, _, ds in SPEC:  # "*": mọi hàm, lớp, khối __main__ còn lại
        if "*" in ds:
            for d in defs:
                if isinstance(d.nut, (ast.FunctionDef, ast.ClassDef, ast.If)):
                    chu.setdefault(d.ten, mod)
    # Hằng chưa có chủ: module duy nhất dùng nó, không thì config. Hằng của config chỉ được trỏ hằng của config.
    dung: dict[str, set[str]] = {}
    for d in defs:
        for n in ten_toan_cuc(d.nut):
            dung.setdefault(n.id, set()).add(d.ten)
    mo = [d.ten for d in defs if d.ten not in chu]
    ham = [t for t in mo if isinstance(next(d for d in defs if d.ten == t).nut, (ast.FunctionDef, ast.ClassDef))]
    if ham:
        raise SystemExit(f"SPEC chưa đặt hàm/lớp: {ham}")
    for t in mo:
        nguoi = {chu.get(x) for x in dung.get(t, ())} - {None}
        chu[t] = nguoi.pop() if len(nguoi) == 1 else "config"
    doi = True
    while doi:  # câu cấp module chỉ được trỏ module mình hoặc config (config không import ai): hằng nó trỏ về config
        doi = False
        for d in defs:
            if isinstance(d.nut, (ast.FunctionDef, ast.ClassDef, ast.If)):
                continue
            for n in ten_toan_cuc(d.nut):
                if n.id in mo and chu[n.id] not in ("config", chu[d.ten]):
                    chu[n.id], doi = "config", True
    for d in defs:  # câu += đi theo tên nó cộng
        if d.ten.endswith("+="):
            chu[d.ten] = chu[d.ten[:-2]]
    # Tên import từ module của Jig (from du_an import …): một chủ, như hằng.
    for n in imports:
        if isinstance(n, ast.ImportFrom) and not la_chuan(n.module):
            for a in n.names:
                t = a.asname or a.name
                nguoi = {chu.get(x) for x in dung.get(t, ())} - {None}
                chu[t] = nguoi.pop() if len(nguoi) == 1 else "config"
    return chu


STDLIB = set(sys.stdlib_module_names)


def la_chuan(module: str | None) -> bool:
    return (module or "").split(".")[0] in STDLIB


def ten_import(n: ast.stmt) -> list[str]:
    return [(a.asname or a.name).split(".")[0] for a in n.names]


# ── Sinh gói ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def bi_danh(mod: str) -> str:
    return mod.rsplit(".", 1)[-1]


def chen_tien_to(dong: list[str], dau: int, sua: list[tuple[int, int, str, str]]) -> str:
    """dong: các dòng của đoạn (bắt đầu ở dòng `dau` của tệp gốc). sua: (dòng, cột byte, tên cũ, chữ thay)."""
    dong = list(dong)
    for ln, col, cu, moi in sorted(sua, key=lambda x: (x[0], x[1]), reverse=True):
        s = dong[ln - dau]
        b = s.encode("utf-8")
        assert b[col:col + len(cu.encode())].decode() == cu, (ln, col, cu, s)
        dong[ln - dau] = (b[:col] + moi.encode() + b[col + len(cu.encode()):]).decode("utf-8")
    return "".join(dong)


def sinh(src: str) -> dict[str, str]:
    """Trả {đường tương đối: nội dung} của mọi tệp cần ghi."""
    cay, dong, defs, imports = doc_goc(src)
    chu = chia(defs, imports)
    ten_dn = {d.ten: d for d in defs}
    gan_boi: dict[str, str] = {}  # tên biến cấp module → tên định nghĩa gán nó
    for d in defs:
        for t in cac_ten_gan(d.nut):
            gan_boi[t] = d.ten
    owner = {t: chu[d] for t, d in gan_boi.items()}
    for n in imports:
        if isinstance(n, ast.ImportFrom) and not la_chuan(n.module):
            for a in n.names:
                owner[a.asname or a.name] = chu[a.asname or a.name]
    # global x trong hàm: x phải cùng chủ với hàm
    for d in defs:
        for x in ast.walk(d.nut):
            if isinstance(x, ast.Global):
                for t in x.names:
                    if owner.get(t) != chu[d.ten]:
                        raise SystemExit(f"{d.ten} ghi global {t} của {owner.get(t)}, phải cùng module {chu[d.ten]}")
    ra: dict[str, str] = {}
    import_goc = [n for n in imports if not (isinstance(n, ast.ImportFrom) and n.module == "__future__")]
    tep_trang: dict[str, str] = {}
    gia_tri = {}
    for t in ("JS_SHARED", *TRANG) if CO_TRANG else ():
        gia_tri[t] = ast.literal_eval(ten_dn[t].nut.value)
    if CO_TRANG:
        tep_trang["cau/trang/chung.js"] = gia_tri["JS_SHARED"]
    for t, ten in TRANG.items() if CO_TRANG else ():
        v = gia_tri[t]
        a = v.index("<style>\n", v.index("__CSS__")) + len("<style>\n")
        b = v.index("</style></head>", a)
        c = v.index("<script>\n", b) + len("<script>\n")
        e = v.rindex("</script></body></html>")
        assert DAU_CSS not in v and DAU_JS not in v
        tep_trang[f"cau/trang/{ten}.html"] = v[:a] + DAU_CSS + v[b:c] + DAU_JS + v[e:]
        tep_trang[f"cau/trang/{ten}.css"] = v[a:b]
        tep_trang[f"cau/trang/{ten}.js"] = v[c:e]
    thay_trang = {} if not CO_TRANG else {
        "JS_SHARED": 'JS_SHARED = (PAGE_DIR / "chung.js").read_text(encoding="utf-8")  # chèn vào mọi trang ở chỗ __CHUNG__\n',
        **{t: f'{t} = page_file("{ten}")\n' for t, ten in TRANG.items()},
    }
    for mod, doc, _ in SPEC:
        cua = [d for d in defs if chu[d.ten] == mod]
        if not cua:
            raise SystemExit(f"module {mod} rỗng")
        than: list[str] = []
        dung_mod: set[str] = set()
        ngoai: set[str] = set()
        cap_module: list[str] = []
        truoc_la_def = False
        for i, d in enumerate(cua):
            sua = []
            o_cap_module = []
            for n, t in ((x, t) for x, t in thu_tam(d.nut) if la_toan_cuc(x.id, t)):
                dung_mod.add(n.id)
                if n.id == "__file__":
                    moi = BRIDGE_FILE if mod == "config" else f"config.{BRIDGE_FILE}"
                    if mod != "config":
                        ngoai.add("config")
                    sua.append((n.lineno, n.col_offset, n.id, moi))
                    continue
                o = owner.get(n.id)
                if o is None or o == mod:
                    continue
                if not isinstance(n.ctx, ast.Load):
                    raise SystemExit(f"{d.ten} ghi {n.id} của {o}")
                ngoai.add(o)
                sua.append((n.lineno, n.col_offset, n.id, f"{bi_danh(o)}.{n.id}"))
                o_cap_module.append((n, o))
            if not isinstance(d.nut, (ast.FunctionDef, ast.ClassDef, ast.If)):
                cap_module += [f"{d.ten}→{o}.{n.id}" for n, o in o_cap_module if o != "config"]
            if d.ten == "__main__":
                chu_ = chen_tien_to(dong[d.dau - 1:d.cuoi], d.dau, sua)
                chu_ = chu_.replace('if __name__ == "__main__":', "def main() -> None:", 1)
            elif d.ten in thay_trang:
                chu_ = thay_trang[d.ten]
            else:
                chu_ = chen_tien_to(dong[d.dau - 1:d.cuoi], d.dau, sua)
            la_def = isinstance(d.nut, (ast.FunctionDef, ast.ClassDef, ast.If))
            if i:
                hong = 0
                k = d.dau - 1
                while k > 0 and not dong[k - 1].strip():
                    hong, k = hong + 1, k - 1
                hong = 2 if (la_def or truoc_la_def) else min(hong, 1)
                than.append("\n" * hong)
            than.append(chu_)
            truoc_la_def = la_def
        if cap_module:
            raise SystemExit(f"{mod}: câu cấp module trỏ module khác ngoài config: {cap_module}")
        if mod in ("config", "pages"):
            dung_mod.add("Path")  # BRIDGE_FILE, PAGE_DIR
        # import
        dau = ['"""' + doc + '"""\n\n', "from __future__ import annotations\n\n"]
        chuan, jig = [], []
        for n in import_goc:
            if isinstance(n, ast.Import):
                ten = ten_import(n)
                if ten[0] in dung_mod:
                    (chuan if ten[0] in STDLIB else jig).append(ast.unparse(n) + "\n")
            else:
                if la_chuan(n.module):
                    co = [a for a in n.names if (a.asname or a.name) in dung_mod]
                else:
                    co = [a for a in n.names if owner.get(a.asname or a.name) == mod]
                if co:
                    line = ast.unparse(ast.ImportFrom(module=n.module, names=co, level=0)) + "\n"
                    (chuan if la_chuan(n.module) else jig).append(line)
        goi = sorted(o for o in ngoai if "." not in o)
        goi_ssh = sorted(bi_danh(o) for o in ngoai if o.startswith("ssh."))
        # bí danh không được trùng tên đang dùng trong module
        dung_ten = set()
        for d in cua:
            for x in ast.walk(d.nut):
                if isinstance(x, ast.Name):
                    dung_ten.add(x.id)
                elif isinstance(x, ast.arg):
                    dung_ten.add(x.arg)
                elif isinstance(x, (ast.FunctionDef, ast.ClassDef)):
                    dung_ten.add(x.name)
        for b in goi + goi_ssh:
            if b in dung_ten:
                raise SystemExit(f"{mod}: bí danh {b} trùng tên trong module")
        khoi = []
        if chuan:
            khoi.append("".join(chuan))
        if jig:
            khoi.append("".join(jig))
        cau_imp = ""
        if goi:
            cau_imp += f"from cau import {', '.join(goi)}\n"
        if goi_ssh:
            cau_imp += f"from cau.ssh import {', '.join(goi_ssh)}\n"
        if cau_imp:
            khoi.append(cau_imp)
        if mod == "config":
            khoi.append(f'{BRIDGE_FILE} = str(Path(__file__).resolve().parent.parent / "devops_cau.py")'
                        "  # __file__ của bản một tệp: mọi đường dẫn cạnh cầu tính từ đây\n")
        if mod == "pages":
            khoi.append('PAGE_DIR = Path(__file__).resolve().parent / "trang"  # HTML, CSS, JS của trang Jenkins và Secret (ADR-2, như FR-70)\n\n\n'
                        "def page_file(name: str) -> str:\n"
                        f'    """<name>.html với {DAU_CSS}, {DAU_JS} thay bằng <name>.css, <name>.js. CSP chỉ cho nội tuyến nên ghép lúc khởi động."""\n'
                        '    read = lambda ext: (PAGE_DIR / f"{name}.{ext}").read_text(encoding="utf-8")\n'
                        f'    return read("html").replace("{DAU_CSS}", read("css")).replace("{DAU_JS}", read("js"))\n')
        noi = "".join(dau) + "\n".join(khoi) + "\n\n" + "".join(than)
        noi = noi.rstrip("\n") + "\n"
        duong = "cau/" + mod.replace(".", "/") + ".py"
        ra[duong] = noi
    ra["cau/__init__.py"] = ('"""Gói cầu của Jig (ADR-2). Vỏ devops_cau.py nạp mọi module theo MODULES và chuyển `C.x` tới module chủ của x."""\n\n'
                             "MODULES = (\n" + "".join(f'    "{m}",\n' for m, _, _ in SPEC) + ")\n")
    ra["cau/ssh/__init__.py"] = '"""Màn SSH: Host, tmux trên Mac và Host, terminal, tệp, Ports, không gian làm việc."""\n'
    ra.update(tep_trang)
    return ra


def module_cua(ten: str) -> str:
    _, _, defs, imports = doc_goc(ban_goc())
    return chia(defs, imports)[ten]


def vo(src: str) -> str:
    doc = ast.get_docstring(ast.parse(src), clean=False)
    return ('#!/usr/bin/env python3\n"""' + doc + "\n"
            "Mã ở gói cau/ (ADR-2). Tệp này là vỏ: app và launchd vẫn chạy `devops_cau.py`, test vẫn `import devops_cau as C`.\n"
            "`C.x` đọc và `C.x = …` ghi thẳng vào module chủ của x, nên gán đè trong test tác động đúng chỗ mọi module đọc.\n"
            '"""\n'
            "from __future__ import annotations\n\n"
            "import importlib as _importlib\n"
            "import sys as _sys\n"
            "import types as _types\n\n"
            "import cau as _cau\n\n\n"
            "def _owners() -> dict[str, _types.ModuleType]:\n"
            '    """Tên → module chủ. Tên import (os, du_an, Path, …) có ở nhiều module: lấy module nạp trước. Module của gói thì không."""\n'
            "    ra: dict[str, _types.ModuleType] = {}\n"
            "    for m in _cau.MODULES:\n"
            '        mod = _importlib.import_module("cau." + m)\n'
            "        for k, v in vars(mod).items():\n"
            '            if not k.startswith("__") and not (isinstance(v, _types.ModuleType) and v.__name__.startswith("cau.")):\n'
            "                ra.setdefault(k, mod)\n"
            "    return ra\n\n\n"
            "_OWNER = _owners()\n\n\n"
            "class _Shell(_types.ModuleType):\n"
            "    def __getattr__(self, name):\n"
            "        try:\n"
            "            return getattr(_OWNER[name], name)\n"
            "        except KeyError:\n"
            '            raise AttributeError(f"module devops_cau has no attribute {name!r}") from None\n\n'
            "    def __setattr__(self, name, value):\n"
            "        mod = _OWNER.get(name)\n"
            "        if mod is None:\n"
            "            super().__setattr__(name, value)\n"
            "        else:\n"
            "            setattr(mod, name, value)\n\n"
            "    def __delattr__(self, name):\n"
            "        mod = _OWNER.get(name)\n"
            "        if mod is None:\n"
            "            super().__delattr__(name)\n"
            "        else:\n"
            "            delattr(mod, name)\n\n\n"
            "_sys.modules[__name__].__class__ = _Shell\n\n"
            'if __name__ == "__main__":\n'
            f"    _cau.{module_cua('__main__')}.main()\n")


def chuyen():
    src = ban_goc()
    tep = sinh(src)
    tep["devops_cau.py"] = vo(src)
    for d in [*(GOC / "cau").rglob("*.py"), *(GOC / "cau" / "trang").glob("*")]:
        d.unlink()
    for duong, noi in tep.items():
        p = GOC / duong
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(noi, encoding="utf-8")
    for duong in sorted(tep):
        print(f"{len(tep[duong].splitlines()):5} {duong}")


# ── Kiểm ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
def module_trong_goi() -> list[str]:
    sys.path.insert(0, str(GOC))
    import cau
    return list(cau.MODULES)


class ChuanHoa(ast.NodeTransformer):
    def __init__(self, bi: set[str]):
        self.bi = bi

    def visit_Attribute(self, n: ast.Attribute):
        if isinstance(n.value, ast.Name) and n.value.id in self.bi:
            return ast.Name(id="__file__" if n.attr == BRIDGE_FILE else n.attr, ctx=n.ctx)
        return self.generic_visit(n)

    def visit_Name(self, n: ast.Name):
        if n.id == BRIDGE_FILE:
            return ast.Name(id="__file__", ctx=n.ctx)
        return n


def tuyen(cay: ast.AST) -> set[str]:
    ra = set()
    for n in ast.walk(cay):
        if isinstance(n, ast.Compare) and len(n.ops) == 1 and isinstance(n.ops[0], (ast.Eq, ast.In)):
            trai = ast.unparse(n.left)
            if trai in ("path", "self.path"):
                for c in ast.walk(n.comparators[0]):
                    if isinstance(c, ast.Constant) and isinstance(c.value, str) and c.value.startswith("/"):
                        ra.add(f"{trai} {c.value}")
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == "startswith" and ast.unparse(n.func.value) in ("path", "self.path"):
            ra |= {f"startswith {c.value}" for c in n.args if isinstance(c, ast.Constant)}
    return ra


def ns_handler(cay: ast.Module) -> ast.ClassDef:
    return next(n for n in cay.body if isinstance(n, ast.ClassDef) and n.name == "Handler")


def ham_cua(cay: ast.AST, ten: str):
    for n in ast.walk(cay):
        if isinstance(n, ast.FunctionDef) and n.name == ten:
            return n
    raise KeyError(ten)


def kiem() -> int:
    hong = 0

    def bao(dung: bool, chu: str):
        nonlocal hong
        hong += not dung
        print(f"{UNIT} {'OK ' if dung else 'SAI'} {chu}")

    src = ban_goc()
    cay_goc, _, defs, imports = doc_goc(src)
    mods = module_trong_goi()
    bi = {m.rsplit(".", 1)[-1] for m in mods}
    nguon = {m: (GOC / "cau" / (m.replace(".", "/") + ".py")).read_text(encoding="utf-8") for m in mods}
    cay_moi = {m: ast.parse(s) for m, s in nguon.items()}
    # 1. tập tên
    moi: dict[str, list[tuple[str, ast.stmt]]] = {}
    for m, c in cay_moi.items():
        for n in c.body:
            t = ten_cua(n) if not isinstance(n, (ast.Import, ast.ImportFrom, ast.Expr)) else None
            if t:
                moi.setdefault(t, []).append((m, n))
    ten_goc = {d.ten for d in defs} - {"__main__"}
    them = set(moi) - ten_goc - {BRIDGE_FILE, "PAGE_DIR", "page_file", "main", "ssh_js"}  # ssh_js: AC-129
    thieu = ten_goc - set(moi)
    hai = {t: [m for m, _ in v] for t, v in moi.items() if len(v) > 1}
    bao(not thieu and not them and not hai, f"1. tập tên: {len(ten_goc)} định nghĩa của bản gốc ở đúng một module"
        + (f"; thiếu {sorted(thieu)}" if thieu else "") + (f"; thêm {sorted(them)}" if them else "") + (f"; hai chỗ {hai}" if hai else ""))
    # 2. ast từng định nghĩa
    mod_main = module_cua("__main__")
    lech = []
    for d in defs:
        if d.ten == "__main__":
            sau = ham_cua(cay_moi[mod_main], "main").body
            truoc = d.nut.body
            a = ast.dump(ast.Module(body=[ChuanHoa(bi).visit(copy.deepcopy(x)) for x in sau], type_ignores=[]))
            b = ast.dump(ast.Module(body=truoc, type_ignores=[]))
        else:
            if d.ten not in moi or d.ten in NGOAI_LE:
                continue
            a = ast.dump(ChuanHoa(bi).visit(copy.deepcopy(moi[d.ten][0][1])))
            b = ast.dump(d.nut)
        if a != b:
            lech.append(d.ten)
    so_ham = sum(isinstance(d.nut, (ast.FunctionDef, ast.ClassDef)) for d in defs)
    bao(not lech, f"2. ast.dump trùng sau chuẩn hoá module.tên → tên: {len(defs) - len(NGOAI_LE)} định nghĩa ({so_ham} hàm và lớp, "
        f"khối __main__ = cau.{mod_main}.main); ngoại lệ {len(NGOAI_LE)}: " + ", ".join(f"{k} ({v})" for k, v in NGOAI_LE.items())
        + (f"; LỆCH {lech}" if lech else ""))
    # import: cùng module nguồn, không thêm thư viện ngoài
    goc_imp = {(n.module if isinstance(n, ast.ImportFrom) else a.name) for n in imports for a in n.names}
    moi_imp = set()
    for m, c in cay_moi.items():
        for n in c.body:
            if isinstance(n, ast.Import):
                moi_imp |= {a.name for a in n.names}
            elif isinstance(n, ast.ImportFrom) and n.module not in ("cau", "cau.ssh"):
                moi_imp.add(n.module)
    bao(moi_imp <= goc_imp, f"2b. import ngoài gói chỉ gồm module bản gốc đã import ({len(moi_imp)}/{len(goc_imp)})"
        + (f"; thêm {sorted(moi_imp - goc_imp)}" if moi_imp - goc_imp else ""))
    # 2c. không tên nào treo: mọi tên toàn cục trong từng module có định nghĩa, import hay là builtin.
    #     Bộ dò tầm tên đối chiếu symtable của chính Python trên bản gốc.
    import builtins
    import symtable
    treo = []
    for m, c in cay_moi.items():
        co = set(dir(builtins)) | {"__file__", "__name__"}
        for n in c.body:
            if isinstance(n, (ast.Import, ast.ImportFrom)):
                co |= set(ten_import(n))
            else:
                co |= set(cac_ten_gan(n)) | ({n.target.id} if isinstance(n, ast.AugAssign) else set())
        treo += [f"{m}.{x.id}" for x in ten_toan_cuc(c) if x.id not in co]
    st = {t.get_name(): t for t in symtable.symtable(src, "goc", "exec").get_children()}

    def st_glob(t):
        ra = {x.get_name() for x in t.get_symbols() if x.is_global() and (x.is_referenced() or x.is_assigned())}
        for k in t.get_children():
            ra |= st_glob(k)
        return ra
    def bo_chu_thich(f: ast.FunctionDef) -> ast.FunctionDef:  # chú thích kiểu thuộc tầm module, symtable của hàm không có
        f = copy.deepcopy(f)
        for x in ast.walk(f):
            if isinstance(x, ast.arg):
                x.annotation = None
            elif isinstance(x, ast.FunctionDef):
                x.returns = None
            elif isinstance(x, ast.AnnAssign):
                x.annotation = ast.Constant(value=None)
        return f
    khac_st = [d.ten for d in defs if isinstance(d.nut, ast.FunctionDef)
               and {x.id for x in ten_toan_cuc(bo_chu_thich(d.nut))} != st_glob(st[d.ten])]
    bao(not treo and not khac_st, f"2c. không tên treo trong {len(cay_moi)} module; bộ dò tầm tên khớp symtable ở {sum(isinstance(d.nut, ast.FunctionDef) for d in defs)} hàm"
        + (f"; treo {sorted(set(treo))}" if treo else "") + (f"; khác symtable {khac_st}" if khac_st else ""))
    # 3. trang
    # Bản gốc đọc ssh/trang.js; từ AC-129 JS màn SSH là các module ở ssh/js/ (FR-72). Cho bản gốc chạy trong thư mục tạm
    # trỏ về cây hiện tại, ssh/trang.js ở đó là chuỗi ghép theo ssh/js/THU_TU, nên mục 3 vẫn so cách ghép trang của hai bản.
    import devops_cau as C
    import tempfile
    tam = Path(tempfile.mkdtemp(prefix="tach-cau-"))
    for x in GOC.iterdir():
        if x.name not in ("ssh", "devops_cau.py"):  # __file__ không là symlink, kẻo resolve() quay về cây thật
            (tam / x.name).symlink_to(x)
    (tam / "ssh").mkdir()
    for x in (GOC / "ssh").iterdir():
        (tam / "ssh" / x.name).symlink_to(x)
    if not (GOC / "ssh" / "trang.js").exists():
        from cau import pages as trang_cau
        (tam / "ssh" / "trang.js").write_text(trang_cau.ssh_js(), encoding="utf-8")
    ns: dict = {"__file__": str(tam / "devops_cau.py"), "__name__": "ban_goc"}
    exec(compile(src, str(GOC / "devops_cau.py"), "exec"), ns)  # bản gốc, không chạy khối __main__
    import atexit
    import shutil
    atexit.register(shutil.rmtree, tam, True)  # SHELL, SETTINGS_FILE của bản gốc trỏ vào đây, còn đọc ở dưới
    sha = lambda s: hashlib.sha256(s.encode("utf-8")).hexdigest()
    cac_trang = {}
    for t in ("PAGE", "PAGE_SM", "PAGE_SSH", "JS_SHARED", "CSS", "UI"):
        cac_trang[t] = (sha(ns[t]), sha(getattr(C, t)))
    ghep = lambda g: {
        "/jenkins": g["PAGE"].replace("__CSS__", g["CSS"]).replace("__CHUNG__", g["JS_SHARED"]).replace("__ENV__", json.dumps(g["ENV_ORDER"])).replace("__REPO__", json.dumps(g["SERVICES"])),
        "/secret": g["PAGE_SM"].replace("__CSS__", g["CSS"]).replace("__CHUNG__", g["JS_SHARED"]).replace("__ENV__", json.dumps(g["SM_ENV"])),
        "/ssh": g["PAGE_SSH"].replace("__CSS__", g["CSS"]).replace("__CHUNG__", g["JS_SHARED"]),
        "/": g["SHELL"].read_text(encoding="utf-8").replace("/*__UI__*/", g["UI"]),
        "/cai-dat": g["SETTINGS_FILE"].read_text(encoding="utf-8").replace("__CSS__", g["CSS"]).replace("__CHUNG__", g["JS_SHARED"]),
        "/api": g["PAGE_API"].read_text(encoding="utf-8").replace("__CSS__", g["CSS"]).replace("__CHUNG__", g["JS_SHARED"]),
    }
    g_moi = {k: getattr(C, k) for k in ("PAGE", "PAGE_SM", "PAGE_SSH", "JS_SHARED", "CSS", "UI", "ENV_ORDER", "SERVICES", "SM_ENV", "SHELL", "SETTINGS_FILE", "PAGE_API")}
    for k, v in ghep(ns).items():
        cac_trang["GET " + k] = (sha(v), sha(ghep(g_moi)[k]))
    sai = [k for k, (a, b) in cac_trang.items() if a != b]
    bao(not sai, f"3. sha256 trùng: {len(cac_trang)} trang và khối ghép" + (f"; LỆCH {sai}" if sai else ""))
    for k, (a, b) in cac_trang.items():
        print(f"       {k:14} {a[:16]} {'=' if a == b else '≠'} {b[:16]}")
    class Gia:  # Handler giả: ghi lại tiêu đề _send gửi
        def __init__(self):
            self.h, self.wfile = [], io.BytesIO()
        send_response = lambda self, c: self.h.append(("code", c))
        send_header = lambda self, k, v: self.h.append((k, v))
        end_headers = lambda self: None
    a, b = Gia(), Gia()
    ns["Handler"]._send(a, b"x")
    C.Handler._send(b, b"x")
    bao(a.h == b.h and any(k == "Content-Security-Policy" for k, _ in a.h), f"3b. tiêu đề phản hồi (CSP, nosniff, …) trùng: {len(a.h) - 1} tiêu đề")
    # 4. tuyến đường
    a, b = tuyen(ns_handler(cay_goc)), tuyen(cay_moi[module_cua("Handler")])
    bao(a == b and a, f"4. tuyến đường trùng: {len([x for x in a if 'self.path' in x])} POST/so self.path, {len([x for x in a if not 'self.path' in x])} GET/startswith"
        + (f"; khác {sorted(a ^ b)}" if a != b else ""))
    # 5. chủ, vỏ, cỡ, ranh giới
    owner = object.__getattribute__(C, "_OWNER") if False else C.__dict__["_OWNER"]
    xung = []
    for m in mods:
        mod = sys.modules["cau." + m]
        for k, v in vars(mod).items():
            if k.startswith("__") or (isinstance(v, types.ModuleType) and v.__name__.startswith("cau.")):
                continue
            if owner[k] is not mod and getattr(owner[k], k) is not v:
                xung.append(f"{k}: {owner[k].__name__} và cau.{m}")
            if owner[k] is not mod and k in ten_goc:
                xung.append(f"{k} của bản gốc có ở cau.{m} ngoài chủ {owner[k].__name__}")
    bao(not xung, f"5a. mỗi tên một chủ ({len(owner)} tên)" + (f"; {xung}" if xung else ""))
    thu = []
    for k, cu in (("HOST_KEEP", None), ("ssh_tmux", None), ("ssh_sessions", None)):
        mod = owner[k]
        cu = getattr(mod, k)
        canh = object()
        setattr(C, k, canh)
        thu.append(getattr(mod, k) is canh and getattr(C, k) is canh and k not in C.__dict__)
        setattr(C, k, cu)
    bao(all(thu), "5b. vỏ: C.x đọc và C.x = … ghi ở module chủ (HOST_KEEP, ssh_tmux, ssh_sessions)")
    dai = {f"cau/{m.replace('.', '/')}.py": len(s.splitlines()) for m, s in nguon.items()}
    qua = {k: v for k, v in dai.items() if v > TRAN_DONG and k != "cau/remaining.py"}  # remaining: chỉ có ở bước 1
    tru = "cau/remaining.py" in dai
    bao(not qua, f"5c. mọi module ≤ {TRAN_DONG} dòng" + (" trừ cau/remaining.py của bước 1" if tru else "")
        + f" (dài nhất {max(v for k, v in dai.items() if k != 'cau/remaining.py')})" + (f"; quá {qua}" if qua else ""))
    cam = []
    for m, c in cay_moi.items():
        for n in ast.walk(c):
            if isinstance(n, ast.ImportFrom) and n.module in ("cau", "cau.ssh"):
                ten = {a.name for a in n.names}
                if m == "config":
                    cam.append("config import " + ",".join(ten))
                if m.startswith("ssh.") and ten & {"jenkins", "sm", "argo", "remaining"}:
                    cam.append(f"{m} import {ten & {'jenkins', 'sm', 'argo', 'remaining'}}")
    bao(not cam, "5d. ranh giới import: config không import gói, ssh/* không import jenkins, sm, argo" + (f"; {cam}" if cam else ""))
    return 1 if hong else 0


def bang():
    src = ban_goc()
    _, _, defs, imports = doc_goc(src)
    chu = chia(defs, imports)
    for mod, _, _ in SPEC:
        print(f"{mod}: " + ", ".join(d.ten for d in defs if chu[d.ten] == mod))


if __name__ == "__main__":
    lenh = sys.argv[1:2]
    if lenh == ["chuyen"]:
        chuyen()
    elif lenh == ["bang"]:
        bang()
    else:
        sys.exit(kiem())

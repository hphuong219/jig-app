#!/usr/bin/env python3
"""luong_cau.py — D-129, AC-713: kiểm tĩnh luật luồng của cầu (ast, không grep).

    python3 tests/luong_cau.py

Phạm vi: cau/*.py, man/*/cau/*.py (gồm SSH), nguon/**/*.py. Loại tests/, man/*/tests/ và tệp chạy trong tiến trình con (D-130):
nguon/gitlab/gl_cmd.py, nguon/jenkins/quyen_doc.py, nguon/aws/sm_boto.py, nguon/jenkins/wf_cfm.py, nguon/jenkins/waiting_read.py, doi_chieu_env.py
(doi_chieu_env.py nằm ở gốc, chạy qua COMPARE_PY của man/secret/cau/sm.py, PRD v3.3).

Luật:
  L1 pool: X.submit(…) mà X không phải runner, trừ X.submit(contextvars.copy_context().run, …); X.map(…) khi X là pool (tên gán từ lớp pool luồng).
  L2 luồng: lời gọi lớp Thread của threading ngoài cau/owner.py, trừ target=contextvars.Context().run.
  L3 ghi đệm: runner.memory[…] = … (hay update/setdefault) ngoài cau/runner.py.
  L4 hàm riêng: runner._… (đọc, gọi hay import) từ ngoài cau/.
  L5 thứ tự khoá (AC-712): trong cau/runner.py, thân mọi `with _flights_lock:` không chạm du_an.guard, memory.pop/clear/popitem, del memory[…],
     delete_buffer, drop_memory, _bump, _bump_mau (AC-730). Thứ tự đúng: du_an.guard rồi _flights_lock.
  L6 SSH không ghim Project: trong man/ssh/cau/ không gọi (hay import) owner.spawn, du_an.pin.

Miễn trừ khoá theo (tệp, hàm bao ngoài gần nhất, luật) kèm số lời gọi: thêm một lời gọi vào cùng hàm vẫn đỏ; mục không còn khớp đúng số cũng đỏ
(danh sách không mục nát; bớt được chỗ vi phạm thì hạ số hay xoá dòng). Mã mới cần miễn trừ: chủ màn đề nghị qua jig-lead, jig-svc-loi thêm dòng.
Phần cuối tự thử luật bằng bản sửa trong bộ nhớ của chính các tệp thật (falsifier của PRD), không ghi tệp nào.
"""
import ast
import functools
import sys
from collections import Counter
from pathlib import Path

G = Path(__file__).resolve().parent.parent
CON = {"nguon/gitlab/gl_cmd.py", "nguon/jenkins/quyen_doc.py", "nguon/aws/sm_boto.py", "nguon/jenkins/wf_cfm.py", "nguon/jenkins/waiting_read.py", "doi_chieu_env.py"}
LOP_POOL = ("ThreadPoolExecutor", "ProcessPoolExecutor")
CHEP = "contextvars.copy_context().run"
NGU_CANH = "contextvars.Context().run"
LOP_LUONG = "threading." + "Thread"  # ghép chữ: nhãn không chứa nguyên mẫu (bẫy tự khớp, plan/jig-svc-ssh.md §2)

# (tệp, hàm, luật): số lời gọi. Lý do theo người cấp (D-129, plan/jig-svc-loi.md §2, plan/jig-svc-ssh.md §2).
MIEN = {
    ("cau/main.py", "main", "L2"): 2,  # khởi động, chưa có request hay Project (jig-svc-loi)
    ("nguon/aws/sso.py", "start", "L2"): 1,  # đăng nhập SSO nền (D-129, sso.py:214; jig-svc-secret)
    ("man/setup/cau/midnight.py", "check_all", "L1"): 1,  # ex.map với copy_context() từng việc (jig-svc-setup)
    ("man/setup/cau/midnight.py", "_versions_bg.go", "L1"): 1,  # luồng nền của cả Mac, không mang Project (jig-svc-setup)
    ("man/argo/cau/argo.py", "_remember", "L3"): 1,  # ánh xạ argo-tv ghi dưới du_an.guard (jig-svc-argo)
    ("man/argo/cau/argo.py", "_cani", "L3"): 1,  # đệm can-i (jig-svc-argo)
    ("man/argo/cau/argo.py", "_seen", "L3"): 1,  # argo-ngoai (jig-svc-argo)
    # SSH: nguyên văn plan/jig-svc-ssh.md §2 (vòng sống suốt đời cầu hay theo phiên terminal, không thuộc Project; không đổi sang owner.spawn)
    ("man/ssh/cau/__init__.py", "startup", "L2"): 2,
    ("man/ssh/cau/events.py", "status_join", "L2"): 1,
    ("man/ssh/cau/pty.py", "View.run", "L2"): 1,
    ("man/ssh/cau/sessions.py", "ssh_open", "L2"): 2,
    ("man/ssh/cau/sessions.py", "reconnect_tabs", "L2"): 1,
    ("man/ssh/cau/mac_tmux.py", "sync_tab_names", "L2"): 1,
    ("man/ssh/cau/mac_tmux.py", "claude_tab", "L2"): 1,
    ("man/ssh/cau/workspace.py", "ssh_restore", "L2"): 1,
    ("man/ssh/cau/preview.py", "ssh_view_preview", "L1"): 1,
}


def pham_vi():
    tep = sorted(G.glob("cau/*.py")) + sorted(G.glob("man/*/cau/*.py")) + sorted(G.glob("nguon/**/*.py"))
    return {str(p.relative_to(G)): p.read_text(encoding="utf-8") for p in tep if str(p.relative_to(G)) not in CON}


def la_runner(n):
    s = ast.unparse(n)
    return s == "runner" or s.endswith(".runner")


@functools.lru_cache(maxsize=None)
def quet(ten, src):
    """Trả [(luật, hàm, dòng, mã)] của một tệp."""
    cay = ast.parse(src, ten)
    ra = []
    ssh = ten.startswith("man/ssh/cau/")
    ngoai_cau = not ten.startswith("cau/")
    pools = set()
    for n in ast.walk(cay):  # tên pool: with Lớp(…) as X, X = Lớp(…) (ở module hay trong hàm)
        if isinstance(n, ast.withitem) and isinstance(n.context_expr, ast.Call) and n.optional_vars is not None:
            if ast.unparse(n.context_expr.func).split(".")[-1] in LOP_POOL:
                pools.add(ast.unparse(n.optional_vars))
        if isinstance(n, (ast.Assign, ast.AnnAssign)) and isinstance(n.value, ast.Call) and ast.unparse(n.value.func).split(".")[-1] in LOP_POOL:
            for t in n.targets if isinstance(n, ast.Assign) else [n.target]:
                pools.add(ast.unparse(t))

    def them(luat, ham, n):
        ra.append((luat, ham, n.lineno, ast.unparse(n)[:90]))

    def di(nut, ham, khoa_bay):
        for c in ast.iter_child_nodes(nut):
            h, kb = ham, khoa_bay
            if isinstance(c, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                h = f"{ham}.{c.name}" if ham else c.name
            if isinstance(c, ast.Call):
                f = c.func
                fs = ast.unparse(f)
                if isinstance(f, ast.Attribute) and f.attr == "submit" and not la_runner(f.value) and not (c.args and ast.unparse(c.args[0]) == CHEP):
                    them("L1", h, c)
                if isinstance(f, ast.Attribute) and f.attr == "map" and (ast.unparse(f.value) in pools or isinstance(f.value, ast.Call) and ast.unparse(f.value.func).split(".")[-1] in LOP_POOL):
                    them("L1", h, c)
                if fs in (LOP_LUONG, "Thread") and ten != "cau/owner.py" and not any(k.arg == "target" and ast.unparse(k.value) == NGU_CANH for k in c.keywords):
                    them("L2", h, c)
                if ten != "cau/runner.py" and isinstance(f, ast.Attribute) and f.attr in ("update", "setdefault", "__setitem__") and isinstance(f.value, ast.Attribute) and f.value.attr == "memory" and la_runner(f.value.value):
                    them("L3", h, c)
                if ssh and (fs.endswith("owner.spawn") or fs.endswith("du_an.pin")):
                    them("L6", h, c)
                if kb and ten == "cau/runner.py" and (fs.split(".")[-1] in ("delete_buffer", "drop_memory", "_bump", "_bump_mau") or fs in ("memory.pop", "memory.clear", "memory.popitem", "dict.pop", "dict.clear")):
                    them("L5", h, c)
            if isinstance(c, (ast.Assign, ast.AugAssign, ast.AnnAssign)) and ten != "cau/runner.py":
                for t in c.targets if isinstance(c, ast.Assign) else [c.target]:
                    if isinstance(t, ast.Subscript) and isinstance(t.value, ast.Attribute) and t.value.attr == "memory" and la_runner(t.value.value):
                        them("L3", h, c)
            if kb and ten == "cau/runner.py":
                if isinstance(c, ast.Attribute) and ast.unparse(c).endswith("du_an.guard"):
                    them("L5", h, c)
                if isinstance(c, ast.Delete) and any(isinstance(t, ast.Subscript) and ast.unparse(t.value) == "memory" for t in c.targets):
                    them("L5", h, c)
            if ngoai_cau and isinstance(c, ast.Attribute) and c.attr.startswith("_") and not c.attr.startswith("__") and la_runner(c.value):
                them("L4", h, c)
            if isinstance(c, ast.ImportFrom) and c.module:
                tu = c.module.split(".")[-1]
                if ngoai_cau and tu == "runner" and any(a.name.startswith("_") for a in c.names):
                    them("L4", h, c)
                if ssh and any((tu, a.name) in (("owner", "spawn"), ("du_an", "pin")) for a in c.names):
                    them("L6", h, c)
            if isinstance(c, (ast.With, ast.AsyncWith)) and any(ast.unparse(i.context_expr).split(".")[-1] == "_flights_lock" for i in c.items):
                di(ast.Module(body=c.items, type_ignores=[]), h, kb)  # `with du_an.guard, _flights_lock:` là đúng thứ tự: chỉ thân mới coi là đang giữ khoá
                di(ast.Module(body=c.body, type_ignores=[]), h, True)
            else:
                di(c, h, kb)

    di(cay, "", False)
    return tuple(ra)


def doi_chieu(nguon):
    """Trả (danh sách lỗi, Counter vi phạm) của cả bộ tệp."""
    dem, cho = Counter(), {}
    for ten, src in nguon.items():
        for luat, ham, dong, ma in quet(ten, src):
            k = (ten, ham or "<module>", luat)
            dem[k] += 1
            cho.setdefault(k, []).append(f"{ten}:{dong} {ma}")
    loi = []
    for k, n in sorted(dem.items()):
        if n != MIEN.get(k, 0):
            loi.append(f"{k[2]} {k[0]} {k[1]}: {n} chỗ, miễn trừ {MIEN.get(k, 0)} — " + " | ".join(cho[k]))
    for k, n in sorted(MIEN.items()):
        if k not in dem:
            loi.append(f"{k[2]} {k[0]} {k[1]}: miễn trừ {n} nhưng không còn chỗ nào khớp (xoá dòng miễn trừ)")
    return loi, dem


sai = 0


def check(ten, ok, chi_tiet=None):
    global sai
    if not ok:
        sai += 1
    print(("  ok   " if ok else "  HONG ") + ten, flush=True)
    if not ok and chi_tiet:
        for d in chi_tiet if isinstance(chi_tiet, list) else [chi_tiet]:
            print("         " + str(d), flush=True)


THAT = pham_vi()
loi, dem = doi_chieu(THAT)
print(f"luong_cau: {len(THAT)} tệp, {sum(dem.values())} chỗ khớp luật, {len(MIEN)} dòng miễn trừ", flush=True)
check("AC-713: mã cầu theo luật luồng D-129 (L1–L6), miễn trừ khớp đúng số", not loi, loi)
check("AC-713: phạm vi có đủ cau/, man/*/cau/ (gồm SSH), nguon/*/", all(any(t.startswith(p) for t in THAT) for p in ("cau/", "man/ssh/cau/", "man/secret/cau/", "nguon/aws/", "nguon/jenkins/")))
check("AC-713: tệp tiến trình con không bị quét (D-130)", not CON & set(THAT), sorted(CON & set(THAT)))


# ── Falsifier: sửa trong bộ nhớ của tệp thật, luật phải đỏ đúng chỗ.
def do_o(nguon, luat, ten, ham):
    loi, _ = doi_chieu(nguon)
    return any(x.startswith(f"{luat} {ten} {ham}:") for x in loi), loi


def ham_dau(ten):
    for n in ast.parse(THAT[ten]).body:
        if isinstance(n, ast.FunctionDef):
            return n


def chen(ten, dong_ma):
    """Chèn một dòng vào đầu thân hàm đầu tiên của tệp; trả (nguồn mới, tên hàm)."""
    f = ham_dau(ten)
    d = f.body[0].lineno - 1
    dong = THAT[ten].split("\n")
    lui = len(dong[d]) - len(dong[d].lstrip())
    dong.insert(d, " " * lui + dong_ma)
    return {**THAT, ten: "\n".join(dong)}, f.name


sec = next(t for t in sorted(THAT) if t.startswith("man/secret/cau/") and ham_dau(t))
n2, h2 = chen(sec, "ex.submit(print)")
check(f"falsifier: ex.submit trần chèn vào {sec} thì đỏ L1", do_o(n2, "L1", sec, h2)[0])
n2, h2 = chen(sec, "ex.submit(contextvars.copy_context().run, print)")
check("đối chứng: submit(contextvars.copy_context().run, …) không đỏ", not do_o(n2, "L1", sec, h2)[0])
n2, h2 = chen(sec, "runner.submit(print)")
check("đối chứng: runner.submit không đỏ", not do_o(n2, "L1", sec, h2)[0])
n2, h2 = chen(sec, "with " + LOP_POOL[0] + "(4) as tp:\n        list(tp.map(print, [1]))")
check("falsifier: pool.map trong màn thì đỏ L1 (bên gọi là pool)", do_o(n2, "L1", sec, h2)[0])
n2, h2 = chen(sec, "list({}.map(print))")
check("đối chứng: .map của thứ không phải pool không đỏ", not do_o(n2, "L1", sec, h2)[0])

SS = "man/ssh/cau/sessions.py"
cu = next(ast.unparse(c.func) for c in ast.walk(next(n for n in ast.walk(ast.parse(THAT[SS])) if isinstance(n, ast.FunctionDef) and n.name == "ssh_open")) if isinstance(c, ast.Call) and ast.unparse(c.func) in (LOP_LUONG, "Thread"))
vi_tri = THAT[SS].index("def ssh_open")
moi = THAT[SS][:vi_tri] + THAT[SS][vi_tri:].replace(cu + "(", "owner.spawn(", 1)
ok, l = do_o({**THAT, SS: moi}, "L6", SS, "ssh_open")
check("falsifier: sessions.py ssh_open đổi một luồng sang owner.spawn thì đỏ L6", ok)
check("falsifier: … và số luồng của ssh_open lệch miễn trừ (đỏ L2)", do_o({**THAT, SS: moi}, "L2", SS, "ssh_open")[0])
n2 = {**THAT, SS: THAT[SS].replace("def ssh_open", "from cau.du_an import pin\ndef ssh_open", 1)}
check("falsifier: import du_an.pin vào SSH thì đỏ L6", do_o(n2, "L6", SS, "<module>")[0])
dau = THAT[SS][vi_tri:].index(cu + "(")
moi = THAT[SS][:vi_tri + dau] + cu + "(target=print).start(); " + THAT[SS][vi_tri + dau:]
check("falsifier: lời gọi luồng thứ 3 trong ssh_open thì đỏ (đếm số)", do_o({**THAT, SS: moi}, "L2", SS, "ssh_open")[0])
n2, h2 = chen(SS, LOP_LUONG + "(target=contextvars.Context().run, args=(print,))")
check("đối chứng: Thread(target=contextvars.Context().run, …) không đỏ", not do_o(n2, "L2", SS, h2)[0])

RN = "cau/runner.py"
f = next(n for n in ast.walk(ast.parse(THAT[RN])) if isinstance(n, ast.With) and ast.unparse(n.items[0].context_expr) == "_flights_lock")
dong = THAT[RN].split("\n")
lui = len(dong[f.body[0].lineno - 1]) - len(dong[f.body[0].lineno - 1].lstrip())
for chen_ma, ten_ca in (("with du_an.guard:\n" + " " * (lui + 4) + "pass", "with du_an.guard"), ("memory.pop('x', None)", "memory.pop"), ("delete_buffer('x')", "delete_buffer"), ("_bump('x')", "_bump"), ("_bump_mau('s', 'x|')", "_bump_mau (AC-730)")):
    d2 = dong[:]
    d2.insert(f.body[0].lineno - 1, " " * lui + chen_ma)
    loi2, _ = doi_chieu({**THAT, RN: "\n".join(d2)})
    check(f"falsifier: {ten_ca} trong thân with _flights_lock của runner thì đỏ L5", any(x.startswith(f"L5 {RN} ") for x in loi2), loi2[:3])

loi2, _ = doi_chieu({**THAT, RN: THAT[RN] + "\n\ndef _thu_thu_tu():\n    with du_an.guard, _flights_lock:\n        pass\n"})
check("đối chứng: with du_an.guard, _flights_lock (đúng thứ tự) không đỏ L5", not any(x.startswith(f"L5 {RN} ") for x in loi2), loi2[:3])

GT = next(t for t in sorted(THAT) if t.startswith("man/git/cau/") and ham_dau(t))
n2, h2 = chen(GT, "runner.memory['k'] = (0, 1)")
check(f"falsifier: runner.memory[k] = v chèn vào {GT} thì đỏ L3", do_o(n2, "L3", GT, h2)[0])
n2, h2 = chen(GT, "runner._flights.clear()")
check(f"falsifier: runner._flights từ {GT} thì đỏ L4", do_o(n2, "L4", GT, h2)[0])
n2, h2 = chen("nguon/aws/sso.py", LOP_LUONG + "(target=print).start()")
check("falsifier: luồng thứ hai trong hàm đầu của nguon/aws/sso.py thì đỏ L2", do_o(n2, "L2", "nguon/aws/sso.py", h2)[0])

k_mien = next(iter(MIEN))
bo = {**THAT, k_mien[0]: "pass\n"}
check("falsifier: miễn trừ không còn khớp thì đỏ (danh sách không mục nát)", any("không còn chỗ nào khớp" in x and k_mien[0] in x for x in doi_chieu(bo)[0]))

print(("HONG " if sai else "XANH ") + f"luong_cau: {sai} check hỏng", flush=True)
sys.exit(1 if sai else 0)

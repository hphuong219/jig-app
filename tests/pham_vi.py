#!/usr/bin/env python3
"""pham_vi.py — FR-133, FR-134 ở cầu: phạm vi Project của yêu cầu, luồng nền, tiến trình con, kế hoạch, bộ đệm, job (AC-201 đến AC-204).

    python3 tests/pham_vi.py                    cầu như bản phát hành: bắt buộc header ở đường ghi
    python3 tests/pham_vi.py --khong-bat-buoc   chưa bắt buộc: trang chưa gửi header vẫn chạy ở Project đang dùng

Không gọi mạng ngoài loopback: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm, jenkins_cfm.py, aws_sm.py, argo_token.py đều là bản giả.
Hai Project «pay» và «tool» cùng có repo `svc`, env, nhóm GitLab, tag AWS khác nhau.
"""
import atexit
import contextvars
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-pv-"))
atexit.register(shutil.rmtree, T, True)
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"), CAU_VAI_MAC_DINH="ops")
os.environ.pop("JIG_DU_AN", None)
with socket.socket() as sk:
    sk.bind(("127.0.0.1", 0))
    PORT = sk.getsockname()[1]
os.environ["CAU_PORT"] = str(PORT)
(T / "goc").mkdir()
(T / "cfg").mkdir()
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text("")
(T / "goc/.skills/aws-sm/scripts").mkdir(parents=True)
RP = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": RP("pay", "svc", "pay-rieng"),
       "khuon": {"kieu": "node", "repos": {r: {"muc": "chua_ho_tro", "khuon": "", "ly_do": ""} for r in ("svc", "pay-rieng")}}}
TOOL = {"ma": "tool", "ten": "Tool", "sm_tag": "tag-tool", "envs": ["DEV", "QA", "PREPROD"], "gitlab_nhom": "g/tool", "repos": RP("tool", "svc", "tool-rieng"),
        "khuon": {"kieu": "node", "repos": {r: {"muc": "chua_ho_tro", "khuon": "", "ly_do": ""} for r in ("svc", "tool-rieng")}}}  # đã quét mã, không so được: Compare không tự chạy
DS = T / "goc/du-an.json"
DS.write_text(json.dumps({"dang": "pay", "ds": [PAY, TOOL], "ghi_de": {}}), encoding="utf-8")

import du_an  # noqa: E402

sai = so = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai, so
    so += 1
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""), flush=True)
    sai += not ok


def loi(f, kieu=Exception) -> str:
    try:
        f()
    except kieu as e:
        return str(e) or type(e).__name__
    return ""


# ── AC-201 (W19-1): scope và proxy
# AC-411 (D-80): ENV_JENKINS["prod"] luôn là PROD (không trượt sang env cao nhất), AUTO_APPROVE luôn có PROD
NAY = {"services": {"svc": "nhom-pay", "pay-rieng": "nhom-pay"}, "env": ["SIT", "UAT"], "sm": ["sit", "uat", "prod"], "jk": {"sit": "SIT", "uat": "UAT", "prod": "PROD"}, "tu": {"UAT", "PROD"}}
KIA = {"services": {"svc": "nhom-tool", "tool-rieng": "nhom-tool"}, "env": ["DEV", "QA", "PREPROD"], "sm": ["dev", "qa", "preprod", "prod"],
       "jk": {"dev": "DEV", "qa": "QA", "preprod": "PREPROD", "prod": "PROD"}, "tu": {"QA", "PREPROD", "PROD"}}
S, E, SM, J, A = du_an.SERVICES, du_an.ENV_ORDER, du_an.SM_ENV, du_an.ENV_JENKINS, du_an.AUTO_APPROVE


def nhu_cu(x: dict) -> list[str]:
    """Mọi cách mã đang dùng năm tên này, so với dict, list, set thật."""
    d, e, t = x["services"], x["env"], x["tu"]
    ca = {"dict": S == d and d == S and dict(S) == d and {**S} == d and list(S) == list(d) and len(S) == len(d) and "svc" in S and "la" not in S and S["svc"] == d["svc"] and S.get("la") is None
          and list(S.items()) == list(d.items()) and list(S.values()) == list(d.values()) and sorted(S) == sorted(d) and (S | {"z": 1}) == d | {"z": 1} and ({"z": 1} | S) == {"z": 1, **d} and repr(S) == repr(d) and bool(S),
          "list": E == e and e == E and not E != e and list(E) == e and [*E] == e and E[0] == e[0] and E[-1] == e[-1] and E[1:] == e[1:] and E[::-1] == e[::-1] and E.index(e[1]) == 1 and len(E) == len(e)
          and e[0] in E and "LA" not in E and "PROD" not in E and " ".join(E) == " ".join(e) and E + ["x"] == e + ["x"] and ["x"] + E == ["x"] + e and list(reversed(E)) == e[::-1] and repr(E) == repr(e) and E.count(e[0]) == 1,
          "set": A == t and t == A and set(A) == t and (A | {"z"}) == t | {"z"} and ({"z"} | A) == t | {"z"} and ({*t, "z"} - A) == {"z"} and (A - t) == set() and (A & t) == t and sorted(A) == sorted(t) and t <= A and len(A) == len(t),
          "sm": SM == x["sm"] and SM.index("prod") == len(x["sm"]) - 1 and sorted(set(SM) | {"x"}) == sorted(set(x["sm"]) | {"x"}),
          "jk": J == x["jk"] and J["prod"] == x["jk"]["prod"] and J.get("la", "la") == "la",
          "json": json.dumps([S, E, SM, J]) == json.dumps([d, e, x["sm"], x["jk"]]) and json.dumps({"e": E}, indent=1, ensure_ascii=False) == json.dumps({"e": e}, indent=1, ensure_ascii=False)}
    return [k for k, v in ca.items() if not v]


check("AC-201", "ngoài phạm vi: năm tên là của Project đang dùng, dùng như dict, list, set thật", nhu_cu(NAY) == [] and du_an.code() == "pay" and not du_an.scoped(), nhu_cu(NAY))
with du_an.scope("tool") as p:
    check("AC-201", "trong scope: cả năm tên, current, code, tag là của Project đó; Project đang dùng không đổi",
          nhu_cu(KIA) == [] and (p["ma"], du_an.code(), du_an.tag(), du_an.selected()["ma"], du_an.scoped()) == ("tool", "tool", "tag-tool", "pay", True), [nhu_cu(KIA), du_an.code()])
    with du_an.scope("pay"):
        check("AC-201", "scope lồng nhau: trong là pay", nhu_cu(NAY) == [] and du_an.tag() == "tag-pay")
    check("AC-201", "ra khỏi scope trong thì về scope ngoài", nhu_cu(KIA) == [])
    check("AC-201", "đường Jenkins, GitLab, nhận URL build theo scope", du_an.url_job("https://j", "QA", "svc") == "https://j/job/tool/job/QA/job/svc/" and du_an.gitlab("svc") == "g/tool/svc" and loi(lambda: du_an.gitlab("pay-rieng"), KeyError))
    b = du_an.to_chuc.url("jenkins").rstrip("/")
    check("AC-201", "build của Project kia, cùng tên repo, không được nhận là của mình", du_an.of_build(b + "/job/tool/job/QA/job/svc/7/") == ("QA", "svc") and du_an.of_build(b + "/job/pay/job/UAT/job/svc/7/") is None)
check("AC-201", "ra khỏi scope là về Project đang dùng", nhu_cu(NAY) == [])
# AC-422 (D-80): du-an.json cũ có prod:true và PROD trong envs: năm tên của scope vẫn như Project không khai PROD (ENV_ORDER không có PROD)
_goc = DS.read_text(encoding="utf-8")
DS.write_text(json.dumps({"dang": "pay", "prod": True, "ds": [PAY, {**TOOL, "envs": [*TOOL["envs"], "PROD"]}], "ghi_de": {}}), encoding="utf-8")
try:
    with du_an.scope("tool"):
        _sai = nhu_cu(KIA)
finally:
    DS.write_text(_goc, encoding="utf-8")
check("AC-422", "tệp cũ prod:true, envs tool có PROD: trong scope tool năm tên như KIA (ENV_ORDER không PROD, ENV_JENKINS prod = PROD)", _sai == [], _sai)
try:
    with du_an.scope("tool"):
        raise KeyError("x")
except KeyError:
    pass
check("AC-201", "lỗi trong scope không để lại scope", du_an.code() == "pay" and not du_an.scoped())
check("AC-201", "mã lạ: ProjectError, không rơi về Project đang dùng", all("no longer in Jig" in loi(lambda m=m: du_an.scope(m).__enter__(), du_an.ProjectError) for m in ("khong-co", "", "../x", "PAY")) and not du_an.scoped())
check("AC-201", "năm tên chỉ đọc: không sửa tại chỗ được", all(loi(f) for f in (lambda: S.__setitem__("x", 1), lambda: E.append("X"), lambda: A.add("X"), lambda: S.clear(), lambda: SM.__setitem__(0, "x"))) and loi(lambda: hash(S), TypeError))
check("AC-201", "json.dumps kiểu lạ khác vẫn lỗi như cũ", "not JSON serializable" in loi(lambda: json.dumps({1, 2}), TypeError) and "not JSON serializable" in loi(lambda: json.dumps(A), TypeError))
with du_an.scope("pay"):
    du_an.swap("tool")
    check("AC-201", "đổi Project đang dùng giữa chừng: scope không đổi theo", du_an.code() == "pay" and nhu_cu(NAY) == [] and du_an.selected()["ma"] == "tool")
check("AC-201", "đổi xong, ngoài scope là Project mới; tệp ghi đúng", nhu_cu(KIA) == [] and json.loads(DS.read_text())["dang"] == "tool")
with du_an.scope_selected():
    du_an.swap("pay")
    check("AC-201", "yêu cầu chưa có header: chụp Project đang dùng lúc bắt đầu, biết là đã đổi (moved)", du_an.code() == "tool" and du_an.state().moved() and not du_an.state().outdated())
with du_an.scope("tool"):
    ra = []
    t = threading.Thread(target=lambda: ra.append(du_an.code()))
    t.start(), t.join()
    c2 = contextvars.copy_context()
    t = threading.Thread(target=lambda: ra.append(c2.run(du_an.code)))
    t.start(), t.join()
check("AC-201", "luồng trần mất phạm vi, luồng chạy trong copy_context thì giữ", ra == ["pay", "tool"], ra)
with du_an.scope("tool"):
    k = du_an.state()
    du_an.set_repos({**TOOL["repos"], **RP("tool", "them")})
    check("AC-201", "sửa repo của Project trong scope: ghi đúng Project, phạm vi cũ biết mình cũ, Project đang dùng không đổi", k.outdated() and "them" in du_an.find("tool")["repos"] and "them" not in du_an.find("pay")["repos"] and du_an.selected()["ma"] == "pay" and "them" not in S)
with du_an.scope("tool"):
    check("AC-201", "scope mở sau khi sửa thấy repo mới", "them" in S and not du_an.state().outdated())
    du_an.set_repos(TOOL["repos"])
X = {**PAY, "ma": "xoa", "ten": "Xoá"}
du_an.add(X, False)
with du_an.scope("xoa"):
    du_an.delete("xoa")
    check("AC-201", "xoá Project: phạm vi của nó thành cũ, mở scope mới thì lỗi", du_an.state().outdated() and loi(lambda: du_an.scope("xoa").__enter__(), du_an.ProjectError))


def dua(i):
    m = ("pay", "tool")[i % 2]
    with du_an.scope(m):
        ra = []
        for _ in range(20):
            ra.append((du_an.code(), du_an.tag(), tuple(E), tuple(S), tuple(SM), dict(J), set(A)))
            time.sleep(0)
    x = KIA if m == "tool" else NAY
    return all(r == (m, "tag-" + m, tuple(x["env"]), tuple(x["services"]), tuple(x["sm"]), x["jk"], x["tu"]) for r in ra)


dung = threading.Event()


def doi_qua_lai():
    while not dung.is_set():
        du_an.swap("tool")
        du_an.swap("pay")


t = threading.Thread(target=doi_qua_lai)
t.start()
with ThreadPoolExecutor(16) as tp:
    kq = list(tp.map(dua, range(400)))
dung.set()
t.join()
du_an.swap("pay")
check("AC-201", "400 tác vụ ở 16 luồng, 20 lượt đọc mỗi tác vụ, Project đang dùng đổi liên tục: 0 lẫn", all(kq), kq.count(False))
ra = subprocess.run([sys.executable, "-c", "import du_an;print(du_an.code(), list(du_an.ENV_ORDER))"], cwd=G, capture_output=True, text=True, env={**os.environ, "JIG_DU_AN": "tool"}).stdout.strip()
la = subprocess.run([sys.executable, "-c", "import du_an;print(du_an.code())"], cwd=G, capture_output=True, text=True, env={**os.environ, "JIG_DU_AN": "khong-co"})
check("AC-201", "tiến trình con: JIG_DU_AN chọn Project; mã lạ thì thoát khác 0, không in gì của Project khác", ra == "tool ['DEV', 'QA', 'PREPROD']" and la.returncode == 1 and la.stdout == "" and "khong_du_an" in la.stderr, [ra, la.stdout, la.stderr])

# ── AC-201 (W19-2): quét mã, bảng pham-vi.md
import ast  # noqa: E402

BANG = (G / "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md").read_text(encoding="utf-8")
TEP = [*sorted(G.glob("cau/*.py")), *sorted(x for x in G.glob("man/*/cau/*.py") if x.parts[-3] != "ssh"), *sorted(G.glob("nguon/*/*.py")),  # FR-215: như 1.22, màn SSH (cau/ssh/) ngoài bảng này
       *(G / x for x in ("cai_dat.py", "do_may.py", "to_chuc.py", "argo_sso.py", "keychain.py", "jenkins_cfm.py", "doi_chieu_env.py", "jig_check.py"))]
MO = ("Thread", "ThreadPoolExecutor", "Popen", "Timer", "spawn", "child_run")  # AC-474: runner.child_run mở tiến trình con
KHO = ("Lock", "RLock", "local", "ThreadPoolExecutor", "PerProject", "Plans", "JobLock", "ContextVar", "deque", "defaultdict")


def quet(p: Path) -> tuple[set, set, list]:
    """(chỗ mở luồng hay tiến trình con, bộ nhớ sửa được ở cấp module, lời gọi tiến trình con thiếu child_env)."""
    cay, ten = ast.parse(p.read_text(encoding="utf-8")), p.stem
    mo, nho, thieu = set(), {f"{ten}.{x}" for n in ast.walk(cay) if isinstance(n, ast.Global) for x in n.names}, []
    for n in cay.body:
        t = n.targets[0] if isinstance(n, ast.Assign) else n.target if isinstance(n, ast.AnnAssign) else None
        if isinstance(t, ast.Name) and not (t.id.isupper() or t.id.lstrip("_").isupper()):  # HẰNG viết hoa: kiểm riêng ở dưới là không ai sửa
            v = n.value
            if isinstance(v, (ast.Dict, ast.List, ast.Set, ast.DictComp, ast.ListComp, ast.SetComp)) or isinstance(v, ast.Call) and ast.unparse(v.func).split(".")[-1] in (*KHO, "dict", "list", "set"):
                nho.add(f"{ten}.{t.id}")

    def di(n, ham):
        for c in ast.iter_child_nodes(n):
            h = c.name if isinstance(c, (ast.FunctionDef, ast.AsyncFunctionDef)) and not ham else ham
            if isinstance(c, ast.Call):
                f = ast.unparse(c.func)
                if f.split(".")[-1] in MO or f in ("subprocess.run", "os.system", "os.popen", "subprocess.check_output", "subprocess.call"):
                    if h:
                        mo.add(f"{ten}.{h}()")
                    if (p.parent.name == "cau" or p.parent.parent.name == "nguon") and f.startswith("subprocess.") and "sys.executable" in ast.unparse(c) and "child_env" not in ast.unparse(next((k.value for k in c.keywords if k.arg == "env"), ast.Constant(0))):
                        thieu.append(f"{ten}:{c.lineno}")
                    # AC-474: child_run không env là child_env mặc định; có env= thì phải dựng từ child_env
                    if f.split(".")[-1] == "child_run" and "sys.executable" in ast.unparse(c) and any(k.arg == "env" and "child_env" not in ast.unparse(k.value) for k in c.keywords):
                        thieu.append(f"{ten}:{c.lineno}")
            di(c, h)
    di(cay, "")
    return mo, nho, thieu


ket = [quet(p) for p in TEP]
moi = sorted(set().union(*(a for a, _, _ in ket)))
nho = sorted(set().union(*(b for _, b, _ in ket)))
check("AC-201", f"quét mã: {len(moi)} chỗ mở luồng hay tiến trình con đều có dòng ở pham-vi.md", not [x for x in moi if f"`{x}`" not in BANG], [x for x in moi if f"`{x}`" not in BANG])
check("AC-201", f"quét mã: {len(nho)} bộ nhớ sửa được ở cấp module đều có dòng ở pham-vi.md", not [x for x in nho if f"`{x}`" not in BANG], [x for x in nho if f"`{x}`" not in BANG])
check("AC-201", "quét mã: mọi tiến trình con chạy mã của Jig nhận JIG_DU_AN (child_env)", not sum((c for _, _, c in ket), []), sum((c for _, _, c in ket), []))
thang = [f"{p.stem}:{n.lineno}" for p in TEP if p.parent.name == "cau" and p.stem not in ("owner", "main") for n in ast.walk(ast.parse(p.read_text(encoding="utf-8"))) if isinstance(n, ast.Call) and ast.unparse(n.func) in ("threading.Thread", "Thread")]
check("AC-201", "quét mã: ngoài owner, main không nơi nào tự mở threading.Thread", not thang, thang)
pool = [ast.unparse(n)[:80] for p in TEP if p.parent.name == "cau" for n in ast.walk(ast.parse(p.read_text(encoding="utf-8"))) if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute)
        and (n.func.attr == "submit" and ast.unparse(n.args[0]) != "contextvars.copy_context().run" or n.func.attr == "map" and ast.unparse(n.func.value) in ("tp", "pool", "outside_pool"))]
check("AC-201", "quét mã: tác vụ của pool chạy trong bản sao ngữ cảnh riêng", not pool, pool)
SUA_HANG = ("clear", "update", "pop", "append", "extend", "add", "setdefault", "remove", "discard", "insert", "popitem")
sua = [f"{p.stem}:{n.lineno} {ast.unparse(n)[:60]}" for p in TEP for n in ast.walk(ast.parse(p.read_text(encoding="utf-8")))
       if (isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr in SUA_HANG and ast.unparse(n.func.value).split(".")[-1].isupper()
           or isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Subscript) and ast.unparse(n.targets[0].value).split(".")[-1].isupper())]
sua = [x for x in sua if not any(k in x for k in ("os.environ", "_TYPED", "CFM_GROUP.update", "du_an:"))]
check("AC-201", "quét mã: hằng viết hoa không ai sửa tại chỗ", not sua, sua)

# ── AC-201 (W19-2): luồng nền, tiến trình con, bộ nhớ theo Project
GIA = T / "gia"
GIA.mkdir()
GOI = T / "goi.log"  # mỗi tiến trình con một dòng: tên, JIG_DU_AN, tham số
GHI = "import os, sys\nfd = os.open(%r, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)\nos.write(fd, ('\\x1f'.join([%%r, os.environ.get('JIG_DU_AN', '-'), *sys.argv[1:]]) + '\\n').encode())\nM = os.environ.get('JIG_DU_AN', '-')\n" % str(GOI)
(GIA / "jk.py").write_text(GHI % "jk" + """
import time
C = sys.argv[1]
if os.path.exists(%r + C): time.sleep(float(open(%r + C).read()))
E = {"pay": "UAT", "tool": "QA"}.get(M, "UAT")
if C == "bang": print('{"svc": {"%%s": {"so": 1, "kq": "SUCCESS", "sha": "%%s", "rc": "v1.0.0-rc-1", "cua": "%%s"}}}' %% (E, "a" * 8, M))
elif C == "mr-ds": print('{"mr": [], "nhom": "%%s", "cua": "%%s"}' %% (M, M))
elif C == "cho-duyet": print("[]")
elif C == "cho-toi": print('{"du_an": "%%s", "ten": "%%s", "build": [], "mr": [], "loi": {}, "mot_phan": {}}' %% (M, M))
elif C == "gate":
    for r in sys.argv[3:]: print("\u2705 %%s ref=x sha=y → RC_TAG=%%s-tag | ok" %% (r.split(":")[0], M))
elif C == "trigger" and "--yes" in sys.argv: print("build: https://jk.example/%%s/%%s/1/" %% (M, sys.argv[2]))
elif C == "state": print("NEW")
elif C == "ke-hoach-doc":  # AC-690: gọi lại chính tệp này cho trigger, state (chữ in và nhật ký gọi như cũ); tham-so cũ in OK nên bỏ
    import json, subprocess
    def chay(*a):
        p = subprocess.run([sys.executable, __file__, *a], capture_output=True, text=True)
        return {"rc": p.returncode, "out": p.stdout, "err": p.stderr}
    muc, kq = json.loads(sys.argv[3])["muc"], []
    for m in muc:
        t = chay("trigger", sys.argv[2], m["ten"], *m["params"])
        d = next((p.split("=", 1)[1] for k in ("RC_TAG", "IMAGE_TAG") for p in m["params"] if p.startswith(k + "=") and p.split("=", 1)[1]), "")
        kq.append({"ten": m["ten"], "params": m["params"], "dich": d, "trigger": t, "state": None if t["rc"] else chay("state", sys.argv[2], m["ten"], *([d] if d else []))})
        if t["rc"]: break
    print(json.dumps({"muc": kq + [None] * (len(muc) - len(kq))}))
elif C == "tags": print("v1-%%s abc" %% M)
elif C == "tag-xem": print('{"svc": {"commit": {"id": "%%s", "sha": "aaaaaaaa", "tieu_de": "x"}, "tag": [{"ten": "v1.0.0-rc-1", "id": "z"}]}}' %% ("a" * 40))
else: print("OK")
""" % (str(T / "cham-"), str(T / "cham-")))
os.environ.update(CAU_JENKINS_PY=str(GIA / "jk.py"), CAU_AWS_PY=str(GIA / "sm.py"), CAU_DOI_CHIEU_PY=str(GIA / "dc.py"))
from cau import activity, codes, config, owner, project, runner, server, workspaces  # noqa: E402
from man.argo.cau import argo, argo_xoa
from man.cho.cau import waiting
from man.jenkins.cau import jenkins
from man.git.cau import mr  # FR-215: MR, tag của màn GitLab
from nguon.gitlab import client as gl_src  # FR-215: đọc MR ở nguon/gitlab
from nguon.jenkins import client as jk_src  # FR-215: bảng Jenkins ở nguon/jenkins
from nguon.aws import client as aws_src  # FR-215: profile đã chứng minh ở nguon/aws
from man.secret.cau import matrix, sm
from man.setup.cau import setup

BAT = "--khong-bat-buoc" not in sys.argv
check("AC-202", "bản phát hành bắt buộc header ở đường ghi", config.REQUIRE_PROJECT_HEADER is True)
config.REQUIRE_PROJECT_HEADER = BAT
assert str(config.ROOT).startswith(str(T)) and str(sm.COMPARE_DIR).startswith(str(T)) and str(config.CODE_FILE).startswith(str(T))
config.BRIDGE_FILE = str(GIA / "devops_cau.py")  # argo_token.py, devops_xuat.py giả cạnh đó
goi = lambda: [x.split("\x1f") for x in GOI.read_text(encoding="utf-8").splitlines()] if GOI.is_file() else []
xong = lambda: GOI.unlink(missing_ok=True)
cham = lambda lenh, giay: (T / f"cham-{lenh}").write_text(str(giay)) if giay else (T / f"cham-{lenh}").unlink(missing_ok=True)


def cho(f, giay=10) -> bool:
    het = time.time() + giay
    while time.time() < het:
        if f():
            return True
        time.sleep(0.02)
    return bool(f())


ra = []
with du_an.scope("tool"):
    owner.spawn(lambda: (time.sleep(0.2), ra.append((du_an.code(), du_an.tag(), list(E), du_an.state().pinned)))).join()
with du_an.scope_selected():
    t = owner.spawn(lambda: (time.sleep(0.3), ra.append((du_an.code(), list(E), du_an.state().moved()))))
    du_an.swap("tool")
t.join()
du_an.swap("pay")
t = owner.spawn(lambda: (time.sleep(0.3), ra.append(du_an.code())))
du_an.swap("tool")
t.join()
du_an.swap("pay")
check("AC-201", "luồng nền giữ Project của nơi mở: scope, yêu cầu chưa có header, và cả ngoài scope, dù Project đang dùng đã đổi",
      ra == [("tool", "tag-tool", ["DEV", "QA", "PREPROD"], True), ("pay", ["SIT", "UAT"], False), "pay"], ra)
xong()
with du_an.scope("tool"):
    a = jk_src.status_table(True)
b = jk_src.status_table(True)
check("AC-201", "runner.run: tiến trình con nhận JIG_DU_AN của phạm vi, ngoài phạm vi là Project đang dùng", a["bang"]["svc"]["QA"]["cua"] == "tool" and b["bang"]["svc"]["UAT"]["cua"] == "pay" and [x[:3] for x in goi()] == [["jk", "tool", "bang"], ["jk", "pay", "bang"]], goi())
xong()
with du_an.scope("tool"):
    k = jk_src.status_table(False)
k2 = jk_src.status_table(False)
check("AC-201", "bộ đệm hai Project riêng: đọc lại không gọi, mỗi bên đúng của mình", k["bang"]["svc"]["QA"]["cua"] == "tool" and k2["bang"]["svc"]["UAT"]["cua"] == "pay" and goi() == [])
with du_an.scope("tool"):
    runner.delete_buffer("bang")
check("AC-201", "bỏ đệm ở tool không bỏ của pay", "pay|bang" in runner.memory and "tool|bang" not in runner.memory)
with du_an.scope("tool"):
    jk_src.status_table(False)
    gl_src.mr_list(True)
aws_src.measured["uat"] = {"p-pay"}
with du_an.scope("tool"):
    aws_src.measured["qa"], project.last_scan["x"], argo.sync_running["app-tool"] = {"p-tool"}, {"repo": "x"}, "QA"
    thay = (dict(aws_src.measured), list(project.last_scan), dict(argo.sync_running))
check("AC-201", "profile đã chứng minh, bảng quét, sync đang theo: mỗi Project một phần", thay == ({"qa": {"p-tool"}}, ["x"], {"app-tool": "QA"}) and dict(aws_src.measured) == {"uat": {"p-pay"}} and not project.last_scan and not argo.sync_running, [thay, dict(aws_src.measured)])
giu = argo.child, argo.argo_list
argo.child, argo.argo_list = lambda *a, **k: ra.append(a) or {"loi": "x"}, lambda new=False: {"bang": {}}
ra.clear()
check("AC-201", "tiến độ sync của app Project khác: không hỏi Argo", argo.sync_state("app-tool") == {"loi": "khong-app"} and not ra, ra)
argo.child, argo.argo_list = giu
for d in ("pay|argo-app", "tool|argo-app", "pay|bang"):
    runner.memory[d] = (time.time() + 60, {"x": 1})
__import__("nguon.argo.login", fromlist=["x"]).argo_app_report({"trang": "xong"})  # FR-215: đăng nhập Argo ở nguon/argo
check("AC-201", "đăng nhập Argo (việc của cả Mac) bỏ đệm Argo ở mọi Project, không bỏ đệm khác", "pay|argo-app" not in runner.memory and "tool|argo-app" not in runner.memory and "pay|bang" in runner.memory)
jk_src.status_table(True)
waiting.cache["pay"] = waiting.cache["tool"] = (time.time() + 60, time.time(), {"loi": []})
runner.after_project_switch("tool")
con = [k for k in runner.memory if k.startswith("tool|")]
with du_an.scope("tool"):
    con += list(aws_src.measured)
check("AC-201", "after_project_switch(tool): bỏ đệm, profile, Waiting của tool; của pay còn nguyên; bảng quét của tool còn (lưu repo xong vẫn dùng tiếp)",
      con == [] and "pay|bang" in runner.memory and aws_src.measured.get("uat") == {"p-pay"} and "pay" in waiting.cache and "tool" not in waiting.cache, [con, list(runner.memory), list(waiting.cache)])
cham("mr-ds", 0.5)
ra.clear()
with du_an.scope("tool"):
    t = owner.spawn(lambda: ra.append(gl_src.mr_list(True)))
time.sleep(0.2)
with du_an.scope("tool"):
    du_an.set_repos({**TOOL["repos"], **RP("tool", "moi")})
    runner.after_project_switch()
t.join()
with du_an.scope("tool"):
    du_an.set_repos(TOOL["repos"])
check("AC-201", "sửa repo giữa lúc đọc: bỏ kết quả, không ghi đệm", ra[0].get("doi_du_an") and "tool|mr" not in runner.memory, ra)
with du_an.scope("tool"):
    t = owner.spawn(lambda: ra.append(gl_src.mr_list(True)))
time.sleep(0.2)
du_an.swap("tool"), du_an.swap("pay")
runner.after_project_switch("pay")
t.join()
check("AC-201", "đổi Project và sửa Project khác giữa lúc đọc: kết quả của tool vẫn về, vẫn vào đệm của tool", ra[1].get("cua") == "tool" and runner.memory["tool|mr"][1]["cua"] == "tool", ra[1])
ra.clear()
with du_an.scope_selected():
    ctx = contextvars.copy_context()
t = threading.Thread(target=lambda: ra.append(ctx.run(gl_src.mr_list, True)))
t.start()
time.sleep(0.2)
du_an.swap("tool")
t.join()
du_an.swap("pay")
cham("mr-ds", 0)
check("AC-201", "yêu cầu chưa có header mà Project đang dùng đổi giữa lúc đọc: bỏ kết quả như 1.17", ra[0].get("doi_du_an") and "pay|mr" not in runner.memory, ra)
xong()
waiting.cache.clear()
with du_an.scope("tool"):
    v = waiting.view(True)
check("AC-201", "Waiting hỏi từ phạm vi tool: mỗi Project một tiến trình con đúng mã, dang là Project của yêu cầu", sorted(x[1] for x in goi()) == ["classforme", "pay", "tool"] and v["dang"] == "tool" and v["dem"] == 0, [goi(), v])
try:
    waiting.read_project({"ma": "khong-co", "ten": "x"}, True)
    r = "ok"
except Exception as e:  # noqa: BLE001
    r = repr(e)
check("AC-201", "Waiting gặp Project vừa bị xoá: không còn việc nào, không lỗi, không gọi ra", r == "ok" and not any(x[1] == "khong-co" for x in goi()), r)

# kết quả Compare, trạng thái Secrets, yêu cầu PROD: mỗi Project một phần
luu = lambda m: {"env": "uat", "che_do": "main", "luc": "2026-11-25 10:00", "nguon": {"svc": {"sha": "a" * 8}}, "dich": {"svc": {"bat_buoc_thieu": ["CUA_" + m.upper()]}}, "vang_key": []}
CF = {**PAY, "ma": "qa2", "ten": "QA2", "sm_tag": "tag-qa2", "envs": ["UAT"]}
du_an.add(CF, False)
for m in ("pay", "qa2"):
    with du_an.scope(m):
        sm.compare_path("uat", "main").parent.mkdir(parents=True, exist_ok=True)
        sm.compare_path("uat", "main").write_text(json.dumps(luu(m)))
        matrix.note_saved("uat", {"svc": ["LUU_" + m.upper()]})
thay = {}
for m in ("pay", "qa2", "classforme"):
    with du_an.scope(m):
        k = matrix.matrix()
        o = {h["service"]: h["o"] for h in k["hang"]}
        thay[m] = ([d["bien"] for d in o["svc"]["uat"]["ds"]] if "svc" in o else [], k["chua_day"].get("uat") or None, (sm.view_compare("uat", "main")["ket_qua"] or {}).get("dich", {}).get("svc", {}).get("bat_buoc_thieu"))
check("AC-201", "Compare, ma trận, chưa push: hai Project cùng env, cùng service, mỗi bên đúng của mình; ClassForMe không thấy của ai",
      thay == {"pay": (["CUA_PAY"], {"svc": ["LUU_PAY"]}, ["CUA_PAY"]), "qa2": (["CUA_QA2"], {"svc": ["LUU_QA2"]}, ["CUA_QA2"]), "classforme": ([], None, None)}, thay)
with du_an.scope("classforme"):
    check("AC-201", "ClassForMe giữ chỗ cũ của kết quả Compare và sm-state.json", sm.compare_path("uat", "main") == sm.COMPARE_DIR / "uat.main.json" and matrix.state_file().name == "sm-state.json")
sm.compare_running.update(env="uat", che_do="main", buoc="x", du_an="tool")
check("AC-201", "tiến độ Compare của Project khác không hiện ở đây", sm.view_compare("uat", "main")["dang"] is None)
sm.compare_running.clear()
r = matrix.ignore_add({"bien": "A", "service": "svc", "env": "uat", "ly_do": "thử thôi"})
check("AC-201", "Ignore từ Project không có Compare with code: từ chối, không ghi tệp chung", "Compare with code is off" in r.get("loi", "") and not matrix.rules_file().exists(), r)  # FR-142: câu báo không còn «chỉ ClassForMe»
# FR-173 (Midnight): không còn Copy request for DevOps (cau/request.py, /yeu-cau): phần REQ theo Project của AC-201 bỏ cùng tính năng
du_an.delete("qa2")
config.REQUIRE_PROJECT_HEADER = True
xong()
ngoai = [loi(lambda: runner.run(x), du_an.ProjectError) for x in sorted(runner.WRITES)]
check("AC-201", "đã bắt buộc header: lệnh ghi ngoài phạm vi dừng trước khi mở tiến trình con; lệnh đọc vẫn chạy", all("could not tell which project" in x for x in ngoai) and goi() == [] and runner.run("bang")[0] == 0, [ngoai, goi()])
with du_an.scope("tool"):
    check("AC-201", "trong phạm vi thì lệnh ghi chạy, đúng Project", runner.run("answer")[0] == 0 and goi()[-1][:3] == ["jk", "tool", "answer"], goi())
config.REQUIRE_PROJECT_HEADER = BAT

# ── AC-202 (W19-3): header X-Jig-Project
from email.message import Message  # noqa: E402
from http.server import ThreadingHTTPServer  # noqa: E402

from cau import routes  # noqa: E402

class Cau(ThreadingHTTPServer):
    request_queue_size = 256  # 32 luồng nối cùng lúc
    daemon_threads = True


srv = Cau(("127.0.0.1", PORT), type("H", (server.Handler,), {"log_message": lambda self, *a: None}))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}"


def http(path: str, body=None, da=None, them=()) -> tuple[int, dict]:
    """(mã HTTP, thân). da là header X-Jig-Project, None là không gửi."""
    r = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), method="GET" if body is None else "POST")
    if body is not None:
        r.add_header("Content-Type", "application/json")
        r.add_header("Origin", BASE)
    if da is not None:
        r.add_header("X-Jig-Project", da)
    for k, v in them:
        r.add_header(k, v)
    try:
        with urllib.request.urlopen(r, timeout=60) as f:
            return f.status, json.loads(f.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def dau(*ma) -> Message:
    m = Message()
    for x in ma:
        m["X-Jig-Project"] = x
    return m


# FR-215: đường không còn khai ở server.py mà gom từ cau/core.py và man/<màn>/cau (routes.ROUTES); máy kiểm ranh giới (tests/ranh_gioi.py) thay phần quét server.py.
SV = ast.parse((G / "cau/server.py").read_text(encoding="utf-8"))
POST = {p for m, p in routes.ROUTES if m == "POST"} | set(routes.RAW_POST)
check("AC-202", f"bảng đường: {len(POST)} đường POST, mỗi đường ở đúng một bảng, bảng không thừa đường nào", POST == routes.PROJECT_POST | routes.MAC_POST and not routes.PROJECT_POST & routes.MAC_POST and len(POST) > 90,
      [sorted(POST ^ (routes.PROJECT_POST | routes.MAC_POST)), sorted(routes.PROJECT_POST & routes.MAC_POST)])
check("AC-202", "bảng đường: đường của cả Mac chỉ là SSH, Setup (1.22 /cai-dat/, Midnight /setup/), mã, đăng nhập Argo, đổi Project và workspace (FR-173: không còn /vai)", all(x.startswith(("/ssh/", "/cai-dat/", "/setup/", "/ma/", "/workspace/")) or x in ("/argo/dang-nhap", "/argo/huy", "/argo/app", "/du-an/doi", "/du-an/xoa", "/du-an/tim/huy",
      "/tac-vu/huy") for x in routes.MAC_POST))
# AC-420 (FR-245, D-80): PROD có hay không theo nguồn, không còn cờ PROD của Project: gỡ POST /du-an/prod
check("AC-420", "FR-245: ROUTES và SCOPE (mac_post, project_post) không còn POST /du-an/prod", ("POST", "/du-an/prod") not in routes.ROUTES and "/du-an/prod" not in routes.MAC_POST | routes.PROJECT_POST)
_ma = du_an.selected()["ma"]
_truoc, _envs = DS.read_bytes(), list(du_an.find(_ma)["envs"])
for _bat in (True, False):
    _r = http("/du-an/prod", {"ds": [_ma], "bat": _bat}, da=_ma)
    check("AC-420", f"FR-245: POST /du-an/prod (header Project hợp lệ, bat={_bat}) ra 404, không ok, không ghi du-an.json", _r[0] == 404 and not _r[1].get("ok") and DS.read_bytes() == _truoc and du_an.find(_ma)["envs"] == _envs, [_r, du_an.find(_ma)["envs"]])
# AC-620 (FR-238, AC-619): Fetch cũ của trang 1.22 đã gỡ: POST /sm/lap, /sm/fetch ra 404, không ghi gì, không còn kho sm_plans
check("AC-620", "FR-238: ROUTES và SCOPE không còn POST /sm/lap, /sm/fetch; sm không còn sm_plans",
      not {("POST", "/sm/lap"), ("POST", "/sm/fetch")} & set(routes.ROUTES) and not {"/sm/lap", "/sm/fetch"} & (routes.MAC_POST | routes.PROJECT_POST) and not hasattr(sm, "sm_plans"))
_cay = lambda: sorted(str(x.relative_to(T)) for d in ("goc/resources", "goc/plans") if (T / d).exists() for x in (T / d).rglob("*"))
for _duong, _than in (("/sm/lap", {"env": "uat"}), ("/sm/fetch", {"ma": "x", "xac_nhan": "uat", "chon": ["tag-x/svc"]})):
    _truoc_cay = _cay()
    _r = http(_duong, _than, da=_ma)
    check("AC-620", f"FR-238: POST {_duong} (header Project hợp lệ) ra 404, không ok, không ghi dưới goc/resources, goc/plans", _r[0] == 404 and not _r[1].get("ok") and _cay() == _truoc_cay, [_r, sorted(set(_cay()) ^ set(_truoc_cay))])
LA = sorted({c.value for c in ast.walk(SV) if isinstance(c, ast.Constant) and isinstance(c.value, str) and __import__("re").fullmatch(r"/[\w/.-]*", c.value)})
check("AC-202", "server.py không khai đường nào, không so đường bằng chuỗi (FR-215)", not LA, LA)
GET = {p.removesuffix("*") for m, p in routes.ROUTES if m == "GET"}
MAC_GET = {"/", "/ui/mau", "/ui/", "/phien-ban", "/secret", "/cai-dat", "/cai-dat/trang-thai", "/ma/nho", "/ssh", "/ssh/tach", "/ssh/cm.js", "/ssh/pty", "/ssh/pty/cookie", "/ssh/trang-thai", "/ssh/su-kien", "/ssh/khong-gian",
           "/ssh/lenh-luu", "/ssh/cong", "/ssh/cong/nghe", "/ssh/tai", "/workspace", "/cho-toi", "/nhat-ky", "/nhat-ky/xuat", "/ket-noi", "/sm/sso", "/argo/trang-thai", "/api", "/api/mau",
           "/cho", "/jenkins", "/git", "/argo", "/ssh/vendor/xterm.js", "/ssh/vendor/addon-fit.js", "/ssh/vendor/addon-unicode11.js", "/ssh/terminal_ime.js",
           "/setup/m", "/setup/cho", "/setup/prod", "/setup/nghi", "/du-an/tim/tien-do", "/ssh/cu", "/ssh/sh-lib.js", "/ssh/sh-term.js", "/ssh/them-host"}  # Jig Midnight: dữ liệu trang Setup (cả Mac), trang SSH 1.22 và module của màn SSH mới, danh sách Host  # bốn trang Công cụ và tệp tĩnh pty: 1.22 tra bảng, nay là đường
check("AC-202", f"bảng đường: {len(GET)} đường GET đều được xếp loại", GET == routes.PROJECT_GET | MAC_GET and not routes.PROJECT_GET & MAC_GET, sorted(GET ^ (routes.PROJECT_GET | MAC_GET)))
from cau import core as _khung  # noqa: E402
check("AC-363", "FR-232: khung không còn đường nào ngoài bảng xếp loại (GET, POST của cả Mac); cau/core.py không còn đường PROD nào",
      GET == routes.PROJECT_GET | MAC_GET and all(x.startswith(("/ssh/", "/cai-dat/", "/setup/", "/ma/", "/workspace/")) or x in ("/argo/dang-nhap", "/argo/huy", "/argo/app", "/du-an/doi",
      "/du-an/xoa", "/du-an/tim/huy", "/tac-vu/huy") for x in routes.MAC_POST) and not [p for _m, p in _khung.ROUTES if "prod" in p.lower()],
      [sorted(GET ^ (routes.PROJECT_GET | MAC_GET)), [p for _m, p in _khung.ROUTES if "prod" in p.lower()]])
check("AC-202", "đường POST lạ coi là gắn Project", routes.bound("POST", "/duong-moi") and not routes.bound("POST", "/ssh/mo") and routes.bound("GET", "/viec/abc"))

MO_SCOPE = lambda m, p, *ma: routes.open_scope(m, p, dau(*ma))
for bat in (False, True):
    config.REQUIRE_PROJECT_HEADER = bat
    thieu = {p: MO_SCOPE("POST", p) for p in sorted(routes.PROJECT_POST)}
    if bat:
        check("AC-202", "bắt buộc header: mọi đường ghi gắn Project thiếu header là 400, không có phạm vi", all(s is None and r[1] == 400 and "did not say which project" in r[0]["loi"] for s, r in thieu.values()), thieu)
    else:
        check("AC-202", "chưa bắt buộc: thiếu header thì chạy ở Project đang dùng (trang hiện tại)", all(r is None for _, r in thieu.values()))
    sai_ma = [(p, x, MO_SCOPE("POST", p, *x)) for p in sorted(routes.PROJECT_POST) for x in (("khong-co",), ("",), ("PAY",), ("../pay",), ("pay", "tool"), ("pay\tx",))]
    check("AC-202", f"bắt buộc={bat}: sai mã, rỗng, sai khuôn, hai header khác nhau là 400 ở mọi đường ghi", all(s is None and r[1] == 400 and "Nothing was sent" in r[0]["loi"] for _, _, (s, r) in sai_ma), [x for x in sai_ma if not x[2][1] or x[2][1][1] != 400][:3])
    dung_ma = []
    for p in sorted(routes.PROJECT_POST):
        s, r = MO_SCOPE("POST", p, "tool")
        with s:
            dung_ma.append((du_an.code(), du_an.state().pinned, r))
    check("AC-202", f"bắt buộc={bat}: đúng mã thì phạm vi là Project đó, dù Project đang dùng là pay", set(dung_ma) == {("tool", True, None)} and du_an.code() == "pay", set(dung_ma))
    check("AC-202", f"bắt buộc={bat}: đường của cả Mac không cần header, header lạ cũng không chặn", all(MO_SCOPE("POST", p, *x)[1] is None for p in routes.MAC_POST for x in ((), ("khong-co",))))
    doc = []
    for p in sorted(routes.PROJECT_GET):
        for x in ((), ("tool",), ("khong-co",)):
            s, r = MO_SCOPE("GET", p, *x)
            if s is None:
                doc.append((x, r[1]))
            else:
                with s:
                    doc.append((x, du_an.code()))
    check("AC-202", f"bắt buộc={bat}: đường đọc thiếu header theo Project đang dùng, có header thì theo header, sai mã là 400", set(doc) == {((), "pay"), (("tool",), "tool"), (("khong-co",), 400)}, set(doc))
    s, r = MO_SCOPE("GET", "/cai-dat/trang-thai", "khong-co")
    with s:
        check("AC-202", f"bắt buộc={bat}: trạng thái chung với header của Project vừa xoá vẫn đọc được, theo Project đang dùng", r is None and du_an.code() == "pay")
config.REQUIRE_PROJECT_HEADER = BAT
xong()
kq = [http(p, {}, "khong-co") for p in sorted(routes.PROJECT_POST)]
check("AC-202", "qua HTTP: sai mã ở mọi đường ghi là 400 có câu tiếng Anh, không tiến trình con nào chạy", all(c == 400 and d.get("sai_du_an") and "no longer in Jig" in d["loi"] for c, d in kq) and goi() == [], [x for x in kq if x[0] != 400][:3])
ws = workspaces.store({"ten": "Chỉ Pay", "mau": 1, "du_an": ["pay"], "cong_cu": ["jenkins"]})["ma"]
workspaces.switch(ws)
kq = [http(p, {}, "tool") for p in sorted(routes.PROJECT_POST)]
check("AC-202", "qua HTTP: Project ngoài workspace đang dùng là 403 ở mọi đường ghi, câu nêu tên Project, không tiến trình con nào chạy", all(c == 403 and d["loi"].startswith("Tool is not in the workspace") for c, d in kq) and goi() == [], [x for x in kq if x[0] != 403][:3])
c, d = http("/bang?moi=1", None, "tool")
check("AC-202", "đọc Project ngoài workspace vẫn được (workspace không phải phân quyền, log của job đang chạy vẫn về)", c == 200 and d["bang"]["svc"]["QA"]["cua"] == "tool", [c, d])
workspaces.switch("")
workspaces.delete(ws)
xong()
c, d = http("/bang?moi=1", None, "tool")
c2, d2 = http("/bang?moi=1")
check("AC-202", "qua HTTP: cùng một lúc header tool và không header ra hai Project", (c, c2) == (200, 200) and d["bang"]["svc"]["QA"]["cua"] == "tool" and d2["bang"]["svc"]["UAT"]["cua"] == "pay", [d, d2])
c, d = http("/ke-hoach", {"env": "QA", "repo": ["svc:v1"]}, "tool")
c2, d2 = http("/ke-hoach", {"env": "QA", "repo": ["svc:v1"]}, "pay")
check("AC-202", "qua HTTP: env của tool dựng được kế hoạch ở tool, bị từ chối ở pay", d.get("ma") and d["muc"][0]["params"] == ["RC_TAG=tool-tag"] and "QA is not allowed here" in d2.get("loi", ""), [d, d2])
check("AC-202", "đổi Project không cần header, cả khi đã bắt buộc", (setattr(config, "REQUIRE_PROJECT_HEADER", True), http("/du-an/doi", {"ma": "tool"}), http("/du-an/doi", {"ma": "pay"}), setattr(config, "REQUIRE_PROJECT_HEADER", BAT))[1:3] == ((200, {"ok": True}), (200, {"ok": True})))
c, d = http("/cai-dat/trang-thai", None, "tool")
check("AC-202", "trạng thái Setup: du_an là Project của yêu cầu", c == 200 and d["du_an"]["ma"] == "tool" and du_an.selected()["ma"] == "pay", d.get("du_an"))
c, d = http("/mr/gop", {"pid": 1}, "pay")
check("AC-202", "thân sai khuôn vẫn là 400 Bad request như cũ", c == 400 and "Bad request" in d["loi"], d)

# ── AC-203 (W19-4): kế hoạch, job mang Project
(GIA / "sm.py").write_text(GHI % "sm" + """
import json, time
A = sys.argv[1:]
g = lambda k: A[A.index(k) + 1]
W = %r
def cham(n):
    if os.path.exists(W + n): time.sleep(float(open(W + n).read()))
if A[0] == "locate": print("RESULT=FOUND 1 profile: p-" + M)
elif A[0] == "match":
    d = os.path.join("plans", g("--project"), g("--env")); os.makedirs(d, exist_ok=True)
    json.dump({"env": g("--env"), "profile": g("--profile"), "account": "acc-" + M, "items": [{"secret_key": g("--project") + "/" + s, "service": s, "match": ["leaf==service"], "has_value": True} for s in g("--services").split(",")]}, open(os.path.join(d, "fetch_plan.json"), "w"))
elif A[0] == "upload" and "--execute" not in A:
    os.makedirs("plans", exist_ok=True)
    ds = json.load(open(g("--file")))
    json.dump({"file": os.path.abspath(g("--file")), "profile": g("--profile"), "account": "acc-" + M, "file_sha256": "x", "items": [{"secret_key": e["secret_key"], "status": "UPDATE", "detail": "~CUA"} for e in ds]}, open("plans/upload_plan.json", "w"))
elif A[0] == "upload":
    cham("execute")
    k = json.load(open(g("--plan")))
    open(W + "da-day", "a").write(M + " " + k["account"] + " " + " ".join(i["secret_key"] for i in k["items"] if i["status"] == "UPDATE") + "\\n")
    for i in k["items"]:
        if i["status"] == "UPDATE": print("[OK] " + i["secret_key"])
""" % str(T / "cham-"))
# AC-699 (E-S7): dry-run Push đi `sm_boto so` (sm_ds.plan_upload). boto.py giả thay sm_boto: «so» ghi cùng plans/upload_plan.json như nhánh upload cũ
# (account acc-<Project>) để ca đua dưới đây còn nghĩa; lệnh khác chạy sm_boto thật, không ghi nhật ký gọi (như trước).
(GIA / "boto.py").write_text("import runpy, sys\nif sys.argv[1:2] != ['so']:\n    sys.argv[0] = %r\n    runpy.run_path(sys.argv[0], run_name='__main__')\n    sys.exit(0)\n" % str(G / "nguon/aws/sm_boto.py")
                             + GHI % "boto" + """
import json
A = sys.argv[1:]
g = lambda k: A[A.index(k) + 1]
os.makedirs("plans", exist_ok=True)
ds = json.load(open(g("--file")))
json.dump({"file": os.path.abspath(g("--file")), "profile": g("--profile"), "account": "acc-" + M, "file_sha256": "x", "items": [{"secret_key": e["secret_key"], "status": "UPDATE", "detail": "~CUA"} for e in ds]}, open("plans/upload_plan.json", "w"))
""")
from nguon.aws import sm_ds as sm_ds_699  # noqa: E402

sm_ds_699.BOTO_PY = str(GIA / "boto.py")  # vá thuộc tính sau import: CAU_AWS_BOTO_PY đổi cả sso.BOTO_PY
(GIA / "argo_token.py").write_text(GHI % "argo" + """
import json
A = sys.argv[1:]
if A[0] == "app-ds": print(json.dumps({"bang": {"svc": {A[2].split(",")[-1].upper(): [{"ten": A[1] + "-svc"}]}}}))
elif A[0] == "app-xem": print(json.dumps({"ban": "R-" + M, "dang": False, "app": A[2]}))
else: print(json.dumps({"ok": True}))
""")
(GIA / "devops_xuat.py").write_text("")
jenkins.TICK = 0.1
MA_XN = "ma-xac-nhan-thu"
codes.save_code(MA_XN)
assert codes.check_code(MA_XN) is None  # FR-88: từ đây mã rỗng qua bằng mã nhớ
for m, e in (("pay", "uat"), ("tool", "qa")):
    d = T / "goc/resources" / ("tag-" + m) / e
    d.mkdir(parents=True)
    (d / f"aws_secrets_{e}.json").write_text(json.dumps([{"secret_key": f"tag-{m}/svc", "secret_value": {"CUA": "may-" + m}}]))
ENV_CAO = {"pay": "UAT", "tool": "QA"}


def lap(kieu: str, m: str) -> dict:
    """Dựng một kế hoạch ở Project m qua HTTP."""
    e = ENV_CAO[m]
    if kieu == "day":
        c, k = http("/sm/do", {"env": e.lower()}, m)
        assert k["profile"] == ["p-" + m], k
    c, k = http(*{"chay": ("/ke-hoach", {"env": e, "repo": ["svc:v1"]}), "tag": ("/tag/ke-hoach", {"dong": [{"repo": "svc"}]}),
                  "day": ("/sm/day-lap", {"env": e.lower(), "profile": "p-" + m}), "sync": ("/argo/sync/mo", {"app": f"tag-{m}-svc"})}[kieu], m)
    assert k.get("ma"), (kieu, m, k)
    return k


def gui(kieu: str, k: dict, m: str, da) -> tuple[int, dict]:
    """Gửi kế hoạch k của Project m, yêu cầu mang header da."""
    e = ENV_CAO[m] if kieu != "sync" else k["env"]
    return http(*{"chay": ("/chay", {"ma": k["ma"], "xac_nhan": e}), "tag": ("/tag/chay", {"ma": k["ma"], "xac_nhan": "TAG"}),
                  "day": ("/sm/day", {"ma": k["ma"], "xac_nhan": e.lower(), "chon": [f"tag-{m}/svc"]}), "sync": ("/argo/sync", {"ma": k["ma"], "xac_nhan": e})}[kieu], da)


KHO_KH = {"chay": jenkins.plans, "tag": mr.tag_plans, "day": sm.push_plans, "sync": argo.sync_plans}
check("AC-203", "đủ sáu kho kế hoạch (Midnight thêm jenkins.replay_plans: Replay, Retrigger Helm, Rebuild), kho nào cũng là owner.Plans và được bỏ khi đặt lại mã",
      all(isinstance(d, owner.Plans) for d in [*KHO_KH.values(), argo_xoa.delete_plans, jenkins.replay_plans])
      and {id(d) for d in KHO_KH.values()} | {id(argo_xoa.delete_plans), id(jenkins.replay_plans)} == {id(d) for d in owner.plan_stores})
khong = lambda m: not jenkins.job_lock.locked()
for kieu, kho in KHO_KH.items():
    k = lap(kieu, "tool")
    giu_kh = json.dumps({x: sorted(y) if isinstance(y, set) else y for x, y in kho[k["ma"]].items()})
    xong()
    kq = [gui(kieu, k, "tool", "pay"), gui(kieu, k, "tool", None)]  # header pay; không header, Project đang dùng là pay
    with du_an.scope("pay"):  # thẳng vào hàm, không qua server
        kq.append((409, {"chay": lambda: jenkins.begin(k["ma"], "QA", ""), "tag": lambda: mr.run_tag(k["ma"], "TAG", ""),
                         "day": lambda: sm.sm_push(k["ma"], "qa", "", ["tag-tool/svc"]), "sync": lambda: argo.sync_run(k["ma"], k.get("env", ""), "")}[kieu]()))
    if BAT:  # không header: từ chối trước cả khi hỏi kế hoạch của ai
        check("AC-203", f"{kieu}: kế hoạch của tool gửi không header là 400", kq[1][0] == 400 and "did not say which project" in kq[1][1]["loi"], kq[1])
        kq.pop(1)
    check("AC-203", f"{kieu}: kế hoạch của tool gửi từ pay (header, không header, gọi thẳng hàm) là 409, nêu tên hai Project, không gọi ra ngoài, kế hoạch còn nguyên",
          all(c == 409 and d.get("sai_du_an") and "prepared in Tool, but you are in Pay" in d["loi"] for c, d in kq) and goi() == [] and kho[k["ma"]]["du_an"] == "tool"
          and giu_kh == json.dumps({x: sorted(y) if isinstance(y, set) else y for x, y in kho[k["ma"]].items()}), [kq, goi()])
    c, d = gui(kieu, k, "tool", "tool")
    ok = c == 200 and not d.get("loi") and k["ma"] not in kho
    if kieu == "chay":
        ok = ok and cho(lambda: jenkins.jobs[d["viec"]]["trang_thai"] == "xong") and cho(lambda: not jenkins.job_lock.locked())
    check("AC-203", f"{kieu}: gửi đúng Project thì chạy, mọi tiến trình con ở tool, chỉ dùng một lần", ok and goi() and all(x[1] == "tool" for x in goi()) and (gui(kieu, k, "tool", "tool")[1].get("loi") or "") != "", [c, d, goi()])
k = lap("chay", "tool")
jenkins.plans.update({"khong-chu": {"env": "UAT", "muc": [], "specs": [], "het": time.time() + 60}})
c, d = http("/chay", {"ma": "khong-chu", "xac_nhan": "UAT"}, "pay")
check("AC-203", "kế hoạch không ghi Project (chèn vòng qua kho): từ chối, không đoán là của Project đang dùng", c == 409 and d.get("sai_du_an"), [c, d])
jenkins.plans.pop("khong-chu")
jenkins.plans["prod"] = {"env": "PROD", "muc": [], "specs": [], "het": time.time() + 60, "du_an": "tool"}
c, d = http("/chay", {"ma": "prod", "xac_nhan": "PROD"}, "pay")
check("AC-203", "kế hoạch PROD của Project khác: 409 trước mọi chốt khác (gõ env, mã), không lộ gì; AC-390 (D-78): ghi PROD không còn chốt đăng nhập riêng nào", c == 409 and "PROD" not in d["loi"], d)
jenkins.plans.pop("prod")
for kieu in KHO_KH:
    lap(kieu, "pay"), lap(kieu, "tool")
http("/du-an/doi", {"ma": "tool"})
http("/du-an/doi", {"ma": "pay"})
check("AC-203", "đổi qua đổi lại Project: kế hoạch của cả hai còn nguyên", all({p["du_an"] for p in d.values()} == {"pay", "tool"} for d in KHO_KH.values()), {k: [p["du_an"] for p in d.values()] for k, d in KHO_KH.items()})
with du_an.scope("tool"):
    du_an.set_repos({**TOOL["repos"], **RP("tool", "them")})
    runner.after_project_switch()
    du_an.set_repos(TOOL["repos"])
    runner.after_project_switch()
check("AC-203", "sửa repo của tool: chỉ kế hoạch của tool mất", all({p["du_an"] for p in d.values()} == {"pay"} for d in KHO_KH.values()), {k: [p["du_an"] for p in d.values()] for k, d in KHO_KH.items()})
lap("chay", "tool")
codes.APP_KEY = "khoa-thu"  # FR-215: khoá app ở lõi (codes)
r = codes.setup_reset_code("khoa-thu")
check("AC-203", "đặt lại mã xác nhận: bỏ kế hoạch của mọi Project, kể cả Sync", r == {"ok": True} and not any(KHO_KH.values()), r)
codes.save_code(MA_XN)
codes.remembered_until = 0.0
assert codes.check_code(MA_XN) is None

# tệp kế hoạch chung của skill
day = T / "cham-da-day"
day.unlink(missing_ok=True)
k = lap("day", "tool")
lap("day", "pay")  # đè plans/upload_plan.json
so_ = [x for x in goi() if x[0] == "boto"]
check("AC-699", "dựng danh sách đẩy: dry-run qua `sm_boto so`, mỗi lượt đúng Project của yêu cầu; không chạy skill upload không --execute",
      [x[1:3] for x in so_[-2:]] == [["tool", "so"], ["pay", "so"]] and not [x for x in goi() if x[0] == "sm" and x[2] == "upload" and "--execute" not in x], [x[:3] for x in goi() if x[0] in ("sm", "boto")])
c, d = gui("day", k, "tool", "tool")
check("AC-203", "pay dựng danh sách đẩy sau tool (tệp skill bị đè): tool vẫn đẩy đúng danh sách của tool", c == 200 and d.get("ok") == ["tag-tool/svc"] and day.read_text() == "tool acc-tool tag-tool/svc\n", [d, day.read_text() if day.exists() else ""])
day.unlink(missing_ok=True)
k = lap("day", "tool")
cham("execute", 0.6)
ra = []
t = threading.Thread(target=lambda: ra.append(gui("day", k, "tool", "tool")))
t.start()
time.sleep(0.3)
kp = lap("day", "pay")
t.join()
cham("execute", 0)
check("AC-203", "pay dựng danh sách đúng lúc skill của tool sắp đọc tệp kế hoạch: tool đẩy đúng danh sách của tool, không đẩy của pay", day.read_text() == "tool acc-tool tag-tool/svc\n" and ra[0][1].get("ok") == ["tag-tool/svc"] and kp["account"] == "acc-pay", [day.read_text(), ra])

# job
xong()
k = lap("chay", "tool")
viec = gui("chay", k, "tool", "tool")[1]["viec"]
cho(lambda: jenkins.jobs[viec]["trang_thai"] == "xong")
cho(lambda: not jenkins.job_lock.locked())
a, b, c = http("/viec/" + viec, None, "tool"), http("/viec/" + viec, None, "pay"), http("/viec/" + viec)
check("AC-203", "job của tool: tool đọc được; pay nêu đích danh thì 409 nêu tên; trang chưa gửi header vẫn đọc được, kèm du_an", a[0] == 200 and a[1]["trang_thai"] == "xong" and b[0] == 409 and "belongs to Tool" in b[1]["loi"] and "log" not in b[1] and c[0] == 200 and c[1]["du_an"] == "tool", [a, b, c])
urllib_ds = lambda m: json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/lich-su", headers={"X-Jig-Project": m}), timeout=10).read())
check("AC-203", "lịch sử trigger: mỗi Project chỉ thấy của mình", viec in [x["id"] for x in urllib_ds("tool")] and viec not in [x["id"] for x in urllib_ds("pay")])
check("AC-203", "tệp job ghi Project; Activity của lô ghi Project của lô", json.loads((jenkins.JOB_DIR / f"{viec}.json").read_text())["du_an"] == "tool" and json.loads((T / "tt.jsonl").read_text().splitlines()[-1])["du_an"] == "tool")
jb = du_an.to_chuc.url("jenkins").rstrip("/")
for ten, u in (("cu-tool", [jb + "/job/tool/job/QA/job/svc/7/"]), ("cu-la", [])):
    (jenkins.JOB_DIR / f"{ten}.json").write_text(json.dumps({"trang_thai": "xong", "log": "", "build": u, "env": "QA", "repo": ["svc"], "luc": "2026-11-01 00:00:00"}))
jenkins.load_jobs()
check("AC-203", "job của bản trước: suy Project từ URL build, không suy được thì ClassForMe", (jenkins.jobs["cu-tool"]["du_an"], jenkins.jobs["cu-la"]["du_an"]) == ("tool", "classforme"), [jenkins.jobs["cu-tool"], jenkins.jobs["cu-la"]])

# ── AC-204 (W19-5): job không khoá việc chuyển
(GIA / "dc.py").write_text(GHI % "dc" + """
import json, time
k = json.load(sys.stdin)
if os.path.exists(%r): time.sleep(float(open(%r).read()))
json.dump({"env": k["env"], "che_do": k["che_do"], "luc": "2026-11-25 11:00", "nguon": {}, "dich": {"svc": {"bat_buoc_thieu": ["CUA_" + M]}}, "vang_key": []}, open(k["ra"], "w"))
""" % (str(T / "cham-dc"), str(T / "cham-dc")))
tt = lambda: [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines()]
chay = lambda: http("/workspace")[1]["dang_chay"]
TOOL_CHAY = [{"du_an": "tool", "ten": "Tool", "viec": "Trigger"}]
du_an.add({**PAY, "ma": "tam", "ten": "Tạm"}, False)
wa, wb = (workspaces.store({"ten": t, "mau": 1, "du_an": [m], "cong_cu": ["jenkins"]})["ma"] for t, m in (("WS Tool", "tool"), ("WS Pay", "pay")))
http("/workspace/doi", {"ma": wa})
check("AC-204", "chưa có job: dang_chay rỗng ở /workspace và /cai-dat/trang-thai", chay() == [] and http("/cai-dat/trang-thai")[1]["dang_chay"] == [])
k = lap("chay", "tool")
cham("autoapprove", 2.5)
n0 = len(tt())
c, d = gui("chay", k, "tool", "tool" if BAT else None)
viec = d["viec"]
check("AC-204", "job chạy: /workspace và /cai-dat/trang-thai nêu Project, tên, việc", chay() == TOOL_CHAY and http("/cai-dat/trang-thai")[1]["dang_chay"] == TOOL_CHAY, chay())
r1 = http("/workspace/doi", {"ma": wb})
check("AC-204", "đổi workspace khi job của Project kia đang chạy: được ngay, dang_chay vẫn có", r1[0] == 200 and r1[1].get("ok") and r1[1]["doi_du_an"] and du_an.selected()["ma"] == "pay" and r1[1]["dang_chay"] == TOOL_CHAY, r1)
r2 = [http("/workspace/doi", {"ma": ""})[1].get("ok"), http("/du-an/doi", {"ma": "tool"})[1], http("/du-an/doi", {"ma": "pay"})[1]]
check("AC-204", "đổi Project khi đang có job: được", r2 == [True, {"ok": True}, {"ok": True}], r2)
r = http("/du-an/xoa", {"ma": "tool"})[1]
check("AC-204", "xoá Project đang có job: từ chối, nêu tên và việc", r.get("loi") == "Tool is running a job (Trigger). Wait for it to finish." and du_an.find("tool"), r)
with du_an.scope("tool"):
    project.last_scan["moi"] = {"repo": "moi", **RP("tool", "moi")["moi"], "envs": ["QA"]}
    project.last_group["du_an"] = "tool"
r = http("/du-an/cap-nhat", {"repos": ["moi"]}, "tool")[1]
check("AC-204", "sửa repo của Project đang có job: từ chối", r.get("loi") == "Tool is running a job (Trigger). Wait for it to finish." and "moi" not in du_an.find("tool")["repos"], r)
check("AC-204", "xoá Project khác khi đang có job: được", http("/du-an/xoa", {"ma": "tam"})[1] == {"ok": True})
kp = lap("chay", "pay")
r = gui("chay", kp, "pay", "pay")[1]
check("AC-204", "trigger ở pay khi tool đang trigger: lần lượt như cũ, câu báo nêu Tool", r.get("loi") == "A trigger batch is already running in Tool. Wait for it to finish.", r)
kt = lap("chay", "tool")
check("AC-204", "trigger lần hai ở chính tool: câu như 1.17", gui("chay", kt, "tool", "tool")[1].get("loi") == "A trigger batch is already running.")
doc = http("/viec/" + viec)
check("AC-204", "đã chuyển sang pay, log của job tool vẫn đọc được", doc[0] == 200 and doc[1]["trang_thai"] == "dang_chay" and doc[1]["du_an"] == "tool", doc)
cho(lambda: jenkins.jobs[viec]["trang_thai"] != "dang_chay", 15)
cho(lambda: not jenkins.job_lock.locked())
cham("autoapprove", 0)
dong = [x for x in tt()[n0:] if x["thao_tac"] in ("trigger", "auto-approve")]
check("AC-204", "job xong sau khi đã chuyển: kết quả, Activity đều ghi tool; mọi tiến trình con của job ở tool", jenkins.jobs[viec]["trang_thai"] == "xong" and jenkins.jobs[viec]["build"] == ["https://jk.example/tool/QA/1/"]
      and [x["du_an"] for x in dong] == ["tool", "tool"] and du_an.selected()["ma"] == "pay" and {x[1] for x in goi() if x[2] in ("autoapprove", "watch")} == {"tool"}, [jenkins.jobs[viec], dong])
check("AC-204", "job xong: dang_chay rỗng, xoá và sửa repo lại được", chay() == [] and http("/du-an/cap-nhat", {"repos": ["moi"]}, "tool")[1].get("ok") and "moi" in du_an.find("tool")["repos"] and du_an.selected()["ma"] == "pay")
with du_an.scope("tool"):
    du_an.set_repos(TOOL["repos"])
    runner.after_project_switch()
# bảng quét của Project nào dùng cho Project đó
with du_an.scope("tool"):
    project.last_scan.clear()
    project.last_scan["quet"] = {"repo": "quet", **RP("tool", "quet")["quet"], "envs": ["QA"]}
    project.last_group.update(du_an="tool", nhom="g/tool")
than = {"ten": "Mới", "ma": "moi-quet", "tag": "tag-moi", "repos": ["quet"]}
kq = [http("/du-an/them", {**than, **x}, "pay")[1] for x in ({}, {"chon": False})] + [http("/du-an/cap-nhat", {"repos": ["quet"]}, "pay")[1]]
check("AC-203", "bảng quét ở tool, gửi Add hay Save từ pay (cả chon:false): từ chối, không tạo Project, không sửa repo", all("another project" in x.get("loi", "") for x in kq) and not du_an.find("moi-quet") and "quet" not in du_an.find("pay")["repos"], kq)
with du_an.scope("tool"):
    project.last_group["du_an"] = "pay"
    r = [project.added("Mới", "moi-quet", "tag-moi", ["quet"], x) for x in (True, False)]
    project.last_group["du_an"] = "tool"
check("AC-203", "mã Project ghi lúc quét khác Project của phạm vi: Add cũng từ chối như Save", all("another project" in x.get("loi", "") for x in r) and not du_an.find("moi-quet"), r)
r = http("/du-an/them", {**than, "chon": False}, "tool")[1]
check("AC-203", "Add từ đúng Project đã quét thì được, Project đang dùng không đổi", r == {"ok": True, "ma": "moi-quet"} and du_an.selected()["ma"] == "pay", r)
http("/du-an/xoa", {"ma": "moi-quet"})
project.last_scan.drop("tool")
project.last_group.drop("tool")
# Secrets — AC-618: Fetch của Midnight (POST /sm/fetch-mot, midnight.fetch) thay Fetch cũ /sm/lap + /sm/fetch
from man.secret.cau import midnight  # noqa: E402
from nguon.aws import sm_ds  # noqa: E402

CU_MN = (midnight.secrets, midnight._profile, sm_ds.get_values)
cho_lay = [0.0]


def lay_gia(pid, region, names, out):
    """sm_ds.get_values giả: value theo profile của yêu cầu (p-tool → acc-tool), không gọi AWS."""
    time.sleep(cho_lay[0])
    out.write_text(json.dumps([{"secret_key": n, "secret_value": {"CUA": "acc-" + pid.removeprefix("p-")}} for n in names]))
    return 0, "", []


fetch_mot = lambda m: {"profile": "p-" + m, "env": ENV_CAO[m], "ten": [f"tag-{m}/svc"], "xac_nhan": ENV_CAO[m]}
tep_tool = T / "goc/resources/tag-tool/qa/aws_secrets_qa.json"
tep_tool.unlink()
http("/du-an/doi", {"ma": "pay"})  # Project đang chọn là pay: Fetch mang header tool phải ghi vào tool, không vào Project đang chọn
kq, r, thay = [], {}, None
try:
    midnight.secrets = lambda pid, *a, **k: {"own": [{"name": du_an.tag() + "/svc", "env": e} for e in ("QA", "UAT")]}
    midnight._profile = lambda pid: {"id": pid, "region": "ap-southeast-1"}
    sm_ds.get_values = lay_gia
    cho_lay[0] = 1.2
    t = threading.Thread(target=lambda: kq.append(http("/sm/fetch-mot", fetch_mot("tool"), "tool")))
    t.start()
    cho(sm.sm_lock.locked)
    time.sleep(0.2)
    http("/du-an/doi", {"ma": "tool"})
    http("/du-an/doi", {"ma": "pay"})
    r = http("/sm/fetch-mot", fetch_mot("pay"), "pay" if BAT else None)[1]
    thay = chay()
    t.join()
finally:
    cho_lay[0] = 0
    midnight.secrets, midnight._profile, sm_ds.get_values = CU_MN
tep = json.loads(tep_tool.read_text()) if tep_tool.is_file() else None
check("AC-204", "AC-618 Fetch (/sm/fetch-mot) của tool chạy lúc đang chọn pay, đổi Project giữa chừng: ghi đúng tệp, đúng secret của tool; Fetch ở pay chờ, câu báo nêu Tool; dang_chay ghi Secrets",
      bool(kq) and kq[0][1].get("ok") and kq[0][1].get("tep") == "aws_secrets_qa.json" and tep and tep[0]["secret_value"]["CUA"] == "acc-tool"
      and r.get("loi") == "A fetch or save is already running in Tool. Wait for it to finish." and thay == [{"du_an": "tool", "ten": "Tool", "viec": "Secrets"}]
      and not list((T / "goc/resources/tag-pay").glob("qa/*")), [kq, tep, r, thay])
check("AC-204", "AC-618 Activity của Fetch ghi tool", [x["du_an"] for x in tt() if x["thao_tac"] == "fetch"][-1:] == ["tool"])
check("AC-204", "AC-618 hàm giả của Fetch đã trả về", (midnight.secrets, midnight._profile, sm_ds.get_values) == CU_MN)
# Compare
for m in ("ss1", "ss2"):
    du_an.add({**PAY, "ma": m, "ten": m.upper(), "sm_tag": "tag-" + m, "doi_chieu": True}, False)
    d = T / f"goc/resources/tag-{m}/uat"
    d.mkdir(parents=True)
    (d / "aws_secrets_uat.json").write_text("[]")
http("/du-an/doi", {"ma": "ss1"})
cham("dc", 1.2)
a = http("/sm/doi-chieu", {"env": "uat", "che_do": "main"}, "ss1" if BAT else None)
http("/du-an/doi", {"ma": "ss2"})
b = http("/sm/doi-chieu", {"env": "uat", "che_do": "main"}, "ss2" if BAT else None)
x1, x2 = (http("/sm/doi-chieu?env=uat&che_do=main", None, m)[1] for m in ("ss1", "ss2"))
cho(lambda: not sm.compare_lock.locked())
cham("dc", 0)
y1, y2 = (http("/sm/doi-chieu?env=uat&che_do=main", None, m)[1] for m in ("ss1", "ss2"))
check("AC-204", "Compare của SS1 chạy qua lúc chuyển sang SS2: tiến độ, kết quả chỉ ở SS1; SS2 phải chờ, câu báo nêu SS1", a[1] == {"ok": True} and "in SS1" in b[1].get("loi", "") and x1["dang"] and not x2["dang"]
      and y1["ket_qua"]["dich"]["svc"]["bat_buoc_thieu"] == ["CUA_ss1"] and y2["ket_qua"] is None and [x[1] for x in goi() if x[0] == "dc"] == ["ss1"], [a, b, x1, x2, y1, y2])
http("/du-an/doi", {"ma": "pay"})
for m in ("ss1", "ss2"):
    http("/du-an/xoa", {"ma": m})
# xoá chen với bắt đầu job
hai = kieu = 0
for i in range(150):
    du_an.add({**PAY, "ma": "dua", "ten": "Đua"}, False)
    ra, cong = [], threading.Barrier(2)

    def bat_dau():
        with du_an.scope("dua"):
            cong.wait()
            try:
                ra.append(("job", mr.tag_lock.acquire(blocking=False)))
            except du_an.ProjectError:
                ra.append(("job", False))

    def xoa():
        cong.wait()
        if i % 2:
            time.sleep(0.0005)
        ra.append(("xoa", project.deleted("dua").get("ok") is True))
    ls = [threading.Thread(target=f) for f in (bat_dau, xoa)]
    [x.start() for x in ls], [x.join() for x in ls]
    ra = dict(ra)
    hai += ra["job"] == ra["xoa"]
    kieu |= 1 if ra["job"] else 2
    if ra["job"]:
        mr.tag_lock.release()
        project.deleted("dua")
check("AC-204", "150 lượt đua xoá Project với bắt đầu job: luôn đúng một bên được, không có job chạy ở Project đã xoá", hai == 0 and not mr.tag_lock.locked() and owner.running() == [], [hai, kieu])
with du_an.scope("tool"):
    du_an.touch("tool")
    r = loi(lambda: jenkins.job_lock.acquire(blocking=False), du_an.ProjectError)
check("AC-204", "Project đổi repo sau khi yêu cầu bắt đầu: job không bắt đầu, khoá được nhả", "Tool changed in Setup" in r and not jenkins.job_lock.locked() and owner.running() == [], r)
config.REQUIRE_PROJECT_HEADER = True
check("AC-204", "đã bắt buộc header: không giữ được khoá job ngoài phạm vi", "could not tell which project" in loi(lambda: jenkins.job_lock.acquire(blocking=False), du_an.ProjectError) and not jenkins.job_lock.locked())
config.REQUIRE_PROJECT_HEADER = BAT
for ma in (wa, wb):
    workspaces.delete(ma)

# ── AC-201 (W19-7, SM-W3): 1 000 yêu cầu đồng thời qua HTTP, 0 lẫn
import random  # noqa: E402

SO, LUONG = 1000, 32
PA = {"ma": "pa", "ten": "Pa", "sm_tag": "tag-pa", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pa", "repos": RP("pa", "svc", "chi-pa"), "khuon": {"kieu": "node", "repos": {r: {"muc": "chua_ho_tro", "khuon": "", "ly_do": ""} for r in ("svc", "chi-pa")}}}
PB = {"ma": "pb", "ten": "Pb", "sm_tag": "tag-pb", "envs": ["SIT", "QA", "UAT"], "gitlab_nhom": "g/pb", "repos": RP("pb", "svc", "chi-pb"), "khuon": {"kieu": "node", "repos": {r: {"muc": "chua_ho_tro", "khuon": "", "ly_do": ""} for r in ("svc", "chi-pb")}}}  # trùng repo, trùng env UAT, SIT
KHAC = {"pa": "pb", "pb": "pa"}
SM_KIA = {"pa": ["sit", "uat", "prod"], "pb": ["sit", "qa", "uat", "prod"]}
for p in (PA, PB):
    m = p["ma"]
    du_an.add(p, False)
    for e in ("sit", "uat"):
        d = T / f"goc/resources/tag-{m}/{e}"
        d.mkdir(parents=True)
        (d / f"aws_secrets_{e}.json").write_text(json.dumps([{"secret_key": f"tag-{m}/svc", "secret_value": {"CUA": m + "-may", "BAN": m, "CHI_" + m.upper() + "_" + e.upper(): "1"}}]))
    http("/sm/do", {"env": "uat"}, m)
    with du_an.scope(m):
        sm.compare_path("uat", "main").parent.mkdir(parents=True, exist_ok=True)
        sm.compare_path("uat", "main").write_text(json.dumps(luu(m)))
KE = {m: lap("chay", m) if m in ENV_CAO else http("/ke-hoach", {"env": "UAT", "repo": [f"svc:{m}-ref"]}, m)[1] for m in ("pa", "pb")}
http("/du-an/doi", {"ma": "pa"})
dem = {"ban": 0, "doi": 0, "tu_choi_409": 0, "da_doi": 0, "thieu_400": 0}
khoa_dem = threading.Lock()
chu = lambda x: json.dumps(x, ensure_ascii=False)


def them(k: str) -> str:
    with khoa_dem:
        dem[k] += 1
    return ""


def chi_cua(m: str, x) -> bool:
    """Câu trả lời không nhắc gì của Project kia."""
    return not any(t in chu(x) for t in (f"tag-{KHAC[m]}", f"chi-{KHAC[m]}", f"CHI_{KHAC[m].upper()}", f"{KHAC[m]}-may", f"{KHAC[m]}-tag", f"{KHAC[m]}-ref", f"v1-{KHAC[m]}", f"CUA_{KHAC[m].upper()}", f"acc-{KHAC[m]}", f"p-{KHAC[m]}", f"yc-{KHAC[m]}"))


# mỗi hàm: (Project, số thứ tự, có gửi header không) → rỗng là đúng, chuỗi là chỗ lẫn. Không header thì nhận đúng trọn vẹn của một trong hai.
def mot(m, i, h, path, body=None, ok=lambda m, d: True, duoc_loi=()):
    c, d = http(path, body, m if h else None)
    if BAT and not h and body is not None:
        return them("thieu_400") if c == 400 and d.get("sai_du_an") else f"{path} không header mà không bị từ chối: {c} {chu(d)[:200]}"
    if isinstance(d, dict) and d.get("doi_du_an") and not h:
        return them("da_doi")
    if isinstance(d, dict) and d.get("loi") and any(t in d["loi"] for t in duoc_loi):
        return them("ban")
    for x in ([m] if h else ["pa", "pb"]):
        if chi_cua(x, d) and ok(x, d):
            return ""
    return f"{path} {m if h else 'không header'}: {c} {chu(d)[:300]}"


def ke_hoach(m, i, h):
    ra = mot(m, i, h, "/ke-hoach", {"env": "UAT", "repo": [f"svc:{m}-ref"]}, lambda x, d: d.get("ma") and d["muc"][0]["params"] == [f"RC_TAG={x}-tag"]) if h else ""
    return ra or mot(m, i, True, "/ke-hoach", {"env": "QA", "repo": ["svc:" + m + "-ref"]}, lambda x, d: bool(d.get("ma")) == (x == "pb"))


def gui_cheo(m, i, h):
    c, d = http("/chay", {"ma": KE[KHAC[m]]["ma"], "xac_nhan": "UAT"}, m)
    them("tu_choi_409")
    return "" if c == 409 and d.get("sai_du_an") and "viec" not in d else f"kế hoạch {KHAC[m]} gửi từ {m}: {c} {chu(d)}"


def luu_secret(m, i, h):
    return mot(m, i, True, "/sm/luu", {"env": "uat", "thay": {f"tag-{m}/svc": {"BAN": f"{m}-{i}"}}}, lambda x, d: "Fields saved" in d.get("ket_qua", ""), ("already running",))


def repo_kia(m, i, h):
    c, d = http(f"/tags?repo=chi-{KHAC[m]}", None, m) if i % 2 else http("/ke-hoach", {"env": "UAT", "repo": [f"chi-{KHAC[m]}:v1"]}, m)
    return "" if d.get("loi", "").startswith(("This repo is not in the current project", "Not in the current project")) else f"repo của Project kia: {c} {chu(d)}"


def trang_thai(m, i, h):
    k = http("/cai-dat/trang-thai", None, m if h else None)[1]
    return "" if k["du_an"]["ma"] in ([m] if h else KHAC) and k["dang_chay"] in ([], [{"du_an": "pa", "ten": "Pa", "viec": "Trigger"}], [{"du_an": "pa", "ten": "Pa", "viec": "Secrets"}], [{"du_an": "pb", "ten": "Pb", "viec": "Secrets"}]) or len(k["dang_chay"]) == 2 else f"trạng thái {m}: {chu(k['du_an'])} {chu(k['dang_chay'])}"


def secret_kia(m, i, h):
    c, d = http("/sm/luu", {"env": "uat", "thay": {f"tag-{KHAC[m]}/svc": {"BAN": "LAN"}}}, m)
    return "" if "not in this file" in d.get("loi", "") or "already running" in d.get("loi", "") else f"ghi secret của Project kia: {c} {chu(d)}"


VIEC = {
    "bang": (90, lambda m, i, h: mot(m, i, h, "/bang" + ("?moi=1" if i % 3 == 0 else ""), None, lambda x, d: d["bang"]["svc"]["UAT"]["cua"] == x and [c["env"] for c in d["cum"]] == [{"pa": PA, "pb": PB}[x]["envs"]])),
    "mr": (80, lambda m, i, h: mot(m, i, h, "/mr" + ("?moi=1" if i % 3 == 0 else ""), None, lambda x, d: d["cua"] == x)),
    "tags": (50, lambda m, i, h: mot(m, i, h, "/tags?repo=svc", None, lambda x, d: d["tag"][0]["ten"] == "v1-" + x)),
    "tep": (80, lambda m, i, h: mot(m, i, h, "/sm/tep", None, lambda x, d: {t["env"] for t in d["tep"]} == {"sit", "uat"})),
    "truong": (90, lambda m, i, h: mot(m, i, h, "/sm/truong?env=uat", None, lambda x, d: d["service"][0]["key"] == f"tag-{x}/svc" and next(t["gt"] for t in d["service"][0]["truong"] if t["ten"] == "CUA") == x + "-may")),
    "ma_tran": (70, lambda m, i, h: mot(m, i, h, "/sm/ma-tran", None, lambda x, d: d["env"] == SM_KIA[x] and [b["bien"] for b in d["hang"][0]["o"]["uat"]["ds"]] == ["CUA_" + x.upper()])),
    "doi_chieu": (40, lambda m, i, h: mot(m, i, h, "/sm/doi-chieu?env=uat&che_do=main", None, lambda x, d: d["ket_qua"]["dich"]["svc"]["bat_buoc_thieu"] == ["CUA_" + x.upper()])),
    "so_env": (40, lambda m, i, h: mot(m, i, h, "/sm/so-env", {"env_a": "sit", "env_b": "uat"}, lambda x, d: f"CHI_{x.upper()}_SIT" in chu(d))),
    "profile_kia": (20, lambda m, i, h: mot(m, i, True, "/sm/day-lap", {"env": "uat", "profile": "p-" + KHAC[m]}, lambda x, d: "Locate has not confirmed" in d["loi"])),
    "luu": (60, luu_secret),
    "secret_kia": (20, secret_kia),
    "ke_hoach": (40, ke_hoach),
    "gui_cheo": (50, gui_cheo),
    "repo_kia": (30, repo_kia),
    "argo": (50, lambda m, i, h: mot(m, i, h, "/argo/app" + ("?moi=1" if i % 4 == 0 else ""), None, lambda x, d: d["tag"] == "tag-" + x and d["bang"]["svc"]["UAT"][0]["ten"] == f"tag-{x}-svc")),
    "argo_kia": (20, lambda m, i, h: mot(m, i, True, "/argo/sync/mo", {"app": f"tag-{m}-svc"} if i % 2 else {"app": f"tag-{KHAC[m]}-svc"}, lambda x, d: d.get("ban") == "R-" + x if i % 2 else "not in the Argo list" in d.get("loi", ""))),
    "api": (50, lambda m, i, h: mot(m, i, True, "/api/req/luu", {"req": {"ten": f"yc-{m}-{i % 5}", "pp": "GET", "duong": "/x"}}, lambda x, d: all(q["ten"].startswith("yc-" + x) for q in d["req"]), ("Up to",)) if i % 2 else mot(
        m, i, h, "/api/trang", None, lambda x, d: all(q["ten"].startswith("yc-" + x) for q in d["req"]))),
    "bien": (30, lambda m, i, h: mot(m, i, h, "/api/bien?env=UAT", None, lambda x, d: f"svc.CHI_{x.upper()}_UAT" in d["secret"])),
    "trang_thai": (50, trang_thai),
    "lich_su": (40, lambda m, i, h: "" if all(x["id"] not in KIA_JOB[m] for x in json.loads(urllib.request.urlopen(urllib.request.Request(BASE + "/lich-su", headers={"X-Jig-Project": m}), timeout=30).read())) else "lịch sử lẫn"),
}
xong()
cham("autoapprove", 3)
du_an.MANUAL_APPROVE = {"PREPROD", "PROD"}  # phép đo cần một job chạy lâu ở UAT: cho UAT tự approve như trước 02/12 (luật mới đo ở man/jenkins/tests/khong_tu_duyet.py)
jb = http("/ke-hoach", {"env": "UAT", "repo": ["svc:pa-ref"]}, "pa")[1]["ma"]
viec_nen = http("/chay", {"ma": jb, "xac_nhan": "UAT"}, "pa")[1]["viec"]  # job của pa chạy suốt lượt đo
KIA_JOB = {"pa": set(), "pb": {viec_nen}}
rd = random.Random(20261125)
ds = [t for t, (n, _) in VIEC.items() for _ in range(n)]
check("SM-W3", f"AC-618 tổng trọng số VIEC bằng SO ({len(ds)} = {SO}), không cắt mất VIEC nào", len(ds) == SO and set(ds) == set(VIEC), [len(ds), sorted(set(VIEC) - set(ds))])
ds = (ds * (SO // len(ds) + 1))[:SO]
rd.shuffle(ds)
viec = [(t, ("pa", "pb")[rd.randrange(2)], i, rd.random() > 0.25) for i, t in enumerate(ds)]
dung = threading.Event()


def doi_lien_tuc():
    x = "pb"
    while not dung.is_set():
        if http("/du-an/doi", {"ma": x})[1] == {"ok": True}:
            them("doi")
        x = KHAC[x]
        time.sleep(0.01)


def chay_viec(v):
    t, m, i, h = v
    try:
        return VIEC[t][1](m, i, h)
    except Exception as e:  # noqa: BLE001
        return f"{t} {m} {i} {h}: {e!r}"


t0 = time.time()
n0 = len(tt())
nguoi = threading.Thread(target=doi_lien_tuc)
nguoi.start()
with ThreadPoolExecutor(LUONG) as tp:
    kq = list(tp.map(chay_viec, viec))
dung.set()
nguoi.join()
giay = time.time() - t0
lan = [x for x in kq if x]
cho(lambda: jenkins.jobs[viec_nen]["trang_thai"] != "dang_chay", 20)
cho(lambda: not jenkins.job_lock.locked())
cham("autoapprove", 0)
con = goi()
sai_con = [x for x in con if any(f"{KHAC[x[1]]}{s}" in " ".join(x[2:]) for s in ("-ref", "-tag")) or f"tag-{KHAC[x[1]]}" in " ".join(x[2:]) and x[0] != "argo"] if all(x[1] in KHAC for x in con) else [x for x in con if x[1] not in KHAC]
check("SM-W3", f"{SO} yêu cầu, {LUONG} luồng, {dem['doi']} lượt đổi Project giữa chừng, {len(con)} tiến trình con, {dem['tu_choi_409']} kế hoạch gửi chéo, {sum(1 for v in viec if not v[3])} không header, {dem['ban']} gặp khoá bận, {dem['da_doi']} bỏ vì Project đã đổi, {dem['thieu_400']} ghi không header bị từ chối: {len(lan)} lẫn ({giay:.1f} s)",
      lan == [] and len(kq) == SO and dem["doi"] > 20 and dem["tu_choi_409"] >= 30, [len(lan), lan[:4]])
check("SM-W3", f"{len(con)} tiến trình con: tham số nào cũng khớp JIG_DU_AN", not sai_con and len(con) > 100, sai_con[:4])
dong = tt()[n0:]
tep = {m: json.loads((T / f"goc/resources/tag-{m}/uat/aws_secrets_uat.json").read_text())[0] for m in ("pa", "pb")}
check("SM-W3", "sau lượt đo: tệp secret mỗi bên chỉ có giá trị của mình; Activity ghi đúng Project", all(tep[m]["secret_key"] == f"tag-{m}/svc" and tep[m]["secret_value"]["CUA"] == m + "-may" and tep[m]["secret_value"]["BAN"].startswith(m) for m in tep)
      and {x["du_an"] for x in dong if x["thao_tac"] == "save"} == {"pa", "pb"} and sum(x["thao_tac"] == "save" for x in dong) + dem["ban"] >= sum(1 for v in viec if v[0] == "luu"), [tep, len(dong)])
check("SM-W3", "job nền của pa chạy qua lúc đổi Project: xong, build và Activity của pa", jenkins.jobs[viec_nen]["trang_thai"] == "xong" and jenkins.jobs[viec_nen]["build"] == ["https://jk.example/pa/UAT/1/"] and {x["du_an"] for x in dong if x["thao_tac"] in ("trigger", "auto-approve")} == {"pa"}, jenkins.jobs[viec_nen])
check("SM-W3", "kế hoạch hai bên còn nguyên sau khi bị gửi chéo", all(jenkins.plans[KE[m]["ma"]]["du_an"] == m for m in ("pa", "pb")))
check("SM-W3", "du-an.json còn nguyên hai Project, không có Project lạ", {p["ma"] for p in json.loads(DS.read_text())["ds"]} == {"pay", "tool", "pa", "pb"} and json.loads(DS.read_text())["dang"] in ("pa", "pb"))
srv.shutdown()

print(("XANH" if not sai else f"HONG {sai}") + f" · {so} phép thử")
sys.exit(1 if sai else 0)

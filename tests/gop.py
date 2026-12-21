#!/usr/bin/env python3
"""gop.py — FR-133, FR-135 đến FR-137 ở cầu: trang biết Project và workspace của mình, workspace theo cửa sổ, đọc gộp và ghi tách từng Project (AC-206 đến AC-208).

    python3 tests/gop.py

Không gọi mạng ngoài loopback: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm, jenkins_cfm.py, argo_token.py là bản giả.
"""
import atexit
import json
import os
import random
import shutil
import socket
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-gop-"))
atexit.register(shutil.rmtree, T, True)
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"), CAU_VAI_MAC_DINH="ops", CAU_JENKINS_PY=str(T / "gia/jk.py"),
                  CAU_GITLAB_PY=str(T / "gia/gl.py"))  # AC-504: Approve, Merge của màn Git kiểm trước qua gl_cmd.py mr-mot (bản giả bên dưới)
os.environ.pop("JIG_DU_AN", None)
with socket.socket() as sk:
    sk.bind(("127.0.0.1", 0))
    PORT = sk.getsockname()[1]
os.environ["CAU_PORT"] = str(PORT)
for d in ("goc/.skills/jenkins/scripts", "cfg", "gia"):
    (T / d).mkdir(parents=True)
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text("")
RP = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": RP("pay", "svc", "pay-rieng")}
TOOL = {"ma": "tool", "ten": "Tool", "sm_tag": "tag-tool", "envs": ["DEV", "QA", "UAT"], "gitlab_nhom": "g/tool", "repos": RP("tool", "svc", "tool-rieng")}
BA = {"ma": "ba", "ten": "Ba", "sm_tag": "tag-ba", "envs": ["UAT"], "gitlab_nhom": "g/ba", "repos": RP("ba", "svc", "ba-rieng")}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY, TOOL, BA], "ghi_de": {}}), encoding="utf-8")
GOI = T / "goi.log"
(T / "gia/jk.py").write_text("""
import json, os, sys
fd = os.open(%r, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
M, C = os.environ.get("JIG_DU_AN", "-"), sys.argv[1]
os.write(fd, ("\\x1f".join([M, *sys.argv[1:]]) + "\\n").encode())
if os.path.exists(%r + M) and C in ("bang", "cho-duyet", "mr-ds"):
    print("JIG_LOI khong_toi 0"); sys.exit(1)
J = "https://jenkins.nonprod.tooling.systematicfunctions.com"
if C == "bang": print(json.dumps({"svc": {"UAT": {"so": 1, "kq": "SUCCESS", "sha": "a" * 8, "rc": "", "cua": M}}}))
elif C == "cho-duyet": print(json.dumps([{"url": J + "/job/" + M + "/job/UAT/job/svc/7/", "so": 7, "ai": "x", "image_tag": "i", "rc_tag": "v1.0.0-rc-1", "hoi": "", "id": "Cho" + M, "so_input": 1, "co_tham_so": False}]))
elif C == "mr-ds": print(json.dumps({"mr": [{"pid": 5, "repo": "svc", "iid": {"pay": 1, "tool": 2, "ba": 3}.get(M, 9), "tieu_de": M, "url": "", "sha": "sha-" + M, "nguon": "f", "dich": "main", "tac_gia": "x", "luc": "1", "nhap": False, "xung_dot": False, "pipeline": "", "nguoi_duyet": [], "can": 0, "da_duyet": False, "duoc": True}], "nhom": M, "loi_repo": {}}))
elif C == "cho-toi": print(json.dumps({"du_an": M, "ten": M, "build": [{"url": "u-" + M, "id": "i", "env": "UAT", "repo": "svc", "so": 1, "ai": "x", "cua_toi": False, "luc": 1}], "mr": [], "loi": {}, "mot_phan": {}}))
elif C == "gate":
    for r in sys.argv[3:]: print("\\u2705 %%s ref=x sha=y → RC_TAG=%%s-tag | ok" %% (r.split(":")[0], M))
elif C == "state": print("NEW")
elif C == "ke-hoach-doc":  # AC-690: gọi lại chính tệp này cho trigger, state (chữ in và nhật ký gọi như cũ); tham-so cũ in OK nên bỏ
    import subprocess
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
else: print("OK")
""" % (str(GOI), str(T / "hong-")))
(T / "gia/gl.py").write_text("""
import json, os, sys
fd = os.open(%r, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
M, C = os.environ.get("JIG_DU_AN", "-"), sys.argv[1]
os.write(fd, ("\\x1f".join([M, *sys.argv[1:]]) + "\\n").encode())
if C == "mr-mot":  # AC-504: chỉ MR của Project trong tiến trình con (JIG_DU_AN) mới có hàng, như in_project của gl_cmd.py
    iid = {"pay": 1, "tool": 2, "ba": 3}.get(M, 9)
    want = {tuple(int(x) for x in v.split(":")) for v in sys.argv[2:] if ":" in v}
    print(json.dumps({"mr": [{"pid": 5, "repo": "svc", "iid": iid, "tieu_de": M, "url": "", "sha": "sha-" + M, "nguon": "f", "dich": "main", "tac_gia": "x", "luc": "1", "nhap": False,
                              "xung_dot": False, "pipeline": "", "nguoi_duyet": [], "can": 0, "da_duyet": False, "duoc": True, "gop": "mergeable", "quyen_gop": True}] if (5, iid) in want else [], "loi_repo": {}}))
else: print("OK")
""" % str(GOI))
(T / "gia/argo_token.py").write_text("""
import json, os, sys
A = sys.argv[1:]
print(json.dumps({"bang": {"svc": {"UAT": [{"ten": A[1] + "-svc"}]}}} if A[0] == "app-ds" else {"ban": "R"}))
""")
import du_an  # noqa: E402
from cau import codes, config, owner, pages, project, routes, server, workspaces  # noqa: E402
from man.cho.cau import waiting
from man.secret.cau import sm

assert str(config.ROOT).startswith(str(T)) and str(config.CODE_FILE).startswith(str(T))
config.BRIDGE_FILE = str(T / "gia/devops_cau.py")
sai = so = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai, so
    so += 1
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""), flush=True)
    sai += not ok


class Cau(ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


srv = Cau(("127.0.0.1", PORT), type("H", (server.Handler,), {"log_message": lambda self, *a: None}))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}"


def tho(path: str, body=None, da=None, ws=None) -> tuple[int, str]:
    """da, ws: giá trị header; None là không gửi, "" là gửi rỗng."""
    r = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), method="GET" if body is None else "POST")
    if body is not None:
        r.add_header("Content-Type", "application/json")
        r.add_header("Origin", BASE)
    for k, v in (("X-Jig-Project", da), ("X-Jig-Workspace", ws)):
        if v is not None:
            r.add_header(k, v)
    try:
        with urllib.request.urlopen(r, timeout=60) as f:
            return f.status, f.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def http(*a, **k) -> tuple[int, dict]:
    c, d = tho(*a, **k)
    return c, json.loads(d or "{}")


goi = lambda: [x.split("\x1f") for x in GOI.read_text(encoding="utf-8").splitlines()] if GOI.is_file() else []
xong = lambda: GOI.unlink(missing_ok=True)
MA_XN = "ma-xac-nhan-thu"
codes.save_code(MA_XN)
assert codes.check_code(MA_XN) is None
luu = lambda ten, *da: workspaces.store({"ten": ten, "mau": 1, "du_an": list(da), "cong_cu": ["jenkins"]})["ma"]

check("AC-206", "bản phát hành bắt buộc header ở đường ghi", config.REQUIRE_PROJECT_HEADER is True)
# ── chưa có workspace nào
c, d = tho("/jenkins")
check("AC-202", "SM-WC1: chưa có workspace thì trang có Project, không có JIG_WS (trang không gửi X-Jig-Workspace); cửa sổ nêu ws thì có", c == 200 and 'window.JIG_DU_AN="pay";' in d and "window.JIG_WS=" not in d.split(pages.JS_SHARED[:80])[0] and 'window.JIG_WS="";' in tho("/jenkins?ws=")[1])
WP, WT, WB, WR = luu("WS Pay", "pay"), luu("WS Tool", "tool", "ba"), luu("WS Ba dự án", "pay", "tool", "ba"), luu("Rỗng", "ba")
kho = workspaces.load()[0]
workspaces.save({**kho, "ds": [{**w, "du_an": []} if w["ma"] == WR else w for w in kho["ds"]]})
http("/workspace/doi", {"ma": WP})
# ── AC-202: trang biết Project, workspace của mình
ENV = {"pay": PAY["envs"], "tool": TOOL["envs"], "ba": BA["envs"]}
for t in sorted(routes.PAGES):
    c, d = tho(f"{t}?du_an=tool&ws={WT}")
    i, j = d.find('window.JIG_DU_AN="tool";window.JIG_WS="%s";' % WT), d.find(pages.JS_SHARED[:80])
    env = json.dumps(ENV["tool"])  # Jig Midnight: mọi trang có window.JIG_ENVS của Project; /secret là màn Midnight (lối vào cũ của trang 1.22 cũng vậy, kiểm dưới)
    check("AC-202", f"{t}?du_an=tool&ws=…: chèn JIG_DU_AN, JIG_WS ngay trước chung.js, env của tool, không repo của Project đang dùng", c == 200 and 0 < i < j and d.count("window.JIG_DU_AN=") == 1 and env in d and "pay-rieng" not in d and "__CHUNG__" not in d, [c, i, j])
    c, d = tho(t)
    check("AC-202", f"{t} không tham số: Project, workspace đang dùng của app", c == 200 and f'window.JIG_DU_AN="pay";window.JIG_WS="{WP}";' in d)
    c, d = tho(f"{t}?du_an=tool&ws=")
    check("AC-202", f"{t}?ws= rỗng mà có mặt là All projects", c == 200 and 'window.JIG_DU_AN="tool";window.JIG_WS="";' in d)
    xau = [f"{t}?du_an=khong-co&ws={WT}", f"{t}?du_an=", f"{t}?du_an=PAY", f"{t}?du_an=pay&du_an=tool", f"{t}?du_an=" + urllib.parse.quote("</script><script>alert(1)</script>"), f"{t}?du_an=pay&ws=ffffffff", f"{t}?ws=xx", f"{t}?ws={WP}&ws={WT}"]
    kq = [tho(u) for u in xau]
    check("AC-202", f"{t}: {len(xau)} cách mã lạ đều ra trang báo lỗi 404, không dữ liệu, không mã Project nào, không chép lại tham số", all(c == 404 and 'role="alert"' in d and ("no longer in Jig" in d or "no longer exists" in d) and "JIG_DU_AN" not in d and "<script" not in d
          and "pay-rieng" not in d and "tool-rieng" not in d and not any(x in d[d.index("<main"):].replace('role="alert"', "") for x in ("alert", "khong-co", "du_an", "ffffffff")) for c, d in kq), [(u, c) for u, (c, d) in zip(xau, kq) if c != 404])
c, d = tho(f"/secret?cu=1&du_an=tool&ws={WT}")  # AC-392: lối vào cũ của trang Secrets 1.22 ra màn Midnight, cùng khuôn /secret
i, j = d.find('window.JIG_DU_AN="tool";window.JIG_WS="%s";' % WT), d.find(pages.JS_SHARED[:80])
check("AC-392", "/secret với tham số cũ của trang 1.22: ra màn Midnight (module sm.js), chèn JIG_DU_AN, JIG_WS trước chung.js, env của tool", c == 200 and 0 < i < j and '<script type="module">' in d and json.dumps(ENV["tool"]) in d and "__CHUNG__" not in d and "__ENV__" not in d, [c, i, j])
c, d = tho(f"/jenkins?du_an=tool&ws={WT}", da="pay")
check("AC-202", "header và địa chỉ nói hai Project khác nhau: báo lỗi, không chọn bừa", c == 404 and "JIG_DU_AN" not in d, c)
c, d = tho("/cai-dat?du_an=khong-co&ws=ffffffff")
check("AC-202", "Setup với mã lạ vẫn mở được (chỗ để sửa), theo Project đang dùng, All projects", c == 200 and 'window.JIG_DU_AN="pay";window.JIG_WS="";' in d, c)
check("AC-202", "trang SSH của cả Mac không có mã Project", all('window.JIG_DU_AN="' not in tho(u)[1] for u in ("/ssh", "/ssh/tach", "/")))
check("AC-202", "chuỗi trong script không đóng được thẻ", routes.script_text("</script>&\u2028'\"") == '"\\u003c/script\\u003e\\u0026\\u2028\'\\""')
check("AC-202", "xem trang của Project khác không đổi Project hay workspace đang dùng của app", du_an.selected()["ma"] == "pay" and workspaces.saved()["ma"] == WP)
c, d = tho(f"/jenkins?ws={WT}")
check("AC-208", "cửa sổ nêu workspace mà chưa có Project: Project đang dùng ngoài workspace đó thì lấy Project đầu của workspace, không mở Project ngoài", c == 200 and f'window.JIG_DU_AN="tool";window.JIG_WS="{WT}";' in d)
check("AC-208", "Project đang dùng thuộc workspace thì giữ", f'window.JIG_DU_AN="pay";window.JIG_WS="{WB}";' in tho(f"/jenkins?ws={WB}")[1])

# ── AC-208: X-Jig-Workspace
dang = lambda **k: http("/workspace", **k)[1]["dang"]["ma"]
check("AC-208", "workspace của yêu cầu: header, ?ws=, rỗng có mặt là All, thiếu là của app", (dang(ws=WT), http(f"/workspace?ws={WT}")[1]["dang"]["ma"], dang(ws=""), http("/workspace?ws=")[1]["dang"]["ma"], dang()) == (WT, WT, "", "", WP))
check("AC-208", "đường đọc, mã workspace lạ: All projects", [dang(ws=x) for x in ("ffffffff", "xx", "00000000")] == ["", "", ""] and http("/bang", da="tool", ws="ffffffff")[0] == 200)
check("AC-208", "trạng thái Setup theo workspace của yêu cầu", (http("/cai-dat/trang-thai", da="tool", ws=WT)[1]["ws"]["dang"]["ma"], http("/cai-dat/trang-thai", da="tool", ws="")[1]["ws"]["dang"]["ma"]) == (WT, ""))
xong()
kq = [http(p, {}, "tool", x) for p in sorted(routes.PROJECT_POST) for x in ("ffffffff", "xx")]
check("AC-208", "đường ghi, mã workspace lạ: 400 ở mọi đường, không gọi ra ngoài", all(c == 400 and "workspace no longer exists" in d["loi"] for c, d in kq) and goi() == [], [x for x in kq if x[0] != 400][:3])
kq = [http(p, {}, "tool", WP) for p in sorted(routes.PROJECT_POST)]
check("AC-208", "đường ghi, Project ngoài workspace của cửa sổ: 403 ở mọi đường, dù All projects thì được", all(c == 403 and "Tool is not in the workspace" in d["loi"] for c, d in kq) and goi() == [], [x for x in kq if x[0] != 403][:3])
KH = {"env": "UAT", "repo": ["svc:v1"]}
kq = [http("/ke-hoach", KH, "tool", x) for x in (WT, "", None, WP)]
check("AC-208", "cửa sổ ở WS Tool ghi được vào tool khi app đang ở WS Pay; All cũng được; không nêu thì theo app nên 403", [c for c, _ in kq] == [200, 200, 403, 403] and kq[0][1]["muc"][0]["params"] == ["RC_TAG=tool-tag"], [c for c, _ in kq])
check("AC-208", "workspace không còn Project: đọc được, mọi đường ghi 403, Waiting rỗng không lỗi", http("/ke-hoach", KH, "tool", WR)[0] == 403 and http("/cho-toi", da="tool", ws=WR)[1]["dem"] == 0 and http("/cai-dat/trang-thai", da="tool", ws=WR)[0] == 200)
r = [http("/du-an/doi", {"ma": "tool"}, ws="ffffffff"), http("/du-an/doi", {"ma": "tool"}, ws=WP)]
check("AC-208", "/du-an/doi: workspace lạ là 400; Project ngoài workspace của cửa sổ bị từ chối; Project đang dùng không đổi", r[0][0] == 400 and "not in the workspace" in r[1][1]["loi"] and du_an.selected()["ma"] == "pay", r)
r = http("/workspace/doi", {"ma": WB}, ws="ffffffff")
check("AC-208", "/workspace/doi gọi từ cửa sổ có workspace vừa bị xoá vẫn đi được", r[0] == 200 and r[1]["dang"]["ma"] == WB, r)
r = http("/workspace/doi", {"ma": WP, "du_an": "pay"}, ws=WT)
check("AC-208", "/workspace/doi trả workspace vừa đổi sang, không phải workspace cũ trong header", r[1].get("ok") and r[1]["dang"]["ma"] == WP and workspaces.saved()["ma"] == WP, r)

# Waiting theo cửa sổ
v = {k: http("/cho-toi", da=da, ws=ws)[1] for k, da, ws in (("pay", "pay", WP), ("tool", "tool", WT), ("all", "pay", ""))}
ai = lambda x: sorted(b["du_an"] for b in x["build"])
check("AC-208", "Waiting của hai cửa sổ: mỗi bên đúng workspace của mình, phần ngoài theo đó; All gom hết", (ai(v["pay"]), ai(v["tool"]), ai(v["all"])) == (["pay"], ["ba", "tool"], ["ba", "classforme", "pay", "tool"])
      and sorted({b["du_an"] for b in v["pay"]["ngoai"]["ds"]}) == ["ba", "classforme", "tool"] and v["all"]["ngoai"]["ds"] == [] and v["tool"]["ws"]["ten"] == "WS Tool", {k: ai(x) for k, x in v.items()})

# sửa, xoá workspace từ cửa sổ khác
r = http("/workspace/luu", {"ma": WP, "ten": "WS Pay", "mau": 2, "du_an": ["ba"], "cong_cu": ["jenkins"]}, "tool", WT)
check("AC-208", "cửa sổ phụ sửa workspace app đang dùng, bỏ Project đang dùng: Project của app đổi sang Project còn lại; cửa sổ phụ vẫn ở workspace của nó", r[1].get("ok") and du_an.selected()["ma"] == "ba" and workspaces.saved()["ma"] == WP and r[1]["dang"]["ma"] == WT, [r, du_an.selected()["ma"]])
workspaces.store({"ma": WP, "ten": "WS Pay", "mau": 1, "du_an": ["pay"], "cong_cu": ["jenkins"]})
r = http("/workspace/luu", {"ma": WT, "ten": "WS Tool", "mau": 2, "du_an": ["ba", "tool"], "cong_cu": ["jenkins"]}, "tool", WT)
check("AC-208", "sửa workspace của cửa sổ phụ không đụng Project của app", r[1].get("ok") and du_an.selected()["ma"] == "pay" and workspaces.saved()["ma"] == WP, r)
WX = luu("Sẽ xoá", "tool")
r = http("/workspace/xoa", {"ma": WX}, "tool", WX)
check("AC-208", "xoá workspace của chính cửa sổ: cửa sổ về All projects, app không đổi; ghi tiếp bằng mã cũ là 400", r[1].get("ok") and r[1]["dang"]["ma"] == "" and workspaces.saved()["ma"] == WP and http("/ke-hoach", KH, "tool", WX)[0] == 400, r)

# thêm Project từ cửa sổ phụ
with du_an.scope("tool"):
    project.last_scan.update({x: {"repo": x, **RP("moi", x)[x], "envs": ["SIT"]} for x in ("r1", "r2")})
    project.last_group["du_an"] = "tool"
r1 = http("/du-an/them", {"ten": "M1", "ma": "m1", "tag": "m1", "repos": ["r1"], "chon": False}, "tool", WT)[1]
r2 = http("/du-an/them", {"ten": "M2", "ma": "m2", "tag": "m2", "repos": ["r2"], "chon": False, "vao_ws": True}, "tool", WT)[1]
check("AC-208", "thêm Project chon:false: không vào workspace nào; kèm vao_ws thì vào workspace của cửa sổ; Project đang dùng của app không đổi",
      r1 == {"ok": True, "ma": "m1"} and r2 == {"ok": True, "ma": "m2", "workspace": "WS Tool"} and workspaces.find(WT)["du_an"] == ["tool", "ba", "m2"] and du_an.selected()["ma"] == "pay", [r1, r2, workspaces.find(WT)])
check("AC-206", "du_an_ds có envs của từng Project", {x["ma"]: x["envs"] for x in http("/cai-dat/trang-thai")[1]["du_an_ds"] if x["ma"] in ENV} == ENV)

# ── AC-206, AC-207: đọc gộp (mỗi Project một yêu cầu, song song), ghi theo Project của dòng
DOC = {"/bang?moi=1": lambda m, d: d["bang"]["svc"]["UAT"]["cua"] == m, "/cho-duyet?moi=1": lambda m, d: [b["id"] for b in d["build"]] == ["Cho" + m], "/mr?moi=1": lambda m, d: d["mr"][0]["sha"] == "sha-" + m,
       "/argo/app?moi=1": lambda m, d: d["bang"]["svc"]["UAT"][0]["ten"] == f"tag-{m}-svc"}


def gop(path: str) -> dict:
    with ThreadPoolExecutor(4) as tp:
        return dict(tp.map(lambda m: (m, http(path, da=m, ws=WB)), ("pay", "tool", "ba")))


for path, dung in DOC.items():
    k = gop(path)
    check("AC-206", f"{path.split('?')[0]}: ba Project hỏi song song, mỗi câu trả đúng của Project đó dù cùng repo, cùng env", all(c == 200 and dung(m, d) for m, (c, d) in k.items()), k)
(T / "hong-tool").touch()
for path in list(DOC)[:3]:
    k = gop(path)
    check("AC-206", f"{path.split('?')[0]}: tool đọc lỗi thì chỉ câu trả của tool có lỗi, pay và ba vẫn có dữ liệu", k["tool"][1].get("loi") and all(not k[m][1].get("loi") and DOC[path](m, k[m][1]) for m in ("pay", "ba")), k)
    c, d = http(path.split("?")[0], da="tool", ws=WB)
    check("AC-206", f"{path.split('?')[0]}: Refresh vừa lỗi thì lượt đọc thường sau đó (mở lại màn) cũng báo lỗi, không đưa lại bản cũ trong đệm như đang đúng", d.get("loi") and not d.get("bang") and not d.get("mr") and not d.get("build"), d)
(T / "hong-tool").unlink()
bd = {m: d["build"][0] for m, (c, d) in gop("/cho-duyet?moi=1").items()}
xong()
than = lambda m: {"muc": [{"url": bd[m]["url"], "id": bd[m]["id"]}], "ma_xn": ""}
r = http("/duyet/nhieu", than("tool"), "pay", WB)[1]
check("AC-207", "duyệt dòng của tool mà gửi mã Project pay: không duyệt gì", "no longer waiting" in r["kq"][0]["loi"] and not [x for x in goi() if x[1] == "answer"], [r, goi()])
r = http("/duyet/nhieu", than("tool"), "tool", WB)[1]
check("AC-207", "duyệt với Project của dòng: duyệt đúng một build, tiến trình con ở tool", r["kq"][0].get("ok") and [x[:3] for x in goi() if x[1] == "answer"] == [["tool", "answer", bd["tool"]["url"]]], [r, goi()])
xong()
r = http("/duyet/nhieu", {"muc": than("tool")["muc"] + than("ba")["muc"], "ma_xn": ""}, "tool", WB)[1]
check("AC-207", "hai dòng của hai Project trong một yêu cầu: chỉ dòng của Project trong yêu cầu đi", sorted(bool(x.get("ok")) for x in r["kq"]) == [False, True] and [x[:3] for x in goi() if x[1] == "answer"] == [["tool", "answer", bd["tool"]["url"]]], [r, goi()])
xong()
r = [http("/mr/gop", {"pid": 5, "iid": 2, "sha": "sha-tool", "dich": "main", "ma_xn": ""}, m, WB)[1] for m in ("pay", "tool")]
check("AC-207", "merge MR của tool: gửi ở pay thì không gửi gì, gửi ở tool thì đúng một lệnh", "no longer open" in r[0].get("loi", "") and r[1].get("ok") and [x[:2] for x in goi() if x[1] == "mr-gop"] == [["tool", "mr-gop"]], [r, goi()])
r = [http("/argo/sync/mo", {"app": "tag-tool-svc"}, m, WB)[1] for m in ("pay", "tool")]
check("AC-207", "Sync app của tool: hộp chỉ mở được ở tool; kế hoạch gửi từ ba là 409", "not in the Argo list" in r[0]["loi"] and r[1].get("ma") and http("/argo/sync", {"ma": r[1]["ma"], "xac_nhan": "UAT"}, "ba", WB)[0] == 409, r)
check("AC-207", "Trigger, kế hoạch dựng ở tool gửi từ pay trong cùng workspace: 409", http("/chay", {"ma": http("/ke-hoach", KH, "tool", WB)[1]["ma"], "xac_nhan": "UAT"}, "pay", WB)[0] == 409)

# ── AC-208: bốn cửa sổ cùng lúc, app đổi workspace liên tục
CUA = [("pay", WP, ["pay"]), ("tool", WT, ["ba", "m2", "tool"]), ("ba", WB, ["ba", "pay", "tool"]), ("classforme", "", ["ba", "classforme", "m1", "m2", "pay", "tool"])]


def mot(i: int) -> str:
    da, ws, ds = CUA[i % 4]
    k = i // 4 % 6
    if k == 0:
        c, d = http("/workspace", da=da, ws=ws)
        ok = d["dang"]["ma"] == ws and sorted(d["dang"]["du_an"]) == ds
    elif k == 1:
        c, d = http("/cho-toi", da=da, ws=ws)
        ok = d["ws"]["ma"] == ws and d["dang"] == da and d["so_du_an"] == len(ds) and set(ai(d)) <= set(ds)
    elif k == 2:
        c, d = http("/cai-dat/trang-thai", da=da, ws=ws)
        ok = d["du_an"]["ma"] == da and d["ws"]["dang"]["ma"] == ws
    elif k == 3:
        c, d = tho(f"/jenkins?du_an={da}&ws={ws}")
        ok = c == 200 and f'window.JIG_DU_AN="{da}";window.JIG_WS="{ws}";' in d
    elif k == 4:
        kia = next(x for x in ("pay", "tool", "classforme") if x not in ds) if ws else ""
        c, d = http("/sm/so-env", {"env_a": "x", "env_b": "y"}, kia or "khong-co", ws)
        ok = c == (403 if ws else 400)
    else:
        c, d = http("/ke-hoach", KH, da, ws) if da != "classforme" else (200, {})
        ok = da == "classforme" or d["muc"][0]["params"] == [f"RC_TAG={da}-tag"]
    return "" if ok else f"cửa sổ {da}/{ws} việc {k}: {c} {str(d)[:200]}"


dung, doi = threading.Event(), [0]


def app_doi():
    while not dung.is_set():
        for w in (WT, "", WB, WP):
            doi[0] += http("/workspace/doi", {"ma": w})[1].get("ok") is True
            time.sleep(0.005)


t = threading.Thread(target=app_doi)
t.start()
viec = list(range(480))
random.Random(7).shuffle(viec)
t0 = time.time()
with ThreadPoolExecutor(24) as tp:
    kq = [x for x in tp.map(mot, viec) if x]
dung.set()
t.join()
check("AC-208", f"{len(viec)} yêu cầu của bốn cửa sổ, 24 luồng, app đổi workspace {doi[0]} lần: {len(kq)} lẫn ({time.time() - t0:.1f} s)", not kq and doi[0] > 20, kq[:4])
check("AC-208", "không lượt nào để lại việc đang chạy hay phạm vi", owner.running() == [] and not du_an.scoped() and workspaces._asked.get() is None)
srv.shutdown()
print(("XANH" if not sai else f"HONG {sai}") + f" · {so} phép thử")
sys.exit(1 if sai else 0)

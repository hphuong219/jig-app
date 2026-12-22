#!/usr/bin/env python3
"""waiting_song_song.py — AC-506 (FR-273), AC-731: `waiting_read doc` song song. Jenkins ∥ GitLab; hai cụm Jenkins song song; trong một cụm
/me ∥ danh sách build đang chạy, rồi WAIT_PAR build cùng lúc (inputs → api/json → wfapi nối tiếp trong một build). Kết quả như bản tuần tự.

    python3 man/jenkins/tests/waiting_song_song.py         # cổng: số lời gọi, số vòng, golden với bản tuần tự, tạm ngừng, lỗi theo cụm
    python3 man/jenkins/tests/waiting_song_song.py --do    # in thêm giây (trễ 0,15 s) để ghi do.md

Falsifier (đỏ trên mã trước AC-506):
  - 2 cụm, 8 build chờ + 6 build chạy không chờ: > 34 lời gọi, hay chuỗi lời gọi nối nhau > 7 vòng (bản tuần tự: 34 vòng);
  - `build` khác bản tuần tự (list đúng thứ tự, dict so theo khoá; E-JW2, E-JW3), hay đổi chỗ giữa hai lượt poll;
  - build PROD 401 mà `loi.jenkins` có mục hay `cum_loi.prod` thiếu (E-JW4);
  - luồng A 401 ở inputs (skill nuốt lỗi), luồng B sau đó 200: tạm ngừng mất, hay có build sau A (E-JW1); Jenkins thu hồi token giữa chừng:
    > 6 lời gọi bị từ chối (E-0.6);
  - nonprod ném ValueError: build PROD không có, hay loi.jenkins khác JIG_LOI loi 0 (E-JW5);
  - `doc all`: GitLab bắt đầu sau khi Jenkins xong (cộng, không song song);
  - 50 luồng set_pause: PAUSE_FILE hỏng JSON hay còn tệp .tmp.
AC-731 (đỏ trên 2d87e0e): Refresh (JIG_KIEM_LAI=1), 403 bị J.inputs (F1) hay stages() (F2) nuốt ở build chờ thứ 2 → build nonprod thiếu
  các build sau, hay tạm ngừng nonprod còn; giữ (xanh cả trước lẫn sau): 403 ở build cuối còn tạm ngừng (F4), 403 ở api/json cắt và có loi.jenkins (F5),
  lượt nền vẫn cắt (F3). Mọi ca so golden với bản tuần tự cùng JIG_KIEM_LAI.
AC-742 (đỏ trên jenkins_cfm.py ở 991727b): 403 mà /me của cụm đọc được thì không tạm ngừng, lượt nền không cắt (F3, F4, F5 với /me 200);
  /me xác nhận bị 403 (me_sau) thì giữ hành vi AC-731 cũ; pool: 5 build chờ cùng 403 ở wfapi/describe → đủ 5 build, không tạm ngừng,
  đúng một /me xác nhận (điểm hẹn ở /me giả: bỏ khoá _ME_LOCK thì hai /me gặp nhau → đỏ).
Skill jenkins THẬT (chép vào thư mục tạm) + hai Jenkins giả trên loopback (nonprod, prod). Không mạng ngoài 127.0.0.1.
"""
import atexit
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parents[3]
DO = "--do" in sys.argv
TRE = 0.15
T = Path(tempfile.mkdtemp(prefix="jig-waiting-ss-"))
atexit.register(shutil.rmtree, T, ignore_errors=True)
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:1200]))
    sai += not ok


class Gia:
    """Jenkins giả của một cụm. Ghi (bắt đầu, xong, đường, mã) TRƯỚC khi trả lời. Đặt trước mỗi lượt: cho (URL build chờ input), ma {đường: mã},
    nhanh {đường} (trễ 0,03 s), thu_hoi (đường: từ lời gọi đó mọi lời gọi trả 401), hong {đường} (JSON hỏng).
    AC-742: me_sau (mã của mọi /me sau /me đầu của lượt, None = 200), me_hen (/me thứ hai trở đi chờ /me thứ ba tới 0,5 s: điểm hẹn)."""

    def __init__(self, ten: str):
        self.ten, self.log, self.chay, self.cho = ten, [], [], set()
        self.ma, self.nhanh, self.hong, self.thu_hoi, self._da_thu, self.tre = {}, set(), set(), None, False, TRE
        self.me_sau, self.me_hen, self.so_me = None, False, 0
        self._k = threading.Condition()
        gia = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                t0 = time.monotonic()
                path = self.path.split("?")[0]
                with gia._k:
                    if gia.thu_hoi and path == gia.thu_hoi:
                        gia._da_thu = True
                    code = 401 if gia._da_thu else gia.ma.get(path, 200)
                    if path == "/me/api/json":
                        gia.so_me += 1
                        gia._k.notify_all()
                        if gia.so_me > 1 and gia.me_sau:
                            code = gia.me_sau
                        if gia.so_me > 1 and gia.me_hen:
                            gia._k.wait_for(lambda: gia.so_me >= 3, 0.5)
                time.sleep(0.03 if path in gia.nhanh else gia.tre)
                body = json.dumps(gia.tra(path)).encode() if code == 200 else b"{}"
                if code == 200 and path in gia.hong:
                    body = b"{hong"
                with gia._k:
                    gia.log.append((t0, time.monotonic(), path, code))
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.srv.daemon_threads = True
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        atexit.register(self.srv.shutdown)

    def lai(self) -> None:
        self.log, self.ma, self.nhanh, self.hong, self.thu_hoi, self._da_thu = [], {}, set(), set(), None, False
        self.me_sau, self.me_hen, self.so_me = None, False, 0

    def tra(self, path: str):
        u = self.url + path
        if path == "/me/api/json":
            return {"id": "phuong", "fullName": "Phuong L"}
        if path == "/computer/api/json":
            ex = [{"currentExecutable": {"url": b + "execution/node/3/"}} for b in self.chay]
            return {"computer": [{"executors": ex[:4], "oneOffExecutors": ex[4:]}, {"executors": [{"currentExecutable": None}]}]}
        b = u.rsplit("/wfapi/", 1)[0] + "/" if "/wfapi/" in u else u[:-len("api/json")]
        so = int(b.rstrip("/").rsplit("/", 1)[1])
        if path.endswith("/wfapi/pendingInputActions"):
            return [{"id": f"Ap{so}", "message": f"Deploy {so}?", "inputs": [{"name": "X"}] if so % 7 == 0 else []}] if b in self.cho else []
        if path.endswith("/wfapi/describe"):
            start = 1_700_000_000_000 + (0 if so % 5 == 0 else so * 1000)  # so chia hết cho 5: cùng lúc chờ (E-JW3)
            return {"stages": [{"name": "Build", "status": "SUCCESS", "startTimeMillis": start - 9000, "durationMillis": 9000},
                               {"name": "Approval", "status": "PAUSED_PENDING_INPUT", "startTimeMillis": start, "durationMillis": 5000, "pauseDurationMillis": 3000},
                               {"name": "Helm Deploy", "status": "NOT_EXECUTED"}]}
        if path.endswith("/api/json"):
            return {"number": so, "timestamp": 1_690_000_000_000 + so, "actions": [{"parameters": [{"name": "RC_TAG", "value": f"v1.{so}"}]},
                                                                                {"causes": [{"userId": "phuong" if so % 2 else "lan", "userName": "Phuong L" if so % 2 else "Lan"}]}]}
        return {}


NP, PR = Gia("nonprod"), Gia("prod")
REPOS = [f"r{i}" for i in range(1, 6)]
DA = {"ma": "ss", "ten": "Song song", "sm_tag": "ss", "envs": ["SIT", "UAT", "PREPROD", "PROD"], "gitlab_nhom": "g/ss",
      "repos": {r: {"nhom": "n", "jenkins": "O/{env}/" + r, "gitlab": "g/ss/" + r} for r in REPOS}}
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
shutil.copy(G / "bo-skill/jenkins/scripts/jenkins.py", T / "goc/.skills/jenkins/scripts/jenkins.py")
(T / "goc/devops.env").write_text("# rỗng\n", encoding="utf-8")
(T / "goc/du-an.json").write_text(json.dumps({"dang": "ss", "ds": [DA], "ghi_de": {}}), encoding="utf-8")
for k in ("JIG_KIEM_LAI", "GITLAB_PAT", "JENKINS_URL", "ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), JIG_SKILLS=str(T / "goc/.skills"), JIG_DU_AN="ss",
                  CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"),
                  CAU_THAO_TAC=str(T / "tt.jsonl"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"),
                  JENKINS_NONPROD_URL=NP.url, JENKINS_PROD_URL=PR.url, JENKINS_NONPROD_TOKEN="u:t", JENKINS_PROD_TOKEN="u:t",
                  JIG_PREPROD_USES="nonprod", NO_PROXY="127.0.0.1", PYTHONDONTWRITEBYTECODE="1")
sys.path.insert(0, str(G / "nguon/jenkins"))

import waiting_read as W  # noqa: E402

K, J, P = W.K, W.J, W.P
K.PAUSE = True  # như main() của `doc`
GL = {"tre": 0.0, "moc": []}


def gitlab_gia():
    t0 = time.monotonic()
    time.sleep(GL["tre"])
    GL["moc"].append((t0, time.monotonic()))
    return {"mr": [{"pid": 1, "iid": 2, "repo": "r1", "tieu_de": "feat", "url": "https://gl/mr/2", "sha": "abc", "duoc": True}], "nhom": "g/ss"}


K.mr_read = gitlab_gia


def dat_build() -> None:
    """nonprod: UAT r1..r5, PREPROD r1..r4 (9 đang chạy, 5 chờ); prod: PROD r1..r5 (5 đang chạy, 3 chờ). Một executor ngoài Project."""
    NP.chay = [P.url_job(NP.url, "UAT", r) + f"{10 + i}/" for i, r in enumerate(REPOS)] + [P.url_job(NP.url, "PREPROD", r) + f"{20 + i}/" for i, r in enumerate(REPOS[:4])]
    NP.chay.append(NP.url + "/job/khac/job/x/3/")
    PR.chay = [P.url_job(PR.url, "PROD", r) + f"{30 + i}/" for i, r in enumerate(REPOS)]
    ds = sorted(b for b in NP.chay if "/O/" in b)
    NP.cho = {ds[i] for i in (0, 2, 3, 5, 7)}
    PR.cho = {PR.chay[i] for i in (0, 2, 4)}


dat_build()
NP_DS = sorted(b for b in NP.chay if "/O/" in b)  # thứ tự URL của cụm nonprod (thứ tự tuần tự)


def tuan_tu(out: dict) -> None:
    """Bản tuần tự trước AC-506 (waiting_read.read_jenkins ở HEAD 2026-12-17), làm golden. Không sửa."""
    envs = W.approval_envs()
    by = {}
    for e in envs:
        by.setdefault(W.to_chuc.cluster(e), []).append(e)
    for which, cum_envs in sorted(by.items()):
        if not K.live(which):
            out["chua_dat"] += cum_envs
            continue
        if which == "prod" and K.token_state(which):
            out["cum_loi"]["prod"] = K.prod_state(K.token_state(which))
            continue
        try:
            jk = K.jenkins_of(which)
            me = jk.get(jk.url.rstrip("/") + "/me/api/json", "id,fullName") or {}
            mine = {x for x in (me.get("id"), me.get("fullName")) if x}
            base = W.to_chuc.cluster_url("jenkins", which) or jk.url
            for b in sorted(J.running(jk)):
                k = W.owner_of(b, base, cum_envs)
                if not k:
                    continue
                i = J.inputs(jk, b)
                if not i:
                    continue
                info = jk.get(b + "api/json", "number,timestamp,actions[parameters[name,value],causes[userId,userName]]") or {}
                st, since = W.stages(jk, b)
                who = K.started_by(info)
                rc, img = J.param(info, "RC_TAG") or "", J.param(info, "IMAGE_TAG") or ""
                out["build"].append({"url": b, "id": i[0].get("id") or "", "env": k[0], "repo": k[1], "so": info.get("number"), "ai": who["ai"], "ai_id": who["ai_id"],
                                     "cua_toi": bool(who["ai"] in mine or who["ai_id"] in mine), "luc": info.get("timestamp") or 0, "cho_tu": since or info.get("timestamp") or 0,
                                     "rc_tag": rc, "image_tag": img, "tag": rc or img, "stage": st, "so_input": len(i), "co_tham_so": bool(i[0].get("inputs")),
                                     "hoi": str(i[0].get("message") or "")[:200], "cum": which,
                                     "duoc": len(i) == 1 and not i[0].get("inputs")})
        except (J.HttpError, OSError, K.WrongCluster) as e:
            if which == "prod":
                out["cum_loi"]["prod"] = K.prod_state(e)
            else:
                out["loi"].setdefault("jenkins", K.error_kind(e))
        except SystemExit:
            if which == "prod":
                out["cum_loi"]["prod"] = K.prod_state(K.token_state(which) or "thieu_token")
            else:
                out["loi"].setdefault("jenkins", W.DEAD)


MOI = W.read_jenkins


def doc(ban: str, which: str = "jenkins", cau=None) -> tuple:
    """Một lượt `doc` (ban «moi» hay «cu»): PAUSE_FILE xoá trước; cau(NP, PR) đặt luật lỗi. Trả (out, giây, log nonprod, log prod, tạm ngừng)."""
    K.PAUSE_FILE.unlink(missing_ok=True)
    for v in list(vars(K).values()):  # AC-742: /me xác nhận nhớ theo tiến trình ({cụm: bool}); ở thật mỗi lượt doc là một tiến trình con.
        if isinstance(v, dict) and v and {NP.url, PR.url} >= set(v) and all(isinstance(x, bool) for x in v.values()):  # không neo tên biến
            v.clear()
    NP.lai()
    PR.lai()
    GL["moc"].clear()
    if cau:
        cau()
    W.read_jenkins = MOI if ban == "moi" else tuan_tu
    buf = io.StringIO()
    t0 = time.monotonic()
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            out = W.read(which)
    finally:
        W.read_jenkins = MOI
    return out, time.monotonic() - t0, list(NP.log), list(PR.log), K.paused()


def gon(out: dict) -> dict:
    """Golden: list giữ thứ tự, dict so theo khoá (E-JW2); `luc` của cum_loi là đồng hồ nên bỏ."""
    o = json.loads(json.dumps(out, sort_keys=True))
    for v in (o.get("cum_loi") or {}).values():
        v.pop("luc", None)
    return o


def vong(*logs) -> int:
    """Chuỗi dài nhất lời gọi nối nhau (lời sau bắt đầu sau khi lời trước xong), theo mốc giờ phía Jenkins giả."""
    ds = sorted((x for lg in logs for x in lg), key=lambda x: x[0])
    best = []
    for i, (s, _, _, _) in enumerate(ds):
        best.append(1 + max([best[j] for j in range(i) if ds[j][1] <= s] or [0]))
    return max(best or [0])


# ── 1. Ca không lỗi: số lời gọi, số vòng
moi, s_moi, lnp, lpr, _ = doc("moi")
cu, s_cu, cnp, cpr, _ = doc("cu")
n = len(lnp) + len(lpr)
check("AC-506", f"2 cụm, 8 chờ + 6 chạy không chờ: {n} lời gọi ≤ 34 (bản tuần tự {len(cnp) + len(cpr)})", n <= 34 and len(cnp) + len(cpr) == 34, {"moi": n, "cu": len(cnp) + len(cpr)})
v = vong(lnp, lpr)
check("AC-506", f"chuỗi lời gọi nối nhau {v} vòng ≤ 7 = 1 (/me ∥ đang chạy) + 3 × ⌈9/6⌉ (bản tuần tự {vong(cnp, cpr)})", v <= 7, {"vong": v, "cu": vong(cnp, cpr)})
check("AC-506", "hai cụm đọc cùng lúc: lời gọi đầu của Jenkins PROD bắt đầu trước khi nonprod xong",
      lpr and lnp and min(x[0] for x in lpr) < max(x[1] for x in lnp), {"np": [x[:2] for x in lnp][-1:], "pr": [x[:2] for x in lpr][:1]})

# ── 2. Golden: như bản tuần tự, giữ thứ tự qua hai lượt poll (E-JW2, E-JW3)
check("AC-506", "build, loi, cum_loi, chua_dat y bản tuần tự (list đúng thứ tự, dict theo khoá)", gon(moi) == gon(cu), {"moi": gon(moi)["build"][:3], "cu": gon(cu)["build"][:3]})
check("AC-506", "8 build chờ, đủ khoá cũ (cum, duoc), không thêm quyen", len(moi["build"]) == 8 and all({"cum", "duoc"} <= set(b) and "quyen" not in b for b in moi["build"]),
      moi["build"][:1])
dong = [(b["cum"], b["url"]) for b in moi["build"] if b["cho_tu"] == moi["build"][0]["cho_tu"]]
check("AC-506", "cho_tu bằng nhau: nonprod trước prod, rồi theo URL (E-JW3)", len(dong) >= 2 and dong == sorted(dong, key=lambda x: (x[0] != "nonprod", x[1])), dong)
moi2 = doc("moi")[0]
check("AC-506", "lượt poll thứ hai: hàng không đổi chỗ", [b["url"] for b in moi2["build"]] == [b["url"] for b in moi["build"]] and gon(moi2) == gon(moi),
      [b["url"] for b in moi2["build"]])

# ── 3. Cụm PROD hỏng: nonprod đủ, lỗi vào cum_loi.prod, không vào loi.jenkins (E-JW4)
for ten, cau in (("/me 401", lambda: PR.ma.update({"/me/api/json": 401})),
                 ("api/json build PROD 401", lambda: PR.ma.update({PR.chay[2][len(PR.url):] + "api/json": 401}))):
    m, _, _, _, tn = doc("moi", cau=cau)
    c = doc("cu", cau=cau)[0]
    cl = (m.get("cum_loi") or {}).get("prod") or {}
    check("AC-506", f"PROD {ten}: cum_loi.prod het_phien, loi.jenkins không có, 5 build nonprod đủ, tạm ngừng PROD ghi; y bản tuần tự",
          cl.get("ma") == "401" and "jenkins" not in m["loi"] and [b["cum"] for b in m["build"]].count("nonprod") == 5 and PR.url in tn and gon(m) == gon(c),
          {"moi": gon(m), "cu": gon(c), "tn": tn})
ip = J.inputs


def inputs_thoat(jk, b):
    if b.startswith(PR.url):
        raise SystemExit(2)  # need() của skill thoát trong luồng
    return ip(jk, b)


J.inputs = inputs_thoat
m, c = doc("moi")[0], doc("cu")[0]
J.inputs = ip
check("AC-506", "SystemExit trong luồng build PROD: cum_loi.prod thieu, nonprod đủ, không loi.jenkins; y bản tuần tự",
      ((m.get("cum_loi") or {}).get("prod") or {}).get("trang_thai") == "thieu" and "jenkins" not in m["loi"] and len(m["build"]) == 5 and gon(m) == gon(c),
      {"moi": gon(m), "cu": gon(c)})

# ── 4. Tạm ngừng: luồng A 401 ở inputs (skill nuốt), luồng B sau đó 200 (E-JW1); thu hồi giữa chừng (E-0.6)
A, B_ = NP_DS[2][len(NP.url):] + "wfapi/pendingInputActions", NP_DS[3][len(NP.url):] + "wfapi/pendingInputActions"


def a401():
    NP.ma[A] = 401
    NP.nhanh.add(A)


m, _, lnp, _, tn = doc("moi", cau=a401)
c, _, _, _, tc = doc("cu", cau=a401)
b200 = [x for x in lnp if x[2] == B_ and x[3] == 200]
check("AC-506", "A 401 ở inputs, B (đang bay) trả 200 sau đó: tạm ngừng nonprod còn 401", b200 and b200[0][1] > [x for x in lnp if x[2] == A][0][1]
      and (tn.get(NP.url) or {}).get("ma") == 401 and (tc.get(NP.url) or {}).get("ma") == 401, {"tn": tn, "b200": b200})
sau = [b["url"] for b in m["build"] if b["cum"] == "nonprod" and NP_DS.index(b["url"]) >= 2]
check("AC-506", "không build nào từ A trở đi; B không GET api/json; build sau chỗ cắt không gửi; y bản tuần tự",
      not sau and not [x for x in lnp if x[2] == NP_DS[3][len(NP.url):] + "api/json"] and not [x for x in lnp if any(x[2].startswith(u[len(NP.url):]) for u in NP_DS[6:])]
      and gon(m) == gon(c), {"sau": sau, "moi": gon(m)["build"], "cu": gon(c)["build"], "goi": [x[2] for x in lnp]})
m, _, lnp, _, tn = doc("moi", cau=lambda: setattr(NP, "thu_hoi", A))
tu_choi = [x for x in lnp if x[3] == 401]
check("AC-506", f"Jenkins thu hồi token từ lời gọi của A: {len(tu_choi)} lời gọi bị từ chối ≤ 6, tạm ngừng còn, không build nào từ A trở đi",
      len(tu_choi) <= 6 and (tn.get(NP.url) or {}).get("ma") == 401 and not [b for b in m["build"] if b["cum"] == "nonprod" and NP_DS.index(b["url"]) >= 2],
      {"tu_choi": [x[2] for x in tu_choi], "tn": tn, "moi": m["build"]})

# ── 5. nonprod ném lỗi lạ (JSON hỏng → ValueError): PROD vẫn có, loi.jenkins = ODD (E-JW5)
m = doc("moi", cau=lambda: NP.hong.add(NP_DS[3][len(NP.url):] + "api/json"))[0]
check("AC-506", "nonprod ValueError ở build thứ 4: 3 build PROD vẫn có, loi.jenkins = JIG_LOI loi 0, nonprod giữ tiền tố trước build lỗi",
      [b["cum"] for b in m["build"]].count("prod") == 3 and m["loi"].get("jenkins") == W.ODD
      and sorted(b["url"] for b in m["build"] if b["cum"] == "nonprod") == [NP_DS[0], NP_DS[2]], {"build": [(b["cum"], b["url"]) for b in m["build"]], "loi": m["loi"]})

# ── 6. doc all: GitLab ∥ Jenkins (tổng ≈ max, không cộng)
GL["tre"] = 0.6
m, s_all, lnp, lpr, _ = doc("moi", "all")
g0 = GL["moc"][0][0] if GL["moc"] else 1e18
check("AC-506", "doc all: GitLab bắt đầu trước khi Jenkins xong; MR và build đều có, thứ tự khoá loi như cũ",
      g0 < max(x[1] for x in lnp + lpr) and len(m["mr"]) == 1 and len(m["build"]) == 8 and m["nhom"] == "g/ss" and m["nguon"] == ["jenkins", "gitlab"],
      {"g0": g0, "jk_xong": max(x[1] for x in lnp + lpr), "m": {k: m[k] for k in ("mr", "nhom", "loi")}})
GL["tre"] = 0.0

# ── 7. 50 luồng set_pause: tệp JSON hợp lệ, không còn .tmp
K.PAUSE_FILE.unlink(missing_ok=True)
ts = [threading.Thread(target=K.set_pause, args=(f"http://c{i % 7}", 401 if i % 3 else 0)) for i in range(50)]
for t in ts:
    t.start()
for t in ts:
    t.join()
try:
    ok = isinstance(json.loads(K.PAUSE_FILE.read_text(encoding="utf-8")), dict)
except (OSError, ValueError):
    ok = False
tmp = list(K.PAUSE_FILE.parent.glob(K.PAUSE_FILE.stem + "*.tmp"))
check("AC-506", "50 luồng set_pause: PAUSE_FILE JSON hợp lệ, không còn tệp .tmp", ok and not tmp, {"tmp": [str(x) for x in tmp]})
K.PAUSE_FILE.unlink(missing_ok=True)

# ── 8. AC-731: Refresh (JIG_KIEM_LAI=1) — 401/403 bị J.inputs/stages nuốt ở build k không cắt build k+1…, 200 sau xoá tạm ngừng; y bản tuần tự.
#    Lượt nền (không JIG_KIEM_LAI) giữ chỗ cắt. Trễ nhỏ: các ca này không đo song song, chỉ so kết quả với golden tuần tự.
def nd(i: int, duoi: str) -> str:
    return NP_DS[i][len(NP.url):] + duoi


def np_url(m: dict) -> list:
    return [b["url"] for b in m["build"] if b["cum"] == "nonprod"]  # thứ tự hiển thị (theo cho_tu); thứ tự so bằng golden


CHO_NP = [b for b in NP_DS if b in NP.cho]  # 5 build nonprod chờ, theo thứ tự URL: NP_DS[0, 2, 3, 5, 7]
NP.tre = PR.tre = 0.005
KHONG2 = [b for b in CHO_NP if b != NP_DS[2]]
CA = []
for me, ma_me in (("/me xác nhận 403", 403), ("/me 200", None)):  # AC-742: «/me 403» giữ hành vi AC-731 cũ; «/me 200» không tạm ngừng, không cắt
    ok = ma_me is None
    for ten, kl, duong, mong, tam in (
            ("F1 Refresh, 403 ở pendingInputActions build chờ thứ 2", True, nd(2, "wfapi/pendingInputActions"), KHONG2, None),
            ("F2 Refresh, 403 ở wfapi/describe build chờ thứ 2", True, nd(2, "wfapi/describe"), CHO_NP, None),
            ("F4 Refresh, 403 ở pendingInputActions build cuối (không có 200 sau)", True, nd(8, "wfapi/pendingInputActions"), CHO_NP, None if ok else 403),
            ("F5 Refresh, 403 ở api/json build chờ thứ 2 (ném ra, không nuốt)", True, nd(2, "api/json"), CHO_NP[:1], None if ok else 403),
            ("F3 lượt nền, 403 ở pendingInputActions build chờ thứ 2", False, nd(2, "wfapi/pendingInputActions"), KHONG2 if ok else CHO_NP[:1], None if ok else 403)):
        CA.append((f"{ten}, {me}", kl, (lambda d=duong, m=ma_me: (NP.ma.update({d: 403}), setattr(NP, "me_sau", m))), mong, tam,
                   "AC-742" if ok and (tam != None or ten[:2] in ("F3", "F4", "F5")) else "AC-731"))  # noqa: E711
for ten, kl, cau, mong, tam, ac in CA:
    if kl:
        os.environ["JIG_KIEM_LAI"] = "1"
    try:
        m, _, lnp, _, tn = doc("moi", cau=cau)
        c, _, _, _, tc = doc("cu", cau=cau)
    finally:
        os.environ.pop("JIG_KIEM_LAI", None)
    ma = (tn.get(NP.url) or {}).get("ma")
    loi_ok = ("jenkins" in m["loi"]) == ten.startswith("F5")
    st2 = [b["stage"] for b in m["build"] if b["url"] == NP_DS[2]]
    stage_ok = not ten.startswith("F2") or st2 == [[]]  # describe 403: build vẫn vào, stage rỗng
    check(ac, f"{ten}: build nonprod đúng {len(mong)} build chờ, tạm ngừng nonprod {tam or 'không còn'}, 3 build PROD, y bản tuần tự",
          sorted(np_url(m)) == mong and ma == tam and (tc.get(NP.url) or {}).get("ma") == tam and loi_ok and stage_ok
          and [b["cum"] for b in m["build"]].count("prod") == 3 and gon(m) == gon(c),
          {"moi": np_url(m), "mong": mong, "tn": tn, "tc": tc, "loi": m["loi"], "st2": st2, "cu": np_url(c)})

# ── 9. AC-742: pool lượt nền, 5 build chờ nonprod cùng 403 ở wfapi/describe, /me 200 → đủ 5 build (stage rỗng), không tạm ngừng, một /me xác nhận
def ac742_pool():
    for i in (0, 2, 3, 5, 7):
        NP.ma[nd(i, "wfapi/describe")] = 403
    NP.me_hen = True


m, _, lnp, _, tn = doc("moi", cau=ac742_pool)
c = doc("cu", cau=ac742_pool)[0]
me_np = [x for x in lnp if x[2] == "/me/api/json"]
check("AC-742", "pool: 5 build chờ cùng 403 ở wfapi/describe, /me 200 → đủ 5 build nonprod, không tạm ngừng, y bản tuần tự",
      sorted(np_url(m)) == CHO_NP and not tn and all(b["stage"] == [] for b in m["build"] if b["cum"] == "nonprod") and gon(m) == gon(c),
      {"moi": np_url(m), "tn": tn, "cu": np_url(c)})
check("AC-742", f"pool: {len(me_np)} GET /me nonprod = 1 của lượt đọc + đúng 1 xác nhận 403 (các luồng chờ nhau ở khoá)", len(me_np) == 2, [x[2:] for x in lnp])
NP.tre = PR.tre = TRE
K.PAUSE_FILE.unlink(missing_ok=True)

if DO:
    print(f"do   AC-506 doc jenkins (trễ {TRE} s, 34 lời gọi): tuần tự {s_cu:.2f} s → song song {s_moi:.2f} s; doc all (GitLab 0,6 s) {s_all:.2f} s")
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

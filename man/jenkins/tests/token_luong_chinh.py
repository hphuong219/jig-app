#!/usr/bin/env python3
"""token_luong_chinh.py — AC-743 (P2): token chỉ có trong devops.env (không biến môi trường, Keychain trống). J.tokens() của skill gán
_TOKENS = {} rồi mới đọc tệp, nên luồng thứ hai vào lúc đó thấy dict rỗng: need() thoát, nguồn báo DEAD dù token có. Cầu nạp devops.env ở luồng
chính trước pool: `waiting_read doc all` (Jenkins ∥ GitLab) và `wf_cfm replay-xem-nhieu` (pool REPLAY_PAR build).

    python3 man/jenkins/tests/token_luong_chinh.py

Khe đua dựng tất định bằng điểm hẹn, không bằng trễ: `open` của skill (J.open) trả tệp mà luồng đang đọc devops.env dừng ở dòng đầu cho tới khi
một luồng khác đã gọi xong J.tokens() trong lúc đó (trần HEN giây). Mã cũ: luồng thứ hai luôn thấy {} → đỏ chắc chắn; mã mới: chỉ luồng chính đọc,
tốn một trần HEN mỗi lượt.

Falsifier (đỏ trên mã trước AC-743, HEAD 37fddcd):
  - `doc all`: loi.gitlab hay loi.jenkins có mục (DEAD) dù devops.env đủ token;
  - `replay-xem-nhieu` 6 build: SystemExit thoát khỏi pool (cả lô chết) hay một build mang loi thay vì script.
Giữ (xanh cả trước lẫn sau): devops.env đọc hỏng (OSError) → `doc all` vẫn trả JSON, mỗi nguồn tự báo lỗi của nó, không ném.
Skill jenkins THẬT (chép vào thư mục tạm, moi_truong.py) + Jenkins giả loopback (gia_jenkins.py). GitLab: K.mr_read giả nhưng dựng J.GitLab() thật
(need("GITLAB_PAT") — chỗ đọc token của nguồn GitLab). Không mạng ngoài 127.0.0.1.
"""
import contextlib
import io
import json
import os
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

HEN = 0.4  # trần điểm hẹn (giây): mã mới tốn đúng một trần mỗi lượt, mã cũ không chờ
REPOS = [f"r{i}" for i in range(1, 7)]
M.DU_AN = {"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "UAT"],
                                  "repos": {r: {"nhom": "svc", "jenkins": "AEH/pay/{env}/" + r, "gitlab": "aeh/pay/" + r} for r in REPOS}}]}
JOBS = {e: {r: [GJ.B(1, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"]), GJ.B(40 + i, "FAILURE", GJ.NODE_STAGES, "Security Scans", "FAILED", GJ.LOG_QG)]
            for i, r in enumerate(REPOS, 1)} for e in ("SIT", "UAT")}
T, srv = M.dung(JOBS, "jig-jk-token-")
check = M.check
G = M.G
TOK = "tester:tok-123"  # AUTH của Jenkins giả
for k in ("JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "GITLAB_PAT", "JENKINS_PROD_URL"):
    os.environ.pop(k, None)
os.environ.update(JIG_DU_AN="pay", PYTHONDONTWRITEBYTECODE="1")
sys.path.insert(0, str(G / "nguon/jenkins"))

import waiting_read as W  # noqa: E402
sys.path.insert(0, str(G / "nguon/jenkins"))  # waiting_read bỏ thư mục của nó khỏi sys.path
import wf_cfm as WC  # noqa: E402

K, J = W.K, W.J
Path(J.ENV_FILE).write_text("# devops.env của test\nJENKINS_NONPROD_URL=\n" + f"JENKINS_NONPROD_TOKEN={TOK}\nGITLAB_PAT=glpat-test\n", encoding="utf-8")
check("AC-743", "môi trường: token chỉ ở devops.env (không biến môi trường)", not os.environ.get("JENKINS_NONPROD_TOKEN") and not os.environ.get("GITLAB_PAT"))

# ── Điểm hẹn quanh J.tokens / J.open của skill thật
TOKENS_THAT, OPEN_THAT = J.tokens, open
cv = threading.Condition()
st = {"doc": None, "dang": False, "chen": 0}


def tokens_hen():
    """Luồng nạp (gặp _TOKENS None) ghi tên; luồng khác vào lúc đó chờ tới khi luồng nạp đang đọc dở, gọi skill thật, rồi báo «đã chen»."""
    me = threading.get_ident()
    with cv:
        if J._TOKENS is None and st["doc"] is None:
            st["doc"] = me
        chen = st["doc"] not in (None, me)
        if chen:
            cv.wait_for(lambda: st["dang"] or st["doc"] is None, timeout=HEN)
    try:
        return TOKENS_THAT()
    finally:
        if chen:
            with cv:
                st["chen"] += 1
                cv.notify_all()


class TepHen:
    def __init__(self, f):
        self.f = f

    def __enter__(self):
        return self

    def __exit__(self, *a):
        with cv:
            st["doc"], st["dang"] = None, False
            cv.notify_all()
        return self.f.__exit__(*a)

    def __iter__(self):
        with cv:
            st["dang"] = True
            cv.notify_all()
            cv.wait_for(lambda: st["chen"] > 0, timeout=HEN)  # dòng đầu: chờ một luồng khác chen vào (mã cũ), hay hết trần (mã mới)
        return iter(self.f)


def open_hen(path, *a, **k):
    f = OPEN_THAT(path, *a, **k)
    if str(path) == str(J.ENV_FILE) and "w" not in "".join(str(x) for x in a[:1]) + str(k.get("mode", "")):
        return TepHen(f)
    return f


J.tokens, J.open = tokens_hen, open_hen


def lai() -> None:
    """Như tiến trình con mới: skill chưa nạp devops.env; điểm hẹn sạch; không tạm ngừng; đệm đọc của cầu trống."""
    J._TOKENS = None
    st.update(doc=None, dang=False, chen=0)
    K.PAUSE_FILE.unlink(missing_ok=True)


def gitlab_gia() -> dict:
    J.GitLab()  # need("GITLAB_PAT") của skill thật: chỗ nguồn GitLab đọc token
    return {"mr": [], "nhom": "aeh/pay"}


def cum_gia(which, envs, jk):
    return [], None, []  # client của cụm đã dựng (jenkins_creds → need) ở luồng Jenkins; phần đọc build không thuộc AC này


K.mr_read, W.read_cum = gitlab_gia, cum_gia


def doc_all() -> tuple[dict | None, str]:
    lai()
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            return W.read("all"), buf.getvalue()
    except BaseException as e:  # noqa: BLE001
        return None, f"{type(e).__name__}: {e}"


# ── 1. doc all: Jenkins ∥ GitLab, không nguồn nào DEAD giả
hong = []
for i in range(5):
    out, log = doc_all()
    if out is None or out["loi"] or st["chen"]:
        hong.append({"lan": i, "loi": out and out["loi"], "chen": st["chen"], "log": log[-300:]})
check("AC-743", "doc all × 5, luồng thứ hai chen đúng lúc skill đang đọc devops.env: không loi.jenkins, không loi.gitlab (không DEAD giả)",
      not hong, hong[:2])
out, _ = doc_all()
check("AC-743", "doc all: hai nguồn đều chạy (nguon jenkins, gitlab; nhom từ GitLab)", out is not None and out["nguon"] == ["jenkins", "gitlab"]
      and out["nhom"] == "aeh/pay", out)

# ── 2. replay-xem-nhieu: 6 build, pool REPLAY_PAR; mọi build có script
URLS = [srv.url + f"/job/AEH/job/pay/job/SIT/job/{r}/{JOBS['SIT'][r][1]['number']}/" for r in REPOS]


def replay_nhieu(urls: list) -> tuple[dict | None, str]:
    lai()
    buf, cu = io.StringIO(), sys.stdin
    sys.stdin = io.StringIO(json.dumps(urls))
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(io.StringIO()):
            WC.cmd_replay_nhieu()
        return json.loads(buf.getvalue().strip().splitlines()[-1]), ""
    except BaseException as e:  # noqa: BLE001 — SystemExit của need() trong pool thoát cả lệnh ở mã cũ
        return None, f"{type(e).__name__}: {e}"
    finally:
        sys.stdin = cu


hong = []
for i in range(3):
    d, e = replay_nhieu(URLS)
    if d is None or any(not isinstance(d.get(u), dict) or "script" not in d[u] for u in URLS) or st["chen"]:
        hong.append({"lan": i, "e": e, "d": {u.rsplit("/job/", 1)[-1]: (v if "script" not in v else "script") for u, v in (d or {}).items()}, "chen": st["chen"]})
check("AC-743", "replay-xem-nhieu 6 build × 3, luồng chen lúc đang đọc devops.env: lệnh không chết, mọi build có script (không loi token giả)",
      not hong, hong[:2])
d, _ = replay_nhieu([])
check("AC-743", "replay-xem-nhieu danh sách rỗng: in {} như cũ", d == {}, d)

# ── 3. Giữ: devops.env đọc hỏng → doc all vẫn trả JSON, mỗi nguồn tự báo lỗi (không ném khỏi read)
J.open = lambda path, *a, **k: (_ for _ in ()).throw(PermissionError(13, "denied", path)) if str(path) == str(J.ENV_FILE) else OPEN_THAT(path, *a, **k)
out, log = doc_all()
J.open = open_hen
check("AC-743", "devops.env đọc hỏng: doc all không ném, loi.jenkins và loi.gitlab mỗi nguồn tự báo", out is not None
      and set(out["loi"]) == {"jenkins", "gitlab"}, [out and out["loi"], log[-300:]])

# ── 4. Giữ: token từ biến môi trường (Keychain qua cầu), CHƯA có devops.env → doc all, replay-xem-nhieu không tạo devops.env (mẫu của skill).
#    Mẫu có dòng URL nên tạo ra thì Jenkins PROD thành «đã cấu hình» (client.prod_configured, Q1-P7): cột PROD hiện, Compare báo thiếu token.
#    Bản trước AC-743 không tạo (token() đọc biến trước, không gọi tokens()); bắt hồi quy mà bang_mot_vong.py (compare) chỉ thấy gián tiếp.
Path(J.ENV_FILE).unlink()
os.environ.update(JENKINS_NONPROD_TOKEN=TOK, GITLAB_PAT="glpat-test")
out, _ = doc_all()
tao_doc = Path(J.ENV_FILE).exists()
Path(J.ENV_FILE).unlink(missing_ok=True)
d, e = replay_nhieu(URLS[:2])
tao_replay = Path(J.ENV_FILE).exists()
check("AC-743", "token ở biến, chưa có devops.env: doc all và replay-xem-nhieu chạy đủ, không tạo devops.env",
      out is not None and not out["loi"] and d is not None and all("script" in (d.get(u) or {}) for u in URLS[:2]) and not tao_doc and not tao_replay,
      {"tao_doc": tao_doc, "tao_replay": tao_replay, "loi": out and out["loi"], "e": e})

M.ket()

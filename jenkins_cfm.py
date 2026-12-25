#!/usr/bin/env python3
"""jenkins_cfm.py — jenkins.py của skill, thêm chỗ đứng job của project đang chọn. Chạy TRÊN MAC, cầu nối gọi file này.

Job có thể sâu hơn 3 cấp `findjobs` của skill quét được, tên job (notification, conversation…) có thể trùng product line khác,
nên repo của project trỏ đúng URL đã lưu, không quét rộng hơn. GitLab cũng vậy: `glproj` của skill tìm theo tên ngắn rồi trượt khi
hai nhóm có repo cùng tên, nên repo của project luôn dùng đường đầy đủ đã lưu (FR-45). Không sửa skill: chỉ thay hai hàm trong tiến trình này.
`tim-du-an` đi ngược lại: từ link GitLab hoặc tên repo dò job Jenkins cho màn Setup, người dùng duyệt rồi mới lưu.
`ke-hoach-doc <env> <json>` (AC-690): phần đọc của kế hoạch Trigger cho mọi repo trong một tiến trình (tham-so → trigger chạy thử → state, các repo song song),
in một dòng JSON. Không POST: client chặn post, trigger luôn chạy với yes=False. `gate` chạy các spec song song, chữ và mã thoát như bản tuần tự.
"""
import argparse
import contextlib
import io
import json
import os
import re
import sys
import threading
import time
import traceback
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed

import to_chuc  # noqa: E402
from jig_cfg import ROOT, SKILLS  # noqa: E402

to_chuc.export_env()  # skill đọc GITLAB_URL, JENKINS_NONPROD_URL từ biến trước devops.env: dùng đúng địa chỉ Setup đang hiện (FR-84)

sys.path.insert(0, str(SKILLS / "jenkins/scripts"))
import jenkins as J  # noqa: E402
import du_an as P  # noqa: E402
from du_an import ENV_ORDER, SERVICES  # noqa: E402

def findjobs(jk, folder, repos):
    """Chỉ job của project đang chọn, theo mẫu URL đã lưu. Mẫu có {env} nên env nguồn của gate (vd DEV) cũng ra đúng job.
    Repo ngoài project không có job: không quét theo tên rồi lấy cái đầu tiên. Skill gọi thư mục PROD là PRODUCTION (PROD_FOLDER),
    còn mẫu URL của Project dùng tên env của Jig: PRODUCTION là env PROD."""
    folder = "PROD" if str(folder).upper() == "PRODUCTION" else folder
    return [(r, P.url_job(jk.url, folder, r)) for r in repos if folder in P.KNOWN_ENVS and r in SERVICES]


def glproj(gl, repo):
    """Đường GitLab đầy đủ của repo trong project đang chọn. Không có link thì không tìm theo tên: trả rỗng để skill báo không thấy."""
    if "/" in repo:
        return [repo]
    path = P.gitlab(repo) if repo in SERVICES else ""
    return [path] if path else []


J.findjobs = findjobs
J.glproj = glproj
J.GATE_QUA_PROD = getattr(J, "GATE_QUA", ("SUCCESS", "UNSTABLE"))  # gate PROD nhận build UNSTABLE trên PREPROD như các env khác (skill mặc định chỉ SUCCESS)
_SKILL_JENKINS = getattr(J, "Jenkins", None)  # pin() thay J.Jenkins cho J.main(); jenkins_of luôn dựng client từ hàm gốc của skill


class WrongCluster(Exception):
    pass


class NotSet(WrongCluster):
    """FR-172: env thuộc cụm prod mà Setup › General chưa có địa chỉ Jenkins PROD: dừng trước mọi lời gọi, không dùng địa chỉ nonprod."""


def under(u: str, base: str) -> bool:
    u, base = str(u or "").lower(), str(base or "").rstrip("/").lower()
    return bool(base) and (u == base or u.startswith(base + "/"))


def prod_apart() -> str:
    """Địa chỉ Jenkins PROD khi khác địa chỉ nonprod, rỗng khi tổ chức dùng chung một Jenkins."""
    prod = to_chuc.cluster_url("jenkins", "prod").rstrip("/")
    return prod if prod != to_chuc.url("jenkins").rstrip("/") else ""


PAUSE_S = 900  # Jenkins từ chối token (401, 403): lệnh đọc nền không gọi lại cụm đó trong 15 phút
PAUSE = False  # bật ở lệnh đọc nền (bang, toi, cho-duyet, cho-toi, Waiting); lệnh ghi và Setup luôn gọi Jenkins
PAUSE_FILE = ROOT / "jenkins-tam-ngung.json"  # {địa chỉ cụm: {"den": epoch, "ma": 401|403}}, dùng chung giữa các tiến trình con


def paused() -> dict:
    try:
        d = json.loads(PAUSE_FILE.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


_PAUSE_LOCK = threading.Lock()  # AC-602: luồng song song trong một tiến trình (quyen đường B) không đua nhau ghi tệp tạm theo pid
_PAUSE_REC = threading.local()  # AC-506: luồng có _PAUSE_REC.log (list) chỉ ghi lại (base, code); luồng chính phát lại theo thứ tự tuần tự


def set_pause(base: str, code: int) -> None:
    """code 401/403: tạm ngừng cụm; 0: đọc được, bỏ tạm ngừng (gọi thành công ở bất kỳ lệnh nào, kể cả Check của Setup)."""
    log = getattr(_PAUSE_REC, "log", None)
    if log is not None:
        log.append((base, code))
        return
    with _PAUSE_LOCK:
        d = paused()
        if code:
            d[base] = {"den": time.time() + PAUSE_S, "ma": code}
        elif base in d:
            del d[base]
        else:
            return
        try:
            t = PAUSE_FILE.with_suffix(f".{os.getpid()}.tmp")
            t.write_text(json.dumps(d), encoding="utf-8")
            t.replace(PAUSE_FILE)
        except OSError:
            pass


def recorded(fn, *a) -> tuple:
    """AC-506: chạy fn(*a) với bộ ghi tạm ngừng của luồng: (giá trị, lỗi, log). Bắt cả BaseException (SystemExit của need(), NotSet, _Bo)
    để luồng chính xếp theo thứ tự rồi mới nêu; log là các (base, code) set_pause đã ghi lại, chưa ghi PAUSE_FILE."""
    prev, _PAUSE_REC.log = getattr(_PAUSE_REC, "log", None), []
    log = _PAUSE_REC.log
    try:
        return fn(*a), None, log
    except BaseException as e:  # noqa: BLE001 — nêu ở luồng chính, theo thứ tự
        return None, e, log
    finally:
        _PAUSE_REC.log = prev


def replay(log: list) -> None:
    """Phát lại log của recorded() vào PAUSE_FILE theo đúng thứ tự (gọi ở luồng không ghi lại)."""
    for x in log:
        set_pause(*x)


_ME_LOCK = threading.Lock()  # AC-742: luồng pool cùng gặp 403 chỉ gửi một GET /me mỗi cụm
_me_ok: dict = {}  # AC-742: {địa chỉ cụm: /me trả 200?}, nhớ trong tiến trình


class Guarded:
    """FR-122: client của đúng một cụm. Mọi lời gọi mang URL tuyệt đối đi qua đây: client PROD chỉ được gọi dưới địa chỉ PROD,
    client nonprod không được gọi tới địa chỉ PROD riêng. Sai thì dừng trước khi gửi: token của cụm này không bao giờ tới cụm kia."""

    def __init__(self, jk, which: str, base: str):
        self._jk, self.cum, self._base = jk, which, base

    def _me_ok(self, u) -> bool:
        """AC-742: 403 có thể chỉ là thiếu quyền Read ở một thư mục hay job. Xác nhận bằng một GET {base}/me/api/json?tree=id
        (thẳng qua client, không qua call nên không đệ quy, không chạm PAUSE_FILE), một lần mỗi tiến trình mỗi cụm; khoá để
        pool chỉ gửi một /me. True: token đọc được cụm, không tạm ngừng. Mọi kết quả khác 200 (401/403/lỗi khác): cụm từ chối."""
        base = self._base
        if not base:
            return False
        me = base + "/me/api/json"
        if isinstance(u, str) and u.split("?")[0].rstrip("/") == me:
            return False  # chính /me bị từ chối: không hỏi lại
        with _ME_LOCK:
            if base not in _me_ok:
                try:
                    self._jk.get(me, "id")
                    _me_ok[base] = True
                except Exception:  # noqa: BLE001 — không xác nhận được thì giữ hành vi cũ: tạm ngừng cụm
                    _me_ok[base] = False
            return _me_ok[base]

    def wrong(self, u: str) -> bool:
        if self.cum == "prod":
            return not under(u, self._base)
        return bool(prod_apart()) and under(u, prod_apart())

    def __getattr__(self, name):
        v = getattr(self._jk, name)
        if not callable(v):
            return v

        def call(*a, **k):
            for x in (*a, *k.values()):
                if isinstance(x, str) and re.match(r"https?://", x, re.I) and self.wrong(x):
                    raise WrongCluster(x.split("?")[0][:200])
            if name != "get":
                return v(*a, **k)
            hold = PAUSE and not os.environ.get("JIG_KIEM_LAI") and paused().get(self._base)
            if hold and hold.get("den", 0) > time.time():
                raise J.HttpError(hold.get("ma") or 403, self._base, "paused")  # cùng câu lỗi như lần bị từ chối, không gửi gì
            try:
                got = v(*a, **k)
            except J.HttpError as e:
                if PAUSE and (e.code == 401 or e.code == 403 and not self._me_ok(a[0] if a else k.get("url"))):
                    set_pause(self._base, e.code)
                raise
            set_pause(self._base, 0)
            return got
        return call


def live(which: str) -> bool:
    """FR-172: cụm đọc được: nonprod luôn; prod chỉ khi Setup › General có địa chỉ Jenkins PROD (Not set thì bỏ qua lúc đọc gộp, trang ghi Not set)."""
    return which != "prod" or bool(to_chuc.cluster_url("jenkins", "prod"))


def envs() -> list:
    """AC-412 (D-80, FR-243): env của màn Jenkins = env thấp của Project + PROD khi có URL Jenkins PROD (cùng luật du_an.envs_man, client.envs).
    Đọc ENV_ORDER của module này (= du_an.ENV_ORDER; test bơm danh sách env qua K.ENV_ORDER) nên lọc PROD tại chỗ như du_an.envs_low."""
    return [e for e in ENV_ORDER if e != P.PROD] + ([P.PROD] if live("prod") else [])


def jenkins_of(which: str):
    """FR-122: client Jenkins của một cụm. Client PROD của skill phải trỏ đúng địa chỉ PROD (to_chuc.cluster_url, chưa đặt riêng thì là địa chỉ
    nonprod); client nonprod không được trỏ vào địa chỉ PROD riêng. Sai thì dừng trước mọi lời gọi."""
    if which == "prod" and not to_chuc.cluster_url("jenkins", "prod"):
        raise NotSet("jenkins_prod")
    jk = _SKILL_JENKINS(which)
    got = str(getattr(jk, "url", "") or "").rstrip("/")
    if which == "prod" and got != to_chuc.cluster_url("jenkins", "prod").rstrip("/") or which != "prod" and prod_apart() and under(got, prod_apart()):
        raise WrongCluster(got)
    return Guarded(jk, which, got)


def token_state(which: str) -> str:
    """FR-231: token của cụm đọc được chưa, xét như jenkins_creds của skill nhưng không gọi need() (need in hướng dẫn rồi sys.exit(2)).
    Trả "" khi có token đúng dạng userId:apiToken, "thieu_token" khi trống, "sai_dang" khi thiếu dấu «:».
    Skill không có token() (skill giả của test màn khác) thì không xét ở đây: client của skill tự đọc token."""
    if not callable(getattr(J, "token", None)):
        return ""
    cred = re.sub(r"\s", "", J.token(f"JENKINS_{which.upper()}_TOKEN"))
    if not cred:
        return "thieu_token"
    return "" if ":" in cred else "sai_dang"


PROD_WHY = {"chua_dat": "Jenkins PROD: no address. Set it in Setup › General.",
            "thieu_token": "Jenkins PROD: no token. Add it in Setup › Connections.",
            "sai_dang": "Jenkins PROD: the token must be userId:apiToken. Fix it in Setup › Connections.",
            "401": "Jenkins PROD: the token was rejected or has expired (401). Renew it in Setup › Connections.",
            "403": "Jenkins PROD: this user has no access (403). Check the token in Setup › Connections.",
            "qua_gio": "Jenkins PROD did not answer in time. Check VPN or the network.",
            "khong_toi": "Jenkins PROD cannot be reached. Check VPN or the network.",
            "sai_cum": "Jenkins PROD: the client points at the wrong address. Check Setup › General."}


def prod_state(e) -> dict:
    """C-PROD-1 (PRD bỏ phiên PROD §3) của Jenkins PROD khi chưa sẵn sàng. `e` là ngoại lệ lúc gọi, hay mã của token_state.
    Chưa đặt địa chỉ, thiếu hay sai dạng token → thieu; 401 → het_phien; 403 → tu_choi; quá giờ, mạng, 5xx, sai cụm → loi."""
    if isinstance(e, str):
        tt, ma = "thieu", e
    elif isinstance(e, NotSet):
        tt, ma = "thieu", "chua_dat"
    elif isinstance(e, WrongCluster):
        tt, ma = "loi", "sai_cum"
    elif isinstance(e, J.HttpError) and e.code in (401, 403):
        tt, ma = ("het_phien" if e.code == 401 else "tu_choi"), str(e.code)
    elif isinstance(e, J.HttpError) and e.code:
        tt, ma = "loi", str(e.code)
    else:
        body = str(getattr(e, "body", "") or e)
        tt, ma = "loi", "qua_gio" if isinstance(e, TimeoutError) or "timed out" in body else "khong_toi"
    why = PROD_WHY.get(ma) or f"Jenkins PROD answered HTTP {ma}."
    return {"nguon": "jenkins", "trang_thai": tt, "ma": ma, "ly_do": why, "danh_tinh": None, "sua": "setup:prod:jenkins", "luc": int(time.time())}


ME_TIMEOUT = 7  # AC-373: GET /me của C-PROD-1 dừng trước limit=8 của cầu, nên câu quá giờ là của tiến trình con


def ready() -> dict:
    """AC-373 (FR-235): C-PROD-1 của Jenkins PROD (`kiem san_sang`). Chỉ một GET /me/api/json?tree=id,fullName, hạn ME_TIMEOUT giây.
    Ngoài PAUSE 15 phút (lệnh kiem): luôn gọi Jenkins. Thứ tự: chưa đặt địa chỉ, token thiếu hay sai dạng (không gọi need(): không in hướng dẫn,
    không thoát), rồi mới gọi. Không in token, không in thông điệp thô của Jenkins."""
    try:
        if not to_chuc.cluster_url("jenkins", "prod"):
            raise NotSet("jenkins_prod")
        bad = token_state("prod")
        if bad:
            return prod_state(bad)
        jk = jenkins_of("prod")
        u = jk.url.rstrip("/") + "/me/api/json"
        auth = getattr(jk, "_auth", None)
        if isinstance(auth, str) and callable(getattr(J, "http", None)):
            if jk.wrong(u):
                raise WrongCluster(u)
            _, _, body = J.http("GET", J.with_tree(u, "id,fullName"), {"Authorization": auth}, timeout=ME_TIMEOUT)
            d = json.loads(body or b"null") or {}
            set_pause(jk._base, 0)  # đọc được: bỏ tạm ngừng của cụm như mọi lời gọi thành công
        else:  # client giả của test màn khác: không có _auth
            d = jk.get(u, "id,fullName") or {}
    except (WrongCluster, J.HttpError, OSError) as e:
        return prod_state(e)
    if not isinstance(d, dict) or not d.get("id"):
        return {"nguon": "jenkins", "trang_thai": "loi", "ma": None, "ly_do": "Jenkins PROD did not say which user this token belongs to.", "danh_tinh": None,
                "sua": "setup:prod:jenkins", "luc": int(time.time())}
    who, name = str(d["id"]), str(d.get("fullName") or "")
    return {"nguon": "jenkins", "trang_thai": "san_sang", "ma": None, "ly_do": "", "danh_tinh": f"{who} ({name})" if name and name != who else who,
            "sua": "setup:prod:jenkins", "luc": int(time.time()), "id": who}  # AC-602: id cho khoá đệm quyền ở cầu; prod_access bỏ khoá này (KHOA)


def cluster_of_url(u: str) -> str:
    """Cụm của một URL build: env của build trong Project (to_chuc.cluster); không khớp Project thì theo địa chỉ (dưới địa chỉ PROD riêng là prod)."""
    k = P.of_build(u) if SERVICES else None
    if k:
        return to_chuc.cluster(k[0])
    return "prod" if prod_apart() and under(u, prod_apart()) else "nonprod"


ENV_FIRST = {"gate", "trigger", "state", "watch"}  # lệnh của skill nhận env ở tham số đầu


def cluster_of_args(argv: list[str]) -> str:
    """Cụm của một lệnh skill (J.main): env ở tham số đầu, hay URL build trong tham số. Hai cụm trong một lệnh thì dừng."""
    cmd, rest = (argv[1:2] or [""])[0], argv[2:]
    if cmd == "gate" and rest:  # gate chỉ đọc build của env nguồn (GATE_SRC của skill): PROD đọc PREPROD ở cụm PREPROD dùng, không ở Jenkins PROD
        env = str(rest[0]).upper().replace("PRODUCTION", "PROD")
        return to_chuc.cluster(getattr(J, "GATE_SRC", {}).get(env, env))
    if cmd in ENV_FIRST and rest:
        return to_chuc.cluster(rest[0])
    found = {cluster_of_url(a) for a in rest if re.match(r"https?://", a, re.I)}
    if len(found) > 1:
        raise WrongCluster("two clusters in one command")
    return found.pop() if found else "nonprod"


def pin(which: str) -> None:
    """Tiến trình này chỉ nói với một cụm: J.Jenkins của skill trả client đã chốt của cụm đó (tên cụm skill xin bị bỏ qua, cụm do env quyết),
    và token của cụm kia bị bỏ khỏi biến môi trường trước khi skill đọc."""
    J.Jenkins = lambda *a, **k: jenkins_of(which)
    os.environ.pop("JENKINS_NONPROD_TOKEN" if which == "prod" else "JENKINS_PROD_TOKEN", None)


# ── AC-690 (FR-313): gate và kế hoạch Trigger gom trong một tiến trình, các phần tử chạy song song, kết quả như bản tuần tự ──
KE_HOACH_PAR = 6  # số repo (kế hoạch) hay spec (gate) đọc cùng lúc
THAM_SO_S = 30  # B-11: tham-so giữ hạn riêng như lệnh con cũ (runner.run(..., limit=30)); quá hạn thì giữ nguyên params
_GATE = getattr(J, "cmd_gate", None)
_TRIGGER = getattr(J, "cmd_trigger", None)
_Luong = threading.local()  # argv, out, err, idx của luồng đang chạy một phần tử trong pool ke-hoach-doc hay gate


class _ArgvTL(list):
    """sys.argv theo luồng: skill (argparse đọc sys.argv[1:], skill giả đọc thẳng sys.argv[1]) thấy argv của phần tử luồng đó đang chạy.
    Luồng không có argv riêng thấy argv gốc của tiến trình."""

    def __getitem__(self, i):
        a = getattr(_Luong, "argv", None)
        return a[i] if a is not None else list.__getitem__(self, i)

    def __len__(self):
        a = getattr(_Luong, "argv", None)
        return len(a) if a is not None else list.__len__(self)

    def __iter__(self):
        a = getattr(_Luong, "argv", None)
        return iter(a) if a is not None else list.__iter__(self)


class _DongTL:
    """sys.stdout/sys.stderr theo luồng: luồng có bộ đệm thì ghi vào đó (out, die, guide_fill, print của skill), không thì ghi ra luồng thật."""

    def __init__(self, that, ten: str):
        self._that, self._ten = that, ten

    def write(self, s):
        b = getattr(_Luong, self._ten, None)
        return b.write(s) if b is not None else self._that.write(s)

    def flush(self):
        if getattr(_Luong, self._ten, None) is None:
            self._that.flush()

    def reconfigure(self, *a, **k):  # J.main gọi ở mỗi luồng: đã làm một lần trước khi cài
        if getattr(_Luong, self._ten, None) is None:
            self._that.reconfigure(*a, **k)

    def __getattr__(self, name):
        return getattr(self._that, name)


@contextlib.contextmanager
def _theo_luong():
    """Cài argv, stdout, stderr theo luồng trong lúc chạy pool; gỡ khi xong. utf-8 trước (như J.main) để ✅/❌ không vỡ khi locale là C."""
    goc = sys.argv, sys.stdout, sys.stderr
    for s in goc[1:]:
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")
    sys.argv, sys.stdout, sys.stderr = _ArgvTL(goc[0]), _DongTL(goc[1], "out"), _DongTL(goc[2], "err")
    try:
        yield
    finally:
        sys.argv, sys.stdout, sys.stderr = goc


class _Bo(BaseException):
    """Phần tử đứng sau chỗ cắt: không gửi lời gọi nào nữa (E-J7). BaseException để except HttpError, Exception của skill không nuốt."""


class _CamGhi(Exception):
    pass


class _Cat:
    """Chỉ số hỏng nhỏ nhất (dưới khoá). Phần tử i > cắt bỏ trước mỗi GET; i < cắt luôn chạy hết."""

    def __init__(self, n: int):
        self.v, self._k = n, threading.Lock()

    def dat(self, i: int) -> None:
        with self._k:
            self.v = min(self.v, i)

    def bo(self) -> bool:
        i = getattr(_Luong, "idx", None)
        return i is not None and i > self.v


class _Chan:
    """Client đã dựng một lần trước pool (Guarded của cụm, GitLab của gate): kiểm chỗ cắt trước mỗi GET; post luôn từ chối (lớp chặn thứ hai, chỉ đọc)."""

    def __init__(self, c, cat: _Cat):
        self._c, self._cat = c, cat

    def get(self, *a, **k):
        if self._cat.bo():
            raise _Bo()
        return self._c.get(*a, **k)

    def post(self, *a, **k):
        raise _CamGhi("read-only: ke-hoach-doc and gate never POST")

    def __getattr__(self, name):
        return getattr(self._c, name)


def _bat(fn, argv: list | None = None) -> dict:
    """Chạy fn với đầu ra riêng của luồng: {"rc", "out", "err"} như một tiến trình con cũ. SystemExit giữ mã; WrongCluster in một dòng như
    khối __main__; lỗi lạ in traceback, rc 1. _Bo đi tiếp lên cho bên gọi bỏ phần tử."""
    _Luong.argv, _Luong.out, _Luong.err = argv, io.StringIO(), io.StringIO()
    rc = 0
    try:
        fn()
    except SystemExit as e:
        if e.code is None or isinstance(e.code, int):
            rc = e.code or 0
        else:
            print(e.code, file=sys.stderr)
            rc = 1
    except _Bo:
        raise
    except WrongCluster as e:
        print(error_kind(e), file=sys.stderr)
        rc = 1
    except BaseException:  # noqa: BLE001 — như con cũ chết vì traceback
        traceback.print_exc()
        rc = 1
    finally:
        got = {"rc": rc, "out": _Luong.out.getvalue(), "err": _Luong.err.getvalue()}
        _Luong.argv = _Luong.out = _Luong.err = None
    return got


def _thu_trigger(a):
    """trigger trong ke-hoach-doc: luôn chạy thử (không POST), dù argv có gì."""
    a.yes = False
    return _TRIGGER(a)


def _target(params: list) -> str:
    """Đích theo dõi như cầu (man/jenkins/cau/jenkins.py build_plan): RC_TAG rồi IMAGE_TAG khác rỗng."""
    return next((p.split("=", 1)[1] for k in ("RC_TAG", "IMAGE_TAG") for p in params if p.startswith(k + "=") and p.split("=", 1)[1]), "")


def plan_read(env: str, muc: list) -> None:
    """AC-690 `ke-hoach-doc`: muc = [{"ten", "params", "swap"}]. Mỗi repo nối tiếp tham-so (bỏ khi swap) → trigger chạy thử → state; các repo song song
    (KE_HOACH_PAR). In {"muc": [{"ten", "params", "dich", "trigger": {rc,out,err}, "state": {…} | null} | null]}; null = bỏ vì đứng sau repo hỏng.
    Client Jenkins dựng một lần ở luồng chính (need() chỉ chạy ở đây); không dựng GitLab (trigger, state không dùng; SIT không có gate)."""
    which = to_chuc.cluster(env)
    pin(which)  # E-J6: một cụm; bỏ token của cụm kia khỏi biến môi trường
    n = len(muc)
    cat, kq, jk = _Cat(n), [None] * n, []
    with _theo_luong():
        dung = _bat(lambda: jk.append(jenkins_of(which)))
        if not jk:  # E-J8: thiếu, sai token, chưa đặt địa chỉ: như trigger của repo đầu hỏng (bản cũ: tham-so hỏng bị bỏ qua, trigger in rồi dừng)
            m = muc[0]
            kq[0] = {"ten": m["ten"], "params": m["params"], "dich": _target(m["params"]), "trigger": dung, "state": None}
        else:
            client = _Chan(jk[0], cat)
            J.Jenkins = lambda *a, **k: client
            if callable(_TRIGGER):
                J.cmd_trigger = _thu_trigger
            phu = ThreadPoolExecutor(KE_HOACH_PAR)  # future con của tham-so: hạn 30 s riêng

            def ten_job(i: int, ten: str) -> list:
                _Luong.idx = i
                try:
                    return param_names(client, env, ten)
                finally:
                    _Luong.idx = None

            def mot(i: int):
                m, _Luong.idx = muc[i], i
                try:
                    if cat.bo():
                        return None
                    params = list(m["params"])
                    if not m.get("swap"):
                        try:
                            names = set(phu.submit(ten_job, i, m["ten"]).result(timeout=THAM_SO_S))
                        except _Bo:
                            raise
                        except BaseException:  # noqa: BLE001 — bản cũ bỏ qua rc của tham-so
                            names = None
                        params = ([p for p in params if p.split("=", 1)[0] in names] if names else params) or params
                    t = _bat(J.main, [sys.argv[0], "trigger", env, m["ten"], *params])
                    if t["rc"] != 0:
                        cat.dat(i)
                        return {"ten": m["ten"], "params": params, "dich": _target(params), "trigger": t, "state": None}
                    dich = _target(params)
                    s = _bat(J.main, [sys.argv[0], "state", env, m["ten"], *([dich] if dich else [])])
                    return {"ten": m["ten"], "params": params, "dich": dich, "trigger": t, "state": s}
                except _Bo:
                    return None
                finally:
                    _Luong.idx = None
            try:
                with ThreadPoolExecutor(KE_HOACH_PAR) as tp:
                    kq = list(tp.map(mot, range(n)))
            finally:
                phu.shutdown(wait=False)
    print(json.dumps({"muc": kq}, ensure_ascii=True))  # GUIDE_MARK có dấu: không bao giờ ra thô, cầu trim theo từng lệnh


def gate_par(a) -> int:
    """AC-690 gate: luồng chính gọi cmd_gate gốc với specs=[] (kiểm env, dựng Jenkins rồi GitLab, need() in hướng dẫn đúng một lần), rồi mỗi spec
    một luồng gọi cmd_gate gốc với một spec. In theo thứ tự spec; spec đầu tiên ném lỗi (401/403…) là chỗ cắt: in các spec trước nó rồi ném lại
    ở luồng chính để J.main in «[LỖI] HTTP …» và thoát 4 như cũ (E-J9)."""
    specs, cat, giu = list(a.specs), _Cat(len(a.specs)), {}
    mk_jk, mk_gl = J.Jenkins, J.GitLab
    J.Jenkins = lambda *x, **k: giu["jk"] if "jk" in giu else giu.setdefault("jk", _Chan(mk_jk(*x, **k), cat))
    J.GitLab = lambda *x, **k: giu["gl"] if "gl" in giu else giu.setdefault("gl", _Chan(mk_gl(*x, **k), cat))
    _GATE(argparse.Namespace(**{**vars(a), "specs": []}))

    def mot(i: int):
        _Luong.idx, _Luong.out, _Luong.err = i, io.StringIO(), io.StringIO()
        try:
            if cat.bo():
                return None
            try:
                v, e = _GATE(argparse.Namespace(**{**vars(a), "specs": [specs[i]]})), None
            except _Bo:
                return None
            except BaseException as x:  # noqa: BLE001 — nêu ở luồng chính, theo thứ tự spec
                v, e = None, x
                cat.dat(i)
            return v, e, _Luong.out.getvalue(), _Luong.err.getvalue()
        finally:
            _Luong.idx = _Luong.out = _Luong.err = None
    with _theo_luong():
        with ThreadPoolExecutor(KE_HOACH_PAR) as tp:
            got = list(tp.map(mot, range(len(specs))))
    fail = False
    for r in got:
        if r is None:
            break
        v, e, out, err = r
        sys.stdout.write(out)
        sys.stderr.write(err)
        if e is not None:
            sys.stdout.flush()
            raise e
        fail |= v == 1
    sys.stdout.flush()
    return 1 if fail else 0


def positive(v) -> int | None:
    """Jenkins trả -1 hay 0 khi chưa có số (estimatedDuration của job chưa từng xong)."""
    return v if isinstance(v, int) and v > 0 else None


def causes_of(actions) -> tuple[list[str], list[str]]:
    """AC-691 (FR-313): (nguyen_nhan, ngat) của một build từ `actions` (api/json của build hay lastBuild của bảng, cùng một luật cho table() và
    wf_cfm.read_one): lời bắt đầu (CauseAction: Started by…, Replayed #n, Restarted from…) và lời ngắt (InterruptedBuildAction: Rejected by…), mỗi bên ≤ 6 câu ≤ 200 ký tự."""
    acts = [a for a in actions or [] if isinstance(a, dict)]
    causes = [c for a in acts for c in a.get("causes") or [] if isinstance(c, dict)]
    start = [str(c.get("shortDescription") or "")[:200] for a in acts if "CauseAction" in str(a.get("_class") or "")
             for c in a.get("causes") or [] if isinstance(c, dict)]
    stop = [str(c.get("shortDescription") or "")[:200] for a in acts if "Interrupted" in str(a.get("_class") or "")
            for c in a.get("causes") or [] if isinstance(c, dict)]
    if not start:  # Jenkins cũ không ghi _class của action: lấy mọi cause không phải lời ngắt
        start = [str(c.get("shortDescription") or "")[:200] for c in causes if str(c.get("shortDescription") or "") not in stop]
    return start[:6], stop[:6]


def started_by(b: dict) -> dict:
    """FR-160: ai hay cái gì bắt đầu build. Người thì giữ userId để lọc Triggered by me (FR-161)."""
    causes = [c for a in b.get("actions") or [] for c in (a or {}).get("causes") or [] if isinstance(c, dict)]
    for c in causes:
        if c.get("userName") or c.get("userId"):
            return {"ai": c.get("userName") or c.get("userId"), "ai_id": c.get("userId") or ""}
    kinds = " ".join(str(c.get("_class") or "") for c in causes)
    for key, label in (("Timer", "timer"), ("Upstream", "upstream"), ("SCM", "Git push"), ("Push", "Git push"), ("Branch", "Git push"), ("GitLab", "Git push")):
        if key in kinds:
            return {"ai": label, "ai_id": ""}
    return {"ai": "", "ai_id": ""}


def me() -> None:
    """FR-161: người dùng của token Jenkins ở từng cụm Project dùng (id để so với ai_id của build). Không in token."""
    out = {}
    for which in sorted({to_chuc.cluster(f) for f in envs()}):  # AC-412: cụm prod theo URL, không theo Project
        if not live(which):
            continue
        jk = jenkins_of(which)
        d = jk.get(jk.url.rstrip("/") + "/me/api/json", "id,fullName") or {}
        out[which] = {"id": d.get("id") or "", "ten": d.get("fullName") or ""}
    print(json.dumps(out))


TABLE_PAR = 6  # AC-453: số thư mục env đọc cùng lúc trong table()


def table(only: str = "") -> None:
    """Build mới nhất của mọi repo ở mọi env (hay chỉ env `only`): mỗi thư mục cha một lượt gọi API.
    AC-453: các thư mục đọc song song (TABLE_PAR luồng) nhưng kết quả như bản tuần tự: ghép theo đúng thứ tự env, thư mục; lỗi đầu tiên
    theo thứ tự đó được nêu (404 bỏ qua như cũ); tạm ngừng cụm (set_pause) không ghi từ luồng mà phát lại theo thứ tự tới lỗi dừng."""
    clients, found = {}, {}
    # FR-160, AC-246: thời gian chạy, thời gian ước, người trigger đọc trong cùng lời gọi, không thêm lời gọi Jenkins
    # AC-691: _class của action và shortDescription của cause để có nguyen_nhan, ngat (causes_of) mà wf_cfm.read_one khỏi GET api/json từng build
    tree = ("jobs[name,lastBuild[number,result,building,timestamp,duration,estimatedDuration,displayName,url,"
            "actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]]]")
    plan, stop = [], None  # plan: (env, client, thư mục) theo thứ tự tuần tự; stop: lỗi lúc lập (NotSet, thiếu token…), nêu sau các thư mục đứng trước
    try:
        for f in envs():  # AC-412 (D-80): PROD theo URL Jenkins PROD, không theo Project
            if only and str(f).upper() != only.upper():  # tab Status chỉ đọc env đang xem: PROD bị từ chối không làm hỏng env khác
                continue
            which = to_chuc.cluster(f)  # FR-122: mỗi env đọc ở cụm của nó, với token của cụm đó
            if not live(which):  # FR-172: env của cụm prod chưa có địa chỉ: không đọc, không dùng địa chỉ nonprod
                continue
            jk = clients.get(which) or clients.setdefault(which, jenkins_of(which))
            plan += [(f, jk, parent) for parent in sorted(P.parent_url(jk.url, f))]
    except BaseException as e:  # noqa: BLE001 — giữ để nêu đúng chỗ như bản tuần tự (kể cả sys.exit của skill)
        stop = e
    real, mine = set_pause, threading.local()

    def record(base: str, code: int) -> None:
        mine.log.append((base, code))

    def one(t):
        mine.log = []
        try:
            return t[1].get(t[2] + "api/json", tree) or {}, None, mine.log
        except BaseException as e:  # noqa: BLE001 — nêu ở luồng chính, theo thứ tự
            return None, e, mine.log
    globals()["set_pause"] = record  # Guarded gọi set_pause theo tên module: luồng chỉ ghi lại, không đua nhau ghi PAUSE_FILE
    try:
        with ThreadPoolExecutor(TABLE_PAR) as tp:
            got = list(tp.map(one, plan))
    finally:
        globals()["set_pause"] = real
    for (f, _, _), (d, err, log) in zip(plan, got):
        for x in log:
            real(*x)
        if err is not None:
            if isinstance(err, J.HttpError) and err.code == 404:  # env này chưa có thư mục của project
                continue
            raise err
        for j in d.get("jobs") or []:
            b = j.get("lastBuild")
            if j["name"] not in SERVICES or not b:
                continue
            p = {x.get("name"): x.get("value") for a in b.get("actions") or [] for x in (a or {}).get("parameters") or []}
            sha = p.get("IMAGE_TAG") or (re.findall(r"[0-9a-f]{8}", b.get("displayName") or "") or [""])[-1]
            building = bool(b.get("building"))
            found.setdefault(j["name"], {})[f] = {"so": b["number"], "kq": "BUILDING" if building else b.get("result"),
                                               "sha": sha, "rc": p.get("RC_TAG") or "", "luc": b.get("timestamp"), "url": b.get("url"),
                                               "ms": None if building else positive(b.get("duration")),
                                               "uoc": positive(b.get("estimatedDuration")), **started_by(b)}
            # AC-691 (B-16): chỉ thêm hai khoá, sau mọi khoá cũ (Secrets, Git đọc theo khoá)
            found[j["name"]][f]["nguyen_nhan"], found[j["name"]][f]["ngat"] = causes_of(b.get("actions"))
    if stop is not None:
        raise stop
    print(json.dumps(found))


def du_an(repo: str) -> str:
    path = P.gitlab(repo)
    if not path:
        sys.exit("This project has no GitLab link for " + repo)
    return J.enc(path)


def tag_view(items: list) -> None:
    """Commit của ref và toàn bộ tag của từng repo, để cầu nối lập kế hoạch đánh tag."""
    gl, found = J.GitLab(), {}
    for item in items:
        r = item["repo"]
        try:
            c = gl.get(f"projects/{du_an(r)}/repository/commits/{J.enc(item['ref'])}")
        except J.HttpError as e:
            if e.code != 404:
                raise
            c = None
        tag = gl.get(f"projects/{du_an(r)}/repository/tags?order_by=updated&sort=desc&per_page=100") or []
        found[r] = {"commit": c and {"id": c["id"], "sha": c["short_id"], "tieu_de": c["title"]}, "tag": [{"ten": t["name"], "id": t["commit"]["id"]} for t in tag]}
    print(json.dumps(found))


TAG_HEX = re.compile(r"[0-9a-fA-F]{8,40}")
COMMIT_MAX = 40


def tag_commit_one(gl, base: str, repo: str, tag: str) -> dict:
    """Commit của một image tag. Tag 8 đến 40 ký tự hex là chính commit; tag khác (rc-…, v…) tra tag trên GitLab.
    Lỗi riêng của cặp là câu cho người đọc; 401 và lỗi mạng đi lên thành lỗi chung của cả lệnh (token hay VPN, không phải của một tag)."""
    path = P.gitlab(repo) if repo in SERVICES else ""
    if not path:
        return {"loi": "This repo has no GitLab link."}
    try:
        if TAG_HEX.fullmatch(tag):
            c = gl.get(f"projects/{J.enc(path)}/repository/commits/{J.enc(tag)}") or {}
        else:
            c = (gl.get(f"projects/{J.enc(path)}/repository/tags/{J.enc(tag)}") or {}).get("commit") or {}
    except J.HttpError as e:
        if e.code == 401 or e.code == 0:
            raise
        return {"loi": f"Tag {tag} is not on GitLab." if e.code == 404 else f"GitLab refused (HTTP {e.code})."}
    cid = str(c.get("id") or "")
    if not cid:
        return {"loi": f"Tag {tag} is not on GitLab."}
    return {"sha": cid[:8], "id": cid, "tieu_de": str(c.get("title") or "")[:160], "tac_gia": str(c.get("author_name") or "")[:80],
            "link": f"{base}/{path}/-/commit/{cid}"}


def tag_commit(pairs: list[str]) -> None:
    """FR-164: commit của service suy từ image tag, nhiều cặp repo=tag một lượt (tối đa COMMIT_MAX). Chỉ đọc. In một dòng JSON {"commit": {"repo|tag": …}}."""
    gl, base, want = J.GitLab(), J.cfg_url("GITLAB_URL").rstrip("/"), []
    for x in pairs[:COMMIT_MAX]:
        repo, _, tag = x.partition("=")
        if repo and tag and (repo, tag) not in want:
            want.append((repo, tag))
    with ThreadPoolExecutor(6) as tp:
        found = list(tp.map(lambda rt: tag_commit_one(gl, base, *rt), want))
    print(json.dumps({"commit": {f"{r}|{t}": v for (r, t), v in zip(want, found)}}))


def create_tag(repo: str, name: str, sha: str, error_label: str) -> None:
    """GHI: skill chỉ GET, phần này do cầu nối thêm và chỉ chạy sau khi người dùng xác nhận trên trang. Không sửa, không xoá tag."""
    gl = J.GitLab()
    body = urllib.parse.urlencode({"tag_name": name, "ref": sha, "message": error_label}).encode()
    try:
        J.http("POST", f"{J.cfg_url('GITLAB_URL')}/api/v4/projects/{du_an(repo)}/repository/tags",
               {"PRIVATE-TOKEN": gl._tok, "Content-Type": "application/x-www-form-urlencoded"}, body, timeout=30)
    except J.HttpError as e:
        print(f"GitLab {e.code}: {e.body[:200]}")
        sys.exit(1)
    print("OK")


MR_MAX = 100
MR_FILTER = f"state=opened&scope=all&order_by=updated_at&sort=desc&per_page={MR_MAX}"


def mr_one(gl, base: str, m: dict, r: str) -> dict:
    """Pipeline chỉ có ở chi tiết MR, người duyệt chỉ có ở /approvals. Đọc lỗi thì vẫn hiện MR nhưng không cho duyệt.
    AC-787: pipeline None khi không đọc được: thiếu trường head_pipeline (tài khoản không được xem), hay có pipeline mà không có trạng thái.
    vd chi tiết {"head_pipeline": {"status": "failed"}} → "failed"; {"head_pipeline": None} → "" (MR không có pipeline); {} hay {"head_pipeline": {"id": 9}} → None"""
    url = m.get("web_url") or ""
    found = {"pid": m["project_id"], "repo": r or ((m.get("references") or {}).get("full") or "").split("!")[0].rsplit("/", 1)[-1] or str(m["project_id"]), "iid": m["iid"], "tieu_de": m.get("title") or "",
          "url": url if url.startswith(base + "/") else "", "sha": m.get("sha") or "", "nguon": m.get("source_branch") or "", "dich": m.get("target_branch") or "",
          "tac_gia": (m.get("author") or {}).get("name") or "", "luc": m.get("updated_at") or "", "nhap": bool(m.get("draft")), "xung_dot": bool(m.get("has_conflicts"))}
    path = f"projects/{int(m['project_id'])}/merge_requests/{m['iid']}"
    try:
        ct, ap = gl.get(path) or {}, gl.get(path + "/approvals") or {}
    except J.HttpError as e:
        return {**found, "pipeline": "", "nguoi_duyet": [], "can": 0, "da_duyet": False, "duoc": False, "loi": e.code}
    hp = ct.get("head_pipeline")
    pipeline = (hp.get("status") or None) if hp else "" if "head_pipeline" in ct else None
    return {**found, "pipeline": pipeline, "nguoi_duyet": [(x.get("user") or {}).get("name") or "" for x in ap.get("approved_by") or []],
            "can": ap.get("approvals_required") or 0, "da_duyet": bool(ap.get("user_has_approved")), "duoc": ap.get("user_can_approve"),
            "gop": ct.get("detailed_merge_status") or ct.get("merge_status") or "", "quyen_gop": bool((ct.get("user") or {}).get("can_merge"))}


def mr_sources(flt: str) -> list:
    """Nguồn đọc MR của Project, dùng chung với màn Git (gl_cmd): list[(tên, repo, đường)], `flt` gắn nguyên sau dấu «?».
    Có nhóm GitLab: cả nhóm, cộng mỗi repo có link nằm ngoài nhóm một nguồn (AC-557, FR-291). So «trong nhóm» không phân biệt hoa thường.
    Chưa có nhóm: từng repo có link."""
    group = (P.current().get("gitlab_nhom") or "").strip("/")
    has_link = [r for r in SERVICES if P.gitlab(r)]
    one = [(r, r, f"projects/{du_an(r)}/merge_requests?{flt}") for r in has_link
           if not group or not P.gitlab(r).strip("/").lower().startswith(group.lower() + "/")]
    return ([(group, "", f"groups/{J.enc(group)}/merge_requests?{flt}")] if group else []) + one


def mr_read() -> dict:
    """MR đang mở của cả nhóm GitLab của project (gồm repo không có job Jenkins), cộng repo có link nằm ngoài nhóm. Project cũ chưa có nhóm
    thì đọc từng repo. Chỉ đọc. Nguồn đọc lỗi được ghi riêng, để danh sách thiếu không bị hiểu là không có MR. MR trùng (project_id, iid) chỉ giữ một."""
    gl, base, group = J.GitLab(), J.cfg_url("GITLAB_URL").rstrip("/"), (P.current().get("gitlab_nhom") or "").strip("/")
    has_link = [r for r in SERVICES if P.gitlab(r)]
    source = mr_sources(MR_FILTER)

    def read(item):
        name, r, path = item
        try:
            return name, r, gl.get(path) or [], None
        except J.HttpError as e:
            return name, r, [], e.code

    with ThreadPoolExecutor(6) as tp:
        res = list(tp.map(read, source))
        seen, pairs = set(), []
        for _, r, items, _ in res:
            for m in items:
                k = (m.get("project_id"), m.get("iid"))
                if k not in seen:
                    seen.add(k)
                    pairs.append((m, r))
        mr = list(tp.map(lambda x: mr_one(gl, base, *x), pairs))
    return {"mr": sorted(mr, key=lambda m: m["luc"], reverse=True), "nhom": group, "loi_repo": {**{t: c for t, _, _, c in res if c is not None}, **{m["repo"]: m["loi"] for m in mr if "loi" in m}},
            "khong_link": [] if group else [r for r in SERVICES if r not in has_link], "day": [t for t, _, items, _ in res if len(items) >= MR_MAX]}


COMMIT_SHOW = 10


def changes(url: str, to_tag: str) -> None:
    """FR-53: thay đổi sắp duyệt của một build chờ duyệt. Tag «đang chạy» lấy từ build thành công gần nhất của cùng job (Argo tạm dừng),
    nên trang ghi rõ đó là tag build. Commit giữa hai tag đọc từ GitLab compare. Mỗi nguồn lỗi ghi riêng; không bao giờ đoán 0 commit."""
    k = P.of_build(url)
    if not k:
        print(json.dumps({"loi_jenkins": "JIG_LOI tu_choi 400"}))
        return
    env, repo = k
    out = {"env": env, "repo": repo, "den": to_tag}
    try:
        jk = jenkins_of(to_chuc.cluster(env))
        last = jk.get(P.url_job(jk.url, env, repo) + "lastSuccessfulBuild/api/json", "number,timestamp,actions[parameters[name,value]]") or {}
        out.update(tu=J.param(last, "RC_TAG") or J.param(last, "IMAGE_TAG") or "", tu_so=last.get("number"), tu_luc=last.get("timestamp") or 0)
    except J.HttpError as e:
        if e.code != 404:
            out["loi_jenkins"] = error_kind(e)
        else:
            out.update(tu="", tu_so=None)  # job chưa có build thành công nào ở env này
    except (OSError, WrongCluster) as e:
        out["loi_jenkins"] = error_kind(e)
    if not out.get("tu") or not to_tag or not P.gitlab(repo):
        print(json.dumps(out))
        return
    try:
        gl, path = J.GitLab(), P.gitlab(repo)
        c = gl.get(f"projects/{du_an(repo)}/repository/compare?from={J.enc(out['tu'])}&to={J.enc(to_tag)}&straight=false") or {}
        commits = c.get("commits") or []
        if not commits and out["tu"] != to_tag:
            back = gl.get(f"projects/{du_an(repo)}/repository/compare?from={J.enc(to_tag)}&to={J.enc(out['tu'])}&straight=false") or {}
            out["cu_hon"] = bool(back.get("commits"))
        out.update(so_commit=len(commits), commit=[{"sha": (x.get("short_id") or "")[:12], "tieu_de": (x.get("title") or "")[:200], "tac_gia": x.get("author_name") or ""}
                                                   for x in reversed(commits[-COMMIT_SHOW:])],
                   link=f"{J.cfg_url('GITLAB_URL').rstrip('/')}/{path}/-/compare/{urllib.parse.quote(out['tu'], safe='')}...{urllib.parse.quote(to_tag, safe='')}")
    except (J.HttpError, OSError) as e:
        out["loi_gitlab"] = error_kind(e)
    print(json.dumps(out))


def mr_ds() -> None:
    print(json.dumps(mr_read()))


def waiting_on_me() -> None:
    """FR-50: việc chờ tôi của Project trong JIG_DU_AN (du_an.py đọc biến này, không đổi Project đang dùng). Chỉ đọc.
    Chỉ mục người dùng xử lý được ngay: build ở env có bước duyệt, một input không ô tham số (giống `duoc` của cầu); MR đang mở không nháp
    mà GitLab cho tài khoản merge (kèm trạng thái merge để trang khoá nút Merge khi GitLab chưa cho). Mỗi nguồn lỗi ghi riêng một dòng JIG_LOI: Jenkins lỗi không làm mất MR và ngược lại."""
    out = {"du_an": P.code(), "ten": P.current()["ten"], "build": [], "mr": [], "loi": {}, "mot_phan": {}}
    try:
        jk = jenkins_of("nonprod")  # Waiting on me: env có bước duyệt của Developer, Release approver ở nonprod; PROD do DevOps áp dụng (FR-101)
        me = jk.get(jk.url.rstrip("/") + "/me/api/json", "id,fullName") or {}
        mine = {x for x in (me.get("id"), me.get("fullName")) if x}
        for b in sorted(J.running(jk)):
            k = P.of_build(b)
            if not k:
                continue
            i = J.inputs(jk, b)
            if not i or len(i) != 1 or i[0].get("inputs") or k[0] not in P.AUTO_APPROVE:
                continue
            info = jk.get(b + "api/json", "number,timestamp,actions[parameters[name,value],causes[userId,userName]]") or {}
            who = J.who(info)
            out["build"].append({"url": b, "id": i[0].get("id") or "", "env": k[0], "repo": k[1], "so": info.get("number"), "ai": who, "cua_toi": who in mine,
                                 "luc": info.get("timestamp") or 0, "rc_tag": J.param(info, "RC_TAG") or "", "image_tag": J.param(info, "IMAGE_TAG") or ""})
    except (J.HttpError, OSError, WrongCluster) as e:
        out["loi"]["jenkins"] = error_kind(e)
    try:
        d = mr_read()
        out["mr"] = [{x: m.get(x) for x in ("pid", "iid", "repo", "tieu_de", "url", "sha", "nguon", "dich", "tac_gia", "luc", "pipeline", "nguoi_duyet", "can", "gop", "quyen_gop", "xung_dot")}
                     for m in d["mr"] if not m.get("nhap") and m.get("quyen_gop")]
        if d["loi_repo"]:
            out["mot_phan"]["gitlab"] = sorted(d["loi_repo"])
    except (J.HttpError, OSError) as e:
        out["loi"]["gitlab"] = error_kind(e)
    print(json.dumps(out))


def mr_merge(pid: str, iid: str, sha: str) -> None:
    """GHI: chỉ chạy khi NGƯỜI DÙNG bấm Merge trên trang, gõ tên nhánh đích và mã xác nhận. Một MR mỗi lần.
    Gửi kèm sha: MR có commit mới sau lúc người dùng xem thì GitLab từ chối (409). Không đổi cài đặt xoá nhánh hay squash của MR."""
    gl = J.GitLab()
    try:
        code, _, body = J.http("PUT", f"{J.cfg_url('GITLAB_URL')}/api/v4/projects/{int(pid)}/merge_requests/{int(iid)}/merge",
                             {"PRIVATE-TOKEN": gl._tok, "Content-Type": "application/x-www-form-urlencoded"}, urllib.parse.urlencode({"sha": sha}).encode(), timeout=60)
    except J.HttpError as e:
        print(f"GitLab {e.code}: {e.body[:200]}")
        sys.exit(1)
    if not 200 <= code < 300:
        print(f"GitLab {code}")
        sys.exit(1)
    try:
        d = json.loads(body or b"{}")
    except ValueError:
        d = {}
    print("OK " + json.dumps({"state": d.get("state") or "", "sha": (d.get("merge_commit_sha") or "")[:12]}))


def job_params(env: str, repo: str) -> None:
    """Tên tham số của job repo ở env (đọc parameterDefinitions). Kế hoạch Trigger bỏ tham số gate mà job không khai: job UAT của repo web chỉ có RC_TAG."""
    print(json.dumps(param_names(jenkins_of(to_chuc.cluster(env)), env, repo)))


def param_names(jk, env: str, repo: str) -> list:
    """Một GET parameterDefinitions của job; dùng chung cho `tham-so` và `ke-hoach-doc` (AC-690)."""
    d = jk.get(P.url_job(jk.url, env, repo) + "api/json", "property[parameterDefinitions[name]]") or {}
    return [x.get("name") for t in d.get("property") or [] for x in (t or {}).get("parameterDefinitions") or [] if x.get("name")]


def build_view(url: str) -> None:
    """Một build cho màn theo dõi: đang chạy hay xong, kết quả, thời lượng, stage. Chỉ đọc. Jenkins không có Stage View thì stage rỗng."""
    jk, u = jenkins_of(cluster_of_url(url)), url.rstrip("/")
    d = jk.get(u + "/api/json", "number,building,result,timestamp,duration,estimatedDuration") or {}
    try:
        w = jk.get(u + "/wfapi/describe") or {}
    except J.HttpError:
        w = {}
    st = [{"ten": str(x.get("name") or "")[:80], "tt": str(x.get("status") or ""), "ms": int(x.get("durationMillis") or 0)} for x in (w.get("stages") or []) if isinstance(x, dict)][:40]
    print(json.dumps({"so": d.get("number"), "dang": bool(d.get("building")), "kq": d.get("result") or "", "bat_dau": d.get("timestamp") or 0,
                      "ms": d.get("duration") or 0, "uoc": d.get("estimatedDuration") or 0, "stage": st, "cho": w.get("status") == "PAUSED_PENDING_INPUT"}))


def pending() -> None:
    """Build của project đang pause chờ duyệt, dạng JSON cho trang Status. Chỉ đọc."""
    found, seen = [], set()
    for which in sorted({to_chuc.cluster(e) for e in envs()} or {"nonprod"}):  # AC-412  # FR-122: build chờ của từng cụm, đọc bằng token của cụm đó
        if not live(which):  # FR-172: Not set
            continue
        jk = jenkins_of(which)
        for b in sorted(J.running(jk)):
            if b in seen or not P.build_correct(b):
                continue
            seen.add(b)
            item = pending_one(jk, b)
            if item:
                found.append(item)
    print(json.dumps(found))


def pending_one(jk, b: str) -> dict | None:
    """Một build đang chạy: có bước chờ duyệt thì trả mục cho trang Status."""
    i = J.inputs(jk, b)
    if not i:
        return None
    info = jk.get(b + "api/json", "number,actions[parameters[name,value],causes[userId,userName]]") or {}
    return {"url": b, "so": info.get("number"), "ai": J.who(info), "image_tag": J.param(info, "IMAGE_TAG") or "", "rc_tag": J.param(info, "RC_TAG") or "",
            "hoi": i[0].get("message") or "", "id": i[0].get("id") or "", "so_input": len(i), "co_tham_so": bool(i[0].get("inputs"))}


def check(item: str) -> None:
    """Màn Setup gọi: token dùng được không, được gì. Token thiếu thì `need` của skill thoát trước khi in JSON.
    `san_sang` (AC-373): một dòng C-PROD-1 (ma là chuỗi), khuôn riêng; `jenkins_prod` giữ khuôn cũ (ok, ten, ma số HTTP) cho Connections, Setup."""
    if item == "san_sang":
        print(json.dumps(ready(), ensure_ascii=False))
        return
    try:
        if item == "gitlab":
            gl = J.GitLab()
            name = (gl.get("user") or {}).get("username")
            try:
                scope = (gl.get("personal_access_tokens/self") or {}).get("scopes") or []
            except J.HttpError:
                scope = []
            print(json.dumps({"ok": True, "ten": name, "pham_vi": scope}))
            return
        if item == "jenkins_prod":
            jk = jenkins_of("prod")
            print(json.dumps({"ok": True, "ten": (jk.get(jk.url.rstrip("/") + "/me/api/json", "id") or {}).get("id"), "cum": "prod"}))
            return
        jk = jenkins_of("nonprod")
        name = (jk.get(jk.url.rstrip("/") + "/me/api/json", "id") or {}).get("id")
        try:
            low = P.envs_low()  # AC-412: env thấp nhất (không PROD); Project cũ chỉ có PROD thì env thấp rỗng → không thử thư mục
            stdin_data = bool(jk.get(sorted(P.parent_url(jk.url, low[0]))[0] + "api/json", "name")) if low else False
        except J.HttpError:
            stdin_data = False
        print(json.dumps({"ok": True, "ten": name, "vao": stdin_data}))
    except J.HttpError as e:
        print(json.dumps({"ok": False, "ma": e.code}))
    except OSError:
        print(json.dumps({"ok": False, "mang": True}))
    except WrongCluster as e:
        print(json.dumps({"ok": False, "sai_cum": True, "url": str(e)}))


def repo_from_link(gl, path: str) -> list:
    """Link nhóm thì lấy mọi repo trong nhóm và nhóm con, link repo thì đúng repo đó."""
    try:
        gl.get(f"groups/{J.enc(path)}")
    except J.HttpError as e:
        if e.code != 404:
            raise
        return [gl.get(f"projects/{J.enc(path)}")]
    found = []
    for page in range(1, 4):
        lo = gl.get(f"groups/{J.enc(path)}/projects?include_subgroups=true&archived=false&per_page=100&page={page}") or []
        found += lo
        if len(lo) < 100:
            break
    return found


def repo_by_name(gl, ten: str) -> list:
    """Tên repo trần (FR-291) → các project có `path` trùng tên, không phân biệt hoa thường (tên ảnh Docker luôn thường), bỏ repo đã archive.
    Search của GitLab khớp một phần nên đọc tối đa 3 trang 100 rồi lọc; không khớp theo `name` hay theo đuôi. Xếp theo đường đầy đủ."""
    found: dict = {}
    for page in range(1, 4):
        lo = gl.get(f"projects?search={J.enc(ten)}&simple=true&archived=false&per_page=100&page={page}") or []
        found.update({p["path_with_namespace"]: p for p in lo if str(p.get("path") or "").lower() == ten.lower()})
        if len(lo) < 100:
            break
    return [found[k] for k in sorted(found)]


UNG_VIEN_MAX = 10  # tên trùng nhiều project: trả tối đa bấy nhiêu ứng viên, cờ `con` khi còn nữa


def job_tree(depth: int) -> str:
    return "jobs[name,url" + ("," + job_tree(depth - 1) if depth else "") + "]"


def is_job(jobs) -> list:
    found = []
    for j in jobs or []:
        found += is_job(j["jobs"]) if "jobs" in j else [j]  # thư mục luôn có khoá jobs, job thì không
    return found


def job_pattern(url: str, env: str) -> str:
    return "/".join("{env}" if s == env else urllib.parse.unquote(s) for s in re.findall(r"/job/([^/]+)", url))


def has_link(jk, url: str, path: str) -> bool:
    """Tham số của job (APP_REPO_URL…) có trỏ đúng repo không: bằng chứng chắc hơn trùng tên."""
    try:
        d = jk.get(url.rstrip("/") + "/api/json", "property[parameterDefinitions[name,defaultParameterValue[value]]]") or {}
    except J.HttpError:
        return False
    return points_to(d, path)


def say(**k) -> None:
    """Một dòng tiến độ cho cầu (cau/runner.live)."""
    print("JIG_TIEN " + json.dumps(k), flush=True)


FIND_PAR = 8  # lời gọi Jenkins song song của một lượt Find
JOB_LINK = "jobs[name,url,property[parameterDefinitions[name,defaultParameterValue[value]]]]"


def guess_pattern(path: str) -> str:
    """Đường GitLab → mẫu job Jenkins theo quy ước của tổ chức: <gốc GitLab>/<line>/<phần còn lại> ↔ <gốc Jenkins>/<line>/{env}/<phần còn lại>.
    Chỉ là chỗ xem trước: job phải có thật ở đó mới tính."""
    seg = path.split("/")
    root = re.findall(r"/job/([^/]+)", getattr(J, "JK_ROOT", "/job/AEH"))
    return "/".join([*root, seg[1], "{env}", *seg[2:]]) if len(seg) > 2 else ""


class Clusters:
    """Client Jenkins theo cụm của env. Cụm PROD chưa đặt địa chỉ, chưa có token hay không tới được thì mang lý do, không làm hỏng phần NON-PROD."""

    def __init__(self):
        self.c = {"nonprod": (jenkins_of("nonprod"), "")}
        try:
            self.c["prod"] = (jenkins_of("prod"), "")
        except NotSet:
            self.c["prod"] = (None, "chua_dat")
        except (WrongCluster, SystemExit):  # skill thoát khi thiếu token
            self.c["prod"] = (None, "token")

    def of(self, env: str) -> tuple:
        return self.c[to_chuc.cluster(env)]


def probe(clusters: Clusters, env: str, patterns: dict, name: dict) -> tuple:
    """({repo: job có tham số trỏ đúng repo hay không}, lý do lỗi) của một env: đọc đúng các thư mục cha của `patterns`."""
    jk, bad = clusters.of(env)
    found: dict = {}
    if not jk:
        return found, bad
    parents: dict = {}
    for r, p in patterns.items():
        head, leaf = p.rsplit("/", 1)
        parents.setdefault(head, {})[leaf] = r
    for head, leaves in parents.items():
        try:
            jobs = (jk.get(jk.url.rstrip("/") + P._url(head, env) + "/api/json", JOB_LINK) or {}).get("jobs") or []
        except J.HttpError as e:
            if e.code in (403, 404):  # thư mục không có ở env này, hay không được thấy
                if e.code == 403 and to_chuc.cluster(env) == "prod":
                    bad = "token"  # cụm PROD từ chối token: không được nói là không có job
                continue
            if to_chuc.cluster(env) == "prod":
                return found, "token" if e.code == 401 else "mang"
            raise
        except OSError:
            if to_chuc.cluster(env) == "prod":
                return found, "mang"
            raise
        for j in jobs:
            r = leaves.get(j.get("name"))
            if r:
                found[r] = points_to(j, name[r])
    return found, bad


def points_to(d: dict, path: str) -> bool:
    value = [str((p.get("defaultParameterValue") or {}).get("value")) for t in d.get("property") or [] for p in (t or {}).get("parameterDefinitions") or []]
    return any(path.lower() in v.lower() for v in value)


def wide_search(jk, name: dict) -> dict:
    """Repo không nằm ở chỗ quy ước: quét mọi product line như trước, theo tên job. {repo: {mẫu: {envs, url, muc}}}."""
    app_of: dict = {r: {} for r in name}
    with ThreadPoolExecutor(FIND_PAR) as ex:
        lines = ex.map(lambda pl: (jk.get(pl + "api/json", "jobs[name,url]") or {}).get("jobs") or [], jk.product_lines())
        folders = [f for fs in lines for f in fs if f["name"].upper() in P.KNOWN_ENVS]
        trees = ex.map(lambda f: (f, (jk.get(f["url"] + "api/json", job_tree(5)) or {}).get("jobs")), folders)
        for n, (f, jobs) in enumerate(trees, 1):
            for j in is_job(jobs):
                for r in name:
                    item = "ten" if j["name"] == r else "gan" if r.endswith("-" + j["name"]) or j["name"].endswith("-" + r) else ""
                    if item:
                        m = app_of[r].setdefault(job_pattern(j["url"], f["name"]), {"envs": [], "url": j["url"], "muc": item})
                        m["envs"].append(f["name"])
            say(buoc="rong", xong=n, tong=len(folders), repo=len(name))
    return app_of


def pick_wide(jk, r: str, path: str, c: dict) -> tuple:
    """(mẫu job, bằng chứng) tốt nhất trong các ứng viên theo tên."""
    if not c:
        return "", "khong"
    correct = [m for m in list(c)[:6] if has_link(jk, c[m]["url"], path)]
    if len(correct) == 1:
        return correct[0], "link"
    chunk = set(path.lower().split("/"))
    point = {m: len(chunk & set(m.lower().split("/"))) for m in c}
    top = [m for m in c if point[m] == max(point.values())]
    return top[0], "nhieu" if len(top) > 1 or len(correct) > 1 else c[top[0]]["muc"]


def find_project(link: str) -> None:
    """Chỉ đọc. In đề xuất, không lưu gì: mỗi repo kèm job tìm được và bằng chứng. Tiến độ ở các dòng JIG_TIEN (say), dòng cuối là kết quả.
    Xem chỗ quy ước trước (guess_pattern: vài thư mục mỗi env, song song); repo không có ở đó mới quét rộng."""
    base = J.cfg_url("GITLAB_URL").rstrip("/")
    s = link.strip()
    by_name = not s.startswith(base + "/") and bool(P.REPO_NAME.fullmatch(s)) and ".." not in s  # tên trần (FR-291): CLI tự kiểm, không tin cầu
    if not by_name and not s.startswith(base + "/"):
        print(json.dumps({"loi": "link"}))
        return
    token = getattr(J, "token", None)
    if by_name and token and not token("GITLAB_PAT"):  # không gọi need(): nó in hướng dẫn rồi thoát 2, dòng cuối không còn là JSON
        print(json.dumps({"loi": "token"}))
        return
    path = "" if by_name else re.sub(r"\.git$", "", urllib.parse.urlparse(s).path.strip("/").split("/-/")[0])
    try:
        gl = J.GitLab()
        if by_name:
            items = repo_by_name(gl, s)
            if len(items) != 1:  # không đúng một project: trả ngay, không dò Jenkins
                print(json.dumps({"loi": "khong-ten"} if not items else {
                    "loi": "nhieu", "con": len(items) > UNG_VIEN_MAX,
                    "ung_vien": [{"gitlab": p["path_with_namespace"], "link": p.get("web_url") or f"{base}/{p['path_with_namespace']}"} for p in items[:UNG_VIEN_MAX]]}))
                return
            path = items[0]["path_with_namespace"]
        else:
            items = repo_from_link(gl, path)
        group = path.rsplit("/", 1)[0] if len(items) == 1 and items[0]["path_with_namespace"] == path else path  # link repo thì lấy nhóm chứa repo
        name = {p["path"]: p["path_with_namespace"] for p in items}
        say(buoc="gitlab", repos=name)
        clusters, envs_of, tally = Clusters(), {r: set() for r in name}, {}
        pattern = {r: g for r, p in name.items() if (g := guess_pattern(p))}
        evidence, why = {}, {}  # why: env của cụm PROD không đọc được, và lý do

        def look(patterns: dict, envs: list) -> None:
            """Dò `patterns` ở từng env, song song; ghi env có job vào envs_of."""
            if not patterns:
                return
            for e in envs:
                say(buoc="jenkins", env=e, dang=True)
            with ThreadPoolExecutor(FIND_PAR) as ex:
                todo = {ex.submit(probe, clusters, e, patterns, name): e for e in envs}
                for f in as_completed(todo):
                    e, (found, bad) = todo[f], f.result()
                    why[e] = bad or why.get(e, "")
                    for r, linked in found.items():
                        envs_of[r].add(e)
                        evidence[r] = "link" if linked or evidence.get(r) == "link" else "duong"
                    tally.setdefault(e, set()).update(found)
                    say(buoc="jenkins", env=e, thay=len(tally[e]), thieu=sorted(set(name) - tally[e]), loi=why[e])

        look(pattern, P.KNOWN_ENVS)
        jk = clusters.c["nonprod"][0]
        rest = {r: p for r, p in name.items() if not envs_of[r]}
        if rest:
            wide = wide_search(jk, rest)
            with ThreadPoolExecutor(FIND_PAR) as ex:
                best = dict(zip(rest, ex.map(lambda r: pick_wide(jk, r, rest[r], wide[r]), rest)))
            later = {}
            for r, (sample, ev) in best.items():
                pattern[r], evidence[r] = sample, ev
                if sample:
                    envs_of[r] = {e.upper() for e in wide[r][sample]["envs"]}
                    for e in envs_of[r]:
                        tally.setdefault(e, set()).add(r)
                    if "{env}" in sample:
                        later[r] = sample
            keep = dict(evidence)
            look(later, [e for e in P.KNOWN_ENVS if to_chuc.cluster(e) == "prod"])  # quét rộng chỉ ở NON-PROD: env của cụm PROD xem theo mẫu vừa tìm
            evidence.update(keep)
            for e, rs in tally.items():
                say(buoc="jenkins", env=e, thay=len(rs), thieu=sorted(set(name) - rs), loi=why.get(e, ""))
        row = []
        for r, path_r in sorted(name.items()):
            sample = pattern.get(r, "") if envs_of[r] else ""
            row.append({"repo": r, "gitlab": path_r, "jenkins": sample, "nhom": sample.split("/")[-2] if sample.count("/") else "",
                        "envs": sorted(envs_of[r], key=P.KNOWN_ENVS.index), "bang_chung": evidence.get(r, "khong")})
    except J.HttpError as e:
        print(json.dumps({"loi": "khong-thay" if e.code == 404 else "mang" if e.code == 0 else "token"}))
        return
    except OSError:
        print(json.dumps({"loi": "mang"}))
        return
    print(json.dumps({"gitlab_nhom": group, "hang": row, "goi_y": path.split("/")[-1].lower()}))


def error_kind(e: Exception) -> str:
    """Một dòng cho cầu nối phân loại, thay cho traceback: chuỗi thô không lên giao diện (FR-36)."""
    if isinstance(e, NotSet):
        return "JIG_LOI chua_dat 0"
    if isinstance(e, WrongCluster):
        return "JIG_LOI sai_cum 0"
    if isinstance(e, J.HttpError):
        if e.code == 401:
            return "JIG_LOI het_han 401"
        if e.code == 403:
            return "JIG_LOI quyen 403"
        if e.code == 0:
            return "JIG_LOI " + ("qua_gio" if "timed out" in str(e.body) else "khong_toi") + " 0"
        return f"JIG_LOI tu_choi {e.code}"
    return "JIG_LOI " + ("qua_gio" if isinstance(e, TimeoutError) or "timed out" in str(e) else "khong_toi") + " 0"


QUYEN_LIMIT = 15  # giây mỗi lời gọi của head() (Blue Ocean gốc)
QUYEN_MAX = 40  # quyen-duyet: số cặp url#id tối đa một lệnh (như waiting_read.URL_MAX)


def _head(jk, url: str) -> tuple:
    """GET JSON kèm header X-Jenkins (Authority ghi phiên bản khi thử ở TEST). Client giả không có _auth thì jk.get, phiên bản rỗng."""
    auth = getattr(jk, "_auth", None)
    if isinstance(auth, str) and callable(getattr(J, "http", None)):
        if jk.wrong(url):
            raise WrongCluster(url)
        _, h, body = J.http("GET", url, {"Authorization": auth}, timeout=QUYEN_LIMIT)
        return json.loads(body or b"null"), (h.get("X-Jenkins") if h is not None else "") or ""
    return jk.get(url), ""


def rights(kind: str, args: list) -> None:
    """AC-602 (FR-235, C-PROD-2): `quyen <env>` quyền Build/Replay theo job của env cụm prod; `quyen-duyet <url>#<id input>…` quyền submit của
    bước đang chờ. Chỉ GET (nguon/jenkins/quyen_doc.py), ngoài PAUSE 15 phút. Chạy ready() trước: chưa san_sang thì không gọi gì thêm."""
    t0, key = time.time(), "job" if kind == "quyen" else "duyet"
    if kind == "quyen":
        env = str((args or [""])[0]).upper().replace("PRODUCTION", "PROD")
        if not env or to_chuc.cluster(env) != "prod":
            print(json.dumps({"toi": "", "ap_dung": False, "job": {}}))
            return
    else:
        pairs = [a.rsplit("#", 1) for a in args if "#" in a][:QUYEN_MAX]
    row = ready()
    if row.get("trang_thai") != "san_sang":
        print(json.dumps({"toi": "", "san_sang": row, key: {}}, ensure_ascii=False))
        return
    from nguon.jenkins import quyen_doc as Q  # gốc repo là sys.path[0] của tiến trình con
    jk = jenkins_of("prod")
    duong, ver = Q.chon_duong(jk, J, head=_head)
    ai = Q.ai_toi(jk, J, duong, row.get("id") or "")
    prod_envs = [e for e in envs() if to_chuc.cluster(e) == "prod"]
    memo: dict = {}

    def job_rights(e: str) -> dict:
        if e not in memo:
            memo[e] = (Q.quyen_job_A if duong == "A" else Q.quyen_job_B)(jk, J, P, e, sorted(SERVICES), *(() if duong == "A" else (FIND_PAR,)))
        return memo[e]
    out = {"toi": ai["id"], "duong": duong}
    if kind == "quyen":
        out["job"] = job_rights(env)
    else:
        out["duyet"] = {f"{u}#{i}": Q.quyen_submit(jk, J, P, u, i, ai, duong, prod_envs, job_rights) for u, i in pairs}
    out.update(luc=int(time.time()), luc_ms=int((time.time() - t0) * 1000), x_jenkins=ver)
    print(json.dumps(out, ensure_ascii=False))


READS = {"cho-duyet", "mr-ds", "bang", "tag-xem", "tag-commit", "ket-qua", "build-xem", "toi", "quyen", "quyen-duyet", "tham-so"}  # lệnh đọc: lỗi in một dòng JIG_LOI rồi thoát 1


def main_entry() -> None:
    global PAUSE
    PAUSE = sys.argv[1:2] in (["bang"], ["toi"], ["cho-duyet"], ["cho-toi"])
    if sys.argv[1:2] == ["kiem"]:
        check(sys.argv[2])
        sys.exit(0)
    if sys.argv[1:2] in (["quyen"], ["quyen-duyet"]):  # AC-602: ngoài PAUSE (không nằm trong danh sách trên), chỉ GET
        rights(sys.argv[1], sys.argv[2:])
        sys.exit(0)
    if sys.argv[1:2] == ["cho-duyet"]:
        pending()
        sys.exit(0)
    if sys.argv[1:2] == ["thay-doi"]:
        changes(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "")
        sys.exit(0)
    if sys.argv[1:2] == ["cho-toi"]:
        waiting_on_me()
        sys.exit(0)
    if sys.argv[1:2] == ["mr-ds"]:
        mr_ds()
        sys.exit(0)
        sys.exit(0)
    if sys.argv[1:2] == ["mr-gop"]:
        mr_merge(*sys.argv[2:5])
        sys.exit(0)
    if sys.argv[1:2] == ["tim-du-an"]:
        find_project(sys.argv[2])
        sys.exit(0)
    if sys.argv[1:2] == ["ket-qua"]:  # kết quả đúng một build; rỗng = còn chạy
        d = jenkins_of(cluster_of_url(sys.argv[2])).get(sys.argv[2].rstrip("/") + "/api/json", "result,building") or {}
        print("" if d.get("building") else d.get("result") or "")
        sys.exit(0)
    if sys.argv[1:2] == ["bang"]:
        table((sys.argv[2:3] or [""])[0])
        sys.exit(0)
    if sys.argv[1:2] == ["toi"]:
        me()
        sys.exit(0)
    if sys.argv[1:2] == ["tham-so"]:
        job_params(sys.argv[2], sys.argv[3])
        sys.exit(0)
    if sys.argv[1:2] == ["build-xem"]:
        build_view(sys.argv[2])
        sys.exit(0)
    if sys.argv[1:2] == ["tag-xem"]:
        tag_view(json.loads(sys.argv[2]))
        sys.exit(0)
    if sys.argv[1:2] == ["tag-commit"]:  # FR-164
        tag_commit(sys.argv[2:])
        sys.exit(0)
    if sys.argv[1:2] == ["tao-tag"]:
        create_tag(*sys.argv[2:6])
        sys.exit(0)
    if sys.argv[1:2] == ["ke-hoach-doc"]:  # AC-690: trước pin (plan_read tự chốt cụm của env); PAUSE tắt; không thuộc READS: lỗi ra log theo repo
        plan_read(sys.argv[2], json.loads(sys.argv[3])["muc"])
        sys.stdout.flush()
        sys.stderr.flush()
        os._exit(0)  # luồng tham-so quá hạn (≤ 60 s) không giữ tiến trình sau khi đã in kết quả
    pin(cluster_of_args(sys.argv))  # FR-122: lệnh của skill (gate, trigger, answer, log…) chỉ nói với cụm của env hay của URL build
    if sys.argv[1:2] == ["gate"] and callable(_GATE):
        J.cmd_gate = gate_par  # AC-690: J.main tra tên cmd_gate lúc chạy (D-131: không sửa skill)
    J.main()


if __name__ == "__main__":
    try:
        if sys.argv[1:2] and sys.argv[1] in READS:
            try:
                main_entry()
            except (J.HttpError, OSError) as e:
                print(error_kind(e), file=sys.stderr)
                sys.exit(1)
        main_entry()
    except WrongCluster as e:  # FR-122: chưa gửi gì; cầu đổi dòng này thành câu nói rõ
        print(error_kind(e), file=sys.stderr)
        sys.exit(1)

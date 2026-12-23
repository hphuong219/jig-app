#!/usr/bin/env python3
"""sm_sso_mot_lan.py — AC-732 (S-1, hồi quy AC-516): token SSO đã hết hạn → `sm_boto probe` (pool) và nhiều `who` song song
gọi CreateToken đúng MỘT lần mỗi sso-session; mọi profile còn phiên báo ok (không «sso», không rc 3).

botocore giả trong tiến trình, mô phỏng SSOTokenProvider: mỗi Session đọc cache của sso-session; còn < 15 phút thì CreateToken bằng
refreshToken trong cache; CreateToken lỗi thì dùng tiếp access token cũ. IAM Identity Center giả xoay refreshToken (dùng một lần,
lần dùng lại → InvalidGrant). Điểm hẹn: người làm mới đọc cache rồi chờ tới khi đủ số người đọc dự kiến (hay 0,1 s) mới gọi
CreateToken — thay cho trễ mạng, để đua của mã cũ hiện ra chắc chắn.

Falsifier (mã trước AC-732, 2d87e0e): probe 8 profile → 7/8 «sso», 1 CreateToken ok + 7 bị từ chối; 4 `who` → 3/4 rc 3.

Ca: (a) probe 8 · (b) 4 who song song · (c) probe ∥ 4 who · (d) token còn 30 phút: 0 CreateToken · (e) profile legacy, thư mục khoá
không tạo được · (f) hai sso-session: mỗi session một CreateToken · (g) tệp khoá 600, thư mục 700, chỉ dưới CAU_AWS_SSO_KHOA ·
(h) botocore không có get_auth_token: không vỡ.
AC-740 (S-4), ca (i): một profile ném lỗi lạ (ValueError ở sts, Session dựng hỏng, TypeError khi list, ClientError thiếu khoá Error)
chỉ hỏng profile đó: probe rc 0, profile khác vẫn đếm env, stdout không mang thông điệp ngoại lệ (ARN giả).
Falsifier: mã trước AC-740 ném lại ở ex.map → cmd_probe ném, không in dòng {"p": …}.
Ca khoá bị giữ (chờ ≤ 5 s) và botocore THẬT: man/secret/tests/sm_sso_mot_lan_that.py (tầng phát hành).

    python3 man/secret/tests/sm_sso_mot_lan.py

Không mạng, không đụng HOME thật (HOME và CAU_AWS_SSO_KHOA trỏ thư mục tạm).
"""
import argparse
import atexit
import importlib.util
import io
import json
import os
import shutil
import stat
import sys
import tempfile
import threading
import types
from pathlib import Path

G = Path(__file__).resolve().parents[3]
HEN = 0.1  # trần điểm hẹn (giây); chỉ người làm mới một mình mới chờ hết trần
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:700]))
    sai += not ok


TMP = Path(tempfile.mkdtemp(prefix="sm_sso_mot_lan."))
atexit.register(shutil.rmtree, TMP, True)
os.environ["HOME"] = str(TMP / "home")
(TMP / "home").mkdir()
for k in ("AWS_PROFILE", "AWS_DEFAULT_PROFILE", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_SESSION_TOKEN"):
    os.environ.pop(k, None)


# ---------- botocore/boto3 giả ----------
class BotoCoreError(Exception):
    pass


class ClientError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.response = {"Error": {"Code": code, "Message": code}}


class SSOTokenLoadError(BotoCoreError):
    pass


class UnauthorizedSSOTokenError(BotoCoreError):
    pass


class AWS:
    """IAM Identity Center + cache ~/.aws/sso/cache giả, một trạng thái cho mỗi ca."""

    def __init__(self, cau_hinh: dict, phut: float, hen: int):
        self.cau_hinh = cau_hinh  # profile → sso_session (None = legacy)
        self.lock = threading.Lock()
        self.cv = threading.Condition(self.lock)
        self.hen, self.doc = hen, {}
        self.cache, self.rt_ok, self.at_ok = {}, set(), set()
        self.tao_ok, self.tao_hong, self.n = {}, {}, 0
        for s in {v for v in cau_hinh.values() if v}:
            self.cache[s] = {"at": "AT0-" + s, "rt": "RT0-" + s, "con": phut}
            self.rt_ok.add("RT0-" + s)
            if phut > 0:
                self.at_ok.add("AT0-" + s)
            self.tao_ok[s] = self.tao_hong[s] = 0

    def create_token(self, s: str, rt: str):
        with self.lock:
            if rt not in self.rt_ok:
                self.tao_hong[s] += 1
                return None
            self.rt_ok.discard(rt)  # xoay: refreshToken dùng một lần
            self.n += 1
            at, rt2 = f"AT{self.n}-{s}", f"RT{self.n}-{s}"
            self.at_ok.add(at)
            self.rt_ok.add(rt2)
            self.tao_ok[s] += 1
            return at, rt2

    def token(self, p: str) -> str:
        """Như SSOTokenProvider.load_token + _refresher của botocore: mỗi lần dựng Session đọc cache."""
        s = self.cau_hinh[p]
        with self.cv:
            c = dict(self.cache[s])
            if c["con"] >= 15:
                return c["at"]
            self.doc[s] = self.doc.get(s, 0) + 1
            self.cv.notify_all()
            self.cv.wait_for(lambda: self.doc[s] >= self.hen, timeout=HEN)
        moi = self.create_token(s, c["rt"])
        if moi is None:
            return c["at"]  # botocore: làm mới hỏng → dùng tiếp access token cũ trong cache
        with self.lock:
            self.cache[s] = {"at": moi[0], "rt": moi[1], "con": 60}
        return moi[0]

    def danh_tinh(self, p: str) -> dict:
        if self.cau_hinh[p] is None:
            return {"Arn": f"arn:aws:sts::1:assumed-role/R/{p}", "Account": "1"}
        at = self.token(p)
        with self.lock:
            ok = at in self.at_ok
        if not ok:
            raise UnauthorizedSSOTokenError("token hết hạn, làm mới hỏng")
        return {"Arn": f"arn:aws:sts::1:assumed-role/R/{p}", "Account": "1"}


A: AWS = None  # ca đang chạy
CO_GET_AUTH = True
LOI: dict = {}  # AC-740: profile → "sts" | "ses" | "list" | "ce_rong": ném lỗi lạ ở bước đó
ARN_GIA = "arn:aws:sts::123456789012:assumed-role/Dev/ai@vi.du"


class Client:
    def __init__(self, p, kind):
        self.p, self.kind = p, kind

    def get_caller_identity(self):
        if LOI.get(self.p) == "sts":
            raise ValueError("config hỏng " + ARN_GIA)
        return A.danh_tinh(self.p)

    def get_paginator(self, _):
        p = self.p

        class P:
            def paginate(self, **kw):
                A.danh_tinh(p)
                if LOI.get(p) == "list":
                    raise TypeError("trang lạ " + ARN_GIA)
                if LOI.get(p) == "ce_rong":
                    e = ClientError("x")
                    e.response = {}
                    raise e
                yield {"SecretList": [{"Name": "sit/svc-a"}]}

        return P()


class B3Session:
    def __init__(self, profile_name=None, region_name=None):
        if profile_name not in A.cau_hinh:
            raise BotoCoreError("profile lạ")
        if LOI.get(profile_name) == "ses":
            raise KeyError("sso_region " + ARN_GIA)
        self.p = profile_name

    def client(self, kind):
        return Client(self.p, kind)


class BCSession:
    def __init__(self, profile=None):
        self.p = profile
        s = A.cau_hinh.get(profile)
        self.full_config = {"profiles": {profile: ({"sso_session": s} if s else {"sso_start_url": "https://cu"})}}
        if CO_GET_AUTH:
            self.get_auth_token = self._get_auth_token

    def _get_auth_token(self):
        if A.cau_hinh.get(self.p) is None:
            return None
        p = self.p

        class T:
            def get_frozen_token(self):
                return A.token(p)

        return T()


BEX = types.ModuleType("botocore.exceptions")
BEX.BotoCoreError, BEX.ClientError, BEX.SSOTokenLoadError, BEX.UnauthorizedSSOTokenError = BotoCoreError, ClientError, SSOTokenLoadError, UnauthorizedSSOTokenError
BSS = types.ModuleType("botocore.session")
BSS.Session = BCSession
BC = types.ModuleType("botocore")
BC.exceptions, BC.session = BEX, BSS
B3 = types.ModuleType("boto3")
B3.Session = B3Session
sys.modules.update(boto3=B3, botocore=BC, **{"botocore.exceptions": BEX, "botocore.session": BSS})

spec = importlib.util.spec_from_file_location("sm_boto_sso", G / "nguon/aws/sm_boto.py")
sb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sb)


class Ra(io.TextIOBase):
    """stdout dùng chung giữa luồng: gom mọi dòng in ra."""

    def __init__(self):
        self.l, self.buf = threading.Lock(), []

    def write(self, x):
        with self.l:
            self.buf.append(x)
        return len(x)

    def dong(self):
        return "".join(self.buf).splitlines()


def chay(cau_hinh: dict, phut: float, hen: int, probe=(), who=(), khoa=None):
    """Một ca: probe các profile `probe` (một tiến trình, pool) song song với mỗi profile trong `who` một `who`."""
    global A
    A = AWS(cau_hinh, phut, hen)
    os.environ["CAU_AWS_SSO_KHOA"] = str(khoa or (TMP / f"khoa-{id(A)}"))
    ra, rc_who, kq = Ra(), {}, {}
    cu = sys.stdout
    sys.stdout = ra

    def mot_who(p):
        rc_who[p] = sb.cmd_who(argparse.Namespace(profile=p, region=None))

    def mot_probe():
        try:
            kq["rc"] = sb.cmd_probe(argparse.Namespace(envs="sit", profile=list(probe), region=[]))
        except Exception as e:  # AC-740: mã trước vá ném lại ở ex.map; ghi lại để ca báo đỏ thay vì chết luồng
            kq["loi"] = type(e).__name__

    ts = [threading.Thread(target=mot_who, args=(p,)) for p in who] + ([threading.Thread(target=mot_probe)] if probe else [])
    try:
        for t in ts:
            t.start()
        for t in ts:
            t.join(30)
    finally:
        sys.stdout = cu
    st, pp = {}, {}
    for d in ra.dong():
        if d.startswith('{"p"'):
            pp = json.loads(d)["p"]
            st = {k: v["st"] for k, v in pp.items()}
    return {"p": pp, "ra": "".join(ra.buf), "loi_probe": kq.get("loi"), "st": st, "rc_probe": kq.get("rc"), "who": rc_who, "tao": dict(A.tao_ok), "hong": dict(A.tao_hong), "treo": [t.name for t in ts if t.is_alive()]}


CO = lambda n, s="co", tien="p": {f"{tien}{i}": s for i in range(1, n + 1)}
TAT = "AC-732"

# (a) probe 8 profile cùng session, token đã hết hạn 5 phút, refreshToken xoay
r = chay(CO(8), -5, 8, probe=list(CO(8)))
check(TAT, "(a) probe 8 profile, token hết hạn: 8/8 ok", r["rc_probe"] == 0 and r["st"] == {p: "ok" for p in CO(8)}, r)
check(TAT, "(a) probe 8 profile: CreateToken đúng 1 lần, không lần nào bị từ chối", r["tao"] == {"co": 1} and r["hong"] == {"co": 0}, r)

# (b) 4 `who` song song (như sso.profiles), token đã hết hạn
r = chay(CO(4), -5, 4, who=list(CO(4)))
check(TAT, "(b) 4 who song song, token hết hạn: 4/4 rc 0", r["who"] == {p: 0 for p in CO(4)} and not r["treo"], r)
check(TAT, "(b) 4 who song song: CreateToken đúng 1 lần", r["tao"] == {"co": 1} and r["hong"] == {"co": 0}, r)

# (c) probe ∥ 4 who (trang Secrets mở: /sm/ds và /sm/profile cùng lúc)
r = chay(CO(4), -5, 8, probe=list(CO(4)), who=list(CO(4)))
check(TAT, "(c) probe ∥ 4 who: mọi profile ok, mọi who rc 0", r["st"] == {p: "ok" for p in CO(4)} and r["who"] == {p: 0 for p in CO(4)}, r)
check(TAT, "(c) probe ∥ 4 who: CreateToken đúng 1 lần", r["tao"] == {"co": 1} and r["hong"] == {"co": 0}, r)

# (d) token còn 30 phút: không làm mới thừa
r = chay(CO(8), 30, 8, probe=list(CO(8)), who=list(CO(8))[:4])
check(TAT, "(d) token còn 30 phút: 0 CreateToken, mọi profile ok", r["tao"] == {"co": 0} and set(r["st"].values()) == {"ok"} and set(r["who"].values()) == {0}, r)

# (e) profile legacy lẫn vào; rồi thư mục khoá không tạo được (CAU_AWS_SSO_KHOA là một tệp thường)
ch = dict(CO(3), leg=None)
r = chay(ch, -5, 3, probe=list(ch))
check(TAT, "(e) profile legacy lẫn vào: mọi profile ok, 1 CreateToken", r["st"] == {p: "ok" for p in ch} and r["tao"] == {"co": 1}, r)
tep = TMP / "khong-phai-thu-muc"
tep.write_text("x")
r = chay(CO(4), -5, 4, probe=list(CO(4)), khoa=tep)
check(TAT, "(e) không tạo được khoá: probe vẫn chạy, mọi profile ok, 1 CreateToken", r["rc_probe"] == 0 and r["st"] == {p: "ok" for p in CO(4)} and r["tao"] == {"co": 1}, r)

# (f) hai sso-session: mỗi session một CreateToken
ch = dict(CO(4), **CO(4, "ke", "q"))
r = chay(ch, -5, 4, probe=list(ch), who=["p1", "q1"])
check(TAT, "(f) hai sso-session: mỗi session đúng 1 CreateToken, mọi profile ok",
      r["tao"] == {"co": 1, "ke": 1} and r["hong"] == {"co": 0, "ke": 0} and set(r["st"].values()) == {"ok"} and set(r["who"].values()) == {0}, r)

# (g) tệp khoá: chỉ dưới CAU_AWS_SSO_KHOA, thư mục 700, tệp 600; HOME tạm không có gì mới
kd = TMP / "khoa-g"
r = chay(CO(2), -5, 2, probe=list(CO(2)), khoa=kd)
tep_khoa = list(kd.iterdir()) if kd.is_dir() else []
check(TAT, "(g) khoá nằm dưới CAU_AWS_SSO_KHOA: thư mục 700, một tệp 600 cho một session",
      kd.is_dir() and stat.S_IMODE(kd.stat().st_mode) == 0o700 and len(tep_khoa) == 1 and stat.S_IMODE(tep_khoa[0].stat().st_mode) == 0o600,
      [str(x) for x in tep_khoa])
check(TAT, "(g) không ghi gì vào HOME khi đã đặt CAU_AWS_SSO_KHOA", list((TMP / "home").rglob("*")) == [], [str(x) for x in (TMP / "home").rglob("*")])

# (h) botocore cũ không có Session.get_auth_token: không vỡ, probe vẫn trả
CO_GET_AUTH = False
r = chay(CO(2), 30, 2, probe=list(CO(2)), who=["p1"])
CO_GET_AUTH = True
check(TAT, "(h) botocore không có get_auth_token: probe rc 0, who rc 0", r["rc_probe"] == 0 and set(r["st"].values()) == {"ok"} and r["who"] == {"p1": 0}, r)

# (i) AC-740 (S-4): lỗi lạ của một profile chỉ hỏng profile đó
S4 = "AC-740"
ch = {"a": "co", "b": "co", "c": "co", "d": "co", "e": "co"}
LOI.update(b="sts", c="list", d="ce_rong", e="ses")
try:
    r = chay(ch, 30, 5, probe=list(ch))
finally:
    LOI.clear()
pp = r["p"]
check(S4, "(i) probe 5 profile, 4 profile ném lỗi lạ: probe rc 0, đủ 5 profile trong kết quả", r["rc_probe"] == 0 and sorted(pp) == sorted(ch), r)
check(S4, "(i) profile lành vẫn đếm env (a: st ok, sit 1)", pp.get("a", {}).get("st") == "ok" and pp["a"].get("envs") == {"sit": 1}, pp.get("a"))
check(S4, "(i) get_caller_identity ném ValueError → profile đó st auth, env 0", pp.get("b", {}).get("st") == "auth" and pp["b"].get("envs") == {"sit": 0}, pp.get("b"))
check(S4, "(i) Session dựng ném KeyError (config hỏng) → profile đó st auth", pp.get("e", {}).get("st") == "auth", pp.get("e"))
check(S4, "(i) list ném TypeError → st ok (danh tính đã qua), env 0, loi_list = TypeError",
      pp.get("c", {}).get("st") == "ok" and pp["c"].get("envs") == {"sit": 0} and pp["c"].get("loi_list") == "TypeError", pp.get("c"))
check(S4, "(i) ClientError không có khoá Error → loi_list = ClientError, không ném", pp.get("d", {}).get("loi_list") == "ClientError" and pp["d"].get("st") == "ok", pp.get("d"))
check(S4, "(i) stdout không mang thông điệp ngoại lệ (không ARN, account giả)", "123456789012" not in r["ra"] and "ai@vi.du" not in r["ra"], r["ra"][-400:])

print("sm_sso_mot_lan:", "XANH" if not sai else f"{sai} ca hỏng")
sys.exit(1 if sai else 0)

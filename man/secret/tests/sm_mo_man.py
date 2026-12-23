#!/usr/bin/env python3
"""sm_mo_man.py — AC-701 (FR-316, E-S10, E-S12): mở màn Secrets không hỏi nối tiếp (phần cầu).

Falsifier (sts giả: vá subprocess.run cho lệnh `who`, đếm tiến trình và số chạy đồng thời, trễ theo profile):
  (a) 3 profile quá hạn, sts 1 s: /sm/profile (midnight.profiles) > 1,5 s, hay số `who` đồng thời < 3;
  (b) mở màn (/sm/profile và /sm/ds cùng lúc) có profile quá hạn mà > 1 `who` cho cùng profile; hai luồng sts(p) cùng lúc > 1 `who`;
  (c) fresh=True gộp vào lượt cũ; forget() giữa lượt mà lượt cũ ghi đè bản nhớ, hay sts(p) sau forget gộp vào lượt cũ (E-S10);
  (d) một /sm/fetch-mot đọc cai_dat.read_aws > 1 lần khi mọi profile còn hạn, > 2 lần khi có profile quá hạn;
  (e) profile gỡ khỏi ~/.aws/config vẫn hiện; đổi workspace vẫn hiện profile của workspace cũ (nhớ profiles() lọt sang request sau);
  (f) một profile treo tới trần STS_LIMIT chặn profile khác (E-S12).
AC-740 (S-2), ca (g) (vá sso._sts_run trong tiến trình, điểm hẹn Event):
  lượt sts chủ ném ngoại lệ mà bản ghi còn ở _sts_bay; sts(p) kế tiếp không ghi bản nhớ, lần ba vẫn chạy _sts_run;
  lượt cũ ném sau khi lượt fresh thay chỗ mà gỡ mất bản ghi của lượt fresh.

    python3 man/secret/tests/sm_mo_man.py

Không gọi AWS, không mạng: HOME, ~/.aws/config, cache SSO, DEVOPS_TOOL_HOME tạm; sm_ds.list_secrets, sm_ds.get_values được vá. Số giây in ra để ghi do.md.
"""
import datetime
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-mo-man-"))
(T / "goc").mkdir()
(T / "cfg").mkdir()
CFG = T / ".aws" / "config"
CACHE = T / ".aws" / "sso" / "cache"
CACHE.mkdir(parents=True)
BA = ("p1", "p2", "p3")


def viet_cfg(ten=BA) -> None:
    CFG.write_text("".join(f"[sso-session s-{p}]\nsso_start_url = https://{p}.awsapps.com/start\nsso_region = ap-southeast-1\n\n"
                           f"[profile {p}]\nsso_session = s-{p}\nsso_account_id = 30187764512{i}\nsso_role_name = Developer\nregion = ap-southeast-1\n\n"
                           for i, p in enumerate(ten)), encoding="utf-8")


def han(p: str, phut: float) -> None:
    exp = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=phut)
    (CACHE / (hashlib.sha1(f"s-{p}".encode()).hexdigest() + ".json")).write_text(json.dumps({"expiresAt": exp.strftime("%Y-%m-%dT%H:%M:%SZ"), "accessToken": "x"}), encoding="utf-8")


viet_cfg()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_ENV_TEP=str(T / "aws-env.json"), AWS_CONFIG_FILE=str(CFG), CAU_AWS_SSO_CACHE=str(CACHE), PYTHONDONTWRITEBYTECODE="1",
                  JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "k"))
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""), flush=True)
    sai += not ok


import cai_dat  # noqa: E402
import du_an  # noqa: E402
from cau import workspaces  # noqa: E402
from man.secret.cau import midnight as M, sm  # noqa: E402
from nguon.aws import sso  # noqa: E402


class StsGia:
    """Thay subprocess.run cho `sm_boto.py who --profile P`: trễ theo profile (giây; quá trần thì ném TimeoutExpired như subprocess), rc theo profile."""
    def __init__(self):
        self.lk = threading.Lock()
        self.tre, self.rc, self.goi, self.dang, self.dinh = {}, {}, [], 0, 0

    def dat(self, tre=0.0, rc=0, **rieng):
        self.tre, self.rc = {p: tre for p in BA}, {p: rc for p in BA}
        for p, (t, r) in rieng.items():
            self.tre[p], self.rc[p] = t, r
        self.goi, self.dang, self.dinh = [], 0, 0

    def __call__(self, args, **k):
        if "who" not in args:
            return _run(args, **k)
        p = args[args.index("--profile") + 1]
        with self.lk:
            self.goi.append(p)
            self.dang += 1
            self.dinh = max(self.dinh, self.dang)
            tre, rc = self.tre.get(p, 0.0), self.rc.get(p, 0)
        try:
            lim = k.get("timeout")
            if lim is not None and tre > lim:
                time.sleep(lim)
                raise subprocess.TimeoutExpired(args, lim)
            time.sleep(tre)
        finally:
            with self.lk:
                self.dang -= 1
        return subprocess.CompletedProcess(args, rc, stdout=json.dumps({"Arn": "arn:aws:sts::1:assumed-role/Dev/u", "Account": "1"}) if rc == 0 else "", stderr="")


_run = subprocess.run
STS = StsGia()
DOC = {"n": 0}
_read_aws = cai_dat.read_aws


def dem_read_aws():
    DOC["n"] += 1
    return _read_aws()


TEN = "sit/classforme/notification"
LIST = []


def list_gia(pid, *a, **k):
    LIST.append(pid)
    return {"own": [{"name": TEN, "env": "SIT", "keys": ["A"], "changed": 0}], "hidden": 0}


def get_values(pid, region, names, tmp):
    Path(tmp).write_text(json.dumps([{"secret_key": n, "secret_value": {"A": "1"}} for n in names]), encoding="utf-8")
    return 0, "", []


goc = (subprocess.run, cai_dat.read_aws, M.sm_ds.list_secrets, M.sm_ds.get_values, sm.start_compare, getattr(sm, "export_later", None), M.confirm.typed, workspaces.active)
subprocess.run = STS
cai_dat.read_aws = dem_read_aws
M.sm_ds.list_secrets = list_gia
M.sm_ds.get_values = get_values
sm.start_compare = lambda *a, **k: {"ok": False}
sm.export_later = lambda *a, **k: None
M.confirm.typed = lambda *a, **k: None
WS = workspaces.active().get("ma") or ""
ENV3 = [e for e in M.project_envs() if e != "PROD"][:3]


def gan(ws: str, m: dict) -> None:
    d = json.loads((T / "aws-env.json").read_text(encoding="utf-8")) if (T / "aws-env.json").is_file() else {}
    d[ws] = m
    (T / "aws-env.json").write_text(json.dumps(d), encoding="utf-8")


def moi():
    """Request mới: bỏ nhớ sts (như Refresh) mà không đi qua profiles(new) — đo đúng đường mở màn."""
    sso.forget()


try:
    with du_an.scope(du_an.code()):
        check("AC-701", "dữ liệu thử: Project có ≥ 3 env thấp để gán 3 profile", len(ENV3) == 3, ENV3)
        gan(WS, dict(zip(ENV3, BA)))

        # (a) 3 profile quá hạn, sts 1 s: /sm/profile hỏi song song
        for p in BA:
            han(p, -5)
        moi()
        STS.dat(tre=1.0)
        t0 = time.monotonic()
        k = M.profiles()
        dt = time.monotonic() - t0
        print(f"     đo: /sm/profile 3 profile quá hạn, sts 1 s: {dt:.2f} s; who {len(STS.goi)}, đồng thời tối đa {STS.dinh}", flush=True)
        check("AC-701", "3 profile quá hạn, sts giả 1 s: /sm/profile ≤ 1,5 s", dt <= 1.5, dt)
        check("AC-701", "sts của 3 profile chạy đồng thời (3), tổng 3 tiến trình who", STS.dinh == 3 and sorted(STS.goi) == list(BA), [STS.dinh, STS.goi])
        check("AC-701", "kết quả theo thứ tự cũ, cả 3 ok (left None) sau sts rc=0",
              [(p["id"], p["status"], p["left"]) for p in sorted(k["profile"], key=lambda x: x["id"])] == [(p, "ok", None) for p in BA], k["profile"])

        # (b) mở màn: /sm/profile và /sm/ds cùng lúc, profile quá hạn → một `who` mỗi profile
        moi()
        STS.dat(tre=1.0)
        kq = {}
        ls = [threading.Thread(target=lambda: kq.update(prof=M.profiles())), threading.Thread(target=lambda: kq.update(ds=M.secrets("p1")))]
        for t in ls:
            t.start()
        for t in ls:
            t.join(20)
        check("AC-701", "mở màn (/sm/profile ‖ /sm/ds): một tiến trình who cho mỗi profile", sorted(STS.goi) == list(BA), STS.goi)
        check("AC-701", "/sm/ds của mở màn vẫn trả danh sách", bool(kq.get("ds", {}).get("own")), kq.get("ds"))

        moi()
        STS.dat(tre=0.5)
        ra = []
        ls = [threading.Thread(target=lambda: ra.append(sso.sts("p1"))) for _ in range(2)]
        for t in ls:
            t.start()
        for t in ls:
            t.join(10)
        check("AC-701 E-S10", "hai luồng sts(p) cùng lúc → 1 who, cùng kết quả", STS.goi == ["p1"] and len(ra) == 2 and ra[0]["rc"] == ra[1]["rc"] == 0, [STS.goi, ra])

        # (c) fresh không gộp lượt cũ; forget thắng lượt đang chạy
        moi()
        STS.dat(tre=0.6)
        t = threading.Thread(target=lambda: sso.sts("p1"))
        t.start()
        time.sleep(0.15)
        r = sso.sts("p1", fresh=True)
        t.join(10)
        check("AC-701 E-S10", "fresh=True lúc lượt cũ đang chạy → lượt mới (2 who)", STS.goi == ["p1", "p1"] and r["rc"] == 0, STS.goi)

        moi()
        STS.dat(tre=1.0, rc=1)  # lượt cũ: phiên hết (rc≠0), về chậm
        t = threading.Thread(target=lambda: sso.sts("p1"))
        t.start()
        time.sleep(0.15)
        sso.forget("p1")  # Sign in xong (sso._run), forget_prod
        STS.rc["p1"], STS.tre["p1"] = 0, 0.1
        r = sso.sts("p1")  # request đến sau forget
        check("AC-701 E-S10", "sts(p) sau forget() không gộp vào lượt bắt đầu trước (who mới, rc mới)", STS.goi == ["p1", "p1"] and r["rc"] == 0, [STS.goi, r])
        t.join(10)
        pk = sso.sts_peek("p1")
        check("AC-701 E-S10", "lượt cũ xong sau forget không ghi đè bản nhớ (sts_peek vẫn rc=0 của lượt mới)", bool(pk) and pk["rc"] == 0, pk)
        moi()
        STS.dat(tre=0.4)
        t = threading.Thread(target=lambda: sso.sts("p2"))
        t.start()
        time.sleep(0.1)
        sso.forget()
        t.join(10)
        check("AC-701 E-S10", "forget() (mọi profile) giữa lượt: lượt đó không ghi bản nhớ", sso.sts_peek("p2") is None, sso.sts_peek("p2"))
        check("AC-701", "sts_peek giữ nghĩa chỉ đọc: không chạy who", sso.sts_peek("p3") is None and STS.goi == ["p2"], STS.goi)

        # (d) một /sm/fetch-mot đọc ~/.aws/config: ≤ 1 lần khi mọi profile còn hạn, ≤ 2 khi có profile quá hạn
        for p in BA:
            han(p, 120)
        moi()
        STS.dat()
        DOC["n"] = 0
        r = M.fetch({"profile": "p1", "env": "SIT" if "SIT" in ENV3 else ENV3[0], "ten": [TEN], "xac_nhan": "x"})
        n_ok = DOC["n"]
        han("p2", -5)
        moi()
        STS.dat(rc=1)
        DOC["n"] = 0
        r2 = M.fetch({"profile": "p1", "env": "SIT" if "SIT" in ENV3 else ENV3[0], "ten": [TEN], "xac_nhan": "x"})
        n_het = DOC["n"]
        print(f"     đo: read_aws mỗi /sm/fetch-mot: {n_ok} (mọi profile còn hạn), {n_het} (có profile quá hạn)", flush=True)
        check("AC-701", "fetch chạy được với đệm profiles (ok)", r.get("ok") is True and r2.get("ok") is True, [r, r2])
        check("AC-701", "một /sm/fetch-mot đọc cai_dat.read_aws ≤ 1 lần khi mọi profile còn hạn", n_ok <= 1, n_ok)
        check("AC-701", "một /sm/fetch-mot đọc cai_dat.read_aws ≤ 2 lần khi có profile quá hạn", n_het <= 2, n_het)
        check("AC-701", "đệm profiles chỉ sống trong request: sau fetch contextvar về None", getattr(M, "_nho_profiles", None) is not None and M._nho_profiles.get() is None)
        moi()
        DOC["n"] = 0
        M.profiles()
        M.profiles()
        check("AC-701", "ngoài đường bọc (hai /sm/profile liền nhau) mỗi lần vẫn đọc lại ~/.aws/config", DOC["n"] >= 4, DOC["n"])

        # (e) profile gỡ khỏi ~/.aws/config; đổi workspace
        han("p2", 120)
        viet_cfg(("p1", "p3"))
        ids = [p["id"] for p in M.profiles()["profile"]]
        check("AC-701", "profile gỡ khỏi ~/.aws/config không còn trong /sm/profile", "p2" not in ids and "p1" in ids, ids)
        r = M.secrets("p2")
        check("AC-701", "/sm/ds của profile đã gỡ báo không có trong ~/.aws/config", "not in ~/.aws/config" in str(r.get("loi")), r)
        viet_cfg()
        gan("ws-khac", {ENV3[0]: "p3"})
        ids1 = [p["id"] for p in M.profiles()["profile"]]
        workspaces.active = lambda: {"ma": "ws-khac"}
        ids2 = [p["id"] for p in M.profiles()["profile"]]
        r = M.secrets("p1")
        workspaces.active = goc[7]
        check("AC-701", "đổi workspace: /sm/profile chỉ còn profile của workspace mới", sorted(ids1) == list(BA) and ids2 == ["p3"], [ids1, ids2])
        check("AC-701", "đổi workspace: /sm/ds của profile workspace cũ không trả secret", not r.get("own") and r.get("loi"), r)

        # (f) E-S12: một profile treo tới trần không chặn profile khác
        for p in BA:
            han(p, -5)
        moi()
        STS.dat(tre=1.0, p1=(999, 0))
        t0 = time.monotonic()
        st = {p["id"]: p["status"] for p in sso.profiles(check=set(BA))}
        dt = time.monotonic() - t0
        print(f"     đo: một profile treo (trần {sso.STS_LIMIT} s), hai profile 1 s: {dt:.2f} s", flush=True)
        check("AC-701 E-S12", "profile treo không chặn profile khác: tổng < trần + 0,9 s, p2 p3 ok, p1 không ok",
              dt < sso.STS_LIMIT + 0.9 and st == {"p1": "expired", "p2": "ok", "p3": "ok"}, [dt, st])

    # (g) AC-740 (S-2): lượt chủ ném không để bản ghi treo ở _sts_bay
    _sts_run0 = sso._sts_run

    class RunGia:
        """Thay sso._sts_run: mỗi lần gọi lấy một việc trong hàng (ném, hay chờ Event rồi ném/trả). Đếm lời gọi."""
        def __init__(self, viec):
            self.viec, self.n, self.vao = list(viec), 0, []

        def __call__(self, p):
            i = self.n
            self.n += 1
            kieu, cho = self.viec[i] if i < len(self.viec) else ("ok", None)
            vao = threading.Event()
            self.vao.append(vao)
            vao.set()
            if cho is not None:
                cho.wait(10)
            if kieu == "nem":
                raise RuntimeError("lỗi lạ")
            return {"rc": 0, "arn": f"arn:{i}", "account": "1", "luc": time.time()}

    try:
        moi()
        R = sso._sts_run = RunGia([("nem", None)])
        try:
            sso.sts("p1")
            nem = False
        except RuntimeError:
            nem = True
        check("AC-740", "(g) lượt chủ ném → sts(p) ném và _sts_bay không còn bản ghi của p", nem and "p1" not in sso._sts_bay, [nem, list(sso._sts_bay)])
        r2 = sso.sts("p1")
        check("AC-740", "(g) sts(p) kế tiếp mở lượt mới và ghi bản nhớ (sts_peek có, rc 0)", r2["rc"] == 0 and (sso.sts_peek("p1") or {}).get("rc") == 0, [r2, sso.sts_peek("p1")])
        r3 = sso.sts("p1")
        check("AC-740", "(g) lần ba trong STS_TTL lấy bản nhớ: không chạy _sts_run thêm (2 lần tổng)", R.n == 2 and r3["arn"] == r2["arn"], [R.n, r3])

        # ca biên: lượt A (chủ) đang chạy, lượt fresh B thay chỗ, rồi A ném → bản ghi của B vẫn còn tới khi B xong
        moi()
        ea, eb = threading.Event(), threading.Event()
        R = sso._sts_run = RunGia([("nem", ea), ("ok", eb)])
        kq = {}

        def chay_a():
            try:
                kq["a"] = sso.sts("p2")
            except RuntimeError:
                kq["a"] = "nem"

        ta = threading.Thread(target=chay_a)
        ta.start()
        while len(R.vao) < 1:
            time.sleep(0.005)
        tb = threading.Thread(target=lambda: kq.update(b=sso.sts("p2", fresh=True)))
        tb.start()
        while len(R.vao) < 2:
            time.sleep(0.005)
        with sso._sts_lock:
            ban_b = sso._sts_bay.get("p2")
        ea.set()
        ta.join(10)
        with sso._sts_lock:
            con_b = sso._sts_bay.get("p2")
        check("AC-740", "(g) lượt cũ ném sau khi fresh thay chỗ: _sts_bay[p] vẫn là bản ghi của lượt fresh, chưa set",
              kq.get("a") == "nem" and ban_b is not None and con_b is ban_b and not ban_b[0].is_set(), [kq.get("a"), ban_b is None, con_b is ban_b])
        ew = threading.Thread(target=lambda: kq.update(w=sso.sts("p2")))  # người không fresh đến sau: gộp vào B hay đọc bản nhớ của B, không chạy thêm
        ew.start()
        eb.set()
        tb.join(10)
        ew.join(10)
        check("AC-740", "(g) lượt fresh xong: ghi bản nhớ, gỡ bản ghi; người đến sau dùng kết quả của nó (2 lần _sts_run)",
              (kq.get("b") or {}).get("rc") == 0 and (sso.sts_peek("p2") or {}).get("arn") == kq["b"]["arn"] and "p2" not in sso._sts_bay
              and (kq.get("w") or {}).get("arn") == kq["b"]["arn"] and R.n == 2, [kq, R.n])
    finally:
        sso._sts_run = _sts_run0
finally:
    (subprocess.run, cai_dat.read_aws, M.sm_ds.list_secrets, M.sm_ds.get_values, sm.start_compare, ex, M.confirm.typed, workspaces.active) = goc
    if ex is not None:
        sm.export_later = ex

print(("HONG " if sai else "OK ") + f"sm_mo_man: {sai} lỗi")
sys.exit(1 if sai else 0)

#!/usr/bin/env python3
"""sm_ds_nho.py — AC-702 (FR-316, B-5, E-S13..E-S15): sm_ds.list_secrets nhớ {arn: (stamp, keys)} theo profile và gửi cho `sm_boto list --nho -`.

Falsifier (sm_ds._run giả chạy sm_boto.main THẬT trong tiến trình với client boto3 giả đếm GetSecretValue):
  - lượt list thứ hai liền nhau (đệm `sm-ds` đã bỏ) có GetSecretValue; kết quả khác lượt đầu ngoài `doc`;
  - secret đã đổi mà keys cũ;
  - Refresh (midnight.secrets(new=True)) không đọc lại `doc` (GetSecretValue mọi secret, doc True lại);
  - secret bị từ chối (keys None) vào bản nhớ; lượt kế không đọc lại nó (quyền cấp thêm phải hiện ở lượt kế, E-S14);
  - bản nhớ có value, có `doc`, hay khoá `stamp` lọt ra kết quả trả cho trang;
  - bản nhớ vượt trần mục mỗi profile hay trần số profile;
  - forget() giữa lượt list mà lượt cũ vẫn ghi bản nhớ.

    python3 man/secret/tests/sm_ds_nho.py

Không gọi AWS, không tiến trình con.
"""
import argparse  # noqa: F401
import contextlib
import datetime
import importlib.util
import io
import json
import os
import sys
import tempfile
import threading
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-nho-"))
(T / "goc").mkdir()
(T / "cfg").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_ENV_TEP=str(T / "aws-env.json"), AWS_CONFIG_FILE=str(T / "aws-config"), PYTHONDONTWRITEBYTECODE="1")
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""))
    sai += not ok


import du_an  # noqa: E402
from man.secret.cau import midnight  # noqa: E402
from nguon.aws import sm_ds  # noqa: E402
from cau import runner  # noqa: E402

du_an.pin()
spec = importlib.util.spec_from_file_location("sm_boto_nho", G / "nguon/aws/sm_boto.py")
sb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sb)


class ClientError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.response = {"Error": {"Code": code, "Message": code}}


class E:
    BotoCoreError, ClientError = type("BotoCoreError", (Exception,), {}), ClientError


T0 = datetime.datetime(2026, 12, 17, 3, 4, 5, 654321, tzinfo=datetime.timezone.utc)
TAG = du_an.tag()


class Kho:
    """«Account» giả: name -> {arn, ld, v (tên key), chan (AccessDenied)}; đếm GetSecretValue theo tên."""

    def __init__(self):
        self.sec, self.doc = {}, []

    def get_paginator(self, _):
        k = self

        class P:
            def paginate(self):
                yield {"SecretList": [{"Name": n, "ARN": x["arn"], "LastChangedDate": x["ld"], "Tags": [{"Key": "ProvisionedBy", "Value": "infra/" + TAG}]}
                                      for n, x in k.sec.items()]}
        return P()

    def get_secret_value(self, SecretId):
        self.doc.append(SecretId)
        x = self.sec[SecretId]
        if x.get("chan"):
            raise ClientError("AccessDeniedException")
        return {"SecretString": json.dumps({f: "VALUE-GIA-" + f for f in x["v"]})}


KHO = Kho()
CHAY = threading.Lock()
CHAN = {"vao": None, "di": None}  # cổng giữa lượt list (forget giữa lượt)
STDIN = []


def run_gia(*args, limit=120, stdin=None):
    if args[0] != "list":
        return 2, "", "lệnh giả không biết " + args[0]
    STDIN.append(stdin)
    with CHAY:
        out, cu_in, cu_argv = io.StringIO(), sys.stdin, sys.argv
        sys.stdin, sys.argv = io.StringIO(stdin or ""), ["sm_boto.py", *args]
        sb.client = lambda a: (KHO, E)
        try:
            with contextlib.redirect_stdout(out):
                rc = sb.main()
        finally:
            sys.stdin, sys.argv = cu_in, cu_argv
    if CHAN["vao"]:
        CHAN["vao"].set()
        CHAN["di"].wait(5)
    return rc, out.getvalue(), ""


sm_ds._run = run_gia
PID = "thu-nonprod"
PR = {"id": PID, "envs": ["SIT"], "status": "ok", "region": "ap-southeast-1"}
midnight.profiles = lambda new=False: {"profile": [dict(PR)]}
N = [f"sit/{TAG}/svc{i}" for i in range(4)]


def dat(i, **kw):
    KHO.sec[N[i]] = {"arn": f"arn:aws:secretsmanager:ap-southeast-1:1:secret:{N[i]}-a{i}", "ld": T0, "v": [f"K{i}", "Z"], **kw}


def KH():  # bản nhớ AC-702 (mã trước AC: chưa có → rỗng, ca đỏ thay vì ngã)
    return getattr(sm_ds, "_ten_khoa", {})


def ds():
    return sm_ds.list_secrets(PID, "ap-southeast-1", TAG, ["sit"], [], False)


try:
    for i in range(4):
        dat(i)
    dat(3, chan=True)
    sm_ds.forget()
    r1 = ds()
    n1 = list(KHO.doc)
    check("AC-702", "lượt đầu: đọc mọi secret (4 GetSecretValue), bản nhớ rỗng gửi qua --nho -", len(n1) == 4 and STDIN[-1] == "{}", [n1, STDIN[-1:]])
    nho = KH().get(PID, {})
    check("AC-702", "bản nhớ: 3 secret đọc được (ARN → (stamp đủ micro giây, keys)); secret bị từ chối không vào",
          len(nho) == 3 and KHO.sec[N[3]]["arn"] not in nho and nho[KHO.sec[N[0]]["arn"]] == (T0.isoformat(), ["K0", "Z"]), nho)
    check("AC-702", "bản nhớ không có value, không có doc", "VALUE-GIA" not in json.dumps(KH()) and "doc" not in json.dumps(KH())
          and all(len(v) == 2 for v in nho.values()))
    check("AC-702", "khuôn trả giữ nguyên: không có khoá stamp", all("stamp" not in x for x in r1["own"]) and r1["hidden"] == 0, r1["own"][:1])
    KHO.doc.clear()
    r2 = ds()
    bo = lambda r: [{k: v for k, v in x.items() if k != "doc"} for x in r["own"]]
    check("AC-702", f"lượt thứ hai liền nhau: chỉ secret bị từ chối được đọc lại ({KHO.doc})", KHO.doc == [N[3]], KHO.doc)
    check("AC-702", "lượt thứ hai: kết quả bằng lượt đầu trừ doc; secret dùng bản nhớ doc None, secret bị từ chối doc False",
          bo(r2) == bo(r1) and [x["doc"] for x in r2["own"]] == [None, None, None, False], [x["doc"] for x in r2["own"]])
    KHO.doc.clear()
    dat(3)  # E-S14: quyền cấp thêm hiện ở lượt kế
    dat(1, ld=T0 + datetime.timedelta(microseconds=7), v=["K1", "MOI"])  # Put mới trong cùng giây
    r3 = ds()
    k3 = {x["name"]: x for x in r3["own"]}
    check("AC-702", "secret đổi (khác micro giây) đọc lại keys mới; secret vừa được cấp quyền đọc lại ở lượt kế (doc True)",
          sorted(KHO.doc) == [N[1], N[3]] and k3[N[1]]["keys"] == ["K1", "MOI"] and k3[N[3]]["doc"] is True and k3[N[3]]["keys"] == ["K3", "Z"], [KHO.doc, k3[N[1]], k3[N[3]]])
    # Refresh của trang: midnight.secrets(new=True) bỏ cả bản nhớ ARN lẫn đệm sm-ds → đọc lại mọi doc
    midnight.secrets(PID, True)
    KHO.doc.clear()
    dat(2, chan=True)  # E-S14: quyền bị thu hồi, ngày không đổi → chỉ Refresh (hay Fetch) mới thấy
    s0 = midnight.secrets(PID)  # đệm sm-ds còn: không gọi lệnh
    s1 = midnight.secrets(PID, True)
    k1 = {x["name"]: x for x in s1.get("own") or []}
    check("AC-702", "Refresh (secrets new=True) đọc lại mọi secret: doc True/False lại, quyền bị thu hồi hiện",
          sorted(KHO.doc) == sorted(N) and k1[N[0]]["doc"] is True and k1[N[2]]["doc"] is False and k1[N[2]]["quyen"]["doc"] is False, [KHO.doc, s0.get("loi"), s1.get("loi")])
    check("AC-702", "sau Refresh: secret bị thu hồi không còn trong bản nhớ", KHO.sec[N[2]]["arn"] not in KH().get(PID, {}), list(KH().get(PID, {})))
    # forget giữa lượt list: lượt cũ không ghi
    for i in range(4):
        dat(i)
    sm_ds.forget(PID)
    CHAN["vao"], CHAN["di"] = threading.Event(), threading.Event()
    kq = {}
    th = threading.Thread(target=lambda: kq.update(r=ds()))
    th.start()
    CHAN["vao"].wait(5)
    sm_ds.forget(PID)
    CHAN["di"].set()
    th.join(5)
    CHAN["vao"] = None
    check("AC-702", "forget() giữa lượt list: lượt cũ trả kết quả cho người hỏi nhưng không ghi bản nhớ",
          len((kq.get("r") or {}).get("own") or []) == 4 and PID not in KH(), [list(KH()), kq.get("r", {}).get("loi")])
    CHAN["vao"], CHAN["di"] = threading.Event(), threading.Event()
    th = threading.Thread(target=lambda: kq.update(r=ds()))
    th.start()
    CHAN["vao"].wait(5)
    sm_ds.forget()
    CHAN["di"].set()
    th.join(5)
    CHAN["vao"] = None
    check("AC-702", "forget() cả Mac giữa lượt list: lượt cũ không ghi", PID not in KH(), list(KH()))
    # AC-733: Refresh đến khi lượt list mang --nho cũ đang bay (A đã chạy sm_boto, chưa trả) không gộp vào lượt đó.
    # Điểm hẹn bằng Event, không trễ thật; join(3) chỉ tốn giây khi mã sai (B bị gộp, chờ A).
    for i in range(4):
        dat(i)
    sm_ds.forget(PID)
    runner.delete_buffer("sm-ds:" + PID)  # chuẩn bị: lượt A phải gọi list, không lấy đệm
    ds()  # bản nhớ: 4 secret, mốc khớp → lượt A gửi --nho khác rỗng, AWS trả doc null
    vao, di, goi = threading.Event(), threading.Event(), []

    def run_733(*a, **k):
        goi.append(k.get("stdin"))
        r = run_gia(*a, **k)
        if len(goi) == 1:
            vao.set()
            di.wait(10)
        return r

    sm_ds._run = run_733
    kA, kB = {}, {}
    try:
        ta = threading.Thread(target=lambda: kA.update(r=midnight.secrets(PID)))
        ta.start()
        vao.wait(5)
        tb = threading.Thread(target=lambda: kB.update(r=midnight.secrets(PID, True)))
        tb.start()
        tb.join(3)
        b_truoc = not tb.is_alive()
        di.set()
        ta.join(5)
        tb.join(5)
        doc = lambda kq: [x.get("doc") for x in (kq.get("r") or {}).get("own") or []]
        check("AC-733", "Refresh không chờ lượt list đang bay (không gộp vào lượt mang --nho cũ)", b_truoc, [len(goi)])
        check("AC-733", "list chạy 2 lần: lần 1 --nho khác rỗng, lần 2 (Refresh) --nho {}",
              len(goi) == 2 and goi[0] not in (None, "", "{}") and goi[1] == "{}", [len(goi), [(s or "")[:80] for s in goi]])
        check("AC-733", "Refresh đọc lại doc (mọi hàng doc True); lượt A vẫn nhận kết quả của nó (doc null)",
              doc(kB) == [True] * 4 and doc(kA) == [None] * 4, [doc(kA), doc(kB), kA.get("r", {}).get("loi"), kB.get("r", {}).get("loi")])
        sau = midnight.secrets(PID)
        check("AC-733", "secrets() sau cả hai lấy đệm của Refresh: không list lần 3, có doc", len(goi) == 2 and doc({"r": sau}) == [True] * 4, [len(goi), doc({"r": sau})])
        check("AC-733", "bản nhớ ARN sau cùng đủ 4 secret", len(KH().get(PID, {})) == 4, list(KH().get(PID, {})))
    finally:
        di.set()
        sm_ds._run = run_gia
    # trần
    tran, tp = getattr(sm_ds, "TEN_TRAN", 0), getattr(sm_ds, "TEN_PROFILE", 0)
    sm_ds.TEN_TRAN, sm_ds.TEN_PROFILE = 3, 2
    try:
        KHO.sec.clear()
        for i in range(4):
            dat(i)
        sm_ds.forget()
        ds()
        m = KH().get(PID, {})
        check("AC-702", "trần mục mỗi profile: giữ 3 mục mới nhất (bỏ mục đầu)", list(m) == [KHO.sec[n]["arn"] for n in N[1:]], list(m))
        for p in ("p2", "p3"):
            sm_ds.list_secrets(p, "ap-southeast-1", TAG, ["sit"], [], False)
        check("AC-702", "trần số profile: bỏ cả profile cũ nhất", list(KH()) == ["p2", "p3"], list(KH()))
        sm_ds.list_secrets("p2", "ap-southeast-1", TAG, ["sit"], [], False)
        sm_ds.list_secrets("p4", "ap-southeast-1", TAG, ["sit"], [], False)
        check("AC-702", "profile vừa dùng lại được giữ (bỏ p3, ít dùng nhất)", list(KH()) == ["p2", "p4"], list(KH()))
    finally:
        sm_ds.TEN_TRAN, sm_ds.TEN_PROFILE = tran, tp
    check("AC-702", "stdin gửi cho sm_boto không có value", all("VALUE-GIA" not in (s or "") for s in STDIN))
    sm_ds.forget("p2")
    check("AC-702", "forget(profile) chỉ bỏ profile đó", list(KH()) == ["p4"], list(KH()))
finally:
    import shutil
    shutil.rmtree(T, ignore_errors=True)

print(("XANH" if not sai else f"HONG {sai}") + " sm_ds_nho")
sys.exit(1 if sai else 0)

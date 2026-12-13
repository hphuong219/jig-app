#!/usr/bin/env python3
"""sm_boto_song_song.py — AC-450: nguon/aws/sm_boto.py gọi GetSecretValue song song (≤ 8 luồng), kết quả giống hệt bản tuần tự.

Falsifier (boto3 giả, mỗi lời gọi AWS trễ 100 ms):
  - `list` 60 secret < 1,5 s (bản tuần tự ~6,1 s);
  - `get` 40 secret < 1,2 s (bản tuần tự ~4,0 s);
  - stdout/tệp ra giống hệt khi chạy LUONG=1 (tuần tự); AccessDenied của một secret ra keys=None cho đúng secret đó;
  - `get`: lỗi đầu tiên theo thứ tự tên quyết định mã thoát (3 SSO / 4 khác), không ghi tệp.

    python3 man/secret/tests/sm_boto_song_song.py

Không gọi AWS, không mạng: client boto3 giả trong tiến trình.
"""
import argparse
import contextlib
import datetime
import importlib.util
import io
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
LAT = 0.1
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:700]))
    sai += not ok


spec = importlib.util.spec_from_file_location("sm_boto_ss", G / "nguon/aws/sm_boto.py")
sb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sb)


class BotoCoreError(Exception):
    pass


class ClientError(Exception):
    def __init__(self, code: str, msg: str = ""):
        super().__init__(code)
        self.response = {"Error": {"Code": code, "Message": msg}}


class SSOTokenLoadError(BotoCoreError):
    pass


class E:
    pass


E.BotoCoreError, E.ClientError, E.SSOTokenLoadError = BotoCoreError, ClientError, SSOTokenLoadError
T0 = datetime.datetime(2026, 12, 8, tzinfo=datetime.timezone.utc)


class C:
    """Client giả: trễ LAT mỗi lời gọi, đếm số luồng chạy cùng lúc; tên trong `loi` ném lỗi tương ứng."""

    def __init__(self, names, loi=None):
        self.names, self.loi = names, loi or {}
        self.lock, self.dang, self.dinh, self.goi = threading.Lock(), 0, 0, 0

    def get_paginator(self, _):
        c = self

        class P:
            def paginate(self):
                time.sleep(LAT)
                for i in range(0, len(c.names), 100):
                    yield {"SecretList": [{"Name": n, "ARN": "arn:" + n, "Tags": [{"Key": "ProvisionedBy", "Value": "infra/classforme"}],
                                           "LastChangedDate": T0 + datetime.timedelta(seconds=j)} for j, n in enumerate(c.names[i:i + 100])]}
        return P()

    def get_secret_value(self, SecretId):
        with self.lock:
            self.dang += 1
            self.goi += 1
            self.dinh = max(self.dinh, self.dang)
        try:
            time.sleep(LAT)
            e = self.loi.get(SecretId)
            if e:
                raise e()
            i = int(SecretId.rsplit("svc", 1)[1])
            if i % 7 == 3:
                return {"ARN": "x", "SecretBinary": bytes([i, 0, 255])}
            if i % 5 == 4:
                return {"SecretString": "khong-phai-json-" + str(i)}
            return {"SecretString": json.dumps({f"K{i}_B": "v", f"K{i}_A": i, "Z": [i]})}
        finally:
            with self.lock:
                self.dang -= 1


def run(cmd, client, luong, **kw):
    sb.LUONG = luong
    sb.client = lambda a: (client, E)
    out = io.StringIO()
    t = time.monotonic()
    with contextlib.redirect_stdout(out):
        rc = (sb.cmd_list if cmd == "list" else sb.cmd_get)(argparse.Namespace(**kw))
    return rc, out.getvalue(), time.monotonic() - t


# ── list 60 secret ──
NAMES = [f"{e}/classforme/svc{i}" for e in ("uat", "sit", "pt") for i in range(20)]
DEN = {NAMES[5]: lambda: ClientError("AccessDeniedException", "not authorized"), NAMES[41]: lambda: ClientError("ResourceNotFoundException", "gone")}
LA = dict(envs="sit,uat,pt", services="", project="classforme", theo_repo=False)
c8 = C(NAMES, DEN)
rc8, o8, t8 = run("list", c8, 8, **LA)
rc1, o1, t1 = run("list", C(NAMES, DEN), 1, **LA)
check("AC-450", f"list 60 secret song song < 1,5 s (đo {t8:.2f} s; tuần tự {t1:.2f} s)", rc8 == 0 and t8 < 1.5, [rc8, t8])
check("AC-450", "list: stdout giống hệt bản tuần tự (thứ tự, keys, changed)", rc1 == 0 and o8 == o1, [o8[:300], o1[:300]])
check("AC-450", f"list: tối đa 8 luồng gọi cùng lúc (đỉnh {c8.dinh}), đúng 60 lời gọi", 1 < c8.dinh <= 8 and c8.goi == 60, [c8.dinh, c8.goi])
own = {x["name"]: x for x in json.loads(o8)["own"]}
check("AC-450", "list: AccessDenied của một secret ra keys=None cho đúng secret đó, secret khác vẫn có keys",
      own[NAMES[5]]["keys"] is None and own[NAMES[41]]["keys"] == [] and own[NAMES[6]]["keys"] == ["K6_A", "K6_B", "Z"]
      and sum(x["keys"] is None for x in own.values()) == 1, {k: own[k]["keys"] for k in (NAMES[5], NAMES[41], NAMES[6])})
check("AC-383", "list: doc false cho secret AccessDenied, true cho secret đọc được (cả NotFound), không lời gọi thêm",
      own[NAMES[5]]["doc"] is False and own[NAMES[41]]["doc"] is True and own[NAMES[6]]["doc"] is True and c8.goi == 60, {k: own[k]["doc"] for k in (NAMES[5], NAMES[41], NAMES[6])})
check("AC-450", "list: thứ tự theo env (sit, uat, pt) rồi tên", [x["env"] for x in json.loads(o8)["own"]] == ["SIT"] * 20 + ["UAT"] * 20 + ["PT"] * 20)

# ── get 40 secret ──
T = Path(tempfile.mkdtemp(prefix="jig-sm-ss-"))
G40 = [f"sit/classforme/svc{i}" for i in range(40)]
STG = {G40[9]: lambda: ClientError("ResourceNotFoundException", "Secrets Manager can't find the specified secret value for staging label: AWSCURRENT")}
c8 = C(G40, STG)
rc8, o8, t8 = run("get", c8, 8, out=str(T / "a.json"), name=G40)
rc1, o1, t1 = run("get", C(G40, STG), 1, out=str(T / "b.json"), name=G40)
a, b = (T / "a.json").read_text(), (T / "b.json").read_text()
check("AC-450", f"get 40 secret song song < 1,2 s (đo {t8:.2f} s; tuần tự {t1:.2f} s)", rc8 == 0 and t8 < 1.2, [rc8, t8])
check("AC-450", "get: tệp ra và stdout giống hệt bản tuần tự", rc1 == 0 and a == b and o8 == o1 == "40\n", [o8, o1])
v = json.loads(a)
check("AC-450", "get: thứ tự theo --name, staging label → value rỗng, binary base64",
      [x["secret_key"] for x in v] == G40 and v[9]["secret_value"] == "" and v[3].get("binary") is True, v[:4])
check("AC-450", f"get: tối đa 8 luồng (đỉnh {c8.dinh})", 1 < c8.dinh <= 8, c8.dinh)
check("AC-450", "get: tệp ra quyền 600", (os.stat(T / "a.json").st_mode & 0o777) == 0o600)

# lỗi: tên đầu (theo thứ tự) lỗi SSO, tên sau AccessDenied → 3 như tuần tự; không ghi tệp
LOI = {G40[2]: SSOTokenLoadError, G40[30]: lambda: ClientError("AccessDeniedException")}
for luong in (8, 1):
    rc, o, _ = run("get", C(G40, LOI), luong, out=str(T / f"loi{luong}.json"), name=G40)
    check("AC-450", f"get LUONG={luong}: lỗi đầu theo thứ tự (SSO) → mã 3, không ghi tệp", rc == 3 and o == "" and not (T / f"loi{luong}.json").exists(), [rc, o])
rc, o, _ = run("get", C(G40, {G40[30]: lambda: ClientError("AccessDeniedException")}), 8, out=str(T / "d.json"), name=G40)
check("AC-383", "get: AccessDenied một tên → mã 5, stdout {tu_choi: [tên]}, không ghi tệp (thay mã 4 của AC-450)",
      rc == 5 and json.loads(o or "{}") == {"tu_choi": [G40[30]]} and not (T / "d.json").exists(), [rc, o])

for p in T.iterdir():
    p.unlink()
T.rmdir()
print(("XANH" if not sai else f"HONG {sai}") + " sm_boto_song_song")
sys.exit(1 if sai else 0)

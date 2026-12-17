#!/usr/bin/env python3
"""sm_boto_song_song.py — AC-450: nguon/aws/sm_boto.py gọi GetSecretValue song song (≤ 8 luồng), kết quả giống hệt bản tuần tự.

Falsifier (boto3 giả, mỗi lời gọi AWS trễ 100 ms):
  - `list` 60 secret < 1,5 s (bản tuần tự ~6,1 s);
  - `get` 40 secret < 1,2 s (bản tuần tự ~4,0 s);
  - stdout/tệp ra giống hệt khi chạy LUONG=1 (tuần tự); AccessDenied của một secret ra keys=None cho đúng secret đó;
  - `get`: lỗi đầu tiên theo thứ tự tên quyết định mã thoát (3 SSO / 4 khác), không ghi tệp.
AC-702 (FR-316, B-5, E-S13, E-S14) — `list --nho -` (bản nhớ {arn: [stamp, keys]} ở stdin):
  - lượt thứ hai với bản nhớ của lượt đầu có GetSecretValue, hay kết quả khác lượt đầu ngoài `doc` (None);
  - secret đã đổi (LastChangedDate khác, cả khi chỉ khác micro giây trong cùng giây) mà keys cũ;
  - xoá rồi tạo lại cùng tên (ARN mới) mà dùng bản nhớ; vắng LastChangedDate không dùng CreatedDate; vắng cả hai mà dùng bản nhớ;
  - secret bị từ chối hay NotFound có stamp (cầu sẽ nhớ); stdout có value.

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

# ── AC-702: list --nho - ──
T1 = T0 + datetime.timedelta(seconds=5, microseconds=123456)


class CN(C):
    """Client giả AC-702: mỗi secret {name: {arn, ld?, cd?, v}}; value giả chứa chữ VALUE-GIA để quét rò."""

    def __init__(self, sec, loi=None):
        super().__init__(list(sec), loi)
        self.sec, self.doc_ten = sec, []

    def get_paginator(self, _):
        c = self

        class P:
            def paginate(self):
                row = []
                for n, x in c.sec.items():
                    r = {"Name": n, "ARN": x["arn"], "Tags": [{"Key": "ProvisionedBy", "Value": "infra/classforme"}]}
                    r.update({k2: x[k1] for k1, k2 in (("ld", "LastChangedDate"), ("cd", "CreatedDate")) if x.get(k1)})
                    row.append(r)
                yield {"SecretList": row}
        return P()

    def get_secret_value(self, SecretId):
        with self.lock:
            self.goi += 1
            self.doc_ten.append(SecretId)
        e = self.loi.get(SecretId)
        if e:
            raise e()
        return {"SecretString": json.dumps({k: "VALUE-GIA-" + k for k in self.sec[SecretId]["v"]})}


def lst(client, nho=None):
    sb.LUONG = 8
    sb.client = lambda a: (client, E)
    out, cu = io.StringIO(), sys.stdin
    sys.stdin = io.StringIO(json.dumps(nho) if nho is not None else "")
    try:
        with contextlib.redirect_stdout(out):
            rc = sb.cmd_list(argparse.Namespace(envs="sit", services="", project="classforme", theo_repo=False, nho="-" if nho is not None else None))
    finally:
        sys.stdin = cu
    return rc, out.getvalue(), {x["name"]: x for x in json.loads(out.getvalue() or '{"own": []}')["own"]}


def nho_of(rows):  # như sm_ds: nhớ hàng có ARN, stamp, keys list
    return {x["arn"]: [x["stamp"], x["keys"]] for x in rows.values() if x["arn"] and x.get("stamp") and isinstance(x["keys"], list)}


N = [f"sit/classforme/svc{i}" for i in range(6)]
SEC = {N[0]: dict(arn="arn:a0", ld=T1, v=["A", "B"]), N[1]: dict(arn="arn:a1", ld=T1, v=["C"]), N[2]: dict(arn="arn:a2", cd=T0, v=["D"]),
       N[3]: dict(arn="arn:a3", v=["E"]), N[4]: dict(arn="arn:a4", ld=T1, v=["F"]), N[5]: dict(arn="arn:a5", ld=T1, v=["G"])}
LOI2 = {N[4]: lambda: ClientError("AccessDeniedException", "no"), N[5]: lambda: ClientError("ResourceNotFoundException", "gone")}
c1 = CN(SEC, LOI2)
rc, o1, r1 = lst(c1, {})
check("AC-702", "lượt đầu (bản nhớ rỗng): đọc mọi secret, stamp = LastChangedDate.isoformat() đủ micro giây, vắng thì CreatedDate, vắng cả hai rỗng",
      rc == 0 and c1.goi == 6 and r1[N[0]].get("stamp") == T1.isoformat() and ".123456" in r1[N[0]].get("stamp") and r1[N[2]].get("stamp") == T0.isoformat()
      and r1[N[3]].get("stamp") == "", {k: v.get("stamp") for k, v in r1.items()})
check("AC-702", "secret bị từ chối hay NotFound: stamp rỗng (không nhớ), keys None / []",
      r1[N[4]].get("stamp") == "" and r1[N[4]]["keys"] is None and r1[N[5]].get("stamp") == "" and r1[N[5]]["keys"] == [], [r1[N[4]], r1[N[5]]])
M1 = nho_of(r1)
check("AC-702", "bản nhớ chỉ có secret đọc được và có ngày (a0, a1, a2)", sorted(M1) == ["arn:a0", "arn:a1", "arn:a2"], sorted(M1))
c2 = CN(SEC, LOI2)
rc, o2, r2 = lst(c2, M1)
bo_doc = lambda r: {k: {f: v for f, v in x.items() if f != "doc"} for k, x in r.items()}
S0 = {n: SEC[n] for n in N[:3]}
c0 = CN(S0)
_, _, r0 = lst(c0, {})
c0b = CN(S0)
rc, _, r0b = lst(c0b, nho_of(r0))
check("AC-702", f"lượt thứ hai liền nhau, mọi secret đã nhớ: 0 GetSecretValue (đọc {c0b.goi}; lượt đầu {c0.goi})", rc == 0 and c0.goi == 3 and c0b.goi == 0
      and bo_doc(r0b) == bo_doc(r0), [c0.goi, c0b.goi])
check("AC-702", f"lượt thứ hai liền nhau: GetSecretValue chỉ secret không nhớ (đọc {sorted(c2.doc_ten)})",
      rc == 0 and sorted(c2.doc_ten) == [N[3], N[4], N[5]], c2.doc_ten)
check("AC-702", "lượt thứ hai: kết quả bằng lượt đầu trừ doc; secret dùng bản nhớ doc None, secret đọc lại giữ doc",
      bo_doc(r2) == bo_doc(r1) and all(r2[n]["doc"] is None for n in N[:3]) and r2[N[4]]["doc"] is False and r2[N[3]]["doc"] is True, [r1, r2])
check("AC-702", "stdout không có value (cả lượt nhớ lẫn lượt đọc)", "VALUE-GIA" not in o1 + o2)
SEC2 = {k: dict(v) for k, v in SEC.items()}
SEC2[N[0]].update(ld=T1 + datetime.timedelta(microseconds=1), v=["A", "B", "NEW"])  # Put thứ hai trong cùng giây
SEC2[N[1]].update(arn="arn:a1-moi", v=["C2"])  # xoá rồi tạo lại cùng tên, cùng ngày
SEC2[N[2]].update(cd=T0 + datetime.timedelta(seconds=1), v=["D2"])
c3 = CN(SEC2, LOI2)
rc, o3, r3 = lst(c3, M1)
check("AC-702", "hai Put trong cùng giây (khác micro giây): đọc lại, keys mới; changed (giây) vẫn như cũ",
      N[0] in c3.doc_ten and r3[N[0]]["keys"] == ["A", "B", "NEW"] and r3[N[0]]["changed"] == r1[N[0]]["changed"], r3[N[0]])
check("AC-702", "xoá rồi tạo lại cùng tên (ARN mới): đọc lại, không dùng bản nhớ của ARN cũ", N[1] in c3.doc_ten and r3[N[1]]["keys"] == ["C2"], r3[N[1]])
check("AC-702", "vắng LastChangedDate: CreatedDate đổi thì đọc lại", N[2] in c3.doc_ten and r3[N[2]]["keys"] == ["D2"], r3[N[2]])
SEC3 = {k: dict(v) for k, v in SEC.items()}
del SEC3[N[0]]["ld"]
c4 = CN(SEC3, LOI2)
rc, _, r4 = lst(c4, {**M1, "arn:a0": ["", ["X"]], "arn:a3": ["", ["Y"]]})
check("AC-702", "vắng cả hai ngày (E-S13): đọc, kể cả khi bản nhớ có mục stamp rỗng", N[0] in c4.doc_ten and N[3] in c4.doc_ten and r4[N[0]]["keys"] == ["A", "B"], c4.doc_ten)
c5 = CN(SEC, LOI2)
rc, o5, r5 = lst(c5, None)
check("AC-702", "không --nho (bản cũ của cầu): đọc mọi secret như trước", rc == 0 and c5.goi == 6 and bo_doc(r5) == bo_doc(r1), c5.goi)
c6 = CN(SEC, LOI2)
sb.client = lambda a: (c6, E)
sys.stdin, cu = io.StringIO("khong-phai-json"), sys.stdin
try:
    with contextlib.redirect_stdout(io.StringIO()):
        rc6 = sb.cmd_list(argparse.Namespace(envs="sit", services="", project="classforme", theo_repo=False, nho="-"))
finally:
    sys.stdin = cu
check("AC-702", "stdin hỏng: đọc mọi secret, không ngã", rc6 == 0 and c6.goi == 6, [rc6, c6.goi])

# ── AC-516 (FR-276, E-S20/E-S21 phía cầu ở sm_midnight.py): `probe` dò env của mọi profile trong một tiến trình ──
import types  # noqa: E402

GOI516 = []  # (lời gọi, profile, Filters) theo thứ tự
SSO_HONG, LIST_CAM = {"p-het"}, {"p-cam"}
KHO516 = {"p-a": ["sit/classforme/a1", "sit/classforme/a2", "uat-classforme-a3", "sitting/khong-phai-env"],
          "p-b": ["pt/classforme/b1", "preprod/classforme/b2", "prod/classforme/b3"],
          "p-c": ["uat/classforme/c1", "sit/classforme/c2"],
          "p-het": ["sit/classforme/h1"], "p-cam": ["pt/classforme/x1"]}
BEX = types.ModuleType("botocore.exceptions")
BEX.BotoCoreError, BEX.ClientError, BEX.SSOTokenLoadError = BotoCoreError, ClientError, SSOTokenLoadError


class S516:
    def __init__(self, profile_name=None, region_name=None):
        self.p = profile_name

    def client(self, kind):
        p = self.p

        class Sts:
            def get_caller_identity(self):
                GOI516.append(("sts", p, None))
                time.sleep(LAT)
                if p in SSO_HONG:
                    raise SSOTokenLoadError("expired")
                return {"Account": "301877645120", "Arn": f"arn:aws:sts::301877645120:assumed-role/Dev/{p}"}

        class Sm:
            def get_paginator(self, _):
                class P:
                    def paginate(self, Filters=None):
                        vals = [v for f in Filters or [] if f["Key"] == "name" for v in f["Values"]]
                        GOI516.append(("paginate", p, vals))
                        time.sleep(LAT)
                        if p in LIST_CAM:
                            raise ClientError("AccessDeniedException", "not authorized")
                        names = [n for n in KHO516.get(p, []) if not vals or any(n.startswith(v) for v in vals)]  # name filter: tiền tố như AWS
                        yield {"SecretList": [{"Name": n} for n in names[:2]]}
                        yield {"SecretList": [{"Name": n} for n in names[2:]]}
                return P()

            def get_secret_value(self, **k):
                raise AssertionError("probe không được đọc value")
        return Sts() if kind == "sts" else Sm()


B3 = types.ModuleType("boto3")
B3.Session = S516
BC = types.ModuleType("botocore")
BC.exceptions = BEX
sys.modules.update(boto3=B3, botocore=BC, **{"botocore.exceptions": BEX})
CFG = Path(tempfile.mkdtemp(prefix="jig-ac516-")) / "aws.config"
CFG.write_text("".join(f"[profile {p}]\nsso_session = s\nsso_account_id = 301877645120\nsso_role_name = Dev\nregion = ap-southeast-1\n\n" for p in KHO516)
               + "[profile khong-sso]\nregion = ap-southeast-1\n\n[sso-session s]\nsso_start_url = https://x.invalid/start\n", encoding="utf-8")
os.environ["AWS_CONFIG_FILE"] = str(CFG)
ENV4 = ["sit", "pt", "uat", "preprod"]


def probe516(profiles):
    out = io.StringIO()
    t = time.monotonic()
    with contextlib.redirect_stdout(out):
        rc = sb.cmd_probe(argparse.Namespace(envs=",".join(ENV4), profile=list(profiles), region=["ap-southeast-1"] * len(profiles)))
    return rc, out.getvalue(), time.monotonic() - t


rc, o, t516 = probe516(["p-a", "p-b", "p-c"])
d516 = json.loads(o)["p"] if rc == 0 else {}
sts_n = {p: sum(1 for k, q, _ in GOI516 if k == "sts" and q == p) for p in ("p-a", "p-b", "p-c")}
pg_n = {p: sum(1 for k, q, _ in GOI516 if k == "paginate" and q == p) for p in ("p-a", "p-b", "p-c")}
check("AC-516", f"3 profile × 4 env trong MỘT lệnh probe: mỗi profile đúng 1 sts và 1 paginate (sts {sum(sts_n.values())}, list {sum(pg_n.values())}; locate cũ 12/12, 4 tiến trình)",
      rc == 0 and set(sts_n.values()) == {1} and set(pg_n.values()) == {1}, [rc, GOI516])
check("AC-516", "Filters name của list_secrets chứa đủ 4 env (như cmd_locate của skill, một giá trị mỗi env)",
      all(v == ENV4 for k, _, v in GOI516 if k == "paginate"), GOI516)
check("AC-516", f"các profile chạy song song trên pool LUONG ({t516:.2f} s < 3 × 2 × {LAT})", t516 < 3 * 2 * LAT, t516)
check("AC-516", "đếm theo env_of: «sitting/…» không tính cho sit; prod không nằm trong envs", d516.get("p-a", {}).get("envs") == {"sit": 2, "pt": 0, "uat": 1, "preprod": 0}
      and d516.get("p-b", {}).get("envs") == {"sit": 0, "pt": 1, "uat": 0, "preprod": 1}, d516)
check("AC-516", "st ok kèm arn, account của sts (cầu sso.remember)", all(d516.get(p, {}).get("st") == "ok" and d516[p]["arn"].endswith("/" + p) for p in ("p-a", "p-b", "p-c")), d516)

# golden: bảng profile → env bằng cmd_locate của skill ghim trên cùng dữ liệu giả, mỗi env một lần
spec_sk = importlib.util.spec_from_file_location("aws_sm_516", G / "bo-skill/aws-sm/scripts/aws_sm.py")
sk = importlib.util.module_from_spec(spec_sk)
spec_sk.loader.exec_module(sk)


def bang_probe(d):
    return {e: sorted(p for p, x in d.items() if x.get("st") == "ok" and x["envs"].get(e, 0) > 0) for e in ENV4}


def bang_skill():
    out = {}
    for e in ENV4:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            sk.cmd_locate(argparse.Namespace(env=e, region="ap-southeast-1"))
        m = [x for x in buf.getvalue().splitlines() if x.startswith("RESULT=")]
        out[e] = sorted(x.strip() for x in m[0].split(": ", 1)[1].split(",")) if m and m[0].startswith("RESULT=FOUND") else []
    return out


del GOI516[:]
TAT = list(KHO516)
rc, o, _ = probe516(TAT)
d5 = json.loads(o)["p"] if rc == 0 else {}
n_probe = (sum(1 for k, *_ in GOI516 if k == "sts"), sum(1 for k, *_ in GOI516 if k == "paginate"))
goi_probe = list(GOI516)
del GOI516[:]
vang = bang_skill()
n_skill = (sum(1 for k, *_ in GOI516 if k == "sts"), sum(1 for k, *_ in GOI516 if k == "paginate"))
check("AC-516", f"golden: bảng profile → env của probe bằng cmd_locate của skill trên cùng dữ liệu (sts/list probe {n_probe}, skill {n_skill})",
      rc == 0 and bang_probe(d5) == vang and vang["sit"] == ["p-a", "p-c"], [bang_probe(d5), vang])
check("AC-516", "profile SSO hết hạn: st sso, không list, không env", d5.get("p-het", {}).get("st") == "sso" and not any(k == "paginate" and q == "p-het" for k, q, _ in goi_probe)
      and sum(d5["p-het"]["envs"].values()) == 0, d5.get("p-het"))
check("AC-516", "AccessDenied ở list: st ok kèm loi_list, env 0, profile khác vẫn đủ", d5.get("p-cam", {}).get("loi_list") == "AccessDeniedException"
      and sum(d5["p-cam"]["envs"].values()) == 0 and d5.get("p-b", {}).get("envs", {}).get("pt") == 1, d5.get("p-cam"))
check("AC-516", "stdout không value, không tên secret (chỉ profile, arn, account, số)", not any(n in o for v in KHO516.values() for n in v) and "classforme" not in o, o[:300])
sys.modules["boto3"] = None  # thiếu boto3: «install boto3» như client(), mã 1
err = io.StringIO()
with contextlib.redirect_stderr(err), contextlib.redirect_stdout(io.StringIO()):
    rc_nb = sb.cmd_probe(argparse.Namespace(envs="sit", profile=["p-a"], region=[]))
check("AC-516", "thiếu boto3: mã 1, stderr «install boto3» (sm_ds._fail đọc chữ này)", rc_nb == 1 and "install boto3" in err.getvalue(), [rc_nb, err.getvalue()])
print(("XANH" if not sai else f"HONG {sai}") + " sm_boto_song_song")
sys.exit(1 if sai else 0)

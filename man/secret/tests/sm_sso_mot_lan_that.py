#!/usr/bin/env python3
"""sm_sso_mot_lan_that.py — AC-732 với botocore THẬT (venv boto3 của Jig) và AWS giả trên 127.0.0.1 (gia_aws_sso.py).
Tầng phát hành: cần venv có botocore (Session.get_auth_token), mỗi lượt vài giây; không vào check.

Kiểm điều bản giả trong tiến trình (sm_sso_mot_lan.py) không kiểm được: botocore thật làm mới qua botocore.session và ghi cache
~/.aws/sso/cache mà boto3.Session dựng sau đọc thấy; tiến trình `who` riêng loại trừ nhau bằng khoá tệp.
  (a) probe 8 profile, token hết hạn 5 phút, refreshToken xoay: 8/8 ok, CreateToken ok 1, bị từ chối 0
  (b) 4 tiến trình `who` song song: 4/4 rc 0, CreateToken ok 1
  (c) khoá của session bị tiến trình khác giữ: `who` vẫn xong, rc 0, trong khoảng 5 s chờ (≥ 4,5 s, < STS_LIMIT 8 s)
Falsifier (sm_boto.py 2d87e0e): (a) 7/8 «sso», (b) 3/4 rc 3.

    python3 man/secret/tests/sm_sso_mot_lan_that.py      # JIG_BOTO_PY=<python có botocore> để đổi venv

HOME, AWS_CONFIG_FILE, CAU_AWS_SSO_KHOA đều trỏ thư mục tạm; không gọi AWS thật.
"""
import datetime as dt
import fcntl
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

G = Path(__file__).resolve().parents[3]
SM = G / "nguon/aws/sm_boto.py"
PY = os.environ.get("JIG_BOTO_PY") or os.path.expanduser("~/Library/Application Support/Jig/devops/.venv/bin/python")
sai = 0


def check(ma, ten, ok, them=""):
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:700]))
    sai += not ok


if subprocess.run([PY, "-I", "-c", "import botocore.session as s; s.Session.get_auth_token"], capture_output=True).returncode:
    print(f"HONG AC-732 không có python với botocore (Session.get_auth_token): {PY}; đặt JIG_BOTO_PY")
    sys.exit(1)


def ca(n: int, phut: float = -5):
    """Dựng HOME giả (n profile cùng sso-session «co», cache token còn `phut` phút) và AWS giả XOAY=1. Trả (env, server, tmp)."""
    tmp = Path(tempfile.mkdtemp(prefix="sm_sso_that."))
    (tmp / ".aws/sso/cache").mkdir(parents=True)
    cfg = "[sso-session co]\nsso_start_url = https://fake.example/start\nsso_region = ap-southeast-1\n\n"
    cfg += "".join(f"[profile p{i}]\nsso_session = co\nsso_account_id = {i:012d}\nsso_role_name = R\nregion = ap-southeast-1\n\n" for i in range(1, n + 1))
    (tmp / ".aws/config").write_text(cfg)
    now = dt.datetime.now(dt.timezone.utc)
    f = lambda t: t.strftime("%Y-%m-%dT%H:%M:%SZ")
    tok = {"startUrl": "https://fake.example/start", "region": "ap-southeast-1", "accessToken": "AT0", "expiresAt": f(now + dt.timedelta(minutes=phut)),
           "clientId": "C", "clientSecret": "S", "registrationExpiresAt": f(now + dt.timedelta(days=30)), "refreshToken": "RT0"}
    (tmp / ".aws/sso/cache" / (hashlib.sha1(b"co").hexdigest() + ".json")).write_text(json.dumps(tok))
    sv = subprocess.Popen([PY, "-I", str(G / "man/secret/tests/gia_aws_sso.py")], stdout=subprocess.PIPE, text=True,
                          env=dict(os.environ, XOAY="1", TRE="0.3", AT0_OK="1" if phut > 0 else "0"))
    port = int(sv.stdout.readline())
    env = {k: v for k, v in os.environ.items() if not k.startswith("AWS_")}
    env.update(HOME=str(tmp), AWS_CONFIG_FILE=str(tmp / ".aws/config"), AWS_SHARED_CREDENTIALS_FILE=str(tmp / ".aws/none"),
               AWS_ENDPOINT_URL=f"http://127.0.0.1:{port}", AWS_EC2_METADATA_DISABLED="true", CAU_AWS_SSO_KHOA=str(tmp / "khoa"))
    return env, sv, port, tmp


def stats(port):
    return json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/stats", timeout=5).read())


def don(sv, tmp):
    sv.kill()
    sv.wait()
    shutil.rmtree(tmp, ignore_errors=True)


# (a) probe 8 profile
env, sv, port, tmp = ca(8)
try:
    r = subprocess.run([PY, "-I", str(SM), "probe", "--envs", "sit"] + sum((["--profile", f"p{i}"] for i in range(1, 9)), []),
                       env=env, capture_output=True, text=True, timeout=60)
    st = {k: v["st"] for k, v in json.loads(r.stdout or '{"p":{}}')["p"].items()}
    s = stats(port)
    check("AC-732", "(a) botocore thật, probe 8 profile token hết hạn: 8/8 ok", r.returncode == 0 and st == {f"p{i}": "ok" for i in range(1, 9)}, [st, r.stderr[-300:]])
    check("AC-732", "(a) botocore thật, probe 8 profile: CreateToken ok 1, bị từ chối 0", s["create_ok"] == 1 and s["create_fail"] == 0, s)
finally:
    don(sv, tmp)

# (b) 4 tiến trình who song song
env, sv, port, tmp = ca(4)
try:
    ps = [subprocess.Popen([PY, "-I", str(SM), "who", "--profile", f"p{i}"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for i in range(1, 5)]
    rc = [p.wait(60) for p in ps]
    s = stats(port)
    check("AC-732", "(b) botocore thật, 4 who song song: 4/4 rc 0", rc == [0, 0, 0, 0], rc)
    check("AC-732", "(b) botocore thật, 4 who song song: CreateToken ok 1, bị từ chối 0", s["create_ok"] == 1 and s["create_fail"] == 0, s)
finally:
    don(sv, tmp)

# (c) khoá bị giữ: một `who` còn 30 phút tạo tệp khoá; giữ mọi tệp khoá; `who` khi token hết hạn vẫn xong trong trần
env, sv, port, tmp = ca(1, 30)
try:
    subprocess.run([PY, "-I", str(SM), "who", "--profile", "p1"], env=env, capture_output=True, timeout=60)
    khoa = sorted((tmp / "khoa").glob("*")) if (tmp / "khoa").is_dir() else []
finally:
    don(sv, tmp)
env, sv, port, tmp = ca(1, -5)
try:
    (tmp / "khoa").mkdir(mode=0o700)
    giu = []
    for k in khoa:  # cùng tên tệp khoá của session «co» (tên do sm_boto đặt, test không đoán)
        fd = os.open(tmp / "khoa" / k.name, os.O_WRONLY | os.O_CREAT, 0o600)
        fcntl.flock(fd, fcntl.LOCK_EX)
        giu.append(fd)
    t0 = time.monotonic()
    r = subprocess.run([PY, "-I", str(SM), "who", "--profile", "p1"], env=env, capture_output=True, text=True, timeout=60)
    dt_who = time.monotonic() - t0
    for fd in giu:
        os.close(fd)
    check("AC-732", "(c) có tệp khoá để giữ", len(khoa) == 1, [str(k) for k in khoa])
    check("AC-732", f"(c) khoá bị giữ: who rc 0 sau {dt_who:.1f} s (chờ khoá ≥ 4,5 s, < STS_LIMIT 8 s)", r.returncode == 0 and 4.5 <= dt_who < 8, [r.returncode, dt_who, r.stderr[-300:]])
finally:
    don(sv, tmp)

print("sm_sso_mot_lan_that:", "XANH" if not sai else f"{sai} ca hỏng")
sys.exit(1 if sai else 0)

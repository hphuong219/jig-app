#!/usr/bin/env python3
"""FR-270, AC-501: cache bytecode Python nằm ngoài bundle.

Tĩnh: app/main.swift không còn tắt cache bằng PYTHONDONTWRITEBYTECODE=1, mà đặt PYTHONPYCACHEPREFIX
là đường tuyệt đối dựng từ NSHomeDirectory(), tách theo CFBundleName và SO_APP, không có dấu ngã,
và dọn thư mục của số bản khác.
Động: Python thật với prefix tuyệt đối không ghi gì vào cwd; prefix có dấu ngã thì tạo thư mục '~'
trong cwd (chứng minh falsifier «prefix có ~» là thật: con của cầu chạy với cwd trong bundle).
"""

import os
import re
import subprocess
import sys
import tempfile

D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hong = 0


def kiem(ten, dk, them=""):
    global hong
    print(("ok   " if dk else "HONG ") + ten + (f"  {them}" if them and not dk else ""))
    hong += 0 if dk else 1


def ham(s, ten):
    i = s.find("func " + ten)
    if i < 0:
        return ""
    j = s.find("\n    }\n", i)
    return s[i : j if j > 0 else len(s)]


s = open(os.path.join(D, "app/main.swift"), encoding="utf8").read()
cay = ham(s, "chayCau()")
pyc = ham(s, "thuMucPyc()")

kiem("'AC-501 không còn gán PYTHONDONTWRITEBYTECODE = \"1\"", not re.search(r'PYTHONDONTWRITEBYTECODE"\]\s*=', s))
kiem("'AC-501 chayCau gỡ PYTHONDONTWRITEBYTECODE kế thừa", 'env.removeValue(forKey: "PYTHONDONTWRITEBYTECODE")' in cay)
kiem("'AC-501 chayCau đặt PYTHONPYCACHEPREFIX từ thuMucPyc()", 'env["PYTHONPYCACHEPREFIX"] = thuMucPyc()' in cay)
kiem("'AC-501 prefix dựng từ NSHomeDirectory() + /Library/Caches/", 'NSHomeDirectory() + "/Library/Caches/"' in pyc)
kiem("'AC-501 prefix tách theo CFBundleName (fork riêng)", '"CFBundleName"' in pyc)
kiem("'AC-501 prefix tách theo số bản SO_APP", "SO_APP" in pyc)
kiem("'AC-501 không có dấu ngã trong chuỗi của prefix", '"~' not in pyc and "~/" not in pyc, pyc)
kiem("'AC-501 dọn thư mục số bản khác", "removeItem" in pyc and "contentsOfDirectory" in pyc and "!= ban" in pyc)


def chay(prefix, cwd):
    env = {k: v for k, v in os.environ.items() if k not in ("PYTHONDONTWRITEBYTECODE", "PYTHONPYCACHEPREFIX")}
    env["PYTHONPYCACHEPREFIX"] = prefix
    subprocess.run([sys.executable, "-c", "import m"], cwd=cwd, env=env, check=True)


def co_pyc(goc):
    return [os.path.join(a, f) for a, _, fs in os.walk(goc) for f in fs if f.endswith(".pyc")]


with tempfile.TemporaryDirectory() as t:
    goi, cache = os.path.join(t, "goi"), os.path.join(t, "cache")
    os.makedirs(goi)
    open(os.path.join(goi, "m.py"), "w").write("X = 1\n")
    chay(cache, goi)
    kiem("'AC-501 prefix tuyệt đối: không __pycache__, không '~' trong cwd", sorted(os.listdir(goi)) == ["m.py"], os.listdir(goi))
    kiem("'AC-501 prefix tuyệt đối: .pyc nằm dưới prefix", bool(co_pyc(cache)))
    chay("~/Library/Caches/Jig/pyc", goi)
    kiem("'AC-501 đối chứng: prefix có dấu ngã tạo thư mục '~' trong cwd", os.path.isdir(os.path.join(goi, "~")) and bool(co_pyc(os.path.join(goi, "~"))))

print("XANH" if hong == 0 else f"HONG {hong}")
sys.exit(1 if hong else 0)

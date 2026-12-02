#!/usr/bin/env python3
"""Hồ sơ Chrome giả cho tests/wk_argo.swift, mã hoá đúng kiểu Chrome trên Mac. Chỉ ghi vào thư mục thử, không đọc Chrome thật.
wk_argo_chrome.py <thư mục thử> dau|xong"""
import base64
import hashlib
import json
import shutil
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

ROOT, PHASE = Path(sys.argv[1]), sys.argv[2]
KEY = hashlib.pbkdf2_hmac("sha1", b"gia-safe-storage", b"saltysalt", 1003, 16)
HOST = "127.0.0.1"


def code(value: str, host: str, hash_of: bool) -> bytes:
    body = (hashlib.sha256(host.encode()).digest() if hash_of else b"") + value.encode()
    r = subprocess.run(["/usr/bin/openssl", "enc", "-aes-128-cbc", "-K", KEY.hex(), "-iv", "20" * 16], input=body, capture_output=True, check=True)
    return b"v10" + r.stdout


def token(expire: int) -> str:
    return "aaa." + base64.urlsafe_b64encode(json.dumps({"exp": expire}).encode()).rstrip(b"=").decode() + ".chuky"


def store(file: Path) -> sqlite3.Connection:
    file.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(file)
    c.execute("CREATE TABLE IF NOT EXISTS cookies (host_key TEXT, name TEXT, value TEXT, encrypted_value BLOB)")
    return c


def add(c: sqlite3.Connection, host: str, name: str, value: str, hash_of: bool = True) -> None:
    c.execute("INSERT INTO cookies VALUES (?,?,'',?)", (host, name, code(value, host, hash_of)))
    c.commit()


current = ROOT / "Profile 2/Network/Cookies"
if PHASE == "dau":
    shutil.rmtree(ROOT, ignore_errors=True)
    ROOT.mkdir(parents=True)
    (ROOT / "Local State").write_text(json.dumps({"profile": {"last_used": "Profile 2"}}))
    other = store(ROOT / "Default/Network/Cookies")
    add(other, HOST, "argocd.token", token(int(time.time()) + 3600).replace("aaa", "hoso-khac"))
    c = store(current)
    add(c, HOST, "argocd.token", token(int(time.time()) - 3600))
    add(c, "khac.example", "argocd.token", token(int(time.time()) + 3600).replace("aaa", "host-khac"))
else:
    t = token(int(time.time()) + 3600)
    c = store(current)
    c.execute("DELETE FROM cookies WHERE host_key=?", (HOST,))
    add(c, HOST, "argocd.token", "2:" + t[:9])
    add(c, HOST, "argocd.token-1", t[9:], hash_of=False)
    (ROOT / "mong.txt").write_text(t)

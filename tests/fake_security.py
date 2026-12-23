#!/usr/bin/env python3
"""Binary `security` giả cho test FR-100: không bao giờ chạm Keychain thật, chạy được trên Linux (.203).

Hiểu đúng các lệnh keychain.py dùng, theo cú pháp của /usr/bin/security:
  add-generic-password -U -s S -a A (-w V | -X HEX) [keychain]
  find-generic-password -s S -a A -w [keychain]     mã 44 khi không có
  delete-generic-password -s S -a A [keychain]       mã 44 khi không có
  -i                                                 đọc từng dòng lệnh ở stdin (như security -i), luôn thoát 0
Keychain là tệp JSON: đối số keychain cuối dòng (JIG_KEYCHAIN), không có thì FAKE_SECURITY_DB.
FAKE_SECURITY_LOG: mỗi lần gọi ghi một dòng JSON argv (để test kiểm token không nằm trong argv).
FAKE_SECURITY_DENY: "add" thì ghi bị từ chối như người dùng bấm Deny; "all" thì cả đọc cũng bị từ chối; "khoa" thì mọi lệnh đáp mã 36
  «User interaction is not allowed.» như Keychain đang khoá (AC-502, E-K3).
FAKE_SECURITY_CHAM: số giây; mỗi lệnh nạp keychain TRƯỚC rồi mới ngủ, nên trả bản chụp cũ khi lệnh khác ghi xen giữa (AC-502, E-K5).
"""
import json
import os
import shlex
import sys
import time

VALUE_OPTS = {"-s", "-a", "-w", "-X", "-l", "-D", "-j", "-c", "-C", "-T", "-G", "-r"}


def parse(cmd: str, args: list[str]) -> tuple[dict, list[str]]:
    opts, rest, i = {}, [], 0
    while i < len(args):
        a = args[i]
        takes = a in VALUE_OPTS and not (cmd == "find-generic-password" and a == "-w")
        if takes and i + 1 < len(args):
            opts[a] = args[i + 1]
            i += 2
            continue
        if a.startswith("-"):
            opts[a] = True
        else:
            rest.append(a)
        i += 1
    return opts, rest


def store_path(rest: list[str]) -> str:
    return rest[-1] if rest else os.environ["FAKE_SECURITY_DB"]


def load(path: str) -> dict:
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def run(args: list[str]) -> int:
    if not args:
        return 2
    cmd, deny = args[0], os.environ.get("FAKE_SECURITY_DENY", "")
    opts, rest = parse(cmd, args[1:])
    key = f"{opts.get('-s', '')}/{opts.get('-a', '')}"
    if deny == "khoa":
        sys.stderr.write("security: User interaction is not allowed.\n")
        return 36
    path = store_path(rest)
    db = load(path)
    cham = float(os.environ.get("FAKE_SECURITY_CHAM") or 0)
    if cham > 0:
        time.sleep(cham)
    if cmd == "add-generic-password":
        if deny in ("add", "all"):
            sys.stderr.write("security: SecKeychainItemCreateFromContent: User canceled the operation.\n")
            return 128
        if key in db and not opts.get("-U"):
            sys.stderr.write("security: The specified item already exists in the keychain.\n")
            return 45
        db[key] = bytes.fromhex(opts["-X"]).decode("utf-8") if "-X" in opts else str(opts.get("-w", ""))
        with open(path, "w", encoding="utf-8") as f:
            json.dump(db, f)
        return 0
    if cmd == "find-generic-password":
        if deny == "all":
            sys.stderr.write("security: User canceled the operation.\n")
            return 128
        if key not in db:
            sys.stderr.write("security: SecKeychainSearchCopyNext: The specified item could not be found in the keychain.\n")
            return 44
        print(db[key] if opts.get("-w") else f'keychain: "{path}"')
        return 0
    if cmd == "delete-generic-password":
        if key not in db:
            return 44
        del db[key]
        with open(path, "w", encoding="utf-8") as f:
            json.dump(db, f)
        return 0
    return 1


def main() -> int:
    log = os.environ.get("FAKE_SECURITY_LOG")
    if log:
        with open(log, "a", encoding="utf-8") as f:
            f.write(json.dumps(sys.argv[1:]) + "\n")
    if sys.argv[1:2] == ["-i"]:
        for line in sys.stdin:
            if line.strip():
                run(shlex.split(line))  # như security -i: lệnh hỏng chỉ in lỗi, phiên vẫn thoát 0
        return 0
    return run(sys.argv[1:])


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""In một dòng một đơn vị. Đọc mã nguồn, không chạy gì. Thoát 1 nếu có đơn vị SAI. Chọn đơn vị: bat_bien.py AD-1."""
import base64
import re
import sys
from pathlib import Path
from nguon_cau import bridge_source  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

G = Path(__file__).resolve().parent.parent
read = lambda t: (G / t).read_text(encoding="utf8")


def ad1():
    """Cầu và mọi ttyd chỉ nghe loopback."""
    s = bridge_source()
    return bool(re.search(r'ThreadingHTTPServer\(\("127\.0\.0\.1", config\.PORT\)', s)) and '[TTYD, "-i", "127.0.0.1"' in s and "0.0.0.0" not in s


def ad2():
    """App nạp script bộ gõ vào mọi frame và bản dựng có chép tệp đó."""
    s = read("app/main.swift")
    b = read("build-app.sh")
    return 'forResource: "terminal_ime"' in s and 'forResource: "phim"' in s and s.count("forMainFrameOnly: false") >= 2 and "cp app/terminal_ime.js" in b and "app/phim.js" in b


def ad3():
    """Bản phát hành không có móc test: mọi chỗ đọc CFM_* nằm trong #if KIEM."""
    empty_flag = False
    for d in read("app/main.swift").splitlines():
        if d.strip().startswith("#if KIEM"):
            empty_flag = True
        elif d.strip().startswith("#endif"):
            empty_flag = False
        elif '"CFM_' in d and not empty_flag:
            return False
    return True


def ac37():
    """Cập nhật chỉ từ tệp do người dùng mở: có chữ ký, Sparkle ghim bản, không tự gọi mạng, khoá riêng không nằm trong repo."""
    s, b, p = read("app/main.swift"), read("build-app.sh"), read("phat-hanh.sh")
    lock = read("app/capnhat.pub").strip()
    return (
        len(base64.b64decode(lock)) == 32
        and "SUPublicEDKey" in b and "<key>SUEnableAutomaticChecks</key><false/>" in b and "<key>SUVerifyUpdateBeforeExtraction</key><true/>" in b
        and "SUFeedURL" not in b and "SUFeedURL" not in s
        and 'SP_SHA=1a856d2a9edb8e628de88121d7be04cf0e2167f8641650b78fca00b14244cf27' in b and "shasum -a 256" in b
        and "startingUpdater: false" in s and "('127.0.0.1',0)" in s and "checkForUpdatesInBackground" not in s
        and not (G / "app" / "capnhat-ed25519.key").exists() and "$HOME/.config/jig/capnhat-ed25519.key" in p
    )


def ac128():
    """Gói cầu giữ ranh giới (ADR-2, FR-215): config không import gói, màn SSH không import màn khác, mỗi module ≤ 800 dòng, devops_cau.py chỉ là vỏ.
    Ranh giới đủ của FR-215 (màn với màn, nguon/ui với man/, đường, CSS, JS) ở tests/ranh_gioi.py (make ranh-gioi)."""
    import ast
    ok = True
    for p in sorted([*(G / "cau").rglob("*.py"), *(G / "man").glob("*/cau/*.py"), *(G / "nguon").rglob("*.py")]):
        rel = p.relative_to(G).with_suffix("").parts
        cay = ast.parse(p.read_text(encoding="utf8"))
        ten = {a.name for n in ast.walk(cay) if isinstance(n, ast.ImportFrom) and n.module == "cau" for a in n.names}
        khac = {n.module for n in ast.walk(cay) if isinstance(n, ast.ImportFrom) and (n.module or "").startswith("man.") and not n.module.startswith("man.ssh.")}
        ok &= not (rel == ("cau", "config") and ten) and not (rel[:2] == ("man", "ssh") and khac) and (len(p.read_text(encoding="utf8").splitlines()) <= 800 or p.name == "goi_api.py")  # goi_api.py dời nguyên từ gốc (FR-215), chưa từng trong gói cầu; tách khi làm FR-214
    vo = ast.parse(read("devops_cau.py"))
    return ok and [n.name for n in vo.body if isinstance(n, (ast.FunctionDef, ast.ClassDef))] == ["_owners", "_Shell"]


def fr215_goi():
    """Bản dựng không mang module đã dời (FR-215): deploy.sh và phat-hanh.sh cùng gọi xoa-cu.sh trước khi dựng; xoa-cu.sh chỉ xoá đường không còn trong repo
    và phủ mọi module cau/*.py đã bỏ từ bản 1.22.2 (7eb3fa4) mà build-app.sh còn chép theo glob."""
    import shlex
    import subprocess
    x, d, p = read("xoa-cu.sh"), read("deploy.sh"), read("phat-hanh.sh")
    duong = [w for dong in x.replace("\\\n", " ").splitlines() if dong.startswith("rm ") for w in shlex.split(dong)[2:]]
    cu = subprocess.run(["git", "-C", str(G), "diff", "--name-only", "--diff-filter=DR", "-M", "7eb3fa4", "HEAD", "--", "cau/*.py"], capture_output=True, text=True)
    bo = {Path(t).relative_to("cfm-devops-console").as_posix() for t in cu.stdout.split()} if cu.returncode == 0 else set()
    bo = {t for t in bo if not (G / t).exists()}
    phu = lambda t: any(t == q or t.startswith(q + "/") for q in duong)  # bản chép không có .git thì bo rỗng: chỉ kiểm phần còn lại
    return (
        bool(duong) and not any((G / t).exists() for t in duong) and all(phu(t) for t in bo)
        and -1 < d.find("xoa-cu.sh") < d.find("build-app.sh --cai") and "rm -" not in d
        and 0 < p.find('"$D/xoa-cu.sh"') < p.find("zsh build-app.sh") and "rm -f cau/" not in p
    )


CASES = {"AD-1": ad1, "AD-2": ad2, "AD-3": ad3, "AC-37": ac37, "AC-128": ac128, "FR-215": fr215_goi}
selected = sys.argv[1:] or list(CASES)
wrong = 0
for k in selected:
    ok = CASES[k]()
    wrong += not ok
    print(f"{k} {'OK' if ok else 'SAI'} {CASES[k].__doc__}")
sys.exit(1 if wrong else 0)

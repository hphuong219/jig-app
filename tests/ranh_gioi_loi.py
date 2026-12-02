"""FR-215, AC-313 (make loi-ranh-gioi): cài lỗi cố ý vào bản chép của mã, mỗi lần một lỗi; tests/ranh_gioi.py phải đỏ đúng câu.
Lỗi cuối là `throw` khi dựng màn Argo: test node của màn Argo phải đỏ, test của Waiting, Jenkins, GitLab, Secrets vẫn xanh (lỗi một màn không lan sang màn khác).
Chạy được trên .203: không mạng, bản chép ở thư mục tạm, xoá khi xong.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
SKIP = shutil.ignore_patterns(".git", "node_modules", "docs", ".shield", ".sas-jig", ".bmv", "build", "__pycache__", "spike", "*.png", "*.log")


def append(f: str, text: str):
    return ("append", f, text)


def after(f: str, anchor: str, text: str):
    return ("after", f, anchor, text)


# (tên, sửa, câu ranh_gioi.py phải in)
LOI = [
    ("man/cho import man/jenkins", append("man/cho/cau/waiting.py", "\nfrom man.jenkins.cau import jenkins  # lỗi cố ý\n"), "màn cho nạp mã của màn jenkins"),
    ("man/cho gọi JIG.jenkins", append("man/cho/trang/cho.js", "\nJIG.jenkins.bang();\n"), "màn cho gọi JIG.jenkins"),
    ("trang màn Git nạp tệp của màn Argo", append("man/git/trang/git.html", '\n<script src="/man/argo/trang/argo.js"></script>\n'), "màn git nạp tệp của màn argo"),
    ("nguon/ import man/", append("nguon/jenkins/client.py", "\nimport man.cho.cau  # lỗi cố ý\n"), "nguon/ không được nạp mã của man/"),
    ("ui/ nạp tệp của man/", append("ui/chung.js", "\nfetch('/man/ssh/trang/ssh.css');\n"), "ui/ không được nạp tệp của man/"),
    ("CSS màn Secrets không tiền tố", append("man/secret/trang/secret.css", "\n.nut-moi { color: red; }\n"), "selector CSS không mang tiền tố .sm-: .nut-moi"),
    ("CSS trong <style> của Setup không tiền tố", after("man/setup/trang/setup.html", "<style>", "\nh9 { margin: 0; }\n"), "selector CSS không mang tiền tố .st-: h9"),
    ("JS màn Argo thêm tên toàn cục", append("man/argo/trang/argo.js", "\nglobalThis.hamMoiCoY = () => {};\n"), "tên toàn cục khác JIG: hamMoiCoY"),  # argo.js là ES module (FR-169): khai ở cột 0 không toàn cục
    ("JS màn Waiting gắn window.X", append("man/cho/trang/cho.js", "\nwindow.choMoi = 1;\n"), "tên toàn cục khác JIG: choMoi"),
    ("đường khai trong server.py", append("cau/server.py", '\nEXTRA = {("GET", "/jenkins/moi"): None}\n'), "cau/server.py"),
    ("hai màn cùng đường", after("man/git/cau/__init__.py", "ROUTES = {", '\n    ("GET", "/bang"): lambda h, q: None,'), "is declared by both jenkins and git"),
    ("đường không có trong bảng phạm vi", after("man/api/cau/__init__.py", "ROUTES = {", '\n    ("GET", "/api/moi-co-y"): lambda h, q: None,'), "has no scope in its SCOPE table"),
    ("lõi khai đường mang tiền tố của màn", after("cau/core.py", "ROUTES = {", '\n    ("GET", "/argo/moi-co-y"): lambda h, q: None,'), "cau/core.py khai /argo/moi-co-y"),
    ("test mới không thuộc danh sách nào", ("new", "tests/moi_co_y.test.cjs", "require('node:test');\n"), "tests/moi_co_y.test.cjs: make check chạy mà không thuộc"),
    ("danh sách nêu tệp không có", append("man/git/tests/TESTS", "\ntests/khong_co.py\n"), "không có tệp tests/khong_co.py"),
    ("nợ đã gỡ mà còn trong tệp nợ", ("sub", "man/jenkins/trang/jenkins.js", r"\b(window\.)jigBuildDo\b", r"\1jigBuildDoMoi"), "nợ global đã gỡ khỏi mã"),  # Waiting Midnight hết nợ; Jenkins còn window.jigBuildDo
]


def apply(root: Path, fix) -> None:
    kind, f = fix[0], root / fix[1]
    if kind == "append":
        f.write_text(f.read_text(encoding="utf-8") + fix[2], encoding="utf-8")
    elif kind == "after":
        t = f.read_text(encoding="utf-8")
        assert fix[2] in t, f"không thấy {fix[2]!r} trong {fix[1]}"
        f.write_text(t.replace(fix[2], fix[2] + fix[3], 1), encoding="utf-8")
    elif kind == "new":
        f.write_text(fix[2], encoding="utf-8")
    elif kind == "sub":
        t = f.read_text(encoding="utf-8")
        n = re.sub(fix[2], fix[3], t, count=1, flags=re.M)
        assert n != t, f"không thấy {fix[2]!r} trong {fix[1]}"
        f.write_text(n, encoding="utf-8")


def ranh_gioi(root: Path) -> tuple[int, str]:
    r = subprocess.run([sys.executable, str(root / "tests" / "ranh_gioi.py")], cwd=root, capture_output=True, text=True,
                       env={**os.environ, "GOC": str(root), "PYTHONDONTWRITEBYTECODE": "1"}, timeout=120)
    return r.returncode, r.stdout + r.stderr


def node_lists(root: Path, screen: str) -> list[str]:
    lines = (root / "man" / screen / "tests" / "TESTS").read_text(encoding="utf-8").splitlines()
    return [x.split("#", 1)[0].strip() for x in lines if x.split("#", 1)[0].strip().endswith(".test.cjs")]


def node(root: Path, files: list[str]) -> int:
    return subprocess.run(["node", "--test", *files], cwd=root, capture_output=True, text=True, timeout=600).returncode


MA = "AC-313"  # đơn vị chấm trong .shield/units.toml (FR-215)


def main() -> int:
    hong = 0
    with tempfile.TemporaryDirectory(prefix="jig-ranh-gioi-") as tmp:
        base = Path(tmp) / "goc"
        shutil.copytree(G, base, ignore=SKIP)
        # test node của các màn đọc PRD Midnight (prd.md §9, kiem-ke/<màn>.md, prototype/screens/<màn>.js): chép riêng thư mục này dù SKIP bỏ docs
        proto = Path("docs/prds/prd-jig-midnight-prototype-2026-11-30")
        if (G / proto).is_dir():
            shutil.copytree(G / proto, base / proto, ignore=SKIP)
        rc, out = ranh_gioi(base)
        if rc:
            print("✗ bản chép chưa cài lỗi đã đỏ:\n" + out)
            return 1
        for ten, fix, cau in LOI:
            work = Path(tmp) / "loi"
            shutil.rmtree(work, ignore_errors=True)
            shutil.copytree(base, work)
            apply(work, fix)
            rc, out = ranh_gioi(work)
            ok = rc != 0 and cau in out
            hong += not ok
            print(f"{'✓' if ok else '✗'} {ten}: " + ("bắt được" if ok else f"KHÔNG bắt được (exit {rc}), cần câu {cau!r}\n{out[-1500:]}"))
        # throw khi dựng màn Argo: chỉ màn Argo đỏ
        work = Path(tmp) / "loi"
        shutil.rmtree(work, ignore_errors=True)
        shutil.copytree(base, work)
        # argo.js Midnight là ES module (FR-169), không còn __CHUNG__: throw ngay sau dòng import của ui/jig.js
        apply(work, after("man/argo/trang/argo.js", "from '/ui/jig.js';\n", "throw new Error('lỗi cố ý khi dựng màn Argo');\n"))
        argo = set(node_lists(work, "argo"))  # test chung của Argo với màn khác (gop_git_argo: Git và Argo) thuộc cả hai, không tính
        rc_argo = node(work, sorted(argo))
        print(f"{'✓' if rc_argo else '✗'} throw khi dựng màn Argo: test của màn Argo " + ("đỏ" if rc_argo else "KHÔNG đỏ"))
        hong += not rc_argo
        khac = 0
        for s in ("cho", "jenkins", "git", "secret", "ssh", "api", "setup"):
            own = [f for f in node_lists(work, s) if f not in argo]
            if not own:
                print(f"–   màn {s}: không có test node riêng ngoài test chung với Argo")
                continue
            rc = node(work, own)
            khac += 1
            print(f"{'✓' if rc == 0 else '✗'}   test node của màn {s} vẫn xanh khi màn Argo hỏng ({len(own)} tệp)" + ("" if rc == 0 else " (KHÔNG)"))
            hong += rc != 0
    total = len(LOI) + 1 + khac
    print(f"\n{MA} loi-ranh-gioi: {total - hong}/{total} lỗi cố ý được bắt đúng chỗ")
    return 1 if hong else 0


if __name__ == "__main__":
    sys.exit(main())

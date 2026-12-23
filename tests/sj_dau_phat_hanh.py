#!/usr/bin/env python3
"""AC-736: cổng `sj_dau.py phat-hanh` đòi biên bản e2e của đơn vị khi tệp nguồn trong scope đổi sau mốc phát hành,
dù không commit nào nhắc mã đơn vị.

Chạy thì đảm bảo: sửa một tệp nguồn (vd nguon/aws/sm_boto.py) trong commit không nhắc AC-732 thì cổng phát hành vẫn
đỏ cho tới khi e2e của AC-732 có biên bản khớp mã; không chạy thì phát hành được với e2e chưa đo trên mã đã đổi.

Repo thử trong thư mục tạm (git thật, sj_dau.py chạy như CLI với --goc). Biên bản giao/e2e ghi bằng chính mac.ghi và
mac.chup_ma (không qua Mac), nên mã thoát của cổng chỉ còn phụ thuộc phần e2e. Commit trong repo thử không nhắc mã đơn
vị nào (trừ ca 5), nên không có bước xanh/check của đơn vị nhắc làm đỏ cổng.

1. Sau mốc chỉ đổi docs/ và man/x/tests/ (scope của AC-901, AC-902): cổng xanh, không đòi e2e (giữ hành vi cũ).
2. Commit đổi nguon/aws/sm_boto.py, không nhắc mã: cổng đỏ, đòi e2e AC-901 (scope đúng tệp) và AC-904 (scope nguon/**);
   không đòi AC-903 (scope có tệp nhưng không có e2e) hay AC-902 (scope chỉ docs/tests).
3. Ghi biên bản e2e xanh khớp mã cho cả hai kịch bản: cổng xanh.
4. Đổi sm_boto.py lần nữa (biên bản cũ hết khớp): cổng đỏ lại.
5. Commit nhắc AC-901: đơn vị đi đường đủ bước như cũ, không bị xét thêm lần nữa ở phần scope (một dòng ✗ cho AC-901).
Tầng: check. Vài giây.
"""

import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
UNIT = "AC-736"
SJ = G / ".sas-jig" / "sword" / "sj_dau.py"
sys.path.insert(0, str(G / ".sas-jig" / "shield"))
import mac  # noqa: E402

broken = []


def check(name: str, correct: bool, more: object = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{UNIT} {name}" + (f"  ({str(more)[:600]})" if more != "" and not correct else ""))
    if not correct:
        broken.append(name)


UNITS = '''
[[unit]]
id = "AC-901"
type = "AC"
title = "đơn vị có e2e, scope một tệp nguồn"
scope = ["nguon/aws/sm_boto.py", "man/x/tests/**", "docs/p/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-901 man/x/tests/t.py"
falsifier = "x"

[[unit]]
id = "AC-902"
type = "AC"
title = "đơn vị có e2e, scope chỉ docs/tests"
scope = ["man/x/tests/**", "docs/p/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-902 man/x/tests/t.py"
falsifier = "x"

[[unit]]
id = "AC-903"
type = "AC"
title = "đơn vị không có e2e, scope chạm tệp nguồn"
scope = ["nguon/aws/sm_boto.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-903 man/x/tests/t.py"
falsifier = "x"

[[unit]]
id = "AC-904"
type = "AC"
title = "đơn vị có e2e, scope glob thư mục"
scope = ["nguon/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-904 man/x/tests/t.py"
falsifier = "x"
'''

TEP = {
    "build-app.sh": 'C=build/Jig.app/Contents\ncp nguon/aws/sm_boto.py "$C/Resources/nguon/aws/"\n',
    "app/main.swift": "// app\n",
    ".shield/units.toml": UNITS,
    "nguon/aws/sm_boto.py": "X = 1\n",
    "man/x/tests/t.py": "# AC-901 AC-902 AC-903 AC-904\n",
    "docs/p/a.md": "# p\n",
    "tests/e2e_x_mac.sh": "# e2e AC-901 AC-902\necho ok\n",
    "tests/e2e_z_mac.sh": "# e2e AC-904\necho ok\n",
}


def git(goc: Path, *a: str) -> str:
    r = subprocess.run(["git", "-C", str(goc), *a], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr
    return r.stdout


def viet(goc: Path, rel: str, chu: str) -> None:
    (goc / rel).parent.mkdir(parents=True, exist_ok=True)
    (goc / rel).write_text(chu, encoding="utf-8")


def commit_(goc: Path, msg: str) -> None:
    git(goc, "add", "-A", "--", ".", ":!.shield/sas-jig")
    git(goc, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", msg)


def bien_ban(goc: Path, loai: str, tep: str = "", exit_: int = 0) -> None:
    f = goc / tep if tep else None
    mac.ghi(goc, {"loai": loai, **({"tep": tep} if tep else {}), **mac.chup_ma(goc, f), "exit": exit_,
                  "so_tep": len(mac.tep_giao(goc)), "luc": time.strftime("%Y-%m-%dT%H:%M:%S%z")})


def cong(goc: Path) -> tuple[int, list[str]]:
    """Chạy cổng như người dùng; giao toàn app ghi lại ngay trước để nó luôn xanh."""
    bien_ban(goc, "giao")
    r = subprocess.run([sys.executable, str(SJ), "phat-hanh", "--khong-chay", "--goc", str(goc)],
                       capture_output=True, text=True, timeout=120)
    dong = (r.stdout + r.stderr).splitlines()
    return (-1 if any(d.startswith("Traceback") for d in dong) else r.returncode), dong


def doi(dong: list[str], ma: str) -> list[str]:
    """Dòng ✗ nêu mã: cổng đang đòi đơn vị này."""
    return [d for d in dong if d.lstrip().startswith("✗") and ma in d.split()]


with tempfile.TemporaryDirectory(prefix="sj736-") as t:
    goc = Path(t)
    git(goc, "init", "-q")
    for rel, chu in TEP.items():
        viet(goc, rel, chu)
    (goc / "build-app.sh").chmod(0o755)
    commit_(goc, "X-1: phát hành Jig 1.0.0 — mốc")

    viet(goc, "docs/p/a.md", "# p sửa\n")
    viet(goc, "man/x/tests/t.py", "# AC-901 AC-902 AC-903 AC-904 sửa\n")
    commit_(goc, "sửa tài liệu và test, không nhắc mã")
    rc, dong = cong(goc)
    check("1. chỉ docs/tests trong scope đổi: cổng xanh, không đòi e2e", rc == 0 and not any(doi(dong, m) for m in ("AC-901", "AC-902")), dong)

    viet(goc, "nguon/aws/sm_boto.py", "X = 2\n")
    commit_(goc, "sửa boto, không nhắc mã")
    rc, dong = cong(goc)
    check("2. nguồn trong scope đổi, commit không nhắc mã: cổng đỏ", rc == 1, (rc, dong))
    check("2. đòi e2e AC-901 (scope đúng tệp), lý do chưa chạy", any("chưa chạy" in d for d in doi(dong, "AC-901")), dong)
    check("2. đòi e2e AC-904 (scope nguon/**)", bool(doi(dong, "AC-904")), dong)
    check("2. không đòi AC-903 (không có e2e) và AC-902 (scope chỉ docs/tests)", not doi(dong, "AC-903") and not doi(dong, "AC-902"), dong)

    bien_ban(goc, "e2e", "tests/e2e_x_mac.sh")
    bien_ban(goc, "e2e", "tests/e2e_z_mac.sh")
    rc, dong = cong(goc)
    check("3. biên bản e2e xanh khớp mã: cổng xanh", rc == 0 and not doi(dong, "AC-901") and not doi(dong, "AC-904"), (rc, dong))

    time.sleep(1.1)  # biên bản đặt tên theo giây
    viet(goc, "nguon/aws/sm_boto.py", "X = 3\n")
    commit_(goc, "sửa boto lần nữa")
    rc, dong = cong(goc)
    check("4. nguồn đổi sau biên bản e2e: cổng đỏ lại, đòi AC-901", rc == 1 and bool(doi(dong, "AC-901")), (rc, dong))

    viet(goc, "nguon/aws/sm_boto.py", "X = 4\n")
    commit_(goc, "AC-901: sửa boto có nhắc mã")
    rc, dong = cong(goc)
    check("5. đơn vị được nhắc: xét đủ bước một lần, không lặp ở phần scope", rc == 1 and len(doi(dong, "AC-901")) == 1
          and any("bắt buộc" in d for d in doi(dong, "AC-901")), dong)

if broken:
    print(f"{UNIT}: {len(broken)} HONG")
    sys.exit(1)
print(f"{UNIT}: ok")

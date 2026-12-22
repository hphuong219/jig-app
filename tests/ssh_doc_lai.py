#!/usr/bin/env python3
"""AC-301 (FR-208): Explorer đọc lại các thư mục đang mở bằng MỘT lệnh ssh mỗi lượt, tối đa 20 thư mục (SM-M8). Lệnh chạy thật bằng sh và ls
trong thư mục tạm, không cần host (cùng cách tests/ssh_cay.py); đếm số lần gọi ssh_remote. Kèm AC-298 phần cầu của Add host (~/.ssh/jig_hosts)."""
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
TMP = Path(tempfile.mkdtemp(prefix="jdl")).resolve()
os.environ["CAU_SSH_DK"] = str(TMP / "dk")  # không ghi ~/.config/fa-cau/ssh thật
os.environ["CAU_SSH_CONFIG"] = str(TMP / "ssh" / "config")  # không đụng ~/.ssh/config thật
from cau import activity, config  # noqa: E402  không qua devops_cau: test chỉ cần màn SSH
from man.ssh.cau import ROUTES, add_host, files, machines, remote_run  # noqa: E402
from nguon.ssh import ls as L  # noqa: E402

broken_set = []


def check(code: str, name: str, correct: bool) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}")
    if not correct:
        broken_set.append(code)


home = TMP / "home"
calls = []


def remote_real(host, command, stdin_data=b"", limit=25):
    """Thay ssh_xa: sh chạy tại chỗ với HOME là thư mục tạm, cùng đường đọc kết quả như ssh thật."""
    calls.append(command)
    r = subprocess.run(["sh", "-c", f"cd; printf '\\n{config.SSH_HOOK}\\n'; {command}"], input=stdin_data, capture_output=True, timeout=limit, env={**os.environ, "HOME": str(home)}, cwd=home)
    return remote_run.ssh_read(r.returncode, r.stdout, r.stderr)


remote_run.ssh_remote = remote_real
activity.log_event = lambda *a: None

try:
    # ---------- AC-301: một lệnh mỗi lượt ----------
    dirs = []
    for i in range(18):
        d = home / "viec" / f"d{i}"
        d.mkdir(parents=True)
        (d / f"tep{i}.txt").write_bytes(b"x" * i)
        dirs.append(str(d))
    odd = home / "thư mục có dấu cách"
    odd.mkdir()
    (odd / "a\nb").write_text("xuống dòng")
    (odd / "-dash").write_text("")
    (odd / "việt.md").write_text("chữ")
    (odd / "con").mkdir()
    paths = [*dirs[:17], "~/thư mục có dấu cách", "viec/d17", str(home / "khong-co")]
    calls.clear()
    r = files.ssh_dirs("h", paths)
    check("AC-301", "20 thư mục mở: đúng MỘT lệnh ssh", len(calls) == 1)
    check("AC-301", "trả đủ 20 mục, đúng thứ tự hỏi", [x["duong"] for x in r.get("ds", [])] == paths)
    check("AC-301", "home của Host đi kèm", r.get("nha") == str(home))
    by = {x["duong"]: x for x in r["ds"]}
    check("AC-301", "thư mục không còn: mat, không làm hỏng các thư mục khác", by[str(home / "khong-co")] == {"duong": str(home / "khong-co"), "mat": True} and by[dirs[3]]["ds"][0]["ten"] == "tep3.txt")
    x = by["~/thư mục có dấu cách"]
    names = [i["ten"] for i in x["ds"]]
    check("AC-301", "đường ~/ tính từ home, pwd thật đi kèm", x["that"] == str(odd))
    check("AC-301", "tên có xuống dòng, gạch đầu, chữ Việt giải mã đúng; thư mục trước", names == ["con", "-dash", "a\nb", "việt.md"] and x["ds"][0]["thu_muc"])
    check("AC-301", "đường tương đối tính từ home", by["viec/d17"]["ds"][0]["ten"] == "tep17.txt" and by["viec/d17"]["that"] == dirs[17])
    t = by[dirs[5]]["ds"][0]
    check("AC-301", "cỡ byte và giờ sửa (giây epoch khi ls cho) để trang thấy tệp lớn lên, tệp bị đổi", t["co"] == 5 and isinstance(t["luc"], int) and abs(t["luc"] - time.time()) < 600)

    calls.clear()
    check("AC-301", "21 thư mục: từ chối cả lượt, không chạy lệnh nào", "loi" in files.ssh_dirs("h", [f"/x{i}" for i in range(21)]) and not calls)
    r = files.ssh_dirs("h", [dirs[0], dirs[0], dirs[1]])
    check("AC-301", "đường lặp gộp lại, vẫn một lệnh", len(calls) == 1 and [x["duong"] for x in r["ds"]] == [dirs[0], dirs[1]])
    calls.clear()
    for bad in ([], None, "abc", ["a\nb"], ["x\0"], [3], ["a" * 1025]):
        check("AC-301", f"đầu vào hỏng bị từ chối: {str(bad)[:16]!r}", "loi" in files.ssh_dirs("h", bad))
    check("AC-301", "đầu vào hỏng không chạy lệnh ssh nào", not calls)
    inj = home / "a'; touch PWNED; '"
    inj.mkdir()
    r = files.ssh_dirs("h", [str(inj), "$(touch PWNED2)", "`touch PWNED3`"])
    check("AC-301", "tên thư mục có nháy, $(…), `…` không chạy được lệnh", not any((home / f).exists() for f in ("PWNED", "PWNED2", "PWNED3")) and r["ds"][0].get("that") == str(inj) and r["ds"][1].get("mat"))

    # Title hàng thư mục của prototype `<tên> · <n> items`: cùng lệnh đếm mục của thư mục con (kể cả tệp ẩn), thư mục không đọc được không có số
    cnt = home / "dem"
    (cnt / "ba" / "sau").mkdir(parents=True)
    (cnt / "ba" / "x.txt").touch()
    (cnt / "ba" / ".an").touch()
    (cnt / "rong").mkdir()
    (cnt / ".kin" / "y").mkdir(parents=True)
    (cnt / "khoa" / "z").mkdir(parents=True)
    (cnt / "tep.txt").touch()
    os.symlink(cnt / "ba", cnt / "lien-ket")
    (cnt / "khoa").chmod(0)
    calls.clear()
    r = files.ssh_dirs("h", [str(cnt)])
    so = {i["ten"]: i.get("so") for i in r["ds"][0]["ds"]}
    (cnt / "khoa").chmod(0o755)
    check("AC-301", "số mục thư mục con đếm cùng một lệnh ssh: kể cả tệp ẩn, thư mục rỗng là 0, liên kết tới thư mục đếm như thư mục",
          len(calls) == 1 and so["ba"] == 3 and so["rong"] == 0 and so[".kin"] == 1 and so["lien-ket"] == 3)
    check("AC-301", "thư mục không đọc được và tệp không có số mục", so.get("khoa") is None and so.get("tep.txt") is None and "so" not in [i for i in r["ds"][0]["ds"] if i["ten"] == "tep.txt"][0])
    check("AC-301", "phần đếm bị cắt (+): bỏ hết số, không đoán", L.parse_counts("3/a\n+\n") is None and L.parse_counts("3/a\n!b/\n") == ({"a": 3}, {"b"}))

    big = home / "lon"
    big.mkdir()
    for i in range(L.MAX_ITEMS + 5):
        (big / f"f{i:05d}").touch()
    r = files.ssh_dirs("h", [str(big)])
    check("AC-301", "cắt 2 000 mục như 1.22 (M-S10), báo cat", len(r["ds"][0]["ds"]) == L.MAX_ITEMS and r["ds"][0]["cat"] is True and r["ds"][0]["tran"] == L.MAX_ITEMS)

    # Host chậm hay đứt: lỗi của lượt trả nguyên, trang giữ danh sách cũ
    remote_run.ssh_remote = lambda h, c, *a, **k: (calls.append(c), (None, "The Host did not answer within 25 s."))[1]
    calls.clear()
    r = files.ssh_dirs("h", dirs)
    check("AC-301", "host chậm: một lệnh, trả loi của lệnh đó", len(calls) == 1 and r == {"loi": "The Host did not answer within 25 s."})
    remote_run.ssh_remote = remote_real

    # Khuôn ls của BSD (macOS host) và GNU long-iso vẫn đọc được
    bsd = "\n".join(["total 8", "drwxr-xr-x  3 u  staff   96 1732950000 con/", "-rw-r--r--  1 u  staff  12 Nov 30 08:25 a\\ b.txt", "-rw-r--r-- 1 u g 3 2026-11-30 08:25 c.txt"])
    p = L.parse_ls(bsd)
    check("AC-301", "BSD giây epoch, BSD ngày tháng, GNU long-iso", [(i["ten"], i["luc"]) for i in p] == [("con", 1732950000), ("a b.txt", "Nov 30 08:25"), ("c.txt", "2026-11-30 08:25")])
    check("AC-301", "files.parse_ls và nguon.ssh.ls.parse_ls là một (finder, test cũ dùng tên cũ)", files.parse_ls is L.parse_ls and files.natural_path is L.natural_path)
    check("AC-301", "cầu khai POST /ssh/thu-muc-nhieu", ("POST", "/ssh/thu-muc-nhieu") in ROUTES)

    # ---------- AC-298: Add host ghi ~/.ssh/jig_hosts ----------
    sshd = TMP / "ssh"
    sshd.mkdir()
    cfg = sshd / "config"
    cfg.write_text("Host sit-api\n  HostName 10.0.0.5\n")
    check("AC-298", "env chưa có bastion: hỏi bastion, chưa ghi gì", add_host.ssh_add_host("10.0.1.7", "uat") == {"can_bastion": True} and not (sshd / "jig_hosts").exists())
    r = add_host.ssh_add_host("10.0.1.7", "UAT", "bastion-uat")
    check("AC-298", "~/.ssh/config chưa Include: hỏi, chưa ghi gì", r.get("can_include") is True and r.get("tep") and not (sshd / "jig_hosts").exists() and cfg.read_text().startswith("Host sit-api"))
    r = add_host.ssh_add_host("10.0.1.7", "UAT", "bastion-uat", include=True)
    text = (sshd / "jig_hosts").read_text()
    check("AC-298", "đồng ý: thêm khối Host có ProxyJump bastion", r == {"ok": True, "ten": "10.0.1.7"} and "Host 10.0.1.7\n  HostName 10.0.1.7\n  ProxyJump bastion-uat\n" in text and "# jig env=UAT" in text)
    check("AC-298", "Include đứng đầu ~/.ssh/config, một lần, khối cũ giữ nguyên", cfg.read_text().splitlines()[0].startswith("Include ") and cfg.read_text().count("Include") == 1 and "Host sit-api\n  HostName 10.0.0.5" in cfg.read_text())
    check("AC-298", "tệp chỉ chủ đọc được (0600)", stat.S_IMODE((sshd / "jig_hosts").stat().st_mode) == 0o600)
    check("AC-298", "danh sách host đọc qua Include thấy host mới", "10.0.1.7" in [m["ten"] for m in machines.ssh_machine()])
    check("AC-298", "host trùng tên bị từ chối", "loi" in add_host.ssh_add_host("10.0.1.7", "UAT") and "loi" in add_host.ssh_add_host("SIT-API", "SIT", "b"))
    r = add_host.ssh_add_host("uat-worker", "UAT")
    check("AC-298", "bastion của env được nhớ; Include không thêm lần hai", r.get("ok") and cfg.read_text().count("Include") == 1 and (sshd / "jig_hosts").read_text().count("ProxyJump bastion-uat") == 2)
    info = add_host.ssh_hosts_info()
    check("AC-298", "GET /ssh/them-host: env theo host, bastion theo env, đã Include", info["env"] == {"10.0.1.7": "UAT", "uat-worker": "UAT"} and info["bastion"] == {"UAT": "bastion-uat"} and info["include"] is True)
    for bad in (("-oProxyCommand=x", "UAT", "b"), ("a b", "UAT", "b"), ("ok", "", "b"), ("ok2", "UAT", "-oProxyCommand=sh"), ("ok3", "UAT", "b c")):
        check("AC-298", f"giá trị hỏng bị từ chối: {bad!r}", "loi" in add_host.ssh_add_host(*bad))
    check("AC-298", "cầu khai GET, POST /ssh/them-host", ("GET", "/ssh/them-host") in ROUTES and ("POST", "/ssh/them-host") in ROUTES)
finally:
    shutil.rmtree(TMP, ignore_errors=True)

print(f"\n{'HONG: ' + ', '.join(sorted(set(broken_set))) if broken_set else 'xanh'}")
sys.exit(1 if broken_set else 0)

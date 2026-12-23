#!/usr/bin/env python3
"""Tạo, đổi tên, xoá chạy thật bằng sh trong thư mục tạm, không cần host. Chạy được cả trên Linux và macOS: `stat`, `mv`, `mkdir` hai bên khác nhau.
ssh chạy lệnh bằng shell đăng nhập của Host, nên CAY_SH=zsh hay bash thử được các shell đó."""
import atexit
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
from nguon_cau import bridge_source  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["CAU_SSH_DK"] = tempfile.mkdtemp(prefix="jdk")  # không ghi ~/.config/fa-cau/ssh thật; socket cần đường ngắn
atexit.register(shutil.rmtree, os.environ["CAU_SSH_DK"], True)
import devops_cau as C  # noqa: E402
C.HOST_KEEP = False  # tệp này kiểm tab là shell thường (Host không có tmux). Phiên tmux trên Host (AC-114) kiểm ở tests/ssh_giu.py

broken_set = []


def check(code: str, name: str, correct: bool) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}")
    if not correct:
        broken_set.append(code)


home_dir = Path(tempfile.mkdtemp(prefix="jig-cay-")).resolve()
d = home_dir / "viec"


def remote_real(host, command, stdin_data=b"", limit=25):
    """Thay ssh_xa: cùng đường đọc kết quả, nhưng sh chạy tại chỗ với HOME là thư mục tạm."""
    r = subprocess.run([os.environ.get("CAY_SH", "sh"), "-c", f"cd; printf '\\n{C.SSH_HOOK}\\n'; {command}"], input=stdin_data, capture_output=True, timeout=limit, env={**os.environ, "HOME": str(home_dir)}, cwd=home_dir)
    return C.ssh_read(r.returncode, r.stdout, r.stderr)


C.ssh_remote = remote_real
C.log_event = lambda *a: None  # .203 không có thư mục log của Mac


def new():
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)


def delete(p):
    r = C.ssh_delete_ask("h", str(p))
    return r if "loi" in r else {**r, "kq": C.ssh_delete("h", r["ma"])}


def has(p) -> bool:
    return os.path.lexists(p)


try:
    # AC-39 tạo
    new()
    r = C.ssh_create("h", str(d), "a.txt", "tep")
    check("AC-39", "tạo tệp rỗng và trả đường dẫn đầy đủ", r == {"ok": True, "duong": str(d / "a.txt")} and (d / "a.txt").read_bytes() == b"")
    r = C.ssh_create("h", str(d), "thu", "thu_muc")
    check("AC-39", "tạo thư mục", r.get("ok") and (d / "thu").is_dir())
    (d / "a.txt").write_text("giu")
    check("AC-39", "tệp đã có không bị ghi đè khi tạo tệp", C.ssh_create("h", str(d), "a.txt", "tep") == {"ton_tai": True} and (d / "a.txt").read_text() == "giu")
    check("AC-39", "tệp đã có không bị thay khi tạo thư mục", C.ssh_create("h", str(d), "a.txt", "thu_muc") == {"ton_tai": True} and (d / "a.txt").read_text() == "giu")
    check("AC-39", "thư mục đã có thì báo trùng", C.ssh_create("h", str(d), "thu", "thu_muc") == {"ton_tai": True} and C.ssh_create("h", str(d), "thu", "tep") == {"ton_tai": True})
    (d / "gay").symlink_to(d / "khong-co")
    check("AC-39", "symlink gãy tính là đã có, không tạo xuyên qua nó", C.ssh_create("h", str(d), "gay", "tep") == {"ton_tai": True} and not has(d / "khong-co"))
    r = C.ssh_create("h", str(d / "mat"), "x", "tep")
    check("AC-39", "thư mục cha đã mất thì nói rõ", r.get("loi") == "This folder no longer exists on the Host.")
    lock = d / "khoa"
    lock.mkdir()
    lock.chmod(0o555)
    r = C.ssh_create("h", str(lock), "x", "tep")
    check("AC-39", "không có quyền thì báo câu dễ đọc", r.get("loi") == "You do not have permission to change this folder." and not has(lock / "x"))
    lock.chmod(0o755)
    for name in ("", ".", "..", "a/b", "a\nb", "a\rb", "a\tb", "a\0b", "x" * 256, "é" * 128):
        check("AC-39", f"tên không dùng được bị từ chối: {name[:12]!r}", "loi" in C.ssh_create("h", str(d), name, "tep"))
    check("AC-39", "tên vừa đủ 255 byte vẫn được", C.ssh_create("h", str(d), "x" * 255, "tep").get("ok") is True)
    check("AC-39", "kiểu lạ bị từ chối", "loi" in C.ssh_create("h", str(d), "k", "lien_ket") and not has(d / "k"))
    check("AC-39", "thư mục cha phải là đường tuyệt đối đã chuẩn", all("loi" in C.ssh_create("h", c, "k", "tep") for c in ("", "viec", f"{d}/../viec", f"{d}//x")))

    # AC-40 đổi tên
    new()
    (d / "a").write_text("A")
    (d / "b").write_text("B")
    (d / "thu").mkdir()
    r = C.ssh_rename("h", str(d / "a"), "c")
    check("AC-40", "đổi tên tệp", r == {"ok": True, "duong": str(d / "c")} and (d / "c").read_text() == "A" and not has(d / "a"))
    check("AC-40", "tên đã có là tệp thì không ghi đè", C.ssh_rename("h", str(d / "c"), "b") == {"ton_tai": True} and (d / "b").read_text() == "B" and (d / "c").read_text() == "A")
    check("AC-40", "tên đã có là thư mục thì không chui vào trong", C.ssh_rename("h", str(d / "c"), "thu") == {"ton_tai": True} and has(d / "c") and not list((d / "thu").iterdir()))
    (d / "thu" / "t.txt").write_text("T")
    r = C.ssh_rename("h", str(d / "thu"), "thu2")
    check("AC-40", "đổi tên thư mục giữ nội dung", r.get("ok") and (d / "thu2" / "t.txt").read_text() == "T")
    (d / "lk").symlink_to(d / "thu2")
    r = C.ssh_rename("h", str(d / "lk"), "lk2")
    check("AC-40", "đổi tên symlink chỉ đổi link", r.get("ok") and (d / "lk2").is_symlink() and (d / "thu2").is_dir())
    check("AC-40", "tệp nguồn đã mất thì nói rõ", C.ssh_rename("h", str(d / "khong"), "x").get("loi") == "This item no longer exists on the Host.")
    check("AC-40", "giữ nguyên tên thì không làm gì", C.ssh_rename("h", str(d / "c"), "c") == {"ok": True, "duong": str(d / "c")})
    (d / "Hoa").write_text("H")
    r = C.ssh_rename("h", str(d / "Hoa"), "hoa")
    check("AC-40", "đổi đúng chữ hoa thường, cả trên đĩa không phân biệt", r.get("ok") and "hoa" in os.listdir(d) and "Hoa" not in os.listdir(d))
    (d / "khoa").mkdir()
    (d / "khoa" / "x").write_text("X")
    (d / "khoa").chmod(0o555)
    r = C.ssh_rename("h", str(d / "khoa" / "x"), "y")
    check("AC-40", "không có quyền thì báo câu dễ đọc", r.get("loi") == "You do not have permission to change this folder." and has(d / "khoa" / "x"))
    (d / "khoa").chmod(0o755)
    C.ssh_just_sent[("h", str(d / "thu2" / "t.txt"))] = "1 1"
    C.ssh_just_sent[("h", str(d / "thu22"))] = "2 2"
    C.ssh_rename("h", str(d / "thu2"), "thu3")
    check("AC-40", "bản vừa gửi đi theo tên mới, tên chỉ trùng phần đầu thì không", C.ssh_just_sent.get(("h", str(d / "thu3" / "t.txt"))) == "1 1" and ("h", str(d / "thu22")) in C.ssh_just_sent and ("h", str(d / "thu2" / "t.txt")) not in C.ssh_just_sent)
    C.ssh_just_sent.clear()
    check("AC-40", "không đổi tên thư mục nhà", C.ssh_rename("h", str(home_dir), "x").get("loi") == C.SSH_BLOCKED and home_dir.is_dir())
    check("AC-40", "không đổi tên thư mục gốc", C.ssh_rename("h", "/", "x").get("loi") == C.SSH_BLOCKED)

    # AC-41 xoá
    new()
    (d / "t").write_text("x")
    r = C.ssh_delete_ask("h", str(d / "t"))
    check("AC-41", "hỏi xong tệp vẫn còn, biết là tệp", r.get("kieu") == "tep" and has(d / "t"))
    check("AC-41", "đúng mã mới xoá", C.ssh_delete("h", "sai") .get("loi") and has(d / "t") and C.ssh_delete("h2", r["ma"]).get("loi") and has(d / "t"))
    r = C.ssh_delete_ask("h", str(d / "t"))
    check("AC-41", "xoá tệp", C.ssh_delete("h", r["ma"]) == {"ok": True} and not has(d / "t"))
    (d / "t").write_text("x")
    check("AC-41", "mã chỉ dùng một lần, tệp mới cùng tên không bị xoá theo", "loi" in C.ssh_delete("h", r["ma"]) and has(d / "t"))
    r = C.ssh_delete_ask("h", str(d / "t"))
    C.ssh_delete_pending[r["ma"]]["het"] = time.time() - 1
    check("AC-41", "mã hết hạn thì không xoá", "loi" in C.ssh_delete("h", r["ma"]) and has(d / "t"))
    (d / "rong").mkdir()
    r = delete(d / "rong")
    check("AC-41", "thư mục rỗng báo so=0", r.get("kieu") == "thu_muc" and r.get("so") == 0 and not has(d / "rong"))
    (d / "day" / "con").mkdir(parents=True)
    for i in range(3):
        (d / "day" / "con" / str(i)).write_text("x")
    r = C.ssh_delete_ask("h", str(d / "day"))
    check("AC-41", "thư mục có nội dung nói đúng số mục", (r.get("so"), r.get("cat")) == (4, False))
    check("AC-41", "xoá cả thư mục", C.ssh_delete("h", r["ma"]) == {"ok": True} and not has(d / "day"))
    (d / "to").mkdir()
    for i in range(C.SSH_DELETE_BUFFER + 3):
        (d / "to" / str(i)).write_text("")
    r = C.ssh_delete_ask("h", str(d / "to"))
    check("AC-41", "đếm có trần, nói là nhiều hơn", r.get("so") == C.SSH_DELETE_BUFFER and r.get("cat") is True)
    (d / "rong2").mkdir()
    r = C.ssh_delete_ask("h", str(d / "rong2"))
    (d / "rong2" / "moi").write_text("x")
    check("AC-41", "xác nhận là rỗng mà có tệp mới thì không xoá", C.ssh_delete("h", r["ma"]).get("loi") == "This folder is no longer empty. Nothing was deleted." and (d / "rong2" / "moi").exists())
    (d / "doi").write_text("x")
    r = C.ssh_delete_ask("h", str(d / "doi"))
    (d / "doi").unlink()
    (d / "doi").mkdir()
    (d / "doi" / "q").write_text("x")
    check("AC-41", "xác nhận là tệp mà đã thành thư mục thì không xoá", "Nothing was deleted" in C.ssh_delete("h", r["ma"]).get("loi", "") and (d / "doi" / "q").exists())
    (d / "dich").mkdir()
    (d / "dich" / "giu").write_text("x")
    (d / "lk").symlink_to(d / "dich")
    r = C.ssh_delete_ask("h", str(d / "lk") + "/")
    check("AC-41", "symlink tới thư mục: báo là link, dấu / cuối không đi vào đích", r.get("kieu") == "lien_ket")
    check("AC-41", "xoá symlink không đụng thư mục đích", C.ssh_delete("h", r["ma"]) == {"ok": True} and not has(d / "lk") and (d / "dich" / "giu").exists())
    (d / "gay").symlink_to(d / "khong-co")
    check("AC-41", "xoá được symlink gãy", delete(d / "gay").get("kq") == {"ok": True} and not has(d / "gay"))
    (d / "khoa").mkdir()
    (d / "khoa" / "x").write_text("x")
    (d / "khoa").chmod(0o555)
    check("AC-41", "không có quyền thì báo câu dễ đọc ngay lúc hỏi", C.ssh_delete_ask("h", str(d / "khoa" / "x")).get("loi") == "You do not have permission to delete this." and has(d / "khoa" / "x"))
    (d / "cha" / "khoa").mkdir(parents=True)
    (d / "cha" / "khoa" / "x").write_text("x")
    (d / "cha" / "khoa").chmod(0o555)
    r = delete(d / "cha")
    check("AC-41", "xoá dở vì thiếu quyền thì nói rõ, không hiện chuỗi của rm", r.get("kq", {}).get("loi") == "Some items could not be deleted. You may not have permission.")
    (d / "cha" / "khoa").chmod(0o755)
    (d / "khoa").chmod(0o755)
    check("AC-41", "từ chối đường rỗng", "loi" in C.ssh_delete_ask("h", ""))
    for x in ("/", "//", "///"):
        check("AC-41", f"từ chối {x}", "loi" in C.ssh_delete_ask("h", x))
    check("AC-41", "từ chối thư mục nhà", C.ssh_delete_ask("h", str(home_dir)).get("loi") == C.SSH_BLOCKED and C.ssh_delete_ask("h", str(home_dir) + "/").get("loi") == C.SSH_BLOCKED)
    check("AC-41", "từ chối thư mục chứa thư mục nhà", C.ssh_delete_ask("h", str(home_dir.parent)).get("loi") == C.SSH_BLOCKED)
    check("AC-41", "từ chối đường có . và .. để không lách được", all("loi" in C.ssh_delete_ask("h", x) for x in (f"{d}/..", f"{d}/.", f"{d}/../viec", f"{d}//t", "viec/t", "../x")))
    (d / "nha-lk").symlink_to(home_dir)
    r = C.ssh_delete_ask("h", str(d / "nha-lk"))
    check("AC-41", "symlink trỏ về nhà chỉ là link", r.get("kieu") == "lien_ket" and C.ssh_delete("h", r["ma"]) == {"ok": True} and home_dir.is_dir())
    check("AC-41", "kịch bản xoá trên Host tự chặn thư mục nhà, không chỉ ở bước hỏi", remote_real("h", C.script_delete(str(home_dir), "thu_muc", 5))[1] == C.SSH_BLOCKED and d.is_dir())
    check("AC-41", "kịch bản xoá trên Host tự chặn /", remote_real("h", C.script_delete("/", "thu_muc", 5))[1] == C.SSH_BLOCKED)

    # AC-42 tên lạ, chạy qua đúng các lệnh thật
    new()
    trap = d / "BAY"
    leaf_name = ["có dấu cách", " dau-cach-dau", "cach-cuoi ", "-rf", "--help", "tiếng Việt đầy đủ", "nháy'đơn", 'nháy"kép', "$(touch BAY)", "`touch BAY`", ";touch BAY;", "a&&touch BAY", "x|touch BAY", "*", "?", "~", "a\\b", "#x", "{a,b}", "%s", "tab\\n"]
    for t in leaf_name:
        r1 = C.ssh_create("h", str(d), t, "tep")
        r2 = C.ssh_rename("h", str(d / t), t + ".2")
        r3 = delete(d / (t + ".2"))
        r4 = C.ssh_create("h", str(d), t, "thu_muc")
        r5 = delete(d / t)
        check("AC-42", f"tạo, đổi tên, xoá đúng tên: {t!r}", r1.get("ok") and r2.get("ok") and r3.get("kq") == {"ok": True} and r4.get("ok") and r5.get("kq") == {"ok": True} and not list(p for p in d.iterdir()))
    check("AC-42", "không lệnh nào thoát khỏi chuỗi", not has(trap) and not has(home_dir / "BAY"))
    (d / "dong1\ndong2").write_text("x")
    (d / "dong1").write_text("giu")
    r = C.ssh_rename("h", str(d / "dong1\ndong2"), "het-xuong-dong")
    check("AC-42", "tệp có sẵn mang xuống dòng đổi tên được", r.get("ok") and (d / "het-xuong-dong").exists() and (d / "dong1").read_text() == "giu")
    (d / "dong1\ndong2").write_text("x")
    check("AC-42", "tệp có sẵn mang xuống dòng xoá được, tệp trùng phần đầu còn nguyên", delete(d / "dong1\ndong2").get("kq") == {"ok": True} and (d / "dong1").read_text() == "giu")

    new()
    tricky_names = ["có dấu cách", "tiếng Việt", "nháy'đơn", "a\\b", "dong1\ndong2", " dau", "last ", "-rf", "$(x)"]
    for t in tricky_names:
        (d / t).write_text("x")
    (d / "thu muc").mkdir()
    (d / "thư\nmục").mkdir()
    ls = "--time-style=long-iso" if subprocess.run("ls --time-style=long-iso -d .", shell=True, capture_output=True).returncode == 0 else ""
    body = subprocess.run(f"LC_ALL=C ls -lApLb {ls}", shell=True, cwd=d, capture_output=True).stdout.decode("utf-8", "replace")
    items = C.parse_ls(body)
    check("AC-42", "ls -b trả đúng từng tên, xuống dòng không thành hai mục", sorted(x["ten"] for x in items) == sorted(tricky_names + ["thu muc", "thư\nmục"]))
    check("AC-42", "thư mục vẫn nhận ra sau khi giải mã", {x["ten"] for x in items if x["thu_muc"]} == {"thu muc", "thư\nmục"})
    check("AC-42", "lệnh liệt kê có -b ở cả hai nhánh GNU và BSD", "ls -lApLb --time-style" in bridge_source() and "else LC_ALL=C ls -lApLb 2>" in bridge_source())
    check("AC-42", "giải mã bát phân ra chữ Việt, ký tự thoát, dấu cách của GNU", C.unescape_ls("vi\\341\\273\\207t\\ a\\tb\\\\c") == "việt a\tb\\c")

    ls_line = lambda t, is_dir=False: ("d" if is_dir else "-") + "rw-r--r-- 1 u g 1 2026-11-25 10:00 " + t + ("/" if is_dir else "")
    mixed = C.parse_ls("\n".join([ls_line("l1"), ls_line("l19"), ls_line("l2"), ls_line("L3"), ls_line(".env"), ls_line("10"), ls_line("9"), ls_line("l-b"), ls_line("v1.10.md"), ls_line("v1.9.md"), ls_line("d10", True), ls_line("d9", True)]))
    check("AC-9", "số trong tên xếp theo số, thư mục vẫn trước, dấu chấm trước số, chữ sau số", [x["ten"] for x in mixed] == ["d9", "d10", ".env", "9", "10", "l-b", "l1", "l2", "L3", "l19", "v1.9.md", "v1.10.md"])
    check("AC-9", "tên chỉ khác số 0 đứng đầu vẫn có thứ tự cố định", [x["ten"] for x in C.parse_ls(ls_line("l1") + "\n" + ls_line("l01"))] == [x["ten"] for x in C.parse_ls(ls_line("l01") + "\n" + ls_line("l1"))])
    check("AC-24", "danh sách Go to File, Go to Folder xếp theo số ở từng cấp", C.parse_search("./l10/a\n./l2/b10\n./l2/b9\n./l1\n", "ten", 10)["ds"] == ["l1", "l2/b9", "l2/b10", "l10/a"])
    check("AC-25", "Find in Folder xếp theo tệp rồi theo dòng", [(x["tep"], x["dong"]) for x in C.parse_search("./l10:1:x\n./l2:30:x\n./l2:4:x\n", "chu", 10)["ds"]] == [("l2", 4), ("l2", 30), ("l10", 1)])

    # AC-45 giới hạn của Cây tệp vẫn nằm ở cầu, cho từng thư mục
    call = []
    line = "".join(f"-rw-r--r-- 1 u g 1 2026-11-06 09:00 f{i}\n" for i in range(C.SSH_MAX_FILE))

    def remote_push(h, command, stdin_data=b"", limit=25):
        call.append(command)
        return ("/x\ntotal 1\n" + line).encode(), ""

    C.ssh_remote = remote_push
    r = C.ssh_dir("h", "/x")
    check("AC-45", "mỗi thư mục không quá SSH_TOI_DA_TEP mục, trang biết trần để cắt cả cây", len(r["ds"]) == C.SSH_MAX_FILE and r["cat"] is True and r["tran"] == C.SSH_MAX_FILE and f"head -n {C.SSH_MAX_FILE + 1}" in call[0])
    C.ssh_remote = remote_real
finally:
    subprocess.run(["chmod", "-R", "u+rwx", str(home_dir)])
    shutil.rmtree(home_dir, ignore_errors=True)

only = sys.argv[1:]  # receipt của từng đơn vị chỉ đỏ theo đơn vị đó
sys.exit(1 if [m for m in broken_set if not only or m in only] else 0)

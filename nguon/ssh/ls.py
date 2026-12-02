"""Nguồn SSH: đọc thư mục trên Host bằng `ls` (FR-208, PRD Jig Midnight §7 «Explorer gộp»).

Không có câu chữ giao diện, không nạp man/. Lệnh chạy qua hàm `run(host, lệnh) -> (bytes | None, lỗi)` do màn truyền vào
(man/ssh/cau/remote_run.ssh_remote: ssh đi nhờ ControlMaster của terminal), nên một lượt đọc lại Explorer là đúng MỘT lệnh ssh
dù có bao nhiêu thư mục đang mở (SM-M8, AC-301).

Khuôn một mục: {"ten", "thu_muc", "co" (byte hay None), "luc" (giây epoch khi Host cho, không thì chuỗi ngày giờ của ls)}; thư mục con có thêm
"so" (số mục bên trong, kể cả tệp ẩn) khi cùng lệnh đếm được: title hàng thư mục của prototype `<tên> · <n> items · <giờ>` (kiểm kê SSH mục B).
"""

from __future__ import annotations

import re
import shlex

MAX_DIRS = 20  # một lượt đọc gộp tối đa 20 thư mục (§7)
MAX_ITEMS = 2000  # cắt mỗi thư mục ở 2 000 mục như 1.22 (M-S10, câu List cut ở trang)
HOME_MARK = "__FA_NHA__"
MISSING = "__FA_KHONG__"
MAX_COUNT = 20000  # đếm mục của thư mục con: find dừng sau 20 000 dòng; quá thì bỏ cả phần đếm của thư mục đó (không đoán)
COUNT_MARK = "\x1d"  # dòng mở phần đếm; `ls -b` không in ký tự điều khiển trần nên không có dòng ls nào trùng
SEP = "\x1e"  # đầu dòng phân cách từng thư mục; `ls -b` thoát mọi ký tự điều khiển nên tên tệp không tạo ra được dòng này

LS_MODE = {b"n": b"\n", b"t": b"\t", b"r": b"\r", b"a": b"\a", b"b": b"\b", b"f": b"\f", b"v": b"\v"}
# ngày giờ: giây epoch (GNU --time-style=+%s, BSD -D %s), long-iso của GNU, hay khuôn mặc định của BSD
LS_LINE = re.compile(r"^([-dlcbpsS]\S*)\s+\S+\s+\S+\s+\S+\s+(\d+(?:,\s*\d+)?)\s+(\d{4}-\d\d-\d\d \d\d:\d\d|\d{9,11}|\w{3}\s+\d+\s+[\d:]+)\s(.+)$")


def unescape_ls(name: str) -> str:
    """Tên trong `ls -b`. GNU thoát cả dấu cách, BSD thì không, nên giải mã chung một đường."""
    return re.sub(rb"\\([0-7]{3}|.)", lambda m: bytes([int(m[1], 8) & 255]) if len(m[1]) == 3 else LS_MODE.get(m[1], m[1]), name.encode("utf-8")).decode("utf-8", "replace")


def natural(name: str) -> list:
    """Khoá xếp như Finder: dãy chữ số so theo số, l2 đứng trước l10. Cả dãy số đứng ở chỗ của ký tự «0», nên dấu chấm, gạch ngang vẫn trước số, chữ vẫn sau."""
    return [("0", int(x)) if x[0] in "0123456789" else (x, 0) for x in re.findall(r"[0-9]+|[^0-9]", name.lower())]


def natural_path(path: str) -> list:
    """Như natural, từng cấp thư mục một: l2/a đứng trước l10/a."""
    return [natural(x) for x in path.split("/")]


def parse_ls(text: str) -> list[dict]:
    """Dòng `ls -lApLb` của GNU và BSD. Thư mục trước, rồi theo tên, số trong tên so theo số.
    Không có -b thì tên chứa xuống dòng thành hai mục, và thao tác trên hàng đó rơi vào nhầm tệp."""
    found = []
    for line in text.splitlines():
        m = LS_LINE.match(line)
        if m:
            name, when = m[4], " ".join(m[3].split())
            found.append({"ten": unescape_ls(name.rstrip("/")), "thu_muc": name.endswith("/"), "co": int(m[2]) if m[2].isdigit() else None,
                          "luc": int(when) if when.isdigit() else when})
    return sorted(found, key=lambda x: (not x["thu_muc"], natural(x["ten"]), x["ten"]))


def valid_path(d: str) -> bool:
    return isinstance(d, str) and len(d) <= 1024 and not set(d) & {"\0", "\n", "\r"}


def rel_home(path: str) -> str:
    """Đường tương đối tính từ home như /ssh/thu-muc: «~», «~/x» và rỗng là từ home."""
    return re.sub(r"^~/?", "", path)


# Lệnh ls một thư mục: giây epoch nếu Host cho (để trang thấy tệp lớn lên, tệp bị đổi sau lúc mở), không thì như 1.22
LS = ("if ls --time-style=+%s -d . >/dev/null 2>&1; then LC_ALL=C ls -lApLb --time-style=+%s 2>/dev/null; "
      "elif ls -lD %s -d . >/dev/null 2>&1; then LC_ALL=C ls -lApLb -D %s 2>/dev/null; "
      "else LC_ALL=C ls -lApLb 2>/dev/null; fi")


# Đếm mục của từng thư mục con trong cùng lệnh: dòng «N/tên» (find -L cấp 2, một tiến trình mỗi thư mục, dừng ở MAX_COUNT dòng), «!tên/» là thư mục
# không đọc được (không đếm), «+» là đã cắt. Chạy bằng sh -c: shell đăng nhập của Host có thể là zsh, glob không khớp ở đó là lỗi.
COUNT = "sh -c " + shlex.quote(
    f"printf '{COUNT_MARK}\\n'; for d in */ .[!.]*/ ..?*/; do [ -d \"$d\" ] || continue; {{ [ -r \"$d\" ] && [ -x \"$d\" ]; }} || printf '!%s\\n' \"$d\"; done; "
    f"find -L . -mindepth 2 -maxdepth 2 2>/dev/null | head -n {MAX_COUNT} | awk -F/ '{{ c[$2]++ }} END {{ for (k in c) printf \"%d/%s\\n\", c[k], k; if (NR >= {MAX_COUNT}) print \"+\" }}'")


def parse_counts(text: str) -> tuple[dict[str, int], set[str]] | None:
    """Phần đếm của COUNT → ({tên thư mục con: số mục}, {tên không đọc được}); None khi đã cắt (không đoán số)."""
    counts: dict[str, int] = {}
    unread: set[str] = set()
    for line in text.splitlines():
        if line == "+":
            return None
        if line.startswith("!"):
            unread.add(line[1:].rstrip("/"))
            continue
        m = re.match(r"^(\d+)/(.+)$", line)
        if m:
            counts[m[2]] = int(m[1])
    return counts, unread


def script_many(paths: list[str]) -> str:
    """Một lệnh shell đọc mọi thư mục: mỗi thư mục mở bằng dòng SEP<số thứ tự>, rồi pwd và kết quả ls (hay MISSING khi không vào được).
    Mỗi thư mục chạy trong subshell bắt đầu từ home, nên đường tương đối và lỗi của thư mục này không ảnh hưởng thư mục sau."""
    out = [f"printf '%s\\n' {HOME_MARK}; cd && pwd"]
    for i, p in enumerate(paths):
        q = shlex.quote(rel_home(p)) if rel_home(p) else "."
        out.append(f"printf '\\036%s\\n' {i}; (cd && cd -- {q} 2>/dev/null && pwd && {{ {{ {LS}; }} | head -n {MAX_ITEMS + 1}; {COUNT}; }}) || echo {MISSING}")
    return "; ".join(out) + "; exit 0"


def parse_many(body: bytes, paths: list[str]) -> dict:
    """Tách kết quả của script_many: {"nha": home, "ds": [{"duong" (đường hỏi), "that" (pwd), "ds", "cat", "tran"} hay {"duong", "mat": True}]}."""
    parts = re.split(r"(?:^|\n)" + SEP, body.decode("utf-8", "replace"))
    lines = parts[0].splitlines()
    home = lines[lines.index(HOME_MARK) + 1].strip() if HOME_MARK in lines and lines.index(HOME_MARK) + 1 < len(lines) else ""
    found: dict[int, dict] = {}
    for chunk in parts[1:]:
        idx, _, block = chunk.partition("\n")
        if not idx.strip().isdigit() or int(idx) >= len(paths):
            continue
        i = int(idx)
        if block.strip() == MISSING or not block.strip():
            found[i] = {"duong": paths[i], "mat": True}
            continue
        real, _, items = block.partition("\n")
        m = re.search(r"(?:^|\n)" + COUNT_MARK + r"\n", items + "\n")
        ds = parse_ls(items[: m.start()] if m else items)
        counted = parse_counts(items[m.end():]) if m else None
        if counted is not None:
            counts, unread = counted
            for d in ds:
                if d["thu_muc"] and d["ten"] not in unread:
                    d["so"] = counts.get(d["ten"], 0)
        found[i] = {"duong": paths[i], "that": real.strip(), "ds": ds[:MAX_ITEMS], "cat": len(ds) >= MAX_ITEMS, "tran": MAX_ITEMS}  # cắt như 1.22 (files.ssh_dir)
    return {"nha": home, "ds": [found.get(i, {"duong": p, "mat": True}) for i, p in enumerate(paths)]}


def list_many(run, host: str, paths: list) -> dict:
    """Đọc tối đa MAX_DIRS thư mục bằng MỘT lần gọi run (một lệnh ssh). Đường lặp bị gộp; đường hỏng bị từ chối cả lượt."""
    if not isinstance(paths, list) or not paths:
        return {"loi": "No folder to read."}
    uniq: list[str] = []
    for p in paths:
        if not valid_path(p):
            return {"loi": "Invalid path."}
        if p not in uniq:
            uniq.append(p)
    if len(uniq) > MAX_DIRS:
        return {"loi": f"Jig reads at most {MAX_DIRS} folders at a time."}
    body, error = run(host, script_many(uniq))
    if error:
        return {"loi": error}
    return parse_many(body or b"", uniq)

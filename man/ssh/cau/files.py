"""Cây tệp và tệp trên Host: đọc, lưu, tạo, đổi tên, xoá, tải lên, tải về (AC-9, AC-10, AC-39 đến AC-46)."""

from __future__ import annotations

import base64
import re
import secrets
import shlex
import subprocess
import time
from urllib.parse import quote, unquote

from cau import activity, config
from man.ssh.cau import copy_paste, remote_run, sessions
from nguon.ssh import ls as ssh_ls
from nguon.ssh.ls import LS_LINE, LS_MODE, natural, natural_path, parse_ls, unescape_ls  # noqa: F401  FR-208: khuôn ls ở nguon/ssh, tên cũ giữ cho finder và test


SSH_LOST = "__FA_TEP_MAT__"
SSH_IS_FILE = "__FA_LA_TEP__"
SSH_MAX_FILE = 2000
SSH_WAIT = "__FA_DOI__"
SSH_UPLOAD_LIMIT = 4 * 1024 ** 3
SSH_DELETE_BUFFER = 1000  # chỉ đếm tới đây: đủ để nói thư mục có nội dung, thư mục rất lớn không làm chậm Host
SSH_DELETE_TTL = 60
SSH_DELETE_SECONDS = 120
SSH_BLOCKED = "Jig does not change the root folder, your home folder, or a folder that contains it."
ssh_fetch: dict = {}
ssh_delete_pending: dict = {}
SSH_IMAGE_LIMIT = 3 * 1024 * 1024


def valid_path(d: str) -> bool:
    return len(d) <= 1024 and not set(d) & {"\0", "\n", "\r"}


def ssh_dir(host: str, path: str) -> dict:
    """Thư mục thì liệt kê. Dán đường dẫn của một tệp thì trả về tệp đó và thư mục chứa nó, để trang mở tệp."""
    if not valid_path(path):
        return {"loi": "Invalid path."}
    path = re.sub(r"^~/?", "", path)  # đường tương đối tính từ home vì lệnh `cd` đứng trước
    q = shlex.quote(path)
    stdin_data = f"if [ -f {q} ]; then echo {SSH_IS_FILE}; cd -- \"$(dirname -- {q})\" && pwd; basename -- {q}; exit 0; fi; cd -- {q} || exit 3; " if path else ""
    body, error = remote_run.ssh_remote(host, f"cd; {stdin_data}pwd; if ls --time-style=long-iso -d . >/dev/null 2>&1; then LC_ALL=C ls -lApLb --time-style=long-iso 2>/dev/null; "
                             f"else LC_ALL=C ls -lApLb 2>/dev/null; fi | head -n {SSH_MAX_FILE + 1}; exit 0")
    if error:
        return {"loi": error}
    head, _, items = body.decode("utf-8", "replace").partition("\n")
    if head.strip() == SSH_IS_FILE:
        parent, name = (items.split("\n") + ["", ""])[:2]
        return {"tep": parent.rstrip("/") + "/" + name, "thu_muc": parent}
    file = parse_ls(items)
    return {"duong": head.strip(), "ds": file[:SSH_MAX_FILE], "cat": len(file) >= SSH_MAX_FILE, "tran": SSH_MAX_FILE}


def ssh_dirs(host: str, paths) -> dict:
    """FR-208, AC-301: Explorer đọc lại mọi thư mục đang mở bằng một lệnh ssh (nguon/ssh/ls.list_many), tối đa 20 thư mục một lượt."""
    return ssh_ls.list_many(lambda h, c: remote_run.ssh_remote(h, c), host, paths)


def ssh_files(host: str, path: str, last: bool = False) -> dict:
    if not path or not valid_path(path):
        return {"loi": "Invalid path."}
    mime = config.SSH_IMAGE.get(path.rsplit(".", 1)[-1].lower())
    overflow = SSH_IMAGE_LIMIT if mime else config.SSH_TEXT_LIMIT
    body, error = remote_run.ssh_remote(host, f"f={shlex.quote(path)}; [ -f \"$f\" ] || {{ echo '{config.SSH_BRIDGE}Not a regular file.' >&2; exit 3; }}; [ -r \"$f\" ] || {{ echo '{config.SSH_BRIDGE}You do not have permission to read this file.' >&2; exit 3; }}; "
                             f"n=$(wc -c < \"$f\"); echo $n; if [ \"$n\" -le {overflow} ]; then cksum < \"$f\"; else echo -; fi; if [ -w \"$f\" ]; then echo w; else echo r; fi; {'tail' if last and not mime else 'head'} -c {overflow} -- \"$f\"")
    if error:
        return {"loi": error}
    has_b, version_b, write_b, content = (body.split(b"\n", 3) + [b"", b"", b"", b""])[:4]
    has = int(has_b.strip() or 0)
    if mime:
        if has > overflow:
            return {"kieu": "lon", "co": has}
        return {"kieu": "anh", "co": has, "anh": f"data:{mime};base64," + base64.b64encode(content).decode()}
    if b"\0" in content:
        return {"kieu": "nhi_phan", "co": has}
    cut = has > overflow
    if cut and last:
        content = content.partition(b"\n")[2]  # dòng đầu của đoạn cuối thường bị cắt giữa chừng
    try:
        text, utf8 = content.decode("utf-8"), True
    except UnicodeDecodeError:
        text, utf8 = content.decode("utf-8", "replace"), False
    crlf_count = content.count(b"\r\n")
    # textarea đổi mọi kiểu xuống dòng về \n: chỉ khôi phục đúng được khi cả tệp dùng một kiểu
    mixed = content.count(b"\r") != crlf_count or (crlf_count and content.count(b"\n") != crlf_count)
    reason = ("file is larger than 1 MB" if cut else "file is not UTF-8" if not utf8 else "file mixes line endings" if mixed else "no write permission" if write_b.strip() != b"w" else "")
    return {"kieu": "chu", "co": has, "chu": text, "cat": cut, "ban": version_b.decode().strip(), "sua": not reason, "ly_do": reason, "crlf": crlf_count > 0}


def cksum_posix(data: bytes) -> str:
    """Giống `cksum < tệp`: dùng để nhận ra bản mình vừa gửi khi ghi xong mà mất phản hồi."""
    crc = 0
    for b in data + length_data(len(data)):
        crc ^= b << 24
        for _ in range(8):
            crc = ((crc << 1) ^ 0x04C11DB7 if crc & 0x80000000 else crc << 1) & 0xFFFFFFFF
    return f"{crc ^ 0xFFFFFFFF} {len(data)}"


def length_data(n: int) -> bytes:
    found = bytearray()
    while n:
        found.append(n & 255)
        n >>= 8
    return bytes(found)


def script_save(path: str, version: str, backup_version: str, n: int, overwrite: bool, create: bool) -> str:
    """Nhận vào tệp tạm trên host, đủ byte mới chép sang: giữ nguyên quyền, chủ và symlink; chép lỗi thì trả lại bản cũ.
    Chép đè tại chỗ không nguyên tử, nên bỏ qua tín hiệu lúc chép: đứt ssh không được cắt ngang giữa chừng."""
    q = shlex.quote
    if create:
        head = (f"[ ! -e \"$f\" ] || {{ echo {SSH_WAIT} >&2; exit 4; }}; "
               "touch \"$f\" 2>/dev/null || { echo '" + config.SSH_BRIDGE + "Could not recreate the file. Its folder may have been deleted.' >&2; exit 3; }; ")
    else:
        head = f"[ -e \"$f\" ] || {{ echo {SSH_LOST} >&2; exit 5; }}; "
    check = "" if overwrite or create else f"[ \"$c\" = {q(version)} ] || [ \"$c\" = {q(backup_version or version)} ] || {{ echo {SSH_WAIT} >&2; exit 4; }}; "
    return (f"f={q(path)}; t=$(mktemp) && b=$(mktemp) || exit 3; trap 'rm -f \"$t\" \"$b\"' EXIT; cat > \"$t\"; "
            f"[ \"$(wc -c < \"$t\" | tr -d ' ')\" = {n} ] || {{ echo '{config.SSH_BRIDGE}Transfer was incomplete. The file was not changed.' >&2; exit 3; }}; {head}"
            "[ -f \"$f\" ] && [ -w \"$f\" ] || { echo '" + config.SSH_BRIDGE + "You do not have permission to write this file.' >&2; exit 3; }; "
            "c=$(cksum < \"$f\"); [ \"$c\" != \"$(cksum < \"$t\")\" ] || { echo \"$c\"; exit 0; }; " + check +
            "cp \"$f\" \"$b\" || exit 3; trap '' HUP PIPE TERM INT; cat \"$t\" > \"$f\" || { cat \"$b\" > \"$f\"; echo '" + config.SSH_BRIDGE + "Write failed. The previous version was restored.' >&2; exit 3; }; cksum < \"$f\"")


def ssh_save(host: str, path: str, text: str, version: str, crlf: bool, overwrite: bool, create: bool = False) -> dict:
    """Ghi đè nội dung tệp chữ. Trên host đã trùng bản gửi thì coi như đã lưu, kể cả khi lần trước mất phản hồi."""
    if not path or not valid_path(path) or not re.fullmatch(r"[\d ]*", version) or not (version or create):
        return {"loi": "Invalid request."}
    data = (text.replace("\n", "\r\n") if crlf else text).encode("utf-8")
    if len(data) > config.SSH_TEXT_LIMIT:
        return {"loi": "The file is larger than 1 MB and cannot be saved here."}
    body, error = remote_run.ssh_remote(host, script_save(path, version, copy_paste.ssh_just_sent.get((host, path), ""), len(data), overwrite, create), data)
    if error:
        if SSH_WAIT in error:
            return {"doi": True}
        if SSH_LOST in error:
            return {"mat": True}
        copy_paste.ssh_just_sent[(host, path)] = cksum_posix(data)  # có thể đã ghi xong: lần lưu sau không được coi bản này là của người khác
        return {"loi": error}
    copy_paste.ssh_just_sent.pop((host, path), None)
    activity.log_event("SSH-GHI", f"{host} {path} {len(data)}B" + (" ghi đè bản đã đổi" if overwrite else ""))  # chỉ đường dẫn và cỡ, không ghi nội dung
    return {"ok": True, "ban": body.decode().strip()}


def ssh_fetch_make(host: str, path: str, directory: bool) -> dict:
    """Bước 1 của tải về: kiểm quyền đọc, cấp vé dùng một lần để trình duyệt GET mà không đưa đường dẫn lên URL."""
    if not path.startswith("/") or not valid_path(path):
        return {"loi": "Invalid path."}
    q = shlex.quote(path)
    body, error = remote_run.ssh_remote(host, f"[ -d {q} ] && [ -r {q} ] && [ -x {q} ] || {{ echo '{config.SSH_BRIDGE}Could not read this folder.' >&2; exit 3; }}" if directory
                       else f"[ -f {q} ] && [ -r {q} ] || {{ echo '{config.SSH_BRIDGE}Could not read this file.' >&2; exit 3; }}; wc -c < {q}")
    if error:
        return {"loi": error}
    code = secrets.token_urlsafe(24)
    name = path.rstrip("/").rsplit("/", 1)[-1] or "root"
    now = time.time()
    for k in [k for k, v in ssh_fetch.items() if v["het"] < now]:
        del ssh_fetch[k]
    ssh_fetch[code] = {"host": host, "duong": path, "ten": name + (".tar.gz" if directory else ""), "thu_muc": directory, "co": None if directory else int(body.strip() or 0), "het": now + 60}
    return {"ma": code}


def ssh_fetch_serve(x, code: str) -> None:
    """Bước 2: chạy ssh rồi đẩy thẳng ra trình duyệt, không giữ cả tệp trong RAM. Đứt giữa chừng thì trình duyệt phải báo lỗi, không được coi là xong."""
    v = ssh_fetch.pop(code, None)
    if not v or v["het"] < time.time() or v["host"] not in sessions.ssh_sessions:
        return x._json({"loi": "This download link has expired."}, 404)
    parent, _, name = v["duong"].rstrip("/").rpartition("/")
    command = f"cd -- {shlex.quote(parent or '/')} && tar -czf - {shlex.quote('./' + name)}" if v["thu_muc"] else f"cat -- {shlex.quote(v['duong'])}"
    p = subprocess.Popen(remote_run.ssh_commands(v["host"], command), stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=remote_run.clean_env())
    rest = b""
    hook = f"\n{config.SSH_HOOK}\n".encode()
    try:
        while hook not in rest and len(rest) < 1 << 20:  # bỏ phần tệp rc của host in ra trước mốc
            k = p.stdout.read1(65536)
            if not k:
                break
            rest += k
        if hook not in rest:
            p.kill()
            return x._json({"loi": "Lost connection to the Host."}, 502)
        rest = rest.partition(hook)[2]
        x.protocol_version = "HTTP/1.1"  # thư mục không biết trước cỡ: dùng chunked, thiếu khối kết thúc thì trình duyệt báo tải lỗi
        x.close_connection = True
        x.send_response(200)
        x.send_header("Content-Type", "application/octet-stream")
        x.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + quote(v["ten"], safe=""))
        x.send_header("X-Content-Type-Options", "nosniff")
        x.send_header("Cache-Control", "no-store")
        x.send_header("Connection", "close")
        x.send_header("Content-Length", str(v["co"])) if v["co"] is not None else x.send_header("Transfer-Encoding", "chunked")
        x.end_headers()
        send = (lambda b: x.wfile.write(b)) if v["co"] is not None else (lambda b: x.wfile.write(b"%x\r\n%s\r\n" % (len(b), b)))
        done = 0
        while True:
            if rest:  # khối đầu có thể rỗng khi mốc nằm đúng cuối khối đọc
                send(rest)
                done += len(rest)
            rest = p.stdout.read1(65536)
            if not rest:
                break
        if p.wait(30) == 0 and v["co"] is None:
            x.wfile.write(b"0\r\n\r\n")
        activity.log_event("SSH-TAI", f"{v['host']} {v['duong']} {done}B rc={p.returncode}")
    except (OSError, subprocess.TimeoutExpired):  # người dùng huỷ tải
        p.kill()
    finally:
        p.stdout.close()


def ssh_upload(x) -> dict:
    """Nhận tệp tải lên, đọc từng khối từ trình duyệt sang stdin của ssh. Luôn đọc hết thân yêu cầu, không thì trình duyệt thấy đứt kết nối thay vì đọc được lý do."""
    child = n = int(x.headers.get("Content-Length") or 0)
    host, path, overwrite = x.headers.get("X-Fa-Host", ""), unquote(x.headers.get("X-Fa-Duong", "")), x.headers.get("X-Fa-De") == "1"
    name = path.rsplit("/", 1)[-1]
    error = "The Session has closed." if host not in sessions.ssh_sessions else "The file is larger than 4 GB. Use scp." if n > SSH_UPLOAD_LIMIT else "" if path.startswith("/") and valid_path(path) and name not in ("", ".", "..") else "Invalid file name."
    p = None
    if not error:
        q = shlex.quote(path)
        check = "" if overwrite else f"[ ! -e {q} ] || {{ echo {SSH_WAIT} >&2; exit 4; }}; "
        p = subprocess.Popen(remote_run.ssh_commands(host, f"f={q}; d=$(dirname -- \"$f\"); [ -d \"$d\" ] && [ -w \"$d\" ] || {{ echo '{config.SSH_BRIDGE}You do not have permission to write to this folder.' >&2; exit 3; }}; "
                                            f"[ ! -d \"$f\" ] || {{ echo '{config.SSH_BRIDGE}A folder with this name already exists.' >&2; exit 3; }}; {check}"
                                            f"t=\"$d/.fa-len.$$\"; trap 'rm -f \"$t\" \"$t.cu\"' EXIT; (set -C; : > \"$t\") || exit 3; cat > \"$t\"; "
                                            f"[ \"$(wc -c < \"$t\" | tr -d ' ')\" = {n} ] || {{ echo '{config.SSH_BRIDGE}Transfer was incomplete. The file was not changed.' >&2; exit 3; }}; "
                                            f"if [ -e \"$f\" ]; then cp \"$f\" \"$t.cu\" || exit 3; cat \"$t\" > \"$f\" || {{ cat \"$t.cu\" > \"$f\"; echo '{config.SSH_BRIDGE}Write failed. The previous version was restored.' >&2; exit 3; }}; else mv \"$t\" \"$f\" || exit 3; fi"),
                             stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=remote_run.clean_env())
    broken_set = p is None
    while child:
        k = x.rfile.read(min(65536, child))
        if not k:  # người dùng huỷ: đóng stdin, host thấy thiếu byte và tự xoá tệp tạm
            break
        child -= len(k)
        if not broken_set:
            try:
                p.stdin.write(k)
            except OSError:
                broken_set = True
    if p is None:
        return {"loi": error}
    try:
        p.stdin.close()
    except OSError:
        pass
    p.stdin = None
    try:
        out, err = p.communicate(timeout=120)
    except subprocess.TimeoutExpired:
        p.kill()
        return {"loi": "The Host did not respond."}
    _, error = remote_run.ssh_read(p.returncode, out, err)
    if error:
        return {"ton_tai": True} if SSH_WAIT in error else {"loi": error}
    activity.log_event("SSH-LEN", f"{host} {path} {n}B" + (" ghi đè" if overwrite else ""))  # chỉ đường dẫn và cỡ
    return {"ok": True}


def valid_tree(d: str) -> bool:
    """Đường tuyệt đối đã chuẩn. Khác `duong_hop_le`: tệp có sẵn trên Host mang xuống dòng vẫn phải đổi tên hay xoá được."""
    return d.startswith("/") and len(d) <= 1024 and "\0" not in d and not set(d.rstrip("/").split("/")[1:]) & {"", ".", ".."}


def valid_new_name(name: str) -> bool:
    return 0 < len(name.encode("utf-8")) <= 255 and name not in (".", "..") and "/" not in name and not any(ord(c) < 32 or ord(c) == 127 for c in name)


def check_parent(q: str) -> str:
    return f"[ -d {q} ] || {remote_run.bridge_error('This folder no longer exists on the Host.')}; [ -w {q} ] && [ -x {q} ] || {remote_run.bridge_error('You do not have permission to change this folder.')}; "


def check_block(q: str) -> str:
    """Chặn `/`, thư mục nhà và thư mục chứa nó, so theo đường thật. Symlink trỏ tới đó thì không chặn, vì chỉ đụng chính cái link."""
    block = remote_run.bridge_error(SSH_BLOCKED)
    return (f"f={q}; h=$(cd 2>/dev/null && pwd -P); [ -n \"$h\" ] || {remote_run.bridge_error('Could not find the home folder on the Host, so nothing was changed.')}; "
            "if [ -L \"$f\" ]; then p=$f; else p=$(cd -- \"$f\" 2>/dev/null && pwd -P); [ -n \"$p\" ] || p=$f; fi; "
            f"[ \"$p\" != / ] || {block}; case \"$h/\" in \"$p\"/*) {block};; esac; case \"${{HOME:-$h}}/\" in \"$f\"/*) {block};; esac; ")


def script_create(parent: str, name: str, kind: str) -> str:
    """`set -C` và `mkdir` hỏng ngay trong lời gọi hệ thống nếu tên đã có, nên hai người tạo cùng lúc cũng không đè nhau."""
    op = "mkdir -- \"$f\"" if kind == "thu_muc" else "(set -C; : > \"$f\")"
    has = f"{{ echo {SSH_WAIT} >&2; exit 4; }}"
    return (f"f={shlex.quote(remote_run.connect_remote(parent, name))}; {check_parent(shlex.quote(parent))}[ ! -e \"$f\" ] && [ ! -L \"$f\" ] || {has}; "
            f"{op} 2>/dev/null || {{ if [ -e \"$f\" ]; then echo {SSH_WAIT} >&2; exit 4; fi; echo '{config.SSH_BRIDGE}Could not create this on the Host.' >&2; exit 3; }}")


def script_rename(parent: str, old: str, new: str) -> str:
    """`mv` trỏ vào thư mục có sẵn sẽ chui vào trong nó, nên phải kiểm trước. `-n` bịt lúc tên vừa xuất hiện, nhưng BSD vẫn trả 0 nên phải xem tệp nguồn còn không."""
    q, broken_set, has = shlex.quote, remote_run.bridge_error("Could not rename this on the Host."), f"{{ echo {SSH_WAIT} >&2; exit 4; }}"
    head = (f"{check_block(q(remote_run.connect_remote(parent, old)))}s=$f; d={q(remote_run.connect_remote(parent, new))}; {check_parent(q(parent))}"
           f"[ -e \"$s\" ] || [ -L \"$s\" ] || {remote_run.bridge_error('This item no longer exists on the Host.')}; ")
    swap = f"[ ! -e \"$d\" ] && [ ! -L \"$d\" ] || {has}; mv -n -- \"$s\" \"$d\" 2>/dev/null || {broken_set}; [ ! -e \"$s\" ] && [ ! -L \"$s\" ] || {has}"
    if old.casefold() != new.casefold():
        return head + swap
    # đĩa không phân biệt hoa thường: tên mới chính là tệp cũ, `mv -n` sẽ không làm gì
    return head + f"if [ \"$s\" -ef \"$d\" ]; then mv -- \"$s\" \"$d\" 2>/dev/null || {broken_set}; else {swap}; fi"


def script_delete_ask(path: str, parent: str) -> str:
    return (f"{check_block(shlex.quote(path))}[ -e \"$f\" ] || [ -L \"$f\" ] || {remote_run.bridge_error('This item no longer exists on the Host.')}; "
            f"[ -w {shlex.quote(parent)} ] && [ -x {shlex.quote(parent)} ] || {remote_run.bridge_error('You do not have permission to delete this.')}; "
            f"if [ -L \"$f\" ]; then echo lien_ket 0; elif [ -d \"$f\" ]; then echo thu_muc $(nice -n 10 find \"$f\" 2>/dev/null | head -n {SSH_DELETE_BUFFER + 2} | wc -l); else echo tep 0; fi")


def script_delete(path: str, kind: str, number: int) -> str:
    """Chỉ xoá đúng thứ người dùng đã xác nhận. Thư mục báo rỗng thì dùng `rmdir`, nên có tệp mới xuất hiện cũng không mất."""
    swap = remote_run.bridge_error("This item changed on the Host. Nothing was deleted.")
    if kind == "lien_ket":
        op = f"[ -L \"$f\" ] || {swap}; rm -f -- \"$f\" 2>/dev/null"
    elif kind == "tep":
        op = f"[ -e \"$f\" ] && [ ! -L \"$f\" ] && [ ! -d \"$f\" ] || {swap}; rm -f -- \"$f\" 2>/dev/null"
    elif number:
        op = f"[ -d \"$f\" ] && [ ! -L \"$f\" ] || {swap}; rm -rf -- \"$f\" 2>/dev/null"
    else:
        op = (f"[ -d \"$f\" ] && [ ! -L \"$f\" ] || {swap}; [ -z \"$(ls -A -- \"$f\" 2>/dev/null | head -n 1)\" ] || {remote_run.bridge_error('This folder is no longer empty. Nothing was deleted.')}; "
               "rmdir -- \"$f\" 2>/dev/null")
    broken_set = remote_run.bridge_error("Some items could not be deleted. You may not have permission." if kind == "thu_muc" and number else "Could not delete this. You may not have permission.")
    return f"{check_block(shlex.quote(path))}{op} || {broken_set}; [ ! -e \"$f\" ] && [ ! -L \"$f\" ] || {broken_set}"


def ssh_create(host: str, parent: str, name: str, kind: str) -> dict:
    if kind not in ("tep", "thu_muc") or not valid_tree(parent):
        return {"loi": "Invalid path."}
    if not valid_new_name(name):
        return {"loi": "This name cannot be used. Avoid /, line breaks and names over 255 bytes."}
    parent = parent.rstrip("/") or "/"
    _, error = remote_run.ssh_remote(host, script_create(parent, name, kind))
    if error:
        return {"ton_tai": True} if SSH_WAIT in error else {"loi": error}
    activity.log_event("SSH-TAO", f"{host} {remote_run.connect_remote(parent, name)!r} {kind}")
    return {"ok": True, "duong": remote_run.connect_remote(parent, name)}


def ssh_rename(host: str, path: str, name: str) -> dict:
    if not valid_tree(path):
        return {"loi": "Invalid path."}
    if not valid_new_name(name):
        return {"loi": "This name cannot be used. Avoid /, line breaks and names over 255 bytes."}
    path = path.rstrip("/")
    if not path:
        return {"loi": SSH_BLOCKED}
    parent, _, old = path.rpartition("/")
    new = remote_run.connect_remote(parent, name)
    if old == name:
        return {"ok": True, "duong": path}
    _, error = remote_run.ssh_remote(host, script_rename(parent or "/", old, name))
    if error:
        return {"ton_tai": True} if SSH_WAIT in error else {"loi": error}
    for k in [k for k in copy_paste.ssh_just_sent if k[0] == host and (k[1] == path or k[1].startswith(path + "/"))]:  # lần lưu sau vẫn phải nhận ra bản mình vừa gửi
        copy_paste.ssh_just_sent[(host, new + k[1][len(path):])] = copy_paste.ssh_just_sent.pop(k)
    activity.log_event("SSH-DOI-TEN", f"{host} {path!r} {new!r}")
    return {"ok": True, "duong": new}


def ssh_delete_ask(host: str, path: str) -> dict:
    """Bước 1 của xoá: nói rõ thứ sắp xoá và cấp mã dùng một lần, không có mã thì cầu không xoá."""
    if not valid_tree(path):
        return {"loi": "Invalid path."}
    path = path.rstrip("/")  # `link/` là đi vào thư mục đích, không phải xoá link
    if not path:
        return {"loi": SSH_BLOCKED}
    body, error = remote_run.ssh_remote(host, script_delete_ask(path, path.rpartition("/")[0] or "/"))
    if error:
        return {"loi": error}
    kind, number = body.decode().split()
    number = max(int(number) - 1, 0)
    code, now = secrets.token_urlsafe(24), time.time()
    for k in [k for k, v in ssh_delete_pending.items() if v["het"] < now]:
        del ssh_delete_pending[k]
    ssh_delete_pending[code] = {"host": host, "duong": path, "kieu": kind, "so": number, "het": now + SSH_DELETE_TTL}
    return {"ma": code, "kieu": kind, "so": min(number, SSH_DELETE_BUFFER), "cat": number > SSH_DELETE_BUFFER}


def ssh_delete(host: str, code: str) -> dict:
    v = ssh_delete_pending.pop(code, None)
    if not v or v["host"] != host or v["het"] < time.time():
        return {"loi": "This confirmation has expired. Nothing was deleted. Try again."}
    _, error = remote_run.ssh_remote(host, script_delete(v["duong"], v["kieu"], v["so"]), limit=SSH_DELETE_SECONDS)
    if error:
        return {"loi": "The Host did not respond. Refresh Files to see what was deleted." if error.startswith("The Host did not respond") else error}
    activity.log_event("SSH-XOA", f"{host} {v['duong']!r} {v['kieu']} {v['so']}")
    return {"ok": True}

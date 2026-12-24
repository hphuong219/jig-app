"""Cây tệp và tệp trên Host: đọc, lưu, tạo, đổi tên, xoá, tải lên, tải về (AC-9, AC-10, AC-39 đến AC-46)."""

from __future__ import annotations

import base64
import re
import secrets
import shlex
import subprocess
import threading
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
SSH_BATCH_IDLE = 900  # FR-319: lô thư mục không có yêu cầu nào trong 15 phút thì bỏ (ghi dòng nhật ký «bỏ dở» nếu đã tạo cây)
SSH_BATCH_MAX = 20  # số lô đang mở cùng lúc; quá thì bỏ lô cũ nhất
SSH_BATCH_SECONDS = 60  # bước kiem/tao duyệt tới 2000 tệp và thư mục trên Host
SSH_BATCH_SHOWN = 50  # số tên hỏng, link, chỗ xung đột trả về trang
ssh_batches: dict = {}  # FR-319: mã lô → lô thư mục đang tải; cả Mac, không theo Project (như ssh_fetch)
ssh_batch_lock = threading.Lock()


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


def script_place(target: str, overwrite: bool, inside: bool) -> tuple:
    """AC-776: (kiểm đích, đặt tệp tạm $t vào đích), chạy trên Host; kiểm đích dùng trước khi nhận và lại sau khi nhận đủ. inside: tệp của lô thư mục, không đi qua link.
    vd: script_place('"$f"', False, False) → tên đã có thì in SSH_WAIT, thoát 4, đích giữ nguyên; chưa có thì tạo mới bằng `ln` (hỏng nếu tên đã có), Host không có hard link thì `set -C`."""
    err = remote_run.bridge_error
    link = f"[ ! -L {target} ] || {err('A link with this name exists on the Host. Nothing was written through it.')}; " if inside else ""
    known = link + f"[ ! -d {target} ] || {err('A folder with this name already exists.')}; "
    free = known + f"{{ [ ! -e {target} ] && [ ! -L {target} ]; }} || {{ echo {SSH_WAIT} >&2; exit 4; }}; "
    failed = err("Could not write this file on the Host. Nothing was replaced.")
    create = (f"{free}if ln -n \"$t\" {target} 2>/dev/null; then "
              f"[ ! -d {target} ] || {{ rm -f {target}\"/${{t##*/}}\"; {err('A folder with this name already exists.')}; }}; "  # thư mục vừa hiện: ln đặt vào trong nó
              f"else {free}(set -C; {{ exec 3> {target}; }} 2>/dev/null || exit 4; cat \"$t\" >&3 || exit 5); "
              f"case $? in 0) ;; 5) rm -f {target}; {failed};; *) {free}{failed};; esac; fi")
    if not overwrite:
        return free, create
    # Ghi đè: chép tại chỗ để giữ quyền, chủ; hỏng thì trả bản cũ, không trả được thì giữ bản lưu lại và nói tên
    replace = (f"cp {target} \"$t.cu\" || exit 3; {link}cat \"$t\" > {target} || {{ if cat \"$t.cu\" > {target}; then echo '{config.SSH_BRIDGE}Write failed. The previous version was restored.' >&2; "
               f"else trap 'rm -f \"$t\"' EXIT; echo \"{config.SSH_BRIDGE}Write failed. The previous version is kept in the same folder as ${{t##*/}}.cu\" >&2; fi; exit 3; }}")
    dangling = "" if inside else f"elif [ -L {target} ]; then mv -f \"$t\" {target} || exit 3; "  # link treo: thay chính cái link
    return known, f"{known}if [ -e {target} ]; then {replace}; {dangling}else {create}; fi"


def script_upload_batch(root: str, path: str, n: int, overwrite: bool) -> str:
    """FR-319 (AC-755): tệp của một lô thư mục. `cd -P` vào thư mục cha rồi so `pwd -P` với gốc thật của lô (bước `tao`): thư mục cha
    hay một cấp trên nó thành symlink ra ngoài sau bước kiểm thì không ghi. Sau `cd`, mọi thao tác tính theo thư mục hiện hành (inode thật),
    nên đường đổi thành link giữa chừng cũng không kéo việc ghi ra ngoài. Tệp đích là symlink thì không ghi xuyên qua nó."""
    q = shlex.quote
    parent, _, name = path.rpartition("/")
    check, place = script_place('"$b"', overwrite, True)
    return (f"g={q(root)}; b=./{q(name)}; cd -P -- {q(parent or '/')} 2>/dev/null || {remote_run.bridge_error('This folder no longer exists on the Host.')}; "
            f"case \"$(pwd -P)/\" in \"$g\"/*) ;; *) {remote_run.bridge_error('This folder now points outside the uploaded folder (a link on the Host). Nothing was written.')};; esac; "
            f"[ -w . ] || {remote_run.bridge_error('You do not have permission to write to this folder.')}; "
            f"{check}t=./.fa-len.$$; trap 'rm -f \"$t\" \"$t.cu\"' EXIT; (set -C; : > \"$t\") || exit 3; cat > \"$t\"; "
            f"[ \"$(wc -c < \"$t\" | tr -d ' ')\" = {n} ] || {remote_run.bridge_error('Transfer was incomplete. The file was not changed.')}; "
            f"trap '' HUP PIPE TERM INT; {place}")


def ssh_upload(x) -> dict:
    """Nhận tệp tải lên, đọc từng khối từ trình duyệt sang stdin của ssh. Luôn đọc hết thân yêu cầu, không thì trình duyệt thấy đứt kết nối thay vì đọc được lý do.
    Có header X-Fa-Lo (mã lô của /ssh/len-thu-muc, FR-319): tệp phải thuộc lô, ghi theo script_upload_batch, không ghi dòng SSH-LEN riêng (AC-760)."""
    child = n = int(x.headers.get("Content-Length") or 0)
    host, path, overwrite = x.headers.get("X-Fa-Host", ""), unquote(x.headers.get("X-Fa-Duong", "")), x.headers.get("X-Fa-De") == "1"
    batch_code = x.headers.get("X-Fa-Lo", "")
    name = path.rsplit("/", 1)[-1]
    error = "The Session has closed." if host not in sessions.ssh_sessions else "The file is larger than 4 GB. Use scp." if n > SSH_UPLOAD_LIMIT else "" if path.startswith("/") and valid_path(path) and name not in ("", ".", "..") else "Invalid file name."
    root = ""
    if not error and batch_code:
        error, root = batch_file_check(batch_code, host, path, n, overwrite)
    p = None
    if not error:
        q = shlex.quote(path)
        check, place = script_place('"$f"', overwrite, False)
        command = script_upload_batch(root, path, n, overwrite) if batch_code else (
            f"f={q}; d=$(dirname -- \"$f\"); [ -d \"$d\" ] && [ -w \"$d\" ] || {{ echo '{config.SSH_BRIDGE}You do not have permission to write to this folder.' >&2; exit 3; }}; "
            f"{check}t=\"$d/.fa-len.$$\"; trap 'rm -f \"$t\" \"$t.cu\"' EXIT; (set -C; : > \"$t\") || exit 3; cat > \"$t\"; "
            f"[ \"$(wc -c < \"$t\" | tr -d ' ')\" = {n} ] || {{ echo '{config.SSH_BRIDGE}Transfer was incomplete. The file was not changed.' >&2; exit 3; }}; "
            f"trap '' HUP PIPE TERM INT; {place}")
        p = subprocess.Popen(remote_run.ssh_commands(host, command), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=remote_run.clean_env())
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
    if batch_code:
        batch_file_done(batch_code, path, n, overwrite)  # AC-760: một dòng cho cả lô ở bước `xong`
    else:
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


# ── FR-319: tải cả thư mục lên Host (POST /ssh/len-thu-muc). Trang gửi danh sách; cầu kiểm tên, trần, symlink rồi tạo cây; từng tệp đi /ssh/len kèm X-Fa-Lo.

def shown_name(x) -> str:
    """Tên hỏng hiện cho người đọc: ký tự điều khiển và surrogate lẻ thành mã thoát, không làm vỡ JSON hay nhật ký."""
    s = (x if isinstance(x, str) else repr(x))[:300].encode("utf-8", "backslashreplace").decode("utf-8")
    return "".join(c if 32 <= ord(c) != 127 else f"\\x{ord(c):02x}" for c in s)


def valid_segment(name) -> bool:
    try:
        return isinstance(name, str) and valid_new_name(name)
    except UnicodeEncodeError:  # surrogate lẻ từ JSON
        return False


def batch_plan(dest, name, dirs, files) -> dict:
    """AC-755, AC-756: kiểm cả lô ở cầu trước mọi lệnh ssh. Trả {"loi": …} hay {"duong", "tep": {đường tuyệt đối: (rel, cỡ)}, "thu_muc": [rel, cha trước con]}."""
    if not isinstance(dest, str) or not valid_tree(dest) or not isinstance(name, str) or not isinstance(dirs, list) or not isinstance(files, list):
        return {"loi": "Invalid request."}
    if len(files) > SSH_MAX_FILE or len(dirs) > SSH_MAX_FILE:
        return {"loi": f"This folder has more than {SSH_MAX_FILE} files or {SSH_MAX_FILE} folders. Nothing was uploaded. Upload it in parts or use scp.", "tran": SSH_MAX_FILE}
    root = remote_run.connect_remote(dest.rstrip("/") or "/", name)
    bad = [] if valid_segment(name) else [name]
    folders, sizes, total = set(), {}, 0

    def good(rel) -> bool:
        if not isinstance(rel, str) or not all(valid_segment(s) for s in rel.split("/")) or len(root) + 1 + len(rel) > 1024:
            bad.append(rel)
            return False
        return True

    for f in files:
        rel, size = (f.get("rel"), f.get("co")) if isinstance(f, dict) else (None, None)
        if not isinstance(size, int) or isinstance(size, bool) or size < 0:
            return {"loi": "Invalid request."}
        if good(rel):
            if rel in sizes:
                bad.append(rel)
            sizes[rel] = size
            total += size
    for rel in dirs:
        if good(rel):
            folders.add(rel)
    if bad:
        return {"loi": "Some names cannot be used on the Host (.., control characters, or longer than 255 bytes). Nothing was uploaded.",
                "ten_hong": [shown_name(x) for x in bad[:SSH_BATCH_SHOWN]], "so_hong": len(bad)}
    if total > SSH_UPLOAD_LIMIT:
        return {"loi": "This folder is larger than 4 GB in total. Nothing was uploaded. Upload it in parts or use scp.", "tran_byte": SSH_UPLOAD_LIMIT}
    for rel in [*sizes, *list(folders)]:
        parts = rel.split("/")
        folders.update("/".join(parts[:i]) for i in range(1, len(parts)))
    both = sorted(folders & set(sizes))
    if both:
        return {"loi": "Some names are both a file and a folder in what you chose. Nothing was uploaded.", "xung_dot": both[:SSH_BATCH_SHOWN]}
    return {"duong": root, "tep": {remote_run.connect_remote(root, r): (r, s) for r, s in sizes.items()}, "thu_muc": sorted(folders, key=lambda r: (r.count("/"), r))}


def script_folder_check(dest: str, name: str) -> str:
    """Bước kiem, chỉ đọc. stdin: một dòng mỗi mục `D rel` (thư mục) hay `F rel` (tệp); tên đã qua batch_plan nên không có xuống dòng.
    Ra: `C 0|1` (đích đã có chưa), rồi `T rel` (tệp trùng), `L rel` (symlink), `X rel` (tệp chỗ cần thư mục hay ngược lại); `L .`/`X .` là chính đích."""
    return (f"cd -- {shlex.quote(dest)} 2>/dev/null || {remote_run.bridge_error('This folder no longer exists on the Host.')}; n={shlex.quote(name)}; "
            "if [ -L \"$n\" ]; then echo 'L .'; cat >/dev/null; exit 0; fi; "
            f"if [ ! -e \"$n\" ]; then [ -w . ] && [ -x . ] || {remote_run.bridge_error('You do not have permission to write to this folder.')}; echo 'C 0'; cat >/dev/null; exit 0; fi; "
            "[ -d \"$n\" ] || { echo 'X .'; cat >/dev/null; exit 0; }; "
            f"cd -P -- \"./$n\" 2>/dev/null || {remote_run.bridge_error('Could not open this folder on the Host.')}; echo 'C 1'; "
            "while IFS= read -r l; do p=${l#? }; case $l in "
            "D\\ *) if [ -L \"$p\" ]; then printf 'L %s\\n' \"$p\"; elif [ -e \"$p\" ] && [ ! -d \"$p\" ]; then printf 'X %s\\n' \"$p\"; fi;; "
            "F\\ *) if [ -L \"$p\" ]; then printf 'L %s\\n' \"$p\"; elif [ -d \"$p\" ]; then printf 'X %s\\n' \"$p\"; elif [ -e \"$p\" ]; then printf 'T %s\\n' \"$p\"; fi;; "
            "esac; done")


def script_folder_create(dest: str, name: str) -> str:
    """Bước tao. stdin: thư mục con, một dòng mỗi cái, cha trước con. Kiểm lại cả cây trước khi tạo gì bên trong (link hay tệp chen vào sau bước kiem);
    rồi `mkdir` từng cấp, kiểm `-L` ngay trước mỗi cấp. Ra `G <pwd -P của đích>` khi xong, hay `L|X|M rel` khi dừng."""
    return (f"l=$(cat); cd -P -- {shlex.quote(dest)} 2>/dev/null || {remote_run.bridge_error('This folder no longer exists on the Host.')}; e=$(pwd -P); n={shlex.quote(name)}; "
            "if [ -L \"$n\" ]; then echo 'L .'; exit 0; elif [ -d \"$n\" ]; then :; elif [ -e \"$n\" ]; then echo 'X .'; exit 0; "
            f"else [ -w . ] && [ -x . ] || {remote_run.bridge_error('You do not have permission to write to this folder.')}; "
            f"mkdir -- \"$n\" 2>/dev/null || {{ [ -d \"$n\" ] && [ ! -L \"$n\" ]; }} || {remote_run.bridge_error('Could not create the folder on the Host.')}; fi; "
            f"cd -P -- \"./$n\" 2>/dev/null || {remote_run.bridge_error('Could not open this folder on the Host.')}; "
            "[ \"$(pwd -P)\" = \"${e%/}/$n\" ] || { echo 'L .'; exit 0; }; "  # đích bị thay bằng link giữa mkdir và cd
            "m=$(printf '%s\\n' \"$l\" | while IFS= read -r p; do [ -n \"$p\" ] || continue; "
            "if [ -L \"$p\" ]; then printf 'L %s\\n' \"$p\"; elif [ -e \"$p\" ] && [ ! -d \"$p\" ]; then printf 'X %s\\n' \"$p\"; fi; done); "
            "[ -z \"$m\" ] || { printf '%s\\n' \"$m\"; exit 0; }; "
            "m=$(printf '%s\\n' \"$l\" | while IFS= read -r p; do [ -n \"$p\" ] || continue; "
            "if [ -L \"$p\" ]; then printf 'L %s\\n' \"$p\"; break; elif [ -d \"$p\" ]; then :; elif [ -e \"$p\" ]; then printf 'X %s\\n' \"$p\"; break; "
            "elif ! mkdir -- \"$p\" 2>/dev/null && { [ ! -d \"$p\" ] || [ -L \"$p\" ]; }; then printf 'M %s\\n' \"$p\"; break; fi; done); "
            "[ -z \"$m\" ] || { printf '%s\\n' \"$m\"; exit 0; }; "
            "printf 'G %s\\n' \"$(pwd -P)\"")


def batch_marks(body: bytes) -> list:
    return [(x[0], x[2:]) for x in body.decode("utf-8", "replace").split("\n") if len(x) >= 2 and x[1] == " "]


def batch_problem(marks: list) -> dict | None:
    """Link hay xung đột tệp/thư mục trên Host: từ chối cả lô (AC-755), không ghi xuyên link."""
    links = [p for k, p in marks if k == "L"]
    if links:
        return {"loi": ("This folder is a link on the Host." if links == ["."] else "Some folders or files on the Host are links.") + " Jig does not write through links, so nothing was uploaded.",
                "lien_ket": links[:SSH_BATCH_SHOWN], "so_lien_ket": len(links)}
    clash = [p for k, p in marks if k == "X"]
    if clash:
        return {"loi": ("A file with this name already exists in this folder." if clash == ["."] else "Some names are a file on one side and a folder on the other.") + " Nothing was uploaded.",
                "xung_dot": clash[:SSH_BATCH_SHOWN], "so_xung_dot": len(clash)}
    made = [p for k, p in marks if k == "M"]
    if made:
        return {"loi": "Could not create a folder on the Host. You may not have permission.", "khong_tao": made[:1]}
    return None


def batch_log(v: dict, end: str = "") -> None:
    """AC-760: một dòng mỗi lô, chỉ đường gốc và số đếm, không tên tệp, không nội dung."""
    activity.log_event("SSH-LEN-TM", f"{v['host']} {v['duong']} {len(v['xong'])}/{len(v['tep'])} files, {v['byte']} bytes, {v['ghi_de']} overwritten" + (f", {end}" if end else ""))


def batch_create_failed(v: dict, why: str) -> None:
    """AC-760: tao hỏng sau khi lệnh ssh đã chạy có thể để lại thư mục dở trên Host: ghi một dòng (một lần mỗi lô), không tên tệp, không nội dung."""
    with ssh_batch_lock:
        first, v["hong"] = not v.get("hong"), True
    if first:
        activity.log_event("SSH-LEN-TM", f"{v['host']} {v['duong']} create folders failed, partial folders may remain (count unknown): {shown_name(why)[:80]}")


def batch_purge(room: bool = False) -> None:
    """Bỏ lô hết hạn; room thì bỏ thêm lô cũ nhất để còn chỗ cho một lô mới (tối đa SSH_BATCH_MAX)."""
    now = time.time()
    with ssh_batch_lock:
        live = sorted((k for k in ssh_batches if ssh_batches[k]["het"] >= now), key=lambda k: ssh_batches[k]["het"])
        drop = [k for k in ssh_batches if ssh_batches[k]["het"] < now] + (live[:max(len(live) - SSH_BATCH_MAX + 1, 0)] if room else [])
        gone = [ssh_batches.pop(k) for k in drop]
    for v in gone:
        if v["goc"]:
            batch_log(v, "abandoned")


def batch_check(host: str, d: dict) -> dict:
    plan = batch_plan(d.get("dich"), d.get("ten"), d.get("dirs"), d.get("files"))
    if "loi" in plan:
        return plan
    dest, name = str(d["dich"]).rstrip("/") or "/", str(d["ten"])
    stdin_data = "".join(f"D {r}\n" for r in plan["thu_muc"]) + "".join(f"F {r}\n" for r, _ in plan["tep"].values())
    body, error = remote_run.ssh_remote(host, script_folder_check(dest, name), stdin_data.encode("utf-8"), limit=SSH_BATCH_SECONDS)
    if error:
        return {"loi": error}
    marks = batch_marks(body)
    problem = batch_problem(marks)
    if problem:
        return problem
    if ("C", "0") not in marks and ("C", "1") not in marks:
        return {"loi": "The Host reported an error. The action did not finish."}
    exists = ("C", "1") in marks
    same = sorted(p for k, p in marks if k == "T")
    code = secrets.token_urlsafe(24)
    batch_purge(room=True)
    with ssh_batch_lock:
        ssh_batches[code] = {"host": host, "dich": dest, "ten": name, "duong": plan["duong"], "thu_muc": plan["thu_muc"], "tep": {k: s for k, (_, s) in plan["tep"].items()},
                             "trung": {remote_run.connect_remote(plan["duong"], r) for r in same}, "co": exists, "de": "", "goc": "", "xong": set(), "byte": 0, "ghi_de": 0,
                             "het": time.time() + SSH_BATCH_IDLE}
    return {"ma": code, "duong": plan["duong"], "co": exists, "trung": same, "so_trung": len(same), "so_tep": len(plan["tep"]), "so_thu_muc": len(plan["thu_muc"]),
            "byte": sum(s for _, s in plan["tep"].values())}


def batch_create(code: str, v: dict, choice: str) -> dict:
    """Bước tao, sau khi người dùng chọn (AC-754). Đích chưa có thì không cần chọn. Gọi lại khi đã tạo thì trả lại gốc, không tạo lần nữa."""
    if v["goc"]:
        return {"ok": True, "duong": v["duong"], "goc": v["goc"], "de": v["de"]}
    if v["co"] and choice not in ("ghi_de", "bo_qua"):
        return {"loi": "Choose to overwrite or skip existing files."}
    body, error = remote_run.ssh_remote(v["host"], script_folder_create(v["dich"], v["ten"]), ("\n".join(v["thu_muc"]) + "\n").encode("utf-8"), limit=SSH_BATCH_SECONDS)
    if error:
        batch_create_failed(v, error)
        return {"loi": error}
    marks = batch_marks(body)
    problem = batch_problem(marks)
    if problem:
        batch_create_failed(v, "link" if "lien_ket" in problem else "name conflict" if "xung_dot" in problem else "mkdir failed")
        return problem
    real = next((p for k, p in marks if k == "G"), "")
    if not real.startswith("/") or not valid_path(real):
        batch_create_failed(v, "unexpected Host output")
        return {"loi": "The Host reported an error. The action did not finish."}
    with ssh_batch_lock:
        v.update(goc=real, de=choice if v["co"] else "bo_qua", het=time.time() + SSH_BATCH_IDLE)
    return {"ok": True, "duong": v["duong"], "goc": real, "de": v["de"]}


def batch_finish(code: str, cancelled: bool) -> dict:
    """Bước xong: ghi một dòng nhật ký cho cả lô rồi quên lô. Huỷ ở hộp hỏi (chưa tạo gì) thì không ghi dòng nào."""
    with ssh_batch_lock:
        v = ssh_batches.pop(code, None)
    if not v:
        return {"ok": True, "so": 0}
    if v["goc"]:
        batch_log(v, "cancelled" if cancelled else "")
    return {"ok": True, "so": len(v["xong"]), "tong": len(v["tep"]), "byte": v["byte"], "ghi_de": v["ghi_de"]}


def batch_file_check(code: str, host: str, path: str, n: int, overwrite: bool) -> tuple:
    """/ssh/len của một lô: tệp phải có trong danh sách đã kiểm, đúng cỡ đã khai, đã qua bước tao; ghi đè chỉ khi người dùng chọn và tệp là tệp trùng."""
    with ssh_batch_lock:
        v = ssh_batches.get(code)
        if not v or v["host"] != host or v["het"] < time.time():
            return "This upload has expired. Nothing more was sent. Try again.", ""
        if not v["goc"]:
            return "Invalid request.", ""
        if path not in v["tep"]:
            return "This file is not part of the folder being uploaded.", ""
        if v["tep"][path] != n:
            return "This file changed on the Mac after it was chosen. It was not uploaded.", ""
        if overwrite and (v["de"] != "ghi_de" or path not in v["trung"]):
            return "Invalid request.", ""
        v["het"] = time.time() + SSH_BATCH_IDLE
        return "", v["goc"]


def batch_file_done(code: str, path: str, n: int, overwrite: bool) -> None:
    with ssh_batch_lock:
        v = ssh_batches.get(code)
        if v and path not in v["xong"]:
            v["xong"].add(path)
            v["byte"] += n
            v["ghi_de"] += overwrite


def ssh_upload_folder(d: dict) -> dict:
    """POST /ssh/len-thu-muc (FR-319), bọc typed_write ở __init__. buoc: kiem → (hộp hỏi ở trang) → tao → từng tệp /ssh/len kèm X-Fa-Lo → xong."""
    host, step = str(d.get("host") or ""), d.get("buoc")
    batch_purge()
    if step == "kiem":
        return batch_check(host, d)
    if step not in ("tao", "xong"):
        return {"loi": "Invalid request."}
    code = str(d.get("ma") or "")
    with ssh_batch_lock:
        v = ssh_batches.get(code)
    if not v or v["host"] != host:  # host khác: typed_write đã kiểm env theo host của thân, nên mã của lô PROD không đi được bằng host env thấp
        return {"loi": "This upload has expired. Nothing more was sent. Try again.", "het_han": True}
    return batch_create(code, v, str(d.get("de") or "")) if step == "tao" else batch_finish(code, d.get("huy") is True)

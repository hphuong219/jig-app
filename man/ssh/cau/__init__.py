"""Màn SSH (FR-215): Phiên, terminal (pty, WebSocket), Explorer, editor, cổng, không gian, lệnh lưu. Mọi đường đã có tiền tố /ssh và đều của cả Mac.
Trang /ssh là màn Midnight (PRD Jig Midnight §4.7, FR-205 đến FR-208): man/ssh/trang/sh.html, sh.css, sh.js (ES module) cùng hai module sh-lib.js,
sh-term.js phục vụ ở /ssh/sh-lib.js, /ssh/sh-term.js. Hàng host và Explorer nằm trong màn (FR-205).
Trang 1.22 (ssh.html, ssh.css, js/ theo js/THU_TU) giữ ở /ssh/cu làm đường lui một bản phát hành; cửa sổ phụ /ssh/tach (FR-90) vẫn dùng pty.js, phien.js của nó."""

from __future__ import annotations

import json
import threading
from pathlib import Path

import du_an

from cau import config, confirm, pages
from man.ssh.cau import add_host, ask, copy_paste, events, files, finder, mac_tmux, machines, network, ports, preview, pty, sessions, workdir, workspace

SSH_PAGE_DIR = Path(__file__).resolve().parent.parent / "trang"  # HTML, CSS, JS của màn SSH (FR-70). CSP chỉ cho nội tuyến nên cầu ghép lúc khởi động
SSH_CM = Path(config.BRIDGE_FILE).resolve().parent / "ssh_cm.js"  # CodeMirror đóng gói, nguồn ở ssh_cm/
PREFIX = ("/ssh",)


def ssh_js(goc: Path = SSH_PAGE_DIR) -> str:
    """JS của màn SSH: các module ở js/ nối theo đúng thứ tự trong js/THU_TU (FR-72, ADR-5), một tên mỗi dòng."""
    thu_tu = [t.strip() for t in (goc / "js" / "THU_TU").read_text(encoding="utf-8").splitlines() if t.strip()]
    return "".join((goc / "js" / t).read_text(encoding="utf-8") for t in thu_tu)


def tach_js(goc: Path = SSH_PAGE_DIR) -> str:
    """JS cửa sổ phụ của một tab terminal (FR-90): tệp kể trong tach/THU_TU, đường tương đối với trang/. Dùng lại pty.js, phien.js của màn SSH."""
    thu_tu = [t.strip() for t in (goc / "tach" / "THU_TU").read_text(encoding="utf-8").splitlines() if t.strip()]
    return "".join((goc / t).read_text(encoding="utf-8") for t in thu_tu)


PAGE_SSH = ((SSH_PAGE_DIR / "ssh.html").read_text(encoding="utf-8")
            .replace("__SSH_CSS__", (SSH_PAGE_DIR / "ssh.css").read_text(encoding="utf-8"))
            .replace("__SSH_JS__", ssh_js())
            .replace("__SSH_TERM__", pty.page_head()))  # đường pty: xterm.js và bộ gõ của trang (ADR-1); đường ttyd: rỗng, trang như trước
# FR-205: màn Midnight. Theme và ui.css ở __MIDNIGHT__ (pages.tool_page), CSS màn trong @layer man, xterm.js ở __SSH_TERM__
PAGE_SSH_M = pages.page_file(SSH_PAGE_DIR, "sh", SSH_PAGE_DIR / "sh.css").replace("__SSH_TERM__", pty.page_head())
MODULES = {"/ssh/sh-lib.js": SSH_PAGE_DIR / "sh-lib.js", "/ssh/sh-term.js": SSH_PAGE_DIR / "sh-term.js"}  # module ES của màn (CSP script-src 'self')
PAGE_SSH_TACH = ((SSH_PAGE_DIR / "tach" / "tach.html").read_text(encoding="utf-8")
                 .replace("__TACH_CSS__", (SSH_PAGE_DIR / "tach" / "tach.css").read_text(encoding="utf-8"))
                 .replace("__TACH_JS__", tach_js())
                 .replace("__SSH_TERM__", pty.page_head()))  # đường ttyd: không có xterm.js, trang tự báo không tách được

q1 = lambda q, k: q.get(k, [""])[0]
html = "text/html; charset=utf-8"
js = "text/javascript; charset=utf-8"


def pty_socket(h, q):  # WebSocket của terminal (ADR-1, FR-73): Host, Origin, cookie sai thì 403, không mở PTY
    if config.TERM_MODE != "pty" or pty.upgrade_refusal(h.headers, h.HOST_WAIT, h.ALLOWED_ORIGIN):
        return h._json({"loi": "Forbidden"}, 403)
    return pty.serve(h, q)


def pty_only(run):
    """Đường chỉ có ở đường pty; đường ttyd trả 404 như 1.22."""
    return lambda h, q: run(h, q) if config.TERM_MODE == "pty" else h._json({"loi": "Not found"}, 404)


def sse(h, q):  # SSE (FR-75, ADR-4): ảnh đủ như /ssh/trang-thai mỗi khi đổi
    if not h._same_origin_read():
        return h._json({"loi": "Accepted only from the bridge pages"}, 403)
    return events.status_stream(h)


def page_m(h, q):
    """Màn SSH Midnight. Trang của cả Mac nên không có Project; env cho hộp Add host (JIG_ENVS): env thấp của Project + PROD luôn có
    (D-80, FR-243, AC-423): host PROD là việc của Mac, không theo Project hay nguồn nào."""
    envs = json.dumps([str(e).upper() for e in du_an.envs_man(True)]).replace("<", "\\u003c")
    return h._send(pages.tool_page(PAGE_SSH_M, f"window.JIG_ENVS={envs};\n" + pages.JS_SHARED), html)


def module_file(path: str):
    """Đọc mỗi lần như /ui/jig.js (cau/pages.module): sửa màn khi phát triển không phải khởi động lại cầu."""
    return lambda h, q: h._send(MODULES[path].read_bytes(), js)


def typed_write(fn):
    """FR-171 (AC-264): ghi trên Host PREPROD, PROD (lưu, tạo, đổi tên, xoá tệp) phải gõ tên env ở trường xac_nhan, kể cả khi trang gửi thẳng.
    Env của host theo add_host.host_env (trang dùng cùng bảng qua GET /ssh/them-host). Thiếu hay sai thì không gửi gì tới Host."""
    def run(h, d):
        refuse = confirm.typed(add_host.host_env(str(d.get("host") or "")), d)
        return h._json(refuse) if refuse else fn(h, d)
    return run


def upload(h):
    """POST /ssh/len (thân thô): như typed_write, tên env gõ ở header X-Fa-Xac-Nhan. Bị từ chối thì vẫn đọc hết thân để trình duyệt đọc được lý do."""
    refuse = confirm.typed(add_host.host_env(h.headers.get("X-Fa-Host", "")), {"xac_nhan": h.headers.get("X-Fa-Xac-Nhan", "")})
    if not refuse:
        return h._json(files.ssh_upload(h))
    left = int(h.headers.get("Content-Length") or 0)
    while left > 0:
        k = h.rfile.read(min(65536, left))
        if not k:
            break
        left -= len(k)
    return h._json(refuse)


def drop_spaces(h, d):
    with sessions.ssh_lock:
        open_ = set(sessions.ssh_sessions)
    workspace.ws_drop([x for x in workspace.ws_read() if x not in open_])
    return h._json({"ok": True})


ROUTES = {
    ("GET", "/ssh"): page_m,  # FR-205: màn Midnight
    **{("GET", p): module_file(p) for p in MODULES},
    ("GET", "/ssh/cu"): lambda h, q: h._send(PAGE_SSH.replace("__CSS__", pages.CSS).replace("__CHUNG__", pages.JS_SHARED).encode("utf-8"), html),  # trang 1.22, đường lui
    ("GET", "/ssh/them-host"): lambda h, q: h._json(add_host.ssh_hosts_info()),  # FR-205 Add host (AC-672, D-G16: bỏ gitlab_tat của AC-641)
    ("GET", "/ssh/tach"): lambda h, q: h._send(PAGE_SSH_TACH.replace("__CSS__", pages.CSS).replace("__CHUNG__", pages.JS_SHARED).encode("utf-8"), html),  # FR-90
    ("GET", "/ssh/cm.js"): lambda h, q: h._send(SSH_CM.read_bytes(), js),
    ("GET", "/ssh/pty"): pty_socket,
    ("GET", "/ssh/pty/cookie"): pty_only(lambda h, q: h._json({"ok": True})),
    **{("GET", p): pty_only(lambda h, q, p=p: h._send(pty.STATIC[p].read_bytes(), js)) for p in pty.STATIC},  # xterm.js vendor và bộ gõ, không gọi mạng
    ("GET", "/ssh/trang-thai"): lambda h, q: h._json(events.status_snapshot()),
    ("GET", "/ssh/su-kien"): sse,
    ("GET", "/ssh/khong-gian"): lambda h, q: h._json(workspace.ws_view()),
    ("GET", "/ssh/lenh-luu"): lambda h, q: h._json({"lenh": workspace.saved_commands(q1(q, "host"))}),
    ("GET", "/ssh/cong"): lambda h, q: h._json(ports.ssh_port_view(q1(q, "host"), "kiem" in q)),
    ("GET", "/ssh/cong/nghe"): lambda h, q: h._json(ports.ssh_port_listening(q1(q, "host"))),
    ("GET", "/ssh/tai"): lambda h, q: files.ssh_fetch_serve(h, q1(q, "ma")),
    ("POST", "/ssh/mo-config"): lambda h, d: h._json(machines.ssh_open_config()),  # màn Open a Host: Open ~/.ssh/config (P:657)
    ("POST", "/ssh/mo"): lambda h, d: h._json(sessions.ssh_open(str(d["host"]))),
    ("POST", "/ssh/tat"): lambda h, d: h._json(sessions.ssh_end_on_host(str(d["host"])) if d.get("tren_host") is True else sessions.ssh_close(str(d["host"]))),
    ("POST", "/ssh/thu-muc"): lambda h, d: h._json(files.ssh_dir(str(d["host"]), str(d.get("duong") or ""))),
    ("POST", "/ssh/thu-muc-nhieu"): lambda h, d: h._json(files.ssh_dirs(str(d["host"]), d.get("ds"))),  # FR-208, AC-301: một lệnh ssh cho ≤ 20 thư mục mỗi lượt đọc lại
    ("POST", "/ssh/them-host"): lambda h, d: h._json(add_host.ssh_add_host(str(d.get("host") or d.get("ten") or ""), str(d.get("env") or ""), str(d.get("bastion") or ""), d.get("include") is True)),  # FR-205 Add host: ~/.ssh/jig_hosts
    ("POST", "/ssh/xem-phu"): lambda h, d: h._json(preview.ssh_view_preview(str(d["host"]), str(d["goc"]), d.get("ds"), d.get("toan") is True)),
    ("POST", "/ssh/tep"): lambda h, d: h._json(files.ssh_files(str(d["host"]), str(d.get("duong") or ""), bool(d.get("cuoi")))),
    ("POST", "/ssh/luu"): typed_write(lambda h, d: h._json(files.ssh_save(str(d["host"]), str(d["duong"]), str(d["chu"]), str(d.get("ban") or ""), bool(d.get("crlf")), bool(d.get("de")), bool(d.get("tao"))))),
    ("POST", "/ssh/tai-ve"): lambda h, d: h._json(files.ssh_fetch_make(str(d["host"]), str(d["duong"]), bool(d.get("thu_muc")))),
    ("POST", "/ssh/tao"): typed_write(lambda h, d: h._json(files.ssh_create(str(d["host"]), str(d.get("cha") or ""), str(d.get("ten") or ""), str(d.get("kieu") or "")))),
    ("POST", "/ssh/doi-ten"): typed_write(lambda h, d: h._json(files.ssh_rename(str(d["host"]), str(d.get("duong") or ""), str(d.get("ten") or "")))),
    ("POST", "/ssh/len-thu-muc"): typed_write(lambda h, d: h._json(files.ssh_upload_folder(d))),  # FR-319: kiem, tao, xong của lô thư mục; mọi bước gõ env ở PREPROD, PROD (AC-759)
    ("POST", "/ssh/xoa-hoi"): lambda h, d: h._json(files.ssh_delete_ask(str(d["host"]), str(d.get("duong") or ""))),
    ("POST", "/ssh/xoa"): typed_write(lambda h, d: h._json(files.ssh_delete(str(d["host"]), str(d.get("ma") or "")))),
    ("POST", "/ssh/noi-lai"): lambda h, d: h._json(sessions.ssh_reconnect(str(d["host"]), str(d.get("cay") or ""))),
    ("POST", "/ssh/gia-han"): lambda h, d: h._json(sessions.ssh_extend(str(d["host"]), d.get("gio"))),
    ("POST", "/ssh/tab"): lambda h, d: h._json(mac_tmux.ssh_tabs(str(d["host"]), str(d.get("lam") or ""), str(d.get("id") or ""), str(d.get("thu_muc") or ""), str(d.get("ten") or ""))),
    ("POST", "/ssh/hoi-claude"): lambda h, d: h._json(ask.ask_claude(str(d["host"]), str(d.get("chu") or ""), str(d.get("thu_muc") or ""))),  # FR-107, FR-111
    ("POST", "/ssh/go"): lambda h, d: h._json(copy_paste.ssh_type(str(d["host"]), str(d.get("chu") or ""))),
    ("POST", "/ssh/cwd"): lambda h, d: h._json(workdir.ssh_cwd(str(d["host"]))),
    ("POST", "/ssh/chep-term"): lambda h, d: h._json(copy_paste.ssh_copy_terminal(str(d["host"]), str(d.get("tab") or ""))),
    ("POST", "/ssh/cong"): lambda h, d: h._json(ports.ssh_port_open(str(d["host"]), str(d.get("kieu") or ""), d.get("mac"), d.get("xa"), str(d.get("dich") or ""))),
    ("POST", "/ssh/cong/dong"): lambda h, d: h._json(ports.ssh_port_close(str(d["host"]), str(d.get("id") or ""))),
    ("POST", "/ssh/cong/lai"): lambda h, d: h._json(ports.ssh_port_again(str(d["host"]), str(d.get("id") or ""))),
    ("POST", "/ssh/cong/luu"): lambda h, d: h._json(workspace.ssh_port_save(str(d["host"]), str(d.get("id") or ""), d.get("luu") is True, str(d.get("spec") or ""))),
    ("POST", "/ssh/khong-gian"): lambda h, d: h._json(workspace.ssh_ws_page(str(d["host"]), d.get("tep"), str(d.get("cay") or ""))),
    ("POST", "/ssh/khong-gian/bo"): drop_spaces,
    ("POST", "/ssh/khoi-phuc"): lambda h, d: h._json(workspace.ssh_restore([str(x) for x in d.get("hosts") or []])),
    ("POST", "/ssh/lenh-luu"): lambda h, d: h._json(workspace.ssh_command_add(str(d["host"]), str(d.get("ten") or ""), str(d.get("lenh") or ""))),
    ("POST", "/ssh/lenh-luu/xoa"): lambda h, d: h._json(workspace.ssh_command_delete(str(d["host"]), str(d.get("id") or ""))),
    ("POST", "/ssh/gitlab-mo"): lambda h, d: h._json(workspace.ssh_gitlab_open(d.get("url"))),  # AC-645: nút «Open GitLab sign-in»; cầu kiểm lại origin rồi /usr/bin/open
    ("POST", "/ssh/lenh-luu/go"): lambda h, d: h._json(workspace.ssh_command_type(str(d["host"]), str(d.get("id") or ""))),
    ("POST", "/ssh/tim"): lambda h, d: h._json(finder.ssh_search(str(d["host"]), str(d.get("duong") or ""), str(d.get("kieu") or ""), str(d.get("q") or ""))),
    ("POST", "/ssh/huy-tim"): lambda h, d: h._json(finder.ssh_cancel_search(str(d["host"]))),
}
RAW_POST = {  # thân thô, không qua giới hạn và phân tích JSON
    "/ssh/len": upload,  # FR-171: gõ env ở PREPROD, PROD
    "/ssh/dan-anh": lambda h: h._json(copy_paste.ssh_paste_image(h)),  # ảnh thô từ clipboard
}
SCOPE = {**{k: "mac_get" for k in ROUTES if k[0] == "GET"}, **{k: "mac_post" for k in ROUTES if k[0] == "POST"}, **{("POST", p): "mac_post" for p in RAW_POST}}
NEW: dict = {}
BODY_MAX = {"/ssh/luu": lambda: 6 * config.SSH_TEXT_LIMIT,  # chuỗi JSON có thể phình 6 lần với \\uXXXX
            "/ssh/len-thu-muc": lambda: 2 * files.SSH_MAX_FILE * (6 * 1024 + 64) + 65536}  # FR-319: tới 2000 tệp và 2000 thư mục, đường ≤ 1024 ký tự
EXTRA_HEADERS = (lambda path: [("Set-Cookie", pty.cookie_header())] if config.TERM_MODE == "pty" and path in pty.COOKIE_PATHS else [],)  # ADR-1: WebSocket /ssh/pty chỉ nhận trang có cookie này
AFTER_POST = lambda: events.status_changed()  # lệnh SSH có thể đổi trạng thái Phiên: luồng SSE tính lại ngay, ảnh không đổi thì không phát (AC-140)


def startup() -> None:
    if config.TERM_MODE == "pty":
        pty.clean_views()  # phiên xem mồ côi của lần cầu chết trước; phiên gốc giữ nguyên
    workdir.load_cwd_memory()
    threading.Thread(target=workdir.cwd_tick, daemon=True).start()
    threading.Thread(target=network.network_tick, daemon=True).start()


def shutdown() -> None:
    """App thoát: chụp không gian (cả tunnel đang mở) để lần mở sau mở lại được, đóng các khung xem, đóng tunnel. Phiên tmux gốc giữ lại."""
    for x in list(sessions.ssh_sessions):
        try:
            workspace.ws_write_host(x)
        except Exception:  # noqa: BLE001  thoát app không được kẹt vì ảnh không gian
            pass
    for k in list(sessions.ssh_sessions.values()):
        k["p"].terminate()
    for x in list(ports.ssh_ports):
        ports.close_all_ports(x)


STARTUP = (startup,)
SHUTDOWN = (shutdown,)

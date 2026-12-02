"""Đường dẫn, biến môi trường và hằng dùng ở nhiều module. Không import module nào của gói."""

from __future__ import annotations

import os
import re
from pathlib import Path

import do_may
from du_an import ENV_ORDER, SERVICES, SM_ENV
from jig_cfg import PATH_ENV, ROOT, SKILLS

BRIDGE_FILE = str(Path(__file__).resolve().parent.parent / "devops_cau.py")  # __file__ của bản một tệp: mọi đường dẫn cạnh cầu tính từ đây


PORT = int(os.environ.get("CAU_PORT", "8301"))
PLAN_TTL = 600
REQUIRE_PROJECT_HEADER = True  # FR-133: Đường ghi thiếu header X-Jig-Project bị từ chối; Đường ghi chạy ngoài phạm vi Project cũng dừng
CODE_FILE = Path(os.environ.get("CAU_MA_TEP", "~/.config/fa-cau/ma.json")).expanduser()
PROFILE = re.compile(r"^[\w.-]+$")
MISSING_SKILL = "This build of Jig has no Jenkins, Argo or Secret tools. Install a release build.\n"
TMUX = do_may.path_of("tmux")  # FR-83: CAU_TMUX, Setup, cache, PATH, thư mục quen; cầu dò sâu lúc khởi động (setup.apply_tools)
SSH_BIN = do_may.path_of("ssh")
SSH_PORT = int(os.environ.get("CAU_SSH_CONG", "8303"))
SSH_SOCK = "fa-cau"  # socket tmux riêng, không lẫn phiên tmux của người dùng
TERM_MODE = "ttyd" if os.environ.get("CAU_TERM", "").strip().lower() == "ttyd" else "pty"  # ADR-1, FR-89: pty (PTY + WebSocket + xterm.js trong trang) là mặc định; CAU_TERM=ttyd là đường lui tới FR-77
SSH_TIMEOUT = int(os.environ.get("CAU_SSH_HAN", str(4 * 3600)))  # terminal không được chạy thường trực
HOST_NAME = re.compile(r"[A-Za-z0-9_][\w.-]*")  # không cho "-" đầu: ssh sẽ đọc thành tuỳ chọn
SSH_MAX = 6
SSH_MAX_TABS = 6
SSH_PREVIEW_FONT = {"woff2": "font/woff2", "woff": "font/woff", "ttf": "font/ttf", "otf": "font/otf"}
SSH_AUTO_RECONNECT_WAITS = (3, 5, 10, 20, 30, 60, 60, 60)  # chờ sau từng lần tự nối lại khi đã có mạng; hết danh sách thì thôi, chờ người bấm Reconnect
# Mặc định tmux nhảy 5 dòng mỗi nhịp lăn, trên trackpad thành giật. Một dòng mỗi nhịp thì chữ đi theo ngón tay. Một pane mỗi tab nên không cần select-pane.
SSH_SCROLL = [x for table in ("copy-mode", "copy-mode-vi") for key_name, direction in (("WheelUpPane", "scroll-up"), ("WheelDownPane", "scroll-down"))
            for x in (";", "bind", "-T", table, key_name, "send-keys", "-X", "-N", "1", direction)]
# AC-193: đang cuộn (copy-mode) mà gõ thì phím rơi vào bảng copy-mode, không tới shell nên không có chữ. Như Terminal.app: phím in được, Space, Enter,
# Backspace, Tab thì thoát copy-mode, về đáy rồi gửi chính phím đó cho shell (send-keys -H gửi nguyên byte, khỏi trích dẫn). Đặt ở tmux nên đúng cho
# cả cửa sổ chính lẫn cửa sổ phụ và cả hai đường (tmux Mac, tmux Host), client không cần biết pane đang ở chế độ nào. Giữ nguyên: PageUp/PageDown,
# mũi tên, Home/End, q (thoát), chuột (chọn chữ để chép), các phím Ctrl/Meta của tmux. Esc ở bảng vi chỉ bỏ vùng chọn nên cũng gán lại thành thoát.
# Chữ Việt có dấu (IME gửi chữ đã ghép) cũng gán, vì tmux không có ký tự đại diện cho "mọi phím".
# _VI: mã điểm Unicode của chữ Việt có dấu, vì AC-32 cấm chuỗi tiếng Việt trong mã Python
_VI = "".join(map(chr, [224, 225, 7843, 227, 7841, 259, 7857, 7855, 7859, 7861, 7863, 226, 7847, 7845, 7849, 7851, 7853, 232, 233, 7867, 7869, 7865, 234, 7873, 7871, 7875, 7877, 7879, 236, 237, 7881, 297, 7883, 242, 243, 7887, 245, 7885, 244, 7891, 7889, 7893, 7895, 7897, 417, 7901, 7899, 7903, 7905, 7907, 249, 250, 7911, 361, 7909, 432, 7915, 7913, 7917, 7919, 7921, 7923, 253, 7927, 7929, 7925, 273]))
_TYPED = {c: c.encode() for c in map(chr, range(0x21, 0x7f)) if c not in "q" + chr(92)}
_TYPED.update({c: c.encode() for c in _VI + _VI.upper()})
_TYPED.update({"Space": b" ", "Enter": b"\r", "BSpace": b"\x7f", "Tab": b"\t"})
# Trần: lệnh Host đi trong argv của tmux (PTY_COMMAND_MAX), nên bảng phải gọn. Hai bí danh `b` (bind vào bảng copy-mode) và `jt` (thoát rồi gửi byte), và toàn bộ
# các bind nằm trong MỘT chuỗi lệnh do `if -F` cho tmux tự đọc: dấu ngoặc kép không bị shell nhân bốn như từng đối số có dấu nháy đơn, dấu ; trong dấu nháy
# thì khỏi gạch chéo ngược (shell fish đọc khác sh, AC-114). Chỉ bảng emacs, nên đặt mode-keys emacs. Phím q và dấu gạch chéo ngược không gán.
_QUOTE_KEY = lambda k: ("\"'\"" if k == "'" else f"'{k}'") if k in "#$;{}~\"'" else k  # ký tự mà bộ đọc lệnh của tmux hiểu khác thì đặt trong dấu nháy
_BINDS = " ; ".join(f'b {_QUOTE_KEY(key_name)} "jt {" ".join(f"{b:02x}" for b in raw)}"' for key_name, raw in _TYPED.items())
# Lệnh lỗi trong chuỗi tmux làm hỏng cả chuỗi (và tmux Host có thể cũ): cả ba khối chỉ chạy khi tmux báo phiên bản từ 3.2 (#{version} có từ đó; tmux cũ hơn
# cho chuỗi rỗng nên bỏ qua êm, chỉ mất tính năng gõ-lại).
_TMUX_NEW = "#{||:#{m:3.[2-9]*,#{version}},#{m:[4-9].*,#{version}}}"
SSH_TYPE_BACK = [";", "if", "-F", _TMUX_NEW, "set -s command-alias[193] 'jt=send-keys -X cancel ; send-keys -H' ; set -s command-alias[194] 'b=bind -T copy-mode' ; set -gw mode-keys emacs",
                 ";", "if", "-F", _TMUX_NEW, _BINDS]
# Đường ttyd (CAU_TERM=ttyd, đường lui) chỉ dùng SSH_WHEEL: ttyd 1.7.7 sập khi argv dài cỡ 6 KB, bảng gõ-lại dài hơn thế
SSH_WHEEL = list(SSH_SCROLL)
SSH_SCROLL += SSH_TYPE_BACK
# Bộ đệm chép mang tên phiên: mọi Host chung một server tmux, Cmd+C ở Host này không được chép chữ vừa chọn ở Host khác.
# Gán lại đúng ba cử chỉ chọn của tmux (kéo, bấm đúp, bấm ba lần) ở cả bảng emacs lẫn vi, giữ nguyên hành vi mặc định trừ tên bộ đệm.
# Lệnh ghép phải nằm trong một tham số: dấu ; đứng riêng trong argv sẽ cắt bind ngay tại đó.
# Tên bộ đệm kèm số cửa sổ tmux: hai tab cùng Host, hay cửa sổ chính và cửa sổ phụ (FR-90), mỗi nơi ⌘C chép chữ chọn ở chính nó.
SSH_COPY_PREFIX = "jig-#{session_name}-#{window_id}-"
# Đường pty xem cửa sổ qua phiên nhóm <phiên gốc>~v<n> (ADR-1), nên tên bộ đệm lấy tên nhóm: nhóm mang tên phiên gốc. Phiên không thuộc nhóm (đường ttyd) vẫn là session_name.
SSH_COPY_NAME = SSH_COPY_PREFIX.replace("#{session_name}", "#{?session_grouped,#{session_group},#{session_name}}")
# Nhả chuột: ở mode-keys emacs tmux bỏ ô góc dưới phải của vùng chọn, nên kéo chọn rồi ⌘C mất ký tự cuối (1.14.3 tới 1.15.1). tmux đọc mode-keys đúng lúc cắt
# chữ, nên đổi sang vi cho riêng lệnh chép. Không đặt vi hẳn: tmux 3.8 ở kiểu vi không tự cuộn khi kéo vượt mép, và bảng gõ-lại (AC-193) là bảng emacs.
SSH_COPY_BINDINGS = [x for table in ("copy-mode", "copy-mode-vi") for x in (
    ";", "bind", "-T", table, "MouseDragEnd1Pane", f"set -w mode-keys vi ; send-keys -X copy-pipe-and-cancel '' '{SSH_COPY_NAME}' ; set -wu mode-keys",
    *(y for key_name, selected in (("DoubleClick1Pane", "select-word"), ("TripleClick1Pane", "select-line"))
      for y in (";", "bind", "-T", table, key_name, f"select-pane ; send-keys -X {selected} ; run-shell -d 0.3 ; send-keys -X copy-pipe-and-cancel '' '{SSH_COPY_NAME}'")))]
SSH_COPY_BINDINGS += [x for key_name, selected in (("DoubleClick1Pane", "select-word"), ("TripleClick1Pane", "select-line")) for x in (
    ";", "bind", "-T", "root", key_name, "select-pane -t = ; if-shell -F '#{||:#{pane_in_mode},#{mouse_any_flag}}' { send-keys -M } "
    f"{{ copy-mode -H ; send-keys -X {selected} ; run-shell -d 0.3 ; send-keys -X copy-pipe-and-cancel '' '{SSH_COPY_NAME}' }}")]
# Bấm đúp chọn cả đường dẫn, URL, tên tệp có . - _ : như Terminal và iTerm; mặc định của tmux coi mọi dấu là ranh giới nên chỉ được một mẩu.
# Dấu ; không được đứng cuối: tmux đọc đối số kết thúc bằng ; là hết lệnh.
SSH_COPY_BINDINGS += [";", "set", "-g", "word-separators", " \"'`()[]{}<>|;,"]
SSH_OPEN_GAP = 0.3  # shell trên Host xếp theo lúc mở: các tab nối lại phải cách nhau, không thì thứ tự trên Host có thể khác ở Mac
SSH_PORTS = range(SSH_PORT, SSH_PORT + SSH_MAX)
SSH_CONTROL_DIR = Path(os.environ.get("CAU_SSH_DK", "~/.config/fa-cau/ssh")).expanduser()  # socket ControlMaster: đường dài quá 104 ký tự thì ssh từ chối
SSH_CTL = f"ControlPath={SSH_CONTROL_DIR}/%n"  # theo tên Host, không theo đích: hai tên cùng một máy không được dùng chung kết nối
SSH_HOOK = "__FA_CAU__"
SSH_BRIDGE = "JIG: "  # câu do chính lệnh của cầu in ra trên Host, người dùng đọc được
SSH_TEXT_LIMIT = 1024 * 1024
UI_DEV = Path(BRIDGE_FILE).resolve().parent / "ui"  # token và component dùng chung. CSP chỉ cho style inline, nên nhúng vào từng trang chứ không dùng link
SSH_IMAGE = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"}  # không có svg: nó chạy được script

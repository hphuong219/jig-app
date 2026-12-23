"""co_lap.py — cô lập tiến trình test khỏi Jig đang chạy của người dùng, dùng chung. Không phải test. Nạp TRƯỚC khi nạp cau (config, activity đọc biến lúc nạp):

    import co_lap  # noqa: F401

Mặc định của cầu trỏ vào đồ thật: nhật ký ~/Library/Logs, trạng thái ~/.config/fa-cau, socket tmux `fa-cau` ở /tmp/tmux-<uid>. Test quên thay một thứ là
ghi vào nhật ký thật hay kill-session Phiên thật. Tệp này đặt sẵn chỗ tạm cho cả ba (HOME bao mọi đường ~/ còn lại); test vẫn đặt đè được sau đó.
TMUX_TMPDIR nằm ở /tmp vì đường socket quá 104 ký tự thì tmux không mở được. Test đổi TMUX_TMPDIR rồi trả lại thì trả về co_lap.TMUX_DIR, không pop:
pop là quay về socket thật. Lúc thoát: tắt mọi server tmux trong chỗ tạm rồi xoá.
"""
import atexit
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

TMP = Path(tempfile.mkdtemp(prefix="jcl", dir="/tmp")).resolve()
TMUX_DIR = str(TMP)


def _don() -> None:
    for sock in TMP.glob("tmux-*/*"):
        subprocess.run(["tmux", "-S", str(sock), "kill-server"], capture_output=True, timeout=5)
    shutil.rmtree(TMP, ignore_errors=True)


atexit.register(_don)
for _k in ("TMUX", "TMUX_PANE", "JIG_DU_AN"):
    os.environ.pop(_k, None)
(TMP / "nha" / "Library" / "Logs").mkdir(parents=True)
(TMP / "cfg").mkdir()
os.environ.update(HOME=str(TMP / "nha"), TMUX_TMPDIR=TMUX_DIR, CAU_NHAT_KY=str(TMP / "nk.log"), CAU_THAO_TAC=str(TMP / "tt.jsonl"), CAU_MA_TEP=str(TMP / "cfg/ma.json"),
                  CAU_KHOA_APP_TEP=str(TMP / "cfg/khoa-app"), CAU_SSH_DK=str(TMP / "dk"), CAU_SSH_CONFIG=str(TMP / "cfg/ssh_config"))

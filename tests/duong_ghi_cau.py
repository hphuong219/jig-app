#!/usr/bin/env python3
"""duong_ghi_cau.py — cầu thật cho tests/duong_ghi.test.cjs: server.Handler, routes, trang như bản phát hành, ở thư mục tạm, cổng tự chọn.

Mặc định yêu cầu POST dừng sau chốt phạm vi và trả {toi: đường, da: Project của phạm vi}: đo chốt mà không chạy việc gì. Header `X-Thu: that` thì chạy cả hàm xử lý.
Mọi tiến trình con, kết nối ra ngoài, tra DNS, kill bị chặn bằng audit hook: không Jenkins, AWS, Argo, GitLab, Keychain thật.
Tự tắt khi stdin đóng.
"""
import atexit
import json
import os
import shutil
import socket
import sys
import tempfile
import threading
from pathlib import Path

G = Path(os.environ.get("JIG_GOC") or Path(__file__).resolve().parent.parent)
sys.path.insert(0, str(G))
sys.dont_write_bytecode = True
T = Path(tempfile.mkdtemp(prefix="jig-dg-"))
atexit.register(shutil.rmtree, T, True)
with socket.socket() as sk:
    sk.bind(("127.0.0.1", 0))
    PORT = sk.getsockname()[1]
for k in [k for k in os.environ if k.startswith(("CAU_", "AWS_")) or k in ("JIG_DU_AN",)]:
    del os.environ[k]
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_KHOA_APP_TEP=str(T / "cfg/app.khoa"),
                  CAU_SSH_DK=str(T / "dk"), CAU_VAI_MAC_DINH="ops", CAU_PORT=str(PORT), JIG_SECURITY_BIN=str(T / "khong-co"), JIG_KEYCHAIN=str(T / "jig.keychain"))
for d in ("goc/.skills/jenkins/scripts", "goc/.skills/aws-sm/scripts", "cfg"):
    (T / d).mkdir(parents=True)
(T / "goc/.skills/jenkins/scripts/jenkins.py").write_text("")
RP = lambda ma, *ten: {t: {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/{t}", "gitlab": f"g/{ma}/{t}"} for t in ten}
PAY = {"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": RP("pay", "svc")}
TOOL = {"ma": "tool", "ten": "Tool", "sm_tag": "tag-tool", "envs": ["DEV", "QA"], "gitlab_nhom": "g/tool", "repos": RP("tool", "svc")}
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [PAY, TOOL], "ghi_de": {}}), encoding="utf-8")


def chan(ten, a):
    if ten in ("subprocess.Popen", "os.system", "os.posix_spawn", "os.fork", "os.exec", "os.kill", "pty.spawn", "socket.connect", "socket.getaddrinfo"):
        raise OSError(f"test: blocked {ten}")


sys.addaudithook(chan)
from http.server import ThreadingHTTPServer  # noqa: E402

import devops_cau  # noqa: E402,F401
import du_an  # noqa: E402
from cau import config, routes, server  # noqa: E402
from man.ssh.cau import copy_paste, files  # noqa: E402

files.ssh_upload = copy_paste.ssh_paste_image = lambda h: {"toi": h.path, "da": ""}  # hai đường thân thô, không qua _post


class H(server.Handler):
    def log_message(self, *a):
        pass

    def _post(self, raw):
        if self.headers.get("X-Thu") == "that":
            return super()._post(raw)
        return self._json({"toi": self.path, "da": du_an.code() if du_an.scoped() else ""})


class Cau(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128


s = Cau(("127.0.0.1", PORT), H)
threading.Thread(target=s.serve_forever, daemon=True).start()
print(json.dumps({"cong": PORT, "du_an": sorted(routes.PROJECT_POST), "mac": sorted(routes.MAC_POST), "trang": sorted(routes.PAGES), "bat_buoc": config.REQUIRE_PROJECT_HEADER}), flush=True)
sys.stdin.read()

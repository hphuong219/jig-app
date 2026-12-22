#!/usr/bin/env python3
"""ssh_env.py — D-80 (FR-243, AC-423): hộp Add host của màn SSH luôn có PROD. page_m đưa window.JIG_ENVS = du_an.envs_man(True): env thấp
của Project giữ thứ tự, thêm đúng một PROD ở cuối, kể cả Project không khai PROD hay Project cũ chỉ có PROD.

    python3 man/ssh/tests/ssh_env.py

Không gọi mạng, không cần Host: HOME, DEVOPS_TOOL_HOME, ~/.ssh/config, tệp Project đều ở thư mục tạm; page_m chạy với đồ giả của bộ xử lý HTTP.
"""
import atexit
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
sys.path.append(str(Path(__file__).resolve().parents[3] / "tests"))
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
T = Path(tempfile.mkdtemp(prefix="jig-sshenv-")).resolve()
atexit.register(shutil.rmtree, T, True)
for k in ("JIG_DU_AN",):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_SSH_DK=str(T / "dk"), CAU_SSH_CONFIG=str(T / "ssh" / "config"))
(T / "goc").mkdir()
(T / "cfg").mkdir()
RP = lambda ma: {"svc": {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/svc", "gitlab": f"g/{ma}/svc"}}
DA = lambda ma, envs: {"ma": ma, "ten": ma.title(), "sm_tag": "tag-" + ma, "envs": envs, "gitlab_nhom": "g/" + ma, "repos": RP(ma)}
DS = [DA("pay", ["SIT", "PT", "UAT"]), DA("cu", ["PROD"]), DA("tool", ["DEV", "QA", "PREPROD", "PROD"])]
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": DS, "ghi_de": {}}), encoding="utf-8")

import du_an  # noqa: E402
from man.ssh import cau as ssh  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + f"{ma} {ten}" + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)))
    sai += not ok


class H:
    """Đồ giả của bộ xử lý HTTP: _send ghi lại thân trang."""

    def __init__(self):
        self.body = None

    def _send(self, body, ctype):
        self.body = body if isinstance(body, bytes) else str(body).encode("utf-8")


def jig_envs() -> list:
    h = H()
    ssh.page_m(h, {})
    m = re.search(r"window\.JIG_ENVS=(\[.*?\]);", h.body.decode("utf-8"))
    return json.loads(m.group(1)) if m else None


e = jig_envs()
check("AC-423", "Project không khai PROD: JIG_ENVS = env thấp giữ thứ tự + đúng một PROD ở cuối",
      du_an.code() == "pay" and e == ["SIT", "PT", "UAT", "PROD"], e)
with du_an.scope("cu"):
    e = jig_envs()
check("AC-423", "Project chỉ có PROD (env thấp rỗng): JIG_ENVS == [PROD]", e == ["PROD"], e)
with du_an.scope("tool"):
    e = jig_envs()
check("AC-423", "ENV_ORDER cũ có PROD: JIG_ENVS không có PROD hai lần, PROD ở cuối",
      e == ["DEV", "QA", "PREPROD", "PROD"] and e.count("PROD") == 1, e)
h = H()
ssh.page_m(h, {})
check("AC-423", "JIG_ENVS chèn vào trang không có '<' thô (escape \\u003c giữ nguyên)",
      b"window.JIG_ENVS=[" in h.body and "<" not in re.search(r"window\.JIG_ENVS=(\[.*?\]);", h.body.decode()).group(1))

print(f"ssh_env: {'HONG ' + str(sai) if sai else 'xanh'}")
sys.exit(1 if sai else 0)

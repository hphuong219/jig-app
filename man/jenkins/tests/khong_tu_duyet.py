"""Trigger UAT, PREPROD, PROD không gọi autoapprove (leader duyệt) và trả khoá trigger ngay; PT vẫn tự approve. Skill giả, thư mục tạm.
    python3 man/jenkins/tests/khong_tu_duyet.py"""
import os
import sys
import tempfile
from pathlib import Path

T = Path(tempfile.mkdtemp(prefix="jig-duyet-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_PORT="8399", CAU_MA_TEP=str(T / "ma.json"), CAU_NHAT_KY=str(T / "n.log"))
(T / "goc").mkdir()
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
import du_an  # noqa: E402
from cau import runner  # noqa: E402
from man.jenkins.cau import jenkins  # noqa: E402

bad, seen = 0, []
runner.run = lambda *a, **kw: (seen.append(a[0]), (0, "✅ api  ref=x  sha=y  →  RC_TAG=v1  |  SIT: OK\nbuild: https://jk.np.x/b/1/\n"))[1]
jenkins.save_jobs = lambda *a: None
for env, auto in (("UAT", False), ("PREPROD", False), ("PROD", False), ("PT", True)):
    seen.clear()
    with du_an.scope("classforme"):
        jenkins.job_lock.acquire()
        jenkins.jobs["v"] = {"log": "", "trang_thai": "dang_chay", "du_an": "classforme"}
        jenkins.run_batch("v", {"env": env, "specs": ["api:v1"], "muc": [{"ten": "api", "params": ["RC_TAG=v1"], "gate": ["RC_TAG=v1"], "dich": "v1"}]})
    ok = ("autoapprove" in seen) == auto and "trigger" in seen and not jenkins.job_lock.locked() and jenkins.jobs["v"]["trang_thai"] == ("xong" if auto else "cho_duyet")
    print(("ok   " if ok else "HONG ") + f"M-J12 trigger {env}: {'tự approve' if auto else 'không tự approve, chờ leader'}", "" if ok else (seen, jenkins.jobs["v"]))
    bad += not ok
sys.exit(1 if bad else 0)

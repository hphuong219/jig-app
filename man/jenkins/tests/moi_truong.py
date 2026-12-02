"""Môi trường chung cho test Python của màn Jenkins Midnight: HOME, DEVOPS_TOOL_HOME, tệp cấu hình của cầu trong thư mục tạm; skill jenkins THẬT
của repo (bo-skill/jenkins) nói với Jenkins giả trên loopback (man/jenkins/tests/gia_jenkins.py); một Project «pay» (SIT, PT, UAT) bốn repo.
Gọi dung(jobs=None) TRƯỚC khi import mã của cầu. Thư mục tạm xoá khi thoát. Không mạng ngoài 127.0.0.1, không Keychain thật."""

from __future__ import annotations

import atexit
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(G))
sys.path.insert(0, str(HERE))

import gia_jenkins  # noqa: E402

DU_AN = {"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "PT", "UAT"],
                                "repos": {r: {"nhom": n, "jenkins": "AEH/pay/{env}/" + r, "gitlab": "aeh/pay/" + r}
                                          for r, n in (("order-svc", "svc"), ("web", "web"), ("ledger", "svc"), ("pay", "svc"))}}]}
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


def dung(jobs: dict | None = None, prefix: str = "jig-jk-") -> tuple[Path, gia_jenkins.Gia]:
    t = Path(tempfile.mkdtemp(prefix=prefix))
    atexit.register(shutil.rmtree, t, ignore_errors=True)
    srv = gia_jenkins.Gia(jobs)
    url = srv.start()
    atexit.register(srv.stop)
    goc = t / "goc"
    (goc / ".skills").mkdir(parents=True)
    shutil.copytree(G / "bo-skill/jenkins", goc / ".skills/jenkins")
    (goc / "du-an.json").write_text(json.dumps(DU_AN), encoding="utf-8")
    for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "JENKINS_PROD_TOKEN", "JIG_DU_AN"):
        os.environ.pop(k, None)
    os.environ.update(HOME=str(t), DEVOPS_TOOL_HOME=str(goc), JENKINS_NONPROD_URL=url, JENKINS_NONPROD_TOKEN="tester:tok-123", GITLAB_URL="http://127.0.0.1:9",
                      JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(t / "jig.keychain"), CAU_TO_CHUC_TEP=str(t / "cfg/to-chuc.json"),
                      CAU_MA_TEP=str(t / "cfg/ma.json"), CAU_NHAT_KY=str(t / "nk.log"), CAU_THAO_TAC=str(t / "tt.jsonl"), CAU_PHIEN_PROD_TEP=str(t / "pp.json"),
                      CAU_NHIP="1", NO_PROXY="127.0.0.1")
    return t, srv


def ket() -> None:
    print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
    sys.exit(1 if sai else 0)

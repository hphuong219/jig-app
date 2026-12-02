#!/usr/bin/env python3
"""tu_choi.py — Reject build kèm lý do (prototype 20/11 P:798) ở cầu: cau/jenkins.py rejected, route POST /duyet/tu-choi.

    python3 tests/tu_choi.py

Không gọi mạng: runner.run, pending và kiểm mã là bản giả; HOME, DEVOPS_TOOL_HOME, CAU_* trỏ vào thư mục tạm.
"""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-tuchoi-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"))
(T / "goc").mkdir()
from cau import codes, runner  # noqa: E402
from man.cho.cau import approve as jenkins  # noqa: E402  FR-215: duyệt build ở màn Waiting
from nguon.jenkins import client as jk_src  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:300] if not ok else ""))
    sai += not ok


try:
    sent = []
    B = {"url": "https://j/x/1/", "id": "Ap1", "env": "UAT", "repo": "notification", "so": 1, "duoc": True, "gate": {"ok": False, "ly_do": "x"}, "rc_tag": "v1"}
    jk_src.pending = lambda new=False: {"build": [B]}
    codes.check_code = lambda c: None if c == "dung" else "Wrong confirmation code."
    runner.run = lambda *a, **k: (sent.append(a), (0, "HTTP 302"))[1]
    runner.delete_buffer = lambda *a: None
    check("P:798", "lý do rỗng hay quá ngắn: từ chối, giữ hộp, không gọi Jenkins",
          all(jenkins.rejected(B["url"], "Ap1", r, "dung") == {"loi": "Write a short reason so the person who started it knows why.", "giu": True} for r in ("", "  ", "ab")) and not sent)
    check("P:798", "sai mã: từ chối, giữ hộp", jenkins.rejected(B["url"], "Ap1", "wrong tag", "sai") == {"loi": "Wrong confirmation code.", "giu": True} and not sent)
    k = jenkins.rejected(B["url"], "Ap1", "  wrong   rc\ntag  ", "dung")
    line = json.loads((T / "tt.jsonl").read_text(encoding="utf-8").splitlines()[-1])
    check("P:798", "gate chưa qua vẫn Reject được; gửi abort đúng input; lý do gọn một dòng vào Activity (ghi_chu)",
          k == {"ok": True} and sent == [("answer", B["url"], "abort", "--input-id", "Ap1", "--yes")] and line["thao_tac"] == "reject" and line["ghi_chu"] == "wrong rc tag", [k, sent, line])
    src = (G / "man/cho/cau/__init__.py").read_text(encoding="utf-8")  # FR-215: đường của màn Waiting
    check("P:798", "cầu có POST /duyet/tu-choi gọi approve.rejected", '"/duyet/tu-choi"' in src and "approve.rejected(" in src)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

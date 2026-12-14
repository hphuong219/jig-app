#!/usr/bin/env python3
"""sm_cmp_jenkins.py — AC-624: Compare with code chế độ build ở env thấp chỉ đọc bảng Jenkins của env đang so.

Từ AC-412 bảng Jenkins không nêu env (status_table(False)) đọc mọi env của màn Jenkins, gồm PROD khi Setup có URL Jenkins PROD.
Token PROD thiếu thì lỗi đầu tiên làm hỏng cả bảng, nên Compare SIT build hỏng «Jenkins token is missing…» dù SIT đọc được.

    python3 man/secret/tests/sm_cmp_jenkins.py

Không mạng, không Jenkins thật: runner.run giả cho lệnh «bang» (không env: như có PROD mà token PROD trống; có env SIT: bảng SIT).
"""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-cmpjk-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "k"))
(T / "goc").mkdir()
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:700]))
    sai += not ok


import du_an  # noqa: E402
from cau import runner  # noqa: E402
from man.secret.cau import sm  # noqa: E402

calls: list = []
try:
    repo = next(r for r in du_an.USED if r in du_an.compared_repos())
    je = du_an.ENV_JENKINS["sit"]

    def fake_run(*params, **kw):
        calls.append(params)
        if params[0] != "bang":
            return 1, "unexpected"
        if len(params) == 1:  # mọi env, gồm PROD: token PROD trống
            return 1, "HTTP 401 token is missing or rejected (PROD)"
        if params[1:] == (je,):
            return 0, json.dumps({repo: {je: {"rc": "v1.2.3-rc1", "sha": "abc1234", "so": 42}}})
        return 1, "HTTP 401 token is missing or rejected"

    runner.run = fake_run
    try:
        found = sm.compare_ref("sit", "build")
    except RuntimeError as e:
        found = {"loi": str(e)}
    check("AC-624", "Compare sit build ra commit của build SIT dù bảng mọi env (có PROD) hỏng vì token PROD trống",
          found.get(repo) == ["v1.2.3-rc1", "abc1234", "main"], [found, calls])
    check("AC-624", "compare_ref chỉ đọc bảng của env đang so, không đọc bảng mọi env", calls and all(c == ("bang", je) for c in calls), calls)

    p = T / "kq.json"
    p.write_text(json.dumps({"nguon": {repo: {"ref": "v1.2.3-rc1"}}}), encoding="utf-8")
    calls.clear()
    sm.mark_builds(p, "sit")
    n = json.loads(p.read_text(encoding="utf-8"))["nguon"][repo]
    check("AC-624", "mark_builds ghi số build và tag SIT, cũng không đọc bảng mọi env", n.get("so") == 42 and n.get("tag") == "v1.2.3-rc1"
          and all(c == ("bang", je) for c in calls), [n, calls])
finally:
    shutil.rmtree(T, ignore_errors=True)
print("sai:", sai)
sys.exit(1 if sai else 0)

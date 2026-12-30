#!/usr/bin/env python3
"""sm_repo_dung.py — tab Secrets của Project thêm ở Setup (như EduAI) chỉ đọc secret của repo đang dùng.

1. Secret khớp tag ProvisionedBy mà không khớp repo nào (grounding, model-gateway…) không vào danh sách, Compare envs, Fetch.
2. Secret rỗng ở env đích là object rỗng: Compare envs có dòng thiếu field để thêm, Add missing fields ghi object.
3. Setup › Workspaces «Repos in use»: bỏ tick repo thì Secrets không đọc repo đó; repo vẫn thuộc Project; ClassForMe không đổi.

    python3 man/secret/tests/sm_repo_dung.py

Không gọi AWS, không mạng: HOME, DEVOPS_TOOL_HOME ở thư mục tạm; boto3 giả trong tiến trình cho lệnh list của nguon/aws/sm_boto.py.
"""
import argparse
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-repo-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "k"))
(T / "goc").mkdir()
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:700]))
    sai += not ok


import du_an  # noqa: E402
from cau import project  # noqa: E402
from man.secret.cau import matrix, sm  # noqa: E402
from nguon.aws import client as aws  # noqa: E402
from nguon.aws import sm_boto  # noqa: E402

REPOS = ["ai-store", "eaw-payment", "workshop-web"]
ED = {"ma": "eduai", "ten": "EduAI", "sm_tag": "eduai", "doi_chieu": False, "envs": ["SIT", "UAT", "PREPROD"],
      "repos": {r: {"nhom": "svc", "jenkins": "AEH/eduai/{env}/" + r, "gitlab": "aeh/eduai/" + r} for r in REPOS}}
try:
    # 1. luật khớp repo
    check("SM-1", "khớp repo: tên đúng repo, aeh-<env>-<repo> của web; tag eduai mà không khớp repo (grounding, model-gateway, ops-console) thì không",
          [aws.own(k, REPOS) for k in ("uat/saas/agentic-development/eaw-payment", "uat/aeh-nonprod-workshop-web", "uat/saas/agentic-development/grounding",
                                       "uat/saas/agentic-development/model-gateway", "uat/aeh-nonprod-ops-console")] == [True, True, False, False, False])
    check("SM-1", "ClassForMe (Project có sẵn): không lọc theo repo", du_an.secret_repos() is None and aws.own("sit/any/thing", du_an.secret_repos()))
    check("SM-1", "thêm Project kiểu EduAI", du_an.add(ED) and du_an.code() == "eduai", du_an.code())

    with du_an.scope("eduai"):
        check("SM-3", "mặc định mọi repo đang dùng", sorted(du_an.USED) == REPOS and sorted(du_an.secret_repos()) == REPOS)

        # boto3 giả: list theo repo (--theo-repo) chỉ nhận secret của repo; không cờ thì luật cũ (tag)
        class Pg:
            def paginate(self):
                tag = lambda pb: [{"Key": "ProvisionedBy", "Value": pb}]  # noqa: E731
                return [{"SecretList": [{"Name": "uat/saas/agentic-development/eaw-payment", "Tags": tag("infra/eduai/eaw-payment")},
                                        {"Name": "uat/saas/agentic-development/grounding", "Tags": tag("infra/eduai/grounding")},
                                        {"Name": "uat/aeh-nonprod-workshop-web", "Tags": []}]}]

        class C:
            def get_paginator(self, _):
                return Pg()

            def get_secret_value(self, SecretId):
                return {"SecretString": "{}"}

        class E:
            BotoCoreError = ClientError = type("X", (Exception,), {})

        sm_boto.client = lambda a: (C(), E)

        def ls(flag: bool) -> list:
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                sm_boto.cmd_list(argparse.Namespace(envs="uat", services=",".join(REPOS), project="eduai", theo_repo=flag))
            return sorted(x["name"] for x in json.loads(out.getvalue())["own"])
        check("SM-1", "danh sách Keys theo repo: có eaw-payment, workshop-web; không grounding (tag eduai nhưng không phải repo)",
              ls(True) == ["uat/aeh-nonprod-workshop-web", "uat/saas/agentic-development/eaw-payment"], ls(True))
        check("SM-1", "không cờ --theo-repo (ClassForMe): luật cũ, secret có tag eduai vẫn vào", "uat/saas/agentic-development/grounding" in ls(False), ls(False))

        # 1 + 2: Compare envs UAT vs PREPROD với secret thừa và secret rỗng ở PREPROD
        g = Path(os.environ["DEVOPS_TOOL_HOME"]) / "resources" / "eduai"

        def write(env: str, items: list) -> Path:
            (g / env).mkdir(parents=True, exist_ok=True)
            p = g / env / f"aws_secrets_{env}.json"
            p.write_text(json.dumps(items), encoding="utf-8")
            return p
        write("uat", [{"secret_key": "uat/saas/agentic-development/eaw-payment", "secret_value": {"STRIPE_URL": "https://s.uat", "PAY_MODE": "test"}},
                      {"secret_key": "uat/saas/agentic-development/ai-store", "secret_value": {"MODEL": "x"}},
                      {"secret_key": "uat/saas/agentic-development/grounding", "secret_value": {"G": "1"}}])
        pre = write("preprod", [{"secret_key": "preprod/saas/agentic-development/eaw-payment", "secret_value": ""},
                                {"secret_key": "preprod/saas/agentic-development/ai-store", "secret_value": {"MODEL": "y"}},
                                {"secret_key": "preprod/saas/agentic-development/grounding", "secret_value": ""}])
        k = sm.sm_compare_env("uat", "preprod")
        rows = k.get("hang") or []
        check("SM-1", "Compare envs không có secret không thuộc repo (grounding)", rows and not any(h["secret"] == "grounding" for h in rows), rows)
        miss = [h for h in rows if h["secret"] == "eaw-payment" and h["ket"] == ["chi_a"]]
        check("SM-2", "secret rỗng ở PREPROD: dòng thiếu từng field, không phải dòng chuỗi (có nút Add missing fields)",
              sorted(h["field"] for h in miss) == ["PAY_MODE", "STRIPE_URL"] and not any(h.get("chuoi") for h in miss), miss)
        orig = (sm.codes.check_code, sm.start_compare, sm.export.run_export, sm.export_later)
        nen = []  # AC-703 (E-S18): xuất chạy nền; chờ luồng xong rồi mới trả bản vá, kẻo lượt nền gọi run_export thật
        sm.codes.check_code, sm.start_compare, sm.export.run_export = (lambda c: None), (lambda *a: {"ok": False}), (lambda: "")
        sm.export_later = lambda: nen.append(orig[3]())
        try:
            r = sm.sm_add_missing({"env_a": "uat", "env_b": "preprod", "dich": "preprod", "dau": {"uat": k["tep_a"]["dau"], "preprod": k["tep_b"]["dau"]},
                                   "them": [{"secret": "eaw-payment", "field": "STRIPE_URL", "cach": "moi", "gt": "https://s.preprod"},
                                            {"secret": "eaw-payment", "field": "PAY_MODE", "cach": "chep"}]}, "1")
        finally:
            for t in nen:
                t.join(10)
            sm.codes.check_code, sm.start_compare, sm.export.run_export, sm.export_later = orig
        v = next(x["secret_value"] for x in json.loads(pre.read_text()) if x["secret_key"].endswith("/eaw-payment"))
        check("SM-2", "Add missing fields vào secret rỗng: tệp PREPROD ghi object có đủ field", "loi" not in r and v == {"STRIPE_URL": "https://s.preprod", "PAY_MODE": "test"}, [r, v])

        # 3. Repos in use
        check("SM-3", "bỏ tick ai-store: Secrets không đọc ai-store; repo vẫn thuộc Project", project.repos_used("eduai", ["ai-store"]) == {"ok": True})
    with du_an.scope("eduai"):
        check("SM-3", "sau khi bỏ tick: USED không có ai-store, SERVICES vẫn có", "ai-store" not in du_an.USED and "ai-store" in du_an.SERVICES, [list(du_an.USED), list(du_an.SERVICES)])
        k2 = sm.sm_compare_env("uat", "preprod")
        check("SM-3", "Compare envs không còn ai-store", not any(h["secret"] == "ai-store" for h in k2.get("hang") or []), k2.get("hang"))
        # kết quả so và tệp Fill đã có từ trước khi bỏ tick: ai-store không còn ở Fill secrets, Compare with code, ma trận env
        sm.compare_dir().mkdir(parents=True, exist_ok=True)
        (sm.compare_dir() / "uat.build.json").write_text(json.dumps({"env": "uat", "che_do": "build", "luc": "2026-12-14 09:00",
            "nguon": {"ai-store": {"ref": "main"}, "eaw-payment": {"ref": "main"}}, "dich": {"ai-store": {"thieu": ["MODEL"]}, "eaw-payment": {"thieu": ["PAY_KEY"]}}}), encoding="utf-8")
        got = sm.view_compare("uat", "build")["ket_qua"]
        check("SM-3", "Compare with code đã lưu: bỏ ai-store khỏi nguon và dich", sorted(got["nguon"]) == ["eaw-payment"] and sorted(got["dich"]) == ["eaw-payment"], got)
        mx = matrix.matrix()
        check("SM-3", "ma trận env không có hàng ai-store", [h["service"] for h in mx["hang"]] == ["eaw-payment"], mx["hang"])
        fl = sm.sm_fields("uat")
        check("SM-3", "Fill secrets: chỉ secret của repo đang dùng", [x["ten"] for x in fl.get("service") or []] == ["eaw-payment"], fl)
        check("SM-3", "tick lại: ai-store trở lại", project.repos_used("eduai", []) == {"ok": True})
    with du_an.scope("eduai"):
        check("SM-3", "đã tick lại", "ai-store" in du_an.USED)
        check("SM-3", "không tắt được hết repo", "at least one" in (project.repos_used("eduai", REPOS).get("loi") or ""))
    check("SM-3", "ClassForMe (có sẵn) không tắt repo được", "built in" in (project.repos_used("classforme", ["notification"]).get("loi") or ""))

    # Show in Finder: chỉ tệp aws_secrets_* của Project, open -R (subprocess giả, không mở Finder thật)
    from man.secret.cau import midnight  # noqa: E402
    ran, real_run = [], midnight.subprocess.run
    midnight.subprocess.run = lambda args, **k: (ran.append(args), type("R", (), {"returncode": 0})())[1]
    try:
        with du_an.scope("eduai"):
            ok = midnight.show_in_finder("preprod", "aws_secrets_preprod.json")
            bad = [midnight.show_in_finder("preprod", "../../x/aws_secrets_preprod.json"), midnight.show_in_finder("xyz", "aws_secrets_preprod.json"),
                   midnight.show_in_finder("uat", "aws_secrets_uat.backup-1.json")]
    finally:
        midnight.subprocess.run = real_run
    check("FIN", "Show in Finder: open -R đúng tệp trong thư mục của Project", ok == {"ok": True} and ran == [["/usr/bin/open", "-R", str(pre)]], [ok, ran])
    check("FIN", "đường lạ, env lạ, tệp không có: từ chối, không mở gì", [b.get("loi") for b in bad] == ["Invalid request.", "Invalid request.", "The file is not on this Mac any more."]
          and len(ran) == 1, bad)
    js, css = (G / "man/secret/trang/sm.js").read_text(encoding="utf-8"), (G / "man/secret/trang/sm.css").read_text(encoding="utf-8")
    check("FIN", "trang: nút Show in Finder ở đầu nhóm env gọi /sm/finder", "data-finder" in js and "'/sm/finder', { env: E.toLowerCase(), ten: `aws_secrets_${E.toLowerCase()}.json` }" in js)
    check("ADD", "popup Add missing fields: hàng trong danh sách cuộn không co lại (không đè lên nhau)", ".sm-amod .list > .sm-arow{flex-shrink:0}" in css)
finally:
    shutil.rmtree(T, ignore_errors=True)

print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
sys.exit(1 if sai else 0)

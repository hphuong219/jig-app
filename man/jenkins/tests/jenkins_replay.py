#!/usr/bin/env python3
"""jenkins_replay.py — FR-182, FR-183 (AC-275, AC-276): Replay bỏ Security Scans (Node) hay SonarQube (static web), Retrigger Helm (Restart from Stage
Helm Deploy, cùng tham số). Kế hoạch (chưa gửi gì) rồi duyệt; dùng một lần; Replay chạy đúng mainScript đã duyệt, build mới mang cause «Replayed #n»;
Retrigger Helm gửi {build}/restart/restart, build mới mang cause «Restarted from build #n, stage …».
Ca biên: build đang chạy, hỏng chỗ khác, mainScript không có stage (shared library), job có build mới hơn; Jenkins đòi crumb.
Cầu thật (man/jenkins/cau, nguon/jenkins) + skill jenkins THẬT của repo + Jenkins giả trên loopback (gia_jenkins.py). Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/jenkins_replay.py
"""
import copy
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

jobs = GJ.default_jobs()
# ledger SIT #17 hỏng ở Helm, mainScript đủ stage (Retrigger Helm được); ledger UAT #20 dùng shared library (không có stage)
jobs["SIT"]["ledger"][-1]["script"] = GJ.NODE
jobs["SIT"]["order-svc"].append(copy.deepcopy(jobs["SIT"]["order-svc"][-1]))  # #41 rồi một build mới hơn #41 (số 41 → dựng #42 dưới)
jobs["SIT"]["order-svc"][-1].update(number=42, result="ABORTED", ngat=["Aborted by Tester"])
jobs["SIT"]["order-svc"][-2]["number"] = 41
jobs["UAT"]["pay"].append(GJ.B(4, "FAILURE", GJ.NODE_STAGES, "SonarQube", "FAILED", GJ.LOG_QG, script=GJ.LIB))
# PT: pipeline có stage Jenkins tự thêm «Declarative: Checkout SCM» (không có trong mainScript), hỏng ở Helm Deploy
jobs["PT"] = {"ledger": [GJ.B(7, "FAILURE", ["Declarative: Checkout SCM"] + GJ.NODE_STAGES, "Helm Deploy", "FAILED", GJ.LOG_HELM)]}
T, srv = M.dung(jobs, "jig-jk-replay-")
check = M.check

import du_an  # noqa: E402

from cau import activity, confirm, routes  # noqa: E402
from man.jenkins.cau import jenkins as JK  # noqa: E402
from nguon.jenkins import replay as R  # noqa: E402

B = srv.url + "/job/AEH/job/pay/job/"
posts = lambda: [c for c in srv.calls if c[0] == "POST"]

with du_an.scope("pay"):
    p = JK.replay_plan([B + "SIT/job/order-svc/41/", B + "SIT/job/web/9/"], "replay")
    check("AC-275", "kế hoạch hai build: mã, env, mỗi build có stage bị tắt đúng loại pipeline, số build dự kiến từ nextBuildNumber, không POST gì",
          p.get("ma") and p["env"] == "SIT" and [m["bo"] for m in p["muc"]] == [["Security Scans"], ["SonarQube"]] and [m["tiep"] for m in p["muc"]] == [43, 10] and not posts(), p)
    m0 = p["muc"][0]
    check("AC-275", "diff mainScript: dòng stage, dòng + when { expression { false } }, dòng sau", [d[0] for d in m0["diff"]][:2] == [" ", "+"] and "when { expression { false } }" in m0["diff"][1][1]
          and "stage('Security Scans')" in m0["diff"][0][1], m0["diff"])
    check("AC-275", "job đã có build mới hơn: moi_hon là số build mới nhất", m0.get("moi_hon") == 42, m0)
    check("AC-275", "web: cờ static web (callout cache artifact ở trang)", p["muc"][1]["web"] is True and p["muc"][0]["web"] is False, p["muc"])
    check("FR-182", "trang không nhận mainScript (chỉ diff); băm của script đã duyệt có trong kế hoạch", all("script" not in m and len(m.get("bam") or "") == 64 for m in p["muc"]), p["muc"])
    k = JK.replay_begin(p["ma"], "replay")
    got = {r["repo"]: r for r in k.get("ket_qua") or []}
    check("AC-275", "duyệt: mỗi build một POST {build}/replay/run (có crumb), build mới tìm theo cause «Replayed #n»",
          set(got) == {"order-svc", "web"} and got["order-svc"].get("moi") == 43 and got["web"].get("moi") == 10 and not any(r.get("loi") for r in got.values()), k)
    sent = dict(srv.scripts)
    check("AC-275", "script gửi đi đúng là script đã duyệt: Node tắt Security Scans, web tắt SonarQube, Trivy của web vẫn chạy",
          "stage('Security Scans') {\n      when { expression { false } }" in sent.get("SIT/order-svc#41", "") and "stage('SonarQube') {\n        when { expression { false } }" in sent.get("SIT/web#9", "")
          and "stage('Trivy') { steps { echo 'trivy' } }" in sent.get("SIT/web#9", ""), sent)
    check("FR-182", "Jenkins đòi crumb: lần đầu 403 rồi gửi lại kèm crumb, không gửi script hai lần cho cùng build", len(srv.scripts) == 2 and len(posts()) == 4, posts())
    check("FR-182", "kế hoạch dùng một lần", "Build the plan again" in (JK.replay_begin(p["ma"], "replay").get("loi") or ""))
    lines = [json.loads(x) for x in Path(M.os.environ["CAU_THAO_TAC"]).read_text().splitlines()]
    check("FR-182", "Activity ghi một dòng mỗi build (trigger, ghi_chu Replay of #n · stage disabled, đích là build mới)",
          [(x["repo"], x["thao_tac"], x["ghi_chu"]) for x in lines] == [("order-svc", "trigger", "Replay of #41 · Security Scans disabled"), ("web", "trigger", "Replay of #9 · SonarQube disabled")]
          and lines[0]["doi_tuong"].endswith("/order-svc/43/"), lines)

    n0 = len(posts())
    k = JK.replay_plan([B + "UAT/job/ledger/16/"], "replay")
    check("AC-275", "build đang chạy: từ chối, không POST", "still running" in (k.get("loi") or "") and len(posts()) == n0, k)
    k = JK.replay_plan([B + "SIT/job/pay/5/"], "replay")
    check("AC-275", "hỏng ở stage khác Sonar: từ chối, gợi ý Rebuild", "did not fail at SonarQube" in (k.get("loi") or "") and "Rebuild" in k["loi"], k)
    k = JK.replay_plan([B + "UAT/job/pay/4/"], "replay")
    check("AC-275", "mainScript không có stage (shared library): từ chối, nói rõ, không gửi gì", "has no stage" in (k.get("loi") or "") and "Nothing was sent" in k["loi"] and len(posts()) == n0, k)
    k = JK.replay_plan(["https://evil.example/job/x/1/"], "replay")
    check("FR-182", "URL ngoài Project: từ chối", "current project" in (k.get("loi") or ""), k)
    k = JK.replay_plan([B + "SIT/job/web/9/", B + "UAT/job/pay/4/"], "replay")
    check("FR-182", "hai env một lần: từ chối", "one environment" in (k.get("loi") or ""), k)
    k = JK.replay_plan([B + "SIT/job/web/9/"] * 21, "replay")
    check("FR-182", "quá 20 build: từ chối", "1 to 20" in (k.get("loi") or ""), k)

    # Retrigger Helm (FR-183): Restart from Stage «Helm Deploy» như nút của Jenkins (cùng tham số, cùng script của build gốc), không Replay
    h = JK.replay_plan([B + "SIT/job/ledger/17/"], "helm")
    mh = (h.get("muc") or [{}])[0]
    check("AC-276", "kế hoạch Retrigger Helm: dùng lại Checkout tới Approval, chạy từ Helm Deploy; số dự kiến", mh.get("bo") == GJ.NODE_STAGES[:-1] and mh.get("stage") == "Helm Deploy" and mh.get("tiep") == 18 and not h.get("loi"), h)
    n_replay = len(srv.scripts)
    k = JK.replay_begin(h["ma"], "helm")
    check("AC-276", "gửi Restart from Stage: POST {build}/restart/restart stageName=Helm Deploy, không gửi Replay",
          srv.restarts == [("SIT/ledger#17", "Helm Deploy")] and len(srv.scripts) == n_replay and not any(c[0] == "POST" and c[1].endswith("/replay/run") for c in srv.calls[-12:]), [srv.restarts, srv.calls[-6:]])
    check("AC-276", "build mới #18 mang cause Restarted from build #17", (k.get("ket_qua") or [{}])[0].get("moi") == 18, k)
    lines = [json.loads(x) for x in Path(M.os.environ["CAU_THAO_TAC"]).read_text().splitlines()]
    check("FR-183", "Activity: Retrigger Helm of #17 · Approval of #17 is reused", lines[-1]["ghi_chu"] == "Retrigger Helm of #17 · Approval of #17 is reused", lines[-1])
    h2 = JK.replay_plan([B + "PT/job/ledger/7/"], "helm")
    check("FR-183", "stage Declarative: … (Jenkins tự thêm) không nằm trong danh sách dùng lại: kế hoạch vẫn lập được",
          not h2.get("loi") and (h2.get("muc") or [{}])[0].get("bo") == GJ.NODE_STAGES[:-1], h2)
    srv.jobs["PT"]["ledger"][0]["no_restart"] = True
    n0 = len(srv.restarts)
    k = JK.replay_plan([B + "PT/job/ledger/7/"], "helm")
    check("AC-276", "Jenkins không cho Restart from Stage build này: từ chối, không gửi gì", "does not offer Restart from stage «Helm Deploy»" in (k.get("loi") or "") and len(srv.restarts) == n0, k)
    k = JK.replay_plan([B + "SIT/job/order-svc/41/"], "helm")
    check("AC-276", "build không hỏng ở Helm: từ chối", "did not fail at Helm Deploy" in (k.get("loi") or ""), k)
    k = JK.replay_plan([B + "UAT/job/ledger/16/"], "helm")
    check("AC-276", "build đang chạy: từ chối", "still running" in (k.get("loi") or ""), k)
    p2 = JK.replay_plan([B + "SIT/job/web/9/"], "replay")
    check("FR-183", "mã kế hoạch Replay không chạy được ở đường Helm", "Build the plan again" in (JK.replay_begin(p2["ma"], "helm").get("loi") or ""))

# Server: mã bắt buộc ở /jenkins/replay, /jenkins/helm, /jenkins/rebuild (FR-171); env của kế hoạch cho chốt PROD và gõ env (PLAN_ENV)
check("FR-171", "đường cần mã ở mọi env", all(confirm.needs_code(x, {}) for x in ("/jenkins/replay", "/jenkins/helm", "/jenkins/rebuild")))
check("FR-171", "PLAN_ENV, PLANS của màn gắn kế hoạch Replay, Helm (gõ env ở PREPROD, PROD; kế hoạch Project khác 409)",
      routes.PLAN_ENV["/jenkins/replay"]() is JK.replay_plans and routes.PLANS["/jenkins/helm"]() is JK.replay_plans)
check("FR-171", "gõ env: PREPROD bắt gõ, SIT không", confirm.typed("PREPROD", {}) and confirm.typed("PREPROD", {"xac_nhan": "preprod"}) is None and confirm.typed("SIT", {}) is None)
check("FR-215", "đường mới mang tiền tố /jenkins/, phạm vi project", all(x in routes.PROJECT_POST for x in ("/jenkins/replay", "/jenkins/replay/ke-hoach", "/jenkins/helm", "/jenkins/helm/ke-hoach", "/jenkins/rebuild"))
      and all(x in routes.PROJECT_GET for x in ("/jenkins/hang", "/jenkins/vi-sao", "/jenkins/log-tu")))
check("FR-182", "token không ra stdout của tiến trình con", all("tok-123" not in json.dumps(x) for x in (p, h)))

# Hàm sửa script (nguon/jenkins/replay.py): stage có sẵn when → thêm điều kiện; stage một dòng → tách dòng; chuỗi chứa chữ stage không bị khớp
s2, d2 = R.disable("stage('X') { when { branch 'main' }\n steps { echo \"stage('Y') {\" } }\nstage('Y') { steps { sh 'y' } }\n", ["Y"])
check("FR-182", "stage trong chuỗi không bị khớp; stage một dòng được tách", "stage('Y') {\n" in s2 and "echo \"stage('Y') {\"" in s2 and s2.count("expression { false }") == 1, s2)
s3, _ = R.disable("stage('X') {\n  when { branch 'main' }\n  steps { sh 'x' }\n}\n", ["X"])
check("FR-182", "stage đã có when: thêm expression { false } vào đầu khối when (AND), không thêm when thứ hai", s3.count("when") == 1 and "when {\n      expression { false }\n      branch 'main' }" in s3, s3)
M.ket()

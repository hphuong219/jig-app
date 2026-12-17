#!/usr/bin/env python3
"""jenkins_hang.py — FR-179, FR-180, FR-184, FR-185 phần cầu (AC-273, AC-277; SM-M3): /jenkins/hang trả mỗi repo một hàng của env, trạng thái
running / waiting / failed / rejected / success, stepper từ wfapi (stage thật, M-J1; stage chưa tới là todo theo build thành công của job; Approval
ẩn ở SIT), dấu Replayed / helm only, người từ chối, nguyên nhân hỏng và nút sửa; đệm build đã xong (đọc lại chỉ build đang chạy); log chảy trực tiếp;
Rebuild cùng tag như kế hoạch Trigger của 1.22 (SIT: HEAD main), gõ env ở PREPROD, PROD; PROD không còn chốt phiên PROD (AC-375).
Cầu thật + skill jenkins THẬT + Jenkins giả trên loopback (gia_jenkins.py). Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/jenkins_hang.py
"""
import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import gia_ke_hoach as GK  # noqa: E402  AC-690: đáp giả ke-hoach-doc từ đáp từng lệnh
import moi_truong as M  # noqa: E402

jobs = GJ.default_jobs()
# helm only: build #18 của ledger SIT là Replay của #17, mọi stage trước Helm NOT_EXECUTED, Helm đang chạy
h = GJ.B(18, None, GJ.NODE_STAGES, None, None, ["helm"], cause="Replayed #17", building=True)
h["stages"] = [{"name": n, "status": "NOT_EXECUTED", "startTimeMillis": GJ.NOW, "durationMillis": 0} for n in GJ.NODE_STAGES[:-1]] + [{"name": "Helm Deploy", "status": "IN_PROGRESS", "startTimeMillis": GJ.NOW, "durationMillis": 0}]
jobs["SIT"]["ledger"].append(h)
jobs["SIT"]["ledger"].insert(0, GJ.B(15, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"]))
# FR-224 (AC-343): build gốc SIT có GIT_TAG=v1.2, SHORT_COMMIT, và APP_REPO_URL (param job không đổi từ trang)
jobs["SIT"]["pay"][-1]["params"] = [("APP_REPO_URL", "https://gl/x/pay.git"), ("SHORT_COMMIT", "0000aaaa"), ("GIT_TAG", "v1.2"), ("IMAGE_TAG", ""), ("RC_TAG", "")]
jobs["UAT"]["web"][-1]["params"] = [("IMAGE_TAG", "abcdef01"), ("RC_TAG", "v1.0.0-rc1"), ("GIT_TAG", "v1.0.0")]
jobs["UAT"]["pay"][-1]["params"] = [("IMAGE_TAG", "has space"), ("RC_TAG", "")]
T, srv = M.dung(jobs, "jig-jk-hang-")
check = M.check

import du_an  # noqa: E402

from man.jenkins.cau import bang, jenkins as JK  # noqa: E402
from nguon.jenkins import client as CJ  # noqa: E402

B = srv.url + "/job/AEH/job/pay/job/"
with du_an.scope("pay"):
    n0 = len(srv.calls)
    r = bang.rows("SIT")
    logs = sorted(c[1] for c in srv.calls[n0:] if c[1].endswith("/consoleText"))
    check("AC-452", "đệm lạnh: consoleText chỉ cho build hỏng ở stage quét (order-svc Security Scans); SonarQube, Helm Deploy, Build không tải log",
          logs == ["/job/AEH/job/pay/job/SIT/job/order-svc/41/consoleText"], logs)
    by = {x["repo"]: x for x in r.get("hang") or []}
    check("AC-273", "một hàng mỗi repo có build ở env, kèm cụm đọc (địa chỉ, không token)", set(by) == {"order-svc", "web", "ledger", "pay"} and r["cum"][0]["url"] == srv.url and "tok" not in str(r), r)
    o = by["order-svc"]
    check("AC-273", "hỏng ở Security Scans: failed, nguyên nhân sonar (log Quality Gate), nút Replay bỏ Security Scans, bước sau là todo, Approval ẩn ở SIT (na)",
          o["tt"] == "failed" and o["hong"] == {"n": "Security Scans", "loai": "sonar", "sua": "replay"} and o["bo"] == ["Security Scans"]
          and [s["st"] for s in o["buoc"]] == ["done", "done", "done", "fail", "todo", "na", "todo"] and o["cur"] == 3, o)
    w = by["web"]
    check("AC-273", "web hỏng ở SonarQube: nút Replay, bỏ SonarQube, nhãn web (AC-452: hàng không tải log nên loại theo stage)", w["hong"]["n"] == "SonarQube" and w["hong"]["sua"] == "replay"
          and w["bo"] == ["SonarQube"] and w["nhom"] == "web", w)
    n0 = len(srv.calls)
    k = bang.why(B + "SIT/job/web/9/")
    check("AC-452", "Why failed? vẫn đọc log khi bấm (build đã bỏ log ở bảng): loại lcov từ log", k.get("loai") == "lcov" and k.get("sua") == "replay"
          and any(c[1].endswith("/web/9/consoleText") for c in srv.calls[n0:]), k)
    n0 = len(srv.calls)
    bang.why(B + "SIT/job/web/9/")
    check("AC-452", "Why failed? lần hai lấy log từ đệm", not [c for c in srv.calls[n0:] if c[1].endswith("consoleText")], srv.calls[n0:])
    lg = by["ledger"]
    check("AC-273", "build Retrigger Helm: dấu helm only của #17, bước trước Helm là reuse, Helm đang chạy", lg["tt"] == "running" and lg["dau"] == {"kieu": "helm", "truoc": 17}
          and [s["st"] for s in lg["buoc"]][:5] == ["reuse"] * 5 and lg["buoc"][-1]["st"] == "run" and lg["cur"] == len(lg["buoc"]) - 1, lg)
    p = by["pay"]
    check("AC-273", "hỏng ở Build (log TypeScript): nút Rebuild", p["hong"]["sua"] == "rebuild" and p["hong"]["n"] == "Build", p)
    u = {x["repo"]: x for x in bang.rows("UAT")["hang"]}
    check("AC-273", "chờ duyệt: waiting, bước Approval wait, thời điểm bắt đầu chờ từ stage", u["order-svc"]["tt"] == "waiting" and u["order-svc"]["buoc"][-1]["st"] == "wait" and u["order-svc"]["cho_tu"], u["order-svc"])
    check("AC-273", "bị từ chối ở Approval: rejected, người từ chối từ lời ngắt «Rejected by …», bước rej", u["web"]["tt"] == "rejected" and u["web"]["tu_choi"] == "Lan Nguyen" and u["web"]["buoc"][-1]["st"] == "rej", u["web"])
    check("AC-273", "đang chạy: running, bước run", u["ledger"]["tt"] == "running" and any(s["st"] == "run" for s in u["ledger"]["buoc"]), u["ledger"])
    check("AC-273", "UAT có Approval (không na)", all(s["st"] != "na" for s in u["pay"]["buoc"]) and u["pay"]["tt"] == "success", u["pay"])

    # SM-M3: lượt sau chỉ đọc lại build đang chạy; build đã xong lấy từ đệm (không wfapi, không consoleText)
    n0 = len(srv.calls)
    CJ.runner.memory.clear()
    bang.rows("SIT")
    again = [c[1] for c in srv.calls[n0:]]
    check("SM-M3", "lượt đọc sau: một lời gọi bảng cho đúng thư mục env đang xem (không đọc PT, UAT), wfapi chỉ cho build đang chạy, không đọc lại log",
          [x for x in again if x.endswith("/api/json") and "/job/pay/job/" in x and x.count("/job/") == 3] == ["/job/AEH/job/pay/job/SIT/api/json"] and [x for x in again if "wfapi" in x] == ["/job/AEH/job/pay/job/SIT/job/ledger/18/wfapi/describe"]
          and not [x for x in again if "consoleText" in x], again)
    check("FR-180", "đệm bảng 8 giây (PRD §7, trước là 30)", CJ.TABLE_TTL == 8)

    # Declarative ghi NOT_EXECUTED cho stage sau chỗ hỏng: vẽ todo (chưa tới) như prototype, không phải skip (bỏ do when của Replay)
    S = lambda n, t: {"ten": n, "tt": t, "ms": 1}
    st = [x["st"] for x in bang.steps("UAT", "failed", {"stages": [S("Checkout", "SUCCESS"), S("Build", "FAILED"), S("Unit Test", "NOT_EXECUTED"), S("Helm Deploy", "NOT_EXECUTED")]}, [])[0]]
    check("FR-180", "stage sau chỗ hỏng: todo, không skip", st == ["done", "fail", "todo", "todo"], st)
    st = [x["st"] for x in bang.steps("UAT", "failed", {"stages": [S("Checkout", "SUCCESS"), S("Security Scans", "NOT_EXECUTED"), S("Docker Push", "FAILED"), S("Helm Deploy", "NOT_EXECUTED")],
                                                       "nguyen_nhan": ["Replayed #3"]}, [])[0]]
    check("FR-182", "Replay hỏng sau đó: stage bị tắt vẫn skip, stage sau chỗ hỏng todo", st == ["done", "skip", "fail", "todo"], st)
    st, _, mode, prev = bang.steps("UAT", "running", {"stages": [S("Declarative: Checkout SCM", "SUCCESS"), S("Build", "NOT_EXECUTED"), S("Approval", "NOT_EXECUTED"), S("Helm Deploy", "IN_PROGRESS")],
                                                       "nguyen_nhan": ["Replayed #7"]}, [])
    check("FR-183", "Retrigger Helm có stage Declarative: Checkout SCM (Jenkins tự chạy): vẫn nhận là helm only", mode == "helm" and prev == 7 and [x["st"] for x in st] == ["done", "reuse", "reuse", "run"], [mode, st])
    st = [x["st"] for x in bang.steps("UAT", "rejected", {"stages": [S("Build", "SUCCESS"), S("Approval", "ABORTED"), S("Helm Deploy", "NOT_EXECUTED")]}, [])[0]]
    check("FR-180", "bị từ chối: Approval rej, Helm chưa tới (todo)", st == ["done", "rej", "todo"], st)

    c = bang.compare()
    check("FR-185", "/jenkins/so-sanh: bảng mọi env cộng trạng thái từng ô (waiting, rejected đọc từ wfapi, causes)",
          c["tt"]["order-svc"]["UAT"] == "waiting" and c["tt"]["web"]["UAT"] == "rejected" and c["tt"]["order-svc"]["SIT"] == "failed" and c["tt"]["pay"]["UAT"] == "success" and "bang" in c, c.get("tt"))
    k = bang.rows("PROD")
    check("FR-179", "env không thuộc Project: báo lỗi, không đọc", "not in this project" in (k.get("loi") or ""), k)

    # Why failed? (đường /jenkins/vi-sao)
    k = bang.why(B + "SIT/job/order-svc/41/")
    check("AC-274", "/jenkins/vi-sao: stage hỏng, loại, nguyên nhân, log trích", k.get("stage") == "Security Scans" and k.get("loai") == "sonar" and k.get("nguyen_nhan") == "SonarQube Quality Gate failed" and k.get("dong"), k)
    check("AC-274", "/jenkins/vi-sao: URL ngoài Project bị từ chối", "current project" in (bang.why("https://evil/x/1/").get("loi") or ""))

    # Log chảy trực tiếp (drawer log): đuôi rồi phần mới từ byte
    k = JK.log_from(B + "SIT/job/web/9/", -1)
    check("FR-185", "/jenkins/log-tu đuôi log: chữ, vị trí tiếp, hết log", "LCOV" in k.get("chu", "") and k.get("tiep") and k.get("con") is False, k)
    check("FR-185", "log hết: cầu trả kết quả của build (drawer in «— STATUS —» kể cả khi hàng đã là build mới hơn)", k.get("kq") == "FAILURE", k)
    k2 = JK.log_from(B + "UAT/job/ledger/16/", 0)
    check("FR-185", "build đang chạy: con=true (trang đọc tiếp mỗi 2 giây)", k2.get("con") is True, k2)
    check("FR-185", "log của build ngoài Project: từ chối", "current project" in (JK.log_from("https://evil/x/1/", 0).get("loi") or ""))

    # Rebuild (FR-184, AC-277): như kế hoạch Trigger cùng tag của 1.22; gõ env ở PREPROD, PROD (env chỉ biết sau khi tra URL)
    seen = []
    real_plan, real_begin = JK.build_plan, JK.begin
    JK.build_plan = lambda env, specs, params, gated=None: (seen.append((env, specs, params, gated)), {"ma": "M1", "muc": [{"ten": specs[0].split(":")[0]}]})[1]
    JK.begin = lambda code, confirm_env, c: (seen.append(("begin", code, confirm_env)), {"viec": "V1"})[1]
    k = JK.rebuild(B + "SIT/job/pay/5/", {})
    sit_params = ["IMAGE_TAG=", "RC_TAG=", "GIT_TAG=v1.2", "SHORT_COMMIT=0000aaaa"]
    check("AC-277", "Rebuild ở SIT: HEAD main (không ref), không gõ env, bắt đầu lô", seen[0][:2] == ("SIT", ["pay"]) and seen[1] == ("begin", "M1", "SIT") and k.get("viec") == "V1", [seen, k])
    check("AC-343", "Rebuild gửi đúng param của build gốc (đọc từ Jenkins giả, lọc PARAM_ORDER, thứ tự PARAM_SEQ): GIT_TAG=v1.2 không mất", seen[0][2] == sit_params, seen)
    check("AC-343", "Rebuild: chỉ RC_TAG/IMAGE_TAG phải qua gate (GIT_TAG, SHORT_COMMIT giữ của build gốc)", seen[0][3] == {"RC_TAG", "IMAGE_TAG"}, seen)
    v = JK.rebuild_view(B + "SIT/job/pay/5/")
    check("AC-343", "/jenkins/rebuild/tham-so: param sẽ gửi, param khác của job (dùng mặc định), giong=False vì còn APP_REPO_URL",
          v.get("params") == sit_params and v.get("khac") == ["APP_REPO_URL"] and v.get("giong") is False and v.get("env") == "SIT" and v.get("repo") == "pay", v)
    v = JK.rebuild_view(B + "UAT/job/web/8/")
    check("AC-343", "build chỉ có param trong PARAM_ORDER: giong=True (hộp mới được ghi «with the same parameters»)",
          v.get("params") == ["IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.0"] and v.get("khac") == [] and v.get("giong") is True, v)
    v = JK.rebuild_view(B + "UAT/job/pay/3/")
    check("AC-343", "giá trị param không gửi lại được (khoảng trắng): báo lỗi, không đoán", "cannot send again" in (v.get("loi") or ""), v)
    check("AC-343", "/jenkins/rebuild/tham-so: URL ngoài Project bị từ chối", "current project" in (JK.rebuild_view("https://evil/x/1/").get("loi") or ""))
    seen.clear()
    k = JK.rebuild(B + "UAT/job/pay/3/", {})
    check("AC-343", "Rebuild không đọc lại được đúng param: từ chối, không lập kế hoạch", "cannot send again" in (k.get("loi") or "") and not seen, [seen, k])
    seen.clear()
    k = JK.rebuild(B + "SIT/job/pay/5/", {"params": ["GIT_TAG=v1.3"]})
    check("AC-343", "cầu nhận params tuỳ chọn (móc cho AC-344) thay param gốc, vẫn qua build_plan", seen[0][2] == ["GIT_TAG=v1.3"], seen)
    seen.clear()
    k = JK.rebuild(B + "UAT/job/web/8/", {})
    check("AC-277", "Rebuild build bị Rejected ở UAT: cùng tag (rc hay sha) của build", seen[0][:2] == ("UAT", ["web:abcdef01"]), [seen, k])
    check("AC-343", "Rebuild ở UAT gửi param gốc", seen[0][2] == ["IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.0"], seen)
    seen.clear()
    k = JK.rebuild(B + "UAT/job/ledger/16/", {})
    check("AC-277", "build đang chạy: từ chối, không lập kế hoạch", "building right now" in (k.get("loi") or "") and not seen, k)
    k = JK.rebuild(B + "SIT/job/order-svc/40/", {})
    check("AC-277", "URL không phải build mới nhất của hàng (trang cũ): từ chối, không lập kế hoạch với tag của build khác", "newer build #41" in (k.get("loi") or "") and not seen, k)
    k = JK.rebuild("https://evil/x/1/", {})
    check("AC-277", "URL ngoài Project: từ chối", "current project" in (k.get("loi") or ""), k)
    JK.build_plan, JK.begin = real_plan, real_begin
    # AC-343: build_plan thật, runner giả (gate ✅ UAT, trigger ghi param nhận được): Rebuild giữ GIT_TAG; RC_TAG chưa qua gate vẫn chặn; Trigger không đổi luật
    real_run, ran = JK.runner.run, []
    gate_log = "✅ web  ref=v1.0.0-rc1  sha=abcdef01  →  IMAGE_TAG=abcdef01 RC_TAG=v1.0.0-rc1  |  PT: SUCCESS #5\n"
    JK.runner.run = GK.boc(lambda *a, **kw: (ran.append(a), (0, gate_log) if a[0] == "gate" else (0, "NONE x") if a[0] == "state" else (0, "plan"))[1])
    p = JK.build_plan("UAT", ["web:v1.0.0-rc1"], ["IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.0", "SHORT_COMMIT=abcdef01"], JK.GATE_KEYS)
    trig = [a for a in ran if a[0] == "trigger"]
    check("AC-343", "UAT Rebuild: kế hoạch mang đủ param gốc tới lệnh trigger (GIT_TAG, SHORT_COMMIT không bị gate chặn)", p.get("ma") and trig == [("trigger", "UAT", "web", "IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.0", "SHORT_COMMIT=abcdef01")]
          and p["muc"][0]["dich"] == "v1.0.0-rc1", [p, ran])
    ran.clear()
    p = JK.build_plan("UAT", ["web:v1.0.0-rc1"], ["RC_TAG=v9.9.9-rc1", "GIT_TAG=v1.0.0"], JK.GATE_KEYS)
    check("AC-343", "UAT Rebuild: RC_TAG không phải giá trị gate đã kiểm thì chặn, không gọi trigger", p.get("chan") and "RC_TAG=v9.9.9-rc1" in p.get("ly_do", "") and not [a for a in ran if a[0] == "trigger"], [p, ran])
    ran.clear()
    p = JK.build_plan("UAT", ["web:v1.0.0-rc1"], ["RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.0"])
    check("AC-343", "Trigger (gated=None) giữ luật cũ: mọi giá trị param phải là giá trị gate đã kiểm", p.get("chan") and "GIT_TAG=v1.0.0" in p.get("ly_do", ""), p)
    ran.clear()
    p = JK.build_plan("SIT", ["pay"], ["IMAGE_TAG=", "RC_TAG=", "GIT_TAG=v1.2"], JK.GATE_KEYS)
    check("AC-343", "SIT Rebuild: không gate, trigger nhận GIT_TAG=v1.2; đích theo dõi bỏ RC_TAG rỗng", trig != [] and [a for a in ran if a[0] == "trigger"] == [("trigger", "SIT", "pay", "IMAGE_TAG=", "RC_TAG=", "GIT_TAG=v1.2")]
          and p["muc"][0]["dich"] == "", [p, ran])
    # Trigger UAT (không param tự đặt): gate trả IMAGE_TAG và RC_TAG; job UAT của repo web chỉ khai RC_TAG thì kế hoạch chỉ gửi RC_TAG;
    # job khai cả hai thì gửi cả hai; không đọc được tham số của job thì giữ nguyên tham số của gate
    defs = {"web": '["RC_TAG", "GIT_TAG", "APP_NAME"]', "pay": '["RC_TAG", "IMAGE_TAG"]'}
    def run_defs(*a, **kw):
        ran.append(a)
        if a[0] == "gate":
            return 0, "".join(f"✅ {r.split(':')[0]}  ref=v1.0.0-rc1  sha=abcdef01  →  IMAGE_TAG=abcdef01 RC_TAG=v1.0.0-rc1  |  SIT: SUCCESS #5\n" for r in a[2:])
        if a[0] == "tham-so":
            return (0, defs[a[2]] + "\n") if a[2] in defs else (1, "JIG_LOI khong_toi 0\n")
        return (0, "NONE x") if a[0] == "state" else (0, "plan")
    JK.runner.run = GK.boc(run_defs)
    ran.clear()
    p = JK.build_plan("UAT", ["web:v1.0.0-rc1", "pay:v1.0.0-rc1"], [])
    trig = [a for a in ran if a[0] == "trigger"]
    check("CR-RC_TAG", "Trigger UAT repo web: job chỉ có RC_TAG thì không gửi IMAGE_TAG; repo có cả hai thì gửi cả hai; gate giữ nguyên để kiểm lại trước POST",
          p.get("ma") and trig == [("trigger", "UAT", "web", "RC_TAG=v1.0.0-rc1"), ("trigger", "UAT", "pay", "IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1")]
          and p["muc"][0]["gate"] == ["IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1"] and p["muc"][0]["dich"] == "v1.0.0-rc1", [p, ran])
    ran.clear()
    p = JK.build_plan("UAT", ["ledger:v1.0.0-rc1"], [])
    check("CR-RC_TAG", "không đọc được tham số của job: giữ nguyên tham số gate (trigger chạy thử báo đúng lỗi của job)",
          [a for a in ran if a[0] == "trigger"] == [("trigger", "UAT", "ledger", "IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1")], [p, ran])
    JK.runner.run = GK.boc(lambda *a, **kw: (ran.append(a), (0, gate_log) if a[0] == "gate" else (0, "NONE x") if a[0] == "state" else (0, "plan"))[1])
    # AC-344: params trang đã sửa đi qua rebuild thật (build_plan thật, runner giả): GIT_TAG mới tới trigger; RC_TAG chưa qua gate, giá trị có khoảng trắng: không trigger
    real_begin, began = JK.begin, []
    JK.begin = lambda code, e, c: (began.append(code), {"viec": "V9"})[1]
    ran.clear()
    k = JK.rebuild(B + "UAT/job/web/8/", {"params": ["IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.1"]})
    check("AC-344", "Rebuild với GIT_TAG đã sửa: lệnh trigger mang GIT_TAG=v1.0.1 (không phải giá trị gốc v1.0.0)", k.get("viec") == "V9"
          and [a for a in ran if a[0] == "trigger"] == [("trigger", "UAT", "web", "IMAGE_TAG=abcdef01", "RC_TAG=v1.0.0-rc1", "GIT_TAG=v1.0.1")], [k, ran])
    ran.clear(); began.clear()
    k = JK.rebuild(B + "UAT/job/web/8/", {"params": ["IMAGE_TAG=abcdef01", "RC_TAG=v9.9.9-rc1", "GIT_TAG=v1.0.0"]})
    check("AC-344", "UAT Rebuild đổi RC_TAG sang tag chưa qua gate: lỗi, không trigger, không bắt đầu lô", "RC_TAG=v9.9.9-rc1" in (k.get("loi") or "")
          and not [a for a in ran if a[0] == "trigger"] and not began, [k, ran])
    ran.clear()
    k = JK.rebuild(B + "UAT/job/web/8/", {"params": ["GIT_TAG=v1 beta"]})
    check("AC-344", "giá trị có khoảng trắng: lỗi Invalid, không gate, không trigger", "Invalid" in (k.get("loi") or "") and not ran and not began, [k, ran])
    k = JK.rebuild(B + "UAT/job/web/8/", {"params": ["APP_REPO_URL=https://evil/x.git"]})
    check("AC-344", "param ngoài PARAM_ORDER: từ chối", "Only these can be set" in (k.get("loi") or "") and not began, k)
    JK.begin = real_begin
    JK.runner.run = real_run
    # PREPROD: thêm env PREPROD vào Project thử rồi gõ sai / đúng
    du_an.ENV_ORDER  # noqa: B018
    jobs2 = copy.deepcopy(jobs["SIT"]["pay"])
    srv.jobs["PREPROD"] = {"pay": jobs2}
import json  # noqa: E402
dd = json.loads((T / "goc/du-an.json").read_text())
dd["ds"][0]["envs"] = ["SIT", "PT", "UAT", "PREPROD"]
(T / "goc/du-an.json").write_text(json.dumps(dd))
du_an.reload() if hasattr(du_an, "reload") else None
with du_an.scope("pay"):
    if "PREPROD" in [str(e) for e in du_an.ENV_ORDER]:
        JK.build_plan = lambda env, specs, params, gated=None: {"ma": "M2", "muc": []}
        JK.begin = lambda code, e, c: {"viec": "V2"}
        k = JK.rebuild(B + "PREPROD/job/pay/5/", {"xac_nhan": "SIT"})
        check("AC-277", "PREPROD: gõ sai tên env thì từ chối, can_go_env", k.get("can_go_env") == "PREPROD", k)
        k = JK.rebuild(B + "PREPROD/job/pay/5/", {"xac_nhan": "preprod"})
        check("AC-277", "PREPROD: gõ đúng (không phân biệt hoa thường, M-SM7 so chữ hoa) thì chạy", k.get("viec") == "V2", k)
        JK.build_plan, JK.begin = real_plan, real_begin
    else:
        check("AC-277", "dựng env PREPROD cho Project thử (du_an đọc lại du-an.json)", False, list(du_an.ENV_ORDER))
# AC-375 (D-77): Rebuild ở PROD không còn chốt phiên PROD (không đăng nhập phiên nào): gõ PROD là chạy. Jenkins PROD = Jenkins giả (cùng máy chủ).
srv.jobs["PROD"] = {"pay": copy.deepcopy(jobs["SIT"]["pay"])}
(T / "goc/devops.env").write_text("", encoding="utf-8")
import os  # noqa: E402
os.environ.update(JENKINS_PROD_URL=srv.url, JENKINS_PROD_TOKEN="tester:tok-123")
with du_an.scope("pay"):
    JK.build_plan = lambda env, specs, params, gated=None: {"ma": "M3", "muc": []}
    JK.begin = lambda code, e, c: {"viec": "V3"}
    k = JK.rebuild(B + "PROD/job/pay/5/", {"xac_nhan": "UAT"})
    check("AC-375", "PROD: gõ sai tên env thì can_go_env PROD (chốt duy nhất của hàm)", k.get("can_go_env") == "PROD", k)
    k = JK.rebuild(B + "PROD/job/pay/5/", {"xac_nhan": "PROD"})
    check("AC-375", "PROD không phiên PROD: gõ PROD thì chạy, không can_phien_prod", k.get("viec") == "V3" and "can_phien_prod" not in k, k)
    JK.build_plan, JK.begin = real_plan, real_begin
M.ket()

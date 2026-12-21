#!/usr/bin/env python3
"""bang_mot_vong.py — AC-691 (FR-313, B-16): bảng Jenkins bỏ GET `api/json` từng build. Ô của `jenkins_cfm.table()` mang thêm `nguyen_nhan`, `ngat`
(cùng luật `jenkins_cfm.causes_of` với `wf_cfm.read_one`); `bang.rows` đưa ô bảng vào `buoc`, `read_one` chỉ GET wfapi khi có ô.

    python3 man/jenkins/tests/bang_mot_vong.py         # cổng: số lời gọi, số vòng (mốc phía Jenkins giả), golden
    python3 man/jenkins/tests/bang_mot_vong.py --do    # in thêm giây (trễ 0,15 s) và cỡ phản hồi bảng để ghi do.md

Falsifier (đỏ trên mã trước AC-691):
  - 20 repo SIT, lạnh (status_table(new=True) + bang.rows): > 33 lời gọi Jenkins, hay `buoc` > 6 vòng (trước: 53 lời gọi, 10 vòng);
  - lượt poll có 4 build đang chạy: > 5 lời gọi (trước: 9);
  - ô bảng: khoá cũ khác thứ tự hay giá trị (so, kq, sha, rc, luc, url, ms, uoc, ai, ai_id), hay thiếu nguyen_nhan, ngat ở cuối;
  - chi tiết build lấy từ ô bảng khác chi tiết lấy qua api/json (so, dang, kq, tt, stages, nguyen_nhan, ngat; BUILDING → kq "", dang True);
  - hàng của /bang, Why failed?, Compare, Replay plan sau khi đệm lấy từ bảng khác bản đi api/json (Replayed còn dau, Rejected còn tu_choi,
    build bị xoá còn doc_loi);
  - ô thiếu nguyen_nhan (skill cũ, E-J14) mà không GET api/json; tree bảng thiếu _class của action hay shortDescription (E-J15).
Cầu thật + skill jenkins THẬT + Jenkins giả trên loopback (gia_jenkins.py). Không mạng ngoài 127.0.0.1.
"""
import copy
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

DO = "--do" in sys.argv
REPOS = [f"s{i:02d}" for i in range(1, 21)]
M.DU_AN = {"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "UAT"],
                                  "repos": {r: {"nhom": "svc", "jenkins": "AEH/pay/{env}/" + r, "gitlab": "aeh/pay/" + r} for r in REPOS}}]}


def ok_build(so: int) -> dict:
    return GJ.B(so, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"])


def helm_only(so: int, goc: int) -> dict:
    h = GJ.B(so, None, GJ.NODE_STAGES, None, None, ["helm"], cause=f"Replayed #{goc}", building=True)
    h["stages"] = ([{"name": n, "status": "NOT_EXECUTED", "startTimeMillis": GJ.NOW, "durationMillis": 0} for n in GJ.NODE_STAGES[:-1]]
                   + [{"name": "Helm Deploy", "status": "IN_PROGRESS", "startTimeMillis": GJ.NOW, "durationMillis": 0}])
    return h


# SIT: 14 build xong SUCCESS, 4 đang chạy (2 chạy, 1 chờ duyệt, 1 Retrigger Helm), 1 hỏng ở Build (không cần log), 1 bị từ chối.
# 6 build chưa thành công → mỗi job thêm lastSuccessfulBuild (wfapi + api/json như cũ): lạnh = 1 bảng + 20 wfapi + 6·2 = 33.
SIT = {r: [ok_build(10 + i)] for i, r in enumerate(REPOS[:14], 1)}
SIT["s15"] = [ok_build(1), GJ.B(2, None, GJ.NODE_STAGES, "Build", "IN_PROGRESS", ["b"], building=True)]
SIT["s16"] = [ok_build(1), GJ.B(2, None, GJ.NODE_STAGES, "Unit Test", "IN_PROGRESS", ["b"], building=True)]
SIT["s17"] = [ok_build(1), GJ.B(2, None, GJ.NODE_STAGES, "Approval", "PAUSED_PENDING_INPUT", ["w"], building=True)]
SIT["s18"] = [ok_build(1), GJ.B(17, "FAILURE", GJ.NODE_STAGES, "Helm Deploy", "FAILED", GJ.LOG_HELM), helm_only(18, 17)]
SIT["s19"] = [ok_build(1), GJ.B(5, "FAILURE", GJ.NODE_STAGES, "Build", "FAILED", GJ.LOG_TS)]
SIT["s20"] = [ok_build(1), GJ.B(8, "ABORTED", GJ.NODE_STAGES, "Approval", "ABORTED", ["Rejected"], ngat=["Rejected by Lan Nguyen"])]
# UAT: ca biên — hỏng ở Security Scans (log, Replay, Why failed?), build bị xoá (wfapi 404, E-J12), từ chối, Retrigger Helm, đang chạy
UAT = {"s01": [ok_build(1), GJ.B(41, "FAILURE", GJ.NODE_STAGES, "Security Scans", "FAILED", GJ.LOG_QG)],
       "s02": [ok_build(1), {**GJ.B(2, "FAILURE", GJ.NODE_STAGES, "Build", "FAILED", GJ.LOG_TS), "xoa": True}],
       "s03": [ok_build(1), GJ.B(8, "ABORTED", GJ.NODE_STAGES, "Approval", "ABORTED", ["Rejected"], ngat=["Rejected by Lan Nguyen"])],
       "s04": [ok_build(1), GJ.B(17, "FAILURE", GJ.NODE_STAGES, "Helm Deploy", "FAILED", GJ.LOG_HELM), helm_only(18, 17)],
       "s05": [ok_build(1), GJ.B(3, None, GJ.NODE_STAGES, "Build", "IN_PROGRESS", ["b"], building=True)]}
T, srv = M.dung({"SIT": copy.deepcopy(SIT), "UAT": copy.deepcopy(UAT)}, "jig-jk-mot-vong-")
check = M.check

import du_an  # noqa: E402

from man.jenkins.cau import bang, jenkins as JK  # noqa: E402
from nguon.jenkins import client as CJ, wf  # noqa: E402

B = srv.url + "/job/AEH/job/pay/job/"
FOLDER = lambda p: p.count("/job/") == 3 and p.endswith("/api/json")  # noqa: E731  lời gọi bảng (thư mục env)
REAL_DETAILS = wf.details


def vong(moc: list) -> int:
    """Chuỗi dài nhất các lời gọi nối nhau (lời gọi sau bắt đầu khi lời gọi trước đã xong), mốc phía Jenkins giả (như ke_hoach_song_song)."""
    xs = sorted((s, e) for s, e, _ in moc)
    dai: list = []
    for i, (s, _) in enumerate(xs):
        dai.append(1 + max((dai[j] for j in range(i) if xs[j][1] <= s), default=0))
    return max(dai, default=0)


def lanh() -> None:
    wf._done.clear()
    wf._names.clear()
    wf._tried.clear()
    CJ.runner.memory.clear()


def cu(items, new=False):
    """Đường cũ: bỏ ô bảng khỏi mục → wf_cfm GET api/json từng build."""
    return REAL_DETAILS([{k: v for k, v in it.items() if k != "bang"} for it in items], new)


def doc(env: str, tre: float = 0.0) -> tuple[dict, list, list]:
    srv.tre, n0, m0 = tre, len(srv.calls), len(srv.moc)
    r = bang.rows(env, new=True)
    srv.tre = 0.0
    return r, [c[1] for c in srv.calls[n0:]], srv.moc[m0:]


OLD_KEYS = ["so", "kq", "sha", "rc", "luc", "url", "ms", "uoc", "ai", "ai_id"]


def o_mong(env: str, repo: str, b: dict) -> dict:
    """Ô bảng (khoá cũ) mà bản trước AC-691 in ra cho build b của Jenkins giả."""
    return {"so": b["number"], "kq": "BUILDING" if b["building"] else b["result"], "sha": b["tag"], "rc": "", "luc": b["timestamp"],
            "url": srv.url + srv.job_path(env, repo) + f"{b['number']}/", "ms": None if b["building"] else b["duration"], "uoc": b["estimatedDuration"],
            "ai": "Tester", "ai_id": "tester"}


with du_an.scope("pay"):
    # ── 1. Lạnh: 20 repo SIT. Trễ 0,3 s để lệch giữa các luồng (GIL, dựng parser) không nối hai vòng.
    lanh()
    r, calls, moc = doc("SIT", 0.3)
    check("AC-691", "20 repo SIT: đủ 20 hàng", sorted(x["repo"] for x in r.get("hang") or []) == REPOS, r)
    check("AC-691", "lạnh ≤ 33 lời gọi Jenkins (1 bảng + 20 wfapi + 6 lastSuccessfulBuild × 2; trước 53)", len(calls) <= 33, [len(calls), calls])
    per_build = [c for c in calls if c.endswith("/api/json") and not FOLDER(c) and "lastSuccessfulBuild" not in c]
    check("AC-691", "không GET api/json của build nào có ô bảng (chỉ lastSuccessfulBuild còn GET)", not per_build, per_build)
    vb = vong([m for m in moc if not FOLDER(m[2])])
    print(f"     (lạnh: {len(calls)} lời gọi, buoc {vb} vòng)")
    check("AC-691", "buoc ≤ 6 vòng (mốc phía Jenkins giả; trước 10)", 0 < vb <= 6, [vb, sorted(round(m[0] - moc[0][0], 2) for m in moc)])
    check("AC-691", "E-J15: tree bảng có _class của action và shortDescription của cause",
          bool(srv.trees) and "actions[_class," in srv.trees[-1] and "shortDescription" in srv.trees[-1], srv.trees[-1:])

    # ── 2. Poll: build đã xong lấy từ đệm, 4 build đang chạy chỉ wfapi
    CJ.runner.memory.clear()
    n0 = len(srv.calls)
    bang.rows("SIT")
    poll = [c[1] for c in srv.calls[n0:]]
    check("AC-691", "poll 4 build đang chạy ≤ 5 lời gọi (1 bảng + 4 wfapi; trước 9)", len(poll) <= 5 and not [c for c in poll if c.endswith("/api/json") and not FOLDER(c)], poll)

    # ── 3. Golden ô bảng: khoá cũ y từng byte, đúng thứ tự; chỉ thêm nguyen_nhan, ngat ở cuối
    t = CJ.status_table(True, "SIT")["bang"]
    bad = []
    for repo in REPOS:
        o, b = (t.get(repo) or {}).get("SIT") or {}, SIT[repo][-1]
        if list(o) != OLD_KEYS + ["nguyen_nhan", "ngat"] or json.dumps({k: o[k] for k in OLD_KEYS}) != json.dumps(o_mong("SIT", repo, b)) \
                or o["nguyen_nhan"] != [b["cause"]] or o["ngat"] != b["ngat"]:
            bad.append([repo, o, o_mong("SIT", repo, b)])
    check("AC-691", "B-16: ô bảng giữ khoá cũ y từng byte, đúng thứ tự; thêm nguyen_nhan (lời bắt đầu), ngat (lời ngắt) ở cuối", not bad, bad[:2])
    tu = CJ.status_table(True, "UAT")["bang"]
    check("AC-691", "Retrigger Helm: nguyen_nhan «Replayed #17»; bị từ chối: ngat «Rejected by Lan Nguyen»",
          tu["s04"]["UAT"].get("nguyen_nhan") == ["Replayed #17"] and tu["s03"]["UAT"].get("ngat") == ["Rejected by Lan Nguyen"], [tu.get("s04"), tu.get("s03")])

    # ── 4. Chi tiết từ ô bảng = chi tiết qua api/json (E-J11), mọi build SIT và UAT
    ta = CJ.status_table(True)["bang"]
    items = [{"url": o["url"], "log": False, "bang": {k: o.get(k) for k in ("so", "kq", "nguyen_nhan", "ngat")}}
             for envs in ta.values() for o in envs.values() if o and o.get("url")]
    n0 = len(srv.calls)
    moi = REAL_DETAILS(items, True)
    via = [c[1] for c in srv.calls[n0:] if c[1].endswith("/api/json")]
    goc = cu(items, True)
    lech = [u for u in goc if u != "_loi" and goc[u] != moi.get(u)]
    check("AC-691", f"E-J11: {len(items)} build, chi tiết từ ô bảng y chi tiết qua api/json (so, dang, kq, tt, stages, nguyen_nhan, ngat)",
          len(goc) == len(items) and not lech, [(u, goc[u], moi.get(u)) for u in lech[:2]])
    del2 = B + "UAT/job/s02/2/"
    check("AC-691", "E-J12: build bị xoá (wfapi 404) vẫn GET api/json như cũ và giữ lỗi đọc; build khác không GET api/json",
          [c for c in via] == ["/job/AEH/job/pay/job/UAT/job/s02/2/api/json"] and bool((moi.get(del2) or {}).get("loi")), [via, moi.get(del2)])
    b15 = moi.get(B + "SIT/job/s15/2/") or {}
    check("AC-691", "E-J11: ô BUILDING → kq \"\", dang True, số build từ bảng", b15.get("kq") == "" and b15.get("dang") is True and b15.get("so") == 2, b15)

    # ── 5. E-J14: ô thiếu nguyen_nhan (skill cũ, skill giả) → GET api/json như cũ
    u1 = B + "SIT/job/s01/11/"
    n0 = len(srv.calls)
    k = REAL_DETAILS([{"url": u1, "log": False, "bang": {"so": 11, "kq": "SUCCESS"}}], True)
    check("AC-691", "E-J14: ô thiếu nguyen_nhan, ngat → GET api/json như cũ, chi tiết đủ",
          "/job/AEH/job/pay/job/SIT/job/s01/11/api/json" in [c[1] for c in srv.calls[n0:]] and (k.get(u1) or {}).get("nguyen_nhan") == ["Started by user Tester"], k)

    # ── 6. /bang, Why failed?, Compare, Replay plan sau khi đệm lấy từ bảng y bản đi api/json
    def ket() -> dict:
        out = {}
        for env in ("SIT", "UAT"):
            CJ.runner.memory.clear()
            out[env] = bang.rows(env, new=True).get("hang")
        out["why"] = bang.why(B + "UAT/job/s01/41/")
        c = bang.compare()
        out["compare"] = {"tt": c.get("tt"), "bang": c.get("bang")}
        p = JK.replay_plan([B + "UAT/job/s01/41/"], "replay")
        out["replay"] = [p.get("loi"), p.get("muc")]
        return out

    lanh()
    a = ket()
    lanh()
    wf.details = cu
    try:
        b = ket()
    finally:
        wf.details = REAL_DETAILS
    for key in ("SIT", "UAT", "why", "compare", "replay"):
        check("AC-691", f"{key}: sau khi đệm lấy từ bảng ra y bản đi api/json", json.dumps(a[key], sort_keys=True) == json.dumps(b[key], sort_keys=True), [a[key], b[key]])
    hs, hu = {x["repo"]: x for x in a["SIT"]}, {x["repo"]: x for x in a["UAT"]}
    check("AC-691", "Retrigger Helm còn dau helm #17; bị từ chối còn tu_choi; build bị xoá còn doc_loi; chờ duyệt waiting",
          hs["s18"]["dau"] == {"kieu": "helm", "truoc": 17} and hs["s20"]["tu_choi"] == "Lan Nguyen" and hs["s20"]["tt"] == "rejected"
          and bool(hu["s02"].get("doc_loi")) and hs["s17"]["tt"] == "waiting" and hu["s04"]["dau"] == {"kieu": "helm", "truoc": 17}, [hs["s18"], hs["s20"], hu["s02"]])
    check("AC-691", "Why failed? và Replay plan của build hỏng ở Security Scans vẫn chạy (sonar, replay bỏ Security Scans)",
          a["why"].get("loai") == "sonar" and not a["replay"][0] and (a["replay"][1] or [{}])[0].get("bo") == ["Security Scans"], [a["why"], a["replay"]])

    # ── 7. --do: giây (trễ 0,15 s như PRD) và cỡ phản hồi bảng (E-J16)
    if DO:
        lanh()
        t0 = time.monotonic()
        _, calls, _ = doc("SIT", 0.15)
        s_lanh = time.monotonic() - t0
        CJ.runner.memory.clear()
        srv.tre, n0, t0 = 0.15, len(srv.calls), time.monotonic()
        bang.rows("SIT")
        s_poll, n_poll, srv.tre = time.monotonic() - t0, len(srv.calls) - n0, 0.0
        one = json.dumps(CJ.status_table(True, "SIT")["bang"])
        alls = json.dumps(CJ.status_table(True)["bang"])
        bot = lambda x: json.dumps({r: {e: {k: v for k, v in o.items() if k not in ("nguyen_nhan", "ngat")} for e, o in es.items()} for r, es in json.loads(x).items()})  # noqa: E731
        print(f"DO AC-691: lạnh 20 repo SIT {len(calls)} lời gọi {s_lanh:.2f} s; poll {n_poll} lời gọi {s_poll:.2f} s; "
              f"bảng SIT {len(one)} B (không khoá mới {len(bot(one))} B); status_table(\"\") {len(alls)} B (không khoá mới {len(bot(alls))} B)")

M.ket()

#!/usr/bin/env python3
"""replay_song_song.py — AC-692 (FR-313): Replay plan đọc trang Replay của nhiều build trong MỘT tiến trình con (`wf_cfm replay-xem-nhieu`,
pool 6 build, mỗi build 3 GET song song: replay/, api/json của job, api/json của build); `replay-xem <url>` giữ khuôn in cũ.

    python3 man/jenkins/tests/replay_song_song.py         # cổng: số tiến trình con, số vòng, golden, thứ tự lỗi
    python3 man/jenkins/tests/replay_song_song.py --do    # in thêm giây (trễ 0,15 s) để ghi do.md

Falsifier (đỏ trên mã trước AC-692):
  - 6 build, đệm `_done` trống: > 2 tiến trình con (trước: 1 buoc + 6 replay-xem) hay > 1 vòng GET sau `buoc` (trước: 18);
  - `diff`, `bam`, `bo`, `tiep`, `moi_hon`, `nap_them` khác bản đi `replay-xem` từng build; câu chặn khác bản cũ;
  - lỗi trả về không phải lỗi đầu tiên theo thứ tự build (build 2 trang Replay 403, build 4 404 → lỗi build 2; build 2 403, build 3 trượt kiểm → lỗi build 2);
  - build 3 trượt kiểm (hỏng ở Build) mà vẫn GET trang Replay của build 3..6;
  - `replay-xem <url>` in khác khuôn cũ (khoá, thứ tự, loi_script, JIG_LOI khi Jenkins từ chối).
Cầu thật + skill jenkins THẬT + Jenkins giả trên loopback (gia_jenkins.py). Không mạng ngoài 127.0.0.1.
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

DO = "--do" in sys.argv
REPOS = [f"r{i}" for i in range(1, 7)]
ENVS = ["SIT", "UAT", "PT", "DEV"]
M.DU_AN = {"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": False, "gitlab_nhom": "aeh/pay", "envs": ENVS,
                                  "repos": {r: {"nhom": "svc", "jenkins": "AEH/pay/{env}/" + r, "gitlab": "aeh/pay/" + r} for r in REPOS}}]}


def sonar(so: int, **k) -> dict:
    return {**GJ.B(so, "FAILURE", GJ.NODE_STAGES, "Security Scans", "FAILED", GJ.LOG_QG), **k}


def env_jobs() -> dict:
    out = {e: {r: [GJ.B(1, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"]), sonar(40 + i)] for i, r in enumerate(REPOS, 1)} for e in ENVS}
    out["SIT"]["r6"].append(GJ.B(47, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"]))  # job có build mới hơn build hỏng: moi_hon
    build_fail = GJ.B(43, "FAILURE", GJ.NODE_STAGES, "Build", "FAILED", GJ.LOG_TS)
    out["UAT"]["r3"][-1] = dict(build_fail)  # UAT: build 3 trượt kiểm
    out["PT"]["r2"][-1]["replay_ma"] = 403  # PT: build 2 trang Replay 403, build 3 trượt kiểm
    out["PT"]["r3"][-1] = dict(build_fail)
    out["DEV"]["r2"][-1]["replay_ma"] = 403  # DEV: build 2 403, build 4 404
    out["DEV"]["r4"][-1]["replay_ma"] = 404
    return out


T, srv = M.dung(env_jobs(), "jig-jk-replay-ss-")
check = M.check

import du_an  # noqa: E402

from man.jenkins.cau import jenkins as JK  # noqa: E402
from nguon.jenkins import client as CJ, wf  # noqa: E402

B = srv.url + "/job/AEH/job/pay/job/"
URLS = {e: [B + f"{e}/job/{r}/{srv.jobs[e][r][1]['number']}/" for r in REPOS] for e in ENVS}
REAL_RUN = wf.run
chay: list = []  # (lệnh, bắt đầu, xong) mỗi tiến trình con wf_cfm


def run_dem(*a, **k):
    t0 = time.monotonic()
    try:
        return REAL_RUN(*a, **k)
    finally:
        chay.append((a[0], t0, time.monotonic()))


wf.run = run_dem


def vong(moc: list) -> int:
    """Chuỗi dài nhất các lời gọi nối nhau (mốc phía Jenkins giả), như ke_hoach_song_song, bang_mot_vong."""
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


def tuan_tu(urls):
    """Đường cũ: một tiến trình con `replay-xem` mỗi build, nối nhau theo thứ tự."""
    return {u: wf.replay_view(u) for u in urls}


def plan(env: str, tre: float = 0.0, cu: bool = False) -> tuple[dict, list, list, list]:
    lanh()
    srv.tre, n0, m0, c0 = tre, len(srv.calls), len(srv.moc), len(chay)
    saved = getattr(wf, "replay_views", None)
    if cu:
        wf.replay_views = tuan_tu
    try:
        p = JK.replay_plan(URLS[env], "replay")
    finally:
        srv.tre = 0.0
        if cu and saved is not None:
            wf.replay_views = saved
    return p, [c[1] for c in srv.calls[n0:]], srv.moc[m0:], chay[c0:]


def gon(p: dict):
    return p.get("loi") or [{k: m.get(k) for k in ("url", "repo", "so", "bo", "web", "diff", "tiep", "moi_hon", "nap_them", "bam")} for m in p.get("muc") or []]


with du_an.scope("pay"):
    # ── 1. 6 build, đệm trống: ≤ 2 tiến trình con, ≤ 1 vòng GET sau buoc (trễ 0,3 s để lệch luồng không nối hai vòng)
    p, calls, moc, con = plan("SIT", 0.3)
    check("AC-692", "6 build SIT hỏng ở Security Scans: kế hoạch lập được, 6 mục", not p.get("loi") and len(p.get("muc") or []) == 6, p.get("loi") or p.get("muc"))
    check("AC-692", "≤ 2 tiến trình con (buoc + replay-xem-nhieu; trước 1 + 6 replay-xem)", len(con) <= 2, [c[0] for c in con])
    xong_buoc = max((c[2] for c in con if c[0] == "buoc"), default=0.0)
    sau = [m for m in moc if m[0] >= xong_buoc]
    vs = vong(sau)
    print(f"     (6 build: {len(con)} tiến trình con, {len(sau)} GET sau buoc trong {vs} vòng)")
    check("AC-692", "≤ 1 vòng GET sau buoc (3 GET × 6 build cùng lúc; trước 18 vòng)", 0 < vs <= 1, [vs, sorted((round(m[0] - xong_buoc, 2), m[2]) for m in sau)])
    check("AC-692", "sau buoc đúng 18 GET: replay/, api/json của job, api/json của build, mỗi build một lần", len(sau) == 18
          and sorted(m[2] for m in sau) == sorted(x for u in URLS["SIT"] for x in (u[len(srv.url):] + "replay/", u[len(srv.url):].rsplit("/", 2)[0] + "/api/json",
                                                                                     u[len(srv.url):] + "api/json")), sorted(m[2] for m in sau))
    check("AC-692", "không POST gì", not [c for c in srv.calls if c[0] == "POST"])

    # ── 2. Golden: kế hoạch y bản đi replay-xem từng build (diff, bam, bo, tiep, moi_hon, nap_them)
    a = gon(p)
    b = gon(plan("SIT", cu=True)[0])
    check("AC-692", "diff, bam, bo, tiep, moi_hon, nap_them y bản tuần tự (replay-xem từng build)", json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True), [a, b])
    m6 = (p.get("muc") or [{}] * 6)[5]
    check("AC-692", "moi_hon của job có build mới hơn; tiep từ nextBuildNumber", m6.get("moi_hon") == 47 and m6.get("tiep") == 48 and (p["muc"][0].get("tiep") == 42), [m6, p["muc"][0]])

    # ── 3. Build 3 trượt kiểm: câu chặn y cũ, không GET trang Replay của build 3..6
    p, calls, moc, con = plan("UAT")
    pc = plan("UAT", cu=True)[0]
    check("AC-692", "UAT build 3 hỏng ở Build: câu chặn y bản cũ", p.get("loi") == pc.get("loi") == "r3 #43 did not fail at SonarQube, so Replay would not help. Rebuild it instead.", [p, pc])
    rp = [c for c in calls if c.endswith("/replay/")]
    check("AC-692", "chỉ GET trang Replay của build 1, 2 (không build 3..6)", sorted(rp) == sorted(u[len(srv.url):] + "replay/" for u in URLS["UAT"][:2]), rp)

    # ── 4. Thứ tự lỗi (E-J17): lỗi đầu theo thứ tự build, như bản tuần tự
    p, calls, _, _ = plan("PT")
    pc = plan("PT", cu=True)[0]
    check("AC-692", "PT build 2 trang Replay 403, build 3 trượt kiểm: trả lỗi build 2 (y bản cũ)", p.get("loi") == pc.get("loi") and str(p.get("loi") or "").startswith("r2: "), [p, pc])
    check("AC-692", "PT: không GET trang Replay của build 3..6", not [c for c in calls if c.endswith("/replay/") and any(f"/{r}/" in c for r in REPOS[2:])], calls)
    p = plan("DEV")[0]
    pc = plan("DEV", cu=True)[0]
    check("AC-692", "DEV build 2 403, build 4 404: trả lỗi build 2 (lỗi đầu theo thứ tự), y bản cũ", p.get("loi") == pc.get("loi") and str(p.get("loi") or "").startswith("r2: "), [p, pc])

    # ── 5. replay-xem <url> một URL: khuôn in cũ
    u1 = URLS["SIT"][0]
    rc, text = REAL_RUN("replay-xem", u1)
    d = json.loads(text.strip().splitlines()[-1]) if rc == 0 else {}
    check("AC-692", "replay-xem <url>: khoá và thứ tự cũ (script, tiep, moi_nhat, hang_doi, so, dang, kq, nap_them)",
          list(d) == ["script", "tiep", "moi_nhat", "hang_doi", "so", "dang", "kq", "nap_them"] and d["script"] == GJ.NODE and d["tiep"] == 42 and d["so"] == 41
          and d["kq"] == "FAILURE" and d["dang"] is False and d["hang_doi"] is False and d["nap_them"] == 0, [rc, text[:300]])
    srv.jobs["SIT"]["r1"][1]["script"] = ""
    rc2, text2 = REAL_RUN("replay-xem", u1)
    rc3, text3 = REAL_RUN("replay-xem", URLS["PT"][1])
    check("AC-692", "replay-xem: trang có textarea rỗng vẫn in script rỗng; Jenkins từ chối trang Replay → thoát 1, một dòng JIG_LOI, không token",
          rc2 == 0 and json.loads(text2.strip().splitlines()[-1]).get("script") == "" and rc3 == 1 and "403" in text3 and "tok-123" not in text3, [rc2, text2[:200], rc3, text3[:200]])
    srv.jobs["SIT"]["r1"][1]["script"] = GJ.NODE
    rc4, text4 = REAL_RUN("replay-xem-nhieu", stdin=json.dumps([URLS["DEV"][1], "ftp://x/1/", u1]))
    d4 = json.loads(text4.strip().splitlines()[-1]) if rc4 == 0 else {}
    check("AC-692", "replay-xem-nhieu: lỗi một build ở mục đó (JIG_LOI), URL lạ tu_choi, build khác đủ khuôn replay-xem; token không ra stdout",
          rc4 == 0 and "403" in str((d4.get(URLS["DEV"][1]) or {}).get("loi")) and d4.get("ftp://x/1/") == {"loi": "JIG_LOI tu_choi 400"}
          and list(d4.get(u1) or {}) == list(d) and "tok-123" not in text4, [rc4, text4[:400]])
    v = wf.replay_views([u1, URLS["DEV"][1]])
    check("AC-692", "wf.replay_views: lỗi đã phân loại như replay_view (câu, không chuỗi thô)", v[URLS["DEV"][1]].get("loi") == wf.replay_view(URLS["DEV"][1]).get("loi")
          and v[u1].get("script") == GJ.NODE, v)

    # ── 7. AC-743 (P3): lỗi lạ của một build (api/json không phải dict, JSON hỏng) chỉ ở mục build đó; lệnh vẫn in JSON, thoát 0;
    #    lỗi đã phân loại (403) không bị nuốt thành lỗi lạ. Trước AC-743: AttributeError thoát khỏi tp.map → cả lô mang một lỗi, kế hoạch báo build 1.
    sit = srv.jobs["SIT"]
    sit["r3"][1]["api_than"] = [1]  # list khác rỗng: .get ném AttributeError ([] thì `or {}` nuốt, không phải lỗi lạ)
    sit["r5"][1]["api_than"] = "{hong"  # JSON hỏng: ValueError
    lo = [URLS["SIT"][0], URLS["SIT"][1], URLS["SIT"][2], URLS["DEV"][1], URLS["SIT"][4]]
    try:
        rc7, text7 = REAL_RUN("replay-xem-nhieu", stdin=json.dumps(lo))
        d7 = json.loads(text7.strip().splitlines()[-1]) if rc7 == 0 else {}
    finally:
        sit["r3"][1].pop("api_than", None)
        sit["r5"][1].pop("api_than", None)
    srv.job_than[("SIT", "r3")] = [1]  # api/json build còn đọc được ở bước kiểm (buoc); job r3 lạ chỉ trong replay-xem-nhieu
    try:
        p7 = plan("SIT")[0]
    finally:
        srv.job_than.clear()
    check("AC-743", "replay-xem-nhieu: build 3 api/json [1], build 5 JSON hỏng → mỗi build đó {loi: JIG_LOI loi 0}; lệnh in JSON, thoát 0",
          rc7 == 0 and d7.get(lo[2]) == {"loi": "JIG_LOI loi 0"} and d7.get(lo[4]) == {"loi": "JIG_LOI loi 0"}, [rc7, text7[:600]])
    check("AC-743", "build 1, 2 cùng lô giữ đủ khuôn replay-xem (script, tiep, so); build 403 vẫn JIG_LOI quyen 403, không thành loi 0",
          all(list(d7.get(u) or {}) == list(d) and (d7.get(u) or {}).get("script") == GJ.NODE for u in lo[:2])
          and "403" in str((d7.get(lo[3]) or {}).get("loi")) and (d7.get(lo[3]) or {}).get("loi") != "JIG_LOI loi 0", d7)
    check("AC-743", "Replay plan SIT, api/json job r3 là [1]: lỗi mang repo r3 (không gán cho r1), không có kế hoạch",
          str(p7.get("loi") or "").startswith("r3: ") and not p7.get("muc"), p7)

    # ── 6. --do: giây (trễ 0,15 s như PRD)
    if DO:
        t0 = time.monotonic()
        _, c_moi, _, k_moi = plan("SIT", 0.15)
        s_moi = time.monotonic() - t0
        t0 = time.monotonic()
        _, c_cu, _, k_cu = plan("SIT", 0.15, cu=True)
        s_cu = time.monotonic() - t0
        print(f"DO AC-692: Replay plan 6 build SIT trễ 0,15 s: trước {len(k_cu)} tiến trình con, {len(c_cu)} GET, {s_cu:.2f} s; "
              f"sau {len(k_moi)} tiến trình con, {len(c_moi)} GET, {s_moi:.2f} s")

M.ket()

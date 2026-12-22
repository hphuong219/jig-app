#!/usr/bin/env python3
"""wf_cfm.py — tiến trình con của nguon/jenkins (giữ token như jenkins_cfm.py, chạy cùng Project qua JIG_DU_AN). Cầu gọi qua nguon/jenkins/wf.run.

Lệnh (mọi URL đi qua client của đúng cụm, jenkins_cfm.jenkins_of / cluster_of_url: token NON-PROD không tới cụm PROD và ngược lại, FR-172):
  buoc                 stdin [{"url": build, "log": bool, "log_neu": mẫu?, "bang": {so, kq, nguyen_nhan, ngat}?}] → {url: {stages, tt, nguyen_nhan, ngat, so, dang, kq, log?, log_bo?}} (wfapi/describe, causes, đuôi log).
                       bang (AC-691): ô của bảng; có thì không GET api/json (trừ khi wfapi 404)
                       log_neu (AC-452): chỉ đọc consoleText khi stage hỏng khớp mẫu này hay không rõ stage hỏng; bỏ thì ghi log_bo=true
  replay-xem <url>     mainScript của build (GET {build}/replay/), nextBuildNumber và build mới nhất của job. Chỉ đọc.
  replay-xem-nhieu     stdin [url…] (≤ REPLAY_MAX) → {url: khuôn replay-xem | {"loi"}} (AC-692): pool REPLAY_PAR build, mỗi build 3 GET song song. Chỉ đọc.
  replay-chay <url>    GHI. stdin {"script": mainScript đã duyệt} → POST {build}/replay/run; in {"http", "truoc"} (số build kế tiếp lúc gửi)
  tim-replay <url> <n> build mới (số ≥ n) của job có cause «Replayed #<số của url>»: {"build": url, "so": n} hay {}
  restart-xem <url>    stage Jenkins cho Restart from Stage (GET {build}/restart/), nextBuildNumber và build mới nhất của job. Chỉ đọc.
  restart-chay <url> <stage>  GHI. POST {build}/restart/restart stageName=<stage>; in {"http", "truoc"}
  tim-restart <url> <n> build mới (số ≥ n) có cause «Restarted from build #<số của url>, stage …»: {"build": url, "so": n} hay {}
  log-tu <url> <bat_dau>  logText/progressiveText từ byte bat_dau: {"chu", "tiep", "con", "kq" khi hết log} (drawer log chảy trực tiếp)
  tham-so <url>        parameter của build (actions.parameters): {"so", "params": [[tên, giá trị], …]} theo thứ tự Jenkins (Rebuild, FR-224). Chỉ đọc.
Lỗi đọc in một dòng JIG_LOI (jenkins_cfm.error_kind) rồi thoát 1. Không in token."""

from __future__ import annotations

import html
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))

import jenkins_cfm as K  # noqa: E402  (nạp skill, chốt cụm, đọc Project của JIG_DU_AN)

J = K.J
LOG_LINES = 160  # đuôi log trả về cho Why failed? (FR-181)
LOG_MARK = re.compile(r"Quality Gate failed|QUALITY GATE STATUS|sonarScan: expected a non-empty readable LCOV report|UPGRADE FAILED|timed out waiting for the condition|"
                      r"ImagePullBackOff|ErrImagePull|Tests?:\s+\d+ failed|Total: \d+ \(HIGH|error TS\d+|BUILD FAILURE|npm ERR!", re.I)
MARK_KEYS = ("quality gate", "sonarscan:", "upgrade failed", "timed out waiting", "imagepullbackoff", "errimagepull", "test", "total: ", "error ts",
             "build failure", "npm err!")  # mỗi nhánh của LOG_MARK mở đầu bằng một chữ ở đây: lọc rẻ trước regex (re.I chậm ~6 lần trên log 7 MB, AC-452)
LINE_MAX = 400
PROGRESS_MAX = 256 * 1024
FAIL_TT = ("FAILED", "ABORTED")  # stage hỏng như man/jenkins/cau/bang.steps (fail)


def client(u: str):
    return K.jenkins_of(K.cluster_of_url(u))


def read_one(item: dict) -> tuple[str, dict]:
    u = str(item.get("url") or "")
    if not re.match(r"https?://", u):
        return u, {"loi": "JIG_LOI tu_choi 400"}
    b = u.rstrip("/") + "/"
    try:
        jk = client(b)
        gone = False
        try:
            w = jk.get(b + "wfapi/describe") or {}
        except J.HttpError as e:
            if e.code != 404:
                raise
            w, gone = {}, True
        t = item.get("bang")
        if isinstance(t, dict) and "nguyen_nhan" in t and "ngat" in t and not gone:
            # AC-691 (E-J11): ô của bảng (jenkins_cfm.table, cùng causes_of) đã có số, kết quả, lời bắt đầu, lời ngắt: không GET api/json
            kq = t.get("kq") or ""
            so, dang, start, stop = t.get("so"), kq == "BUILDING", list(t.get("nguyen_nhan") or [])[:6], list(t.get("ngat") or [])[:6]
            kq = "" if dang else kq
        else:  # E-J12 build bị xoá hay job freestyle (wfapi 404), E-J14 ô thiếu khoá, lastSuccessfulBuild: như cũ
            info = jk.get(b + "api/json", "number,building,result,timestamp,duration,actions[_class,causes[_class,shortDescription,userId,userName]]") or {}
            so, dang, kq = info.get("number"), bool(info.get("building")), info.get("result") or ""
            start, stop = K.causes_of(info.get("actions"))
        out = {"so": so, "dang": dang, "kq": kq, "tt": str(w.get("status") or ""),
               "stages": [{"ten": str(s.get("name") or "")[:80], "tt": str(s.get("status") or ""), "bd": int(s.get("startTimeMillis") or 0),
                           "ms": int(s.get("durationMillis") or 0)} for s in (w.get("stages") or []) if isinstance(s, dict)][:40],
               "nguyen_nhan": start, "ngat": stop}
        if not item.get("log") and item.get("log_neu") and not out["dang"]:
            failed = next((s["ten"] for s in out["stages"] if s["tt"] in FAIL_TT), None)
            if failed is None or re.search(str(item["log_neu"]), failed, re.I):
                item = {**item, "log": True}
            else:
                out["log_bo"] = True  # stage hỏng không cần log để phân loại (AC-452): Why failed? đọc log khi bấm
        if item.get("log") and not out["dang"]:
            text = jk.get(b + "consoleText", raw=True) or ""
            lines = text.splitlines()
            marks = [ln for ln in lines[:-LOG_LINES] if any(k in ln.lower() for k in MARK_KEYS) and LOG_MARK.search(ln)][-20:]
            out["log"] = [ln[:LINE_MAX] for ln in marks + lines[-LOG_LINES:]]
        return u, out
    except (J.HttpError, OSError, K.WrongCluster) as e:
        return u, {"loi": K.error_kind(e)}


def cmd_buoc() -> None:
    items = json.loads(sys.stdin.read() or "[]")
    if not isinstance(items, list):
        items = []
    with ThreadPoolExecutor(6) as tp:
        print(json.dumps(dict(tp.map(read_one, [x for x in items[:80] if isinstance(x, dict)]))))


TEXTAREA = re.compile(r"<textarea[^>]*name=\"_\.mainScript\"[^>]*>(.*?)</textarea>", re.S)
STAGE_SELECT = re.compile(r"<select[^>]*name=\"stageName\"[^>]*>(.*?)</select>", re.S)
OPTION = re.compile(r"<option[^>]*value=\"([^\"]*)\"", re.S)


def job_of(u: str) -> str:
    return re.sub(r"\d+/?$", "", u.rstrip("/") + "/")


REPLAY_PAR = 6  # AC-692: số build Replay plan đọc cùng lúc
REPLAY_MAX = 20  # như REPO_MAX của màn (man/jenkins/cau/jenkins.py)


def replay_one(u: str) -> dict:
    """mainScript, nextBuildNumber, build mới nhất, kết quả build: 3 GET song song (AC-692). Lỗi ném ra theo thứ tự cũ: trang replay/ trước;
    trang không có script thì trả loi_script, bỏ lỗi của 2 GET kia (E-J19: chấp nhận 2 GET thừa); rồi job, rồi build."""
    b = u.rstrip("/") + "/"
    jk = client(b)
    with ThreadPoolExecutor(3) as tp:
        f_page = tp.submit(jk.get, b + "replay/", raw=True)
        f_job = tp.submit(jk.get, job_of(b) + "api/json", "nextBuildNumber,lastBuild[number],inQueue")
        f_info = tp.submit(jk.get, b + "api/json", "number,building,result")
        page = f_page.result() or ""
        m = TEXTAREA.search(page)
        if not m:
            return {"loi_script": "khong_co"}
        job, info = f_job.result() or {}, f_info.result() or {}
    script = html.unescape(m.group(1))
    if script.startswith("\n"):  # trình duyệt bỏ một dòng trống đầu của textarea; Jenkins in thêm nó
        script = script[1:]
    loaded = len(re.findall(r"name=\"_\.(?!mainScript)[^\"]+\"", page))  # script nạp thêm (load, library) mà Replay cũng cho sửa
    return {"script": script, "tiep": job.get("nextBuildNumber"), "moi_nhat": (job.get("lastBuild") or {}).get("number"),
            "hang_doi": bool(job.get("inQueue")), "so": info.get("number"), "dang": bool(info.get("building")), "kq": info.get("result") or "",
            "nap_them": loaded}


def cmd_replay_xem(u: str) -> None:
    print(json.dumps(replay_one(u)))


def _replay_try(u: str) -> tuple[str, dict]:
    if not re.match(r"https?://", u):
        return u, {"loi": "JIG_LOI tu_choi 400"}
    try:
        return u, replay_one(u)
    except (J.HttpError, OSError, K.WrongCluster) as e:  # lỗi một build nằm ở chính mục đó như read_one
        return u, {"loi": K.error_kind(e)}
    except Exception:  # noqa: BLE001  AC-743 (P3): lỗi lạ (api/json không phải dict…) chỉ hỏng build đó, không kéo cả lô
        return u, {"loi": "JIG_LOI loi 0"}


def cmd_replay_nhieu() -> None:
    urls = json.loads(sys.stdin.read() or "[]")
    urls = [str(x) for x in urls if isinstance(x, str)][:REPLAY_MAX] if isinstance(urls, list) else []
    tokens = getattr(J, "tokens", None)
    env_file = getattr(J, "ENV_FILE", None)
    # AC-743 (P2): nạp devops.env ở luồng chính trước pool (skill gán _TOKENS={} trước khi đọc xong; D-131).
    # Vòng 2: chỉ khi devops.env đã có — tokens() của skill tạo tệp mẫu nếu chưa có, làm Jenkins PROD thành «đã cấu hình».
    if urls and callable(tokens) and env_file and os.path.exists(env_file):
        try:
            tokens()
        except Exception:  # noqa: BLE001  đọc tệp hỏng: từng build tự báo lỗi token của nó
            pass
    with ThreadPoolExecutor(REPLAY_PAR) as tp:
        print(json.dumps(dict(tp.map(_replay_try, urls))))


def cmd_replay_chay(u: str) -> None:
    b = u.rstrip("/") + "/"
    d = json.loads(sys.stdin.read() or "{}")
    script = str(d.get("script") or "")
    if not script:
        print("JIG_LOI tu_choi 400", file=sys.stderr)
        sys.exit(1)
    jk = client(b)
    before = (jk.get(job_of(b) + "api/json", "nextBuildNumber") or {}).get("nextBuildNumber")
    form = {"mainScript": script, "json": json.dumps({"mainScript": script})}
    try:
        status, _ = jk.post(b + "replay/run", form)
    except J.HttpError as e:
        print(f"HTTP {e.code}")
        sys.exit(1)
    print(json.dumps({"http": status, "truoc": before}))
    sys.exit(0 if status in (200, 201, 302, 303) else 1)


def cmd_restart_xem(u: str) -> None:
    b = u.rstrip("/") + "/"
    jk = client(b)
    try:
        page = jk.get(b + "restart/", raw=True) or ""
    except J.HttpError as e:
        if e.code != 404:  # 404: Jenkins không cho Restart from Stage build này (đang chạy, không phải Declarative)
            raise
        page = ""
    m = STAGE_SELECT.search(page)
    stages = [html.unescape(x) for x in OPTION.findall(m.group(1))] if m else []
    job = jk.get(job_of(b) + "api/json", "nextBuildNumber,lastBuild[number]") or {}
    info = jk.get(b + "api/json", "number,building,result") or {}
    print(json.dumps({"stages": stages, "tiep": job.get("nextBuildNumber"), "moi_nhat": (job.get("lastBuild") or {}).get("number"),
                      "so": info.get("number"), "dang": bool(info.get("building"))}))


def cmd_restart_chay(u: str, stage: str) -> None:
    b = u.rstrip("/") + "/"
    jk = client(b)
    before = (jk.get(job_of(b) + "api/json", "nextBuildNumber") or {}).get("nextBuildNumber")
    try:
        status, _ = jk.post(b + "restart/restart", {"stageName": stage, "json": json.dumps({"stageName": stage})})
    except J.HttpError as e:
        print(f"HTTP {e.code}")
        sys.exit(1)
    print(json.dumps({"http": status, "truoc": before}))
    sys.exit(0 if status in (200, 201, 302, 303) else 1)


def cmd_tim_replay(u: str, start: str, restart: bool = False) -> None:
    b = u.rstrip("/") + "/"
    orig = re.search(r"/(\d+)/?$", b)
    jk = client(b)
    d = jk.get(job_of(b) + "api/json", "builds[number,url,actions[causes[shortDescription]]]{0,6}") or {}
    n = orig.group(1) if orig else ""
    hit = (lambda t: t.startswith(f"Restarted from build #{n},")) if restart else (lambda t: t == f"Replayed #{n}")
    for x in d.get("builds") or []:
        if int(x.get("number") or 0) >= int(start or 0) and any(hit(str(c.get("shortDescription") or "").strip())
                                                              for a in x.get("actions") or [] for c in (a or {}).get("causes") or [] if isinstance(c, dict)):
            print(json.dumps({"build": x.get("url"), "so": x.get("number")}))
            return
    print(json.dumps({}))


def cmd_log_tu(u: str, start: str) -> None:
    """start < 0: đuôi log (PROGRESS_MAX byte cuối, cắt ở đầu dòng) để mở drawer nhanh; start ≥ 0: phần mới từ byte đó."""
    b = u.rstrip("/") + "/"
    jk = client(b)
    s = int(start or 0)
    url = b + "logText/progressiveText?start=" + str(max(0, s))
    if jk.wrong(url):
        raise K.WrongCluster(url)
    _, h, body = J.http("GET", url, {"Authorization": jk._auth})
    size = int(h.get("X-Text-Size") or 0) or max(0, s) + len(body)
    cut = False
    if s < 0 and len(body) > PROGRESS_MAX:
        body = body[-PROGRESS_MAX:]
        body = body[body.find(b"\n") + 1:]
        cut = True
    elif len(body) > PROGRESS_MAX:
        body, size = body[:PROGRESS_MAX], max(0, s) + PROGRESS_MAX
    more = (h.get("X-More-Data") or "").lower() == "true" or (s >= 0 and len(body) >= PROGRESS_MAX)
    out = {"chu": body.decode("utf-8", "replace"), "tiep": size, "cat": cut, "con": more}
    if not more:  # log đã hết: kết quả của build để drawer in «— STATUS —» mà không chờ lượt đọc bảng
        out["kq"] = (jk.get(b + "api/json", "result") or {}).get("result") or ""
    print(json.dumps(out))


def cmd_tham_so(u: str) -> None:
    b = u.rstrip("/") + "/"
    info = client(b).get(b + "api/json", "number,actions[parameters[name,value]]") or {}
    out = [[str(p.get("name") or ""), "" if p.get("value") is None else str(p.get("value")).lower() if isinstance(p.get("value"), bool) else str(p.get("value"))]
           for a in info.get("actions") or [] for p in (a or {}).get("parameters") or [] if isinstance(p, dict) and p.get("name")]
    print(json.dumps({"so": info.get("number"), "params": out}))


def main() -> None:
    cmd, rest = (sys.argv[1:2] or [""])[0], sys.argv[2:]
    if cmd == "buoc":
        return cmd_buoc()
    if cmd == "replay-xem" and rest:
        return cmd_replay_xem(rest[0])
    if cmd == "replay-xem-nhieu":
        return cmd_replay_nhieu()
    if cmd == "replay-chay" and rest:
        return cmd_replay_chay(rest[0])
    if cmd == "tim-replay" and len(rest) >= 2:
        return cmd_tim_replay(rest[0], rest[1])
    if cmd == "restart-xem" and rest:
        return cmd_restart_xem(rest[0])
    if cmd == "restart-chay" and len(rest) >= 2:
        return cmd_restart_chay(rest[0], rest[1])
    if cmd == "tim-restart" and len(rest) >= 2:
        return cmd_tim_replay(rest[0], rest[1], restart=True)
    if cmd == "log-tu" and len(rest) >= 2:
        return cmd_log_tu(rest[0], rest[1])
    if cmd == "tham-so" and rest:
        return cmd_tham_so(rest[0])
    print("JIG_LOI tu_choi 400", file=sys.stderr)
    sys.exit(2)


if __name__ == "__main__":
    try:
        main()
    except (J.HttpError, OSError, K.WrongCluster) as e:
        print(K.error_kind(e), file=sys.stderr)
        sys.exit(1)

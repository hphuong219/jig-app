"""Đọc Jenkins từ cầu (FR-215, nguon/jenkins): bảng build mỗi env, người dùng của token mỗi cụm, build chờ duyệt kèm gate.
Mọi lời gọi đi qua jenkins_cfm.py (runner.run): token chỉ ở tiến trình con. Không có luật giao diện; câu lỗi là câu chung của nguồn (runner.classify, gate).

Hàm công khai: status_table(new), clusters(), me(new), pending(new), check_gate(b, new), gate_result(rc, log, ref);
prod_ready(ws, fresh), forget_prod() (AC-373: C-PROD-1 của Jenkins PROD, màn Jenkins đăng ký vào cau/prod_access);
prod_configured(ws), envs() (AC-412, D-80: tab PROD của Jenkins theo URL Jenkins PROD, không theo Project).
Hằng: END, GATE_PASS, GATE_FAIL, GATE_LINE. Màn Jenkins, Waiting, GitLab gọi qua đây, không gọi mã của nhau."""

from __future__ import annotations

import json
import re
import threading
import time

import du_an
import to_chuc
from du_an import AUTO_APPROVE

from cau import config, runner, workspaces

END = {"SUCCESS", "UNSTABLE", "FAILURE", "ABORTED", "NOT_BUILT"}
TABLE_TTL = 8  # PRD Midnight §7: màn Jenkins đọc mỗi 10 giây, đệm /bang 8 giây (trước là 30); một lời gọi tree mỗi thư mục env (SM-M3)


GATE_PASS = ("SUCCESS", "UNSTABLE")  # khớp skill jenkins: build ở env nguồn qua gate; lên PROD skill vẫn chỉ nhận SUCCESS


GATE_FAIL = re.compile(r"\|\s*(\w+): FAIL \S+ #(\d+) \S+ ([A-Z]+)")  # dòng ❌ của gate: env nguồn, số build, kết quả


GATE_LINE = re.compile(r"^✅ (\S+)\s+ref=.*?\s+sha=\S+\s+→\s+(.*?)\s+\|", re.M)


def prod_configured(ws: str = "") -> bool:
    """AC-412 (D-80, FR-242): Jenkins PROD «đã cấu hình» = có URL cụm prod (biến, Setup › General, devops.env kể cả mẫu skill; Q1-P7).
    Của cả máy nên bỏ qua ws. Chỉ đọc tệp: không mạng, không tiến trình con, không đệm (gỡ URL là thấy ngay)."""
    return bool(to_chuc.cluster_url("jenkins", "prod"))


def envs() -> list:
    """AC-412 (FR-243): env của màn Jenkins = env thấp của Project + PROD cuối khi Jenkins PROD đã cấu hình (du_an.envs_man, luật một chỗ)."""
    return du_an.envs_man(prod_configured())


def clusters() -> list[dict]:
    """FR-122: env của màn Jenkins đọc ở cụm nào, để màn Builds ghi đang đọc từ đâu (địa chỉ, không token). AC-412: theo envs(), không theo Project."""
    by: dict[str, list] = {}
    for e in envs():
        by.setdefault(to_chuc.cluster(e), []).append(e)
    # FR-172: cụm prod chưa có địa chỉ: url rỗng, not_set, chu nói đường về Setup › General (trang hiện Not set)
    return [{"cum": c, "url": to_chuc.cluster_url("jenkins", c), "env": envs, "not_set": not to_chuc.cluster_url("jenkins", c),
             **({"chu": to_chuc.cluster_state("jenkins", envs[0])["chu"]} if not to_chuc.cluster_url("jenkins", c) else {})} for c, envs in by.items()]


def recheck(new: bool) -> dict:
    """Refresh: tiến trình con gọi Jenkins dù cụm đang tạm ngừng vì vừa từ chối token (jenkins_cfm.PAUSE)."""
    return {"env": {"JIG_KIEM_LAI": "1"}} if new else {}


def status_table(new: bool, env: str = "") -> dict:
    """Bảng build mới nhất. `env`: chỉ env đó (tab Status), đệm riêng mỗi env; rỗng: mọi env (Compare, Secrets, Git)."""
    def fetch():
        rc, out = runner.run("bang", *([env] if env else []), limit=90, **recheck(new))
        try:
            return {"bang": json.loads(out), "luc": time.strftime("%H:%M:%S")} if rc == 0 else runner.classify(rc, out)
        except ValueError:
            return runner.classify(rc, out)
    k = runner.memo(f"bang:{env}" if env else "bang", TABLE_TTL, fetch, new)
    return {**k, "cum": clusters()} if isinstance(k, dict) else k


def me(new: bool = False) -> dict:
    """FR-161: người dùng của token Jenkins mỗi cụm, để lọc Triggered by me. Đọc một lần mỗi giờ; token không qua trang."""
    def fetch():
        rc, out = runner.run("toi", limit=60, **recheck(new))
        try:
            return {"toi": json.loads(out)} if rc == 0 else runner.classify(rc, out)
        except ValueError:
            return runner.classify(rc, out)
    return runner.memo("toi", 3600, fetch, new)


PROD_TTL_OK = 300  # AC-373: C-PROD-1 sẵn sàng giữ 5 phút; lỗi giữ 30 giây. runner.memo không đệm lỗi nên đệm riêng ở đây
PROD_TTL_BAD = 30
PROD_LIMIT = 8  # giây; tiến trình con tự dừng GET /me sau 7 giây (jenkins_cfm.ME_TIMEOUT)
_prod: dict = {}  # địa chỉ Jenkins PROD -> (hết hạn epoch, dòng C-PROD-1)
_prod_lock = threading.Lock()


def _row(tt: str, ly_do: str, ma: str | None = None) -> dict:
    return {"nguon": "jenkins", "trang_thai": tt, "ma": ma, "ly_do": ly_do, "danh_tinh": None, "sua": "setup:prod:jenkins", "luc": int(time.time())}


def _prod_project(ws: str) -> str:
    """Project để tiến trình con chạy `kiem san_sang` (chỉ GET /me, không cần job của Project): Project đầu của workspace, không có thì Project
    đang dùng. AC-412 (D-80): không còn lọc theo Project.envs — Project không khai PROD vẫn kiểm Jenkins PROD khi có URL."""
    w = workspaces.find(ws or "")
    for c in (w or {}).get("du_an") or []:
        if du_an.find(c):
            return c
    try:
        return str(du_an.current().get("ma") or "")
    except Exception:  # noqa: BLE001 — chưa có Project nào: tiến trình con không chạy được
        return ""


def ready_row(rc: int, out: str) -> dict:
    """Kết quả `kiem san_sang` → C-PROD-1. Hết giờ (124) là qua_gio, thiếu skill (127) là loi; dòng JSON cuối là của tiến trình con."""
    if rc == 124:
        return _row("loi", f"Jenkins PROD did not answer in {PROD_LIMIT} s.", "qua_gio")
    if rc == 127:
        return _row("loi", config.MISSING_SKILL.strip())
    for line in reversed((out or "").strip().splitlines()):
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("trang_thai"):
            return d
        break
    return _row("loi", "Jig could not check Jenkins PROD.")


def prod_ready(ws: str, fresh: bool = False) -> dict:
    """AC-373 (FR-235): phép kiểm C-PROD-1 của Jenkins PROD, đăng ký vào cau/prod_access. Một GET /me ở tiến trình con (token không qua đây).
    AC-412 (D-80): chưa có URL Jenkins PROD → khong_dung, không gọi gì; có URL thì kiểm dù Project không khai PROD.
    Đệm theo địa chỉ PROD: tốt 5 phút, lỗi 30 giây; fresh bỏ đệm."""
    if not prod_configured(ws):
        return _row("khong_dung", "Jenkins PROD: Not set. Add its address in Setup › General.")
    code = _prod_project(ws)
    if not code:
        return _row("khong_dung", "No project is open, so Jig cannot check Jenkins PROD.")
    key, now = to_chuc.cluster_url("jenkins", "prod"), time.time()
    with _prod_lock:
        hit = _prod.get(key)
        if hit and not fresh and hit[0] > now:
            return dict(hit[1])
    rc, out = runner.run("kiem", "san_sang", limit=PROD_LIMIT, project=code)
    row = ready_row(rc, out)
    with _prod_lock:
        _prod[key] = (time.time() + (PROD_TTL_OK if row.get("trang_thai") == "san_sang" else PROD_TTL_BAD), row)
    return dict(row)


def forget_prod() -> None:
    """Bỏ đệm C-PROD-1 (prod_access.forget("jenkins") gọi qua quen: lưu hay quên token PROD, Refresh của màn Jenkins)."""
    with _prod_lock:
        _prod.clear()


def check_gate(b: dict, new: bool = False) -> dict:
    """Gate của env đang chờ với đúng tag của build đó. Chưa qua thì không cho Approve."""
    ref = b["rc_tag"] if b["env"] not in ("PT",) else b["image_tag"]
    if not ref:
        return {"ok": False, "ly_do": "This build has no tag to check."}

    def fetch():
        rc, log = runner.run("gate", b["env"], f"{du_an.gitlab(b['repo']) or b['repo']}:{ref}", limit=90)
        return gate_result(rc, log, ref)
    return runner.memo(f"gate:{b['url']}:{ref}", 60, fetch, new)


def gate_result(rc: int, log: str, ref: str) -> dict:
    """"Gate not passed" chỉ khi gate đã chạy và trượt. Gate không chạy được thì nói vì sao, và không đệm (FR-36)."""
    if rc == 0 and len(GATE_LINE.findall(log)) == 1:
        return {"ok": True, "ly_do": ""}
    m = GATE_FAIL.search(log)
    if m:
        return {"ok": False, "ly_do": f"Gate not passed: {m.group(1)} #{m.group(2)} is {m.group(3)}."}
    if "KHÔNG tồn tại trên GitLab" in log:
        return {"ok": False, "ly_do": f"Gate not passed: {ref} does not exist on GitLab."}
    if re.search(r"không thấy job|không thấy / trùng tên", log):
        bridge = "Gate could not run: Jig did not find this repo's job or GitLab link in the current project. Update the project in Setup."
    elif re.search(r"^❌ .*\|\s*\w+: FAIL", log, re.M):
        return {"ok": False, "ly_do": "Gate not passed. Open the build in Jenkins for details."}
    else:
        bridge = "Gate could not run. " + runner.classify(rc, log)["loi"]
    return {"ok": False, "ly_do": bridge, "loi": bridge}


def pending(new: bool = False) -> dict:
    """Build chờ duyệt kèm kết quả gate. `duoc` chỉ đúng với env cao hơn SIT, một input, không có ô tham số."""
    def fetch():
        rc, out = runner.run("cho-duyet", limit=120, **recheck(new))
        try:
            items = json.loads(out.strip().splitlines()[-1]) if rc == 0 else None
        except (IndexError, ValueError):
            items = None
        if not isinstance(items, list):
            return {"build": [], **runner.classify(rc, out)}
        found = []
        for b in items:
            connect = du_an.of_build(b["url"])
            if connect:
                b["env"], b["repo"] = connect
                b["duoc"] = b["env"] in AUTO_APPROVE and b["so_input"] == 1 and not b["co_tham_so"]
                b["gate"] = check_gate(b, new) if b["duoc"] else {"ok": False, "ly_do": ""}
                found.append(b)
        return {"build": found, "luc": time.strftime("%H:%M:%S")}
    return runner.memo("cho-duyet", 20, fetch, new)

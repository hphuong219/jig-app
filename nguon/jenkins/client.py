"""Đọc Jenkins từ cầu (FR-215, nguon/jenkins): bảng build mỗi env, người dùng của token mỗi cụm, build chờ duyệt kèm gate.
Mọi lời gọi đi qua jenkins_cfm.py (runner.run): token chỉ ở tiến trình con. Không có luật giao diện; câu lỗi là câu chung của nguồn (runner.classify, gate).

Hàm công khai: status_table(new), clusters(), me(new), pending(new), check_gate(b, new), gate_result(rc, log, ref).
Hằng: END, GATE_PASS, GATE_FAIL, GATE_LINE. Màn Jenkins, Waiting, GitLab gọi qua đây, không gọi mã của nhau."""

from __future__ import annotations

import json
import re
import time

import du_an
import to_chuc
from du_an import AUTO_APPROVE

from cau import config, runner

END = {"SUCCESS", "UNSTABLE", "FAILURE", "ABORTED", "NOT_BUILT"}
TABLE_TTL = 8  # PRD Midnight §7: màn Jenkins đọc mỗi 10 giây, đệm /bang 8 giây (trước là 30); một lời gọi tree mỗi thư mục env (SM-M3)


GATE_PASS = ("SUCCESS", "UNSTABLE")  # khớp skill jenkins: build ở env nguồn qua gate; lên PROD skill vẫn chỉ nhận SUCCESS


GATE_FAIL = re.compile(r"\|\s*(\w+): FAIL \S+ #(\d+) \S+ ([A-Z]+)")  # dòng ❌ của gate: env nguồn, số build, kết quả


GATE_LINE = re.compile(r"^✅ (\S+)\s+ref=.*?\s+sha=\S+\s+→\s+(.*?)\s+\|", re.M)


def clusters() -> list[dict]:
    """FR-122: env của Project đọc ở cụm nào, để màn Builds ghi đang đọc từ đâu (địa chỉ, không token)."""
    by: dict[str, list] = {}
    for e in config.ENV_ORDER:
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

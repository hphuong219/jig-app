"""Stage, cause, log và Replay của build Jenkins (FR-180 đến FR-183, PRD §7 «Jenkins 10 giây», «Replay»; nguon/jenkins). Không câu chữ giao diện.

Mọi lời gọi Jenkins đi qua tiến trình con nguon/jenkins/wf_cfm.py (token chỉ ở đó, cụm theo env của build như jenkins_cfm.py).
Đệm: build đã xong không đổi nữa nên giữ theo URL (kèm đuôi log nếu đã đọc); build đang chạy đọc lại mỗi lượt (SM-M3: wfapi chỉ cho build
đang chạy hay có số mới). Danh sách stage của job (để vẽ bước chưa tới là todo) nhớ theo job từ build đã xong gần nhất.

Hàm công khai: run(lệnh, …, stdin, limit), details(items, new), stage_names(job_url), remember_names(url, stages), job_of(url),
replay_view(url), replay_views(urls), replay_run(url, script), find_replay(url, start), log_from(url, start), build_params(url)."""

from __future__ import annotations

import json
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

import cai_dat

from cau import config, owner, runner

WF = str(Path(__file__).resolve().parent / "wf_cfm.py")
WRITES = {"replay-chay", "restart-chay"}
KEEP = 600  # build đã xong giữ trong đệm (mỗi Project)
_lock = threading.Lock()
_done: dict[str, dict] = {}  # khoá Project|url → chi tiết build đã xong
_tried: dict[str, float] = {}  # khoá Project|job → hạn: job chưa có build thành công nào, không hỏi lại trước hạn (SM-M3)
TRIED_TTL = 600
_names: dict[str, tuple[list[str], bool]] = {}  # khoá Project|job → (tên stage, lấy từ build SUCCESS): bản của build thành công thắng, không thì bản dài nhất


def run(*args: str, stdin: str = "", limit: int = 90) -> tuple[int, str]:
    """Như cau.runner.run nhưng cho wf_cfm.py, có stdin (mainScript không đi qua argv). Lệnh ghi phải chạy trong phạm vi Project (FR-133)."""
    if args[0] in WRITES:
        owner.need_scope()
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL
    try:
        r = subprocess.run([sys.executable, WF, *args], input=stdin, capture_output=True, text=True, timeout=limit, cwd=str(config.ROOT),
                           env=owner.child_env(""))
    except subprocess.TimeoutExpired:
        return 124, f"Not finished after {limit} s: {' '.join(args[:2])}\n"
    return r.returncode, cai_dat.trim_guide(r.stdout + r.stderr, "Jenkins or GitLab token is missing or rejected. Open Setup.")


def job_of(url: str) -> str:
    return re.sub(r"\d+/?$", "", str(url or "").rstrip("/") + "/")


def _k(x: str) -> str:
    return runner.counter_lock(x)


def stage_names(job_url: str) -> list[str]:
    return list((_names.get(_k(job_of(job_url))) or ([], False))[0])


def names_known(job_url: str) -> bool:
    """Đã biết danh sách stage đầy đủ của job (từ một build thành công), hay vừa hỏi mà job chưa có build thành công (không hỏi lại trước TRIED_TTL)."""
    k = _k(job_of(job_url))
    return bool((_names.get(k) or ([], False))[1]) or _tried.get(k, 0) > time.time()


def mark_tried(job_url: str) -> None:
    _tried[_k(job_of(job_url))] = time.time() + TRIED_TTL


def remember_names(url: str, stages: list[dict], success: bool = False) -> None:
    names = [s["ten"] for s in stages if s.get("ten")]
    k = _k(job_of(url))
    old, old_ok = _names.get(k) or ([], False)
    if names and (success or (not old_ok and len(names) >= len(old))):
        _names[k] = (names, success)


def details(items: list[dict], new: bool = False) -> dict:
    """{url: chi tiết} cho các build. items: [{"url", "xong": bool, "log": bool, "log_neu": mẫu stage, "bang": ô bảng (AC-691)}]. Build đã xong có trong đệm thì không gọi Jenkins
    (trừ khi cần log mà đệm chưa có; log_neu: đệm đủ khi đã có log hay đã bỏ log vì stage hỏng không khớp, AC-452). Lỗi của một build nằm ở chính mục đó ({"loi": câu}); lỗi cả lệnh thì {"_loi": câu}."""
    out, ask = {}, []
    for it in items:
        u = str(it.get("url") or "")
        hit = _done.get(_k(u))
        if hit and not new and (hit.get("log") is not None or not it.get("log")) and (not it.get("log_neu") or hit.get("log") is not None or hit.get("log_bo")):
            out[u] = hit
        else:
            ask.append({"url": u, "log": bool(it.get("log")), **({"log_neu": str(it["log_neu"])} if it.get("log_neu") and not it.get("log") else {}),
                        **({"bang": it["bang"]} if isinstance(it.get("bang"), dict) else {})})  # AC-691: ô bảng thay GET api/json
    if ask:
        rc, text = run("buoc", stdin=json.dumps(ask), limit=120)
        try:
            got = json.loads(text.strip().splitlines()[-1]) if rc == 0 else None
        except (IndexError, ValueError):
            got = None
        if not isinstance(got, dict):
            return {**out, "_loi": runner.classify(rc, text)["loi"]}
        with _lock:
            for u, d in got.items():
                if not isinstance(d, dict):
                    continue
                if d.get("loi"):
                    d = {"loi": runner.classify(1, d["loi"])["loi"]}
                elif not d.get("dang"):
                    _done[_k(u)] = d
                    remember_names(u, d.get("stages") or [], d.get("kq") in ("SUCCESS", "UNSTABLE"))
                out[u] = d
            while len(_done) > KEEP:
                _done.pop(next(iter(_done)))
    return out


def _json_tail(rc: int, text: str):
    try:
        return json.loads(text.strip().splitlines()[-1]) if rc == 0 else None
    except (IndexError, ValueError):
        return None


def replay_view(url: str) -> dict:
    """mainScript và số build của job (chỉ đọc). {"script", "tiep", "moi_nhat", "so", "dang", "kq", "nap_them"} hay {"loi"}."""
    rc, text = run("replay-xem", url, limit=60)
    d = _json_tail(rc, text)
    return d if isinstance(d, dict) else runner.classify(rc, text)


def replay_views(urls: list[str]) -> dict:
    """Như replay_view cho nhiều build trong một tiến trình con (AC-692, pool 6): {url: khuôn replay_view}. Lỗi một build nằm ở mục đó;
    lỗi cả lệnh (token, quá giờ) thì mọi mục mang cùng lỗi, nên người gọi đi theo thứ tự build vẫn báo lỗi ở build đầu như bản tuần tự."""
    urls = list(dict.fromkeys(str(u) for u in urls))
    if not urls:
        return {}
    rc, text = run("replay-xem-nhieu", stdin=json.dumps(urls), limit=90)
    d = _json_tail(rc, text)
    if not isinstance(d, dict):
        bad = runner.classify(rc, text)
        return {u: dict(bad) for u in urls}
    return {u: ({"loi": runner.classify(1, x["loi"])["loi"]} if x.get("loi") else x) if isinstance(x := d.get(u), dict) else {"loi": runner.classify(1, "")["loi"]}
            for u in urls}


def _drop_table() -> None:
    """AC-744 (P5): ghi xong thì bỏ đệm bảng Status (khoá `bang`, `bang:<env>` của client.status_table, starts tăng thế hệ mẫu) để Refresh
    sau POST mở lượt đọc mới. Cùng khoá với man/jenkins/cau/jenkins.drop_table và man/cho/cau/approve.drop_table."""
    runner.delete_buffer("bang", starts=True)


def replay_run(url: str, script: str) -> dict:
    """GHI: POST {build}/replay/run với mainScript đã duyệt. {"http", "truoc"} hay {"loi", "kieu"} (quá giờ là Không rõ kết quả)."""
    rc, text = run("replay-chay", url, stdin=json.dumps({"script": script}), limit=90)
    d = _json_tail(rc, text)
    if isinstance(d, dict) and rc == 0:
        _drop_table()
        return d
    k = runner.classify(rc, text, write=True)
    if k.get("kieu") == "khong_ro" or k.get("khong_ro"):
        _drop_table()  # quá giờ hay Cancel sau khi gửi: có thể Jenkins đã nhận POST
    return k


def restart_view(url: str) -> dict:
    """Stage Jenkins cho Restart from Stage (chỉ đọc). {"stages", "tiep", "moi_nhat", "so", "dang"} hay {"loi"}."""
    rc, text = run("restart-xem", url, limit=60)
    d = _json_tail(rc, text)
    return d if isinstance(d, dict) else runner.classify(rc, text)


def restart_run(url: str, stage: str) -> dict:
    """GHI: Restart from Stage (POST {build}/restart/restart). {"http", "truoc"} hay {"loi", "kieu"} (quá giờ là Không rõ kết quả)."""
    rc, text = run("restart-chay", url, stage, limit=90)
    d = _json_tail(rc, text)
    if isinstance(d, dict) and rc == 0:
        _drop_table()
        return d
    k = runner.classify(rc, text, write=True)
    if k.get("kieu") == "khong_ro" or k.get("khong_ro"):
        _drop_table()  # quá giờ hay Cancel sau khi gửi: có thể Jenkins đã nhận POST
    return k


def find_restart(url: str, start: int) -> dict:
    rc, text = run("tim-restart", url, str(int(start or 0)), limit=30)
    d = _json_tail(rc, text)
    return d if isinstance(d, dict) else runner.classify(rc, text)


def find_replay(url: str, start: int) -> dict:
    rc, text = run("tim-replay", url, str(int(start or 0)), limit=30)
    d = _json_tail(rc, text)
    return d if isinstance(d, dict) else runner.classify(rc, text)


def log_from(url: str, start: int) -> dict:
    rc, text = run("log-tu", url, str(max(-1, int(start or 0))), limit=30)
    d = _json_tail(rc, text)
    return d if isinstance(d, dict) else runner.classify(rc, text)


def build_params(url: str) -> dict:
    """Parameter của build (chỉ đọc, FR-224): {"so", "params": [[tên, giá trị], …]} hay {"loi"}."""
    rc, text = run("tham-so", url, limit=30)
    d = _json_tail(rc, text)
    return d if isinstance(d, dict) and isinstance(d.get("params"), list) else runner.classify(rc, text)


@owner.on_change
def _forget(code: str) -> None:
    """Project đổi repo hay bị xoá: bỏ đệm của nó (như cau.runner.drop_memory)."""
    with _lock:
        for d in (_done, _names, _tried):
            for k in [k for k in list(d) if k.startswith(code + "|")]:
                d.pop(k, None)

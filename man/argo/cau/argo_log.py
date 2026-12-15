"""FR-165 phần 4, AC-251 đến AC-253, AC-259: Pod logs của một app Argo nonprod. Chỉ đọc.
Tiến trình con (argo_token.py log, chỉ mang token Argo nonprod) đọc luồng của Argo và in từng dòng chưa che; cầu che từng dòng ở đây rồi mới trả trang
hay ghi tệp Download. Log không ghi xuống đĩa trừ tệp Download người dùng bấm, không vào Activity, không đệm."""

from __future__ import annotations

import collections
import json
import os
import re
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path

from cau import activity, config, owner, runner

from man.argo.cau import argo
LINE_MAX = 2000
TAIL = 200
FULL_LINES = 50_000
FULL_BYTES = 10 * 1024 * 1024
FILE_BYTES = 200 * 1024 * 1024
READ_LIMIT = 600  # giây cho một lượt đọc log; quá thì dừng tiến trình con
HIDDEN = argo.HIDDEN
NOTE = "Values that look like passwords or tokens are replaced with [hidden by Jig]."
LOG_TEXT = {"quyen": "Your Argo account cannot read logs of this app (permission logs, get).", "khong-pod": "This pod is no longer in this app. Refresh Why?.",
            "dang-nhap": argo.READ_TEXT["dang-nhap"], "qua-gio": "Argo did not send the whole log in time.", "argo": "Argo did not return the log of this pod.",
            "o-dia": "Jig could not write the file in Downloads. Nothing was saved.", "dut": "The live log stopped: Argo closed the stream. Turn Live on to read again."}
NAME_RE = re.compile(r"[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?")  # tên pod, container của Kubernetes
written: set = set()  # tệp Download cầu đã ghi trong phiên này: chỉ những tệp này mới mở được trong Finder
written_lock = threading.Lock()


def refusal(kind: str) -> dict:
    return {"loi": kind if kind in LOG_TEXT or kind in argo.READ_TEXT else "argo", "cau": LOG_TEXT.get(kind) or argo.READ_TEXT.get(kind) or LOG_TEXT["argo"]}


def hide(text: str) -> tuple[str, int]:
    """Che một dòng log bằng bộ lọc của Ask Claude (cau/ssh/ask.py), giá trị thành [hidden by Jig]; trả kèm số giá trị đã che."""
    from cau.claude import SECRET
    n = 0
    for p in SECRET:
        text, k = p.subn(lambda m: m.group(1) + m.group(2) + HIDDEN, text)
        n += k
    return text, n


DICH_TTL = 60  # AC-512: giây một mục pod -> (ns, container) sống trong đệm argo-logdich:<app>


def _why_pod(app: str, pod: str) -> dict | None:
    """Pod trong đệm Why? còn hạn của app (chỉ đọc runner.memory, không gọi why): trang vừa mở Why? thì không cần hỏi Argo nữa."""
    got = runner.memory.get(runner.counter_lock("argo-why:" + app))
    if not got or got[0] <= time.time() or not isinstance(got[1], dict) or got[1].get("loi"):
        got = runner.memory.get(runner.counter_lock("argo-why-ngoai:" + app))  # AC-552: Why? chỉ đọc của app ngoài Project
    if not got or got[0] <= time.time() or not isinstance(got[1], dict) or got[1].get("loi"):
        return None
    p = next((x for x in got[1].get("pods") or [] if isinstance(x, dict) and x.get("ten") == pod), None)
    return {"ns": p["ns"], "containers": list(p["containers"])} if p and p.get("containers") else None


def pod_of(env: str, app: str, pod: str) -> dict:
    """AC-512 (FR-275): {ns, containers} của một pod của app, hay {"loi": kiểu}. Đệm argo-logdich:<app> ({pod: (hạn, {ns, containers})}, 60 giây,
    runner.memo theo Project); pod chưa có thì lấy từ đệm Why? còn hạn, không thì một tiến trình con `argo_token.py log-dich` (resource-tree + manifest pod,
    hai request). Tên đã che (argo.clean) trước khi đệm. argo_xoa.work bỏ đệm này cùng argo-why."""
    lock = "argo-logdich:" + app
    for _ in range(2):  # lượt gộp (single_flight) của pod khác cùng app không có pod này: đọc thêm một lượt
        now = time.time()
        got = runner.memory.get(runner.counter_lock(lock))
        pods = {k: v for k, v in (got[1] if got and got[0] > now and isinstance(got[1], dict) else {}).items() if v[0] > now}
        if pod in pods:
            return pods[pod][1]
        seen = _why_pod(app, pod)  # Why? vừa đọc: chép sang đệm 60 giây, không request nào

        def fetch(pods=pods, seen=seen):
            v = seen
            if v is None:
                k = argo.child("log-dich", env.lower(), app, pod)
                if k.get("loi"):
                    return {"loi": str(k["loi"])}
                v = {"ns": argo.clean(k.get("ns"), 253), "containers": [argo.clean(c, 253) for c in k.get("containers") or [] if isinstance(c, str)]}
            return {**pods, pod: (time.time() + DICH_TTL, v)}
        k = runner.memo(lock, DICH_TTL, fetch, True)
        if k.get("doi_du_an"):
            return k
        if k.get("loi"):
            return {"loi": str(k["loi"])}
        if pod in k:
            return k[pod][1]
    return {"loi": "argo"}


def target(app: str, pod: str, container: str, doc: bool = False) -> tuple[dict | None, dict | None]:
    """Pod phải nằm trong resource-tree của app, container phải thuộc pod; env từ ánh xạ app của Project (AC-511). AC-512: không chạy Why? đầy đủ (pod_of).
    doc (AC-552): đường chỉ đọc nhận cả app vừa tìm thấy ngoài Project (argo.read_target_doc)."""
    if not NAME_RE.fullmatch(pod or "") or not NAME_RE.fullmatch(container or ""):
        return None, refusal("khong-pod")
    env, refuse = argo.read_target_doc(app)[:2] if doc else argo.read_target(app)
    if refuse:
        return None, refuse
    p = pod_of(env, app, pod)
    if p.get("doi_du_an"):
        return None, p
    if p.get("loi"):
        return None, refusal(p["loi"])
    if container not in p["containers"] or not NAME_RE.fullmatch(p["ns"] or ""):
        return None, refusal("khong-pod")
    return {"env": env, "app": app, "pod": pod, "ns": p["ns"], "c": container}, None


def containers(app: str, pod: str, doc: bool = False) -> dict:
    """GET /argo/log/c (AC-512): container của một pod để trang chọn, cùng đường với target (không Why?). {ns, containers} hay câu lỗi. doc: như target."""
    if not NAME_RE.fullmatch(pod or ""):
        return refusal("khong-pod")
    env, refuse = argo.read_target_doc(app)[:2] if doc else argo.read_target(app)
    if refuse:
        return refuse
    p = pod_of(env, app, pod)
    if p.get("doi_du_an"):
        return p
    if p.get("loi"):
        return refusal(p["loi"])
    return {"ns": p["ns"], "containers": p["containers"]}


class Line(str):
    """Một dòng log chưa che, kèm giờ Argo ghi cho dòng đó (timeStampStr, có thể rỗng). Bên gọi cũ dùng như chuỗi thường."""
    ts = ""


def line_of(v) -> Line | None:
    """Dòng của tiến trình con: chuỗi (bản cũ) hay mảng [chữ, giờ] (FR-198: cột giờ của Pod logs)."""
    if isinstance(v, str):
        return Line(v)
    if isinstance(v, list) and v and isinstance(v[0], str):
        x = Line(v[0])
        x.ts = str(v[1])[:40] if len(v) > 1 and isinstance(v[1], str) else ""
        return x
    return None


def command(t: dict, previous: bool, tail: int, follow: bool = False) -> list[str]:
    return [sys.executable, str(Path(config.BRIDGE_FILE).resolve().parent / "argo_token.py"), "log", t["env"].lower(), t["app"], t["ns"], t["pod"], t["c"],
            "1" if previous else "0", str(tail), *(["follow"] if follow else [])]


def lines(t: dict, previous: bool, tail: int):
    """("dong", chữ chưa che) từng dòng, rồi đúng một ("het", kiểu lỗi hay ""). Tiến trình con bị giết khi quá READ_LIMIT hay khi bên đọc dừng giữa chừng.
    FR-199: tiến trình con mang token của đúng cụm của env (child_env), PROD chỉ khi có token PROD."""
    p = subprocess.Popen(command(t, previous, tail), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
                         env=argo.child_env([t["env"]]))
    late = []
    timer = threading.Timer(READ_LIMIT, lambda: (late.append(1), p.kill()))
    timer.start()
    end = "argo"
    try:
        for raw in p.stdout:
            try:
                v = json.loads(raw)
            except ValueError:
                continue
            x = line_of(v)
            if x is not None:
                yield "dong", x
            elif isinstance(v, dict):
                end = "" if v.get("end") else str(v.get("loi") or "argo")
                break
        if late:
            end = "qua-gio"
        yield "het", end
    finally:
        timer.cancel()
        if p.poll() is None:
            p.kill()
        try:
            p.wait(timeout=5)
        except subprocess.TimeoutExpired:
            pass  # đã kill: không chờ thêm


def shown(text: str) -> tuple[str, int]:
    text, n = hide(text)
    return (text[:LINE_MAX] + "…" if len(text) > LINE_MAX else text), n


def view(app: str, pod: str, container: str, previous: bool, full: bool, doc: bool = False) -> dict:
    """GET /argo/log: 200 dòng cuối; full: cả log của lần chạy, trần 50 000 dòng hay 10 MB, giữ phần cuối. Mỗi dòng che rồi mới cắt 2 000 ký tự.
    Dòng chưa che chỉ nằm trong bộ nhớ của lượt đọc này."""
    t, refuse = target(app, pod, container, doc)
    if refuse:
        return refuse
    keep, raw_size, total, end = collections.deque(), 0, 0, "argo"
    for kind, x in lines(t, previous, 0 if full else TAIL):
        if kind == "het":
            end = x
            break
        total += 1
        keep.append(x)
        raw_size += len(x)
        while len(keep) > FULL_LINES or raw_size > 4 * FULL_BYTES and len(keep) > 1:
            raw_size -= len(keep.popleft())
    if end:
        return refusal(end)
    out, at, hidden, size = [], [], 0, 0
    for x in reversed(keep):
        text, n = shown(x)
        size += len(text.encode("utf-8")) + 1
        if size > FULL_BYTES and out:
            break
        out.append(text)
        at.append(getattr(x, "ts", ""))
        hidden += n
    out.reverse()
    at.reverse()
    return {"dong": out, "gio": at, "tong": total if full else None, "cat": len(out) < total, "pod": pod, "c": container, "prev": previous, "full": full,
            "luc": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "an": hidden}


def file_name(t: dict, previous: bool) -> str:
    return f"{t['pod']}_{t['c']}{'_previous' if previous else ''}_{t['env'].lower()}_{time.strftime('%Y%m%d-%H%M')}"


def place(tmp: Path, folder: Path, base: str) -> str:
    """Đổi tệp tạm thành tên đích; trùng thì -2, -3… os.link không bao giờ đè tệp đã có."""
    for i in range(1, 1000):
        name = base + ("" if i == 1 else f"-{i}") + ".log"
        try:
            os.link(tmp, folder / name)
        except FileExistsError:
            continue
        tmp.unlink()
        return name
    raise OSError("no free name")


def download(app: str, pod: str, container: str, previous: bool, doc: bool = False) -> dict:
    """POST /argo/log/tai: cả log của lần chạy đang chọn vào ~/Downloads. Cầu che từng dòng rồi ghi thẳng vào tệp tạm cạnh đích, xong mới đổi tên:
    hỏng giữa chừng thì xoá tệp tạm, Downloads không có tệp dở. Vượt 200 MB thì giữ phần cuối, dòng đầu tệp ghi đã cắt. Activity chỉ có tên và số đếm."""
    t, refuse = target(app, pod, container, doc)
    if refuse:
        return refuse
    folder = Path.home() / "Downloads"
    head = (f"# Jig · env {t['env']} · app {app} · pod {pod} · container {container} · {'previous run' if previous else 'current run'} · read {time.strftime('%Y-%m-%d %H:%M:%S %z')}\n"
            f"# {NOTE}\n")
    tmp = cut = None
    try:
        folder.mkdir(parents=True, exist_ok=True)
        tmp = folder / f".jig-{secrets.token_hex(6)}.part"
        count, hidden, size, end = 0, 0, 0, "argo"
        with open(tmp, "w", encoding="utf-8", newline="\n") as f:
            os.chmod(tmp, 0o600)
            f.write(head)
            for kind, x in lines(t, previous, 0):
                if kind == "het":
                    end = x
                    break
                text, n = hide(x)
                f.write(text + "\n")
                count, hidden, size = count + 1, hidden + n, size + len(text.encode("utf-8")) + 1
        if end:
            tmp.unlink()
            return refusal(end)
        if size > FILE_BYTES:  # giữ 200 MB cuối, cắt ở đầu một dòng
            cut = folder / f".jig-{secrets.token_hex(6)}.part"
            with open(tmp, "rb") as src, open(cut, "wb") as dst:
                os.chmod(cut, 0o600)
                src.seek(len(head.encode("utf-8")) + size - FILE_BYTES)
                src.readline()
                rest = src.read()
                dst.write(f"# Cut: this log was larger than 200 MB, so Jig kept only the last {len(rest) // (1024 * 1024)} MB. Earlier lines are not in this file.\n".encode() + head.encode() + rest)
            count = rest.count(b"\n")
            tmp.unlink()
            tmp, cut = cut, None
        name = place(tmp, folder, file_name(t, previous))
        tmp = None
    except OSError:
        for x in (tmp, cut):
            if x is not None:
                x.unlink(missing_ok=True)
        return refusal("o-dia")
    except BaseException:
        for x in (tmp, cut):
            if x is not None:
                x.unlink(missing_ok=True)
        raise
    with written_lock:
        written.add(name)
    activity.log_action("argo-log-download", "ok", env=t["env"], repo=(argo.find_app(app) or ("", ""))[0], doi_tuong=f"{app} {pod}/{container}" + (" previous" if previous else ""),
                        ref=name, ghi_chu=f"{count} lines, {hidden} values hidden")
    return {"ok": True, "ten": name, "dong": count, "an": hidden, "cat": size > FILE_BYTES}


def reveal(path: Path) -> bool:
    return subprocess.run(["/usr/bin/open", "-R", str(path)], capture_output=True, timeout=10).returncode == 0


def show_in_finder(name: str) -> dict:
    """POST /argo/log/finder: chỉ tệp cầu vừa ghi trong phiên này, tên không có đường."""
    name = str(name or "")
    with written_lock:
        known = name in written
    path = Path.home() / "Downloads" / name
    if not known or "/" in name or name.startswith(".") or not path.is_file():
        return {"loi": "khong-tep", "cau": "Jig did not save this file, or it was moved."}
    try:
        return {"ok": True} if reveal(path) else {"loi": "finder", "cau": "Finder did not open."}
    except (OSError, subprocess.SubprocessError):
        return {"loi": "finder", "cau": "Finder did not open."}


# FR-198, AC-291: Live tail. Cầu giữ luồng follow=true của Argo trong một tiến trình con (argo_token.py log … follow), che từng dòng rồi đẩy lên trang
# bằng NDJSON trên một câu trả lời HTTP giữ mở (fetch đọc dần; EventSource không gửi được header Project). Trang đóng drawer, tắt Live hay đổi pod thì huỷ
# yêu cầu: lần ghi kế (dòng log hay nhịp 15 giây) hỏng, cầu giết tiến trình con. Mỗi cửa sổ một luồng (tham số w): luồng mới của cùng cửa sổ giết luồng cũ;
# cả cầu tối đa STREAM_MAX luồng, quá thì giết luồng cũ nhất. Log không ghi xuống đĩa, không đệm, không vào Activity.
STREAM_MAX = 4
BEAT = 15
WIN_RE = re.compile(r"[A-Za-z0-9_-]{1,40}")
streams: dict = {}  # w -> Popen, theo thứ tự mở
streams_lock = threading.Lock()


def _stop(p) -> None:
    if p.poll() is None:
        p.kill()
    try:
        p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        pass


def alive() -> int:
    """Số tiến trình con của Live tail còn sống (test AC-291 đếm)."""
    with streams_lock:
        return sum(1 for p in streams.values() if p.poll() is None)


def follow(h, app: str, pod: str, container: str, previous: bool, win: str, doc: bool = False) -> None:
    """GET /argo/log/song: dòng đầu là 200 dòng cuối (tail), rồi dòng mới tới đâu đẩy tới đó. Mỗi dòng {"l": chữ đã che, cắt 2 000 ký tự, "t": giờ Argo};
    hết luồng {"het": ""} hay {"het": kiểu lỗi, "cau": câu}. Dòng rỗng là nhịp giữ kết nối."""
    import queue
    if not WIN_RE.fullmatch(win or ""):
        return h._json({"loi": "argo", "cau": "Bad request."}, 400)
    t, refuse = target(app, pod, container, doc)
    if refuse:
        return h._json(refuse)
    p = subprocess.Popen(command(t, previous, TAIL, True), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
                         env=argo.child_env([t["env"]]))
    with streams_lock:
        old = [streams.pop(win, None)]
        while len(streams) >= STREAM_MAX:
            old.append(streams.pop(next(iter(streams))))
        streams[win] = p
    for x in old:
        if x is not None:
            _stop(x)
    q: queue.Queue = queue.Queue(maxsize=2000)

    def pump():
        try:
            for raw in p.stdout:
                q.put(raw)
        except (OSError, ValueError):
            pass
        q.put(None)
    owner.spawn(pump)  # luồng nền giữ Project của yêu cầu (AD-W4); chỉ đọc ống của tiến trình con
    try:
        h.send_response(200)
        h.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        h.send_header("Cache-Control", "no-store")
        h.send_header("X-Content-Type-Options", "nosniff")
        h.send_header("Connection", "close")
        h.end_headers()
        h.close_connection = True
        end = None
        while end is None:
            try:
                raw = q.get(timeout=BEAT)
            except queue.Empty:
                h.wfile.write(b"\n")
                h.wfile.flush()
                continue
            if raw is None:
                end = {"het": "argo", "cau": LOG_TEXT["argo"]}
                break
            try:
                v = json.loads(raw)
            except ValueError:
                continue
            x = line_of(v)
            if x is not None:
                text, _ = shown(x)
                h.wfile.write((json.dumps({"l": text, "t": x.ts}, ensure_ascii=False) + "\n").encode("utf-8"))
                h.wfile.flush()
            elif isinstance(v, dict):
                kind = "" if v.get("end") else str(v.get("loi") or "argo")
                end = {"het": kind, **({"cau": refusal(kind)["cau"]} if kind else {})}
        h.wfile.write((json.dumps(end, ensure_ascii=False) + "\n").encode("utf-8"))
        h.wfile.flush()
    except (BrokenPipeError, ConnectionResetError, OSError):
        pass  # trang đã huỷ: giết tiến trình con ở dưới
    finally:
        with streams_lock:
            if streams.get(win) is p:
                streams.pop(win, None)
        _stop(p)

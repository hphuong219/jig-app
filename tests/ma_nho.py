#!/usr/bin/env python3
"""AC-184 (FR-88): gõ mã xác nhận một lần trong phiên, phần cầu. Đồng hồ giả cho mốc hết hạn (D-15: mặc định 15 phút, R = codes.REMEMBER_SECONDS), HTTP thật tới cầu chạy trong tiến trình
(cổng loopback ngẫu nhiên), cầu thật chạy như app chạy (devops_cau.py, SIGTERM khi thoát). Mọi tệp trạng thái ở thư mục thử
(CAU_MA_TEP, CAU_KHOA_APP_TEP, CAU_NHAT_KY, CAU_THAO_TAC, CAU_TO_CHUC_TEP, CAU_CONG_CU_TEP), không đụng ~/.config/fa-cau, không gọi Jenkins.
Mỗi kiểm in một dòng "ok   AC-184 …" hay "HONG AC-184 …". `python3 tests/ma_nho.py AC-184`."""
import json
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path

import co_lap  # noqa: F401  cầu thật khởi động thì dọn phiên xem trong tmux: TMUX_TMPDIR phải là chỗ tạm, không phải socket của Jig đang mở

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-mn-"))
CODE_TEXT = "Ma-Thu-184-khong-that"


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


PORT = free_port()
STATE_ENV = dict(HOME=str(T / "h"), CAU_PORT=str(PORT), CAU_MA_TEP=str(T / "h/cfg/ma.json"), CAU_KHOA_APP_TEP=str(T / "h/cfg/khoa-app"), CAU_NHAT_KY=str(T / "h/nk.log"),
                 CAU_THAO_TAC=str(T / "h/tt.jsonl"), CAU_TO_CHUC_TEP=str(T / "h/cfg/to-chuc.json"), CAU_CONG_CU_TEP=str(T / "h/cfg/cong-cu.json"),
                 CAU_SSH_DK=str(T / "h/dk"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_NHIP="0")
(T / "h/cfg").mkdir(parents=True)
(T / "goc").mkdir()
os.environ.update(STATE_ENV)
import devops_cau as D  # noqa: E402
from cau import server as _server  # noqa: E402
_server.Handler.log_message = lambda self, *a: None  # dòng truy cập của cầu trong tiến trình không làm rối kết quả
from http.server import ThreadingHTTPServer  # noqa: E402
from cau import activity, codes, config, server  # noqa: E402
from man.jenkins.cau import jenkins
from man.api.cau import goi_api  # noqa: E402

UNIT = "AC-184"
broken = []


def check(name: str, correct: bool, more: object = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{UNIT} {name}" + (f"  ({str(more)[:300]})" if more != "" and not correct else ""))
    if not correct:
        broken.append(name)


class Clock:
    def __init__(self):
        self.t = 1_800_000_000.0

    def __call__(self):
        return self.t


clock = Clock()
codes.code_clock = clock
D.du_an.pin()  # gọi thẳng Đường ghi: trong phạm vi như yêu cầu thật (FR-133)
H = 3600
R = codes.REMEMBER_SECONDS  # D-15: 15 phút
REFUSE_EMPTY = "Type the confirmation code."

# ── 0. chuẩn bị: mã thật trong thư mục thử, cầu HTTP trong tiến trình ──────────────────────────────────────────────────
check("tệp mã, nhật ký nằm trong thư mục thử, không phải ~/.config/fa-cau", str(config.CODE_FILE).startswith(str(T)) and str(activity.ACTIONS_FILE).startswith(str(T)))
D.save_code(CODE_TEXT)
srv = ThreadingHTTPServer(("127.0.0.1", PORT), server.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}"


def http(path: str, body: dict | None = None, origin: str | None = BASE, base: str = BASE) -> dict:
    r = urllib.request.Request(base + path, data=None if body is None else json.dumps(body).encode(), method="GET" if body is None else "POST")
    if body is not None:
        r.add_header("Content-Type", "application/json")
        r.add_header("X-Jig-Project", "classforme")  # FR-133: Đường ghi phải nêu Project
        if origin:
            r.add_header("Origin", origin)
    try:
        with urllib.request.urlopen(r, timeout=10) as f:
            return json.loads(f.read())
    except urllib.error.HTTPError as e:
        return {"http": e.code, **json.loads(e.read() or b"{}")}


def reset_state():
    codes.remembered_until, codes.wrong_streak, codes.lock_until = 0.0, 0, 0.0


# ── 1. nhớ sau lần gõ đúng đầu tiên, mốc cố định (D-15: 15 phút) ───────────────────────────────────────────────────────────────
reset_state()
check("chưa nhớ: mã rỗng bị từ chối, câu Type the confirmation code.", D.check_code("") == REFUSE_EMPTY)
check("mã rỗng không tính là một lần sai (không đoán được gì)", codes.wrong_streak == 0)
t0 = clock.t
check("gõ đúng lần đầu: qua", D.check_code(CODE_TEXT) is None)
check("D-15: mặc định nhớ 15 phút như prototype", codes.REMEMBER_SECONDS == 15 * 60, codes.REMEMBER_SECONDS)
check("gõ đúng thì cầu nhớ tới đúng hết hạn sau lúc gõ", codes.remembered_until == t0 + R, codes.remembered_until - t0)
v = D.code_memory_view()
check("GET /ma/nho: nho=true, den đúng mốc, luc dạng HH:MM, không có mã hay băm",
      v["nho"] and v["den"] == int(t0 + R) and re.fullmatch(r"\d\d:\d\d", v["luc"]) and CODE_TEXT not in json.dumps(v) and "bam" not in v, v)
clock.t = t0 + R // 4
check("1:00 sau: mã rỗng qua bằng mã nhớ, luồng được đánh dấu ma_nho", D.check_code("") is None and activity.memory_mark.on is True)
check("gõ lại mã đúng khi đang nhớ: qua, KHÔNG gia hạn", D.check_code(CODE_TEXT) is None and codes.remembered_until == t0 + R, codes.remembered_until - t0)
check("gõ mã đúng thì luồng không mang cờ ma_nho (đã gõ thật)", activity.memory_mark.on is False)
clock.t = t0 + R - 60
check("trước hạn một phút: còn nhớ", D.check_code("") is None)
clock.t = t0 + R
check("đúng hạn: hỏi lại mã (mã rỗng bị từ chối)", D.check_code("") == REFUSE_EMPTY and not D.code_memory_view()["nho"])
check("hết hạn thì cờ ma_nho tắt", activity.memory_mark.on is False)
check("hết hạn rồi gõ đúng: nhớ lại một hạn mới tính từ lúc này", D.check_code(CODE_TEXT) is None and codes.remembered_until == clock.t + R)
check("hết hạn, gõ sai vẫn đếm sai như cũ", (clock.__setattr__("t", clock.t + 5 * H), D.check_code("sai-roi-184"))[1].startswith("Wrong confirmation code") and codes.wrong_streak == 1)
reset_state()

# ── 2. không ghi xuống đĩa, không ghi mã ra đâu ──────────────────────────────────────────────────────────────────────
def snapshot() -> dict:
    return {str(p): p.read_bytes() for p in T.rglob("*") if p.is_file()}


before = snapshot()
clock.t += 10
D.check_code(CODE_TEXT)
D.check_code("")
after = snapshot()
changed = sorted(k for k in after if before.get(k) != after[k])
check("nhớ không tạo hay sửa tệp nào ngoài nhật ký cầu (nk.log)", changed == [str(T / "h/nk.log")], changed)
mark = str(int(codes.remembered_until))
check("mã và mốc giờ nhớ không nằm trong tệp nào", not any(CODE_TEXT.encode() in b or mark.encode() in b for b in after.values()))
check("tệp mã vẫn chỉ có muối và băm", set(json.loads(config.CODE_FILE.read_text())) == {"muoi", "bam"})
reset_state()

# ── 3. trang chỉ hiển thị: cầu quyết qua HTTP thật ───────────────────────────────────────────────────────────────────
k = http("/duyet", {"url": "https://jk/job/x/1/", "id": "Approve", "hanh_dong": "proceed", "ma_xn": ""})
check("POST /duyet mã rỗng khi cầu chưa nhớ: từ chối, giữ form", k.get("loi") == REFUSE_EMPTY and k.get("giu") is True, k)
k = http("/ma/nho")
check("GET /ma/nho khi chưa nhớ: nho=false, den=0", k.get("nho") is False and k.get("den") == 0, k)
orig_pending = D.pending
D.pending = lambda new=False: {"build": []}
try:
    k1 = http("/duyet", {"url": "https://jk/job/x/1/", "id": "Approve", "hanh_dong": "proceed", "ma_xn": CODE_TEXT})
    k2 = http("/duyet", {"url": "https://jk/job/x/1/", "id": "Approve", "hanh_dong": "proceed", "ma_xn": ""})
finally:
    D.pending = orig_pending
check("POST /duyet gõ đúng rồi mã rỗng: cả hai qua bước mã (lỗi chỉ là build không còn chờ)",
      k1.get("loi") != REFUSE_EMPTY and "code" not in str(k1.get("loi", "")).lower() and k2.get("loi") != REFUSE_EMPTY and "code" not in str(k2.get("loi", "")).lower(), (k1, k2))
check("GET /ma/nho sau khi gõ đúng: nho=true", http("/ma/nho").get("nho") is True)
k = http("/ma/quen", {"vi": "nut"}, origin="http://evil.example")
check("POST /ma/quen từ origin lạ: 403, không quên", k.get("http") == 403 and http("/ma/nho").get("nho") is True, k)
k = http("/ma/quen", {"vi": "nut"})
check("POST /ma/quen (nút Forget code): quên ngay", k == {"ok": True} and http("/ma/nho").get("nho") is False, k)
k = http("/duyet", {"url": "https://jk/job/x/1/", "id": "Approve", "hanh_dong": "proceed", "ma_xn": ""})
check("sau Forget code: mã rỗng lại bị từ chối", k.get("loi") == REFUSE_EMPTY, k)
reset_state()

# ── 4. PROD vẫn đòi tên môi trường, chỉ mã được nhớ ─────────────────────────────────────────────────────────────────
clock.t += 10
D.check_code(CODE_TEXT)
r = goi_api.need_confirm("prod", "", lambda: codes.check_code(""))
check("API PROD khi đang nhớ: chưa gõ tên env thì vẫn hỏi tên env", bool(r) and "Type PROD" in r["loi"] and r.get("can_go_env") == "PROD", r)
check("API PROD khi đang nhớ: gõ đúng tên env, mã rỗng thì qua", goi_api.need_confirm("prod", "prod", lambda: codes.check_code("")) is None)
codes.remembered_until = 0.0
# FR-239 / AC-388: PROD gõ tên env KÈM mã (mã nhớ thay việc gõ mã); PREPROD chỉ gõ tên env; env thấp cần mã. AC-616 sửa ca cũ (FR-171) đã lỗi thời.
r = goi_api.need_confirm("prod", "prod", lambda: codes.check_code(""))
check("AC-616 API PROD khi chưa nhớ: gõ đúng tên env mà mã rỗng thì từ chối, đòi mã (AC-388, FR-239)", bool(r) and r.get("can_ma") is True and r["loi"] == REFUSE_EMPTY, r)
check("AC-616 API PREPROD khi chưa nhớ: gõ đúng tên env, mã rỗng thì qua (chỉ PROD đòi mã)", goi_api.need_confirm("preprod", "preprod", lambda: codes.check_code("")) is None)
r = goi_api.need_confirm("sit", "", lambda: codes.check_code(""))
check("API SIT khi chưa nhớ: mã rỗng thì từ chối, đòi mã", bool(r) and r["loi"] == REFUSE_EMPTY and r.get("can_ma") is True, r)
D.check_code(CODE_TEXT)
jenkins.plans["p1"] = {"het": time.time() + 600, "env": "PROD", "muc": [], "specs": []}
k = D.begin("p1", "", "")
check("Trigger khi đang nhớ: không gõ tên env thì không chạy (Environment name does not match)", "Environment name" in k.get("loi", ""), k)
D.push_plans["s1"] = {"het": time.time() + 600, "env": "prod", "khoa": {"a"}, "account": "1"}
k = D.sm_push("s1", "", "", ["a"])
check("Đẩy secret PROD khi đang nhớ: không gõ tên env thì từ chối", "Environment name" in k.get("loi", ""), k)
D.push_plans.clear()
reset_state()

# ── 5. Nhật ký thao tác: cờ ma_nho, không bao giờ có mã ─────────────────────────────────────────────────────────────
orig_run = D.run
calls = []


def fake_run(*a, **kw):
    calls.append(a)
    if a[0] == "trigger":
        return 0, f"build: https://jenkins.thu/job/{a[2]}/7/\n"
    if a[0] == "ket-qua":
        return 0, "SUCCESS\n"
    return 0, ""


def run_trigger(code_typed: str, tag: str) -> dict:
    jenkins.plans[tag] = {"het": time.time() + 600, "env": "SIT", "specs": [], "muc": [{"ten": f"svc-{tag}", "params": [], "gate": [], "dich": ""}]}
    k = D.begin(tag, "SIT", code_typed)
    if "viec" in k:
        for _ in range(200):
            if jenkins.jobs[k["viec"]]["trang_thai"] != "dang_chay":
                break
            time.sleep(0.02)
    return k


D.run = fake_run
try:
    clock.t += 10
    k_typed = run_trigger(CODE_TEXT, "go")
    k_mem = run_trigger("", "nho")
    codes.remembered_until = 0.0
    k_none = run_trigger("", "khong")
finally:
    D.run = orig_run
lines = [json.loads(x) for x in activity.ACTIONS_FILE.read_text().splitlines()] if activity.ACTIONS_FILE.is_file() else []
by = {d["repo"]: d for d in lines if d["thao_tac"] == "trigger"}
check("trigger gõ mã thật: chạy, dòng nhật ký không có cờ ma_nho", "viec" in k_typed and "svc-go" in by and "ma_nho" not in by["svc-go"], (k_typed, by.get("svc-go")))
check("trigger bằng mã nhớ (luồng nền): chạy, dòng nhật ký có ma_nho=true, các trường khác như cũ",
      "viec" in k_mem and by.get("svc-nho", {}).get("ma_nho") is True and by["svc-nho"]["env"] == "SIT" and by["svc-nho"]["ket_qua"] == "ok", (k_mem, by.get("svc-nho")))
check("trigger mã rỗng khi cầu đã quên: từ chối, không có dòng nhật ký", k_none.get("loi") == REFUSE_EMPTY and "svc-khong" not in by, k_none)
logs = activity.ACTIONS_FILE.read_text() + activity.LOG_FILE.read_text()
check("mã không bao giờ vào Nhật ký thao tác hay nhật ký cầu", CODE_TEXT not in logs and CODE_TEXT.lower() not in logs.lower())
check("nhật ký cầu ghi lúc bắt đầu nhớ (MA-NHO nho), không có mốc giờ hết hạn", "MA-NHO nho" in activity.LOG_FILE.read_text())
reset_state()

# ── 6. đổi mã ở Setup: luôn gõ mã cũ, không dùng mã nhớ, đổi xong thì quên ──────────────────────────────────────────
clock.t += 10
D.check_code(CODE_TEXT)
k = D.setup_set_code("Ma-Moi-184-khong-that", "")
streak = codes.wrong_streak
check("lần từ chối đó đếm là một lần sai như cũ", streak == 1, streak)
check("đổi mã khi đang nhớ, để trống mã cũ: từ chối (không dùng mã nhớ), mã không đổi", "loi" in k and D.check_code(CODE_TEXT) is None, k)
codes.remembered_until = 0.0
codes.wrong_streak = 0
check("đổi mã khi chưa nhớ, gõ đúng mã cũ: gõ đúng ở đây không bắt đầu nhớ",
      D.setup_set_code("Ma-Moi-184-khong-that", CODE_TEXT) == {"ok": True} and codes.remembered_until == 0.0)
D.check_code("Ma-Moi-184-khong-that")
check("gõ mã mới ở thao tác ghi thì nhớ", D.code_memory_view()["nho"])
check("đổi mã khi đang nhớ (gõ đúng mã cũ): đổi xong thì quên", D.setup_set_code(CODE_TEXT, "Ma-Moi-184-khong-that") == {"ok": True} and not D.code_memory_view()["nho"]
      and D.check_code("") == REFUSE_EMPTY)
reset_state()

# ── 7. khoá sai thắng mã nhớ ─────────────────────────────────────────────────────────────────────────────────────────
clock.t += 10
R0, codes.REMEMBER_SECONDS = codes.REMEMBER_SECONDS, 3600  # Setup › Security 60 phút: hạn nhớ dài hơn khoá 15 phút, để thử khoá không xoá mốc nhớ
D.check_code(CODE_TEXT)
codes.lock_until = clock.t + 600  # đang khoá (ví dụ do đổi mã sai 5 lần ở Setup)
k = D.check_code("")
check("đang khoá: mã nhớ không qua, câu Locked", k is not None and k.startswith("Locked"), k)
check("đang khoá: /ma/nho báo không nhớ (trang hiện lại ô mã)", http("/ma/nho").get("nho") is False)
codes.lock_until = 0.0
for _ in range(D.WRONG_MAX):
    last = D.check_code("sai-roi-184")
check("sai 5 lần khi đang nhớ: khoá như cũ", "Locked" in last, last)
check("đang khoá sau 5 lần sai: mã nhớ không qua", (D.check_code("") or "").startswith("Locked"))
check("khoá không phải một cách quên: mốc nhớ còn nguyên", codes.remembered_until > clock.t)
clock.t = codes.lock_until + 1
check("hết khoá mà còn trong hạn nhớ: mã nhớ lại qua", D.check_code("") is None)
codes.REMEMBER_SECONDS = R0
reset_state()

# ── 8. đặt lại mã (Forgot the code), app mở vào cầu cũ: quên ────────────────────────────────────────────────────────────────
D.make_app_key()
clock.t += 10
D.check_code(CODE_TEXT)
check("đặt lại mã bằng khoá của app: quên", D.setup_reset_code(D.APP_KEY_FILE.read_text()) == {"ok": True} and codes.remembered_until == 0.0)
D.save_code(CODE_TEXT)
D.check_code(CODE_TEXT)
check("app mở lại vào cầu cũ (vi=mo-app): quên, nhật ký ghi lý do", http("/ma/quen", {"vi": "mo-app"}) == {"ok": True} and not codes.code_memory_view()["nho"]
      and "MA-NHO quen mo-app" in activity.LOG_FILE.read_text())
reset_state()

# ── 9. thoát app: cầu thật, SIGTERM như applicationWillTerminate ────────────────────────────────────────────────────
PORT2 = free_port()
env2 = {**os.environ, **STATE_ENV, "CAU_PORT": str(PORT2)}
B2 = f"http://127.0.0.1:{PORT2}"


def start_bridge() -> subprocess.Popen:
    p = subprocess.Popen([sys.executable, str(G / "devops_cau.py")], cwd=G, env=env2, stdout=subprocess.DEVNULL, stderr=open(T / "cau2.err", "a"))
    for _ in range(200):
        try:
            if http("/phien-ban", base=B2).get("ung_dung"):
                return p
        except OSError:
            time.sleep(0.05)
    return p


p = start_bridge()
r = http("/tag/chay", {"ma": "khong-co", "xac_nhan": "TAG", "ma_xn": CODE_TEXT}, origin=B2, base=B2)  # kế hoạch không có: chưa tới bước mã
k = http("/duyet", {"url": "u", "id": "i", "hanh_dong": "proceed", "ma_xn": CODE_TEXT}, origin=B2, base=B2)
check("cầu thật: gõ đúng ở một thao tác thì /ma/nho báo nhớ", http("/ma/nho", base=B2).get("nho") is True, k)
p.send_signal(signal.SIGTERM)
check("SIGTERM (app Quit) thì cầu thoát", p.wait(timeout=15) == 0)
p = start_bridge()
check("mở lại app (cầu mới): không còn nhớ, mã rỗng bị từ chối", http("/ma/nho", base=B2).get("nho") is False
      and http("/duyet", {"url": "u", "id": "i", "hanh_dong": "proceed", "ma_xn": ""}, origin=B2, base=B2).get("loi") == REFUSE_EMPTY)
http("/duyet", {"url": "u", "id": "i", "hanh_dong": "proceed", "ma_xn": CODE_TEXT}, origin=B2, base=B2)
check("cầu sống tiếp khi app văng: app mới báo /ma/quen vi=mo-app thì quên", http("/ma/nho", base=B2).get("nho") is True
      and http("/ma/quen", {"vi": "mo-app"}, origin=B2, base=B2) == {"ok": True} and http("/ma/nho", base=B2).get("nho") is False)
p.send_signal(signal.SIGTERM)
p.wait(timeout=15)

# ── 10. app Swift và trang: các chỗ gọi quên có mặt đúng chỗ (dựng thật ở tests/wk_quen_ma.swift trên Mac) ──────────────
sw = (G / "app/main.swift").read_text()
seg = sw.split("// MARK: quen-ma", 1)[1].split("// MARK: het-quen-ma", 1)[0] if "// MARK: quen-ma" in sw else ""
check("main.swift có đoạn quen-ma: POST ma/quen kèm Origin, chờ tối đa 2 s khi thoát",
      'appendingPathComponent("ma/quen")' in seg and '"Origin"' in seg and "wait(timeout: .now() + 2)" in seg)
check("main.swift không có tính năng khoá app: không nghe khoá màn hình, máy ngủ, đổi người dùng", not any(x in sw for x in ("screenIsLocked", "willSleepNotification", "sessionDidResignActiveNotification", "ngheKhoa")))
kiem = sw.split("func kiemCau()", 1)[1].split("func hoiGoCu()", 1)[0]
check("kiemCau: gặp cầu đang chạy thì báo quên (mo-app) rồi mới mở trang", 'baoQuenMa(cau: GOC, vi: "mo-app") { self.moTrang() }' in kiem)
term = sw.split("func applicationWillTerminate", 1)[1].split("\n    }\n", 1)[0]
check("applicationWillTerminate: báo quên (thoat, chờ) trước guard cầu con, nên cầu không phải con cũng quên",
      'baoQuenMa(cau: GOC, vi: "thoat", cho: True)'.replace("True", "true") in term and term.index("baoQuenMa") < term.index("guard let p = cau"))
main_py = (G / "cau/main.py").read_text()
check("cầu: SIGTERM quên trước khi dọn", 'codes.forget_code("thoat")' in main_py.split("def stop_bridge", 1)[1].split("os._exit", 1)[0])
cd = (G / "man/setup/trang/setup.js").read_text()
check("Setup › Security (Midnight, D-15): Remember the code for có đủ tập của prototype, câu «remembered for {n} min»; mặc định 15 phút ở lõi và ở Setup",
      "Remember the code for" in cd and all(f'<option value="{v}">' in cd for v in ("0", "5", "15", "60")) and "remembered for ${" in cd
      and 'REMEMBER_DEFAULT = "15"' in (G / "man/setup/cau/midnight.py").read_text())
srv.shutdown()
srv.server_close()
shutil.rmtree(T, ignore_errors=True)
only = sys.argv[1:]
sys.exit(1 if broken and (not only or UNIT in only) else 0)

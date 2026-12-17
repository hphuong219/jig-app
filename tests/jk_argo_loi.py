#!/usr/bin/env python3
"""jk_argo_loi.py — FR-159 đến FR-166, AC-255: cài lỗi cố ý vào bản chép của mã (cầu: jenkins_cfm.py, argo_token.py, cau/argo*.py; trang: jenkins.js, argo.js, chung.js),
chạy các test của Jenkins/Argo một env TRÊN BẢN CHÉP; lỗi nào không test nào bắt được thì HONG. Mỗi lỗi một bản chép riêng trong thư mục tạm; mã gốc không bị sửa.

    python3 tests/jk_argo_loi.py          (make loi-jenkins-argo)
    python3 tests/jk_argo_loi.py J3 A7     chỉ chạy các lỗi có mã này

Test chạy trong chính bản chép (cwd và đường của test là bản chép), nên test đọc mã theo __file__ như hiện nay là đủ. Không gọi mạng ngoài 127.0.0.1.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
# (mã, tệp, đoạn đúng, đoạn lỗi): đoạn đúng phải có đúng một lần, không thì chính bộ cài lỗi hỏng
MUTANTS = [
    # Cầu, Jenkins (FR-160, FR-161, FR-164)
    ("C1 bảng Jenkins không đọc causes trong cùng lời gọi", "jenkins_cfm.py", "actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]]]", "actions[_class,parameters[name,value]]]]"),  # neo theo AC-691
    ("C2 build do timer không ghi By là timer", "jenkins_cfm.py", '("Timer", "timer"), ', ""),
    ("C3 tag hex 8–40 ký tự bị tra như tag", "jenkins_cfm.py", 'TAG_HEX = re.compile(r"[0-9a-fA-F]{8,40}")', 'TAG_HEX = re.compile(r"[0-9a-fA-F]{40}")'),
    ("C4 tag không có trên GitLab báo như GitLab từ chối", "jenkins_cfm.py", 'f"Tag {tag} is not on GitLab." if e.code == 404 else ', ""),
    # Cầu, Argo đọc (FR-163 đến FR-165)
    ("C5 /argo/app không đọc câu health", "argo_token.py", '"chu": str(health.get("message") or "")[:TEXT_RAW], "ban": revision_of(sync),', '"chu": "", "ban": revision_of(sync),'),
    ("C6 Warnings không lọc 1 giờ", "argo_token.py", "        if t is None or now - t > WHY_HOUR:", "        if t is None:"),
    ("C7 Unhealthy resources giữ cả node Healthy", "argo_token.py", 'and n["health"]["status"] != "Healthy"]', "]"),
    ("C8 Pod logs mặc định đọc cả log, không tailLines", "argo_token.py", '**({"tailLines": str(tail)} if tail else {})', "**{}"),
    ("C9 cầu không che câu trước khi tới trang", "man/argo/cau/argo.py", '        text = p.sub(lambda m: m.group(1) + m.group(2) + HIDDEN, text)', '        pass'),
    ("C10 lỗi của một tag đệm mãi", "man/argo/cau/argo.py", '(now + COMMIT_ERROR_TTL if v.get("loi") else None, v)', "(None, v)"),
    ("C11 PREPROD theo cụm PROD mà skill vẫn gọi địa chỉ, token NON-PROD (FR-172, FR-199)", "argo_token.py", "    A.instance_for_env = lambda e, _w=which: _w\n    return A\n", "    return A\n"),
    ("C12 log không che từng dòng", "man/argo/cau/argo_log.py", "        text, k = p.subn(lambda m: m.group(1) + m.group(2) + HIDDEN, text)", "        k = 0"),
    ("C13 Show full không có trần 50 000 dòng", "man/argo/cau/argo_log.py", "        while len(keep) > FULL_LINES or", "        while"),
    ("C14 Download hỏng giữa chừng để lại tệp", "man/argo/cau/argo_log.py", "        if end:\n            tmp.unlink()\n            return refusal(end)", "        if end:\n            return refusal(end)"),
    # Cầu, Actions (FR-166)
    ("C15 can-i lỗi hay lạ coi như được xoá", "argo_token.py", 'return True if v == "yes" else False if v == "no" else None', "return v != \"no\""),
    ("C16 bỏ kiểm tên đã duyệt (mã 5) trước khi ghi", "argo_token.py", '            A._write_targets(Namespace(env=env, kind=kind, repos=[app], yes=True, names=",".join(names)), "DELETE")', "            pass"),
    ("C17 gửi xoá không kiểm tên env", "man/argo/cau/argo_xoa.py", "    if confirm_text != go:", "    if False:"),
    ("C18 Secret làm tay vẫn cho Reload secrets", "man/argo/cau/argo_xoa.py", '        if not (info.get(chosen) or {}).get("es"):\n            return refusal("tay", chosen)\n', ""),
    ("C19 xoá pod kế không chờ pod mới Ready", "man/argo/cau/argo_xoa.py", "                ready = next((x for x in new if x.get(\"health\") == \"Healthy\"), None)", "                ready = {\"ten\": \"?\"}"),
    ("C20 pod mới ngoài kế hoạch không làm kế hoạch đổi", "man/argo/cau/argo_xoa.py", ' or p["viec"] in ("nap", "restart") and set(k.get("pod") or []) != set(p["tat_ca"]))', ")"),
    ("C21 Ask Claude ghi nội dung câu hỏi vào nhật ký", "man/argo/cau/argo_hoi.py", 'activity.log_event("ARGO-CLAUDE", f"{env} {app} {n} lines")', 'activity.log_event("ARGO-CLAUDE", f"{env} {app} {n} lines", q)'),
    ("C22 Ask Claude tự bấm Enter sau khi dán", "man/argo/cau/argo_hoi.py", 'tm("paste-buffer", "-p", "-d", "-b", buf, "-t", f"={name}:")',
     'tm("paste-buffer", "-p", "-d", "-b", buf, "-t", f"={name}:", ";", "send-keys", "-t", f"={name}:", "Enter")'),
    ("C23 Ask Claude dán mù khi Claude chưa hiện ô nhập", "man/argo/cau/argo_hoi.py", "            if time.time() >= end:\n                return \"cho\"", "            if time.time() >= end:\n                break"),
    # Trang (FR-159 đến FR-166, §6 phím). Jig Midnight: trang Jenkins dựng lại (man/jenkins/trang/jenkins.js, test man/jenkins/tests/jenkins_midnight.test.cjs);
    # đột biến cũ của trang Jenkins 1.22 (T1–T3, T11, T14) và của chỉ báo env 1.22 trong ui/chung.js (T4, T12, T13) neo vào mã đã thay. T14 (công tắc
    # Off của hoạt ảnh 1.22) và T12, T13 (chỉ báo env 1.22, màn Midnight dùng JIG.envTabs) không còn mã tương ứng trên màn nào có test, nên bỏ.
    ("T1 Triggered by me không lọc", "man/jenkins/trang/jenkins.js", "d.jobs.filter((j) => (!S.mine || isMe(j)) && (", "d.jobs.filter((j) => ("),
    ("T2 bấm lại đầu cột Jenkins không đảo chiều", "man/jenkins/trang/jenkins.js", "S.sort = S.sort.k === k ? { k, dir: -S.sort.dir } : { k, dir: k === 'svc' ? 1 : -1 };", "S.sort = { k, dir: k === 'svc' ? 1 : -1 };"),
    ("T3 Compare environments không tô ô khác env bên trái", "man/jenkins/trang/jenkins.js", "jk-mx-c ${dif(k, s) ? 'dif' : ''}", "jk-mx-c ${''}"),
    ("T4 phím ↓ đi ngược (bảng Argo)", "man/argo/trang/argo.js", "st.sel + (e.key === 'ArrowDown' ? 1 : -1)", "st.sel + (e.key === 'ArrowDown' ? -1 : 1)"),
    # Màn Argo Midnight (FR-192 đến FR-199): man/argo/tests/argo_midnight.test.cjs, man/argo/tests/argo_cau_midnight.py
    ("T5 ô OutOfSync lọc theo health thay vì sync", "man/argo/trang/argo.js", "(st.health === 'OutOfSync' ? a.sync === 'OutOfSync' : a.health === st.health)", "(a.health === st.health)"),
    ("T6 không có nhãn not the latest build", "man/argo/trang/argo.js", "${jb ? `<span class=\"badge warn ag-old\"", "${false ? `<span class=\"badge warn ag-old\""),
    ("T7 Live tail hết luồng bỏ các dòng tới sau lần vẽ cuối", "man/argo/trang/argo.js", "clearTimeout(t); flush(); L.ctl = null;", "L.ctl = null; clearTimeout(t); flush();"),
    ("T8 đóng Pod logs không huỷ Live tail", "man/argo/trang/argo.js", "onClose: () => stopLive(),", "onClose: () => {},"),
    ("T9 Previous run không bật sẵn khi pod có restart (M-A4)", "man/argo/trang/argo.js", "const prevOn = (p) => p.khoi_dong > 0 && !p.ready;", "const prevOn = () => false;"),
    ("T11 build vừa xong không nháy", "man/jenkins/trang/jenkins.js", "changed.forEach((j) => { j.flash = true; });", ""),
    ("T12 việc ghi đang chạy không vẽ dòng từ cây trong tiến độ (FR-193, AC-513)", "man/argo/trang/argo.js", "if (x.cay && i >= 0) D.rows[i] = { ...D.rows[i], ...x.cay, ...(x.app || {}) };", "if (false) D.rows[i] = { ...D.rows[i], ...x.cay, ...(x.app || {}) };"),
    ("T13 ⋯ của dòng Argo là icon nét, không phải icon tô của prototype (D-07)", "man/argo/trang/argo.js", "aria-haspopup=\"menu\">${icon('more-fill')}</button>", "aria-haspopup=\"menu\">${icon('more')}</button>"),
    ("C27 PREPROD đi cụm PROD mà gõ «PREPROD» vẫn ghi được (FR-237, AC-381)", "man/argo/cau/argo.py", 'return "PROD" if to_chuc.cluster(env) == "prod" else str(env or "").upper()', 'return str(env or "").upper()'),
    ("T10 giờ log theo UTC (M-A3)", "man/argo/trang/argo.js", "${p(d.getHours())}:${p(d.getMinutes())}", "${p(d.getUTCHours())}:${p(d.getUTCMinutes())}"),
    ("C24 Live tail không che từng dòng", "man/argo/cau/argo_log.py", "                text, _ = shown(x)", "                text = str(x)"),
    ("C25 trang huỷ mà cầu không giết tiến trình con của Live tail", "man/argo/cau/argo_log.py", "            streams.pop(win, None)\n        _stop(p)", "            streams.pop(win, None)"),
    ("C26 HTTPRoute luôn https dù không khai TLS", "argo_token.py", "f\"{'https' if tls else 'http'}://{h}{pref}\"", "f\"https://{h}{pref}\""),
    ("T14 Delete pod… ở Why? › Unhealthy resources mở Restart pods thay hộp Delete pod (D-37)", "man/argo/trang/argo.js", "if (w === 'delpod') { d.close(); deletePod(a, b.dataset.pod); }", "if (w === 'delpod') { d.close(); restartPods(a); }"),
    ("T15 Restart one by one không khoá khi token không xoá được (D-37)", "man/argo/trang/argo.js", "const noRestart = noWrite || busyW", "const noRestart = busyW"),
    ("T16 Restart one by one gửi việc xoá ReplicaSet (D-37)", "man/argo/trang/argo.js", "const k = await plan(a, 'restart'); if (!k) return;", "const k = await plan(a, 'rs'); if (!k) return;"),
    ("C28 việc ghi báo xong trước khi ghi Activity, bỏ đệm (FR-193)", "man/argo/cau/argo_xoa.py", "        try:\n            activity.log_action(\"argo-delete\"", "        j[\"xong\"] = True\n        try:\n            activity.log_action(\"argo-delete\""),
    ("C29 Why? song song dùng stderr chung, lẫn câu lỗi giữa các phần (AC-708, D-130)", "argo_token.py", "                loi.rieng.buf = buf = io.StringIO()\n", "                buf = err\n"),
    # AC-706, AC-513 (FR-317, FR-275): đọc lại một dòng chỉ đọc app đó
    ("T17 app= không khớp ánh xạ argo-tv vẫn đi đường theo tên (AC-706, E-A1)", "man/argo/cau/argo.py", "ten = app if only and app and _member(app) == (only, e) else \"\"", "ten = app if only and app else \"\""),
    ("T18 đọc dòng sau ghi đòi việc còn chạy (AC-706)", "man/argo/trang/argo.js", "if (!opt.sauGhi && (!k || k.loi || !job || job.done)) return;", "if (!k || k.loi || !job || job.done) return;"),
    ("C30 đọc theo tên chỉ lùi về danh sách khi 404, 403 thành lỗi (AC-706, E-A3)", "argo_token.py", "err.getvalue()[mark:]) in (\"quyen\", \"khong-app\"):", "err.getvalue()[mark:]) == \"khong-app\":"),
    ("C31 bỏ đệm bảng sau ghi không theo tiền tố, còn khoá một repo, một app (AC-706)", "man/argo/cau/argo.py", "    runner.delete_buffer(\"argo-bang:\" + env + \":\", starts=True)\n", ""),
]
SKIP_DIRS = shutil.ignore_patterns(".git", "node_modules", "docs", ".shield", ".sas-jig", "build", "__pycache__", "spike", "*.png", "skills")
# nhanh trước: lỗi bị bắt sớm thì không chạy các test chậm. Test node có trần 120 giây mỗi ca và 1 GB bộ nhớ: lỗi cài làm trang đợi mãi thì ca đó đỏ,
# không giữ máy chung (.203) hàng phút với vài GB.
NODE = ["node", "--max-old-space-size=1024", "--test", "--test-timeout=120000"]
TESTS = [[sys.executable, "tests/jenkins_bang.py"], [sys.executable, "tests/argo_commit.py"], [*NODE, "man/jenkins/tests/jenkins_midnight.test.cjs"], [*NODE, "man/argo/tests/argo_midnight.test.cjs"],
         [sys.executable, "man/argo/tests/argo_cau_midnight.py"], [sys.executable, "tests/argo_hoi.py"], [sys.executable, "tests/argo_why.py"], [sys.executable, "tests/argo_log.py"],
         [sys.executable, "tests/argo_xoa.py"], [sys.executable, "man/argo/tests/argo_why_song.py"], [sys.executable, "man/argo/tests/argo_dong.py"],
         [*NODE, "--test-force-exit", "man/argo/tests/argo_lo.test.cjs"]]

MA = ("AC-255", "AC-312")  # đơn vị chấm trong .shield/units.toml: lỗi cố ý bị bắt hết
chon = set(sys.argv[1:])
chay = [m for m in MUTANTS if not chon or m[0].split()[0] in chon]
missed, base, t0 = 0, Path(tempfile.mkdtemp(prefix="jig-jka-loi-")), time.time()
ENV = {k: v for k, v in os.environ.items() if k not in ("DEVOPS_TOOL_HOME", "JIG_SKILLS", "JIG_DU_AN", "JIG_GOC")}


def run_tests(tree: Path) -> str:
    """Chạy các test trên bản chép; trả "" khi mọi test xanh, không thì tên test và dòng hỏng đầu tiên."""
    for cmd in TESTS:
        try:
            r = subprocess.run([cmd[0], *cmd[1:-1], str(tree / cmd[-1])], cwd=str(tree), env=ENV, capture_output=True, text=True, timeout=300)
            out, rc = r.stdout + r.stderr, r.returncode
        except subprocess.TimeoutExpired:
            out, rc = "quá giờ", -1
        if rc:
            first = next((d for d in out.splitlines() if d.startswith(("HONG ", "✖ ", "not ok", "SAI "))), out.strip().splitlines()[-1] if out.strip() else "")
            return cmd[-1].split("/")[-1] + ": " + first.strip()
    return ""


try:
    # Mốc chụp một lần: mọi lỗi cài vào bản chép của chính mốc này, không chép lại từ cây đang làm (agent khác sửa song song thì một
    # test đỏ vì phần dở của họ sẽ bị tính nhầm là «bị bắt»).
    goc = base / "goc"
    shutil.copytree(G, goc, ignore=SKIP_DIRS, symlinks=True)
    hong_goc = run_tests(goc)
    if hong_goc:  # bản chép chưa cài lỗi đã đỏ: mọi «bị bắt» phía sau đều không tin được
        print("HONG C0 mốc: bản chép chưa cài lỗi đã có test đỏ — " + hong_goc[:200])
        sys.exit(1)
    print("ok   C0 mốc: bản chép chưa cài lỗi, mọi test xanh", flush=True)
    for code, name, good, bad in chay:
        tree = base / code.split()[0]
        shutil.copytree(goc, tree, symlinks=True)
        f = tree / name
        text = f.read_text(encoding="utf-8")
        if text.count(good) != 1:
            print(f"HONG {code}: đoạn đúng có {text.count(good)} lần trong {name}, bộ cài lỗi cần sửa", flush=True)
            missed += 1
            shutil.rmtree(tree, ignore_errors=True)
            continue
        f.write_text(text.replace(good, bad), encoding="utf-8")
        caught = run_tests(tree)
        print(("ok   " if caught else "HONG ") + f"{code}: " + (f"bị bắt — {caught[:170]}" if caught else "test KHÔNG bắt được"), flush=True)
        missed += 0 if caught else 1
        shutil.rmtree(tree, ignore_errors=True)
finally:
    shutil.rmtree(base, ignore_errors=True)
print(f"\n{MA[0]}, {MA[1]} {len(chay) - missed}/{len(chay)} lỗi cố ý bị bắt ({int(time.time() - t0)} s)")
sys.exit(1 if missed else 0)

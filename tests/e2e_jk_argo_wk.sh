#!/bin/bash
# e2e_jk_argo_wk.sh — Jig Midnight: màn Jenkins (FR-179 đến FR-185) và Argo một env (FR-192 đến FR-198) trên WebKit thật; thay bản 1.22 (FR-159 đến FR-166, AC-244 đến AC-259),
# giữ ý kiểm của bản đó. Jenkins: Latest builds một env có stepper từ wfapi, đổi env, ô đếm theo Approval (Q-M14), Triggered by me, xếp, phím ↑↓ Enter s,
# Why failed?, Compare và promote, build xong tự đổi hàng (đọc lại 10 giây, toast, nháy), pill env trượt. Argo: một env, ô tóm tắt lọc, Compare, commit và
# not the latest build, phím, Why? đủ phần, Pod logs (Previous run, 200 dòng, Show full, mức Error, Download vào HOME thử), Ask Claude (osascript, claude giả),
# Reload secrets tới xong, kế hoạch đổi thì không xoá, can-i no; chụp sáng và tối. Cầu thật, jenkins_cfm.py và argo_token.py thật, skill argo thật, Argo giả trên loopback.
# TRÊN MAC: CHUP=<thư mục ảnh> /bin/bash tests/e2e_jk_argo_wk.sh · CHẠY KHÔ phần cầu (Mac, không WebKit): KHO=1 /bin/bash tests/e2e_jk_argo_wk.sh
# Dùng lại tests/e2e_ws_cau.sh (chép mã, trạng thái), tests/e2e_jk_argo_cau.sh (đồ giả), tests/wk_ws.swift và phần hàm chung của tests/e2e_ws_wk.js. Cổng CONG (mặc định 8481), Argo giả CONG+5.
# Skill Jenkins giả của e2e_jk_argo_cau.sh chỉ có bảng build (1.22); màn Midnight đọc thêm wfapi/describe, api/json của từng build và consoleText (nguon/jenkins/wf_cfm.py),
# nên kịch bản này nối thêm các đường đó vào bản chép của skill giả trong thư mục tạm (jka_midnight), không sửa bộ dựng chung.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8481}; KHO=${KHO:-}; AG=$((CONG + 5))
[ "$CONG" != 8301 ] && [ "$AG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-jkawk.XXXXXX") || exit 3; case "$W" in */jig-jkawk.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"; . "$D/tests/e2e_jk_argo_cau.sh"
don() { jka_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; [ -n "${GIU:-}" ] && echo "giữ $W" || rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
for c in "$CONG" "$AG"; do if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$c/"; then echo "HONG cổng $c đang có người dùng"; exit 3; fi; done
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
# ── Skill Jenkins giả cho màn Midnight: stage của từng build (SIT không có Approval), ledger #17 hỏng ở Unit Test, web #9 đang chạy tới khi có cờ web-xong ──
jka_midnight() { cat >> "$W/gia/jenkins.py" <<'P'
import re as _re
_GET0 = Jenkins.get
_ST = ["Checkout", "Build", "Unit Test", "SonarQube", "Docker Push", "Approval", "Helm Deploy"]
_LOG = "[Pipeline] stage { (Unit Test) }\n> jest --ci\n FAIL  src/session/session.controller.spec.ts\n  ● SessionController › rejects expired token\nTests: 3 failed, 214 passed, 217 total\nERROR: script returned exit code 1\nFinished: FAILURE\n"
def _build(e, r, so):
    if (e, r, so) == ("SIT", "web", 9) and os.path.exists(os.path.join(CO_DIR, "web-xong")):
        return B("SIT", "web", 9, "SUCCESS", 1, "feed0001", TOI, duration=170000)
    return next((b for rr, b in JOBS.get(e, []) if rr == r and b["number"] == so), None)
def _stages(e, b):
    kq, out = b["result"], []
    for i, n in enumerate(_ST):
        if n == "Approval" and e == "SIT": s = "NOT_EXECUTED"
        elif kq == "SUCCESS": s = "SUCCESS"
        elif kq is None: s = "SUCCESS" if i < 1 else "IN_PROGRESS" if i == 1 else None
        else: s = "SUCCESS" if i < 2 else "FAILED" if i == 2 else "NOT_EXECUTED"
        if s is None: break
        out.append({"name": n, "status": s, "startTimeMillis": b["timestamp"] + i * 20000, "durationMillis": 20000})
    return {"status": "IN_PROGRESS" if kq is None else kq, "stages": out}
def _get(self, u, tree=None, raw=False):
    m = _re.search(r"/job/pay/job/([A-Z]+)/job/([\w-]+)/(\d+|lastSuccessfulBuild)/(wfapi/describe|api/json|consoleText)$", u)
    if not m: return _GET0(self, u, tree)
    e, r, so, what = m.groups()
    b = _build(e, r, int(so)) if so.isdigit() else (B(e, r, 1, "SUCCESS", 9999, "x", TOI) if any(rr == r for rr, _ in JOBS.get(e, [])) else None)
    if not b: raise HttpError(404, u)
    if what == "wfapi/describe": return _stages(e, b)
    if what == "consoleText": return _LOG if b["result"] == "FAILURE" else "Finished: SUCCESS\n"
    return b
Jenkins.get = _get
P
}
ws_gia; jka_gia; jka_midnight; ws_chep "$D" "$W/src" || { noi "HONG JKA không chép được mã thử"; exit 4; }
jka_trang_thai "$W/t"; jka_argo_mo "$AG" || exit 5; jka_mo "$W/src" "$CONG" "$W/t" "$AG" || exit 5
if [ -n "$KHO" ]; then "$PY" -u "$D/tests/e2e_jk_argo_kho.py" "$URL" "$W" "$W/t"; MA=$?; [ $MA = 0 ] && echo XANH || { echo "HONG chạy khô"; grep -v '" 200 -' "$W/t/cau.out" | tail -8; }; exit $MA; fi
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ sed '/── AC-199 ──/,$d' "$D/tests/e2e_ws_wk.js"; cat "$D/tests/e2e_jk_argo_wk.js"; echo '})();'; } > "$W/kb.js"
grep -q 'KB.chuaCo' "$W/kb.js" && ! grep -q 'KB.taoTuSetup' "$W/kb.js" || { noi "HONG JKA tests/e2e_ws_wk.js đổi khuôn, không lấy được phần chung"; exit 4; }
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG JKA không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
hai() { kb "chup $C/$1.png"; kb "theme dark"; kb "chup $C/$1-toi.png"; kb "theme light"; }
kb "mo $URL"; kb "cho KB.san()"; kb "chay KB.jkMot()"; hai jk-mot
kb "chay KB.jkPhim()"; kb "chay KB.jkSo()"; hai jk-so
kb "co web-xong"; kb "chay KB.jkXong()"; hai jk-xong; kb "chay KB.jkTruot()"
kb "chay KB.arMot()"; hai ar-mot
kb "chay KB.arCommit()"; kb "chay KB.arPhim()"
kb "chay KB.arWhy()"; hai ar-why
kb "chay KB.arLog()"; hai ar-log
kb "chay KB.arHoi()"; hai ar-hoi
kb "chay KB.arNap()"; hai ar-nap
kb "chay KB.arDoiMo()"; kb "co them-pod"; kb "chay KB.arDoiGui()"; kb "bo them-pod"
kb "co can-no"; kb "chay KB.arKhoa()"; hai ar-khoa; kb "bo can-no"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG JKA bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
DL=$(ls "$W/t/nha/Downloads" 2>/dev/null | grep -c '\.log$'); [ "$DL" -ge 1 ] && noi "ok   AC-259 Download từ trang: tệp .log trong ~/Downloads của HOME thử" || noi "HONG AC-259 Download từ trang không có tệp trong ~/Downloads của HOME thử"
grep -q 'tell application "Terminal"' "$W/osa.log" 2>/dev/null && noi "ok   FR-165 Ask Claude từ trang: osascript giả mở Terminal gắn vào phiên tmux của claude" || noi "HONG FR-165 Ask Claude từ trang không gọi osascript"
grep -q 'This Argo CD app on SIT' "$W/claude.log" 2>/dev/null && ! grep -q 'khong-duoc-lot' "$W/claude.log" && noi "ok   FR-165 Ask Claude từ trang: câu hỏi đã che dán vào claude giả" || noi "HONG FR-165 Ask Claude từ trang: claude giả không nhận câu hỏi (hoặc lọt secret)"
# AC-256, AC-257: Argo giả nhận đúng ba lệnh xoá (Secret, hai pod) của lần Reload secrets; lần gửi khi kế hoạch đã đổi (pod mới) không xoá gì
XOA=$(grep -c '"m": "DELETE"' "$W/argo.jsonl" 2>/dev/null); [ "${XOA:-0}" = 3 ] && noi "ok   AC-256 Argo giả nhận 3 lệnh xoá (Secret, hai pod) của một lần Reload secrets; kế hoạch đổi thì không xoá" || noi "HONG AC-256 Argo giả nhận ${XOA:-0} lệnh xoá (đúng là 3)"
# SM-JA5: không secret nào lọt ra trang (mọi dòng AC-252 xanh) hay tệp Download
LOT=$(cat "$W"/t/nha/Downloads/*.log 2>/dev/null | grep -cF -e khong-duoc-lot -e bi-mat-op -e bi-mat-job -e hunter2 -e AKIAABCDEFGHIJKLMNOP -e eyJhbGciOiJIUzI1NiJ9.payload.sig)
[ "$DL" -ge 1 ] && [ "$LOT" = 0 ] && grep -q '^ok   AC-252' "$RA" && ! grep -q '^HONG AC-252' "$RA" && noi "ok   SM-JA5 secret lọt ra trang hay tệp Download: 0" || noi "HONG SM-JA5 secret lọt: $LOT dòng trong tệp Download, hay có AC-252 đỏ"
# SM-JA6: app hai pod không lúc nào 0 pod Ready trong lúc Reload secrets (dòng thời gian của Argo giả)
MIN=$(awk 'NR > 1 { if (m == "" || $2 < m) m = $2 } END { print (m == "" ? "-" : m) }' "$W/pods.log" 2>/dev/null); NP=$(wc -l < "$W/pods.log" 2>/dev/null | tr -d ' ' || echo 0)
[ "$NP" -ge 5 ] && [ "$MIN" != - ] && [ "$MIN" -ge 1 ] && noi "ok   SM-JA6 app hai pod: ít nhất $MIN pod Ready suốt lúc xoá pod ($NP lần đổi)" || noi "HONG SM-JA6 app hai pod có lúc $MIN pod Ready ($NP dòng)"
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$W/argo.jsonl" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

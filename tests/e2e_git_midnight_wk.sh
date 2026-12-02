#!/bin/bash
# e2e_git_midnight_wk.sh — màn GitLab Midnight (FR-186 đến FR-191, AC-279 đến AC-284; D-04, D-05, D-06, D-19) trên WebKit thật, cầu thử thật,
# jenkins_cfm.py và nguon/gitlab/gl_cmd.py thật, GitLab giả có trạng thái (tests/e2e_git_midnight_gia.py chép thành skill jenkins của cầu thử).
#   TRÊN MAC: env CONG=<cổng> RA=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_git_midnight_wk.sh
# Năm lượt, mỗi lượt mở lại /git (bộ lái tests/wk_tab.swift, trần 120 giây một lượt), trạng thái GitLab giả giữ qua các lượt:
#   1. đọc: năm bộ lọc có số, thứ tự, D-05 (Approve khoá kèm tip, bấm vùng tip không mở gì), Yours (M-G2), D-06 (canceled → failed), link MR (M-G4),
#      tiêu đề có ký tự HTML hiện nguyên chữ; ngăn kéo (job thật, note MARK của jig_mr.py, mô tả, tệp)
#   2. Approve một MR (hộp, M-G1), bỏ approve (hộp), Approve qua thanh chọn nhiều; GitLab giả nhận POST …/approve kèm sha, …/unapprove
#   3. Merge một MR (gõ develop, công tắc theo MR), Merge hai MR khác nhánh đích (gõ «develop, main», D-04: một bộ công tắc cho cả lô, không Mixed)
#   4. Close (hộp danger, PUT state_event=close), lọc Closed, Refresh đọc lại GitLab: kết quả ghi còn
#   5. Tags: nút nhóm repo (D-19), kế hoạch rc-tag, gõ TAG, POST …/repository/tags đúng commit
# Mỗi ca một dòng ok/HONG có mã AC; thoát 0 khi không có HONG. Không đụng cầu 8301, Keychain thật (security giả), GitLab, Jenkins thật.
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-git; C=${RA:-${CHUP:-$W/anh}}; G=$W/goc; mkdir -p "$W" "$C" "$G/.skills/jenkins/scripts"
PY=/opt/homebrew/bin/python3
hong=0; kiem() { if [ "$3" = 1 ]; then echo "ok   $1 $2"; else echo "HONG $1 $2 ${4:-}"; hong=$((hong+1)); fi; }
{ echo 'import Foundation'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }

# ── Đồ giả: Project pay (nhóm g/pay; order-svc, ledger: boundaries; pay-web: experiences), GitLab giả, bảng build SIT ──
cp "$D/tests/e2e_git_midnight_gia.py" "$G/.skills/jenkins/scripts/jenkins.py"
"$PY" - "$G" "$W" "$D" <<'P'
import json, sys
G, W, D = sys.argv[1:4]
nhom = {"order-svc": "boundaries", "ledger": "boundaries", "pay-web": "experiences"}
repos = {r: {"nhom": n, "jenkins": "pay/{env}/" + r, "gitlab": "g/pay/" + r} for r, n in nhom.items()}
json.dump({"dang": "pay", "ds": [{"ma": "pay", "ten": "Pay", "sm_tag": "tag-pay", "envs": ["SIT", "UAT"], "gitlab_nhom": "g/pay", "repos": repos}], "ghi_de": {}}, open(G + "/du-an.json", "w"))
PID = {"order-svc": 11, "ledger": 12, "pay-web": 13}
def mr(iid, repo, title, src, tgt, author, need, upd, pipe="success", squash=False, state="opened", can=True, files=(), jobs=(), desc=""):
    return {"pid": PID[repo], "iid": iid, "repo": repo, "title": title, "src": src, "tgt": tgt, "author": author, "need": need, "upd": "2026-12-01T" + upd + ":00Z",
            "pipe": pipe, "squash": squash, "del": True, "state": state, "draft": False, "has_conflicts": False, "can_approve": can, "sha": ("%02d" % iid) * 20,
            "files": list(files), "jobs": list(jobs), "desc": desc}
ok3 = [("build", "success"), ("test", "success"), ("sonar", "success")]
st = {"nhom": "g/pay", "repo": list(nhom), "nguoi": {"khoalv": "Khoa Le Van", "congnt": "Cong Nguyen", "thutt": "Thu Tran", "huypq": "Huy Pham"},
      "mr": [mr(1, "order-svc", "feat(order): idempotent checkout", "feature/OR-1-checkout", "develop", "congnt", 1, "10:50", files=[("src/checkout.ts", 3, 1), ("test/checkout.spec.ts", 5, 0)], jobs=ok3, desc="Stops double orders on retry."),
             mr(2, "ledger", "fix: rounding on refunds", "fix/LD-2-rounding", "develop", "thutt", 1, "10:40", jobs=ok3),
             mr(3, "pay-web", "feat: receipt page", "feature/PW-3-receipt", "main", "huypq", 1, "10:30", squash=True, jobs=ok3),
             mr(4, "order-svc", "chore: drop old flag", "chore/OR-4-flag", "develop", "huypq", 1, "10:20", jobs=ok3),
             mr(5, "ledger", "feat: export <b>CSV</b> & \"XLSX\" <img src=x onerror='window.__xss=1'>", "feature/LD-5-csv", "develop", "thutt", 2, "10:10", can=False, jobs=ok3),
             mr(6, "pay-web", "fix: header spacing", "fix/PW-6-header", "main", "khoalv", 1, "10:05", pipe="running", can=False, jobs=[("build", "success"), ("test", "running")]),
             mr(7, "order-svc", "feat: retry queue", "feature/OR-7-retry", "develop", "congnt", 1, "10:00", pipe="canceled", jobs=[("build", "success"), ("test", "canceled")]),
             mr(8, "ledger", "feat: old merged", "feature/LD-8-old", "develop", "congnt", 1, "08:00", state="merged"),
             mr(9, "pay-web", "spike: dark mode", "spike/PW-9-dark", "main", "huypq", 1, "07:00", pipe="failed", state="closed")],
      "duyet": {"2": ["huypq"], "3": ["thutt"]},
      "note": {"1": [{"notes": [{"body": "<!-- jig-check:new-env-variables -->\n| order-svc | `ORDER_RETRY_URL` | UAT | no |", "resolvable": False}]}]},
      "commit": {"order-svc": "c1" * 20, "ledger": "c2" * 20, "pay-web": "c3" * 20},
      "tag": {"pay-web": [["v1.2.3-rc-1", "e" * 40]], "order-svc": [["v2.0.0-rc-4", "f" * 40]], "ledger": []}}
json.dump(st, open(W + "/gl.json", "w"))
bang = {r: {"SIT": {"so": 5, "kq": "SUCCESS", "sha": c[:8]}} for r, c in st["commit"].items()}
open(W + "/jk.py", "w").write(f"""import json, os, sys
if sys.argv[1:2] == ["bang"]:
    print({json.dumps(json.dumps(bang))}); sys.exit(0)
os.execv(sys.executable, [sys.executable, {json.dumps(D + "/jenkins_cfm.py")}, *sys.argv[1:]])
""")
P
: > "$W/ghi.jsonl"
CONG=$(echo "$E2E_URL" | sed -E 's#.*:([0-9]+)/?$#\1#')
dung_lai() {
  local pid; pid=$(/usr/sbin/lsof -ti "tcp:$CONG" -sTCP:LISTEN 2>/dev/null | head -1)
  [ -n "$pid" ] && kill "$pid" 2>/dev/null
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 "$E2E_URL" || break; sleep 0.25; done
  (env E2E_TOOL_HOME="$G" CAU_JENKINS_PY="$W/jk.py" E2E_GL="$W/gl.json" E2E_GL_GHI="$W/ghi.jsonl" JIG_SECURITY_BIN="$D/tests/fake_security.py" JIG_KEYCHAIN="$W/jig.keychain" \
    /bin/bash "$KHOI" > /dev/null 2>&1 &)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "$E2E_URL" && return 0; sleep 0.25; done
  return 1
}
dung_lai || { echo "HONG cầu thử không dựng lại được"; exit 4; }
echo "  cầu: $(curl -s -H 'X-Jig-Project: pay' "${E2E_URL%/}/git/mr/ds?state=opened&moi=1" | "$PY" -c 'import json,sys; k=json.load(sys.stdin); print(k.get("loi") or "%d MR mở, nhóm %s" % (len(k["mr"]), k.get("nhom")))')"

# Một lượt: kịch bản trong $W/kb-<tên>.txt (dòng «js …», «ngu …», «chup …»); in các dòng ok/HONG của KB.* và đếm HONG
luot() {
  local n=$1
  "$W/wk" "${E2E_URL%/}/git" "$D" "$D/tests/e2e_git_midnight_wk.js" < "$W/kb-$n.txt" > "$W/ra-$n.txt" 2>&1; local m=$?
  sed -e 's/^js = //' "$W/ra-$n.txt" | grep -E '^(ok   |HONG |KHONG )' | sed 's/^KHONG /HONG thiếu phần tử: /' | tee "$W/kq-$n.txt"
  hong=$((hong + $(grep -c '^HONG' "$W/kq-$n.txt")))
  [ $m = 0 ] || { echo "HONG bộ lái dừng giữa chừng ở lượt $n (mã $m)"; tail -5 "$W/ra-$n.txt"; hong=$((hong+1)); }
}
kb() { printf '%s\n' "$@" >> "$W/kb-$N.txt"; }
cho_san() { kb "ngu 3500" "js KB.san() ? 'ok' : 'KHONG danh sách MR'"; }
# Lời gọi ghi tới GitLab giả (không token): python đọc ghi.jsonl, so với mong đợi
ghi() { "$PY" -c 'import json,sys; ds=[json.loads(x) for x in open(sys.argv[1])]; print(json.dumps([[d["m"], d["path"], d["form"]] for d in ds], sort_keys=True))' "$W/ghi.jsonl"; }
SHA() { local s="" i; for i in $(seq 1 20); do s="$s$(printf '%02d' "$1")"; done; echo "$s"; }

# ── Lượt 1: đọc, D-05, D-06, ngăn kéo ──
N=1; : > "$W/kb-$N.txt"; cho_san
kb "js KB.doc()" "chup $C/git-mr.png"
kb "js KB.bamKhoa5()" "ngu 800" "js KB.khoa5()"
kb "js KB.bam('[data-k=\"order-svc !1\"] .gl-title')" "ngu 2500" "js KB.keo()" "chup $C/git-drawer.png"
kb "js KB.bam('.drawer [data-close]')" "ngu 600" "js KB.bam('[data-k=\"ledger !5\"] .gl-title')" "ngu 2000" "js KB.keo5()" "het"
luot 1
kiem AC-279 "lượt đọc không ghi gì lên GitLab" "$([ ! -s "$W/ghi.jsonl" ] && echo 1)" "$(ghi)"

# ── Lượt 2: Approve, bỏ approve, Approve qua thanh chọn nhiều ──
N=2; : > "$W/kb-$N.txt"; cho_san
kb "js KB.bam('[data-k=\"order-svc !1\"] [data-act=approve]')" "ngu 600" "js KB.hopApprove()" "js KB.nut('Approve 1')" "ngu 4000" "js KB.daApprove(' (nút hàng)')"
kb "js KB.bam('[data-k=\"order-svc !1\"] [data-act=unapprove]')" "ngu 600" "js KB.hopBo()" "js KB.nut('Remove approval')" "ngu 4000" "js KB.daBo()"
kb "js KB.moi()" "js KB.tick('order-svc !1')" "ngu 400" "js KB.thanh()" "js KB.bam('[data-bulk] [data-b=approve]')" "ngu 600" "js KB.nut('Approve 1')" "ngu 4000" "js KB.daApprove(' (thanh chọn nhiều)')"
kb "chup $C/git-approve.png" "het"
luot 2
S1=$(SHA 1)
kiem AC-280 "GitLab giả nhận approve kèm sha, unapprove, approve lại (không token trong form)" "$([ "$(ghi)" = "[[\"POST\", \"projects/11/merge_requests/1/approve\", {\"sha\": \"$S1\"}], [\"POST\", \"projects/11/merge_requests/1/unapprove\", {}], [\"POST\", \"projects/11/merge_requests/1/approve\", {\"sha\": \"$S1\"}]]" ] && echo 1)" "$(ghi)"
: > "$W/ghi.jsonl"

# ── Lượt 3: Merge một, Merge nhiều ──
N=3; : > "$W/kb-$N.txt"; cho_san
kb "js KB.bam('[data-k=\"order-svc !1\"] [data-act=merge]')" "ngu 700" "js KB.hopMerge1()" "chup $C/git-merge-mot.png"
kb "js KB.go('[data-gate]', 'develop')" "js KB.nut('Merge')" "ngu 6000" "js KB.daMerge1()"
kb "js KB.tick('ledger !2')" "js KB.tick('pay-web !3')" "ngu 400" "js KB.bam('[data-bulk] [data-b=merge]')" "ngu 700" "js KB.hopMerge2()" "chup $C/git-merge-nhieu.png"
kb "js KB.go('[data-gate]', 'develop, main')" "js KB.nut('Merge 2')" "ngu 9000" "js KB.daMerge2()" "het"
luot 3
M='{"sha": "%s", "should_remove_source_branch": "true", "squash": "false"}'
MONG="[[\"PUT\", \"projects/11/merge_requests/1/merge\", $(printf "$M" "$(SHA 1)")], [\"PUT\", \"projects/12/merge_requests/2/merge\", $(printf "$M" "$(SHA 2)")], [\"PUT\", \"projects/13/merge_requests/3/merge\", $(printf "$M" "$(SHA 3)")]]"
kiem AC-281 "GitLab giả nhận ba PUT …/merge theo thứ tự, đúng sha; squash=false cho cả lô dù MR 3 bật squash (D-04), should_remove_source_branch=true" "$([ "$(ghi)" = "$MONG" ] && echo 1)" "$(ghi)"
kiem AC-281 "trạng thái GitLab giả: !1, !2, !3 merged" "$("$PY" -c 'import json,sys; d=json.load(open(sys.argv[1])); print(1 if sorted(m["iid"] for m in d["mr"] if m["state"]=="merged")==[1,2,3,8] else 0)' "$W/gl.json")"
: > "$W/ghi.jsonl"

# ── Lượt 4: Close, lọc Closed, Refresh ──
N=4; : > "$W/kb-$N.txt"; cho_san
kb "js KB.bam('[data-k=\"order-svc !4\"] [data-act=close]')" "ngu 600" "js KB.hopClose()" "chup $C/git-close.png" "js KB.nut('Close merge request')" "ngu 4000" "js KB.daClose()"
kb "js KB.loc('closed')" "ngu 600" "js KB.locClosed()" "js KB.moi()" "js KB.bam('[data-act=refresh]')" "ngu 6000" "js KB.loc('merged')" "ngu 600" "js KB.sauRefresh()" "het"
luot 4
kiem AC-282 "GitLab giả nhận PUT …/merge_requests/4 state_event=close, không gì khác" "$([ "$(ghi)" = '[["PUT", "projects/11/merge_requests/4", {"state_event": "close"}]]' ] && echo 1)" "$(ghi)"
: > "$W/ghi.jsonl"

# ── Lượt 5: Tags ──
N=5; : > "$W/kb-$N.txt"; cho_san
kb "js KB.bam('#gl-tabs [data-id=tag]')" "ngu 2500" "js KB.tags()" "js KB.bam('[data-grp=experiences]')" "js KB.nhom()" "js KB.bam('[data-plan]')" "ngu 6000" "js KB.keHoach()" "chup $C/git-tags.png"
kb "js KB.bam('[data-go]')" "ngu 600" "js KB.hopTag()" "js KB.go('[data-gate]', 'TAG')" "js KB.nut('Create tags')" "ngu 5000" "js KB.daTag()" "chup $C/git-tags-xong.png" "het"
luot 5
kiem AC-284 "GitLab giả nhận một POST …/repository/tags: pay-web v1.2.3-rc-2 trên commit của build SIT" "$([ "$(ghi | "$PY" -c 'import json,sys; d=json.load(sys.stdin); print(1 if len(d)==1 and d[0][:2]==["POST","projects/g%2Fpay%2Fpay-web/repository/tags"] and d[0][2]["tag_name"]=="v1.2.3-rc-2" and d[0][2]["ref"]=="c3"*20 else 0)')" = 1 ] && echo 1)" "$(ghi)"

echo "ảnh: $C"
[ $hong = 0 ] && echo "XANH e2e_git_midnight_wk" || echo "HONG $hong ca"
exit $((hong > 0))

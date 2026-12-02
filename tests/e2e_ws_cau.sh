# Nạp bằng `.` từ tests/e2e_ws_wk.sh (Mac) và chạy khô trên Linux. Dựng cầu thử cho e2e workspace: thư mục tạm, cổng riêng, HOME riêng, skill giả.
# Không đụng cầu 8301, ~/.config/fa-cau, tmux thật (SSH_SOCK đổi ở bản chép, CAU_TMUX=false), Keychain (cổng khác 8301 thì token ở tệp thử), GitLab, Jenkins, AWS, Argo (địa chỉ là cổng đóng).
# Cần: D (gốc mã), W (thư mục tạm đã tạo), PY. Dùng: ws_chep <nguồn> <đích>; ws_gia; ws_mo <mã đã chép> <cổng> <thư mục trạng thái>; ws_tat.
WS_PID=""
ws_chep() { mkdir -p "$2"; (cd "$1" && tar cf - --exclude .git --exclude node_modules --exclude __pycache__ --exclude build --exclude .shield .) | (cd "$2" && tar xf -)
  sed "s/^SSH_SOCK = \"fa-cau\"/SSH_SOCK = \"jig-thu-ws-$$\"/" "$2/cau/config.py" > "$W/config.tam" && cp "$W/config.tam" "$2/cau/config.py"; grep -q "^SSH_SOCK = \"jig-thu-ws-$$\"" "$2/cau/config.py"; }
# Skill Jenkins và script đối chiếu giả. Cờ ở $W/co/: tool-hong (Tooling đọc lỗi), giu (Compare chưa xong, job còn giữ khoá).
ws_gia() { mkdir -p "$W/co" "$W/gia"
cat > "$W/gia/jk.py" <<'P'
import json, os, sys, time
C, M, CO = sys.argv[1], os.environ.get("JIG_DU_AN", "classforme"), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "co")
TEN = {"classforme": "ClassForMe", "pay": "Pay Core", "tool": "Tooling"}
sys.path.insert(0, os.path.join(os.path.dirname(CO), "src"))
import to_chuc
J, now = to_chuc.url("jenkins").rstrip("/"), int(time.time() * 1000)
B = lambda repo, so, phut: {"url": f"{J}/job/AEH/job/{M}/job/UAT/job/{repo}/{so}/", "id": "i", "env": "UAT", "repo": repo, "so": so, "ai": "an", "cua_toi": False, "luc": now - phut * 60000, "rc_tag": "v1.3.0", "image_tag": ""}
MR = lambda repo, iid: {"pid": 1, "iid": iid, "repo": repo, "tieu_de": "Fix login", "tac_gia": "Lan", "luc": "2026-11-25T01:00:00Z", "sha": "abcdef1234567"}
VIEC = {"classforme": ([B("notification", 806, 125)], [MR("notification", 41)]), "pay": ([B("order-svc", 12, 300)], []), "tool": ([B("runner", 3, 20)], [])}
if C == "cho-toi":
    loi = {"jenkins": "JIG_LOI het_han 401"} if M == "tool" and os.path.exists(CO + "/tool-hong") else {}
    b, m = VIEC.get(M, ([], []))
    print(json.dumps({"du_an": M, "ten": TEN.get(M, M), "build": [] if loi else b, "mr": m, "loi": loi, "mot_phan": {}}))
elif C == "cho-duyet": print(json.dumps([{"url": b["url"], "so": b["so"], "ai": b["ai"], "image_tag": "", "rc_tag": b["rc_tag"], "hoi": "", "id": "i", "so_input": 1, "co_tham_so": False} for b in (VIEC["pay"][0] if M == "pay" else [])]))
elif C == "gate":
    for r in sys.argv[3:]: print(f"✅ {r.split(':')[0]} ref=x sha=y → RC_TAG=v1.3.0 | ok")
elif C == "thay-doi": print(json.dumps({"env": "UAT", "repo": "order-svc", "tu": "v1.2.0", "tu_so": 11, "den": "v1.3.0", "so_commit": 0, "commit": [], "link": ""}))
elif C == "state": print("NEW")
elif C == "bang": print(json.dumps({}))
elif C == "mr-ds": print(json.dumps({"mr": [], "nhom": M}))
elif C == "tim-du-an":
    R = lambda r, bc, jk: {"repo": r, "nhom": "svc", "jenkins": jk, "gitlab": "aeh/new/" + r, "bang_chung": bc, "envs": ["SIT", "UAT"] if jk else []}
    print(json.dumps({"hang": [R("new-api", "link", "AEH/new/{env}/new-api"), R("new-web", "ten", "AEH/new/{env}/new-web"), R("new-docs", "khong", "")], "gitlab_nhom": "aeh/new", "goi_y": "newteam"}))
else: print("OK")
P
cat > "$W/gia/dc.py" <<'P'
import json, os, sys, time
v = json.load(sys.stdin)
co = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "co", "giu")
print("Pulling code (gia)", file=sys.stderr, flush=True)
het = time.time() + 120
while os.path.exists(co) and time.time() < het: time.sleep(0.2)
open(v["ra"], "w").write(json.dumps({"env": v["env"], "tep": "x.json", "luc": time.strftime("%Y-%m-%d %H:%M"), "che_do": v["che_do"], "nguon": {}, "dich": {}, "vang_key": [], "kiem_cheo": [], "khong_co_ma": []}))
P
}
# Trạng thái: ba Project, mã xác nhận thử, tệp secret giả (value giả) để Compare chạy được
ws_trang_thai() { mkdir -p "$1/goc/.skills/jenkins/scripts" "$1/goc/resources/classforme/sit" "$1/nha/Library/Logs" "$1/dk"; chmod 700 "$1/dk"; : > "$1/goc/.skills/jenkins/scripts/jenkins.py"; : > "$1/ssh_config"
  printf '[{"secret_key": "aeh-sit-notification", "secret_value": {"SMTP_HOST": "smtp.gia.local"}}]\n' > "$1/goc/resources/classforme/sit/aws_secrets_sit.json"
cat > "$1/goc/du-an.json" <<'J'
{"dang": "classforme", "ds": [
 {"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": false, "gitlab_nhom": "aeh/pay", "envs": ["DEV", "SIT", "UAT"], "repos": {"order-svc": {"nhom": "svc", "jenkins": "AEH/pay/{env}/order-svc", "gitlab": "aeh/pay/order-svc"}, "ledger": {"nhom": "svc", "jenkins": "AEH/pay/{env}/ledger", "gitlab": "aeh/pay/ledger"}}},
 {"ma": "tool", "ten": "Tooling", "sm_tag": "tool", "doi_chieu": false, "gitlab_nhom": "aeh/tool", "envs": ["SIT", "UAT"], "repos": {"runner": {"nhom": "svc", "jenkins": "AEH/tool/{env}/runner", "gitlab": "aeh/tool/runner"}}}]}
J
}
ws_mo() { local src=$1 cong=$2 t=$3; [ "$cong" != 8301 ] || return 9
  (cd "$src" && exec env -i HOME="$t/nha" PATH=/usr/bin:/bin:/usr/sbin:/sbin LANG=en_US.UTF-8 TMPDIR="$t" DEVOPS_TOOL_HOME="$t/goc" CAU_PORT="$cong" CAU_SSH_CONG=$((cong + 2)) CAU_SSH_GIU=0 CAU_TERM= CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false CAU_SSH_BIN=/usr/bin/false \
    CAU_SSH_CONFIG="$t/ssh_config" CAU_SSH_DK="$t/dk" CAU_VAI_MAC_DINH=ops CAU_MA_TEP="$t/ma.json" CAU_VAI_TEP="$t/vai.json" CAU_KHOA_APP_TEP="$t/khoa-app" CAU_NHAT_KY="$t/nk.log" CAU_THAO_TAC="$t/tt.jsonl" CAU_CONG_CU_TEP="$t/cong-cu.json" CAU_TO_CHUC_TEP="$t/to-chuc.json" \
    CAU_XUAT_TEP="$t/xuat.json" CAU_DEVOPS_RA="$t/devops.json" CAU_ARGO_TOKEN="$t/argo.token" CAU_PHIEN_PROD_TEP="$t/pp.json" CAU_NGUON="$t/nguon" CAU_PBCOPY=/usr/bin/false CAU_CLAUDE_LENH=/usr/bin/false CAU_AWS=/usr/bin/false CAU_BREW=/usr/bin/false CAU_JENKINS_PY="$W/gia/jk.py" CAU_DOI_CHIEU_PY="$W/gia/dc.py" CAU_AWS_PY="$W/khong-co.py" \
    GITLAB_URL=http://127.0.0.1:9 JENKINS_NONPROD_URL=http://127.0.0.1:9 JENKINS_PROD_URL=http://127.0.0.1:9 ARGO_URL=http://127.0.0.1:9 ARGO_NONPROD_URL=http://127.0.0.1:9 AWS_ENDPOINT_URL_SSO=http://127.0.0.1:9 AWS_CONFIG_FILE="$t/aws-config" "$PY" "$src/devops_cau.py") >> "$t/cau.out" 2>&1 & WS_PID=$!
  for _ in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$cong/phien-ban" && return 0; kill -0 "$WS_PID" 2>/dev/null || break; sleep 0.25; done
  echo "HONG cầu thử không mở cổng $cong"; tail -5 "$t/cau.out"; return 5; }
ws_tat() { [ -n "$WS_PID" ] || return 0; kill "$WS_PID" 2>/dev/null; for _ in $(seq 1 20); do kill -0 "$WS_PID" 2>/dev/null || break; sleep 0.1; done; kill -9 "$WS_PID" 2>/dev/null; wait "$WS_PID" 2>/dev/null; WS_PID=""; }
# Trang Waiting Midnight (/cho/doc) đọc qua nguon/jenkins/waiting_read.py, nạp skill Jenkins; ws_trang_thai để skill rỗng (gop, jk_argo vẫn dùng vậy).
# ws_skill <thư mục trạng thái>: skill giả cùng dữ liệu với jk.py (tests/e2e_ws_skill_gia.py), chỉ e2e_ws_wk gọi.
# waiting_read.py nạp jenkins_cfm từ thư mục của CAU_JENKINS_PY (= $W/gia, nơi jk.py giả): đặt cạnh nó một tệp chuyển sang jenkins_cfm.py thật của $W/src.
ws_skill() { cp "$D/tests/e2e_ws_skill_gia.py" "$1/goc/.skills/jenkins/scripts/jenkins.py"
cat > "$W/gia/jenkins_cfm.py" <<'P'
import importlib.util, sys
from pathlib import Path
SRC = Path(__file__).resolve().parent.parent / "src"
sys.path.insert(0, str(SRC))
spec = importlib.util.spec_from_file_location("jenkins_cfm", SRC / "jenkins_cfm.py")
m = importlib.util.module_from_spec(spec); sys.modules["jenkins_cfm"] = m; spec.loader.exec_module(m)
P
}

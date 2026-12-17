# Nạp bằng `.` SAU tests/e2e_ws_cau.sh. Kho giả cho e2e đọc gộp, ghi tách (W20-7): hai Project «pay», «tool» trùng repo order-svc, trùng số build, trùng số MR, trùng tên app Argo.
# gop_gia ghi đè skill giả của A; gop_va <mã đã chép> cài nhật ký yêu cầu và Argo giả vào BẢN CHÉP (không đụng mã thật); gop_trang_thai <thư mục>.
# Nhật ký: $W/yc.jsonl mỗi yêu cầu một dòng (phương thức, đường, hai header, mã HTTP, có gắn Project không); $W/sk.jsonl mỗi lần gọi skill một dòng (skill, JIG_DU_AN, tham số).
# Trang đọc cả hai qua GET /__e2e/nk của cầu thử. Không có value, token hay mã xác nhận trong nhật ký.
# Cờ ở $W/co/: hong-<mã> (Jenkins, GitLab, Argo của Project đó lỗi), cham-sosanh-<mã> (so với AWS chậm 2,5 s), cham-day (skill chờ 0,8 s trước khi đọc kế hoạch đẩy).
gop_gia() { ws_gia
cat > "$W/gia/nk.py" <<'P'
import json, os, sys
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = os.environ.get("JIG_DU_AN", "-")
def ghi(ten):
    fd = os.open(W + "/sk.jsonl", os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    os.write(fd, (json.dumps([ten, M, *sys.argv[1:]]) + "\n").encode())
    os.close(fd)
co = lambda n: os.path.exists(W + "/co/" + n)
P
cat > "$W/gia/jk.py" <<'P'
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nk
sys.path.insert(0, nk.W + "/src")
import to_chuc
nk.ghi("jk")
C, M, A = sys.argv[1], nk.M, sys.argv[2:]
J, TEN = to_chuc.url("jenkins").rstrip("/"), {"classforme": "ClassForMe", "pay": "Pay Core", "tool": "Tooling"}
now = int(time.time() * 1000)
U = lambda repo, env, so: f"{J}/job/AEH/job/{M}/job/{env}/job/{repo}/{so}/"
REPO = {"pay": ["order-svc", "ledger"], "tool": ["order-svc", "runner"]}.get(M, [])
if C in ("bang", "cho-duyet", "mr-ds", "cho-toi") and nk.co("hong-" + M):
    if C == "cho-toi":
        print(json.dumps({"du_an": M, "ten": TEN.get(M, M), "build": [], "mr": [], "loi": {"jenkins": "JIG_LOI khong_toi 0", "gitlab": "JIG_LOI khong_toi 0"}, "mot_phan": {}})); sys.exit(0)
    print("JIG_LOI khong_toi 0"); sys.exit(1)
if C == "bang":  # số build ở SIT và UAT khác nhau giữa hai Project: nhầm ô là lộ
    n = {"pay": 100, "tool": 200}.get(M, 900)
    print(json.dumps({r: {e: {"so": n + 10 * i + j, "kq": "SUCCESS", "sha": f"{n + i:08x}", "rc": f"v1.{j}.0-{M}", "luc": now, "url": U(r, e, n + 10 * i + j)} for j, e in enumerate(("SIT", "UAT"))} for i, r in enumerate(REPO)}))
elif C == "cho-duyet":
    print(json.dumps([{"url": U(r, "UAT", 7), "so": 7, "ai": "an-" + M, "image_tag": "", "rc_tag": "v1.3.0-rc-1", "hoi": "", "id": "Cho" + M, "so_input": 1, "co_tham_so": False} for r in REPO]))
elif C == "mr-ds":
    print(json.dumps({"mr": [{"pid": {"pay": 11, "tool": 22}[M], "repo": "order-svc", "iid": 5, "tieu_de": "Change from " + M, "url": "", "sha": ("a1" if M == "pay" else "b2") * 20, "nguon": "feat", "dich": "main", "tac_gia": "Lan",
          "luc": "2026-11-25T01:00:00Z", "nhap": False, "xung_dot": False, "pipeline": "success", "nguoi_duyet": [], "can": 1, "da_duyet": False, "duoc": True, "gop": "mergeable", "quyen_gop": True}] if M in ("pay", "tool") else [],
          "nhom": "aeh/" + M, "loi_repo": {}, "khong_link": [], "day": []}))
elif C == "cho-toi":
    print(json.dumps({"du_an": M, "ten": TEN.get(M, M), "build": [{"url": U(r, "UAT", 7), "id": "Cho" + M, "env": "UAT", "repo": r, "so": 7, "ai": "an", "cua_toi": False, "luc": now - 60000, "rc_tag": "v1.3.0-rc-1", "image_tag": ""} for r in REPO[:1]], "mr": [], "loi": {}, "mot_phan": {}}))
elif C == "gate":
    for r in A[1:]: print(f"✅ {r.split(':')[0]} ref=x sha=y → RC_TAG=v1.3.0-rc-1 | ok")
elif C == "trigger": print("build: " + U(A[1], A[0], 301) if "--yes" in A else "dry run")
elif C == "state": print("NEW")
elif C == "ke-hoach-doc":  # AC-690: gọi lại chính tệp này cho trigger, state (chữ in và nhật ký skill như cũ); tham-so cũ in OK nên bỏ
    import subprocess
    def chay(*a):
        p = subprocess.run([sys.executable, __file__, *a], capture_output=True, text=True)
        return {"rc": p.returncode, "out": p.stdout, "err": p.stderr}
    muc, kq = json.loads(A[1])["muc"], []
    for m in muc:
        t = chay("trigger", A[0], m["ten"], *m["params"])
        d = next((p.split("=", 1)[1] for k in ("RC_TAG", "IMAGE_TAG") for p in m["params"] if p.startswith(k + "=") and p.split("=", 1)[1]), "")
        kq.append({"ten": m["ten"], "params": m["params"], "dich": d, "trigger": t, "state": None if t["rc"] else chay("state", A[0], m["ten"], *([d] if d else []))})
        if t["rc"]: break
    print(json.dumps({"muc": kq + [None] * (len(muc) - len(kq))}))
elif C == "thay-doi": print(json.dumps({"env": "UAT", "repo": "order-svc", "tu": "v1.2.0", "tu_so": 6, "den": "v1.3.0-rc-1", "so_commit": 1, "commit": [{"sha": M, "tieu_de": "Commit of " + M, "tac_gia": "Lan"}], "link": ""}))
elif C == "build-xem": print(json.dumps({"so": 301, "dang": False, "kq": "SUCCESS", "bat_dau": now, "ms": 60000, "uoc": 0, "stage": [], "cho": False}))
elif C == "tags": print("v1.3.0-rc-1 abcdef12")
elif C == "tag-xem": print(json.dumps({x["repo"]: {"commit": {"id": "a" * 40, "sha": "aaaaaaaa", "tieu_de": "x"}, "tag": [{"ten": "v1.3.0-rc-1", "id": "z"}]} for x in json.loads(A[0])}))
elif C == "kiem": print(json.dumps({"ok": True, "ten": "thu"}))
elif C == "tim-du-an": print(json.dumps({"hang": [], "gitlab_nhom": "aeh/" + M, "goi_y": "moi"}))
else: print("OK")
P
cat > "$W/gia/ar.py" <<'P'
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nk
nk.ghi("ar")
C, A = sys.argv[1], sys.argv[2:]
if nk.co("hong-" + nk.M): print(json.dumps({"loi": "argo"}))
elif C == "app-ds":  # cùng một tên app ở hai Project
    print(json.dumps({"bang": {"order-svc": {"UAT": [{"ten": "uat-order-svc", "sync": "OutOfSync", "health": "Healthy", "tag": "v-" + nk.M, "luc": ""}]}} if nk.M in ("pay", "tool") else {}, "trung": {}, "khong_doc": []}))
elif C == "app-xem":
    print(json.dumps({"ban": ("a" if nk.M == "pay" else "b") * 40, "dich": "main", "tin": {"chu": "Bump by " + nk.M, "ai": "Lan"}, "lech": [{"kind": "Deployment", "ten": "order-svc", "ns": "uat", "tt": "OutOfSync", "bo": False}], "dang": False,
                      "op": {"bat_dau": "t1", "pha": "Succeeded"}, "tu_dong": False, "health": "Healthy", "sync": "OutOfSync"}))
elif C == "doi-chieu": print(json.dumps({"app": {}}))
else: print(json.dumps({"ok": True}))
P
# ws_mo trỏ CAU_AWS_PY vào $W/khong-co.py: đặt skill AWS giả ở đúng chỗ đó. Kế hoạch đẩy ghi plans/upload_plan.json chung mọi Project, như skill thật.
cat > "$W/khong-co.py" <<'P'
import json, os, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "gia"))
import nk
nk.ghi("boto" if sys.argv[1:2] == ["so"] else "sm")  # AC-699: «so» là dry-run qua sm_boto (gia/smboto.py giao lại đây), nhật ký ghi tên boto
A = sys.argv[1:]
g = lambda k: A[A.index(k) + 1]
if A[0] == "locate": print("RESULT=FOUND 1 profile: p-" + nk.M)
elif A[0] == "profiles": print("PROFILE ACCOUNT ROLE SESSION REGION\n---")
elif A[0] == "match":
    d = os.path.join("plans", g("--project"), g("--env")); os.makedirs(d, exist_ok=True)
    json.dump({"env": g("--env"), "profile": g("--profile"), "account": "acc-" + nk.M, "items": [{"secret_key": g("--project") + "/" + s, "service": s, "match": ["leaf==service"], "has_value": True} for s in g("--services").split(",")]}, open(os.path.join(d, "fetch_plan.json"), "w"))
elif A[0] == "fetch":  # «AWS» giữ CUA = account; tệp trên Mac khác AWS thì dry-run đẩy thấy khác biệt
    k = json.load(open(g("--plan")))
    json.dump([{"secret_key": i["secret_key"], "secret_value": {"CUA": k["account"]}} for i in k["items"]], open(g("--out"), "w"))
elif A[0] in ("upload", "so") and "--execute" not in A:
    if nk.co("cham-sosanh-" + nk.M): time.sleep(2.5)
    os.makedirs("plans", exist_ok=True)
    json.dump({"file": os.path.abspath(g("--file")), "profile": g("--profile"), "account": "acc-" + nk.M, "file_sha256": g("--file"), "items": [{"secret_key": e["secret_key"], "status": "UPDATE", "detail": "~A"} for e in json.load(open(g("--file")))]}, open("plans/upload_plan.json", "w"))
elif A[0] == "upload":
    if nk.co("cham-day"): time.sleep(0.8)
    k = json.load(open(g("--plan")))
    di = [i["secret_key"] for i in k["items"] if i["status"] == "UPDATE"]
    sys.argv[1:] = ["DA-DAY", k["profile"], *di]
    nk.ghi("sm")
    for x in di: print("[OK] " + x)
P
# AC-699 (E-S7): thay nguon/aws/sm_boto.py của bản chép (gop_va trỏ sm_ds.BOTO_PY vào đây). «so» (dry-run Push) giao nhánh so cho skill giả ở --skill;
# lệnh khác chạy sm_boto của bản chép (E2E_SM_BOTO, có thể là boto giả đã chép đè). Không e2e nào chạy sm_boto so thật.
cat > "$W/gia/smboto.py" <<'P'
import os, runpy, sys
A = sys.argv[1:]
if A[:1] == ["so"]:
    i = A.index("--skill")
    sys.argv = [A[i + 1], "so", *A[1:i], *A[i + 2:]]
else:
    sys.argv = [os.environ["E2E_SM_BOTO"], *A]
runpy.run_path(sys.argv[0], run_name="__main__")
P
}
# Bản chép: nhật ký mọi yêu cầu ở log_request (không đổi câu trả lời), GET /__e2e/nk, và nhánh chạy thẳng của argo_token.py sang Argo giả (cầu vẫn nhập status của tệp thật).
gop_va() { cat >> "$1/cau/server.py" <<'P'


def _e2e_va():
    import os
    from pathlib import Path  # server.py sau FR-215 không còn import Path
    goc = str(Path(config.BRIDGE_FILE).resolve().parent.parent)
    log0, get0 = Handler.log_request, Handler.do_GET

    def log_request(self, code="-", size="-"):
        path = urlparse(self.path).path
        line = {"m": self.command, "p": path, "da": self.headers.get("X-Jig-Project"), "ws": self.headers.get("X-Jig-Workspace"), "ma": int(code), "gan": routes.bound(self.command, path)}
        if path != "/__e2e/nk":
            fd = os.open(goc + "/yc.jsonl", os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
            os.write(fd, (json.dumps(line) + "\n").encode())
            os.close(fd)
        return log0(self, code, size)

    def do_GET(self):
        if urlparse(self.path).path != "/__e2e/nk":
            return get0(self)
        doc = lambda t: [json.loads(x) for x in open(goc + "/" + t, encoding="utf-8")] if os.path.exists(goc + "/" + t) else []
        return self._json({"yc": doc("yc.jsonl"), "sk": doc("sk.jsonl")})
    Handler.log_request, Handler.do_GET = log_request, do_GET
    from nguon.aws import sm_ds  # AC-699: dry-run Push đi `sm_boto so`; bản giả gia/smboto.py (gop_gia), lệnh khác về sm_boto của bản chép
    os.environ["E2E_SM_BOTO"] = sm_ds.BOTO_PY
    sm_ds.BOTO_PY = goc + "/gia/smboto.py"


_e2e_va()
P
  "$PY" - "$1/argo_token.py" "$W/gia/ar.py" <<'P'
import sys
f, gia = sys.argv[1:]
s = open(f, encoding="utf-8").read()
dau = 'if __name__ == "__main__":\n'
assert s.count(dau) == 1, "argo_token.py đổi khuôn"
open(f, "w", encoding="utf-8").write(s.replace(dau, dau + f"    import runpy\n    runpy.run_path({gia!r}, run_name='__main__')\n    sys.exit(0)\n"))
P
}
gop_trang_thai() { ws_trang_thai "$1"
cat > "$1/goc/du-an.json" <<'J'
{"dang": "pay", "ds": [
 {"ma": "pay", "ten": "Pay Core", "sm_tag": "pay", "doi_chieu": false, "gitlab_nhom": "aeh/pay", "envs": ["SIT", "UAT"], "repos": {"order-svc": {"nhom": "svc", "jenkins": "AEH/pay/{env}/order-svc", "gitlab": "aeh/pay/order-svc"}, "ledger": {"nhom": "svc", "jenkins": "AEH/pay/{env}/ledger", "gitlab": "aeh/pay/ledger"}}},
 {"ma": "tool", "ten": "Tooling", "sm_tag": "tool", "doi_chieu": false, "gitlab_nhom": "aeh/tool", "envs": ["DEV", "SIT", "UAT"], "repos": {"order-svc": {"nhom": "svc", "jenkins": "AEH/tool/{env}/order-svc", "gitlab": "aeh/tool/order-svc"}, "runner": {"nhom": "svc", "jenkins": "AEH/tool/{env}/runner", "gitlab": "aeh/tool/runner"}}}]}
J
  for x in pay/sit pay/uat tool/sit tool/uat; do mkdir -p "$1/goc/resources/$x"; printf '[{"secret_key": "%s/order-svc", "secret_value": {"CUA": "gia"}}]\n' "$x" > "$1/goc/resources/$x/aws_secrets_${x#*/}.json"; done
}

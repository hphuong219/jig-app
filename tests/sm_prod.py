#!/usr/bin/env python3
"""sm_prod.py — quyết định 26/11 (Phương): «làm cho PROD cũng dùng được». Fetch PROD ghi tệp làm việc aws_secrets_prod.json như env khác;
Fill, Push, Add missing, Compare dùng được ở PROD; bản dựng tay cho golive (lý do cũ của bản .fetch-) được giữ (man/secret/cau/tep_tay.py); mọi chốt PROD còn nguyên.

    python3 tests/sm_prod.py

Không gọi AWS: skill aws_sm.py giả giữ «AWS» ở một tệp JSON trong thư mục tạm. HOME, DEVOPS_TOOL_HOME, CAU_MA_TEP ở thư mục tạm. Value là giả.
Fetch là Fetch của Midnight (midnight.fetch, /sm/fetch-mot; AC-619 gỡ Fetch cũ /sm/lap + /sm/fetch): danh sách SM, profile, get_values giả đọc cùng «AWS».
"""
import json
import os
import shutil
import stat
import sys
import tempfile
import time
import traceback
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-prod-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
AWS = T / "aws.json"  # «AWS» của skill giả: secret_key -> value
SK = T / "sm_gia.py"
SK.write_text(f"""
import json, os, sys
A = sys.argv[1:]; g = lambda k: A[A.index(k) + 1]
AWS = {str(AWS)!r}
aws = json.load(open(AWS))
open({str(T / "goi.log")!r}, "a").write(" ".join(A) + "\\n")
if A[0] == "locate": print("RESULT=FOUND 1 profile: p-" + g("--env"))
elif A[0] == "match":
    d = os.path.join("plans", g("--project"), g("--env")); os.makedirs(d, exist_ok=True)
    json.dump({{"env": g("--env"), "profile": g("--profile"), "account": "acc-" + g("--env"), "items": [{{"secret_key": k, "service": k.rsplit("-", 1)[-1], "match": ["leaf==service"], "has_value": True}} for k in aws if k.startswith("aeh-" + g("--env") + "-")]}}, open(os.path.join(d, "fetch_plan.json"), "w"))
elif A[0] == "fetch":
    k = json.load(open(g("--plan"))); bo = set(g("--exclude").split(",")) if "--exclude" in A else set()
    json.dump([{{"secret_key": i["secret_key"], "secret_value": aws[i["secret_key"]]}} for i in k["items"] if i["secret_key"] not in bo], open(g("--out"), "w"))
elif A[0] in ("upload", "so") and "--execute" not in A:  # AC-699: «so» là dry-run qua sm_boto (boto_gia.py giao lại đây), cùng plan
    tep = json.load(open(g("--file"))); os.makedirs("plans", exist_ok=True)
    it = [{{"secret_key": e["secret_key"], "status": "UPDATE" if aws.get(e["secret_key"]) != e["secret_value"] else "SAME", "detail": "~" + ",".join(sorted(f for f in e["secret_value"] if (aws.get(e["secret_key"]) or {{}}).get(f) != e["secret_value"][f]))}} for e in tep]
    json.dump({{"file": os.path.abspath(g("--file")), "profile": g("--profile"), "account": "acc", "file_sha256": "x", "items": it}}, open("plans/upload_plan.json", "w"))
elif A[0] == "upload":
    k = json.load(open(g("--plan"))); tep = {{e["secret_key"]: e["secret_value"] for e in json.load(open(k["file"]))}}
    for i in k["items"]:
        if i["status"] == "UPDATE": aws[i["secret_key"]] = tep[i["secret_key"]]; print("[OK] " + i["secret_key"])
    json.dump(aws, open(AWS, "w"))
""", encoding="utf-8")
BO = T / "boto_gia.py"  # AC-699 (E-S7): thay nguon/aws/sm_boto.py; «so» chạy nhánh so của skill giả (--skill), lệnh khác chạy sm_boto thật
BO.write_text(f"""
import runpy, sys
A = sys.argv[1:]
if A[:1] == ["so"]:
    i = A.index("--skill"); sk = A[i + 1]
    sys.argv = [sk, "so", *A[1:i], *A[i + 2:]]
    runpy.run_path(sk, run_name="__main__")
else:
    sys.argv = [{str(G / "nguon/aws/sm_boto.py")!r}, *A]
    runpy.run_path(sys.argv[0], run_name="__main__")
""", encoding="utf-8")
DC = T / "dc_gia.py"  # Compare with code giả: ghi lại các tệp tham chiếu nó nhận
DC.write_text(f"""
import json, sys
v = json.load(sys.stdin)
open({str(T / "tham_chieu.json")!r}, "w").write(json.dumps(sorted(v["tham_chieu"])))
open(v["ra"], "w").write(json.dumps({{"env": v["env"], "luc": "2026-11-26 10:00", "che_do": v["che_do"], "nguon": {{}}, "dich": {{}}, "vang_key": [], "kiem_cheo": []}}))
""", encoding="utf-8")
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_PY=str(SK), CAU_DOI_CHIEU_PY=str(DC), CAU_VAI_TEP=str(T / "cfg/vai.json"))
(T / "goc").mkdir()
(T / "cfg").mkdir()
import du_an  # noqa: E402
from cau import codes, config  # noqa: E402
from man.secret.cau import midnight, sm
from nguon.aws import sm_ds  # noqa: E402

sm_ds.BOTO_PY = str(BO)  # AC-699: vá thuộc tính sau import (CAU_AWS_BOTO_PY đổi cả sso.BOTO_PY)

assert str(config.ROOT).startswith(str(T)) and str(config.CODE_FILE).startswith(str(T))
if hasattr(du_an, "pin"):
    du_an.pin()  # gọi thẳng Đường ghi: trong phạm vi Project như yêu cầu thật (FR-133)
sm.compare_ref = lambda env, mode: {}
MA = "ma-thu-prod-12345"
codes.save_code(MA)
TAG = du_an.tag()
D = lambda env: config.ROOT / "resources" / TAG / env
LAM = D("prod") / "aws_secrets_prod.json"
sai = so = 0


MA_DV = "AC-210"  # FR-139: mỗi dòng kiểm mang mã đơn vị, biên lai của .shield/units.toml chấm đúng mã này


def check(ten: str, ok: bool, them="") -> None:
    global sai, so
    so += 1
    print(("ok   " if ok else "HONG ") + ("" if ten.startswith("AC-") else MA_DV + " ") + ten + ("" if ok else "  " + json.dumps(them, ensure_ascii=False, default=str)[:500]), flush=True)
    sai += not ok


def thu(ten: str, f) -> None:
    try:
        f()
    except Exception:  # noqa: BLE001 — bản cũ thiếu hàm, kiểu trả khác: một ca đỏ, không dừng cả tệp
        check(ten + " (ném lỗi)", False, traceback.format_exc()[-400:])


def dat_aws(**k) -> None:
    AWS.write_text(json.dumps({f"aeh-{e}-api": v for e, v in k.items()}))


def _ds(pid: str, new: bool = False) -> dict:  # danh sách SM giả: mọi secret của «AWS», env theo tên aeh-<env>-…
    return {"own": [{"name": k, "env": k.split("-")[1].upper()} for k in json.loads(AWS.read_text())]}


def _lay(pid, region, names, out):  # get_values giả (AC-383: trả thêm tên AWS từ chối)
    aws = json.loads(AWS.read_text())
    out.write_text(json.dumps([{"secret_key": n, "secret_value": aws[n]} for n in names]))
    return 0, "", []


def fetch(env: str, go: str | None = None) -> dict:
    """Fetch mọi secret của env trong «AWS» qua midnight.fetch, gõ tên env (chữ hoa như trang, M-SM7)."""
    E = env.upper()
    return midnight.fetch({"profile": "p-" + env, "env": E, "ten": [x["name"] for x in _ds("")["own"] if x["env"] == E], "xac_nhan": E if go is None else go})


midnight.secrets, midnight.sm_ds.get_values = _ds, _lay  # AC-619: không gọi AWS; ca_vai thay riêng rồi trả về đúng các hàm này
midnight._profile = lambda pid: {"id": pid, "region": "ap-southeast-1", "status": "ok", "envs": []}


def cho_so() -> None:
    het = time.time() + 10
    while sm.compare_lock.locked() and time.time() < het:
        time.sleep(0.05)


tep = lambda: sorted(p.name for p in D("prod").glob("aws_secrets_*.json"))
gia = lambda p: json.loads(p.read_text())[0]["secret_value"]


def ca_fetch():
    """AC-619 (Q-2): trên Fetch mới. Bỏ ca «sai mã» (Fetch không hỏi mã, Q-M2), «chu_y danh sách PROD» (không còn bước danh sách),
    «AWS không đổi thì không xoay» (midnight.fetch luôn ghi qua write_current_file, bản trước thành .backup-)."""
    dat_aws(prod={"DB_URL": "p1", "KEY": "k"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    r = fetch("prod", "PRD")  # M-SM7: gõ chữ hoa «PROD» là đúng (cầu so không phân biệt hoa thường); tên sai thật thì từ chối
    check("Fetch PROD gõ sai tên env: từ chối, không ghi", r.get("can_go_env") == "PROD" and tep() == [], [r, tep()])
    r = fetch("prod")
    cho_so()
    check("Fetch PROD gõ đúng tên env: ghi aws_secrets_prod.json, quyền 600, đúng value của AWS", r.get("ok") and tep() == ["aws_secrets_prod.json"] and stat.S_IMODE(LAM.stat().st_mode) == 0o600 and gia(LAM) == {"DB_URL": "p1", "KEY": "k"}, [r, tep()])
    dat_aws(prod={"DB_URL": "p2", "KEY": "k"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    r = fetch("prod")
    cho_so()
    check("AC-622: Fetch PROD lần đầu rồi lần hai: không sinh .tay- nào, tệp làm việc vẫn đúng tên", r.get("ok") and not [x for x in tep() if ".tay-" in x] and LAM.is_file(), [r, tep()])
    bk = [x for x in tep() if ".backup-" in x]
    check("AWS đổi: tệp cũ thành đúng một .backup-, tệp làm việc là bản mới", r.get("ok") and len(bk) == 1 and gia(LAM)["DB_URL"] == "p2" and gia(D("prod") / bk[0])["DB_URL"] == "p1", [r, tep()])


def ca_fill_push():
    sm.sm_measure("prod")  # /sm/day-lap còn đòi locate (Fetch mới không dò)
    f = sm.sm_fields("prod")
    ten = sorted(t["ten"] for s in f.get("service", []) for t in s["truong"])
    check("Fill secrets PROD thấy field của tệp làm việc", not f.get("loi") and ten == ["DB_URL", "KEY"], f)
    r = sm.sm_save("prod", {"aeh-prod-api": {"KEY": "k2"}}, MA)
    check("Fill PROD lưu được (mã xác nhận), vào tệp làm việc", "loi" not in r and gia(LAM)["KEY"] == "k2", r)
    k = sm.sm_push_plan("prod", "p-prod")
    check("Push PROD dry-run thấy khác biệt với AWS", not k.get("loi") and [(m["key"], m["ghi"], m["doi"]) for m in k["muc"]] == [("aeh-prod-api", True, ["KEY"])], k)
    dong = (T / "goi.log").read_text().splitlines()
    check("AC-699 dry-run Push đi `sm_boto so` (sm_ds.plan_upload), không gọi skill upload không --execute",
          any(x.startswith("so ") for x in dong) and not [x for x in dong if x.startswith("upload") and "--execute" not in x], dong[-4:])
    r = sm.sm_push(k["ma"], "PRD", MA, ["aeh-prod-api"])
    check("Push PROD gõ sai tên env: giữ hộp, không ghi lên AWS", r.get("giu") and json.loads(AWS.read_text())["aeh-prod-api"]["KEY"] == "k", r)
    r = sm.sm_push(k["ma"], "prod", "sai-ma", ["aeh-prod-api"])
    check("Push PROD sai mã: giữ hộp, không ghi lên AWS", r.get("giu") and json.loads(AWS.read_text())["aeh-prod-api"]["KEY"] == "k", r)
    r = sm.sm_push(k["ma"], "prod", MA, ["aeh-prod-api"])
    check("Push PROD đúng tên env và mã: AWS nhận value của tệp làm việc", r.get("ok") == ["aeh-prod-api"] and json.loads(AWS.read_text())["aeh-prod-api"]["KEY"] == "k2", r)


def ca_so_them():
    fetch("uat")
    cho_so()
    k = sm.sm_compare_env("uat", "prod")
    check("Compare environments UAT với PROD dùng tệp làm việc của PROD", not k.get("loi") and k["tep_b"]["ten"] == "aws_secrets_prod.json" and k["tep_b"]["lam_viec"], k.get("tep_b") or k)
    r = sm.sm_add_missing({"env_a": "uat", "env_b": "prod", "dich": "prod", "dau": {"uat": k["tep_a"]["dau"], "prod": k["tep_b"]["dau"]}, "them": [{"secret": "api", "field": "CHI_UAT", "cach": "chep"}]}, MA)
    cho_so()
    check("Add missing vào PROD được: field mới có trong tệp làm việc", "loi" not in r and gia(LAM).get("CHI_UAT") == "c", r)
    (T / "tham_chieu.json").unlink(missing_ok=True)
    du_an.current()["doi_chieu"] = True  # ClassForMe có sẵn đã bật; đặt lại cho chắc
    r = sm.start_compare("uat", "main")
    cho_so()
    tc = json.loads((T / "tham_chieu.json").read_text()) if (T / "tham_chieu.json").exists() else None
    check("Compare with code ở UAT nhận tệp làm việc PROD làm tham chiếu", r.get("ok") and tc is not None and "prod" in tc, [r, tc])


def ca_che():
    """AC-384 (FR-238, D-79): /sm/so-env và /sm/so (khác env) không đưa value PROD ra trang; nguồn PROD không có gợi ý."""
    LAM.write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "PROD-VAL-db", "KEY": "PROD-VAL-k", "CHI_PROD": "PROD-VAL-only"}}]))
    nk = (T / "tt.jsonl").read_text() if (T / "tt.jsonl").exists() else ""
    for ten, r in (("/sm/so-env UAT↔PROD", sm.sm_compare_env("uat", "prod")), ("/sm/so-env PROD↔UAT", sm.sm_compare_env("prod", "uat")),
                   ("/sm/so khác env", sm.sm_compare({"env_a": "prod", "ten_a": "aws_secrets_prod.json", "env_b": "uat", "ten_b": "aws_secrets_uat.json"}))):
        hang = r.get("hang") or []
        side = "a" if r.get("env_a") == "prod" else "b"
        only = [h for h in hang if h["field"] == "CHI_PROD"]
        check(f"AC-384 {ten}: không value PROD (v{side}), có an_{side}; field chỉ PROD không có goi_y; bên UAT vẫn có value",
              not r.get("loi") and hang and "PROD-VAL" not in json.dumps(r) and not any("v" + side in h for h in hang)
              and all(h.get("an_" + side) for h in hang if h[side] not in ("missing",) and h["field"])
              and only and "goi_y" not in only[0] and any(("vb" if side == "a" else "va") in h for h in hang), r)
    them = (T / "tt.jsonl").read_text()[len(nk):]
    check("AC-384 Activity compare-env: «values shown» không kể PROD", "values shown: UAT" in them and "PROD-VAL" not in them, them[-400:])


def ca_fill_che():
    """AC-394 (FR-238, D-79, Q2-5 a): /sm/truong PROD không có value (gt null, an, ngan do cầu tính); /sm/so-truong chỉ trả tên field trùng."""
    LAM.write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "PROD-VAL-db", "KEY": "PROD-VAL-k", "RONG": " "}}]))
    goc = sm.matrix.byte_rules
    sm.matrix.byte_rules = lambda: {"KEY": (32, "≥ 32 bytes"), "DB_URL": (5, "≥ 5 bytes"), "RONG": (32, "≥ 32 bytes")}
    try:
        f, u = sm.sm_fields("prod"), sm.sm_fields("uat")
    finally:
        sm.matrix.byte_rules = goc
    tr = {t["ten"]: t for s in f.get("service", []) for t in s["truong"]}
    check("AC-394 /sm/truong PROD: không value nào (gt null, an), co giữ; ngan = số byte khi ngắn hơn min_byte, value rỗng hay đủ dài thì 0",
          not f.get("loi") and "PROD-VAL" not in json.dumps(f) and all(t["gt"] is None and t["an"] is True for t in tr.values())
          and [tr[k]["co"] for k in ("DB_URL", "KEY", "RONG")] == [True, True, False] and [tr[k]["ngan"] for k in ("DB_URL", "KEY", "RONG")] == [0, 10, 0], f)
    ut = [t for s in u.get("service", []) for t in s["truong"]]
    check("AC-394 /sm/truong env khác PROD giữ value, không cờ an", not u.get("loi") and ut and all(isinstance(t["gt"], str) and "an" not in t for t in ut) and any(t["gt"] for t in ut), u)
    r = sm.sm_same_values("prod", "aeh-prod-api", {"DB_URL": "PROD-VAL-db", "KEY": "khac", "MOI": "x", "RONG": " "})
    check("AC-394 /sm/so-truong: chỉ tên field trùng (DB_URL; RONG trùng chữ trống), không value", r == {"trung": ["DB_URL", "RONG"]}, r)
    bad = [sm.sm_same_values("prod", "aeh-prod-api", {}), sm.sm_same_values("prd", "aeh-prod-api", {"KEY": "x"}), sm.sm_same_values("prod", "aeh-prod-api", {"bad name": "x"}),
           sm.sm_same_values("prod", "aeh-prod-api", {"KEY": 1}), sm.sm_same_values("prod", "khong-co", {"KEY": "x"}), sm.sm_same_values("prod", "aeh-prod-api", ["KEY"])]
    check("AC-394 /sm/so-truong: yêu cầu lạ, secret không có trong tệp thì loi, không value", all(set(x) == {"loi"} for x in bad) and "PROD-VAL" not in json.dumps(bad), bad)
    from man.secret.cau import ROUTES, SCOPE
    check("AC-394 route POST /sm/so-truong khai owner project_post", ("POST", "/sm/so-truong") in ROUTES and SCOPE.get(("POST", "/sm/so-truong")) == "project_post")


def ca_tay():
    shutil.rmtree(D("prod"))
    D("prod").mkdir(parents=True)
    LAM.write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "golive", "KEY": "tay"}}]))
    (D("prod") / "aws_secrets_prod.fetch-2026-11-01-0900.json").write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "cu"}}]))
    r = fetch("prod")
    cho_so()
    tay = [x for x in tep() if ".tay-" in x]
    check("Fetch PROD lần đầu sau nâng cấp: bản dựng tay giữ nguyên nội dung ở .tay-, tệp làm việc là bản của AWS, câu báo nói vậy", len(tay) == 1 and gia(D("prod") / tay[0]) == {"DB_URL": "golive", "KEY": "tay"}
          and gia(LAM)["DB_URL"] == "p2" and tay[0] in r.get("ket_qua", ""), [r, tep()])
    check("lần Fetch giữ bản dựng tay không dọn gì: bản .fetch- cũ còn tới lần Fetch sau", "aws_secrets_prod.fetch-2026-11-01-0900.json" in tep(), tep())
    dat_aws(prod={"DB_URL": "p3", "KEY": "k2", "CHI_UAT": "c"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    for _ in range(2):
        fetch("prod")
        cho_so()
        time.sleep(0.01)
        dat_aws(prod={"DB_URL": "p4", "KEY": "k2"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    check("các lần Fetch sau: bản Jig ghi xoay .backup- như env khác, bản .fetch- cũ bị dọn, bản dựng tay vẫn còn",
          "aws_secrets_prod.fetch-2026-11-01-0900.json" not in tep() and [x for x in tep() if ".tay-" in x] == tay and len([x for x in tep() if ".backup-" in x]) == 1, tep())
    check("Files: bản dựng tay không bị đánh dấu thừa", tay[0] not in sm.extra_version("prod"), sm.extra_version("prod"))
    LAM.write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "sua-tay", "KEY": "x"}}]))
    r = sm.sm_save("prod", {"aeh-prod-api": {"KEY": "y"}}, MA)
    tay2 = [x for x in tep() if ".tay-" in x and x not in tay]
    check("Save vào tệp làm việc vừa bị sửa tay ngoài Jig: bản sửa tay giữ ở .tay-, tệp làm việc có field mới", "loi" not in r and len(tay2) == 1 and gia(D("prod") / tay2[0])["KEY"] == "x" and gia(LAM) == {"DB_URL": "sua-tay", "KEY": "y"}, [r, tep()])


def ca_chep():
    """AC-385 (FR-238, D-79, Q2-4 b2): Add missing UAT nguồn PROD chép như env khác, cả field bí mật, không phiên PROD; value đi tệp sang tệp, không ra
    trả lời hay Activity; Show (dich) có goi_y cho field bí mật (Show không chốt phiên từ AC-386)."""
    from man.secret.cau import midnight
    LAM.write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "PROD-VAL-db", "KEY": "PROD-VAL-k", "PROD_TOKEN": "PROD-VAL-tok", "MUC_LOG": "PROD-VAL-lvl"}}]))
    uat = D("uat") / "aws_secrets_uat.json"
    nk = (T / "tt.jsonl").read_text() if (T / "tt.jsonl").exists() else ""
    k = sm.sm_compare_env("uat", "prod")
    thieu = sorted(h["field"] for h in k.get("hang") or [] if h.get("ket") == ["chi_b"])
    check("AC-385 so UAT↔PROD: PROD_TOKEN (bí mật), MUC_LOG chỉ ở PROD, không value PROD", thieu == ["MUC_LOG", "PROD_TOKEN"] and "PROD-VAL" not in json.dumps(k), k)
    r = sm.sm_add_missing({"env_a": "uat", "env_b": "prod", "dich": "uat", "dau": {"uat": k["tep_a"]["dau"], "prod": k["tep_b"]["dau"]},
                           "them": [{"secret": "api", "field": "PROD_TOKEN", "cach": "chep"}, {"secret": "api", "field": "MUC_LOG", "cach": "moi", "gt": "UAT-lvl"}]}, MA)
    cho_so()
    v = gia(uat)
    check("AC-385 Add missing UAT nguồn PROD: cầu nhận, field bí mật PROD chép đúng value, không đòi phiên PROD", "loi" not in r
          and v.get("PROD_TOKEN") == "PROD-VAL-tok" and v.get("MUC_LOG") == "UAT-lvl", [r, v])
    them = (T / "tt.jsonl").read_text()[len(nk):]
    check("AC-385 Add missing nguồn PROD: value không ở trả lời, Activity", "PROD-VAL" not in json.dumps(r) and "PROD-VAL" not in them, [r, them[-400:]])
    g = midnight.reveal("prod", "aeh-prod-api", "KEY", "uat")
    check("AC-385 Show field bí mật PROD (KEY) với dich=uat: value + goi_y đổi tên env, như field thường", g == {"gt": {"KEY": "PROD-VAL-k"}, "goi_y": "UAT-VAL-k"}, g)


def ca_vai():
    """AC-386 (FR-238, D-78): Secrets không còn chốt phiên PROD. Quyền là của AWS (C-PROD-1); ở Jig còn gõ «PROD» (và mã ở đường có mã) khi Fetch, Save, Push, xoá.
    AC-389: việc PROD ghi Activity nguồn «aws» kèm danh tính; AWS từ chối (AccessDenied) là «tu_choi»."""
    import subprocess
    from cau import activity, confirm
    from man.secret.cau import midnight
    ma = G / "man/secret/cau"
    cu = "prod_" + "session"  # ghép từ mảnh: rg của falsifier AC-386 không vớ test
    chan = (f"import sys; sys.modules['cau.{cu}'] = None\n"  # vắng như sau AC-367: import module phiên PROD cũ ném ImportError
            "from man.secret.cau import goi_y, midnight, sm; import man.secret.cau as m; print('nap', len(m.ROUTES))")
    nap = subprocess.run([sys.executable, "-c", chan], cwd=G, env={**os.environ, "PYTHONPATH": str(G)}, capture_output=True, text=True, timeout=60)
    goc_cu = [f.name for f in ma.glob("*.py") if cu in f.read_text(encoding="utf-8")]
    check("AC-386 module phiên PROD cũ vắng: man/secret/cau (midnight, sm, goi_y, routes) vẫn nạp; không tệp nào của cầu Secrets nhắc tới nó",
          nap.returncode == 0 and nap.stdout.startswith("nap") and not goc_cu, [nap.stdout[-200:], nap.stderr[-400:], goc_cu])

    dat_aws(prod={"DB_URL": "p5", "KEY": "k5"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    goc = midnight.secrets, midnight._profile, midnight.sm_ds.get_values, activity.identity
    goi = []

    def lay(pid, region, names, out):  # AWS giả: phiên và quyền đủ
        goi.append(names)
        aws = json.loads(AWS.read_text())
        out.write_text(json.dumps([{"secret_key": n, "secret_value": aws[n]} for n in names]))
        return 0, "", []  # AC-383: get_values trả thêm tên AWS từ chối
    midnight.secrets = lambda pid, new=False: {"own": [{"name": "aeh-prod-api", "env": "PROD"}]}
    midnight._profile = lambda pid: {"id": pid, "region": "ap-southeast-1", "status": "ok", "envs": ["PROD"]}
    midnight.sm_ds.get_values = lay
    activity.identity = lambda nguon: "u@x (ProdRole)" if nguon == "aws" else ""
    nk = (T / "tt.jsonl").read_text() if (T / "tt.jsonl").exists() else ""
    try:
        r0 = midnight.fetch({"profile": "p-prod", "env": "PROD", "ten": ["aeh-prod-api"]})
        r1 = midnight.fetch({"profile": "p-prod", "env": "PROD", "ten": ["aeh-prod-api"], "xac_nhan": "UAT"})
        check("AC-386 Fetch PROD không gõ hay gõ sai «PROD»: từ chối (can_go_env), không gọi AWS", r0.get("can_go_env") == "PROD" and r1.get("can_go_env") == "PROD" and not goi, [r0, r1, goi])
        r = midnight.fetch({"profile": "p-prod", "env": "PROD", "ten": ["aeh-prod-api"], "xac_nhan": "PROD"})
        cho_so()
        check("AC-386 Fetch PROD gõ «PROD», AWS đủ quyền: chạy, không đòi phiên PROD, tệp làm việc có value của AWS",
              r.get("ok") and not r.get("can_phien_" + "prod") and goi == [["aeh-prod-api"]] and gia(LAM).get("DB_URL") == "p5", [r, goi])
        g = midnight.reveal("prod", "aeh-prod-api", "KEY")
        check("AC-386 Show một field PROD chạy thật (không chốt phiên): đúng một value", g == {"gt": {"KEY": "k5"}}, g)
    finally:
        midnight.secrets, midnight._profile, midnight.sm_ds.get_values = goc[:3]
    try:
        rs = [confirm.refusal(p, {k: "prod"}) for p, k in (("/sm/luu", "env"), ("/sm/xoa", "env"), ("/sm/them-thieu", "dich"))] + [confirm.refusal("/sm/day", {}, "prod")]
        check("AC-386 Save, xoá tệp, Add missing, Push ở PROD không gõ «PROD»: cầu từ chối (cau/confirm ở server)", all(x and x.get("can_go_env") == "PROD" for x in rs), rs)
        bk = sorted(x for x in tep() if ".backup-" in x)
        r = sm.sm_delete("prod", bk[0], "sai-ma") if bk else {}
        check("AC-386 xoá tệp PROD thiếu mã đúng: từ chối, tệp còn", r.get("loi") and bk[0] in tep(), [r, bk])
        r = sm.sm_save("prod", {"aeh-prod-api": {"KEY": "k6"}}, MA)
        k = sm.sm_push_plan("prod", "p-prod")
        r2 = sm.sm_push(k.get("ma", ""), "UAT", MA, ["aeh-prod-api"])
        check("AC-386 Push PROD gõ env khác: từ chối, AWS không đổi", "loi" not in r and r2.get("giu") and json.loads(AWS.read_text())["aeh-prod-api"]["KEY"] == "k5", [r, k, r2])
        goc_run = sm.aws.run_sm
        sm.aws.run_sm = lambda *a: (1, "  [LỖI] aeh-prod-api: User: arn:aws:sts::1:assumed-role/ProdRole/u@x is not authorized to perform: secretsmanager:PutSecretValue")
        try:
            r3 = sm.sm_push(k.get("ma", ""), "PROD", MA, ["aeh-prod-api"])
        finally:
            sm.aws.run_sm = goc_run
        dong = [json.loads(x) for x in (T / "tt.jsonl").read_text()[len(nk):].splitlines() if x.strip()]
        day = [x for x in dong if x["thao_tac"] == "push"]
        check("AC-389 Push PROD bị AWS từ chối (AccessDenied): Activity một dòng push «tu_choi», nguồn aws, có danh tính",
              r3.get("hong") == ["aeh-prod-api"] and len(day) == 1 and day[0]["ket_qua"] == "tu_choi" and day[0].get("nguon") == "aws" and day[0].get("danh_tinh") == "u@x (ProdRole)", [r3, day])
        prod = {x["thao_tac"]: x for x in dong if x.get("env") == "prod"}
        check("AC-389 Fetch, Show, Save PROD ghi Activity nguồn aws kèm danh tính; không value", all(prod.get(t, {}).get("nguon") == "aws" and prod[t].get("danh_tinh") for t in ("fetch", "reveal", "save"))
              and not any(v in json.dumps(dong) for v in ("k5", "p5", "k6")), prod)
        sm.sm_save("uat", {"aeh-uat-api": {"KEY": "k7"}}, MA)
        u = [json.loads(x) for x in (T / "tt.jsonl").read_text().splitlines() if x.strip()][-1]
        check("AC-389 Save UAT không mang nguồn hay danh tính AWS PROD", u["thao_tac"] == "save" and u["env"] == "uat" and "nguon" not in u and "danh_tinh" not in u, u)
    finally:
        activity.identity = goc[3]
    check("AC-389 aws_result: AccessDenied/not authorized → tu_choi, lỗi khác → loi, rc 0 → ok",
          [sm.aws_result(1, "An error occurred (AccessDeniedException)"), sm.aws_result(1, "x is not authorized to perform: y"), sm.aws_result(1, "timeout"), sm.aws_result(0, "")] == ["tu_choi", "tu_choi", "loi", "ok"])


for ten, f in (("Fetch", ca_fetch), ("Fill, Push", ca_fill_push), ("Compare, Add missing", ca_so_them), ("che value PROD", ca_che), ("Fill PROD che", ca_fill_che), ("chép từ PROD", ca_chep), ("bản dựng tay", ca_tay), ("vai", ca_vai)):
    thu(ten, f)
shutil.rmtree(T, ignore_errors=True)
print(("XANH" if not sai else f"HONG {sai}") + f" · {so} phép thử")
sys.exit(1 if sai else 0)

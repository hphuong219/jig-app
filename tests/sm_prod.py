#!/usr/bin/env python3
"""sm_prod.py — quyết định 26/11 (Phương): «làm cho PROD cũng dùng được». Fetch PROD ghi tệp làm việc aws_secrets_prod.json như env khác;
Fill, Push, Add missing, Compare dùng được ở PROD; bản dựng tay cho golive (lý do cũ của bản .fetch-) được giữ (man/secret/cau/tep_tay.py); mọi chốt PROD còn nguyên.

    python3 tests/sm_prod.py

Không gọi AWS: skill aws_sm.py giả giữ «AWS» ở một tệp JSON trong thư mục tạm. HOME, DEVOPS_TOOL_HOME, CAU_MA_TEP ở thư mục tạm. Value là giả.
Chạy được trên cây 1.17 (b99a7f1) để thấy đỏ trước: chỉ gọi các hàm có từ bản đó.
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
elif A[0] == "upload" and "--execute" not in A:
    tep = json.load(open(g("--file"))); os.makedirs("plans", exist_ok=True)
    it = [{{"secret_key": e["secret_key"], "status": "UPDATE" if aws.get(e["secret_key"]) != e["secret_value"] else "SAME", "detail": "~" + ",".join(sorted(f for f in e["secret_value"] if (aws.get(e["secret_key"]) or {{}}).get(f) != e["secret_value"][f]))}} for e in tep]
    json.dump({{"file": os.path.abspath(g("--file")), "profile": g("--profile"), "account": "acc", "file_sha256": "x", "items": it}}, open("plans/upload_plan.json", "w"))
elif A[0] == "upload":
    k = json.load(open(g("--plan"))); tep = {{e["secret_key"]: e["secret_value"] for e in json.load(open(k["file"]))}}
    for i in k["items"]:
        if i["status"] == "UPDATE": aws[i["secret_key"]] = tep[i["secret_key"]]; print("[OK] " + i["secret_key"])
    json.dump(aws, open(AWS, "w"))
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
from cau import codes, config, prod_session  # noqa: E402
from man.secret.cau import sm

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


def fetch(env: str, ma: str = MA) -> dict:
    sm.sm_measure(env)
    k = sm.sm_plan(env, "p-" + env)
    return sm.sm_fetch(k["ma"], env, [], ma)


def cho_so() -> None:
    het = time.time() + 10
    while sm.compare_lock.locked() and time.time() < het:
        time.sleep(0.05)


tep = lambda: sorted(p.name for p in D("prod").glob("aws_secrets_*.json"))
gia = lambda p: json.loads(p.read_text())[0]["secret_value"]


def ca_fetch():
    dat_aws(prod={"DB_URL": "p1", "KEY": "k"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    k = sm.sm_plan("prod", "p-prod") if sm.sm_measure("prod") else None
    check("Fetch PROD: danh sách nói ghi tệp làm việc aws_secrets_prod.json, vẫn cảnh báo PROD ra đĩa", k and k["dich"].endswith("/prod/aws_secrets_prod.json") and "PROD" in k["chu_y"], k)
    r = sm.sm_fetch(k["ma"], "prod", [], "sai-ma")
    check("Fetch PROD sai mã: từ chối, không ghi tệp nào", r.get("giu") and "loi" in r and tep() == [], [r, tep()])
    r = sm.sm_fetch(k["ma"], "PRD", [], MA)  # M-SM7: gõ chữ hoa «PROD» là đúng (cầu so không phân biệt hoa thường); tên sai thật thì từ chối
    check("Fetch PROD gõ sai tên env: từ chối, không ghi", "loi" in r and tep() == [], [r, tep()])
    r = fetch("prod")
    cho_so()
    check("Fetch PROD đúng mã: ghi aws_secrets_prod.json, quyền 600, đúng value của AWS", "loi" not in r and tep() == ["aws_secrets_prod.json"] and stat.S_IMODE(LAM.stat().st_mode) == 0o600 and gia(LAM) == {"DB_URL": "p1", "KEY": "k"}, [r, tep()])
    r = fetch("prod")
    cho_so()
    check("Fetch PROD lần nữa khi AWS không đổi: không xoay, không có back-up", "unchanged" in r.get("ket_qua", "") and tep() == ["aws_secrets_prod.json"], [r, tep()])
    dat_aws(prod={"DB_URL": "p2", "KEY": "k"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    r = fetch("prod")
    cho_so()
    bk = [x for x in tep() if ".backup-" in x]
    check("AWS đổi: tệp cũ thành .backup-, tệp làm việc là bản mới", len(bk) == 1 and gia(LAM)["DB_URL"] == "p2" and gia(D("prod") / bk[0])["DB_URL"] == "p1", [r, tep()])


def ca_fill_push():
    f = sm.sm_fields("prod")
    ten = sorted(t["ten"] for s in f.get("service", []) for t in s["truong"])
    check("Fill secrets PROD thấy field của tệp làm việc", not f.get("loi") and ten == ["DB_URL", "KEY"], f)
    r = sm.sm_save("prod", {"aeh-prod-api": {"KEY": "k2"}}, MA)
    check("Fill PROD lưu được (mã xác nhận), vào tệp làm việc", "loi" not in r and gia(LAM)["KEY"] == "k2", r)
    k = sm.sm_push_plan("prod", "p-prod")
    check("Push PROD dry-run thấy khác biệt với AWS", not k.get("loi") and [(m["key"], m["ghi"], m["doi"]) for m in k["muc"]] == [("aeh-prod-api", True, ["KEY"])], k)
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
    k = sm.sm_plan("prod", "p-prod") if sm.sm_measure("prod") else None
    check("bản dựng tay có sẵn: danh sách Fetch nói sẽ giữ nó riêng", k and "not written by Jig" in k.get("chu_y", ""), k)
    r = fetch("prod")
    cho_so()
    tay = [x for x in tep() if ".tay-" in x]
    check("Fetch PROD lần đầu sau nâng cấp: bản dựng tay giữ nguyên nội dung ở .tay-, tệp làm việc là bản của AWS, câu báo nói vậy", len(tay) == 1 and gia(D("prod") / tay[0]) == {"DB_URL": "golive", "KEY": "tay"}
          and gia(LAM)["DB_URL"] == "p2" and tay[0] in r.get("ket_qua", ""), [r, tep()])
    check("bản .fetch- cũ theo luật dọn hiện có (bản cũ cũng dọn khi Fetch PROD), bản dựng tay không bị dọn", "aws_secrets_prod.fetch-2026-11-01-0900.json" not in tep() and len(tay) == 1, tep())
    dat_aws(prod={"DB_URL": "p3", "KEY": "k2", "CHI_UAT": "c"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    for _ in range(2):
        fetch("prod")
        cho_so()
        time.sleep(0.01)
        dat_aws(prod={"DB_URL": "p4", "KEY": "k2"}, uat={"DB_URL": "u1", "KEY": "k", "CHI_UAT": "c"})
    check("các lần Fetch sau: bản Jig ghi xoay .backup- như env khác, bản dựng tay vẫn còn", [x for x in tep() if ".tay-" in x] == tay and len([x for x in tep() if ".backup-" in x]) == 1, tep())
    check("Files: bản dựng tay không bị đánh dấu thừa", tay[0] not in sm.extra_version("prod"), sm.extra_version("prod"))
    LAM.write_text(json.dumps([{"secret_key": "aeh-prod-api", "secret_value": {"DB_URL": "sua-tay", "KEY": "x"}}]))
    r = sm.sm_save("prod", {"aeh-prod-api": {"KEY": "y"}}, MA)
    tay2 = [x for x in tep() if ".tay-" in x and x not in tay]
    check("Save vào tệp làm việc vừa bị sửa tay ngoài Jig: bản sửa tay giữ ở .tay-, tệp làm việc có field mới", "loi" not in r and len(tay2) == 1 and gia(D("prod") / tay2[0])["KEY"] == "x" and gia(LAM) == {"DB_URL": "sua-tay", "KEY": "y"}, [r, tep()])


def ca_chep():
    """AC-385 (FR-238, D-79, Q2-4 b2): Add missing UAT nguồn PROD chép như env khác, cả field bí mật, không phiên PROD; value đi tệp sang tệp, không ra
    trả lời hay Activity; Show (dich) có goi_y cho field bí mật. prod_session.gate trước reveal còn tới AC-386 nên chỉ thay tạm ở bước Show."""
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
    check("AC-385 Add missing UAT nguồn PROD: cầu nhận, field bí mật PROD chép đúng value, không đòi phiên PROD", "loi" not in r and not r.get("can_phien_prod")
          and v.get("PROD_TOKEN") == "PROD-VAL-tok" and v.get("MUC_LOG") == "UAT-lvl", [r, v])
    them = (T / "tt.jsonl").read_text()[len(nk):]
    check("AC-385 Add missing nguồn PROD: value không ở trả lời, Activity", "PROD-VAL" not in json.dumps(r) and "PROD-VAL" not in them, [r, them[-400:]])
    goc = prod_session.gate
    prod_session.gate = lambda env: None  # AC-386 mới gỡ chốt phiên ở reveal
    try:
        g = midnight.reveal("prod", "aeh-prod-api", "KEY", "uat")
    finally:
        prod_session.gate = goc
    check("AC-385 Show field bí mật PROD (KEY) với dich=uat: value + goi_y đổi tên env, như field thường", g == {"gt": {"KEY": "PROD-VAL-k"}, "goi_y": "UAT-VAL-k"}, g)


def ca_vai():
    # FR-173 (Midnight): không còn vai Developer, Release approver (khoá PROD, Secrets chỉ đọc); ghi PROD cần phiên PROD, như DevOps của 1.22
    ke = {"env": "prod", "het": time.time() + 60, "khoa": {"aeh-prod-api"}, "account": "acc"}
    sm.push_plans["kh-dev"] = ke
    r = [prod_session.refuse_write(p, {"env": "prod", "dich": "prod"}) for p in ("/sm/lap", "/sm/day-lap", "/sm/luu", "/sm/them-thieu")] + [prod_session.refuse_write("/sm/day", {}, "prod")]
    check("không có phiên PROD: lập Fetch, so để đẩy, lưu, thêm field, đẩy ở PROD đều phải đăng nhập PROD riêng (FR-101, FR-173)", all(x and x.get("can_phien_prod") for x in r), r)
    check("Secrets không còn chỉ đọc theo vai: ghi env thấp không bị chốt", prod_session.refuse_write("/sm/luu", {"env": "uat"}) is None)
    sm.push_plans.pop("kh-dev", None)


for ten, f in (("Fetch", ca_fetch), ("Fill, Push", ca_fill_push), ("Compare, Add missing", ca_so_them), ("che value PROD", ca_che), ("Fill PROD che", ca_fill_che), ("chép từ PROD", ca_chep), ("bản dựng tay", ca_tay), ("vai", ca_vai)):
    thu(ten, f)
shutil.rmtree(T, ignore_errors=True)
print(("XANH" if not sai else f"HONG {sai}") + f" · {so} phép thử")
sys.exit(1 if sai else 0)

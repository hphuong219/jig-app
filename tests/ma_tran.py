#!/usr/bin/env python3
"""ma_tran.py — FR-103: ma trận kiểm env (/sm/ma-tran) gom kết quả Compare with code mới nhất của từng env. FR-98: Ignore with reason.

    python3 tests/ma_tran.py

Không gọi AWS, GitLab, Jenkins: HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm; kết quả so ghi tay theo khuôn của doi_chieu_env.py, value giả.
"""
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-ma-tran-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"),
                  CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_PY=str(T / "khong-co.py"))
(T / "goc").mkdir()
from cau import config  # noqa: E402
from man.secret.cau import matrix, sm

assert str(sm.COMPARE_DIR).startswith(str(T)), "COMPARE_DIR phải ở thư mục thử"
sai = 0


def check(ten: str, ok: bool, them: str = "") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + "FR-103 " + ten + (" " + them if them and not ok else ""))
    sai += not ok


def ghi(env: str, mode: str, luc: str, dich: dict, nguon: dict | None = None, vang: list | None = None) -> None:
    sm.COMPARE_DIR.mkdir(parents=True, exist_ok=True)
    nguon = nguon or {r: {"ref": "main", "sha": "abc1234"} for r in dich}
    (sm.COMPARE_DIR / f"{env}.{mode}.json").write_text(json.dumps({"env": env, "luc": luc, "che_do": mode, "nguon": nguon, "dich": dich, "vang_key": vang or [], "kiem_cheo": []}), encoding="utf-8")


try:
    e0, e1 = config.SM_ENV[0], config.SM_ENV[1]
    ghi(e0, "build", "2026-11-23 09:00", {"order-svc": {"bat_buoc_thieu": ["ORD_DB_URL"], "khong_mac_dinh": ["ORD_REGION"], "mac_dinh": ["X = 1"]}, "identity-svc": {"mac_dinh": ["Y = 2"], "thua": ["OLD"]}})
    ghi(e0, "main", "2026-11-22 09:00", {"order-svc": {}})  # cũ hơn: không dùng
    ghi(e1, "main", "2026-11-23 10:00", {"order-svc": {"khong_mac_dinh": ["ORD_REGION"]}},
        nguon={"order-svc": {"ref": "main"}, "pay-svc": {"loi": "404"}})
    k = matrix.matrix()
    rows = {h["service"]: h["o"] for h in k["hang"]}
    check("cột là mọi env của Secrets, hàng là service đã so", k["env"] == list(config.SM_ENV) and sorted(rows) == ["identity-svc", "order-svc", "pay-svc"], json.dumps(k)[:300])
    check("mỗi env lấy kết quả so mới nhất (build 23/11 thắng main 22/11)", k["luc"][e0] == {"luc": "2026-11-23 09:00", "che_do": "build"} and k["luc"][e1]["che_do"] == "main")
    o = rows["order-svc"][e0]
    check("ô có lỗi phải sửa: tt loi, đếm fix và review riêng", o["tt"] == "loi" and o["loi"] == 1 and o["xem"] == 1, json.dumps(o))
    check("mỗi phát hiện ghi nhóm và tên biến, không có value", o["ds"] == [{"nhom": "bat_buoc_thieu", "bien": "ORD_DB_URL", "chi_tiet": ""}, {"nhom": "khong_mac_dinh", "bien": "ORD_REGION", "chi_tiet": ""}], json.dumps(o["ds"]))
    check("service chỉ có mặc định và biến thừa là ✓", rows["identity-svc"][e0]["tt"] == "ok")
    check("chỉ cần xem là ⚠", rows["order-svc"][e1]["tt"] == "vua" and rows["order-svc"][e1]["xem"] == 1)
    check("không kéo được mã là ❌ kèm lý do", rows["pay-svc"][e1]["tt"] == "loi" and rows["pay-svc"][e1]["ds"][0]["chu"] == "Could not pull code")
    check("env chưa so thì không có ô (trang ghi —)", e1 not in rows["identity-svc"] and all(e not in k["luc"] for e in config.SM_ENV[2:]))
    secret = json.dumps(k)
    check("không lọt value: chỉ có tên biến", "postgres" not in secret and "X = 1" not in secret and "OLD" not in secret)

    # FR-98: Ignore with reason
    def ok98(ten, dung, them=""):
        global sai
        print(("ok   " if dung else "HONG ") + "FR-98 " + ten + (" " + them if them and not dung else ""))
        sai += not dung
    ok98("lý do rỗng thì không ghi, giữ hộp", matrix.ignore_add({"bien": "ORD_DB_URL", "service": "order-svc", "env": e0, "ly_do": " "}) == {"loi": "Write why this finding can be ignored.", "giu": True})
    ok98("tên lạ hay env lạ thì từ chối", "loi" in matrix.ignore_add({"bien": "../x", "service": "order-svc", "env": e0, "ly_do": "abc"}) and "loi" in matrix.ignore_add({"bien": "A", "service": "s", "env": "nope", "ly_do": "abc"}))
    r = matrix.ignore_add({"bien": "ORD_DB_URL", "service": "order-svc", "env": e0, "ly_do": "Set by the platform team at deploy time"})
    f = config.ROOT / ".jig" / "ignore.json"
    luat = json.loads(f.read_text(encoding="utf-8"))["bo_qua"] if f.is_file() else []
    ok98("ghi một dòng {biến, service, env, lý do, người, ngày} vào .jig/ignore.json của repo devops", r.get("ok") and len(luat) == 1 and set(luat[0]) == {"bien", "service", "env", "ly_do", "nguoi", "ngay"} and luat[0]["bien"] == "ORD_DB_URL", json.dumps([r, luat]))
    matrix.ignore_add({"bien": "ORD_DB_URL", "service": "order-svc", "env": e0, "ly_do": "Injected by the deploy pipeline"})
    luat = json.loads(f.read_text(encoding="utf-8"))["bo_qua"]
    ok98("bỏ qua lại cùng biến thì thay dòng cũ, không nhân đôi", len(luat) == 1 and luat[0]["ly_do"] == "Injected by the deploy pipeline")
    o = {h["service"]: h["o"] for h in matrix.matrix()["hang"]}["order-svc"][e0]
    ok98("ma trận: phát hiện đã bỏ qua không tính vào ❌, hiện ở bo_qua kèm lý do", o["tt"] == "vua" and o["loi"] == 0 and o["bo_qua"][0]["bien"] == "ORD_DB_URL" and o["bo_qua"][0]["ly_do"] == "Injected by the deploy pipeline", json.dumps(o))
    v = sm.view_compare(e0, "build")["ket_qua"]["dich"]["order-svc"]
    ok98("Compare with code: biến rời nhóm Must fix sang Ignored", v.get("bat_buoc_thieu") == [] and v["bo_qua"][0]["nhom"] == "bat_buoc_thieu", json.dumps(v))
    ok98("luật của env này không áp sang env khác", {h["service"]: h["o"] for h in matrix.matrix()["hang"]}["order-svc"][e1]["xem"] == 1)
    ok98("Fill secrets vẫn đọc kết quả gốc (gợi ý điền không mất)", "ORD_DB_URL" in sm.fill_compare(e0)["dich"]["order-svc"]["bat_buoc_thieu"])
    nk = (T / "tt.jsonl").read_text(encoding="utf-8") if (T / "tt.jsonl").is_file() else ""
    ok98("nhật ký thao tác ghi ignore, chỉ tên", '"thao_tac": "ignore"' in nk and "ORD_DB_URL" in nk, nk[-300:])

    # FR-103 vòng 3 (PRD 3b): năm trạng thái, trạng thái sau ghi, tệp:dòng, luật độ dài
    import time
    from cau import runner
    e2 = config.SM_ENV[2] if len(config.SM_ENV) > 2 else e1
    ghi(e2, "main", "2026-11-23 11:00", {"identity-account": {"gia_tri_sai": ["IDN_OTP_HMAC_KEY — ≥ 32 bytes (identity-account/application/bam_otp.go) (currently 24 bytes)"]},
                                         "notification": {"nguon_ngoai": ["PAY_WEBHOOK_SECRET"], "mac_dinh": ["X = 1"]},
                                         "order-fulfilment": {"gia_tri_sai": ["R2_AUTO_CREATE_BUCKET=true is FORBIDDEN when APP_ENV=sit (file-asset fails to start)"], "bat_buoc_thieu": ["ORD_A"]}},
        nguon={"identity-account": {"ref": "main", "sha": "abc1234"}, "notification": {"ref": "main", "sha": "abc1234"}, "order-fulfilment": {"ref": "main", "sha": "abc1234"}})
    rows = {h["service"]: h["o"] for h in matrix.matrix()["hang"]}
    c = rows["identity-account"][e2]
    check("⛔ chỉ sai luật: tt luat, tên biến và luật tách riêng, có ref/sha", c["tt"] == "luat" and c["luat"] == 1 and c["ds"][0]["bien"] == "IDN_OTP_HMAC_KEY" and c["ds"][0]["chi_tiet"].startswith("≥ 32 bytes") and c["sha"] == "abc1234", json.dumps(c))
    check("❌ khi có thiếu kèm sai luật; tên biến lấy trước dấu =", rows["order-fulfilment"][e2]["tt"] == "loi" and rows["order-fulfilment"][e2]["ds"][1]["bien"] == "R2_AUTO_CREATE_BUCKET", json.dumps(rows["order-fulfilment"][e2]))
    check("◌ không có lỗi mà có biến cấp ngoài tệp, mã không có luật", rows["notification"][e2]["tt"] == "chua_kiem" and rows["notification"][e2]["chua_kiem"] == ["PAY_WEBHOOK_SECRET"])
    matrix.note_saved(e2, {"notification": ["NOTI_A"], "identity-account": ["IDN_OTP_HMAC_KEY"]})
    matrix.note_saved(e2, {"notification": ["NOTI_B", "NOTI_A"]})
    k = matrix.matrix()
    check("Save ghi field chưa push theo service (badge và ô fixed in Mac file)", k["chua_day"][e2] == {"notification": ["NOTI_A", "NOTI_B"], "identity-account": ["IDN_OTP_HMAC_KEY"]} and {h["service"]: h["o"] for h in k["hang"]}["notification"][e2]["chua_day"] == ["NOTI_A", "NOTI_B"], json.dumps(k["chua_day"]))
    runner.memory[runner.counter_lock("bang")] = (time.time() + 30, {"bang": {"identity-account": {e2.upper(): {"so": 798, "kq": "SUCCESS"}}}})
    matrix.note_pushed(e2, ["identity-account"])
    o2 = {h["service"]: h["o"] for h in matrix.matrix()["hang"]}["identity-account"][e2]
    check("Push xoá chưa push của service, ghi mốc build đang chạy (⏳ deploy to load)", "chua_day" not in o2 and o2["day"]["so"] == 798 and "nap" not in o2["day"], json.dumps(o2))
    runner.memory[runner.counter_lock("bang")] = (time.time() + 30, {"bang": {"identity-account": {e2.upper(): {"so": 801}}}})
    o2 = {h["service"]: h["o"] for h in matrix.matrix()["hang"]}["identity-account"][e2]
    check("build mới hơn mốc push = đã deploy: loaded since #801", o2["day"].get("nap") == 801, json.dumps(o2))
    matrix.note_fetched(e2)
    st = matrix.state_read()
    check("Fetch xoá chưa push của env và ghi giờ fetch", e2 not in st["chua_day"] and st["fetch"][e2][:4] == time.strftime("%Y"))
    check("không lọt value vào tệp trạng thái", "GIA" not in matrix.state_file().read_text(encoding="utf-8"))
    rules = matrix.byte_rules()
    check("luật độ dài từ kiem_env: IDN_OTP_HMAC_KEY ≥ 32 bytes", rules.get("IDN_OTP_HMAC_KEY", (0,))[0] == 32 and "bam_otp.go" in rules["IDN_OTP_HMAC_KEY"][1], json.dumps(rules))
    # /sm/vi-tri: quét mã đã kéo về (khuôn srcroot/) ra tệp:dòng trong repo service, kèm link GitLab blob đúng commit
    src = T / "nguon" / "identity-account@abc1234" / "srcroot/boundaries/identity-account/application"
    src.mkdir(parents=True)
    (src / "bam_otp.go").write_text('package app\n\n// IDN_OTP_HMAC_KEY in a comment\nvar k = os.Getenv("IDN_OTP_HMAC_KEY")\n', encoding="utf-8")
    os.environ["CAU_NGUON"] = str(T / "nguon")
    v = matrix.locate(e2, "identity-account")
    loc = v["vi_tri"].get("IDN_OTP_HMAC_KEY") or [{}]
    check("tệp:dòng theo đường trong repo, bỏ dòng chú thích", loc[0].get("tep") == "application/bam_otp.go" and loc[0].get("dong") == 4, json.dumps(v))
    check("link GitLab blob đúng commit và dòng", loc[0].get("url", "").endswith("/identity-account/-/blob/abc1234/application/bam_otp.go#L4"), loc[0].get("url", ""))
    check("chưa có mã đã kéo hay tên lạ thì rỗng, không lỗi", matrix.locate(e2, "notification")["vi_tri"] == {} and matrix.locate(e2, "../x")["vi_tri"] == {})

    # sm: Fetch PROD hỏi mã; tệp back-up tên tiếng Anh, tên cũ vẫn xoá được
    def ok3(ten, dung, them=""):
        global sai
        print(("ok   " if dung else "HONG ") + "PRD-3b " + ten + (" " + them if them and not dung else ""))
        sai += not dung
    sm.sm_plans["P1"] = {"env": "prod", "tep": "x", "khoa": {"k"}, "account": "1", "het": time.time() + 60}
    r = sm.sm_fetch("P1", "prod", [], "")
    ok3("Fetch PROD không có mã thì từ chối, giữ danh sách để gõ lại", r.get("giu") and "P1" in sm.sm_plans, json.dumps(r))
    r = sm.sm_fetch("P1", "uat", [], "")
    ok3("gõ sai tên env thì danh sách hết hạn như cũ", "does not match" in r.get("loi", "") and "P1" not in sm.sm_plans, json.dumps(r))
    ok3("tên back-up .backup-; .truoc- cũ vẫn nhận ra để dọn", all(sm.DELETABLE_FILE.match(f"aws_secrets_uat.{x}-2026-11-23-1015.json") for x in ("backup", "truoc", "fetch")))
    # AC-617 (FR-240): Fetch cũ ghi Activity kèm nguon và kết quả theo aws_result (AccessDenied PROD = tu_choi, lỗi khác = loi, env thấp không nguon)
    import du_an
    from cau import activity, codes
    from nguon.aws import client as aws617
    run617 = aws617.run_sm
    codes.save_code("ma-thu-617")

    def fetch617(env: str, rc: int, text: str) -> dict:
        def fake(*a, **kw):
            if a[0] == "match":
                Path(a[a.index("--out") + 1] if "--out" in a else "x").parent.mkdir(parents=True, exist_ok=True)
                return 0, ""
            return rc, text
        aws617.run_sm = fake
        pf = T / "plans617" / env / "fetch_plan.json"
        pf.parent.mkdir(parents=True, exist_ok=True)
        txt = json.dumps({"env": env, "profile": "p", "account": "1", "items": [{"secret_key": "a/k1", "service": "s"}, {"secret_key": "a/k2", "service": "s"}]})
        pf.write_text(txt, encoding="utf-8")
        sm.sm_plans["Q617"] = {"env": env, "tep": str(pf), "chu": txt, "khoa": {"a/k1", "a/k2"}, "account": "1", "het": time.time() + 60}
        n = len(activity.read_actions({}))
        with du_an.scope_selected():
            sm.sm_fetch("Q617", env, ["a/k2"], "ma-thu-617")
        ds = activity.read_actions({})
        return ds[0] if len(ds) > n else {}
    try:
        a = fetch617("prod", 1, "An error occurred (AccessDenied) when calling GetSecretValue")
        check("AC-617 PROD AccessDenied: ket_qua tu_choi, nguon aws", a.get("thao_tac") == "fetch" and a.get("ket_qua") == "tu_choi" and a.get("nguon") == "aws", json.dumps(a))
        b = fetch617("prod", 1, "Timeout talking to AWS")
        check("AC-617 PROD lỗi khác: ket_qua loi (không tu_choi), nguon aws", b.get("ket_qua") == "loi" and b.get("nguon") == "aws", json.dumps(b))
        c = fetch617(config.SM_ENV[0], 1, "An error occurred (AccessDenied)")
        check("AC-617 env thấp: không có nguon", c.get("thao_tac") == "fetch" and not c.get("nguon"), json.dumps(c))
    finally:
        aws617.run_sm = run617
finally:
    shutil.rmtree(T, ignore_errors=True)
sys.exit(1 if sai else 0)

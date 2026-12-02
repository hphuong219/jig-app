#!/usr/bin/env python3
"""sm_dien.py — AC-190 (FR-92): Fill secrets báo field mã đọc không có mặc định; kết quả Compare with code lưu riêng theo chế độ.

    python3 tests/sm_dien.py AC-190

Không gọi AWS, GitLab, Jenkins: HOME, DEVOPS_TOOL_HOME, CAU_MA_TEP trỏ vào thư mục tạm (config.ROOT và COMPARE_DIR theo đó),
script đối chiếu là bản giả (CAU_DOI_CHIEU_PY) ghi kết quả theo đúng khuôn của doi_chieu_env.py. Value trong tệp secret là giả.
"""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(os.environ.get("JIG_GOC") or Path(__file__).resolve().parent.parent)  # JIG_GOC: chạy cùng phép thử trên cây khác (vd 1.17) để thấy đỏ trước khi sửa
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-dien-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
GIA = T / "doi_chieu_gia.py"
GIA.write_text(  # đọc yêu cầu từ stdin như doi_chieu_env.py, ghi kết quả có che_do và luc; GIA_LOI thì thoát lỗi
    "import json,os,sys\n"
    "v=json.load(sys.stdin)\n"
    "if os.environ.get('GIA_LOI'):\n    print('gia loi',file=sys.stderr);sys.exit(2)\n"
    "d={'order-fulfilment':{'khong_mac_dinh':[os.environ.get('GIA_FIELD','ORD_PII_ENCRYPTION_KEY')]}}\n"
    "open(v['ra'],'w').write(json.dumps({'env':v['env'],'tep':os.path.basename(v['tep']),'luc':os.environ['GIA_LUC'],'che_do':v['che_do'],"
    "'nguon':{'order-fulfilment':{'ref':'main','sha':'abc1234','luc':'2026-11-17','doi_ref':False}},'dich':d,'vang_key':[],'kiem_cheo':[]}))\n",
    encoding="utf-8")
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"),
                  CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_DOI_CHIEU_PY=str(GIA), CAU_AWS_PY=str(T / "khong-co.py"))
(T / "goc").mkdir()
from cau import config  # noqa: E402
from man.secret.cau import sm

assert str(config.ROOT).startswith(str(T)) and str(sm.COMPARE_DIR).startswith(str(T)), "config.ROOT và COMPARE_DIR phải ở thư mục thử"
getattr(sm.du_an, 'pin', lambda: None)()  # gọi thẳng Đường ghi: trong phạm vi như yêu cầu thật (FR-133)
sm.compare_ref = lambda env, mode: {"order-fulfilment": ["main"]}  # build không đọc Jenkins thật


def secret_file(env: str, value: dict) -> Path:
    d = config.ROOT / "resources" / sm.du_an.tag() / env
    d.mkdir(parents=True, exist_ok=True)
    p = d / f"aws_secrets_{env}.json"
    p.write_text(json.dumps([{"secret_key": f"aeh-{env}-order-fulfilment", "secret_value": value}]), encoding="utf-8")
    return p


def compare(env: str, mode: str, luc: str, loi: bool = False, field: str = "ORD_PII_ENCRYPTION_KEY") -> None:
    os.environ["GIA_LUC"], os.environ["GIA_FIELD"] = luc, field
    os.environ.pop("GIA_LOI", None)
    if loi:
        os.environ["GIA_LOI"] = "1"
    assert sm.compare_lock.acquire(blocking=False)
    sm.run_compare(env, mode, config.ROOT / "resources" / sm.du_an.tag() / env / f"aws_secrets_{env}.json")


def clean() -> None:
    shutil.rmtree(sm.COMPARE_DIR, ignore_errors=True)
    sm.COMPARE_DIR.mkdir(parents=True)


def fields(env: str) -> dict:
    k = sm.sm_fields(env)
    assert "loi" not in k, k
    return {d["ten"]: d for d in k["service"][0]["truong"]}, k


def ac190_dien():
    """Fill: khong_mac_dinh mà tệp chưa có hay rỗng thì can, khong_md, lên đầu nhóm; có giá trị hay có mặc định thì không"""
    clean()
    secret_file("sit", {"DB_URL": "postgres://gia", "ORD_FEATURE_FLAG": "", "ORD_REGION": "gia-region", "ZZZ_OLD": "1"})
    (sm.COMPARE_DIR / "sit.build.json").write_text(json.dumps({"luc": "2026-11-18 13:43", "che_do": "build", "dich": {"order-fulfilment": {
        "bat_buoc_thieu": ["ZZ_REQUIRED"], "khong_mac_dinh": ["ORD_PII_ENCRYPTION_KEY", "ORD_FEATURE_FLAG", "ORD_REGION"], "mac_dinh": ["HTTP_TIMEOUT = 30s", "AAA_DEFAULT = 1"],
        "co_dieu_kien": ["ABC_COND (when X)"], "thua": ["ZZZ_OLD"]}}}))
    f, k = fields("sit")
    pii, flag, region, timeout = f["ORD_PII_ENCRYPTION_KEY"], f["ORD_FEATURE_FLAG"], f["ORD_REGION"], f["HTTP_TIMEOUT"]
    assert pii["moi"] and pii["can"] and pii["khong_md"], f"chưa có trong tệp, mã không có mặc định: phải điền {pii}"
    assert flag["can"] and flag["khong_md"] and not flag["moi"], f"có trong tệp mà rỗng: phải điền {flag}"
    assert not region["can"] and not region["khong_md"], f"đã có giá trị: không báo {region}"
    assert not timeout["can"] and not f["AAA_DEFAULT"]["can"] and not f["ABC_COND"]["can"], "field có mặc định hay có điều kiện giữ nguyên"
    ten = [d["ten"] for d in k["service"][0]["truong"]]
    assert ten.index("ORD_FEATURE_FLAG") < ten.index("DB_URL"), f"field cần trong tệp lên đầu nhóm: {ten}"
    moi = [d["ten"] for d in k["service"][0]["truong"] if d["moi"]]
    assert moi[:2] == ["ZZ_REQUIRED", "ORD_PII_ENCRYPTION_KEY"], f"field cần chưa có lên đầu nhóm Read by code, bắt buộc trước: {moi}"
    assert not f["ZZ_REQUIRED"]["khong_md"] and f["ZZ_REQUIRED"]["can"]
    assert k["doi_chieu"] == {"che_do": "build", "luc": "2026-11-18 13:43"}, k["doi_chieu"]
    return True


def ac190_che_do():
    """Kết quả main và build lưu riêng; build sau không đè main; trang đọc theo chế độ; Fill dùng kết quả hợp lệ mới hơn"""
    clean()
    secret_file("prod", {"DB_URL": "postgres://gia"})
    compare("prod", "main", "2025-11-18 13:43")
    compare("prod", "build", "2025-11-18 13:50", field="ORD_BUILD_ONLY")
    main, build = sm.view_compare("prod", "main")["ket_qua"], sm.view_compare("prod", "build")["ket_qua"]
    assert main["che_do"] == "main" and main["dich"]["order-fulfilment"]["khong_mac_dinh"] == ["ORD_PII_ENCRYPTION_KEY"], f"main bị đè: {main}"
    assert build["che_do"] == "build" and (sm.COMPARE_DIR / "prod.main.json").is_file() and (sm.COMPARE_DIR / "prod.build.json").is_file()
    assert sm.view_compare("prod")["che_do"] == "build" and "loi" in sm.view_compare("prod", "xyz"), "chế độ mặc định là build, chế độ lạ bị từ chối"
    f, k = fields("prod")
    assert "ORD_BUILD_ONLY" in f and "ORD_PII_ENCRYPTION_KEY" not in f and k["doi_chieu"]["che_do"] == "build", "Fill dùng kết quả mới hơn (build)"
    compare("prod", "main", "2025-11-18 14:00")
    f, k = fields("prod")
    assert f["ORD_PII_ENCRYPTION_KEY"]["can"] and k["doi_chieu"]["che_do"] == "main", "main mới hơn thì Fill theo main"
    compare("prod", "build", "2025-11-18 14:10", loi=True)
    assert "loi" in sm.view_compare("prod", "build")["ket_qua"] and sm.view_compare("prod", "build")["ket_qua"]["che_do"] == "build"
    assert sm.view_compare("prod", "main")["ket_qua"]["luc"] == "2025-11-18 14:00", "build lỗi không đè main"
    f, k = fields("prod")
    assert f["ORD_PII_ENCRYPTION_KEY"]["can"] and k["doi_chieu"]["che_do"] == "main", "kết quả lỗi không dùng cho Fill"
    return True


def ac190_tep_cu():
    """Tệp cũ <env>.json vẫn đọc được theo che_do của nó; tệp lỗi cũ không ghi chế độ tính là build; tệp riêng thắng tệp cũ"""
    clean()
    secret_file("prod", {"DB_URL": "postgres://gia"})
    (sm.COMPARE_DIR / "prod.json").write_text(json.dumps({"luc": "2026-11-18 13:43", "che_do": "main", "tep": "aws_secrets_prod.json", "nguon": {},
                                                          "dich": {"order-fulfilment": {"khong_mac_dinh": ["ORD_PII_ENCRYPTION_KEY"]}}}))
    assert sm.view_compare("prod", "main")["ket_qua"]["luc"] == "2026-11-18 13:43" and sm.view_compare("prod", "build")["ket_qua"] is None
    f, _ = fields("prod")
    assert f["ORD_PII_ENCRYPTION_KEY"]["can"], "Fill đọc được tệp cũ"
    compare("prod", "build", "2025-11-18 13:50", field="ORD_BUILD_ONLY")
    assert sm.view_compare("prod", "main")["ket_qua"]["luc"] == "2026-11-18 13:43", "build mới không làm mất tệp main cũ"
    compare("prod", "main", "2025-11-18 14:00", field="ORD_MAIN_NEW")
    assert sm.view_compare("prod", "main")["ket_qua"]["dich"]["order-fulfilment"]["khong_mac_dinh"] == ["ORD_MAIN_NEW"], "tệp riêng thắng tệp cũ"
    clean()
    (sm.COMPARE_DIR / "uat.json").write_text(json.dumps({"env": "uat", "loi": "x", "luc": "2026-11-18 10:00"}))
    assert sm.view_compare("uat", "build")["ket_qua"]["loi"] == "x" and sm.view_compare("uat", "main")["ket_qua"] is None
    return True


def fr123_nhat_ky():
    """FR-123: dán vào Fill chỉ ghi nhật ký số field và tên service, không đổi tệp; tham số lạ bị từ chối; sm_fields có giờ sửa tệp"""
    p = secret_file("sit", {"DB_URL": "postgres://gia"})
    truoc = p.read_bytes()
    assert sm.sm_paste_log("sit", "order-fulfilment", 3) == {"ok": True}
    dong = [json.loads(x) for x in Path(os.environ["CAU_THAO_TAC"]).read_text(encoding="utf-8").splitlines()]
    d = dong[-1]
    assert d["thao_tac"] == "paste-fill" and d["env"] == "sit" and d["doi_tuong"] == "order-fulfilment" and d["ghi_chu"].startswith("3 fields"), d
    assert "postgres" not in json.dumps(dong), "nhật ký không có value"
    assert p.read_bytes() == truoc, "không ghi tệp"
    for x in (("nope", "order-fulfilment", 1), ("sit", "a b", 1), ("sit", "order-fulfilment", 0), ("sit", "order-fulfilment", "2"), ("sit", "order-fulfilment", True), ("sit", "x", 501)):
        assert sm.sm_paste_log(*x) == {"loi": "Invalid request."}, x
    assert isinstance(sm.sm_fields("sit").get("sua_luc"), int)
    return True


def prd3b_luat_va_tom():
    """PRD 3b: sm_fields mang luật độ dài của mã (min_byte, luat); sm_file có tóm tắt Fetched (số service, số field) cho tab Fetch"""
    secret_file("sit", {"IDN_OTP_HMAC_KEY": "ngan", "DB_URL": "postgres://gia"})
    f, _ = fields("sit")
    assert f["IDN_OTP_HMAC_KEY"]["min_byte"] == 32 and "bam_otp.go" in f["IDN_OTP_HMAC_KEY"]["luat"], f["IDN_OTP_HMAC_KEY"]
    assert f["DB_URL"]["min_byte"] == 0 and f["DB_URL"]["luat"] == ""
    t = sm.sm_file()["tom"]["sit"]
    assert t["so_service"] == 1 and t["so_field"] == 2, t
    assert "postgres" not in json.dumps(sm.sm_file()), "không có value"
    return True


def fr92_bo_qua():
    """FR-92: secret là một giá trị (không phải tập field) thì sm_fields nêu tên và lý do trong bo_qua, không có giá trị; tập field vẫn như cũ"""
    d = config.ROOT / "resources" / sm.du_an.tag() / "sit"
    d.mkdir(parents=True, exist_ok=True)
    (d / "aws_secrets_sit.json").write_text(json.dumps([{"secret_key": "edu/sit/account-svc", "secret_value": {"DB_URL": "postgres://gia-khong-lo"}},
                                                         {"secret_key": "edu/sit/landing-web", "secret_value": "GIA-CHUOI-KHONG-DUOC-LO"},
                                                         {"secret_key": "edu/sit/report-svc", "secret_value": ["GIA-MANG"]}]), encoding="utf-8")
    k = sm.sm_fields("sit")
    assert [s["ten"] for s in k["service"]] == ["account-svc"], k["service"]
    assert k.get("bo_qua") == [{"ten": "landing-web", "ly_do": "not a set of fields"}, {"ten": "report-svc", "ly_do": "not a set of fields"}], k.get("bo_qua")
    assert "GIA-CHUOI-KHONG-DUOC-LO" not in json.dumps(k["bo_qua"]) and "GIA-MANG" not in json.dumps(k["bo_qua"]), "không lọt giá trị"
    return True


AC = {"FR-92": [fr92_bo_qua], "AC-190": [ac190_dien, ac190_che_do, ac190_tep_cu], "FR-123": [fr123_nhat_ky], "PRD-3b": [prd3b_luat_va_tom]}

if __name__ == "__main__":
    chon = [a for a in sys.argv[1:] if a in AC] or list(AC)
    sai = 0
    try:
        for ma in chon:
            for fn in AC[ma]:
                try:
                    ok, why = bool(fn()), ""
                except Exception as e:  # noqa: BLE001
                    ok, why = False, repr(e)
                print(("OK  " if ok else "SAI ") + ma + " " + fn.__doc__ + (" | " + why if why else ""))
                sai += not ok
    finally:
        shutil.rmtree(T, ignore_errors=True)
    sys.exit(1 if sai else 0)

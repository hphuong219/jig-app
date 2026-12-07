#!/usr/bin/env python3
"""prod_session.py — FR-101 (quyết định 23/11): phiên đăng nhập PROD riêng (FR-173: của mọi người, không còn vai), chốt ghi PROD ở cầu (cau/prod_session.py,
cau/server.py, cau/jenkins.answer_build), Connections, Argo PROD chỉ trong bộ nhớ (argo_sso.py chế độ prod, argo_token.py theo cụm).

    python3 tests/prod_session.py

Không gọi mạng, không AWS thật: `aws` giả (CAU_AWS) ghi lại lệnh và trả Arn, hạn role; Keychain giả; argo_sso giả qua CAU_ARGO_SSO_PY.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-phien-"))
AWS = T / "aws"
AWS.write_text("""#!/usr/bin/env python3
import json, os, sys, time
a = sys.argv[1:]
with open(os.environ["THU_AWS_LOG"], "a") as f:
    f.write(" ".join(a) + "\\n")
if a[:1] == ["--version"]:
    print("aws-cli/2.15.0 Python/3.11"); sys.exit(0)
if a[:2] == ["sso", "login"]:
    sys.exit(int(os.environ.get("THU_AWS_LOGIN", "0")))
if a[:2] == ["sts", "get-caller-identity"]:
    print(json.dumps({"Arn": "arn:aws:sts::111122223333:assumed-role/AWSReservedSSO_ProdAdmin_0123456789abcdef/phuong@corp.example"})); sys.exit(0)
if a[:2] == ["configure", "export-credentials"]:
    h = os.environ.get("THU_AWS_HAN", "7200")
    if h == "x":
        print("{}"); sys.exit(0)
    print(json.dumps({"Version": 1, "AccessKeyId": "ASIAFAKE", "SecretAccessKey": "SECRETFAKE", "SessionToken": "TOKFAKE",
                      "Expiration": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() + int(h)))})); sys.exit(0)
sys.exit(2)
""")
AWS.chmod(0o755)
SSO = T / "argo_sso_gia.py"
SSO.write_text("""import os, sys, time
time.sleep(float(os.environ.get("THU_ARGO_CHO") or 0))  # Argo chờ trình duyệt
if os.environ.get("JIG_ARGO_CUM") != "prod":
    print("not prod mode"); sys.exit(1)
print("JIG_ARGO_PROD_TOKEN aaaaaaaa.bbbbbbbb.cccccccc")
print("Argo token saved.")
""")
(T / ".aws").mkdir()
(T / ".aws/config").write_text("""[sso-session aeh]
sso_start_url = https://identitycenter.amazonaws.com/ssoins-722335c2fecafee3
sso_region = us-east-1
[profile aeh-nonprod]
sso_session = aeh
sso_account_id = 111111111111
sso_role_name = Dev
[profile aeh-preprod]
sso_session = aeh
sso_account_id = 222222222222
sso_role_name = Dev
[profile aeh-prod]
sso_session = aeh
sso_account_id = 111122223333
sso_role_name = ProdAdmin
""")
for k in ("JENKINS_PROD_URL", "ARGO_PROD_URL", "ARGO_PROD_TOKEN"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), AWS_CONFIG_FILE=str(T / ".aws/config"), CAU_AWS=str(AWS), THU_AWS_LOG=str(T / "aws.log"),
                  CAU_ARGO_SSO_PY=str(SSO), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
(T / "goc").mkdir()
from cau import activity, config, prod_session as PS, runner, server  # noqa: E402
from man.cho.cau import approve  # noqa: E402  FR-215: duyệt build ở màn Waiting
from man.jenkins.cau import jenkins  # noqa: E402
from cau import connections  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:400] if not ok else ""))
    sai += not ok


def doi() -> dict:
    for _ in range(200):
        v = PS.view()
        if not v["dang"]:
            return v
        time.sleep(0.05)
    return PS.view()


def nk() -> list:
    try:
        return [json.loads(x) for x in (T / "tt.jsonl").read_text(encoding="utf-8").splitlines()]
    except OSError:
        return []


try:
    assert str(PS.SETTINGS_FILE).startswith(str(T)), PS.SETTINGS_FILE
    check("FR-101", "profile của prod lấy từ ~/.aws/config: có chữ prod đứng riêng, bỏ nonprod, preprod", PS.profiles() == ["aeh-prod"], PS.profiles())
    NEED = {"loi": PS.NEEDED, "can_phien_prod": True}
    check("FR-101", "DevOps chưa từng đăng nhập PROD: mọi Đường ghi PROD bị cầu từ chối, câu Production needs its own sign-in, cờ can_phien_prod",
          all(PS.refuse_write(p, d) == NEED for p, d in (("/sm/day-lap", {"env": "prod"}), ("/sm/luu", {"env": "prod"}), ("/sm/them-thieu", {"dich": "prod"}),
                                                           ("/ke-hoach", {"env": "PROD"}), ("/api/gui", {"env": "prod"}), ("/api/luong", {"env": "prod"}), ("/sm/lap", {"env": "prod"}), ("/sm/bo-qua", {"env": "prod"}))))
    check("FR-101", "env khác PROD và đường đọc không bị chốt phiên", PS.refuse_write("/sm/luu", {"env": "uat"}) is None and PS.refuse_write("/sm/so-env", {"env_a": "prod"}) is None
          and PS.refuse_write("/sm/fetch", {"env": "prod"}) is None)
    jenkins.plans["P1"] = {"env": "PROD", "muc": [], "specs": [], "het": time.time() + 60}
    jenkins.plans["U1"] = {"env": "UAT", "muc": [], "specs": [], "het": time.time() + 60}
    H = type("H", (), {"_plan_env": server.Handler._plan_env})
    h1, h2 = H(), H()
    h1.path = h2.path = "/chay"
    check("FR-101", "chạy kế hoạch đã lập (/chay) kiểm lại theo env của kế hoạch: PROD bị chặn, UAT đi tiếp",
          PS.refuse_write("/chay", {}, h1._plan_env({"ma": "P1"})) == NEED and PS.refuse_write("/chay", {}, h2._plan_env({"ma": "U1"})) is None)
    gia = [{"url": "u1", "id": "i", "env": "PROD", "repo": "r", "so": 1, "duoc": True, "gate": {"ok": True}}]
    goi = []
    runner.run = lambda *a, limit=0, project="": (goi.append(a), (0, json.dumps({"ok": True, "ten": "phuong", "cum": "prod"})))[1]
    check("FR-101", "duyệt hay từ chối build PROD không có phiên: cầu từ chối kèm can_phien_prod, không gọi Jenkins",
          all(approve.answer_build(gia, "u1", "i", x) == NEED for x in ("proceed", "abort")) and not goi, goi)

    os.environ["THU_AWS_LOGIN"] = "1"
    k = PS.sign_in()
    v = doi()
    check("FR-101", "AWS sign-in hỏng: không mở phiên, câu nói rõ, Activity ghi lần hỏng", k.get("ok") and not v["co"] and "did not finish" in v["loi"]
          and nk()[-1]["thao_tac"] == "prod-sign-in" and nk()[-1]["ket_qua"] == "loi", [k, v])
    os.environ["THU_AWS_LOGIN"] = "0"
    (T / "aws.log").write_text("")
    import keychain  # noqa: E402
    keychain.put("JENKINS_PROD_TOKEN", "phuong:" + "p" * 32)
    os.environ["ARGO_PROD_URL"] = "https://argo.prod.acme.example"
    goi.clear()
    k = PS.sign_in()
    v = doi()
    lenh = (T / "aws.log").read_text().splitlines()
    check("FR-101", "Sign in to PROD là một bước: AWS SSO của profile prod, kiểm role, đọc hạn; rồi Jenkins PROD (kiem jenkins_prod) và Argo PROD",
          k == {"ok": True, "dang": True} and lenh == ["sso login --profile aeh-prod", "sts get-caller-identity --profile aeh-prod --output json",
                                                       "configure export-credentials --profile aeh-prod --format process"] and goi == [("kiem", "jenkins_prod")], [k, lenh, goi])
    check("FR-101", "phiên mở: hạn theo role AWS (2 giờ), ai từ Arn, Jenkins PROD và Argo PROD trong phiên",
          v["co"] and 7100 <= v["den"] - time.time() <= 7200 and v["con_phut"] in (119, 120) and v["ai"] == "phuong@corp.example (ProdAdmin)" and v["profile"] == "aeh-prod"
          and v["jenkins"]["tt"] == "ok" and v["argo"] == {"tt": "ok", "chu": "https://argo.prod.acme.example"} and not v["sap_het"], v)
    txt = json.dumps(v) + (T / "nk.log").read_text() + (T / "tt.jsonl").read_text() + "".join(p.read_text(errors="replace") for p in (T / "cfg").glob("*") if p.is_file())
    check("FR-101", "không token nào trong trạng thái, nhật ký hay tệp: khoá tạm AWS, token Argo PROD chỉ ở bộ nhớ",
          not any(x in txt for x in ("SECRETFAKE", "TOKFAKE", "ASIAFAKE", "aaaaaaaa.bbbbbbbb")) and PS.argo_env() == {"ARGO_PROD_TOKEN": "aaaaaaaa.bbbbbbbb.cccccccc"}
          and "aaaaaaaa" not in (T / "jig.keychain").read_text(), PS.argo_env())
    check("FR-101", "Activity ghi đăng nhập PROD (env PROD, profile, hạn)", nk()[-1]["thao_tac"] == "prod-sign-in" and nk()[-1]["ket_qua"] == "ok" and nk()[-1]["env"] == "PROD"
          and nk()[-1]["doi_tuong"] == "aeh-prod" and "until " + v["luc"] in nk()[-1]["ghi_chu"], nk()[-1])
    check("FR-101", "trong phiên: Đường ghi PROD đi qua chốt (vẫn gõ tên env và mã như cũ ở bước sau)", PS.refuse_write("/sm/luu", {"env": "prod"}) is None
          and PS.refuse_write("/chay", {}, "PROD") is None and "Gate" not in str(approve.answer_build(gia, "u1", "i", "abort")) and ("answer", "u1", "abort", "--input-id", "i", "--yes") in goi, goi)
    c = connections.view(False)
    rows = {r["ma"]: r for r in c["ds"]}
    check("FR-101", "Connections: dòng PROD session ghi Signed in to PROD until HH:MM; Jenkins PROD, Argo PROD · in PROD session; không đổi dòng chính",
          rows["phien_prod"]["chu"] == f"Signed in to PROD until {v['luc']} · {v['con_phut']} min left" and rows["phien_prod"]["tt"] == "ok"
          and rows["jenkins_prod"]["chu"].endswith(" · in PROD session") and rows["argo_prod"]["chu"] == "argo.prod.acme.example · in PROD session"
          and "PROD" not in c["tieu_de"]["chu"], c)
    from man.argo.cau import argo as CA  # noqa: E402
    e1, e2 = CA.child_env(["SIT", "UAT"]), CA.child_env(["UAT", "PROD"])
    check("FR-122", "tiến trình Argo chỉ nhận token Argo PROD khi có env của cụm prod và đang trong phiên", "ARGO_PROD_TOKEN" not in e1 and e2.get("ARGO_PROD_TOKEN") == "aaaaaaaa.bbbbbbbb.cccccccc")

    with PS._lock:
        PS._session["het"] = time.time() + 5 * 60
    v = PS.view()
    check("FR-101", "còn ≤ 10 phút: sap_het (chip vàng kèm renew), Connections vàng", v["sap_het"] and v["con_phut"] == 5 and connections.prod_rows({"jenkins_prod": True})[0]["tt"] == "vua", v)
    with PS._lock:
        PS._session["het"] = time.time() - 1
    ENDED = {"loi": "PROD session ended. Sign in again to continue.", "can_phien_prod": True}
    check("FR-101", "hết hạn: mọi Đường ghi PROD bị từ chối với câu PROD session ended, token Argo PROD bị bỏ", PS.refuse_write("/sm/luu", {"env": "prod"}) == ENDED
          and approve.answer_build(gia, "u1", "i", "proceed") == ENDED and PS.argo_env() == {} and not PS.view()["co"])
    PS.refuse_write("/sm/luu", {"env": "prod"})
    check("FR-101", "hết hạn ghi Activity đúng một lần", sum(1 for x in nk() if x["thao_tac"] == "prod-sign-out" and x["ghi_chu"] == "session ended") == 1)

    os.environ["THU_AWS_HAN"] = str(20 * 3600)
    PS.sign_in()
    v = doi()
    check("FR-101", "đăng nhập lại (renew) mở phiên mới; hạn role dài hơn 12 giờ thì giữ 12 giờ", v["co"] and 12 * 3600 - 60 <= v["den"] - time.time() <= 12 * 3600, v)
    os.environ["THU_AWS_HAN"] = "x"
    PS.sign_in()
    v = doi()
    check("FR-101", "không đọc được hạn role: mặc định 1 giờ", v["co"] and 3540 <= v["den"] - time.time() <= 3600, v)
    v = PS.sign_out()
    check("FR-101", "Sign out of PROD: phiên đóng ngay, Activity ghi, ghi PROD lại bị chặn", not v["co"] and nk()[-1]["thao_tac"] == "prod-sign-out" and nk()[-1]["ket_qua"] == "ok"
          and PS.refuse_write("/sm/luu", {"env": "prod"}) == ENDED and PS.argo_env() == {}, v)
    check("FR-101", "trạng thái phiên chỉ trong bộ nhớ: không tệp nào giữ phiên", not PS.SETTINGS_FILE.exists() and not any("phien" in p.name for p in (PS.SETTINGS_FILE.parent.iterdir() if PS.SETTINGS_FILE.parent.exists() else [])))

    check("FR-101", "ô Return to the lowest env: tắt sẵn cho DevOps", PS.view()["ve_thap"] is False and PS.view()["nghi_phut"] == 15)
    v = PS.set_idle_return(True)
    check("FR-101", "tick ô: lưu cạnh tệp vai, chỉ có cờ", v["ve_thap"] is True and PS.SETTINGS_FILE.parent == config.CODE_FILE.parent and json.loads(PS.SETTINGS_FILE.read_text()) == {"ve_thap": True})
    PS.SETTINGS_FILE.unlink()

    os.environ["THU_AWS_HAN"] = "7200"
    keychain.delete("JENKINS_PROD_TOKEN")
    os.environ.pop("ARGO_PROD_URL")
    PS.sign_in()
    v = doi()
    check("FR-101", "chưa có token Jenkins PROD hay địa chỉ Argo PROD riêng: phiên vẫn mở cho AWS, nói rõ phần nào chưa có",
          v["co"] and v["jenkins"]["tt"] == "chua" and "Setup › Jenkins" in v["jenkins"]["chu"] and v["argo"]["tt"] == "chua" and PS.argo_env() == {}, v)
    PS.sign_out()

    # Sign in to PROD không nêu profile: dùng profile PROD gán cho workspace đang dùng (Setup › Workspaces), không lấy profile đầu theo ABC
    with open(T / ".aws/config", "a") as f:
        f.write("[profile aeh-prod-saas]\nsso_session = aeh\nsso_account_id = 444444444444\nsso_role_name = Admin\n")
    os.environ["CAU_AWS_ENV_TEP"] = str(T / "cfg/aws-env.json")
    from cau import workspaces  # noqa: E402
    from nguon.aws import env_profile  # noqa: E402
    env_profile.write(workspaces.active()["ma"], {"PROD": "aeh-prod-saas"})
    (T / "aws.log").write_text("")
    PS.sign_in()
    v = doi()
    check("FR-101", "Sign in to PROD dùng profile PROD của workspace (aeh-prod-saas), không profile đầu (aeh-prod)",
          v["profile"] == "aeh-prod-saas" and (T / "aws.log").read_text().splitlines()[:1] == ["sso login --profile aeh-prod-saas"], [v.get("profile"), (T / "aws.log").read_text()[:200]])
    PS.sign_out()
    env_profile.write(workspaces.active()["ma"], {"PROD": "aeh-khong-co"})
    (T / "aws.log").write_text("")
    PS.sign_in()
    doi()
    check("FR-101", "workspace gán profile không còn trong ~/.aws/config: lấy profile PROD đầu như trước", (T / "aws.log").read_text().splitlines()[:1] == ["sso login --profile aeh-prod"],
          (T / "aws.log").read_text()[:200])
    PS.sign_out()

    # Argo PROD chờ trình duyệt (tới 5 phút khi Microsoft không trả về): phiên mở ngay sau AWS và Jenkins PROD, trigger PROD không phải chờ Argo
    os.environ.update(ARGO_PROD_URL="https://argo.prod.acme.example", THU_ARGO_CHO="3")
    PS.sign_in()
    mo = None
    for _ in range(100):
        v = PS.view()
        if v["co"]:
            mo = v
            break
        time.sleep(0.05)
    check("FR-101", "Argo PROD còn đang chờ: phiên PROD đã mở, ghi PROD (Trigger) không bị từ chối",
          bool(mo) and mo["dang"] and mo["buoc"] == "argo" and mo["argo"]["tt"] == "dang" and PS.refuse_write("/ke-hoach", {"env": "PROD"}) is None, mo)
    v = doi()
    check("FR-101", "Argo PROD xong sau đó: phiên giữ nguyên, trạng thái Argo cập nhật", v["co"] and v["argo"]["tt"] == "ok" and PS.argo_env().get("ARGO_PROD_TOKEN"), v)
    PS.sign_out()
    os.environ.pop("THU_ARGO_CHO")

    # FR-173 (Midnight): không còn vai Developer khoá PROD; mọi người đăng nhập PROD được (tests/bo_vai.py)
    (T / ".aws/config").write_text("[profile aeh-nonprod]\nsso_session = aeh\nsso_account_id = 111111111111\nsso_role_name = Dev\n")
    check("FR-101", "chưa có profile prod: nói rõ cần thêm ở Setup › AWS", PS.sign_in() == {"loi": PS.NO_PROFILE, "can_profile": True})

    # argo_sso ở chế độ prod: token in ra ống cho cầu, không vào Keychain, không tệp
    p = subprocess.run([sys.executable, "-c", "import argo_sso as A; A.save('x1234567.y1234567.z1234567')"], cwd=G, capture_output=True, text=True, timeout=30,
                       env={**os.environ, "JIG_ARGO_CUM": "prod", "CAU_ARGO_TOKEN": str(T / "argo.token")})
    check("FR-122", "argo_sso cụm prod: token Argo PROD chỉ đi qua ống cho cầu, không Keychain, không tệp",
          p.stdout == "JIG_ARGO_PROD_TOKEN x1234567.y1234567.z1234567\n" and "x1234567" not in (T / "jig.keychain").read_text() and not (T / "argo.token").exists(), [p.stdout, p.stderr[-300:]])
    code = ("import os, keychain, argo_token as A\nkeychain.put('ARGO_NONPROD_TOKEN', 'nn.nn.nn')\nds = lambda: sorted(k for k in os.environ if k.startswith('ARGO_') and k.endswith('_TOKEN'))\n"
            "A.scope('nonprod'); print(ds())\nos.environ['ARGO_PROD_TOKEN'] = 'pp.pp.pp'; A.scope('prod'); print(ds(), os.environ['ARGO_PROD_TOKEN'])")
    p = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=30, env={**os.environ, "ARGO_PROD_TOKEN": "pp.pp.pp", "ARGO_NONPROD_TOKEN": "nn.nn.nn"})
    check("FR-122", "argo_token: tiến trình mang token của đúng một cụm, token cụm kia bị bỏ trước khi nhập skill",
          p.stdout.splitlines() == ["['ARGO_NONPROD_TOKEN']", "['ARGO_PROD_TOKEN'] pp.pp.pp"], [p.stdout, p.stderr[-300:]])

    sv = (G / "cau/server.py").read_text()
    khung = (G / "cau/core.py").read_text()  # FR-215: đường của khung khai ở cau/core.py
    check("FR-101", "route: GET /phien-prod, POST sign-in, sign-out, ô về env thấp", all(x in khung for x in ('("GET", "/phien-prod")', '"/phien-prod/dang-nhap"', '"/phien-prod/dang-xuat"', '"/phien-prod/ve-thap"')))
    # Một chốt: server chặn mọi POST (refuse_write). Màn được gọi lại chốt làm lớp thứ hai (bước Ghép; D-18, D-22: Argo, Secrets ghi PROD qua cùng
    # chốt), nhưng chỉ qua hàm công khai gate, gate_cluster: không màn nào tự đọc trạng thái phiên hay tự đặt luật riêng.
    import re as _re
    dung = {m for f in (G / "man").glob("*/cau/*.py") for m in _re.findall(r"prod_session\.(\w+)\(", f.read_text())}
    check("FR-101", "một chốt ở cầu: server gọi refuse_write cho mọi POST, answer_build gọi gate; màn chỉ gọi hàm công khai (gate, gate_cluster, argo_env, view; Setup đặt set_idle_return)",
          "prod_session.refuse_write(self.path, d, plan_env)" in sv and "prod_session.gate(b.get(\"env\"))" in (G / "man/cho/cau/approve.py").read_text()
          and dung <= {"gate", "gate_cluster", "argo_env", "view", "set_idle_return"}, sorted(dung))
    # D-18: Argo ghi qua chốt theo cụm: env PROD, hay PREPROD khi PREPROD đi cụm PROD, đều cần phiên PROD; env thấp thì không
    PS.sign_out()
    os.environ["JIG_PREPROD_USES"] = "prod"
    r_pp, r_uat = PS.gate_cluster("PREPROD"), PS.gate_cluster("UAT")
    os.environ["JIG_PREPROD_USES"] = "nonprod"
    r_np = PS.gate_cluster("PREPROD")
    os.environ.pop("JIG_PREPROD_USES")
    check("AC-266", "D-18: chốt cụm: PREPROD đi cụm PROD cần phiên PROD, PREPROD đi NON-PROD và UAT thì không; PROD luôn cần",
          bool(r_pp and r_pp.get("can_phien_prod")) and r_uat is None and r_np is None and bool((PS.gate_cluster("PROD") or {}).get("can_phien_prod")), [r_pp, r_uat, r_np])
    # màn Argo gọi gate_cluster ở Sync, Reload, Restart, Delete pod: thử theo hành vi ở man/argo/tests/argo_cau_midnight.py (D-18)
    check("FR-101", "Activity đặt tên hai thao tác mới", {"prod-sign-in", "prod-sign-out"} <= set(activity.STATUS_KIND))
finally:
    shutil.rmtree(T, ignore_errors=True)
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)

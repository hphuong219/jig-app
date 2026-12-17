#!/usr/bin/env python3
"""sm_day_thu.py — AC-698 (FR-316): Save and push một field chỉ dry-run đúng secret đó (`/sm/day-thu` nhận `keys`, skill chạy `--keys`).

Falsifier (skill aws_sm.py thật của repo, boto3 giả đếm GetSecretValue, tệp 36 secret):
  (a) keys một secret mà > 1 GetSecretValue, hay `muc` / `push_plans[ma]["khoa"]` có key khác;
  (b) field khác của cùng secret lệch mà `them/doi/bot` của mục không nêu (trang báo «other fields differ» theo đó);
  (c) một secret KHÁC bị AccessDenied mà Save and push vẫn ra «Could not compare with AWS» (B-3);
  (d) E-S1: keys 2 phần tử, tên sai, tên không có trong tệp, sai kiểu → không «Invalid request.», hay vẫn gọi AWS;
  (e) E-S2: key mất khỏi tệp giữa /sm/luu và /sm/day-thu → `muc` rỗng («AWS already has this value») thay vì câu lỗi.
Tab Push (keys None) vẫn dry-run cả tệp.

    python3 man/secret/tests/sm_day_thu.py

Không gọi AWS, không mạng: boto3 giả trên PYTHONPATH của tiến trình skill, AWS_EC2_METADATA_DISABLED=true, HOME tạm.
"""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-sm-day-thu-"))
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:600] if not ok else ""))
    sai += not ok


# ── AWS giả: 36 secret, mỗi secret hai field ──
NAMES = [f"sit/classforme/svc{i:02d}" for i in range(36)]
AWSV = {n: {"A": f"a{i}", "B": f"b{i}"} for i, n in enumerate(NAMES)}
AWS = T / "aws.json"
AWS.write_text(json.dumps(AWSV), encoding="utf-8")
LOG = T / "boto.log"
FB = T / "boto3gia"
(FB / "boto3").mkdir(parents=True)
(FB / "botocore").mkdir()
(FB / "botocore" / "__init__.py").write_text("", encoding="utf-8")
(FB / "botocore" / "exceptions.py").write_text("""
class BotoCoreError(Exception): pass
class ClientError(Exception):
    def __init__(self, code, msg=''):
        super().__init__(code)
        self.response = {'Error': {'Code': code, 'Message': msg}}
class SSOTokenLoadError(BotoCoreError): pass
""", encoding="utf-8")
(FB / "boto3" / "__init__.py").write_text(f"""
import json, os
from botocore.exceptions import ClientError
class _SM:
    def get_secret_value(self, SecretId):
        open({str(LOG)!r}, 'a').write('get ' + SecretId + '\\n')
        if SecretId in os.environ.get('BOTO_GIA_CAM_DOC', '').split(','):
            raise ClientError('AccessDeniedException', 'User is not authorized to perform: secretsmanager:GetSecretValue')
        a = json.load(open({str(AWS)!r}))
        if SecretId not in a: raise ClientError('ResourceNotFoundException', 'Secrets Manager can not find the specified secret.')
        return {{'SecretString': json.dumps(a[SecretId])}}
class _STS:
    def get_caller_identity(self): return {{'Account': '111122223333', 'Arn': 'arn:aws:sts::111122223333:assumed-role/Dev/u@x'}}
class Session:
    def __init__(self, profile_name=None, region_name=None): pass
    def client(self, n): return _STS() if n == 'sts' else _SM()
""", encoding="utf-8")
(T / ".aws").mkdir()
(T / ".aws" / "config").write_text("[profile cfm-nonprod]\nsso_session = aeh\nregion = ap-southeast-1\n", encoding="utf-8")
(T / "goc").mkdir()
(T / "cfg").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_ENV_TEP=str(T / "aws-env.json"), CAU_AWS_PY=str(G / "bo-skill/aws-sm/scripts/aws_sm.py"), AWS_CONFIG_FILE=str(T / ".aws/config"),
                  PYTHONPATH=str(FB), AWS_EC2_METADATA_DISABLED="true", AWS_ACCESS_KEY_ID="gia", AWS_SECRET_ACCESS_KEY="gia", PYTHONDONTWRITEBYTECODE="1")


def goi(f, *a):
    try:
        return f(*a)
    except Exception as e:  # mã cũ: push_plan không nhận keys → TypeError; báo HONG, không dừng cả tệp
        return {"loi": "NGOAI LE " + repr(e)}


def gets() -> list[str]:
    return LOG.read_text().split("\n")[:-1] if LOG.exists() else []


try:
    import du_an  # noqa: E402
    from man.secret import cau as routes  # noqa: E402
    from man.secret.cau import midnight, sm  # noqa: E402

    if hasattr(du_an, "pin"):
        du_an.pin()
    midnight.profiles = lambda *a, **k: {"profile": [{"id": "cfm-nonprod", "envs": ["SIT"], "status": "ok", "region": "ap-southeast-1"}]}
    FILE = Path(midnight.file_path("SIT"))
    FILE.parent.mkdir(parents=True, exist_ok=True)
    K1, K2, K3 = NAMES[5], NAMES[6], NAMES[7]

    def ghi_tep(sua: dict) -> None:
        FILE.write_text(json.dumps([{"secret_key": n, "secret_value": sua.get(n, AWSV[n])} for n in NAMES]), encoding="utf-8")

    # K1 chỉ đổi field A (đúng field vừa Set); K2 đổi A và thêm C; K3 đổi A. Secret khác giống AWS.
    ghi_tep({K1: {"A": "moi", "B": "b5"}, K2: {"A": "moi", "B": "b6", "C": "them"}, K3: {"A": "moi", "B": "b7"}})

    # ── route: /sm/day-thu chuyển keys của trang cho midnight.push_plan ──
    class H:
        def _json(self, x):
            return x
    seen, cu = [], midnight.push_plan
    midnight.push_plan = lambda env, keys=None: seen.append((env, keys)) or {}
    try:
        goi(routes.ROUTES[("POST", "/sm/day-thu")], H(), {"env": "SIT", "keys": [K1]})
        goi(routes.ROUTES[("POST", "/sm/day-thu")], H(), {"env": "SIT"})
    finally:
        midnight.push_plan = cu
    check("AC-698", "route /sm/day-thu truyền keys (Save and push), không keys thì None (tab Push)", seen == [("SIT", [K1]), ("SIT", None)], seen)

    # ── (a) một secret → đúng 1 GetSecretValue, muc và khoa chỉ có key đó ──
    LOG.unlink(missing_ok=True)
    k = goi(midnight.push_plan, "SIT", [K1])
    g = gets()
    check("AC-698", "(a) keys một secret: đúng 1 GetSecretValue, của secret đó", g == ["get " + K1], g)
    muc = k.get("muc") or []
    check("AC-698", "(a) muc chỉ có key đó, UPDATE, doi=[A]", [m["key"] for m in muc] == [K1] and muc[0]["ghi"] and muc[0]["doi"] == ["A"] and not muc[0]["them"] + muc[0]["bot"], k)
    check("AC-698", "(a) push_plans[ma]['khoa'] chỉ có key đó", k.get("ma") in sm.push_plans and sm.push_plans[k["ma"]]["khoa"] == {K1}, k.get("ma"))

    # ── (b) field khác của cùng secret lệch → mục nêu field đó ──
    k = goi(midnight.push_plan, "SIT", [K2])
    muc = k.get("muc") or [{}]
    check("AC-698", "(b) field khác cùng secret lệch: mục nêu (them C, doi A) để trang báo «other fields differ»",
          [m.get("key") for m in muc] == [K2] and muc[0].get("them") == ["C"] and muc[0].get("doi") == ["A"], k)

    # ── tab Push (keys None) vẫn dry-run cả tệp ──
    LOG.unlink(missing_ok=True)
    k = goi(midnight.push_plan, "SIT")
    check("AC-698", "tab Push (không keys): dry-run cả 36 secret", len(gets()) == 36 and len(k.get("muc") or []) == 36 and sm.push_plans[k["ma"]]["khoa"] == {K1, K2, K3}, [len(gets()), k.get("loi")])

    # ── (c) B-3: secret khác bị AccessDenied không chặn Save and push ──
    os.environ["BOTO_GIA_CAM_DOC"] = NAMES[30]
    k = goi(midnight.push_plan, "SIT", [K3])
    check("AC-698", "(c) B-3: secret khác AccessDenied, Save and push vẫn có plan cho secret của mình", [m["key"] for m in k.get("muc") or []] == [K3] and not k.get("loi"), k)
    k = goi(midnight.push_plan, "SIT")
    check("AC-698", "(c) tab Push cả tệp vẫn báo «Could not compare» khi một secret AccessDenied (không đổi)", str(k.get("loi", "")).startswith("Could not compare with AWS"), k.get("loi"))
    del os.environ["BOTO_GIA_CAM_DOC"]

    # ── (d) E-S1: keys sai → «Invalid request.», không gọi AWS ──
    LOG.unlink(missing_ok=True)
    bad = [[K1, K2], ["sit/classforme/khong-co"], ["ten sai!"], [""], [], K1, [1], {"k": K1}, [[K1]]]
    out = [goi(midnight.push_plan, "SIT", b) for b in bad]
    check("AC-698", "(d) E-S1: 2 key, key ngoài tệp, tên sai, rỗng, sai kiểu → «Invalid request.»", all(o == {"loi": "Invalid request."} for o in out), out)
    check("AC-698", "(d) E-S1: không gọi AWS", gets() == [], gets())

    # ── (e) E-S2: key mất khỏi tệp sau khi kiểm (Fetch chen) → câu lỗi, không muc rỗng ──
    run_cu = sm.sm_ds.plan_upload  # AC-699: dry-run đi `sm_boto so` (sm_ds.plan_upload), không còn qua aws.run_sm

    def chen(*a, **kw):
        FILE.write_text(json.dumps([e for e in json.loads(FILE.read_text()) if e["secret_key"] != K1]), encoding="utf-8")
        return run_cu(*a, **kw)
    sm.sm_ds.plan_upload = chen
    try:
        k = goi(midnight.push_plan, "SIT", [K1])
    finally:
        sm.sm_ds.plan_upload = run_cu
    check("AC-698", "(e) E-S2: key mất khỏi tệp giữa /sm/luu và /sm/day-thu → «Some keys are not in this file», không muc",
          k.get("loi") == "Some keys are not in this file. Reload the page." and "muc" not in k, k)

    # ── trang: Save and push gửi keys, tab Push không ──
    js = (G / "man/secret/trang/sm.js").read_text(encoding="utf-8")
    check("AC-698", "trang: Save and push gửi keys [s.key]; tab Push gửi { env } (cả tệp)",
          "JIG.post('/sm/day-thu', { env: E, keys: [s.key] })" in js and js[js.index("function drawPush"):].count("JIG.post('/sm/day-thu', { env: E })") == 1)
finally:
    shutil.rmtree(T, ignore_errors=True)

print("HỎNG %d" % sai if sai else "AC-698 sm_day_thu: tất cả ok")
sys.exit(1 if sai else 0)

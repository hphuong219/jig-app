#!/usr/bin/env python3
"""sm_so_golden.py — AC-699 (FR-316, D-130, D-131): dry-run Push qua `sm_boto so` (đọc AWS song song, hàm của skill ghim) ra ĐÚNG plan của skill `upload`.

Golden: chạy skill aws_sm.py thật (`upload`, dry-run) và `sm_boto so` trên CÙNG boto3 giả, cùng DEVOPS_TOOL_HOME tạm; so plan (bỏ created_at) và stdout.
Falsifier (boto3 giả trễ mỗi GetSecretValue, 36 secret đủ NOT_FOUND / chưa có AWSCURRENT / rỗng / UNCHANGED / UPDATE / chuỗi / binary):
  - plan hay stdout khác bản skill, có và không có --keys (kèm key không có trong tệp); thứ tự items khác tệp khi trễ ngược;
  - plan["region"] khác bản skill khi profile khai vùng khác mặc định;
  - tự chứng: bản sao skill sửa một chuỗi detail mà golden không lệch (so không chép đúng vòng quyết định);
  - số GetSecretValue đồng thời tối đa ≠ 8, hay client secretsmanager dựng > 1 lần (D-130);
  - E-S3: một secret AccessDenied / chờ xoá mà so ra rc 0 hay ghi plan; E-S5: SSO hỏng mà rc khác skill (3);
  - E-S6: --skill trỏ tệp không có mà rc 0; cầu thiếu skill mà sm_push_plan không «Could not compare»;
  - --execute của skill ngay sau plan của so mà báo [DRIFT];
  - cầu: sm_push_plan đi `so` (sm_ds.plan_upload), không chạy skill `upload` dry-run.
Thời gian (36 secret, trễ 100 ms) in ra để ghi do.md, không làm cổng (D-124).

    python3 man/secret/tests/sm_so_golden.py

Không gọi AWS, không mạng: boto3 giả trên PYTHONPATH, AWS_EC2_METADATA_DISABLED=true, HOME tạm.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
SKILL = G / "bo-skill/aws-sm/scripts/aws_sm.py"
BOTO = G / "nguon/aws/sm_boto.py"
T = Path(tempfile.mkdtemp(prefix="jig-sm-so-"))
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:900] if not ok else ""))
    sai += not ok


# ── «AWS» giả và tệp 36 secret ──
N = 36
NAMES = [f"sit/classforme/svc{i:02d}" for i in range(N)]
AWSV, FILE_ROWS = {}, []
for i, n in enumerate(NAMES):
    k = i % 9
    if k == 0:  # NOT_FOUND: không có trên AWS
        FILE_ROWS.append({"secret_key": n, "secret_value": {"A": "x"}})
    elif k == 1:  # có secret, chưa có AWSCURRENT → UPDATE «chưa có value»
        AWSV[n] = {"cho": True}
        FILE_ROWS.append({"secret_key": n, "secret_value": {"A": "moi"}})
    elif k == 2:  # value rỗng trong tệp → SKIP_EMPTY
        AWSV[n] = {"s": json.dumps({"A": "a"})}
        FILE_ROWS.append({"secret_key": n, "secret_value": "" if i % 2 else {}})
    elif k == 3:  # UNCHANGED (thứ tự field khác)
        AWSV[n] = {"s": json.dumps({"B": i, "A": "a"})}
        FILE_ROWS.append({"secret_key": n, "secret_value": {"A": "a", "B": i}})
    elif k == 4:  # UPDATE thêm, bớt, đổi field
        AWSV[n] = {"s": json.dumps({"A": "a", "OLD": 1, "C": "c"})}
        FILE_ROWS.append({"secret_key": n, "secret_value": {"A": "doi", "NEW": 2, "C": "c"}})
    elif k == 5:  # chuỗi không JSON
        AWSV[n] = {"s": "chuoi-" + str(i)}
        FILE_ROWS.append({"secret_key": n, "secret_value": "chuoi-" + str(i) if i % 2 else "khac"})
    elif k == 6:  # binary giống
        AWSV[n] = {"b": "AAEC"}
        FILE_ROWS.append({"secret_key": n, "secret_value": "AAEC", "binary": True})
    elif k == 7:  # binary khác
        AWSV[n] = {"b": "AAEC"}
        FILE_ROWS.append({"secret_key": n, "secret_value": "AAED", "binary": True})
    else:  # AWS rỗng, tệp có value
        AWSV[n] = {"s": ""}
        FILE_ROWS.append({"secret_key": n, "secret_value": {"A": "1"}})
AWS = T / "aws.json"
AWS.write_text(json.dumps(AWSV), encoding="utf-8")
FILE = T / "aws_secrets_sit.json"
FILE.write_text(json.dumps(FILE_ROWS, ensure_ascii=False), encoding="utf-8")

FB = T / "boto3gia"
(FB / "boto3").mkdir(parents=True)
(FB / "botocore").mkdir()
(FB / "botocore" / "__init__.py").write_text("", encoding="utf-8")
(FB / "botocore" / "exceptions.py").write_text("""
class BotoCoreError(Exception): pass
class ClientError(Exception):
    def __init__(self, code, msg=''):
        super().__init__('An error occurred (%s): %s' % (code, msg))
        self.response = {'Error': {'Code': code, 'Message': msg}}
class SSOTokenLoadError(BotoCoreError): pass
""", encoding="utf-8")
# BOTO_GIA_TRE: trễ mỗi GetSecretValue; BOTO_GIA_NGUOC=1: secret sau trả trước; BOTO_GIA_CAM: tên AccessDenied; BOTO_GIA_XOA: tên chờ xoá;
# BOTO_GIA_STS=het: SSO hết hạn. Ghi BOTO_GIA_LOG: dòng «client <loại> <vùng>», «get <tên>», «put <tên>»; BOTO_GIA_DINH: số GetSecretValue đồng thời tối đa.
(FB / "boto3" / "__init__.py").write_text("""
import base64, json, os, threading, time
from botocore.exceptions import ClientError, SSOTokenLoadError
_k, _dang, _dinh = threading.Lock(), [0], [0]
E = os.environ.get
def _log(x):
    with _k:
        open(E('BOTO_GIA_LOG'), 'a').write(x + '\\n')
class _SM:
    def get_secret_value(self, SecretId):
        with _k:
            _dang[0] += 1; _dinh[0] = max(_dinh[0], _dang[0])
            open(E('BOTO_GIA_DINH'), 'w').write(str(_dinh[0]))
        try:
            _log('get ' + SecretId)
            tre = float(E('BOTO_GIA_TRE', '0'))
            if E('BOTO_GIA_NGUOC'):
                i = int(SecretId.rsplit('svc', 1)[1]); tre = tre * 2 * (36 - i) / 36
            time.sleep(tre)
            if SecretId in E('BOTO_GIA_CAM', '').split(','):
                raise ClientError('AccessDeniedException', 'User is not authorized to perform: secretsmanager:GetSecretValue')
            if SecretId in E('BOTO_GIA_XOA', '').split(','):
                raise ClientError('InvalidRequestException', 'You can\\'t perform this operation on the secret because it was marked for deletion.')
            a = json.load(open(E('BOTO_GIA_AWS')))
            if SecretId not in a:
                raise ClientError('ResourceNotFoundException', 'Secrets Manager can\\'t find the specified secret.')
            v = a[SecretId]
            if v.get('cho'):
                raise ClientError('ResourceNotFoundException', 'Secrets Manager can\\'t find the specified secret value for staging label: AWSCURRENT')
            if 'b' in v:
                return {'SecretBinary': base64.b64decode(v['b'])}
            return {'SecretString': v['s']}
        finally:
            with _k:
                _dang[0] -= 1
    def put_secret_value(self, SecretId, SecretString=None, SecretBinary=None):
        _log('put ' + SecretId)
        with _k:
            a = json.load(open(E('BOTO_GIA_AWS')))
            a[SecretId] = {'b': base64.b64encode(SecretBinary).decode()} if SecretBinary is not None else {'s': SecretString}
            json.dump(a, open(E('BOTO_GIA_AWS'), 'w'))
class _STS:
    def get_caller_identity(self):
        if E('BOTO_GIA_STS') == 'het':
            raise SSOTokenLoadError('het')
        return {'Account': '111122223333', 'Arn': 'arn:aws:sts::111122223333:assumed-role/Dev/u@x'}
class Session:
    def __init__(self, profile_name=None, region_name=None):
        self.r = region_name
    def client(self, n):
        _log('client %s %s' % (n, self.r))
        return _STS() if n == 'sts' else _SM()
""", encoding="utf-8")
(T / ".aws").mkdir()
(T / ".aws" / "config").write_text("[profile cfm-nonprod]\nsso_session = aeh\nregion = us-west-2\n", encoding="utf-8")  # vùng của profile khác mặc định
(T / "goc").mkdir()
LOG, DINH = T / "boto.log", T / "dinh.txt"
PLAN = T / "goc" / "plans" / "upload_plan.json"
ENV = {k: v for k, v in os.environ.items() if k not in ("AWS_REGION", "AWS_DEFAULT_REGION", "AWS_PROFILE", "NODE_TEST_CONTEXT")}
ENV.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), AWS_CONFIG_FILE=str(T / ".aws/config"), PYTHONPATH=str(FB), AWS_EC2_METADATA_DISABLED="true",
           AWS_ACCESS_KEY_ID="gia", AWS_SECRET_ACCESS_KEY="gia", PYTHONDONTWRITEBYTECODE="1", BOTO_GIA_AWS=str(AWS), BOTO_GIA_LOG=str(LOG), BOTO_GIA_DINH=str(DINH))


def chay(lenh: str, keys=None, skill=SKILL, **env) -> dict:
    """lenh 'skill' (upload dry-run của skill) hay 'so' (sm_boto so). → rc, out, err, plan (bỏ created_at) hay None, giây, số get, số client SM, đồng thời tối đa."""
    for f in (LOG, DINH, PLAN):
        f.unlink(missing_ok=True)
    k = ["--keys", ",".join(keys)] if keys else []
    argv = [str(skill), "upload", "--profile", "cfm-nonprod", "--file", str(FILE), *k] if lenh == "skill" else \
        [str(BOTO), "so", "--skill", str(skill), "--profile", "cfm-nonprod", "--file", str(FILE), *k]
    t = time.monotonic()
    r = subprocess.run([sys.executable, *argv], capture_output=True, text=True, env={**ENV, **env}, cwd=str(T / "goc"), timeout=120)
    giay = time.monotonic() - t
    plan = json.loads(PLAN.read_text(encoding="utf-8")) if PLAN.exists() else None
    if plan:
        plan.pop("created_at", None)
    log = LOG.read_text().splitlines() if LOG.exists() else []
    return {"rc": r.returncode, "out": r.stdout, "err": r.stderr, "plan": plan, "giay": giay, "get": sum(x.startswith("get ") for x in log),
            "client_sm": sum(x.startswith("client secretsmanager") for x in log), "dinh": int(DINH.read_text() or 0) if DINH.exists() else 0, "log": log}


pl = lambda r: r["plan"] or {}
try:
    # ── golden: không --keys, trễ nhỏ ──
    a, b = chay("skill", BOTO_GIA_TRE="0.005"), chay("so", BOTO_GIA_TRE="0.005")
    st = sorted({i["status"] for i in (a["plan"] or {}).get("items", [])})
    check("AC-699", "dữ liệu giả phủ đủ status của skill (NOT_FOUND, SKIP_EMPTY, UNCHANGED, UPDATE) và có detail «chưa có value», binary",
          a["rc"] == 0 and st == ["NOT_FOUND", "SKIP_EMPTY", "UNCHANGED", "UPDATE"] and any(i["detail"].startswith("chưa có value") for i in a["plan"]["items"])
          and any(i["binary"] for i in a["plan"]["items"]), [a["rc"], st, a["err"][-300:]])
    check("AC-699", "golden: plan của so bằng plan của skill (bỏ created_at), 36 mục", b["rc"] == 0 and b["plan"] == a["plan"] and len(b["plan"]["items"]) == N,
          [b["rc"], b["err"][-400:], [(x, y) for x, y in zip((a["plan"] or {}).get("items", []), (b["plan"] or {}).get("items", [])) if x != y][:3]])
    check("AC-699", "golden: stdout của so bằng stdout của skill (B-10: log giữ như cũ)", b["out"] == a["out"], [a["out"][-300:], b["out"][-300:]])
    check("AC-699", "E-S5: khuôn plan đủ khoá, NOT_FOUND mang sha256(\"null\")",
          set(b["plan"] or {}) == {"kind", "profile", "region", "account", "file", "file_sha256", "items"}
          and all(set(i) == {"secret_key", "status", "detail", "current_sha256", "binary"} for i in pl(b)["items"])
          and pl(b)["items"][0]["current_sha256"] == "74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b", b["plan"])
    check("AC-699", "vùng: profile khai us-west-2, plan[region] như skill (ap-southeast-1), cả hai dựng client theo vùng đó",
          pl(b).get("region") == pl(a).get("region") == "ap-southeast-1" and "client secretsmanager ap-southeast-1" in b["log"], [pl(a).get("region"), pl(b).get("region")])
    r = chay("so", BOTO_GIA_TRE="0.005", AWS_DEFAULT_REGION="eu-central-1")
    r2 = chay("skill", BOTO_GIA_TRE="0.005", AWS_DEFAULT_REGION="eu-central-1")
    check("AC-699", "vùng: AWS_DEFAULT_REGION được tôn trọng như skill", pl(r).get("region") == pl(r2).get("region") == "eu-central-1", [pl(r).get("region"), pl(r2).get("region")])
    check("AC-699", "D-130: client secretsmanager dựng đúng 1 lần (trước pool), 36 GetSecretValue", b["client_sm"] == 1 and b["get"] == N, [b["client_sm"], b["get"]])

    # ── --keys (kèm một key không có trong tệp) ──
    K = [NAMES[4], NAMES[1], "sit/classforme/khong-co", NAMES[0]]
    a, b = chay("skill", K, BOTO_GIA_TRE="0.005"), chay("so", K, BOTO_GIA_TRE="0.005")
    check("AC-699", "golden --keys: plan và stdout bằng skill (thứ tự theo --keys, dòng «không có trong file»)",
          b["rc"] == 0 and b["plan"] == a["plan"] and b["out"] == a["out"] and [i["secret_key"] for i in pl(b).get("items", [])] == [NAMES[4], NAMES[1], NAMES[0]]
          and "khong-co" in b["out"] and b["get"] == 3, [a["plan"], b["plan"], b["out"][-200:]])

    # ── trễ ngược: secret sau trả trước, thứ tự items vẫn như tệp ──
    a, b = chay("skill", BOTO_GIA_TRE="0.02"), chay("so", BOTO_GIA_TRE="0.02", BOTO_GIA_NGUOC="1")
    check("AC-699", "E-0.1: trễ ngược, items của so vẫn theo thứ tự tệp và bằng skill", b["plan"] == a["plan"] and [i["secret_key"] for i in pl(b).get("items", [])] == NAMES,
          [i["secret_key"] for i in (b["plan"] or {}).get("items", [])][:6])

    # ── đo: 36 secret, trễ 100 ms ──
    a, b = chay("skill", BOTO_GIA_TRE="0.1"), chay("so", BOTO_GIA_TRE="0.1")
    check("AC-699", "D-126: GetSecretValue đồng thời tối đa = 8 ở so, 1 ở skill", b["dinh"] == 8 and a["dinh"] == 1, [b["dinh"], a["dinh"]])
    check("AC-699", "trễ 100 ms: plan vẫn bằng skill", b["plan"] == a["plan"])
    print(f"do   AC-699 36 secret, trễ 100 ms: skill upload {a['giay']:.2f} s, sm_boto so {b['giay']:.2f} s (falsifier PRD > 1,0 s; ghi do.md, không làm cổng)")

    # ── tự chứng (D-131): bản sao skill sửa một chuỗi detail → golden phải lệch ──
    sao = T / "sao" / "scripts" / "aws_sm.py"
    sao.parent.mkdir(parents=True)
    src = SKILL.read_text(encoding="utf-8")
    assert src.count('"giống AWS -> bỏ qua"') == 1
    sao.write_text(src.replace('"giống AWS -> bỏ qua"', '"giong AWS, bo qua"'), encoding="utf-8")
    a, b = chay("skill", skill=sao, BOTO_GIA_TRE="0.002"), chay("so", skill=sao, BOTO_GIA_TRE="0.002")
    check("AC-699", "tự chứng: skill sao sửa chuỗi detail «giống AWS» → golden lệch (so chép vòng quyết định, không gọi lại skill)",
          a["rc"] == b["rc"] == 0 and a["plan"] and b["plan"] and a["plan"]["items"] != b["plan"]["items"], [a["rc"], b["rc"]])

    # ── E-S3: một secret AccessDenied / chờ xoá → cả lệnh hỏng như skill, không plan ──
    for ten, env in (("AccessDenied", {"BOTO_GIA_CAM": NAMES[20]}), ("chờ xoá", {"BOTO_GIA_XOA": NAMES[13]})):
        a, b = chay("skill", BOTO_GIA_TRE="0.002", **env), chay("so", BOTO_GIA_TRE="0.002", **env)
        check("AC-699", f"E-S3: một secret {ten} → skill và so cùng rc ≠ 0, không ghi plan, so nêu tên secret",
              a["rc"] != 0 and b["rc"] != 0 and a["plan"] is None and b["plan"] is None and (NAMES[20] if ten == "AccessDenied" else NAMES[13]) in b["err"], [a["rc"], b["rc"], b["err"][-300:]])

    # ── E-S5: SSO hỏng → cùng rc 3, cùng câu ──
    a, b = chay("skill", BOTO_GIA_STS="het"), chay("so", BOTO_GIA_STS="het")
    check("AC-699", "E-S5: caller_identity SSO hỏng → so rc 3 như skill, cùng stdout, không GetSecretValue", a["rc"] == b["rc"] == 3 and a["out"] == b["out"] and b["get"] == 0 and b["plan"] is None,
          [a["rc"], b["rc"], b["out"][-200:]])
    r = chay("so", skill=T / "khong-co" / "aws_sm.py")
    check("AC-699", "E-S6: --skill trỏ tệp không có → rc ≠ 0, không gọi AWS, không plan", r["rc"] != 0 and r["get"] == 0 and r["plan"] is None and "Could not load" in r["err"], [r["rc"], r["err"][-200:]])

    # ── DRIFT oan: plan của so rồi skill upload --execute --plan ──
    b = chay("so", BOTO_GIA_TRE="0.002")
    LOG.unlink(missing_ok=True)
    x = subprocess.run([sys.executable, str(SKILL), "upload", "--execute", "--plan", str(PLAN)], capture_output=True, text=True, env=ENV, cwd=str(T / "goc"), timeout=60)
    can = [i["secret_key"] for i in pl(b).get("items", []) if i["status"] == "UPDATE"]
    puts = [y[4:] for y in (LOG.read_text().splitlines() if LOG.exists() else []) if y.startswith("put ")]
    check("AC-699", "--execute của skill ngay sau plan của so: mọi key UPDATE [OK], không [DRIFT]", x.returncode == 0 and "[DRIFT]" not in x.stdout and puts == can and len(can) >= 10,
          [x.returncode, x.stdout[-400:], x.stderr[-200:]])
    AWS.write_text(json.dumps(AWSV), encoding="utf-8")

    # ── cầu: sm_push_plan đi sm_ds.plan_upload (`so`), không chạy skill upload dry-run; thiếu skill → «Could not compare» ──
    sys.path.insert(0, str(G))
    (T / "cfg").mkdir()
    SK_GHI = T / "skill_goi.log"
    VO = T / "vo_skill.py"  # vỏ skill: ghi lệnh rồi chạy skill thật (để thấy cầu có gọi skill upload dry-run không); so nạp hàm từ chính vỏ này
    VO.write_text(f"import sys, runpy\nif __name__ == '__main__':\n    open({str(SK_GHI)!r}, 'a').write(' '.join(sys.argv[1:]) + '\\n')\n    sys.argv[0] = {str(SKILL)!r}\n"
                  f"    runpy.run_path({str(SKILL)!r}, run_name='__main__')\nelse:\n    exec(compile(open({str(SKILL)!r}, encoding='utf-8').read(), {str(SKILL)!r}, 'exec'))\n", encoding="utf-8")
    os.environ.update({k: v for k, v in ENV.items() if k not in os.environ or k in ("HOME", "DEVOPS_TOOL_HOME", "AWS_CONFIG_FILE", "PYTHONPATH")})
    os.environ.update(CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_AWS_ENV_TEP=str(T / "aws-env.json"),
                      CAU_AWS_PY=str(VO), BOTO_GIA_TRE="0.002")
    for k in ("AWS_REGION", "AWS_DEFAULT_REGION"):
        os.environ.pop(k, None)
    import du_an  # noqa: E402
    from man.secret.cau import sm  # noqa: E402
    from nguon.aws import sm_ds  # noqa: E402
    if hasattr(du_an, "pin"):
        du_an.pin()
    sm_ds.BOTO_PY = str(BOTO)
    f = sm.config.ROOT / "resources" / du_an.tag() / "sit" / "aws_secrets_sit.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(FILE, f)
    k = sm.sm_push_plan("sit", "cfm-nonprod", known=True)
    goi = SK_GHI.read_text().splitlines() if SK_GHI.exists() else []
    check("AC-699", "cầu: sm_push_plan dry-run qua `so` (skill không chạy upload), 36 mục, UPDATE tích sẵn như cũ",
          not k.get("loi") and len(k.get("muc") or []) == N and not any(x.startswith("upload") for x in goi)
          and {m["key"] for m in k["muc"] if m["ghi"]} == {i["secret_key"] for i in json.loads(sm.push_plans[k["ma"]]["chu"])["items"] if i["status"] == "UPDATE"}, [k.get("loi"), k.get("log", "")[-300:], goi])
    k1 = sm.sm_push_plan("sit", "cfm-nonprod", known=True, keys=[NAMES[4]])
    check("AC-699", "cầu: keys (AC-698) đi qua so, một mục", [m["key"] for m in k1.get("muc") or []] == [NAMES[4]], k1.get("loi"))
    os.environ["BOTO_GIA_CAM"] = NAMES[20]
    k2 = sm.sm_push_plan("sit", "cfm-nonprod", known=True)
    del os.environ["BOTO_GIA_CAM"]
    check("AC-699", "E-S3 ở cầu: một secret AccessDenied → «Could not compare with AWS…» (câu cũ)", str(k2.get("loi", "")).startswith("Could not compare with AWS"), k2.get("loi"))
    cu = sm.aws.SM_PY
    sm.aws.SM_PY = str(T / "khong-co" / "aws_sm.py")
    try:
        k3 = sm.sm_push_plan("sit", "cfm-nonprod", known=True)
    finally:
        sm.aws.SM_PY = cu
    check("AC-699", "E-S6 ở cầu: thiếu skill → «Could not compare», log là câu thiếu bộ tool", str(k3.get("loi", "")).startswith("Could not compare with AWS") and k3.get("log") == sm.config.MISSING_SKILL, k3)
finally:
    shutil.rmtree(T, ignore_errors=True)

print("HỎNG %d" % sai if sai else "AC-699 sm_so_golden: tất cả ok")
sys.exit(1 if sai else 0)

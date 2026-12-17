#!/usr/bin/env python3
"""jenkins_bang_song_song.py — AC-453: `jenkins_cfm.table()` đọc các thư mục env song song (tối đa TABLE_PAR luồng) mà bảng trả về,
lỗi nêu ra và tạm ngừng cụm giống hệt bản tuần tự.

    python3 man/jenkins/tests/jenkins_bang_song_song.py

Falsifier: Jenkins giả trễ 200 ms mỗi lời gọi, 3 env: bảng phải xong dưới 400 ms (tuần tự ~600 ms trở lên), JSON in ra phải đúng từng byte
bảng mong đợi (thứ tự repo, env); env 2 chậm mà 401 còn env 3 nhanh mà 403 thì vẫn nêu 401 của env 2 (lỗi đầu theo thứ tự như tuần tự),
và tệp tạm ngừng ghi 401 cho cụm đó. Không gọi mạng: client Jenkins giả; HOME, DEVOPS_TOOL_HOME trỏ vào thư mục tạm.
"""
import atexit
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-bang-song-song-"))
atexit.register(shutil.rmtree, T, ignore_errors=True)
(T / "goc/.skills/jenkins/scripts").mkdir(parents=True)
shutil.copy(G / "bo-skill/jenkins/scripts/jenkins.py", T / "goc/.skills/jenkins/scripts/jenkins.py")
for k in ("ARGO_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "JIG_KIEM_LAI", "JIG_DU_AN"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"),
                  JIG_KEYCHAIN=str(T / "jig.keychain"), JENKINS_NONPROD_URL="https://jk.example", JENKINS_PROD_URL="https://jk-prod.example")
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


# Mỗi bước một tiến trình con mới như cầu. TRE: env -> giây trễ; LOI: env -> mã HTTP. In dòng cuối {ms, out, loi, calls}.
SETUP = """import io, json, os, sys, time, contextlib, jenkins_cfm as K
K.ENV_ORDER = ['SIT', 'PT', 'UAT', 'PROD']
K.SERVICES = {'api': 1, 'web': 1, 'pay': 1}
K.P.parent_url = lambda url, f: {url.rstrip('/') + '/job/' + f + '/'}
K.to_chuc.cluster = lambda f: 'prod' if f == 'PROD' else 'nonprod'
K.live = lambda which: which != 'prod' or bool(os.environ.get('CO_PROD'))
TRE, LOI = json.loads(os.environ.get('TRE', '{}')), json.loads(os.environ.get('LOI', '{}'))
calls = []
def B(env, so, **k):
    d = {'number': so, 'result': 'SUCCESS', 'building': False, 'timestamp': 1764400000000 + so, 'duration': 1000 * so, 'estimatedDuration': 900 * so,
         'displayName': '#%d abcd%04d' % (so, so), 'url': 'https://jk.example/job/%s/%d/' % (env, so),
         'actions': [{'parameters': [{'name': 'IMAGE_TAG', 'value': 'tag%d' % so}, {'name': 'RC_TAG', 'value': 'rc-%d' % so}]},
                     {'causes': [{'_class': 'hudson.model.Cause$UserIdCause', 'userId': 'u%d' % so, 'userName': 'U %d' % so}]}]}
    d.update(k)
    return d
class Fake:
    def __init__(self, which):
        if which == 'prod' and os.environ.get('PROD_SAI'):
            raise K.WrongCluster('prod')
        self.which, self.url = which, 'https://jk-prod.example' if which == 'prod' else 'https://jk.example'
    def get(self, u, tree=None):
        env = u.rstrip('/').split('/')[-3]
        calls.append(env)
        time.sleep(TRE.get(env, 0.2))
        if env in LOI:
            raise K.J.HttpError(LOI[env], u)
        n = {'SIT': 10, 'PT': 20, 'UAT': 30, 'PROD': 40}[env]
        return {'jobs': [{'name': 'web', 'lastBuild': B(env, n + 1, building=(env == 'PT'))}, {'name': 'khac', 'lastBuild': B(env, n + 9)},
                         {'name': 'api', 'lastBuild': B(env, n + 2)}, {'name': 'pay', 'lastBuild': None}]}
K.jenkins_of = lambda which: K.Guarded(Fake(which), which, Fake(which).url)
K.PAUSE = True
loi, buf = '', io.StringIO()
t = time.monotonic()
try:
    with contextlib.redirect_stdout(buf):
        K.table(os.environ.get('CHI', ''))
except K.J.HttpError as e:
    loi = K.error_kind(e)
except K.WrongCluster as e:
    loi = 'WrongCluster ' + str(e)
ms = int((time.monotonic() - t) * 1000)
print(json.dumps({'ms': ms, 'out': buf.getvalue().strip(), 'loi': loi, 'calls': calls}))
"""


def step(**env) -> dict:
    e = {**os.environ, **{k: (v if isinstance(v, str) else json.dumps(v)) for k, v in env.items()}}
    p = subprocess.run([sys.executable, "-c", SETUP], cwd=G, capture_output=True, text=True, timeout=60, env=e)
    try:
        return json.loads(p.stdout.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return {"ms": 0, "out": "", "loi": "", "calls": [], "stdout": p.stdout[-600:], "stderr": p.stderr[-600:]}


def row(env, so, building=False):
    return {"so": so, "kq": "BUILDING" if building else "SUCCESS", "sha": f"tag{so}", "rc": f"rc-{so}", "luc": 1764400000000 + so,
            "url": f"https://jk.example/job/{env}/{so}/", "ms": None if building else 1000 * so, "uoc": 900 * so, "ai": f"U {so}", "ai_id": f"u{so}",
            "nguyen_nhan": [""], "ngat": []}  # AC-691 (B-16): hai khoá thêm sau khoá cũ; cause không _class action, không shortDescription (Jenkins cũ) → [""]


# Bảng mà bản tuần tự in ra: repo theo thứ tự gặp lần đầu (web trước api), env theo ENV_ORDER.
MONG = json.dumps({"web": {"SIT": row("SIT", 11), "PT": row("PT", 21, True), "UAT": row("UAT", 31)},
                   "api": {"SIT": row("SIT", 12), "PT": row("PT", 22), "UAT": row("UAT", 32)}})
pause_file = T / "goc/jenkins-tam-ngung.json"

k = step()
check("AC-453", "3 env, Jenkins trễ 200 ms: bảng xong dưới 400 ms (tuần tự là 600 ms trở lên)", 0 < k["ms"] < 400, k)
check("AC-453", "bảng in ra giống hệt bản tuần tự, kể cả thứ tự repo và env", k["out"] == MONG and not k["loi"], [k["out"], MONG])
check("AC-453", "mỗi thư mục env đúng một lời gọi; cụm prod chưa có địa chỉ thì không gọi", sorted(k["calls"]) == ["PT", "SIT", "UAT"], k)

# Thứ tự trễ ngược (env đầu chậm nhất): kết quả vẫn ghép theo thứ tự env
k = step(TRE={"SIT": 0.3, "PT": 0.15, "UAT": 0.0})
check("AC-453", "env xong theo thứ tự ngược vẫn ra đúng bảng tuần tự", k["out"] == MONG and not k["loi"], [k["out"], MONG])

# 404 của một env: bỏ qua như cũ
k = step(LOI={"PT": 404})
want = json.loads(MONG)
for r in want.values():
    r.pop("PT")
check("AC-453", "404 (env chưa có thư mục của project): bỏ env đó, các env khác như cũ", k["out"] == json.dumps(want) and not k["loi"], k)

# Lỗi đầu theo thứ tự env được nêu, dù env sau lỗi xong trước
pause_file.unlink(missing_ok=True)
k = step(TRE={"SIT": 0.0, "PT": 0.3, "UAT": 0.0}, LOI={"PT": 401, "UAT": 403})
saved = json.loads(pause_file.read_text(encoding="utf-8")) if pause_file.exists() else {}
check("AC-453", "PT chậm 401, UAT nhanh 403: nêu 401 như bản tuần tự, không in bảng", k["loi"] == "JIG_LOI het_han 401" and not k["out"], k)
check("AC-453", "tạm ngừng cụm nonprod ghi mã 401 (lời gọi SIT thành công chạy cùng lúc không xoá nó)",
      (saved.get("https://jk.example") or {}).get("ma") == 401, saved)
k = step()
check("AC-453", "trong lúc tạm ngừng: cùng câu lỗi, không gửi lời gọi nào", k["loi"] == "JIG_LOI het_han 401" and not k["calls"], k)
pause_file.unlink(missing_ok=True)

k = step(LOI={"UAT": 403})
check("AC-453", "403 của một env: câu «không có quyền» như cũ", k["loi"] == "JIG_LOI quyen 403" and not k["out"], k)
pause_file.unlink(missing_ok=True)

# Lỗi khi dựng client cụm prod (sau các env nonprod): lỗi của env đứng trước vẫn nêu trước, như tuần tự
k = step(CO_PROD="1", PROD_SAI="1", LOI={"SIT": 401})
check("AC-453", "SIT 401 đứng trước lỗi dựng client PROD: nêu 401", k["loi"] == "JIG_LOI het_han 401", k)
pause_file.unlink(missing_ok=True)
k = step(CO_PROD="1", PROD_SAI="1")
check("AC-453", "env nonprod đọc được, client PROD sai cụm: nêu WrongCluster, không in bảng", k["loi"] == "WrongCluster prod" and not k["out"], k)

# Tab Status một env: chỉ đọc env đó
k = step(CHI="PT")
check("AC-453", "table('PT'): chỉ gọi thư mục PT", k["calls"] == ["PT"] and json.loads(k["out"] or "{}") == {"web": {"PT": row("PT", 21, True)}, "api": {"PT": row("PT", 22)}}, k)

print("\n" + ("XANH" if not sai else f"ĐỎ: {sai} mục hỏng"))
sys.exit(1 if sai else 0)

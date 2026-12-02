#!/usr/bin/env python3
"""gia_cmp.py <ROOT> — dựng thư mục gốc giả kiểu edu-ai cho e2e Compare with code của Project khác (FR-141 đến FR-146, AC-221).

Ghi vào <ROOT>: du-an.json (Project eduai-thu: doi_chieu False, chưa có khuôn, 4 repo: NestJS, web Vite, repo trống, Python), tệp secret giả
resources/eduai/{sit,preprod}/aws_secrets_*.json, repo giả ở <ROOT>/../repos-cmp, skill jenkins giả ở <ROOT>/.skills (GitLab dựng từ repo giả:
project, cây, tệp thô, commit, archive; không mạng) và jk_gia.py (thay jenkins_cfm.py qua CAU_JENKINS_PY: tim-du-an trả 4 hàng, lệnh khác báo lỗi).
Mọi value là chữ giả. Không đọc dữ liệu thật, không gọi GitLab, Jenkins, AWS, Argo.
"""
import json
import sys
from pathlib import Path

ROOT = Path(sys.argv[1]).resolve()
REPOS = ROOT.parent / "repos-cmp"
MA, TAG = "eduai-thu", "eduai"
TEP = {
    "ai-store": {"package.json": json.dumps({"name": "ai-store", "dependencies": {"@nestjs/core": "11", "@nestjs/config": "4"}}),
                 ".env.example": "PORT=3000\nAI_API_KEY=gia-khong-duoc-lo\nDB_HOST=\nDECLARED_ONLY=1\n",
                 "src/main.ts": "import { ConfigService } from '@nestjs/config';\nexport function boot(config: ConfigService) {\n  const port = config.get<number>('PORT', 3008);\n"
                                "  const key = config.getOrThrow<string>('AI_API_KEY');\n  const must = config.getOrThrow<string>('MUST_HAVE');\n  const db = process.env.DB_HOST ?? 'localhost';\n"
                                "  const cache = process.env.CACHE_URL ?? 'http://localhost:6379';\n  return { port, key, must, db, cache };\n}\n"},
    "workshop-web": {"package.json": json.dumps({"name": "workshop-web", "devDependencies": {"vite": "7"}}), ".env.example": "VITE_API_URL=\n",
                     "src/lib/api.ts": "export const u = import.meta.env.VITE_API_URL;\nexport const d = import.meta.env.DEV;\n"},
    "eaw-payment": {"README.md": "# payment\n", "AGENTS.md": "x\n"},
    "py-svc": {"pyproject.toml": "[project]\nname='x'\n", "app/settings.py": "import os\nX = os.environ.get('DATABASE_URL')\n"},
}
for r, ds in TEP.items():
    for d, chu in ds.items():
        f = REPOS / r / d
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(chu, encoding="utf-8")
REPO = {r: {"nhom": "boundaries" if r != "workshop-web" else "experiences", "jenkins": f"AEH/edu/{{env}}/eduai/b/{r}", "gitlab": f"aehtechx/edu/eduai/b/{r}"} for r in TEP}
P = {"ma": MA, "ten": "EduAI thu", "sm_tag": TAG, "envs": ["SIT", "UAT", "PREPROD"], "doi_chieu": False, "gitlab_nhom": "aehtechx/edu/eduai", "repos": REPO}
ROOT.mkdir(parents=True, exist_ok=True)
(ROOT / "du-an.json").write_text(json.dumps({"dang": MA, "ds": [P], "ghi_de": {}}, indent=1), encoding="utf-8")
for env in ("sit", "preprod"):
    d = ROOT / "resources" / TAG / env
    d.mkdir(parents=True, exist_ok=True)
    f = d / f"aws_secrets_{env}.json"
    f.write_text(json.dumps([{"secret_key": f"{env}/saas/agentic-development/ai-store", "secret_value": {"PORT": "3000", "EXTRA_ONE": "gia-gt"}},
                             {"secret_key": f"{env}/saas/agentic-development/workshop-web", "secret_value": {"VITE_API_URL": "https://gia.local"}}]), encoding="utf-8")
    f.chmod(0o600)
SK = ROOT / ".skills/jenkins/scripts"
SK.mkdir(parents=True, exist_ok=True)
(SK / "jenkins.py").write_text(f"""import io,tarfile,urllib.parse
from pathlib import Path
R=Path({str(REPOS)!r})
class HttpError(Exception):
    def __init__(s,code,url='',body=''): super().__init__(f'HTTP {{code}}'); s.code=code
def enc(x): return urllib.parse.quote(x,safe='')
def cfg_url(k): return 'https://gitlab.invalid'
def _repo(p): return R/urllib.parse.unquote(p.split('projects/')[1].split('/repository')[0].split('?')[0]).split('/')[-1]
def _tep(r): return sorted(f for f in r.rglob('*') if f.is_file())
class GitLab:
    _tok='t'
    def get(s,p):
        r=_repo(p)
        if not r.is_dir(): raise HttpError(404,p)
        if '/repository/commits/' in p: return {{'short_id':'abc1234','id':'abc1234'+'0'*33,'committed_date':'2026-11-20T00:00:00Z'}}
        if '/repository/tree' in p:
            n=int(urllib.parse.parse_qs(p.split('?',1)[1])['page'][0]); ds=[{{'type':'blob','path':str(f.relative_to(r))}} for f in _tep(r)]
            return ds[(n-1)*100:n*100]
        return {{'default_branch':'main'}}
def http(m,url,h,timeout=0):
    r=_repo(url)
    if '/archive.tar.gz' in url:
        b=io.BytesIO()
        with tarfile.open(fileobj=b,mode='w:gz') as tf:
            for f in _tep(r): tf.add(f,arcname=r.name+'-abc1234/'+str(f.relative_to(r)))
        return 200,{{}},b.getvalue()
    if '/repository/files/' in url:
        f=r/urllib.parse.unquote(url.split('/repository/files/')[1].split('/raw')[0])
        if f.is_file(): return 200,{{}},f.read_bytes()
    raise HttpError(404,url)
""", encoding="utf-8")
(ROOT / "jk_gia.py").write_text(  # hàng của Find: envs rỗng để cầu không gọi Argo (argo_token.py) trong e2e
    "import json,sys\nif sys.argv[1:2]==['tim-du-an']:\n"
    f"    print(json.dumps({{'hang':[{{'repo':r,'nhom':m['nhom'],'jenkins':m['jenkins'],'gitlab':m['gitlab'],'envs':[],'bang_chung':'link'}} for r,m in {json.dumps(REPO)}.items()],'gitlab_nhom':'aehtechx/edu/eduai','goi_y':'eduai'}}))\n"
    "else:\n    print('JIG_LOI khong_toi 0'); sys.exit(1)\n", encoding="utf-8")
print(ROOT)

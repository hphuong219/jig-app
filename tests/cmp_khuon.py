#!/usr/bin/env python3
"""cmp_khuon.py — FR-141 đến FR-146 (AC-212 đến AC-219, AC-223): Compare with code cho Project khác ClassForMe.

    python3 tests/cmp_khuon.py

Không gọi GitLab, Jenkins, AWS thật: skill jenkins giả ở <ROOT>/.skills (GitLab dựng từ repo mẫu trong thư mục tạm: cây, tệp thô, archive),
doi_chieu_env.py và quet_kha_nang.py chạy thật như cầu gọi. HOME, DEVOPS_TOOL_HOME, Keychain đều trong thư mục tạm.
Value trong tệp secret và .env.example là giả và được dò xem có lọt ra không. JIG_GOC: chạy cùng phép thử trên cây khác (tests/cmp_loi.py).
"""
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

G = Path(os.environ.get("JIG_GOC") or Path(__file__).resolve().parent.parent)
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-cmp-"))
ROOT = T / "goc"
sai = 0
LO = ("gia-khong-duoc-lo", "gia-gt-sit", "weird-mode-gia")  # value giả: không được có trong kết quả, trang, nhật ký


def check(ma: str, ten: str, ok, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + f"{ma} {ten}" + (f"  ({json.dumps(them, ensure_ascii=False, default=str)[:600]})" if not ok else ""), flush=True)
    sai += not ok


def repo(ten: str, tep: dict) -> Path:
    goc = T / "repos" / ten
    for duong, chu in tep.items():
        f = goc / duong
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(chu, encoding="utf-8")
    goc.mkdir(parents=True, exist_ok=True)
    return goc


NEST = json.dumps({"name": "ai-store", "dependencies": {"@nestjs/core": "11", "@nestjs/config": "4"}})
MAIN = """import { ConfigService } from '@nestjs/config';
export function boot(config: ConfigService, group: string) {
  const port = config.get<number>('PORT', 3008);
  const key = config.getOrThrow<string>('AI_API_KEY');
  const must = config.getOrThrow<string>('MUST_HAVE');
  const db = process.env.DB_HOST ?? 'localhost';
  const ssl = process.env.REDIS_SSLMODE;
  const rport = process.env.REDIS_PORT;
  const cache = process.env.CACHE_URL ?? 'http://localhost:6379';
  if (!process.env.MODE_X_KEY && process.env.MODE === 'x') throw new Error('need MODE_X_KEY');
  const q = process.env['AI_DAILY_QUOTA_' + group];
  return { port, key, must, db, ssl, rport, cache, q };
}
"""
repo("ai-store", {"package.json": NEST, ".env.example": "PORT=3000\nAI_API_KEY=gia-khong-duoc-lo\nDB_HOST=\nDECLARED_ONLY=1\n", "src/main.ts": MAIN,
                  "src/main.spec.ts": "process.env.ONLY_IN_TEST\n", "vite.config.ts": "process.env.ONLY_TOOL\n"})
repo("workshop-web", {"package.json": json.dumps({"name": "workshop-web", "devDependencies": {"vite": "7"}}), ".env.example": "VITE_API_URL=\n",
                      "src/lib/api.ts": "export const u = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';\nexport const r = import.meta.env.VITE_REQUIRED_X;\nexport const d = import.meta.env.DEV && import.meta.env.MODE;\n"})
repo("eaw-payment", {"README.md": "# payment\n", "AGENTS.md": "x\n"})
repo("py-svc", {"pyproject.toml": "[project]\nname='x'\n", "app/settings.py": "import os\nX = os.environ.get('DATABASE_URL')\n"})
HONG_GITLAB = T / "gitlab-hong"  # có tệp này thì GitLab giả trả 401 cho mọi yêu cầu (token hết hạn)

# ── skill jenkins giả: GitLab dựng từ T/repos; chỉ những gì doi_chieu_env.py và quet_kha_nang.py gọi
SK = ROOT / ".skills/jenkins/scripts"
SK.mkdir(parents=True)
(SK / "jenkins.py").write_text(f"""import io,json,os,tarfile,urllib.parse
from pathlib import Path
R=Path({str(T / 'repos')!r}); H=Path({str(HONG_GITLAB)!r})
class HttpError(Exception):
    def __init__(s,code,url='',body=''): super().__init__(f'HTTP {{code}}'); s.code=code
def enc(x): return urllib.parse.quote(x,safe='')
def cfg_url(k): return 'https://gitlab.invalid'
def _repo(p):
    pid=urllib.parse.unquote(p.split('projects/')[1].split('/repository')[0].split('?')[0])
    return R/pid.split('/')[-1]
def _tep(r): return sorted(f for f in r.rglob('*') if f.is_file())
class GitLab:
    _tok='t'
    def __init__(s): pass
    def get(s,p):
        if H.exists(): raise HttpError(401,p)
        r=_repo(p)
        if not r.is_dir(): raise HttpError(404,p)
        if '/repository/commits/' in p: return {{'short_id':'abc1234','id':'abc1234'+'0'*33,'committed_date':'2026-11-20T00:00:00Z'}}
        if '/repository/tree' in p:
            q=urllib.parse.parse_qs(p.split('?',1)[1]); n=int(q['page'][0])
            ds=[{{'type':'blob','path':str(f.relative_to(r))}} for f in _tep(r)]
            return ds[(n-1)*100:n*100]
        return {{'default_branch': 'main' if any(f.suffix in ('.ts','.js','.go','.py','.json') for f in _tep(r)) or r.name=='eaw-payment' else None}}
def http(m,url,h,timeout=0):
    if H.exists(): raise HttpError(401,url)
    r=_repo(url)
    if '/archive.tar.gz' in url:
        b=io.BytesIO()
        with tarfile.open(fileobj=b,mode='w:gz') as tf:
            for f in _tep(r): tf.add(f,arcname=r.name+'-abc1234/'+str(f.relative_to(r)))
        return 200,{{}},b.getvalue()
    if '/repository/files/' in url:
        f=r/urllib.parse.unquote(url.split('/repository/files/')[1].split('/raw')[0])
        if not f.is_file(): raise HttpError(404,url)
        return 200,{{}},f.read_bytes()
    raise HttpError(404,url)
""", encoding="utf-8")

MA = "eduai-workshop-adlc"
REPOS = {r: {"nhom": n, "jenkins": f"AEH/edu/{{env}}/eduai/{n}/{r}", "gitlab": f"aehtechx/edu/eduai/{n}/{r}"}
         for r, n in (("ai-store", "boundaries"), ("workshop-web", "experiences"), ("eaw-payment", "boundaries"), ("py-svc", "boundaries"))}
P0 = {"ma": MA, "ten": "EduAI", "sm_tag": "eduai", "envs": ["SIT", "UAT", "PREPROD"], "doi_chieu": False, "gitlab_nhom": "aehtechx/edu/eduai", "repos": REPOS}
ROOT.mkdir(parents=True, exist_ok=True)
(ROOT / "du-an.json").write_text(json.dumps({"dang": MA, "ds": [P0], "ghi_de": {}}), encoding="utf-8")
GIA_JK = T / "jk_gia.py"  # thay jenkins skill của runner (tim-du-an, bảng): cầu không gọi Jenkins
GIA_JK.write_text("import json,sys\nprint(json.dumps({'hang':[{'repo':r,'nhom':'boundaries','jenkins':'AEH/edu/{env}/eduai/boundaries/'+r,'gitlab':'aehtechx/edu/eduai/boundaries/'+r,"
                  "'envs':['SIT','UAT','PREPROD'],'bang_chung':'link'} for r in ('ai-store','workshop-web','eaw-payment','py-svc')],'gitlab_nhom':'aehtechx/edu/eduai','goi_y':'eduai'}))\n", encoding="utf-8")
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(ROOT), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_PY=str(T / "khong-co.py"), CAU_NGUON=str(T / "nguon"), JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))
os.environ.pop("JIG_SKILLS", None)
os.environ.pop("JIG_DU_AN", None)


def secret(env: str, items: dict) -> Path:
    d = ROOT / "resources/eduai" / env
    d.mkdir(parents=True, exist_ok=True)
    f = d / f"aws_secrets_{env}.json"
    f.write_text(json.dumps([{"secret_key": f"{env}/saas/agentic-development/{r}", "secret_value": v} for r, v in items.items()]), encoding="utf-8")
    f.chmod(0o600)
    return f


SIT = {"ai-store": {"PORT": "3000", "REDIS_SSLMODE": "weird-mode-gia", "EXTRA_ONE": "gia-gt-sit", "MUST_HAVE": "gia-gt-sit"}, "workshop-web": {"VITE_API_URL": "https://gia"}}
UAT = {"ai-store": {"PORT": "3000", "REDIS_SSLMODE": "weird-mode-gia"}, "workshop-web": {"VITE_API_URL": "https://gia"}}
for e, v in (("sit", SIT), ("uat", UAT), ("preprod", UAT)):
    secret(e, v)

try:
    import doc_env_node as N  # noqa: E402
    import khuon_env as KE  # noqa: E402
    import kiem_env as K  # noqa: E402
    import quet_kha_nang as Q  # noqa: E402

    # ── AC-214: khuôn chung từ bộ đọc Node
    b = KE.tu_node(N.doc(T / "repos/ai-store"), "ai-store")
    js = json.dumps(b, ensure_ascii=False)
    check("AC-214", "khuôn chung: phien_ban 1, bắt buộc getOrThrow, mặc định get(…, 3008), chỗ đọc tệp:dòng",
          b["phien_ban"] == 1 and b["bien"]["AI_API_KEY"]["bat_buoc"] is True and b["bien"]["PORT"]["mac_dinh"] == "3008" and b["bien"]["PORT"]["cho"] == ["src/main.ts:3"], b)
    check("AC-214", "bắt buộc có điều kiện thành «khi:…»; tên ráp lúc chạy chỉ ghi tiền tố, không đoán tên",
          str(b["bien"]["MODE_X_KEY"]["bat_buoc"]).startswith("khi:") and b["dong"] and b["dong"][0]["tien_to"] == "AI_DAILY_QUOTA_" and not any(t.startswith("AI_DAILY_QUOTA_") for t in b["bien"]), b)
    check("AC-214", "tệp test và tệp công cụ không tính; .env.example chỉ có tên, value không lọt",
          "ONLY_IN_TEST" not in b["bien"] and "ONLY_TOOL" not in b["bien"] and b["mau_env"] == {".env.example": ["PORT", "AI_API_KEY", "DB_HOST", "DECLARED_ONLY"]} and "gia-khong-duoc-lo" not in js, b)
    N.KHAI_TS[("cu", 0)], N.THAY[("cu", "x", 0)] = "env: NodeJS.ProcessEnv", [(0, None, True, None, "cu.ts")]
    w = KE.tu_node(N.doc(T / "repos/workshop-web"), "workshop-web", "web")
    check("AC-214", "bộ đọc Node xoá bộ đệm theo id(tệp) ở đầu mỗi lượt (đọc nhiều repo trong một tiến trình không lẫn tệp của repo trước)",
          ("cu", 0) not in N.KHAI_TS and ("cu", "x", 0) not in N.THAY, "")
    check("AC-216", "web Vite: chỉ tên, không bắt buộc, không mặc định, tin cậy «đoán»; DEV, MODE của Vite không phải biến môi trường",
          set(w["bien"]) == {"VITE_API_URL", "VITE_REQUIRED_X"} and all(x["bat_buoc"] is False and x["mac_dinh"] is None and x["tin_cay"] == "doan" for x in w["bien"].values()), w)
    sk = KE.tu_node({"dich": [{"bien": [{"ten": "JWT_SECRET", "bat_buoc": False, "mac_dinh": "dev-secret-gia", "vi_tri": ["a.ts:1"], "cach": ["process.env"]}]}]}, "x")
    check("AC-214", "mặc định của biến có tên bí mật ghi «…», không ghi chữ trong mã", sk["bien"]["JWT_SECRET"]["mac_dinh"] == "…", sk)

    # ── AC-218: tiền tố nguồn ngoài khai tay
    check("AC-218", "nguồn ngoài: «DB_» và «REDIS_*» là tiền tố, tên đầy đủ khớp đúng tên, rỗng không khớp gì",
          KE.la_ngoai("DB_HOST", ["DB_"]) and KE.la_ngoai("REDIS_PORT", ["REDIS_*"]) and KE.la_ngoai("API_KEY", ["API_KEY"]) and not KE.la_ngoai("API_KEY_2", ["API_KEY"])
          and not KE.la_ngoai("DBX", ["DB_"]) and not KE.la_ngoai("DB_HOST", ["", " "]), "")

    # ── AC-215: lõi so với khuôn node: bắt buộc chỉ ⚠, luật của ClassForMe không áp
    code, merge, ngoai = KE.vao_kiem({"ai-store": b}, ["DB_"])
    K.HIDDEN_VALUE = True
    import contextlib
    with contextlib.redirect_stdout(io.StringIO()):
        res, _ = K.check("uat", {"ai-store": UAT["ai-store"]}, {"sit": {"ai-store": SIT["ai-store"]}}, code, set(), ngoai, merge)
    cross = res.pop("_kiem_cheo"), res.pop("_vang_key")
    r = KE.hau_kiem(res["ai-store"], b)
    js = json.dumps(r, ensure_ascii=False)
    check("AC-215", "bắt buộc thiếu (getOrThrow) vào ⚠ bat_buoc_canh_bao, không vào ❌ bat_buoc_thieu; có ở env tham chiếu vẫn là ⚠",
          sorted(str(x).split(" ")[0] for x in r["bat_buoc_canh_bao"]) == ["AI_API_KEY", "MUST_HAVE"] and r["bat_buoc_thieu"] == []
          and not any(str(x).startswith("MUST_HAVE") for x in r["thieu_so_tham_chieu"]), r)
    check("AC-215", "mặc định localhost: ⚠ mac_dinh_local_canh_bao, không ❌ mac_dinh_local", r["mac_dinh_local"] == [] and any(x.startswith("CACHE_URL") for x in r["mac_dinh_local_canh_bao"]), r)
    check("AC-215", "luật giá trị của ClassForMe không áp (REDIS_SSLMODE lạ không là gia_tri_sai), mặc định chung REDIS_PORT=6379 không áp",
          r["gia_tri_sai"] == [] and "REDIS_PORT" in r["khong_mac_dinh"] and not any(x.startswith("REDIS_PORT") for x in r["mac_dinh"]), r)
    check("AC-218", "DB_HOST cấp từ nguồn ngoài (tiền tố DB_): nguon_ngoai, không là lỗi", "DB_HOST" in r["nguon_ngoai"], r)
    check("AC-215", "kiểm chéo của ClassForMe không chạy cho khuôn node; có điều kiện vào co_dieu_kien", cross[0] == [] and "MODE_X_KEY" in r["co_dieu_kien"], [cross, r])
    check("AC-223", ".env.example: khai mà mã không đọc, mã đọc mà không khai (nhóm thông tin)",
          r["khai_khong_doc"] == ["DECLARED_ONLY"] and "MUST_HAVE" in r["doc_khong_khai"] and "PORT" not in r["doc_khong_khai"], r)
    check("AC-214", "kết quả so không có value của tệp secret", not any(x in js for x in LO), r)
    q_cfm = type("Q", (), {})()
    for n in ("condition", "by_flag", "default", "kind", "implicit", "has", "stream"):
        setattr(q_cfm, n, {})
    q_cfm.stream_tg = set()
    with contextlib.redirect_stdout(io.StringIO()):
        rc, _ = K.check("uat", {"ai-store": UAT["ai-store"]}, {}, {"ai-store": ({"REDIS_SSLMODE", "REDIS_PORT"}, set())}, set(), set(), q_cfm)
    check("AC-219", "khuôn cfm (không có thuộc tính khuon) giữ luật cũ: REDIS_SSLMODE lạ là gia_tri_sai, REDIS_PORT có mặc định chung",
          any(x.startswith("REDIS_SSLMODE") for x in rc["ai-store"]["gia_tri_sai"]) and "REDIS_PORT = 6379" in rc["ai-store"]["mac_dinh"], rc)

    # ── AC-212: bộ quét khả năng, nguồn GitLab (API giả trong tiến trình)
    sys.path.insert(0, str(SK))
    import jenkins as JG  # noqa: E402  skill giả ở trên

    gl = JG.GitLab()
    tho = lambda d: JG.http("GET", "https://gitlab.invalid/api/v4/" + d, {})[2]  # noqa: E731
    k = Q.quet(Q.GitLab(gl.get, tho, "aehtechx/edu/eduai/boundaries/ai-store", JG.enc), "ai-store")
    check("AC-212", "GitLab: repo NestJS «có thể», khuôn node, bằng chứng tệp:dòng, value .env.example không lọt",
          k["muc"] == "co_the" and k["khuon_goi_y"] == "node" and any("src/main.ts:" in x for x in k["bang_chung"]) and "gia-khong-duoc-lo" not in json.dumps(k), k)
    k = Q.quet(Q.GitLab(gl.get, tho, "aehtechx/edu/eduai/boundaries/eaw-payment", JG.enc), "eaw-payment")
    check("AC-216", "GitLab: repo chưa có mã là «chưa đánh giá được: repo trống», gon() có cờ trong", k["muc"] == "chua_danh_gia" and Q.gon(k)["trong"] is True, k)
    k = Q.quet(Q.GitLab(gl.get, tho, "aehtechx/edu/eduai/boundaries/khong-co", JG.enc), "khong-co")
    check("AC-212", "GitLab 404: «chưa đánh giá được», không ném lỗi", k["muc"] == "chua_danh_gia" and "GitLab 404" in k["ly_do"], k)
    many = repo("nhieu", {**{f"src/m{i:03d}.ts": "export const x = 1;\n" for i in range(230)}, "package.json": "{}"})
    src = Q.GitLab(gl.get, tho, "x/nhieu", JG.enc)
    ds, cat = src.liet_ke(3000)
    check("AC-212", "GitLab: cây nhiều trang (100 mục mỗi trang) đọc đủ; giới hạn số tệp liệt kê thì dừng và báo cắt",
          len(ds) == 231 and not cat and src.liet_ke(150)[1] is True and len(src.liet_ke(150)[0]) == 150, len(ds))

    # ── chạy như cầu: quet_kha_nang.py --gitlab (skill giả qua DEVOPS_TOOL_HOME/.skills)
    def scan_cli(paths):
        p = subprocess.run([sys.executable, str(G / "quet_kha_nang.py"), "--gitlab"], input=json.dumps({"repos": paths}), capture_output=True, text=True, timeout=120, cwd=str(G))
        return json.loads(p.stdout.strip().splitlines()[-1]) if p.stdout.strip() else {"rc": p.returncode, "err": p.stderr[-500:]}

    kn = scan_cli({r: m["gitlab"] for r, m in REPOS.items()})
    muc = {r: x["muc"] for r, x in (kn.get("repos") or {}).items()}
    check("AC-212", "--gitlab: bốn repo, mỗi repo một mức (NestJS có thể, Vite một phần, repo trống, Python chưa hỗ trợ); cờ doi_chieu đề xuất bật",
          muc == {"ai-store": "co_the", "workshop-web": "mot_phan", "eaw-payment": "chua_danh_gia", "py-svc": "chua_ho_tro"} and kn["tong"]["doi_chieu_goi_y"] is True, kn)
    check("AC-212", "--gitlab: kết quả gọn không có mã, không có value", "gia-khong-duoc-lo" not in json.dumps(kn) and all(set(x) <= {"muc", "khuon", "ngon_ngu", "khung", "ly_do", "bang_chung", "so_khai", "trong"} for x in kn["repos"].values()), kn)

    # ── cầu: Setup (Find, Add, Update, Scan again), Compare, Fill, Overview
    from cau import config, owner, project, runner  # noqa: E402
    from man.secret.cau import matrix, sm
    import du_an  # noqa: E402

    assert str(config.ROOT).startswith(str(T)), config.ROOT
    runner.JK = str(GIA_JK)
    project.subprocess.run.__module__  # noqa: B018  dùng thật
    argo_goi = []
    goc_run = project.subprocess.run

    def run_gia(cmd, *a, **k):  # argo_token.py doi-chieu: không gọi Argo thật
        if "argo_token.py" in " ".join(map(str, cmd)):
            argo_goi.append(cmd)
            return subprocess.CompletedProcess(cmd, 0, json.dumps({"loi": "dang-nhap"}), "")
        return goc_run(cmd, *a, **k)

    project.subprocess.run = run_gia
    with du_an.scope(MA):
        du_an.pin()
        k = project.searched("https://gitlab.invalid/aehtechx/edu/eduai")
        check("AC-212", "Find: mỗi hàng có kha_nang theo mức, có tóm tắt Project", {h["repo"]: (h.get("kha_nang") or {}).get("muc") for h in k.get("hang", [])}
              == {"ai-store": "co_the", "workshop-web": "mot_phan", "eaw-payment": "chua_danh_gia", "py-svc": "chua_ho_tro"} and k["kha_nang"]["doi_chieu_goi_y"] is True, k)
    HONG_GITLAB.touch()
    with du_an.scope(MA):
        du_an.pin()
        k2 = project.searched("https://gitlab.invalid/aehtechx/edu/eduai")
    HONG_GITLAB.unlink()
    check("AC-212", "GitLab từ chối (token hết hạn): hàng vẫn có, mọi repo «chưa đánh giá được», không chặn Find",
          len(k2.get("hang", [])) == 4 and all((h.get("kha_nang") or {}).get("muc") == "chua_danh_gia" for h in k2["hang"]), k2)
    goc_scan = project.SCAN_PY
    project.SCAN_PY = str(T / "khong-co-quet.py")  # bộ quét không chạy được (tệp mất, python hỏng): Find vẫn ra hàng
    with du_an.scope(MA):
        du_an.pin()
        k3 = project.searched("https://gitlab.invalid/aehtechx/edu/eduai")
    project.SCAN_PY = goc_scan
    check("AC-212", "bộ quét không chạy được: Find vẫn ra bốn hàng, mỗi hàng «chưa đánh giá được» kèm lý do",
          len(k3.get("hang", [])) == 4 and all((h.get("kha_nang") or {}).get("muc") == "chua_danh_gia" and h["kha_nang"]["ly_do"] for h in k3["hang"]), k3)
    with du_an.scope(MA):
        du_an.pin()
        project.searched("https://gitlab.invalid/aehtechx/edu/eduai")
        a = project.added("EduAI copy", "eduai-copy", "eduai", ["ai-store", "workshop-web", "eaw-payment"], select=False)
    p = du_an.find("eduai-copy") or {}
    kh = du_an.khuon(p) or {}
    check("AC-213", "Add: khuôn lưu vào du-an.json theo repo được chọn, Compare bật vì có repo «có thể»",
          a.get("ok") and p.get("doi_chieu") is True and set(kh.get("repos") or {}) == {"ai-store", "workshop-web", "eaw-payment"} and kh["repos"]["eaw-payment"]["trong"] is True, [a, p])
    check("AC-213", "repo so được: chỉ repo «có thể» hay «một phần» có khuôn node, web (repo trống không so)", du_an.compared_repos(p) == ["ai-store", "workshop-web"], du_an.compared_repos(p))
    with du_an.scope(MA):
        du_an.pin()
        project.searched("https://gitlab.invalid/aehtechx/edu/eduai")
        a = project.added("Only web", "chi-web", "eduai", ["workshop-web", "py-svc"], select=False)
    check("AC-213", "chỉ có repo «một phần»/«chưa hỗ trợ»: khuôn vẫn lưu, Compare không tự bật", a.get("ok") and (du_an.find("chi-web") or {}).get("doi_chieu") is False, du_an.find("chi-web"))
    # nguồn ngoài khai tay trong du-an.json; quét lại giữ nguyên
    d = json.loads((ROOT / "du-an.json").read_text())
    for x in d["ds"]:
        if x["ma"] == "eduai-copy":
            x["khuon"]["nguon_ngoai"] = ["DB_", "REDIS_*", "bad prefix", 7]
    (ROOT / "du-an.json").write_text(json.dumps(d))
    check("AC-218", "nguon_ngoai: mục không phải tên HOA_SO_ bị bỏ khi đọc", (du_an.khuon(du_an.find("eduai-copy")) or {}).get("nguon_ngoai") == ["DB_", "REDIS_*"], du_an.khuon(du_an.find("eduai-copy")))
    with du_an.scope("eduai-copy"):
        du_an.pin()
        rs = project.rescan()
    check("AC-213", "Scan code again: ghi khuôn mới, giữ nguon_ngoai khai tay, trả mức từng repo",
          rs.get("ok") and (du_an.khuon(du_an.find("eduai-copy")) or {}).get("nguon_ngoai") == ["DB_", "REDIS_*"] and rs["kha_nang"]["ai-store"]["muc"] == "co_the", rs)
    with du_an.scope("classforme"):
        du_an.pin()
        rc_cfm = project.rescan()
    check("AC-219", "ClassForMe không quét lại: dùng khuôn viết sẵn trong mã", "built-in" in rc_cfm.get("loi", ""), rc_cfm)
    check("AC-219", "khuôn ClassForMe là cfm, repo so là 12 repo như trước", du_an.khuon(du_an.find("classforme")) == {"kieu": "cfm"}
          and sorted(du_an.compared_repos(du_an.find("classforme"))) == sorted(du_an.CFM_GROUP), du_an.compared_repos(du_an.find("classforme")))
    check("AC-213", "du-an.json hỏng phần khuôn: Compare tắt như trước 1.21, không ném lỗi", du_an.khuon({**P0, "khuon": {"repos": "x"}}) is None and du_an.khuon(P0) is None, "")

    # Compare with code thật (doi_chieu_env.py) cho Project khác
    def compare(ma, env, mode="main"):
        with du_an.scope(ma):
            du_an.pin()
            r = sm.start_compare(env, mode)
            if r.get("loi"):
                return r, None
            for _ in range(1200):
                if not sm.compare_lock.locked():
                    break
                __import__("time").sleep(0.1)
            return r, sm.read_compare(env, mode)

    # M-ST15: quét mã chạy nền lúc thêm workspace; hỏng hay chưa xong thì Compare quét bù đúng các repo thiếu
    that, goi = project.scan_code, []
    project.scan_code = lambda paths, *a: {"loi": "Could not reach GitLab", "repos": {r: {"muc": "chua_danh_gia", "khuon": "", "ly_do": "Could not reach GitLab"} for r in paths}, "tong": {"dem": {}}}
    r0, k0 = compare(MA, "uat")
    check("AC-214", "Project chưa có khuôn: Compare quét mã trước; quét hỏng thì nói lý do, trả khoá, còn bấm lại được",
          r0.get("ok") and "Could not reach GitLab" in (k0 or {}).get("loi", "") and not sm.compare_lock.locked() and du_an.compare_on(du_an.find(MA)), [r0, k0])
    project.scan_code = lambda paths, *a: (goi.append(sorted(paths)), that(paths))[1]
    r0, k0 = compare(MA, "uat")
    check("AC-214", "Compare lần sau quét lại rồi so luôn trong cùng lượt", r0.get("ok") and k0 and k0.get("dich") and goi == [sorted(REPOS)], [r0, k0, goi])
    r0, k0 = compare(MA, "uat")
    check("AC-214", "đã quét xong thì Compare không quét lại", r0.get("ok") and k0 and k0.get("dich") and len(goi) == 1, goi)
    project.scan_code = that
    with du_an.scope(MA):
        x = {**du_an.current(), "doi_chieu": False, "khuon": {"kieu": "node", "repos": {r: {"muc": "chua_ho_tro", "khuon": "", "ly_do": ""} for r in REPOS}}}
    check("AC-214", "quét rồi mà không repo nào so được: Compare vẫn tắt", not du_an.compare_on(x), x)
    r, kq = compare("eduai-copy", "uat")
    js = json.dumps(kq, ensure_ascii=False)
    check("AC-214", "Compare chạy doi_chieu_env.py thật: hai repo so, kéo theo đường GitLab của Project",
          r.get("ok") and kq and set(kq["dich"]) == {"ai-store", "workshop-web"} and kq["nguon"]["ai-store"].get("sha") == "abc1234" and kq.get("khuon") == "node", kq)
    check("AC-216", "nhãn repo: workshop-web «một phần», eaw-payment «repo trống» (không có dich, không phải lỗi)",
          kq["nguon"]["workshop-web"].get("nhan") == "mot_phan" and kq["nguon"]["eaw-payment"].get("nhan") == "repo_trong" and "eaw-payment" not in kq["vang_key"], kq["nguon"])
    check("AC-215", "kết quả thật: bắt buộc thiếu ⚠, không có ❌ bat_buoc_thieu, DB_HOST nguồn ngoài",
          {str(x).split(" ")[0] for x in kq["dich"]["ai-store"]["bat_buoc_canh_bao"]} == {"AI_API_KEY", "MUST_HAVE"} and kq["dich"]["ai-store"]["bat_buoc_thieu"] == [] and "DB_HOST" in kq["dich"]["ai-store"]["nguon_ngoai"], kq["dich"])
    check("AC-214", "kết quả Compare không có value nào của tệp secret hay .env.example", not any(x in js for x in LO + ("https://gia",)), "")
    check("AC-217", "UAT không có ghi chú PREPROD; nguồn ngoài nêu tiền tố", not any("manifest" in x for x in kq.get("ghi_chu", [])) and any("DB_" in x for x in kq.get("ghi_chu", [])), kq.get("ghi_chu"))
    _, kp = compare("eduai-copy", "preprod")
    check("AC-217", "PREPROD: ghi chú không có lớp manifest, so với mã và .env.example", kp and any("PREPROD has no manifest layer" in x for x in kp.get("ghi_chu", [])), kp and kp.get("ghi_chu"))
    with du_an.scope("eduai-copy"):
        du_an.pin()
        f = sm.sm_fields("preprod")
        m = matrix.matrix()
        br = matrix.byte_rules()
    s_ai = next((s for s in f.get("service", []) if s["ten"] == "ai-store"), {})
    s_web = next((s for s in f.get("service", []) if s["ten"] == "workshop-web"), {})
    tr = {d["ten"]: d for d in s_ai.get("truong", [])}
    check("AC-215", "Fill: biến bắt buộc thiếu có can và canh_bao (chip ⚠, không chặn), nhãn ⚠ «required by code (warning)»",
          tr.get("AI_API_KEY", {}).get("can") is True and tr["AI_API_KEY"].get("canh_bao") is True and ["vua", "required by code (warning)"] in tr["AI_API_KEY"]["the"], tr.get("AI_API_KEY"))
    check("AC-216", "Fill: service web mang nhãn mot_phan", s_web.get("nhan") == "mot_phan", s_web)
    check("AC-217", "Fill PREPROD: có ghi chú không có lớp manifest", any("no manifest layer" in x for x in f.get("ghi_chu", [])), f.get("ghi_chu"))
    check("AC-219", "luật độ dài của ClassForMe (IDN_OTP_HMAC_KEY ≥ 32 byte) không áp cho Project khác", br == {}, br)
    o = {h["service"]: h["o"].get("preprod") for h in m.get("hang", [])}
    check("AC-216", "Overview: repo trống là ô chưa kiểm có nhãn, không phải ô lỗi", (o.get("eaw-payment") or {}).get("tt") == "chua_kiem" and o["eaw-payment"].get("nhan") == "repo_trong", o.get("eaw-payment"))
    check("AC-215", "Overview: ⚠ bắt buộc thiếu tính vào «xem», không vào «lỗi»", (o.get("ai-store") or {}).get("tt") == "vua" and o["ai-store"]["loi"] == 0 and o["ai-store"]["xem"] >= 2, o.get("ai-store"))
    with du_an.scope("classforme"):
        du_an.pin()
        check("AC-219", "luật độ dài của ClassForMe vẫn còn ở ClassForMe", "IDN_OTP_HMAC_KEY" in matrix.byte_rules(), "")

    # ClassForMe: stdin gửi doi_chieu_env.py y như trước 1.21 (không có khuon, du_an, gitlab)
    seen = T / "stdin-cfm.json"
    gia = T / "dc_gia.py"
    gia.write_text(f"import json,sys\nv=json.load(sys.stdin)\nopen({str(seen)!r},'w').write(json.dumps(v))\nopen(v['ra'],'w').write(json.dumps({{'env':v['env'],'dich':{{}},'nguon':{{}}}}))\n", encoding="utf-8")
    goc_py = sm.COMPARE_PY
    sm.COMPARE_PY = str(gia)
    d = ROOT / "resources/classforme/uat"
    d.mkdir(parents=True, exist_ok=True)
    (d / "aws_secrets_uat.json").write_text("[]")
    compare("classforme", "uat")
    sm.COMPARE_PY = goc_py
    v = json.loads(seen.read_text()) if seen.is_file() else {}
    check("AC-219", "ClassForMe: stdin của doi_chieu_env.py đúng sáu khoá cũ, ref là 12 repo CFM", set(v) == {"env", "tep", "ra", "che_do", "tham_chieu", "ref"}
          and sorted(v["ref"]) == sorted(du_an.CFM_GROUP), v)
finally:
    shutil.rmtree(T, ignore_errors=True)
print(f"\n{'XANH' if not sai else 'ĐỎ'}: {sai} phép thử hỏng")
sys.exit(1 if sai else 0)

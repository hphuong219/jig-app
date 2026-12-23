#!/usr/bin/env python3
"""doi_chieu_song_song.py — AC-704 (D-126, D-130): Compare with code kéo mã 12 repo với pool GitLab 8, lỗi một repo không làm hỏng cả lượt.

    python3 man/secret/tests/doi_chieu_song_song.py

Chạy doi_chieu_env.py thật (tiến trình con) với skill jenkins giả (khuôn tests/jig_check.py): archive giả trễ 300 ms, đếm số lời tải
archive đồng thời tối đa. Không mạng, không GitLab thật. Chỉ đếm lời gọi và độ đồng thời (D-124); giây đo bằng do_giam_goi.py.

AC-740 (S-7): repo hỏng vì skill dừng như die() thật (in stderr rồi sys.exit(1)) thì `loi` là câu đọc được có tên repo, không phải «1»;
cả nhánh cfm (main) lẫn khuôn node (main_node). Falsifier: mã trước AC-740 ghi str(SystemExit(1)) = "1".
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

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-dc-pool-"))
sai = 0


def check(ma: str, ten: str, ok: bool, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:900]))
    sai += not ok


env = {k: v for k, v in os.environ.items() if not k.startswith(("CI_", "gitlab", "JIG_")) and k not in ("GITLAB_URL", "GITLAB_TOKEN", "GITLAB_API_TOKEN")}
env.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_MA_TEP=str(T / "cfg/ma.json"),
           CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), PYTHONDONTWRITEBYTECODE="1")
SK = T / "goc/.skills/jenkins/scripts"
SK.mkdir(parents=True)

try:
    # Danh sách repo phải lấy cùng cấu hình với tiến trình con (HOME tạm), không theo Project trên máy đang chạy test.
    os.environ.update({k: env[k] for k in ("HOME", "DEVOPS_TOOL_HOME", "CAU_TO_CHUC_TEP", "CAU_MA_TEP")})
    from devops_cau import SERVICES

    REPOS = list(SERVICES)
    archives = {}
    for repo in REPOS:
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tf:
            src = f'package main\n\nimport "os"\n\nfunc main() {{ _ = os.Getenv("{repo.upper().replace("-", "_")}_URL") }}\n'.encode()
            ti = tarfile.TarInfo(f"{repo}-abc1234/cmd/main.go")
            ti.size = len(src)
            tf.addfile(ti, io.BytesIO(src))
            pk = b'{"name": "x"}\n'
            ti = tarfile.TarInfo(f"{repo}-abc1234/package.json")
            ti.size = len(pk)
            tf.addfile(ti, io.BytesIO(pk))
        archives[repo] = buf.getvalue()
    (T / "archives.json").write_text(json.dumps({k: v.hex() for k, v in archives.items()}))
    # Skill giả: chỉ những gì doi_chieu_env.py gọi. JIG_THU_LOI = {repo: "exit"|"die"|"429"} để một repo hỏng; "die" như die() thật của skill.
    (SK / "jenkins.py").write_text(
        "import json,os,threading,time,urllib.parse\n"
        "A={k:bytes.fromhex(v) for k,v in json.load(open(os.path.join(os.environ['HOME'],'archives.json'))).items()}\n"
        "LOI=json.loads(os.environ.get('JIG_THU_LOI') or '{}')\n"
        "L=threading.Lock(); N=[0,0,0]\n"
        "class HttpError(Exception):\n    def __init__(s,code): s.code=code; super().__init__(f'HTTP {code}')\n"
        "def enc(x): return urllib.parse.quote(x,safe='')\n"
        "def cfg_url(k): return 'https://gitlab.invalid'\n"
        "def _repo(p): return urllib.parse.unquote(p.split('projects/')[1].split('/repository')[0]).split('/')[-1]\n"
        "class GitLab:\n    _tok='t'\n"
        "    def get(s,p):\n        r=_repo(p); k=LOI.get(r)\n"
        "        if k=='exit': raise SystemExit('GitLab said no for '+r)\n"
        "        if k=='die': print('[LỖI] GitLab said no for '+r, file=__import__('sys').stderr); raise SystemExit(1)\n"
        "        if k=='429': raise HttpError(429)\n"
        "        return {'short_id':'abc1234','id':'abc1234','committed_date':'2026-11-20T00:00:00Z'}\n"
        "def http(m,url,h,timeout=0):\n    r=_repo(url)\n"
        "    with L:\n        N[0]+=1; N[1]=max(N[1],N[0]); N[2]+=1\n"
        "    time.sleep(0.3)\n"
        "    with L:\n        N[0]-=1\n"
        "        open(os.environ['JIG_THU_DEM'],'w').write(json.dumps({'max':N[1],'goi':N[2]}))\n"
        "    return 200,{},A[r]\n", encoding="utf-8")
    for e_, body in (("uat", "BFF_PORTAL_URL=x\nKHONG_AI_DOC=y\n"), ("sit", "BFF_PORTAL_URL=x\n")):  # dạng thư mục *.env của read_env
        (T / e_).mkdir()
        (T / e_ / "bff-portal.env").write_text(body)
    WRAP = T / "chay.py"  # chạy main() với POOL vá (bản pool 4 làm chuẩn so kết quả)
    WRAP.write_text("import sys\nsys.path.insert(0, sys.argv[1])\nimport doi_chieu_env as D\nD.POOL = int(sys.argv[2])\nD.main()\n")

    def run(name: str, repos, pool=None, loi=None, extra=None):
        ra, dem = T / f"{name}.json", T / f"{name}-dem.json"
        e = dict(env, CAU_NGUON=str(T / f"nguon-{name}"), JIG_THU_DEM=str(dem), JIG_THU_LOI=json.dumps(loi or {}))
        stdin = {"env": "uat", "tep": str(T / "uat"), "ra": str(ra), "che_do": "main", "tham_chieu": {"sit": str(T / "sit")},
                 "ref": {r: ["main"] for r in repos}, **(extra or {})}
        cmd = [sys.executable, str(G / "doi_chieu_env.py")] if pool is None else [sys.executable, str(WRAP), str(G), str(pool)]
        p = subprocess.run(cmd, input=json.dumps(stdin), capture_output=True, text=True, timeout=120, cwd=str(G), env=e)
        try:
            out = json.loads(ra.read_text())
        except (OSError, ValueError):
            out = {}
        try:
            d = json.loads(dem.read_text())
        except (OSError, ValueError):
            d = {}
        return p, out, d

    p8, r8, d8 = run("p8", REPOS)
    check("AC-704", "12 repo: tải archive đồng thời tối đa đúng 8 (pool GitLab 8, D-126), đủ 12 lời tải",
          p8.returncode == 0 and d8.get("max") == 8 and d8.get("goi") == 12, {"rc": p8.returncode, "dem": d8, "err": p8.stderr[-2500:]})
    check("AC-704", "12 repo đều có mã (không repo nào loi)", len(r8.get("nguon", {})) == 12 and all("loi" not in n for n in r8["nguon"].values()), r8.get("nguon"))

    p4, r4, d4 = run("p4", REPOS, pool=4)
    for r in (r8, r4):
        r.pop("luc", None)
    check("AC-704", "kết quả JSON bằng bản pool 4 (nguon, dich, vang_key, kiem_cheo, khong_co_ma)",
          p4.returncode == 0 and d4.get("max") == 4 and r8 and r8 == r4, {"rc": p4.returncode, "dem4": d4, "r8": r8, "r4": r4})

    bad_exit, bad_429 = REPOS[3], REPOS[7]
    pe, re_, de = run("pe", REPOS, loi={bad_exit: "exit", bad_429: "429"})
    ng = re_.get("nguon", {})
    check("AC-704", "một repo SystemExit (die của skill, D-130): repo đó có loi, lệnh vẫn thoát 0 và ghi kết quả",
          pe.returncode == 0 and bool(ng.get(bad_exit, {}).get("loi")) and "sha" not in ng[bad_exit], {"rc": pe.returncode, "err": pe.stderr[-400:], "nguon": ng})
    check("AC-704", "429 ở một repo chỉ hỏng repo đó; 10 repo kia đủ mã",
          "loi" in ng.get(bad_429, {}) and sum("sha" in n and "loi" not in n for n in ng.values()) == 10 and de.get("goi") == 10, {"nguon": ng, "dem": de})

    def doc_duoc(loi, repo) -> bool:
        """AC-740: câu đọc được, nhắc repo; không phải mã thoát (chuỗi chỉ gồm chữ số)."""
        loi = str(loi or "").strip()
        return bool(loi) and not loi.isdigit() and repo in loi

    pd, rd, _ = run("pd", REPOS, loi={bad_exit: "die"})
    nd = rd.get("nguon", {})
    check("AC-740", "nhánh cfm: die() (sys.exit(1)) ở một repo → loi đọc được có tên repo, không phải «1»",
          pd.returncode == 0 and doc_duoc(nd.get(bad_exit, {}).get("loi"), bad_exit), {"rc": pd.returncode, "loi": nd.get(bad_exit), "err": pd.stderr[-400:]})
    check("AC-740", "nhánh cfm: die() ở một repo không đụng repo khác (11 repo đủ mã)",
          sum("sha" in n and "loi" not in n for k, n in nd.items() if k != bad_exit) == 11, nd)

    node = REPOS[:3]
    khuon = {"kieu": "node", "repos": {r: {"khuon": "node", "muc": "dung"} for r in node}}
    pn, rn, dn = run("pn", node, loi={node[1]: "exit"}, extra={"khuon": khuon, "du_an": "khac", "gitlab": {r: f"nhom/{r}" for r in node}})
    nn = rn.get("nguon", {})
    check("AC-704", "khuôn node (main_node): SystemExit ở một repo → repo đó loi, hai repo kia đủ, lệnh thoát 0",
          pn.returncode == 0 and "loi" in nn.get(node[1], {}) and all("sha" in nn.get(r, {}) for r in (node[0], node[2])),
          {"rc": pn.returncode, "err": pn.stderr[-400:], "nguon": nn})
    pnd, rnd, _ = run("pnd", node, loi={node[1]: "die"}, extra={"khuon": khuon, "du_an": "khac", "gitlab": {r: f"nhom/{r}" for r in node}})
    nnd = rnd.get("nguon", {})
    check("AC-740", "khuôn node (main_node): die() ở một repo → loi đọc được có tên repo, hai repo kia đủ mã",
          pnd.returncode == 0 and doc_duoc(nnd.get(node[1], {}).get("loi"), node[1]) and all("sha" in nnd.get(r, {}) for r in (node[0], node[2])),
          {"rc": pnd.returncode, "err": pnd.stderr[-400:], "nguon": nnd})
finally:
    shutil.rmtree(T, ignore_errors=True)
print("sai:", sai)
sys.exit(1 if sai else 0)

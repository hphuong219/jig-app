#!/usr/bin/env python3
"""chuyen_thu_muc.py — FR-140, AC-211: chuyển thư mục dữ liệu ~/Documents/devops-tool-skill sang ~/Library/Application Support/Jig/devops
một lần. Mỗi ca một HOME giả trong thư mục tạm; không chạm Documents, Application Support, Keychain thật (security giả), không gọi
PyPI (wheel boto3 giả, pip --no-index), AWS, Jenkins, GitLab. Mỗi kiểm một dòng ok/HONG có mã; thoát 1 khi có HONG.

    python3 tests/chuyen_thu_muc.py
    JIG_GOC=<cây khác> python3 tests/chuyen_thu_muc.py   (chạy cùng phép thử trên cây đã cài lỗi: tests/chuyen_thu_muc_loi.py)
"""
import base64
import errno
import hashlib
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

G = Path(os.environ.get("JIG_GOC") or Path(__file__).resolve().parent.parent)
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-chuyen-"))
FAKE_SEC = G / "tests/fake_security.py"
for k in ("DEVOPS_TOOL_HOME", "JIG_SKILLS", "GITLAB_PAT", "JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "CAU_PORT"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T / "nha-test"), JIG_SECURITY_BIN=str(FAKE_SEC), JIG_KEYCHAIN=str(T / "jig.keychain"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_ARGO_TOKEN=str(T / "cfg/argo.token"))
FAKE_SEC.chmod(FAKE_SEC.stat().st_mode | 0o111)
import jig_move  # noqa: E402  (jig_move không đọc HOME lúc import; mọi ca truyền đường của HOME giả)

TOKEN = "phuong:" + "e5" * 12  # value giả, không bao giờ được nằm trong dấu
SECRET = "GIA-SMTP-PASS-0001"
bad = 0
DATA = {"devops.env": f"GITLAB_URL=https://gitlab.gia.example\nJENKINS_NONPROD_TOKEN={TOKEN}\n",
        "du-an.json": json.dumps({"dang": "classforme", "ds": []}),
        "workspace.json": json.dumps({"ds": [], "dang": ""}),
        "resources/classforme/sit/aws_secrets_sit.json": json.dumps([{"secret_key": "aeh-sit-notification", "secret_value": {"SMTP_HOST": "smtp.gia.local", "SMTP_PASS": SECRET}}]),
        "plans/upload_plan.json": json.dumps({"env": "sit", "keys": ["SMTP_HOST"]}),
        ".jig/ignore.json": json.dumps({"bo_qua": []})}


def check(code: str, what: str, ok, extra="") -> bool:
    global bad
    print(("ok   " if ok else "HONG ") + f"{code} {what}" + ("" if ok else f"  {str(extra)[:600]}"), flush=True)
    bad += 0 if ok else 1
    return bool(ok)


_n = [0]


def home(old: bool = True, skills: bool = True, venv: bool = False, data: bool = True) -> tuple:
    _n[0] += 1
    h = T / f"h{_n[0]}"
    o, n = h / "Documents/devops-tool-skill", h / "Library/Application Support/Jig/devops"
    (h / "Documents").mkdir(parents=True)
    if old:
        o.mkdir()
        if skills:
            (o / ".skills/aws-sm/scripts").mkdir(parents=True)
            (o / ".skills/aws-sm/scripts/aws_sm.py").write_text("print('skill cu ngay 14/10')\n")
        if venv:
            (o / ".venv/lib/python3.9/site-packages/boto3").mkdir(parents=True)
            (o / ".venv/lib/python3.9/site-packages/boto3/__init__.py").write_text("")
        if data:
            for rel, text in DATA.items():
                (o / rel).parent.mkdir(parents=True, exist_ok=True)
                (o / rel).write_text(text)
            os.utime(o / "resources/classforme/sit/aws_secrets_sit.json", (1700000000, 1700000000))
    return h, o, n


def snap(p: Path) -> dict:
    """Ảnh của cây (không theo link): kiểu, quyền, giờ sửa, sha nội dung hay đích link. So hai ảnh = cây không đổi một byte."""
    out = {}
    if not os.path.lexists(p):
        return out
    for dp, dn, fn in os.walk(p):
        for name in dn + fn:
            q = os.path.join(dp, name)
            st = os.lstat(q)
            r = os.path.relpath(q, p)
            if stat.S_ISLNK(st.st_mode):
                out[r] = ("l", os.readlink(q))
            elif stat.S_ISREG(st.st_mode):
                out[r] = ("f", stat.S_IMODE(st.st_mode), st.st_mtime_ns, hashlib.sha256(Path(q).read_bytes()).hexdigest() if os.access(q, os.R_OK) else "?")
            elif stat.S_ISDIR(st.st_mode):
                out[r] = ("d", stat.S_IMODE(st.st_mode), st.st_mtime_ns)
            else:
                out[r] = ("x",)
    return out


def files(p: Path) -> dict:
    return {r: v for r, v in snap(p).items() if v[0] == "f"}


def leftovers(n: Path) -> list:
    return sorted(x.name for x in n.parent.glob(".devops-chuyen-tam-*")) if n.parent.is_dir() else []


def child(h: Path, code: str, env: dict | None = None, timeout: int = 180) -> dict:
    e = {k: v for k, v in os.environ.items() if k not in ("DEVOPS_TOOL_HOME", "JIG_SKILLS")}
    e.update(HOME=str(h), **(env or {}))
    r = subprocess.run([sys.executable, *(["-S"] if "-S" in (env or {}).get("_PY", "") else []), "-c", "import sys;sys.path.insert(0,%r)\n" % str(G) + code],
                       cwd=str(G), env=e, capture_output=True, text=True, timeout=timeout)
    try:
        return json.loads(r.stdout.strip().splitlines()[-1])
    except (IndexError, ValueError):
        return {"rc": r.returncode, "out": r.stdout[-800:], "err": r.stderr[-1500:]}


CFG = "import json,os,jig_cfg as j,jig_move as m\nprint(json.dumps({'goc':str(j.ROOT),'skills':str(j.SKILLS),'env':os.environ['DEVOPS_TOOL_HOME'],'js':os.environ.get('JIG_SKILLS'),'kind':m.last.get('kind',''),'dong':j.move_line()}))"


def migrated_ok(o: Path, n: Path, before: dict) -> bool:
    want = {r: v for r, v in before.items() if v[0] == "f" and not r.startswith((".skills", ".venv"))}
    got = {r: v for r, v in files(n).items() if r != jig_move.MARK}
    return set(want) == set(got) and all(want[r][3] == got[r][3] and want[r][2] == got[r][2] for r in want)


# ── 1. Máy của Phương: OLD có .skills, .venv, dữ liệu; chưa có NEW ──
h, o, n = home(venv=True)
before = snap(o)
r = child(h, CFG)
check("AC-211", "OLD có .skills và dữ liệu, chưa có NEW: ROOT là NEW, skill là IN_APP, DEVOPS_TOOL_HOME và JIG_SKILLS theo đó",
      r.get("goc") == str(n) and r.get("skills") == str(G / "skills") and r.get("env") == str(n) and r.get("js") == str(G / "skills") and r.get("kind") == "moved", r)
check("AC-211", "NEW có đủ tệp của OLD, cùng sha256, cùng giờ sửa", migrated_ok(o, n, before), sorted(files(n)))
check("AC-211", "không chép .skills, .venv", not (n / ".skills").exists() and not (n / ".venv").exists())
check("AC-211", "OLD không đổi một byte (nội dung, quyền, giờ sửa, cả thư mục)", snap(o) == before)
modes = {r: v[1] for r, v in snap(n).items()}
check("AC-211", "NEW 700, mọi thư mục con 700, mọi tệp 600 (cả dấu)", stat.S_IMODE(n.stat().st_mode) == 0o700 and modes and all(m == (0o700 if snap(n)[r][0] == "d" else 0o600) for r, m in modes.items()), modes)
mark_text = (n / jig_move.MARK).read_text()
mark = json.loads(mark_text)
check("AC-211", "dấu .da-chuyen.json có nguồn, thời điểm, số tệp; không có value, không có tên khoá",
      set(mark) == {"nguon", "luc", "so_tep", "so_byte", "bo_qua", "boto3_cu"} and mark["nguon"] == "~/Documents/devops-tool-skill" and mark["so_tep"] == len(DATA)
      and mark["boto3_cu"] is True and TOKEN not in mark_text and SECRET not in mark_text and "JENKINS" not in mark_text and "smtp" not in mark_text, mark)
check("AC-211", "Setup: một dòng đã chuyển, có ngày, câu đúng như đã chốt",
      r.get("dong") == {"ok": True, "cau": f"Data moved from ~/Documents/devops-tool-skill on {time.strftime('%Y-%m-%d')}. Jig no longer reads that folder."}, r.get("dong"))
check("AC-211", "không sót thư mục tạm, không có tệp lỗi", not leftovers(n) and not (n.parent / ".devops-chuyen-loi.json").exists(), leftovers(n))
mark_bytes = (n / jig_move.MARK).read_bytes()
(o / "moi-sau-khi-chuyen.txt").write_text("x")
(n / "workspace.json").write_text('{"ds": [], "dang": "sua-o-NEW"}')
r2 = child(h, CFG)
check("AC-211", "mở lần hai không chuyển lại: dấu không đổi, tệp sửa ở NEW còn, tệp mới ở OLD không sang",
      r2.get("kind") == "mark" and (n / jig_move.MARK).read_bytes() == mark_bytes and "sua-o-NEW" in (n / "workspace.json").read_text()
      and not (n / "moi-sau-khi-chuyen.txt").exists() and r2.get("goc") == str(n), r2)
(o / "moi-sau-khi-chuyen.txt").unlink()

# token: dòng token của devops.env mới vào Keychain (security giả) rồi bị gỡ; tệp cũ ở Documents không đổi (FR-100 như đã có)
old_env = (o / "devops.env").read_bytes()
r = child(h, "import json,cai_dat,keychain\nk=cai_dat.migrate_tokens()\nprint(json.dumps({'chuyen':k['chuyen'],'loi':k['loi'],'kc':keychain.get('JENKINS_NONPROD_TOKEN')==%r,"
             "'chung':cai_dat.shared_env(cai_dat.env_file()),'tep':str(cai_dat.env_file())}))" % TOKEN)
new_env = (n / "devops.env").read_text()
check("FR-100", "sau khi chuyển: token của devops.env mới vào Keychain, dòng token bị gỡ khỏi tệp mới, dòng khác còn, tệp cũ không đổi",
      r.get("kc") is True and r.get("chung") is False and r.get("tep") == str(n / "devops.env") and "JENKINS_NONPROD_TOKEN" not in new_env
      and "GITLAB_URL=https://gitlab.gia.example" in new_env and (o / "devops.env").read_bytes() == old_env and stat.S_IMODE((n / "devops.env").stat().st_mode) == 0o600, r)

# ── 2. Máy mới: không OLD, không NEW ──
h, o, n = home(old=False)
before = snap(h)
r = child(h, CFG)
check("AC-211", "máy mới: ROOT là NEW, skill IN_APP, không tạo tệp nào (không dấu, không khoá, không tệp lỗi), Setup không có dòng",
      r.get("goc") == str(n) and r.get("skills") == str(G / "skills") and r.get("kind") == "new" and r.get("dong") is None and snap(h) == before, r)

# ── 3. Máy chỉ có NEW (có dữ liệu), không OLD: y như bây giờ ──
h, o, n = home(old=False)
n.mkdir(parents=True)
(n / "du-an.json").write_text('{"dang": "x"}')
before = snap(h)
r = child(h, CFG)
check("AC-211", "máy chỉ có NEW: dùng NEW, không đổi gì, Setup không có dòng", r.get("goc") == str(n) and r.get("kind") == "used" and r.get("dong") is None and snap(h) == before, r)

# ── 4. Máy có cả hai, NEW đang dùng: không trộn, không chạm Documents ──
h, o, n = home()
n.mkdir(parents=True)
(n / "workspace.json").write_text('{"cua": "NEW"}')
os.chmod(h / "Documents", 0)  # chạm Documents là lỗi quyền ngay
before = snap(n)
r = child(h, CFG)
os.chmod(h / "Documents", 0o755)
check("AC-211", "máy có cả hai thư mục, NEW đang dùng: giữ NEW, không đọc Documents, không ghi tệp lỗi, không dòng Setup",
      r.get("goc") == str(n) and r.get("kind") == "used" and snap(n) == before and not (n.parent / ".devops-chuyen-loi.json").exists() and r.get("dong") is None, r)

# ── 5. NEW có mà rỗng; NEW chỉ có .DS_Store ──
for extra in ("", ".DS_Store"):
    h, o, n = home()
    n.mkdir(parents=True)
    if extra:
        (n / extra).write_bytes(b"\0")
    before = snap(o)
    r = child(h, CFG)
    check("AC-211", f"NEW có mà rỗng{' (chỉ .DS_Store)' if extra else ''}: chuyển như chưa có NEW",
          r.get("kind") == "moved" and migrated_ok(o, n, before) and not (n / ".DS_Store").exists() and snap(o) == before, r)

# ── 6. OLD không có .skills nhưng có dữ liệu ──
h, o, n = home(skills=False)
before = snap(o)
r = child(h, CFG)
check("AC-211", "OLD không .skills nhưng có dữ liệu: chuyển, skill IN_APP", r.get("kind") == "moved" and migrated_ok(o, n, before) and r.get("skills") == str(G / "skills"), r)

# ── 7. OLD chỉ có .skills, .venv: không có dữ liệu để chuyển ──
h, o, n = home(venv=True, data=False)
before = snap(h)
r = child(h, CFG)
check("AC-211", "OLD chỉ có .skills, .venv: không chuyển, dùng NEW như máy mới, không tạo tệp nào", r.get("kind") == "new" and r.get("goc") == str(n) and snap(h) == before, r)

# ── 8. Symlink: tới tệp, tới thư mục (ra ngoài OLD), gãy, vòng, FIFO ──
h, o, n = home()
(h / "ngoai/thu-muc").mkdir(parents=True)
(h / "ngoai/that.txt").write_text("noi dung qua link")
(h / "ngoai/thu-muc/a.json").write_text('{"a": 1}')
os.symlink(h / "ngoai/that.txt", o / "link-tep")
os.symlink("../../ngoai/thu-muc", o / "link-thu-muc")  # đường tương đối, ra ngoài OLD
os.symlink(o / "khong-co", o / "link-gay")
os.symlink(".", o / "resources/vong")
os.symlink(o, o / "plans/vong-tuyet-doi")
os.mkfifo(o / "ong")
before = snap(o)
r = child(h, CFG, timeout=60)
links = [x for x, v in snap(n).items() if v[0] == "l"]
check("AC-211", "symlink tới tệp, tới thư mục: chép nội dung thành tệp thường; link gãy, link vòng, FIFO bỏ qua và đếm; NEW không còn link nào",
      r.get("kind") == "moved" and (n / "link-tep").read_text() == "noi dung qua link" and not (n / "link-tep").is_symlink() and (n / "link-thu-muc/a.json").read_text() == '{"a": 1}'
      and not os.path.lexists(n / "link-gay") and not os.path.lexists(n / "resources/vong") and not os.path.lexists(n / "plans/vong-tuyet-doi") and not os.path.lexists(n / "ong")
      and not links and json.loads((n / jig_move.MARK).read_text())["bo_qua"] == 4 and snap(o) == before, [r, links])

# ── 9. Tệp lớn ──
h, o, n = home()
big = o / "resources/classforme/sit/lon.bin"
with open(big, "wb") as f:
    for i in range(32):
        f.write(hashlib.sha256(str(i).encode()).digest() * 32768)  # 32 MiB, không nén được về một khúc
r = child(h, CFG, timeout=180)
check("AC-211", "tệp lớn (32 MiB): chép theo khúc, sha256 khớp", r.get("kind") == "moved" and (n / "resources/classforme/sit/lon.bin").stat().st_size == 32 << 20
      and jig_move.sha_of(str(big)) == jig_move.sha_of(str(n / "resources/classforme/sit/lon.bin")), r)
shutil.rmtree(h)


def inproc(h: Path, o: Path, n: Path, patch: dict) -> tuple:
    """run() trong tiến trình này với vài hàm bị thay (giả hết chỗ, giả hỏng). Trả (root, last, có NEW, tạm còn sót)."""
    keep = {k: getattr(jig_move, k) for k in patch}
    try:
        for k, v in patch.items():
            setattr(jig_move, k, v)
        root = jig_move.run(o, n)
    finally:
        for k, v in keep.items():
            setattr(jig_move, k, v)
    return root, dict(jig_move.last), os.path.lexists(n), leftovers(n)


FAIL = lambda n: jig_move.read_json(n.parent / ".devops-chuyen-loi.json") or {}

# ── 10. Hết chỗ đĩa: kiểm trước khi chép, rồi hết chỗ giữa chừng ──
h, o, n = home()
before = snap(o)
root, last, has_new, tmp = inproc(h, o, n, {"free_space": lambda p: 4096})
f = FAIL(n)
check("AC-211", "không đủ chỗ trống: không chép gì, không có NEW, phiên này dùng OLD, tệp lỗi có lý do; Setup báo rõ",
      root == o and last["kind"] == "failed" and not has_new and not tmp and "not enough free disk space" in f.get("ly_do", "") and snap(o) == before
      and jig_move.setup_line(n) == {"ok": False, "cau": f["cau"]} and "tries again the next time it opens" in f.get("cau", "")
      and stat.S_IMODE((n.parent / ".devops-chuyen-loi.json").stat().st_mode) == 0o600, [last, f])
calls = [0]


def full_disk(src, dst):
    calls[0] += 1
    if calls[0] == 3:
        with open(dst, "wb") as x:
            x.write(b"mot nua")
        raise OSError(errno.ENOSPC, "No space left on device")
    return jig_move.__dict__["_real_copy"](src, dst)


jig_move._real_copy = jig_move.copy_file
root, last, has_new, tmp = inproc(h, o, n, {"copy_file": full_disk})
check("AC-211", "hết chỗ giữa lúc chép (ENOSPC ở tệp thứ ba): xoá thư mục tạm, không có NEW, dùng OLD, lý do «the disk is full»",
      root == o and not has_new and not tmp and FAIL(n).get("ly_do") == "the disk is full" and snap(o) == before, [last, FAIL(n)])
root, last, has_new, tmp = inproc(h, o, n, {})
check("AC-211", "mở lại khi đã đủ chỗ: chuyển xong, tệp lỗi bị gỡ, Setup báo đã chuyển",
      root == n and last["kind"] == "moved" and migrated_ok(o, n, before) and not FAIL(n) and (jig_move.setup_line(n) or {}).get("ok") is True, last)

# ── 11. sha256 lệch (tệp chép ra bị hỏng) ──
h, o, n = home()


def corrupt(src, dst):
    d = jig_move._real_copy(src, dst)
    if src.endswith("du-an.json"):
        with open(dst, "ab") as x:
            x.write(b" ")
    return d


root, last, has_new, tmp = inproc(h, o, n, {"copy_file": corrupt})
check("AC-211", "bản chép lệch sha256: không có NEW, không sót tạm, dùng OLD, lý do nêu tên tệp", root == o and not has_new and not tmp
      and FAIL(n).get("ly_do") == "the copy of du-an.json did not match the original", [last, FAIL(n)])

# ── 12. Một tệp trong OLD không đọc được ──
h, o, n = home()
s = o / "resources/classforme/sit/aws_secrets_sit.json"
os.chmod(s, 0)
root, last, has_new, tmp = inproc(h, o, n, {})
os.chmod(s, 0o644)
check("AC-211", "một tệp không đọc được: không có NEW, dùng OLD, lý do nêu đường tương đối", root == o and not has_new and not tmp
      and FAIL(n).get("ly_do") == "Jig could not read resources/classforme/sit/aws_secrets_sit.json", [last, FAIL(n)])

# ── 13. macOS từ chối quyền Documents ──
h, o, n = home()
before = snap(o)
os.chmod(h / "Documents", 0)
root, last, has_new, tmp = inproc(h, o, n, {})
f = FAIL(n)
check("AC-211", "không đọc được Documents: dùng NEW, không có NEW dở dang, tệp lỗi nói macOS chặn và cách mở quyền",
      root == n and last["kind"] == "denied" and not has_new and not tmp and f.get("bi_chan") is True and "macOS did not let Jig read that folder" in f.get("cau", "")
      and "Privacy & Security" in f.get("cau", "") and (jig_move.setup_line(n) or {}).get("ok") is False, [last, f])
n.mkdir(parents=True)
(n / "workspace.json").write_text('{"phien": "luc-bi-chan"}')  # phiên bị chặn vẫn ghi vào NEW
root, last, has_new, tmp = inproc(h, o, n, {})
check("AC-211", "mở lại khi vẫn bị chặn: vẫn thử lại (không coi NEW là đang dùng), vẫn báo", root == n and last["kind"] == "denied", last)
os.chmod(h / "Documents", 0o755)
root, last, has_new, tmp = inproc(h, o, n, {})
aside = sorted(n.parent.glob("devops-truoc-chuyen-*"))
check("AC-211", "được cấp quyền rồi mở lại: chuyển xong; tệp phiên bị chặn đã ghi được dời sang bên, không mất", root == n and last["kind"] == "moved" and migrated_ok(o, n, before)
      and len(aside) == 1 and (aside[0] / "workspace.json").read_text() == '{"phien": "luc-bi-chan"}' and not FAIL(n) and snap(o) == before, [last, aside])

# ── 14. Tiến trình chết giữa lúc chép ──
h, o, n = home()
before = snap(o)
r = child(h, "import os,jig_move as m\nf=m.copy_file\nc=[0]\ndef g(a,b):\n    c[0]+=1\n    if c[0]==3: os._exit(9)\n    return f(a,b)\nm.copy_file=g\nimport jig_cfg")
check("AC-211", "tiến trình bị giết giữa lúc chép: không có NEW (chỉ còn thư mục tạm)", not os.path.lexists(n) and len(leftovers(n)) == 1 and snap(o) == before, [r, leftovers(n)])
r = child(h, CFG)
check("AC-211", "lần mở sau: dọn thư mục tạm cũ, chuyển lại từ đầu", r.get("kind") == "moved" and not leftovers(n) and migrated_ok(o, n, before), r)

# ── 15. Hai (bốn) tiến trình cùng mở ──
h, o, n = home()
before = snap(o)
slow = "import time,jig_move as m\nf=m.copy_file\ndef g(a,b):\n    time.sleep(0.25)\n    return f(a,b)\nm.copy_file=g\n" + CFG
e = {k: v for k, v in os.environ.items() if k not in ("DEVOPS_TOOL_HOME", "JIG_SKILLS")}
e["HOME"] = str(h)
ps = [subprocess.Popen([sys.executable, "-c", "import sys;sys.path.insert(0,%r)\n" % str(G) + slow], cwd=str(G), env=e, stdout=subprocess.PIPE, text=True) for _ in range(4)]
out = [json.loads(p.communicate(timeout=120)[0].strip().splitlines()[-1]) for p in ps]
kinds = sorted(x["kind"] for x in out)
check("AC-211", "bốn tiến trình cùng mở: đúng một tiến trình chép, ba tiến trình kia chờ khoá rồi đọc dấu; cả bốn dùng NEW",
      kinds.count("moved") == 1 and kinds.count("mark") == 3 and all(x["goc"] == str(n) for x in out) and migrated_ok(o, n, before) and not leftovers(n), kinds)

# ── 16. DEVOPS_TOOL_HOME do người chạy đặt ──
h, o, n = home()
x = h / "tu-dat"
(x / ".skills/jenkins/scripts").mkdir(parents=True)
r = child(h, CFG, {"DEVOPS_TOOL_HOME": str(x)})
check("AC-211", "DEVOPS_TOOL_HOME tự đặt: ROOT là thư mục đó, skill ở .skills của nó, không chuyển gì, Setup không có dòng",
      r.get("goc") == str(x) and r.get("skills") == str(x / ".skills") and not os.path.lexists(n) and r.get("dong") is None, r)
y = h / "tu-dat-khong-skill"
y.mkdir()
r = child(h, CFG, {"DEVOPS_TOOL_HOME": str(y)})
check("AC-211", "DEVOPS_TOOL_HOME tự đặt không có .skills: skill IN_APP", r.get("goc") == str(y) and r.get("skills") == str(G / "skills"), r)
n.mkdir(parents=True)
(n / ".skills/jenkins/scripts").mkdir(parents=True)  # .skills lạc ở NEW: tiến trình con không được chọn nó
INNER = "import sys;sys.path.insert(0,%r);import json,jig_cfg as k;print(json.dumps([str(k.SKILLS),str(k.ROOT)]))" % str(G)
r = child(h, "import json,subprocess,sys,jig_cfg as j\nc=subprocess.run([sys.executable,'-c',%r],capture_output=True,text=True)\n"
          "print(json.dumps({'cha':[str(j.SKILLS),str(j.ROOT)],'con':json.loads(c.stdout or 'null')}))" % INNER)
check("AC-211", "tiến trình con (devops_xuat, argo_token…) dùng đúng skill và ROOT của cầu, kể cả khi NEW có .skills lạc",
      r.get("cha") == [str(G / "skills"), str(n)] and r.get("con") == r.get("cha"), r)

# ── 17. Setup: trạng thái cầu có dòng khi đã chuyển, không có khóa nào khi máy chưa từng có OLD ──
h, o, n = home()
q = "import json,cai_dat\nk=cai_dat.status()\nprint(json.dumps({'co':'chuyen' in k,'chuyen':k.get('chuyen'),'goc':k['goc']}))"
r = child(h, q)
check("AC-211", "Setup (cai_dat.status): có «chuyen» với câu đã chuyển", r.get("co") and (r.get("chuyen") or {}).get("ok") is True and r.get("goc") == str(n), r)
h, o, n = home(old=False)
r = child(h, q)
check("AC-211", "Setup ở máy chưa từng có OLD: không có khóa «chuyen», trạng thái như trước", r.get("co") is False, r)
page = (G / "man/setup/trang/setup.js").read_text(encoding="utf-8")  # Jig Midnight: Setup › General vẽ dòng đã chuyển bằng callout (L2) chỉ khi cầu trả «chuyen»
check("AC-211", "trang Setup chỉ thêm dòng đã chuyển khi có dòng (máy khác DOM như cũ)", "+ (M.chuyen ? `<div class=\"callout ${M.chuyen.ok ? '' : 'err'}\">" in page
      and "esc(M.chuyen.cau)" in page and "notes() + sec('You'" in page and 'id="chuyen"' not in page)

# ── 18. Venv boto3 ở NEW sau khi chuyển: Fetch chạy được ngay (pip giả, không gọi PyPI) ──
whl = T / "wheel/boto3-9.9.9-py3-none-any.whl"
whl.parent.mkdir()
parts = {"boto3/__init__.py": b"GIA = 'boto3 gia cho test FR-140'\n", "boto3-9.9.9.dist-info/METADATA": b"Metadata-Version: 2.1\nName: boto3\nVersion: 9.9.9\n",
         "boto3-9.9.9.dist-info/WHEEL": b"Wheel-Version: 1.0\nGenerator: tay\nRoot-Is-Purelib: true\nTag: py3-none-any\n"}
rec = "".join(f"{k},sha256={base64.urlsafe_b64encode(hashlib.sha256(v).digest()).rstrip(b'=').decode()},{len(v)}\n" for k, v in parts.items()) + "boto3-9.9.9.dist-info/RECORD,,\n"
with zipfile.ZipFile(whl, "w") as z:
    for k, v in parts.items():
        z.writestr(k, v)
    z.writestr("boto3-9.9.9.dist-info/RECORD", rec)
skill = T / "aws_sm_gia.py"
skill.write_text("import boto3, sys\nprint('SKILL-OK', boto3.GIA, boto3.__file__)\n")
h, o, n = home(venv=True)
r = child(h, "import json,time,cai_dat\nb=cai_dat.has_boto3()\nok=cai_dat.restore_venv()\nfrom nguon.aws import client as sm\nt=time.time()\nrc,out=sm.run_sm('where',limit=150)\n"
          "print(json.dumps({'truoc':b,'dung':ok,'rc':rc,'out':out,'sau':cai_dat.has_boto3(),'loi':cai_dat.install_report.get('loi','')}))",
          {"_PY": "-S", "CAU_PIP_NGUON": str(whl.parent), "CAU_AWS_PY": str(skill)}, timeout=300)
check("AC-211", "venv cũ có boto3: cầu dựng lại venv ở NEW lúc khởi động; Fetch (run_sm) chờ xong rồi chạy bằng python của venv mới",
      r.get("truoc") is False and r.get("dung") is True and r.get("rc") == 0 and "SKILL-OK boto3 gia cho test FR-140" in r.get("out", "")
      and str(n / ".venv") in r.get("out", "") and r.get("sau") is True and not (o / ".venv/bin").exists(), r)
h, o, n = home(venv=False)
r = child(h, "import json,cai_dat\nprint(json.dumps({'dung':cai_dat.restore_venv()}))", {"_PY": "-S"})
check("AC-211", "venv cũ không có boto3 (chưa từng cài AWS tools): không tự cài gì", r.get("dung") is False and not (n / ".venv").exists(), r)

# ── 19. Mã: bản dựng có jig_move.py, chuỗi giao diện tiếng Anh, Info.plist nói đúng việc đọc Documents ──
b = (G / "build-app.sh").read_text(encoding="utf-8")
check("AC-211", "bản dựng chép jig_move.py; Info.plist nói Jig chép một lần, không đổi thư mục cũ",
      " jig_move.py " in b and "Copies your Jig data from ~/Documents/devops-tool-skill once. Jig does not change that folder." in b)

shutil.rmtree(T, ignore_errors=True)
print("XANH" if not bad else f"HONG {bad}")
sys.exit(1 if bad else 0)

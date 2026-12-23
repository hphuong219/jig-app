#!/usr/bin/env python3
"""ssh_len_thu_muc.py — FR-319 phía cầu: POST /ssh/len-thu-muc (kiem, tao, xong) và /ssh/len kèm X-Fa-Lo.

    python3 man/ssh/tests/ssh_len_thu_muc.py

Kiểm qua route thật của màn (ROUTES, RAW_POST), script Host chạy thật tại chỗ qua ssh giả tests/gia_ssh.py (config.SSH_BIN) với từng shell
có trên máy (sh, /bin/bash, dash, zsh): cây trên «Host» là thư mục tạm, symlink là symlink thật. Không đọc mã nguồn.
  AC-754 cầu : đích chưa có / đã có, danh sách trùng, tao đòi chọn, ghi đè chỉ tệp trùng khi chọn ghi_de, xung đột tệp/thư mục, Cancel trước tao.
  AC-755     : tên hỏng (.., điều khiển, 255/256 byte, đường > 1024, trùng) từ chối trước mọi lệnh ssh; mọi symlink trong cây bị chặn ở kiem;
               đua tất định (link chen vào giữa kiem→tao, tao→/ssh/len, tệp đích thành link) không ghi ra ngoài, không sót .fa-len.*
  AC-756 cầu : > 2000 tệp/thư mục, > 4 GiB tổng → chặn, 0 lệnh ssh; đúng 2000 / đúng 4 GiB nhận; thân 2000+2000 tên dài lọt BODY_MAX.
  AC-759     : kiem, tao, xong ở PROD/PREPROD không gõ env → can_go_env, 0 lệnh ssh; mã lô PROD đi với host env thấp → hết hạn.
  AC-760     : một dòng SSH-LEN-TM mỗi lô (k/n, byte, ghi đè, huỷ, bỏ dở, tạo hỏng một lần), không SSH-LEN từng tệp, không tên tệp/nội dung.
  AC-747     : mọi ssh của lô không mang biến của app.
Tầng: check (≈ vài giây, không mạng, không Host thật).
"""
import hashlib
import io
import json
import os
import shutil
import sys
import tempfile
import time
import unicodedata
from pathlib import Path

G = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(G))
sys.path.append(str(G / "tests"))  # cuối: tests/ có tệp trùng tên module gốc (do_may.py)
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
TMP = Path(tempfile.mkdtemp(prefix="jltm")).resolve()
os.environ["CAU_SSH_DK"] = str(TMP / "dk")
os.environ["CAU_SSH_CONFIG"] = str(TMP / "sshcfg" / "config")  # không đụng ~/.ssh/config thật
os.environ["PYTHONPYCACHEPREFIX"] = str(TMP / "pyc-app")  # biến của app (AC-747): ssh của lô không được mang
os.environ["JIG_SO"] = "9.9.747"
from cau import config  # noqa: E402
from gia_ssh import GiaSsh, co_shell  # noqa: E402
from man.ssh.cau import BODY_MAX, RAW_POST, ROUTES, files, sessions  # noqa: E402

LOW, PROD, PRE = "uat-app-01", "cfm-prod-app-01", "cfm-preprod-db"
broken_set: list = []
LOG: list = []
files.activity.log_event = lambda kind, text="", *a, **k: LOG.append((kind, text))


def check(code: str, name: str, correct: bool, more=None) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + ("" if correct or more is None else "  " + json.dumps(more, ensure_ascii=False, default=str)[:500]))
    if not correct:
        broken_set.append(code)


class H:
    def __init__(self, headers=None, body=b""):
        self.headers, self.rfile, self.out = headers or {}, io.BytesIO(body), None

    def _json(self, v, code=200):
        self.out = v
        return v


def post(d: dict) -> dict:
    h = H()
    ROUTES[("POST", "/ssh/len-thu-muc")](h, d)
    return h.out


def put(host: str, path: str, data: bytes, ma: str = "", de: bool = False, xn: str = "", n: int | None = None) -> dict:
    from urllib.parse import quote
    hd = {"X-Fa-Host": host, "X-Fa-Duong": quote(path), "X-Fa-De": "1" if de else "0", "Content-Length": str(len(data) if n is None else n)}
    if ma:
        hd["X-Fa-Lo"] = ma
    if xn:
        hd["X-Fa-Xac-Nhan"] = xn
    h = H(hd, data)
    RAW_POST["/ssh/len"](h)
    return h.out


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def tree(root: Path) -> dict:
    """{rel: sha256 | '/' cho thư mục | '->đích' cho link} của cả cây, không theo link."""
    out = {}
    for dp, dn, fn in os.walk(root):
        for n in dn + fn:
            p = Path(dp) / n
            rel = str(p.relative_to(root))
            out[rel] = "->" + os.readlink(p) if p.is_symlink() else "/" if p.is_dir() else sha(p)
    return out


def scraps(*roots: Path) -> list:
    return [str(p) for r in roots if r.exists() for p in r.rglob(".fa-len.*")]


def tm(lines_before: int) -> list:
    return [t for k, t in LOG[lines_before:] if k == "SSH-LEN-TM"]


def kiem(host, dich, ten, files_, dirs=(), xn=""):
    return post({"host": host, "buoc": "kiem", "dich": str(dich), "ten": ten, "files": [{"rel": r, "co": c} for r, c in files_], "dirs": list(dirs), "xac_nhan": xn})


def full(host, dich: Path, ten: str, content: dict, dirs=(), de="", xn="", send=None):
    """kiem → tao → /ssh/len từng tệp → xong. content: {rel: bytes}. send: tập rel được gửi (mặc định tất cả). Trả (kiem, tao, [len], xong)."""
    k = kiem(host, dich, ten, [(r, len(b)) for r, b in content.items()], dirs, xn)
    if "ma" not in k:
        return k, None, [], None
    t = post({"host": host, "buoc": "tao", "ma": k["ma"], "de": de, "xac_nhan": xn})
    ups = []
    if t.get("ok"):
        for r, b in content.items():
            if send is None or r in send:
                ups.append(put(host, f"{k['duong']}/{r}", b, k["ma"], de == "ghi_de" and r in k["trung"], xn))
    x = post({"host": host, "buoc": "xong", "ma": k["ma"], "huy": False, "xac_nhan": xn})
    return k, t, ups, x


def reset():
    with files.ssh_batch_lock:
        files.ssh_batches.clear()


# ------------------------------------------------------------------ dựng chung
(TMP / "sshcfg").mkdir()
(TMP / "sshcfg" / "config").write_text(f"Host {LOW} {PROD} {PRE}\n  User u\n")
for h_ in (LOW, PROD, PRE):
    sessions.ssh_sessions[h_] = {"phien": "p-" + h_, "ma": "m", "het": time.time() + 3600, "han": 3600, "thay": True, "luc": time.time(), "p": None}

SHELLS = [s for s in (os.environ.get("LTM_SHELLS") or "sh,/bin/bash,dash,zsh").split(",") if co_shell(s)]  # LTM_SHELLS=sh,dash: chọn shell


def no_ssh_cases(g: GiaSsh) -> None:
    """Ca chặn ở cầu: không phụ thuộc shell, chạy một lần."""
    dich = g.nha / "w0"
    dich.mkdir()
    # AC-759: gõ env
    n0 = g.so_lan()
    for step in ("kiem", "tao", "xong"):
        r = post({"host": PROD, "buoc": step, "dich": str(dich), "ten": "A", "files": [{"rel": "x", "co": 1}], "dirs": [], "ma": "m"})
        check("AC-759", f"{step} host PROD không gõ env: can_go_env PROD, 0 lệnh ssh", r == {"loi": "Type PROD to confirm. Nothing was sent.", "can_go_env": "PROD"} and g.so_lan() == n0, r)
    r = post({"host": PRE, "buoc": "kiem", "dich": str(dich), "ten": "A", "files": [{"rel": "x", "co": 1}], "dirs": [], "xac_nhan": "PROD"})
    check("AC-759", "kiem host PREPROD gõ sai env (PROD): từ chối, 0 lệnh ssh", r.get("can_go_env") == "PREPROD" and g.so_lan() == n0, r)
    k = kiem(PROD, dich, "A", [("x", 1)], xn="prod")
    check("AC-759", "kiem host PROD gõ prod (không phân biệt hoa thường): cấp mã", "ma" in k and g.so_lan() == n0 + 1, k)
    n1 = g.so_lan()
    for step, body in (("tao", {"de": ""}), ("xong", {"huy": True})):
        r = post({"host": PROD, "buoc": step, "ma": k.get("ma"), **body})
        check("AC-759", f"{step} với mã lô PROD đúng nhưng không gõ env: từ chối, 0 lệnh ssh", r.get("can_go_env") == "PROD" and g.so_lan() == n1, r)
    r = post({"host": LOW, "buoc": "tao", "ma": k.get("ma"), "de": ""})
    check("AC-759", "né gõ env: mã lô PROD gửi với host env thấp → hết hạn, 0 lệnh ssh, không tạo A", r.get("het_han") is True and g.so_lan() == n1 and not (dich / "A").exists(), r)
    r = put(LOW, f"{dich}/A/x", b"1", k.get("ma"))
    check("AC-759", "né gõ env ở /ssh/len: X-Fa-Lo của lô PROD với host env thấp → hết hạn, không ghi", "expired" in str(r.get("loi")) and g.so_lan() == n1 and not (dich / "A").exists(), r)
    r = put(PROD, f"{dich}/A/x", b"1", k.get("ma"))
    check("AC-759", "/ssh/len của lô PROD không X-Fa-Xac-Nhan → can_go_env, 0 lệnh ssh", r.get("can_go_env") == "PROD" and g.so_lan() == n1, r)
    t = post({"host": PROD, "buoc": "tao", "ma": k.get("ma"), "de": "", "xac_nhan": "PROD"})
    check("AC-759", "tao host PROD gõ PROD: tạo A (lô vẫn còn sau các lần bị từ chối)", t.get("ok") is True and (dich / "A").is_dir(), t)
    post({"host": PROD, "buoc": "xong", "ma": k.get("ma"), "huy": True, "xac_nhan": "PROD"})
    reset()

    # AC-755: tên hỏng → ten_hong, 0 lệnh ssh, không tạo gì
    n0 = g.so_lan()
    vn255 = "ệ" * 85  # 255 byte UTF-8, 85 ký tự
    bad = {"../x": "..", "a/\n": "xuống dòng", "a//b": "đoạn rỗng", "a/./b": "đoạn .", "b\x01c": "0x01", "d\x7f": "0x7f", "e\rf": "\\r",
           vn255 + "a": "256 byte (tên tiếng Việt, đếm byte)", "q/" + "z" * 255 + "/" + "y" * 255 + "/" + "w" * 255 + "/" + "v" * 255: "đường > 1024 ký tự",
           "\ud800x": "surrogate lẻ", "": "rel rỗng"}
    for rel, why in bad.items():
        r = kiem(LOW, dich, "B", [("ok.txt", 1), (rel, 1)])
        check("AC-755", f"rel hỏng ({why}): ten_hong, 0 lệnh ssh, không cấp mã", "ten_hong" in r and r.get("so_hong") == 1 and "ma" not in r and g.so_lan() == n0, r)
    r = kiem(LOW, dich, "B", [("x", 1)], dirs=["ok", "../thoat"])
    check("AC-755", "dirs có ../thoat: ten_hong, 0 lệnh ssh", "ten_hong" in r and g.so_lan() == n0, r)
    for ten in ("..", "a/b", "", "x\ny"):
        r = kiem(LOW, dich, ten, [("x", 1)])
        check("AC-755", f"tên thư mục gốc hỏng {ten!r}: từ chối, 0 lệnh ssh", "ma" not in r and "loi" in r and g.so_lan() == n0, r)
    r = kiem(LOW, dich, "B", [("x", 1), ("x", 2)])
    check("AC-755", "rel trùng trong lô: ten_hong", "ten_hong" in r and g.so_lan() == n0, r)
    r = kiem(LOW, dich, "B", [("a\nb", 1)])
    check("AC-755", "ten_hong hiện ký tự điều khiển dạng \\xNN (không xuống dòng thật)", r.get("ten_hong") == ["a\\x0ab"], r)
    r = kiem(LOW, dich, "B", [(f"t{i}/../x", 1) for i in range(80)])
    check("AC-755", "80 tên hỏng: trả ≤ 50 tên, so_hong 80", len(r.get("ten_hong", [])) == 50 and r.get("so_hong") == 80, {k: r.get(k) for k in ("so_hong",)})
    for dich_bad in ("rel/dir", f"{dich}/../x", f"{dich}/./x"):
        r = kiem(LOW, dich_bad, "B", [("x", 1)])
        check("AC-755", f"dich không tuyệt đối/có . hay .. ({dich_bad[-8:]}): Invalid request, 0 lệnh ssh", r == {"loi": "Invalid request."} and g.so_lan() == n0, r)
    for co in (-1, "3", 1.5, True, None):
        r = post({"host": LOW, "buoc": "kiem", "dich": str(dich), "ten": "B", "files": [{"rel": "x", "co": co}], "dirs": []})
        check("AC-755", f"co không phải int ≥ 0 ({co!r}): Invalid request", r == {"loi": "Invalid request."} and g.so_lan() == n0, r)
    r = kiem(LOW, dich, "B", [("b", 1), ("b/y", 1)])
    check("AC-754", "trong lô vừa có tệp b vừa có b/y: xung_dot [b], 0 lệnh ssh", r.get("xung_dot") == ["b"] and "ma" not in r and g.so_lan() == n0, r)
    check("AC-755", "không thư mục nào được tạo bởi các ca tên hỏng", not (dich / "B").exists() and sorted(p.name for p in dich.iterdir()) == ["A"])
    r = post({"host": LOW, "buoc": "lam-gi", "ma": "x"})
    check("AC-755", "buoc lạ: Invalid request", r == {"loi": "Invalid request."}, r)

    # AC-756: trần
    many = [(f"f{i}", 1) for i in range(2001)]
    r = kiem(LOW, dich, "C", many)
    check("AC-756", "2001 tệp: tran 2000, 0 lệnh ssh", r.get("tran") == 2000 and "ma" not in r and g.so_lan() == n0, r)
    r = kiem(LOW, dich, "C", [("x", 1)], dirs=[f"d{i}" for i in range(2001)])
    check("AC-756", "2001 thư mục: tran 2000, 0 lệnh ssh", r.get("tran") == 2000 and g.so_lan() == n0, r)
    G4 = 4 * 1024 ** 3
    r = kiem(LOW, dich, "C", [("a", G4 - 10), ("b", 11)])
    check("AC-756", "tổng 4 GiB + 1 byte: tran_byte, 0 lệnh ssh", r.get("tran_byte") == G4 and "ma" not in r and g.so_lan() == n0, r)
    r = kiem(LOW, dich, "C", [("a", G4 + 5), ("../b", 1)])
    check("AC-756", "tên hỏng kiểm trước tổng byte", "ten_hong" in r and "tran_byte" not in r, r)
    r = kiem(LOW, dich, "C", [("a", G4 - 10), ("b", 10)])
    check("AC-756", "tổng đúng 4 GiB: nhận (một lệnh ssh kiem)", "ma" in r and r.get("byte") == G4 and g.so_lan() == n0 + 1, r)
    r = kiem(LOW, dich, "C", [(f"f{i}", 0) for i in range(2000)], dirs=[f"d{i}" for i in range(2000)])
    check("AC-756", "đúng 2000 tệp và 2000 thư mục: nhận", "ma" in r and r.get("so_tep") == 2000 and r.get("so_thu_muc") == 2000, {k: r.get(k) for k in ("loi", "so_tep", "so_thu_muc")})
    seg = "ệ" * 84  # 252 byte UTF-8 mỗi đoạn: tên hợp lệ dài nhất cỡ này, trình duyệt gửi UTF-8 không thoát \u
    room = 1024 - len(f"{dich}/C/") - 2
    longd = [(("d%04d/" % i) + "/".join([seg] * 20))[:room].rstrip("/") for i in range(2000)]
    d_ = {"host": LOW, "buoc": "kiem", "dich": str(dich), "ten": "C", "files": [{"rel": d + "/f", "co": 1} for d in longd], "dirs": [d + "/e" for d in longd], "xac_nhan": ""}
    body = json.dumps(d_, ensure_ascii=False).encode()
    lim = BODY_MAX.get("/ssh/len-thu-muc")
    check("AC-756", f"thân kiem 2000 tệp + 2000 thư mục, đường ~1020 ký tự tiếng Việt ({len(body) // 1024} KB) lọt BODY_MAX của route (không 413)",
          lim is not None and len(body) <= lim(), {"than": len(body), "tran": lim() if lim else 65536})
    r = post(d_)
    check("AC-756", "thân lớn nhất đó là lô hợp lệ: kiem nhận (cấp mã)", "ma" in r and r.get("so_tep") == 2000, {k: r.get(k) for k in ("loi", "so_tep", "so_hong", "ten_hong")})
    reset()


def shell_cases(g: GiaSsh, sh: str) -> None:
    S = Path(sh).name
    W = g.nha / "w"
    W.mkdir()
    ngoai = g.nha / "ngoai"
    ngoai.mkdir()
    (ngoai / "x").write_bytes(b"goc-ngoai")

    # AC-754: đích chưa có; cây đúng, sha256 khớp, thư mục rỗng có
    content = {"x": b"abc", "b/y": b"", ".env": b"K=gia-760\n", "b/c/z": os.urandom(70000),
               "ten co dau cach": b"1", "-x": b"2", "g\\h": b"3", "s*o": b"4", unicodedata.normalize("NFD", "thư mục/tệp.txt"): b"5"}
    lb = len(LOG)
    k, t, ups, x = full(LOW, W, "A", content, dirs=["rong", "b/c"])
    check("AC-754", f"[{S}] đích chưa có: co false, trung rỗng, đường lô dich/A", k.get("co") is False and k.get("trung") == [] and k.get("duong") == f"{W}/A", k)
    check("AC-754", f"[{S}] đích chưa có: tao không cần de, de=bo_qua, goc = pwd -P", t and t.get("ok") is True and t.get("de") == "bo_qua" and t.get("goc") == str((W / "A").resolve()), t)
    want = {r: hashlib.sha256(b).hexdigest() for r, b in content.items()}
    got = tree(W / "A")
    check("AC-754", f"[{S}] mọi /ssh/len ok; cây trên Host đúng từng byte (dấu cách, -x, \\, *, NFD, .env, 0 byte, 70 KB), có thư mục rỗng",
          all(u == {"ok": True} for u in ups) and {r: v for r, v in got.items() if v != "/"} == want and got.get("rong") == "/" and got.get("b/c") == "/",
          {"ups": ups, "thua": sorted(set(got) - set(want) - {"rong", "b", "b/c", "thư mục"}), "thieu": sorted(set(want) - set(got))})
    check("AC-755", f"[{S}] không sót .fa-len.* sau lô", not scraps(W), scraps(W))
    lines = tm(lb)
    total = sum(len(b) for b in content.values())
    check("AC-760", f"[{S}] đúng một dòng SSH-LEN-TM, không SSH-LEN từng tệp", len(lines) == 1 and not [1 for kk, _ in LOG[lb:] if kk == "SSH-LEN"], LOG[lb:])
    check("AC-760", f"[{S}] dòng có host, dich/A, {len(content)}/{len(content)} files, {total} bytes, 0 overwritten; không tên tệp, không nội dung",
          bool(lines) and lines[0] == f"{LOW} {W}/A {len(content)}/{len(content)} files, {total} bytes, 0 overwritten" and "gia-760" not in lines[0] and ".env" not in lines[0], lines)
    check("AC-760", f"[{S}] xong trả số đếm của cầu", x == {"ok": True, "so": len(content), "tong": len(content), "byte": total, "ghi_de": 0}, x)

    # AC-754: đích đã có, trùng, chọn
    n0 = g.so_lan()
    k = kiem(LOW, W, "A", [("x", 3), ("b/y", 0), ("moi", 2)], dirs=["b/moi-d"])
    check("AC-754", f"[{S}] đích đã có: co true, trung [b/y, x], so_trung 2", k.get("co") is True and k.get("trung") == ["b/y", "x"] and k.get("so_trung") == 2, k)
    r = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": ""})
    check("AC-754", f"[{S}] tao thiếu de khi đích đã có: từ chối, 0 lệnh ssh, không mkdir", r == {"loi": "Choose to overwrite or skip existing files."} and g.so_lan() == n0 + 1 and not (W / "A/b/moi-d").exists(), r)
    r = put(LOW, f"{W}/A/moi", b"mm", k["ma"])
    check("AC-754", f"[{S}] /ssh/len của lô trước tao: Invalid request, không ghi", r == {"loi": "Invalid request."} and not (W / "A/moi").exists(), r)
    lb = len(LOG)
    r = post({"host": LOW, "buoc": "xong", "ma": k["ma"], "huy": True})
    check("AC-754", f"[{S}] Cancel ở hộp (xong huy trước tao): ok, không thư mục mới, không dòng nhật ký", r.get("ok") is True and not (W / "A/b/moi-d").exists() and not tm(lb), [r, tm(lb)])
    r = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "bo_qua"})
    check("AC-754", f"[{S}] tao sau khi đã xong (mã đã quên): hết hạn", r.get("het_han") is True and not (W / "A/b/moi-d").exists(), r)

    k = kiem(LOW, W, "A", [("x", 3), ("b/y", 0), ("moi", 2)], dirs=["b/moi-d"])
    t = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "bo_qua"})
    n1 = g.so_lan()
    t2 = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "ghi_de"})
    check("AC-754", f"[{S}] bo_qua: tao tạo b/moi-d; gọi tao lần 2 trả y vậy (de giữ bo_qua), 0 lệnh ssh", t.get("de") == "bo_qua" and (W / "A/b/moi-d").is_dir() and t2 == t and g.so_lan() == n1, [t, t2])
    r = put(LOW, f"{W}/A/x", b"NEW", k["ma"], de=True)
    check("AC-754", f"[{S}] bo_qua + X-Fa-De 1 cho tệp trùng: Invalid request, x giữ nguyên", r == {"loi": "Invalid request."} and (W / "A/x").read_bytes() == b"abc", r)
    r = put(LOW, f"{W}/A/x", b"NEW", k["ma"])
    check("AC-754", f"[{S}] bo_qua + X-Fa-De 0 cho tệp trùng: ton_tai, x giữ nguyên", r == {"ton_tai": True} and (W / "A/x").read_bytes() == b"abc", r)
    r = put(LOW, f"{W}/A/moi", b"mm", k["ma"])
    check("AC-754", f"[{S}] bo_qua: tệp mới lên", r == {"ok": True} and (W / "A/moi").read_bytes() == b"mm", r)
    r = put(LOW, f"{W}/A/khac", b"k", k["ma"])
    check("AC-754", f"[{S}] tệp ngoài danh sách đã kiem: từ chối", "not part" in str(r.get("loi")) and not (W / "A/khac").exists(), r)
    r = put(LOW, f"{W}/A/b/y", b"dai", k["ma"])
    check("AC-754", f"[{S}] Content-Length khác co đã khai: từ chối, không ghi", "changed on the Mac" in str(r.get("loi")) and (W / "A/b/y").read_bytes() == b"", r)
    r = put(LOW, f"{W}/A/moi", b"mm", "ma-sai")
    check("AC-754", f"[{S}] mã lô sai: hết hạn", "expired" in str(r.get("loi")), r)
    post({"host": LOW, "buoc": "xong", "ma": k["ma"]})

    k = kiem(LOW, W, "A", [("x", 3), ("moi2", 1)])
    post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "ghi_de"})
    r = put(LOW, f"{W}/A/moi2", b"z", k["ma"], de=True)
    check("AC-754", f"[{S}] ghi_de + X-Fa-De 1 cho tệp KHÔNG trùng: Invalid request", r == {"loi": "Invalid request."} and not (W / "A/moi2").exists(), r)
    lb = len(LOG)
    r = put(LOW, f"{W}/A/x", b"NEW", k["ma"], de=True)
    r2 = put(LOW, f"{W}/A/x", b"NEW", k["ma"], de=True)
    x = post({"host": LOW, "buoc": "xong", "ma": k["ma"], "huy": True})
    check("AC-754", f"[{S}] ghi_de + X-Fa-De 1 cho tệp trùng: ghi đè", r == {"ok": True} and (W / "A/x").read_bytes() == b"NEW", r)
    check("AC-760", f"[{S}] gửi lại một tệp đếm một lần; Cancel sau 1/2 tệp: «1/2 files, 3 bytes, 1 overwritten, cancelled»",
          r2 == {"ok": True} and tm(lb) == [f"{LOW} {W}/A 1/2 files, 3 bytes, 1 overwritten, cancelled"] and x.get("so") == 1, [tm(lb), x])

    # AC-754: xung đột tệp/thư mục với Host
    (W / "F").write_text("t")
    r = kiem(LOW, W, "F", [("x", 1)])
    check("AC-754", f"[{S}] dich/A là tệp: xung_dot [.], không mã", r.get("xung_dot") == ["."] and "ma" not in r, r)
    (W / "A" / "tepb").write_text("t")
    r = kiem(LOW, W, "A", [("tepb/y", 1), ("b", 1)])
    check("AC-754", f"[{S}] chỗ cần thư mục là tệp (tepb) và chỗ cần tệp là thư mục (b): xung_dot [b, tepb]", sorted(r.get("xung_dot", [])) == ["b", "tepb"] and "ma" not in r, r)

    # AC-755: symlink có sẵn trong cây → chặn ở kiem
    (W / "L").mkdir()
    (W / "L" / "b").symlink_to(ngoai)
    r = kiem(LOW, W, "L", [("b/y", 1)])
    check("AC-755", f"[{S}] dich/A/b → ngoai: lien_ket [b], không mã, ngoai/y không có", r.get("lien_ket") == ["b"] and "ma" not in r and not (ngoai / "y").exists(), r)
    (W / "L2").symlink_to(ngoai)
    r = kiem(LOW, W, "L2", [("y", 1)])
    check("AC-755", f"[{S}] dich/A → ngoai: lien_ket [.]", r.get("lien_ket") == ["."] and "ma" not in r, r)
    (W / "L3" / "b").mkdir(parents=True)
    (W / "L3" / "b" / "c").symlink_to(ngoai)
    r = kiem(LOW, W, "L3", [("b/c/z", 1)])
    check("AC-755", f"[{S}] link sâu A/b/c: lien_ket [b/c]", r.get("lien_ket") == ["b/c"], r)
    (W / "L4" / "c").mkdir(parents=True)
    (W / "L4" / "b").symlink_to("./c")
    r = kiem(LOW, W, "L4", [("b/y", 1)])
    check("AC-755", f"[{S}] link tương đối trỏ trong cây (A/b → ./c): vẫn chặn (lead chốt)", r.get("lien_ket") == ["b"], r)
    (W / "L5").mkdir()
    (W / "L5" / "x").symlink_to(ngoai / "x")
    r = kiem(LOW, W, "L5", [("x", 1)])
    check("AC-755", f"[{S}] tệp đích là link: lien_ket [x]", r.get("lien_ket") == ["x"], r)
    check("AC-755", f"[{S}] ngoai không đổi sau các ca link", tree(ngoai) == {"x": sha(ngoai / "x")} and (ngoai / "x").read_bytes() == b"goc-ngoai", tree(ngoai))

    # AC-755 đua 1: link chen vào giữa kiem và tao → tao kiểm lại trước khi tạo thư mục con nào
    (W / "R1" / "z").mkdir(parents=True)
    k = kiem(LOW, W, "R1", [("a1/f", 1), ("z/y", 1)])
    (W / "R1" / "z").rmdir()
    (W / "R1" / "z").symlink_to(ngoai)
    lb = len(LOG)
    r = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "bo_qua"})
    check("AC-755", f"[{S}] đua kiem→tao: z thành link → tao trả lien_ket [z], chưa mkdir a1 (kiểm hết trước khi tạo)", r.get("lien_ket") == ["z"] and not (W / "R1" / "a1").exists(), r)
    hong = tm(lb)
    check("AC-760", f"[{S}] tao hỏng vì link: đúng một dòng «create folders failed … link», không tên con", hong == [f"{LOW} {W}/R1 create folders failed, partial folders may remain (count unknown): link"], hong)
    post({"host": LOW, "buoc": "xong", "ma": k["ma"]})
    check("AC-760", f"[{S}] xong sau tao hỏng: không thêm dòng", len(tm(lb)) == 1, tm(lb))
    # đích chưa có lúc kiem, thành link lúc tao
    k = kiem(LOW, W, "R2", [("y", 1)])
    (W / "R2").symlink_to(ngoai)
    r = post({"host": LOW, "buoc": "tao", "ma": k["ma"]})
    check("AC-755", f"[{S}] đua: dich/A chưa có lúc kiem, thành link lúc tao → lien_ket [.], ngoai không có gì mới", r.get("lien_ket") == ["."] and sorted(os.listdir(ngoai)) == ["x"], r)
    post({"host": LOW, "buoc": "xong", "ma": k["ma"]})

    # AC-755 đua 2: link chen vào giữa tao và /ssh/len → không ghi ra ngoài
    k = kiem(LOW, W, "R3", [("b/y", 4), ("x", 9)], dirs=["b"])
    post({"host": LOW, "buoc": "tao", "ma": k["ma"]})
    (W / "R3" / "b").rmdir()
    (W / "R3" / "b").symlink_to(ngoai)
    r = put(LOW, f"{W}/R3/b/y", b"yyyy", k["ma"])
    check("AC-755", f"[{S}] đua tao→/ssh/len: thư mục cha thành link ra ngoài → «points outside», ngoai/y không có, không sót .fa-len.*",
          "points outside" in str(r.get("loi")) and not (ngoai / "y").exists() and not scraps(ngoai, W / "R3"), [r, scraps(ngoai, W / "R3")])
    # A thành link sau tao
    os.rename(W / "R3", W / "R3-that")
    (W / "R3").symlink_to(ngoai)
    r = put(LOW, f"{W}/R3/x", b"xxxxxxxxx", k["ma"])
    check("AC-755", f"[{S}] đua: chính dich/A thành link sau tao → từ chối, ngoai/x giữ nguyên", "points outside" in str(r.get("loi")) and (ngoai / "x").read_bytes() == b"goc-ngoai", r)
    post({"host": LOW, "buoc": "xong", "ma": k["ma"], "huy": True})
    # đua 3: tệp đích thành link sau kiem, ghi đè
    (W / "R4").mkdir()
    (W / "R4" / "x").write_bytes(b"cu")
    k = kiem(LOW, W, "R4", [("x", 3)])
    post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "ghi_de"})
    (W / "R4" / "x").unlink()
    (W / "R4" / "x").symlink_to(ngoai / "x")
    r = put(LOW, f"{W}/R4/x", b"BAD", k["ma"], de=True)
    check("AC-755", f"[{S}] đua: tệp đích thành link, X-Fa-De 1 → «A link with this name», đích ngoài không đổi",
          "link with this name" in str(r.get("loi")) and (ngoai / "x").read_bytes() == b"goc-ngoai" and not scraps(W / "R4"), r)
    post({"host": LOW, "buoc": "xong", "ma": k["ma"]})

    # dich đi qua symlink ở TRÊN nó (như /tmp → /private/tmp): hợp lệ, vẫn lên
    (g.nha / "that").mkdir()
    (g.nha / "lk").symlink_to(g.nha / "that")
    k, t, ups, x = full(LOW, g.nha / "lk", "A", {"b/y": b"qua-link-tren"})
    check("AC-755", f"[{S}] dich có link ở cấp trên (không thuộc cây lô): vẫn lên đúng chỗ thật", ups == [{"ok": True}] and (g.nha / "that/A/b/y").read_bytes() == b"qua-link-tren", [k, t, ups])

    # 255 byte đúng → nhận và tạo được
    vn255 = "ệ" * 85
    k, t, ups, x = full(LOW, W, "N", {f"{vn255}/{vn255}": b"n"})
    check("AC-755", f"[{S}] đoạn tên đúng 255 byte (85 chữ ệ): nhận, lên Host", ups == [{"ok": True}] and (W / "N" / vn255 / vn255).read_bytes() == b"n", [k, t, ups])

    # AC-760: tao hỏng vì không mkdir được → một dòng, gọi lại vẫn một
    if os.geteuid() != 0:
        (W / "M" / "b").mkdir(parents=True)
        os.chmod(W / "M" / "b", 0o555)
        try:
            k = kiem(LOW, W, "M", [("b/c/z", 1)])
            lb = len(LOG)
            r = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "bo_qua"})
            r2 = post({"host": LOW, "buoc": "tao", "ma": k["ma"], "de": "bo_qua"})
            post({"host": LOW, "buoc": "xong", "ma": k["ma"]})
            check("AC-754", f"[{S}] không mkdir được b/c: khong_tao [b/c]", r.get("khong_tao") == ["b/c"], r)
            check("AC-760", f"[{S}] tao hỏng (mkdir) hai lần rồi xong: đúng một dòng «mkdir failed», không tên con",
                  r2.get("khong_tao") == ["b/c"] and len(tm(lb)) == 1 and tm(lb)[0] == f"{LOW} {W}/M create folders failed, partial folders may remain (count unknown): mkdir failed", tm(lb))
        finally:
            os.chmod(W / "M" / "b", 0o755)
    reset()


def log_cases(g: GiaSsh) -> None:
    W = g.nha / "w2"
    W.mkdir()
    lb = len(LOG)
    r = put(LOW, f"{W}/le.txt", b"le")
    check("AC-760", "Upload Files lẻ (không X-Fa-Lo) vẫn ghi SSH-LEN như cũ", r == {"ok": True} and [k for k, _ in LOG[lb:]] == ["SSH-LEN"], LOG[lb:])
    # bỏ dở: lô đã tao rồi hết hạn → purge ghi «abandoned»
    k = kiem(LOW, W, "P", [("a", 1), ("b", 1)])
    post({"host": LOW, "buoc": "tao", "ma": k["ma"]})
    put(LOW, f"{W}/P/a", b"1", k["ma"])
    with files.ssh_batch_lock:
        files.ssh_batches[k["ma"]]["het"] = time.time() - 1
    lb = len(LOG)
    post({"host": LOW, "buoc": "xong", "ma": "khac"})
    check("AC-760", "lô qua tao rồi hết hạn: một dòng «1/2 files …, abandoned» khi cầu dọn lô", tm(lb) == [f"{LOW} {W}/P 1/2 files, 1 bytes, 0 overwritten, abandoned"], tm(lb))
    r = put(LOW, f"{W}/P/b", b"1", k["ma"])
    check("AC-760", "lô đã dọn: /ssh/len hết hạn, không ghi", "expired" in str(r.get("loi")) and not (W / "P/b").exists(), r)
    # lô chưa tao bị đẩy khỏi 20 lô → không dòng; lô đã tao bị đẩy → bỏ dở
    k0 = kiem(LOW, W, "Q", [("a", 1)])
    post({"host": LOW, "buoc": "tao", "ma": k0["ma"]})
    lb = len(LOG)
    for i in range(files.SSH_BATCH_MAX):
        kiem(LOW, W, f"Q{i}", [("a", 1)])
    check("AC-760", "lô đã tao bị đẩy khỏi 20 lô: đúng một dòng bỏ dở; 19 lô chưa tao: không dòng", tm(lb) == [f"{LOW} {W}/Q 0/1 files, 0 bytes, 0 overwritten, abandoned"], tm(lb))
    reset()


def env_cases(g: GiaSsh) -> None:
    W = g.nha / "w3"
    W.mkdir()
    n0 = g.so_lan()
    k, t, ups, x = full(LOW, W, "E", {"a": b"1"})
    calls = range(n0 + 1, g.so_lan() + 1)
    envs = [g.env(i) for i in calls]
    check("AC-747", f"ssh của kiem, tao, /ssh/len lô ({len(envs)} lần) không mang PYTHONPYCACHEPREFIX, JIG_SO; còn PATH",
          len(envs) == 3 and all(e and "JIG_SO" not in e and "PYTHONPYCACHEPREFIX" not in e and e.get("PATH") == os.environ["PATH"] for e in envs), [sorted(set(e) & {"JIG_SO", "PYTHONPYCACHEPREFIX"}) for e in envs])
    check("AC-758", "một lô 1 tệp = 3 lệnh ssh (kiem, tao, /ssh/len); xong không gọi ssh", g.so_lan() - n0 == 3 and x.get("ok") is True, g.so_lan() - n0)
    reset()


try:
    first = True
    for sh in SHELLS:
        g = GiaSsh(TMP / ("g-" + Path(sh).name), sh)
        config.SSH_BIN = str(g.bin)
        if first:
            no_ssh_cases(g)
            log_cases(g)
            env_cases(g)
            first = False
        shell_cases(g, sh)
    check("AC-755", f"chạy script Host với các shell: {', '.join(SHELLS)}", len(SHELLS) >= 1, SHELLS)
finally:
    shutil.rmtree(TMP, ignore_errors=True)

print(f"\n{'HONG: ' + ', '.join(sorted(set(broken_set))) if broken_set else 'xanh'}")
sys.exit(1 if broken_set else 0)

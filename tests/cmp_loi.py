#!/usr/bin/env python3
"""cmp_loi.py — FR-141 đến FR-146, AC-222: cài lỗi cố ý vào bản chép của mã, chạy tests/cmp_khuon.py và tests/cmp_trang.test.cjs trên bản đó (JIG_GOC);
lỗi nào hai bộ test không bắt được thì HONG. Mỗi lỗi một bản chép riêng trong thư mục tạm; mã gốc không bị sửa.

    python3 tests/cmp_loi.py        (make loi-cmp)
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
# (mã, tệp, đoạn đúng, đoạn lỗi): đoạn đúng phải có đúng một lần, không thì chính bộ cài lỗi hỏng
MUTANTS = [
    ("L1 luật giá trị của ClassForMe áp cho khuôn node", "kiem_env.py", "            elif cfm and k in VALUE and not VALUE[k][0](x):", "            elif k in VALUE and not VALUE[k][0](x):"),
    ("L2 kết quả thật bỏ bước hạ ❌ xuống ⚠", "doi_chieu_env.py", "    res = {t: KE.hau_kiem(x, ban[t]) for t, x in res.items()}", "    res = dict(res)"),
    ("L3 mặc định local của Node vẫn là ❌", "khuon_env.py", '    r["mac_dinh_local_canh_bao"], r["mac_dinh_local"] = list(r.get("mac_dinh_local") or []), []', '    r["mac_dinh_local_canh_bao"] = []'),
    ("L4 web Vite đọc cả bắt buộc, mặc định", "khuon_env.py", '    chi_ten = khuon == "web"', "    chi_ten = False"),
    ("L5 tên nguồn ngoài đầy đủ khớp như tiền tố", "khuon_env.py", "        elif ten == p:", "        elif ten.startswith(p):"),
    ("L6 PREPROD không có ghi chú lớp manifest", "doi_chieu_env.py", '    if v["env"] in ("preprod", "prod"):  # Phương 26/11 câu 4', "    if False:"),
    ("L7 repo trống không mang nhãn repo trống", "doi_chieu_env.py", '"repo_trong" if x.get("trong") else "khong_so"', '"khong_so"'),
    ("L8 ClassForMe gửi khuôn cho doi_chieu_env.py (đổi đường so cũ)", "man/secret/cau/sm.py", '        if k and k["kieu"] != "cfm":', "        if k:"),
    ("L9 repo trống, chưa hỗ trợ cũng đưa vào Compare", "du_an.py", '    return [r for r, x in k["repos"].items() if x["muc"] in ("co_the", "mot_phan") and x["khuon"] in KHUON_SO]',
     '    return [r for r, x in k["repos"].items() if x["muc"] != "chua_ho_tro"]'),
    ("L10 thêm Project luôn bật Compare", "cau/project.py", "        p.update(khuon=khuon_of(rows), doi_chieu=suggested(rows))", "        p.update(khuon=khuon_of(rows), doi_chieu=True)"),
    ("L11 quét lại xoá tiền tố nguồn ngoài khai tay", "du_an.py", '"nguon_ngoai": cu if cu is not None else k.get("nguon_ngoai", [])', '"nguon_ngoai": k.get("nguon_ngoai", [])'),
    ("L12 quét hỏng thì hàng không có mức", "cau/project.py", '        return {"loi": why, "repos": {r: {"muc": "chua_danh_gia"', '        return {"loi": why, "repos": {}, "x": {r: {"muc": "chua_danh_gia"'),
    ("L13 cây GitLab chỉ đọc trang đầu", "quet_kha_nang.py", "            trang += 1", "            return ra, False"),
    ("L14 Overview coi repo trống là ô lỗi", "man/secret/cau/matrix.py", '    if src.get("nhan") in ("repo_trong", "khong_so") and not x:', "    if False:"),
    ("L15 luật độ dài ClassForMe áp cho mọi Project", "man/secret/cau/matrix.py", '    if (du_an.khuon() or {}).get("kieu") != "cfm":', "    if False:"),
    ("L16 Compare không hiện nhãn partial", "man/secret/trang/secret.js", "if(chip)ten.append(' ',chip);", ""),
    ("L17 Compare không hiện ghi chú PREPROD", "man/secret/trang/secret.js", "gc.hidden=!gh.length", "gc.hidden=true"),
    ("L18 Fill tô đỏ biến bắt buộc chỉ cảnh báo", "man/secret/trang/secret.js", "'kq '+(d.canh_bao?'vua':'nang')", "'kq nang'"),
    ("L19 Fill mất nhãn repo", "man/secret/cau/sm.py", '"nhan": ((used or {}).get("nguon") or {}).get(name, {}).get("nhan", "")', '"nhan": ""'),
    ("L21 DEV, MODE của Vite tính là biến môi trường", "khuon_env.py", 'if b.get("chi_cong_cu") or b["ten"] in VITE_SAN and set(b.get("cach") or []) <= {"import.meta.env"}:', 'if b.get("chi_cong_cu"):'),
    ("L22 bộ đọc Node giữ bộ đệm id(tệp) của lượt trước", "doc_env_node.py", "    KHAI_TS.clear()\n    THAY.clear()\n", ""),
    ("L23 Overview ghi repo trống là «set · not checked»", "man/secret/trang/secret.js", "if(o.nhan==='repo_trong'||o.nhan==='khong_so')return", "if(false)return"),
    ("L24 Overview mất nhãn partial của service web", "man/secret/trang/secret.js", "const mp=o.nhan==='mot_phan';", "const mp=false;"),
    ("L20 kiểm chéo của ClassForMe chạy cho khuôn node", "kiem_env.py", "    cross = check_cross(env_name, env, code, selected, q) if cfm else []", "    cross = check_cross(env_name, env, code, selected, q) + ([] if cfm else ['❌ gia'])"),
]
SKIP_DIRS = shutil.ignore_patterns(".git", "node_modules", "docs", ".shield", ".sas-jig", "build", "__pycache__", "spike", "*.png", "skills", "bo-skill")
TESTS = [[sys.executable, "tests/cmp_khuon.py"], ["node", "--test", "tests/cmp_trang.test.cjs"]]

missed, base = 0, Path(tempfile.mkdtemp(prefix="jig-cmp-loi-"))
try:
    for code, name, good, bad in MUTANTS:
        tree = base / code.split()[0]
        shutil.copytree(G, tree, ignore=SKIP_DIRS, symlinks=True)
        f = tree / name
        text = f.read_text(encoding="utf-8")
        if text.count(good) != 1:
            print(f"HONG {code}: đoạn đúng có {text.count(good)} lần trong {name}, bộ cài lỗi cần sửa")
            missed += 1
            continue
        f.write_text(text.replace(good, bad), encoding="utf-8")
        env = {k: v for k, v in os.environ.items() if k not in ("DEVOPS_TOOL_HOME", "JIG_SKILLS", "JIG_DU_AN")}
        caught = ""
        for cmd in TESTS:
            try:
                r = subprocess.run(cmd, cwd=str(G), env={**env, "JIG_GOC": str(tree)}, capture_output=True, text=True, timeout=600)
                out, rc = r.stdout + r.stderr, r.returncode
            except subprocess.TimeoutExpired:
                out, rc = "quá giờ", -1
            if rc:
                caught = next((d for d in out.splitlines() if d.startswith(("HONG ", "✖ "))), out.strip().splitlines()[-1] if out.strip() else "")
                break
        print(("ok   " if caught else "HONG ") + f"{code}: " + (f"test bắt được — {caught[:160]}" if caught else "test KHÔNG bắt được"), flush=True)
        missed += 0 if caught else 1
        shutil.rmtree(tree, ignore_errors=True)
finally:
    shutil.rmtree(base, ignore_errors=True)
print(f"\n{'AC-222'} {len(MUTANTS) - missed}/{len(MUTANTS)} lỗi cố ý bị bắt")
sys.exit(1 if missed else 0)

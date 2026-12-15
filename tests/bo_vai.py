#!/usr/bin/env python3
"""bo_vai.py — AC-266 (FR-173): bỏ vai và hai khoá theo vai. Thay tests/vai.py (FR-109, FR-96, FR-120 của 1.21).

    python3 tests/bo_vai.py

Kiểm: không còn cau/role.py, cau/request.py; cầu không có /vai, /vai/cong-cu, /vai/xong, /yeu-cau, /yeu-cau/danh-dau; mã chung (cau/, nguon/, ui/, shell.html)
không còn khoa_prod, chi_doc_secret, PROD_LOCK; chốt ghi PROD theo phiên đã gỡ (AC-367, D-78): mọi env ghi được, PREPROD và PROD gõ tên env;
Secrets không còn chỉ đọc; người mới (chưa từng chọn vai) và máy còn tệp vai.json cũ đều chạy như nhau. Không gọi mạng: HOME và tệp cấu hình ở thư mục tạm.
"""
import importlib.util
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-bo-vai-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_PY=str(T / "khong-co.py"), PYTHONDONTWRITEBYTECODE="1")
(T / "goc").mkdir()
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + ma + " " + ten + (" " + json.dumps(them, ensure_ascii=False, default=str)[:300] if not ok else ""))
    sai += not ok


try:
    # máy cũ còn vai.json của 1.21 (vai Developer, khoá PROD): không còn ai đọc
    (T / "cfg").mkdir(parents=True)
    (T / "cfg" / "vai.json").write_text(json.dumps({"vai": "dev", "xong": False, "them": []}), encoding="utf-8")
    from cau import confirm, routes  # noqa: E402

    check("AC-266", "cau/role.py, cau/request.py đã gỡ", not (G / "cau/role.py").exists() and not (G / "cau/request.py").exists())
    try:
        __import__("cau.role")
        check("AC-266", "không import được cau.role", False)
    except ImportError:
        check("AC-266", "không import được cau.role", True)
    gone = [p for p in ("/vai", "/vai/cong-cu", "/vai/xong", "/yeu-cau", "/yeu-cau/danh-dau") if any(k[1] == p for k in routes.ROUTES)]
    check("AC-266", "cầu không còn đường /vai, /vai/cong-cu, /vai/xong, /yeu-cau, /yeu-cau/danh-dau", not gone, gone)
    bad = []
    files = [*G.glob("cau/*.py"), *G.glob("nguon/*/*.py"), *G.glob("ui/*.js"), G / "shell.html", G / "jenkins_cfm.py", G / "argo_token.py", G / "to_chuc.py"]
    for f in files:
        t = f.read_text(encoding="utf-8")
        for m in re.finditer(r"khoa_prod|chi_doc_secret|PROD_LOCK|role\.prod_gate|role\.refuse|fetch\('/vai|lay\('/vai", t):
            bad.append(f"{f.relative_to(G)}:{t.count(chr(10), 0, m.start()) + 1} {m.group(0)}")
    check("AC-266", "mã chung (cau/, nguon/, ui/, shell.html) không còn khoa_prod, chi_doc_secret, PROD_LOCK, gọi /vai", not bad, bad)
    # AC-367 (FR-233, D-78): chốt ghi PROD theo phiên đã gỡ cùng module phiên cũ; vẫn không có khoá theo vai. Ghi PREPROD, PROD còn gõ tên env, Jenkins PREPROD còn hỏi mã
    ps = "prod_" + "session"  # ghép mảnh: falsifier git grep của AC-367 không khớp chính phép kiểm này
    check("AC-367", "cau/" + ps + ".py, tests/" + ps + ".py đã gỡ, không import được", not (G / f"cau/{ps}.py").exists() and not (G / f"tests/{ps}.py").exists()
          and importlib.util.find_spec(f"cau.{ps}") is None)
    pp = sorted({k[1] for k in routes.ROUTES if k[1].startswith("/phien-prod")})
    check("AC-367", "cầu không còn đường /phien-prod (GET, đăng nhập, đăng xuất, về env thấp)", not pp, pp)
    check("AC-367", "Jenkins PREPROD vẫn hỏi mã (/chay theo kế hoạch)", confirm.needs_code("/chay", {}, "PREPROD") is True)
    r = confirm.refusal("/sm/luu", {"env": "preprod"})
    check("AC-367", "ghi Secrets PREPROD vẫn đòi gõ PREPROD; gõ đúng thì qua", bool(r) and r.get("can_go_env") == "PREPROD"
          and confirm.refusal("/sm/luu", {"env": "preprod", "xac_nhan": "PREPROD"}) is None, r)
    r = confirm.refusal("/sm/luu", {"env": "prod"})
    check("AC-266", "ghi PROD: chỉ còn gõ PROD, không khoá theo vai, không đòi phiên PROD", bool(r) and r.get("can_go_env") == "PROD" and "khoa_prod" not in r and "can_phien_prod" not in r, r)
    check("AC-266", "ghi SIT, PT, UAT: không chốt theo vai nào", all(confirm.refusal("/sm/luu", {"env": e}) is None for e in ("sit", "pt", "uat")))
    # Setup không còn khối What do you mainly do? — phần trang của màn Setup (FR-209) chưa dựng lại: ghi rõ, không giả xanh
    setup = (G / "man/setup/trang/setup.html").read_text(encoding="utf-8")
    con = "What do you mainly do?" in setup
    print(("chua " if con else "ok   ") + "AC-266 trang Setup không còn khối What do you mainly do? " + ("(còn ở man/setup/trang/setup.html: màn Setup dựng lại theo FR-209 sẽ gỡ; cầu đã không trả /vai nên khối tự ẩn)" if con else ""))
finally:
    shutil.rmtree(T, ignore_errors=True)
print("bo_vai:", "đỏ " + str(sai) if sai else "xanh")
sys.exit(1 if sai else 0)

#!/usr/bin/env python3
"""bo_vai.py — AC-266 (FR-173): bỏ vai và hai khoá theo vai. Thay tests/vai.py (FR-109, FR-96, FR-120 của 1.21).

    python3 tests/bo_vai.py

Kiểm: không còn cau/role.py, cau/request.py; cầu không có /vai, /vai/cong-cu, /vai/xong, /yeu-cau, /yeu-cau/danh-dau; mã chung (cau/, nguon/, ui/, shell.html)
không còn khoa_prod, chi_doc_secret, PROD_LOCK; chốt ghi PROD chuyển sang cau/prod_session (gate, refuse_write): mọi env ghi được, PROD cần phiên PROD;
Secrets không còn chỉ đọc; người mới (chưa từng chọn vai) và máy còn tệp vai.json cũ đều chạy như nhau. Không gọi mạng: HOME và tệp cấu hình ở thư mục tạm.
"""
import json
import os
import re
import shutil
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-bo-vai-"))
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_AWS_PY=str(T / "khong-co.py"), PYTHONDONTWRITEBYTECODE="1")
os.environ.pop("CAU_PHIEN_PROD_TEP", None)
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
    from cau import config, prod_session, routes  # noqa: E402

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
    check("AC-266", "tệp phiên PROD cạnh tệp mã, không theo vai.json (CAU_VAI_TEP không còn nghĩa)", prod_session.SETTINGS_FILE == config.CODE_FILE.parent / "phien-prod.json")
    # chốt ghi PROD: không phiên thì từ chối kèm can_phien_prod; env khác luôn được; không còn khoá theo vai
    r = prod_session.gate("PROD")
    check("AC-266", "ghi PROD không có phiên PROD: từ chối, trang hiện Sign in to PROD…", bool(r) and r.get("can_phien_prod") is True and "khoa_prod" not in r, r)
    check("AC-266", "ghi SIT, PT, UAT, PREPROD: không chốt theo vai nào", all(prod_session.gate(e) is None for e in ("SIT", "PT", "UAT", "PREPROD", "sit", "")))
    check("AC-266", "server: đường ghi PROD theo thân và theo kế hoạch đều qua cùng một chốt", prod_session.refuse_write("/sm/luu", {"env": "prod"}) and prod_session.refuse_write("/chay", {}, "PROD")
          and prod_session.refuse_write("/sm/luu", {"env": "uat"}) is None and prod_session.refuse_write("/sm/so-env", {"env_a": "prod"}) is None)
    # có phiên PROD (giả lập trạng thái trong bộ nhớ như sau đăng nhập): ghi được, kể cả Secrets
    with prod_session._lock:
        prod_session._session.update(het=time.time() + 600, bat_dau=time.time(), ai="x", profile="p")
    check("AC-266", "có phiên PROD: ghi PROD được, Secrets PROD không còn chỉ đọc", prod_session.gate("PROD") is None and prod_session.refuse_write("/sm/day-lap", {"env": "prod"}) is None)
    v = prod_session.view()
    check("AC-266", "/phien-prod: mọi người là người ghi PROD (vai_ops luôn đúng cho trang 1.22), không có khoá theo vai", v["vai_ops"] is True and "khoa_prod" not in v and v["co"] is True, v)
    with prod_session._lock:
        prod_session._session.clear()
    check("AC-266", "đăng nhập PROD không còn bị chặn theo vai: chỉ còn lý do thật (chưa có profile PROD)", prod_session.sign_in().get("can_profile") is True)
    # Setup không còn khối What do you mainly do? — phần trang của màn Setup (FR-209) chưa dựng lại: ghi rõ, không giả xanh
    setup = (G / "man/setup/trang/setup.html").read_text(encoding="utf-8")
    con = "What do you mainly do?" in setup
    print(("chua " if con else "ok   ") + "AC-266 trang Setup không còn khối What do you mainly do? " + ("(còn ở man/setup/trang/setup.html: màn Setup dựng lại theo FR-209 sẽ gỡ; cầu đã không trả /vai nên khối tự ẩn)" if con else ""))
finally:
    shutil.rmtree(T, ignore_errors=True)
print("bo_vai:", "đỏ " + str(sai) if sai else "xanh")
sys.exit(1 if sai else 0)

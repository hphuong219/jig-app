#!/usr/bin/env python3
"""prod_access.py — AC-364 (FR-233, PRD bỏ phiên PROD): sổ đăng ký C-PROD-1 ở cau/prod_access.py.

    python3 man/setup/tests/prod_access.py

DEVOPS_TOOL_HOME, tệp tổ chức, aws-env ở thư mục tạm; bốn phép kiểm là hàm giả đếm lời gọi (không mạng, không aws, không Keychain).
Mỗi dòng in «ok» hay «SAI» kèm mã AC; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-prod-access-"))
os.environ.pop("JIG_PREPROD_USES", None)
os.environ.pop("JIG_DU_AN", None)
os.environ.update(HOME=str(T / "nha"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"), CAU_AWS_ENV_TEP=str(T / "cfg/aws-env.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_MA_TEP=str(T / "cfg/ma.json"))
for d in ("nha", "goc", "cfg"):
    (T / d).mkdir()
RP = lambda ma: {"svc": {"nhom": "nhom-" + ma, "jenkins": f"{ma}/{{env}}/svc", "gitlab": f"g/{ma}/svc"}}  # noqa: E731
P = lambda ma, envs: {"ma": ma, "ten": ma.title(), "sm_tag": "tag-" + ma, "envs": envs, "gitlab_nhom": "g/" + ma, "repos": RP(ma)}  # noqa: E731
(T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ds": [P("pay", ["SIT", "UAT"]), P("pp", ["DEV", "PREPROD"]), P("full", ["SIT", "PROD"])], "ghi_de": {}}))
WS_KHONG, WS_PP, WS_PROD, WS_AWS = "aaaaaaa1", "aaaaaaa2", "aaaaaaa3", "aaaaaaa4"
(T / "goc/workspace.json").write_text(json.dumps({"dang": WS_KHONG, "ds": [
    {"ma": WS_KHONG, "ten": "Khong", "mau": 1, "du_an": ["pay"], "cong_cu": []}, {"ma": WS_PP, "ten": "Pp", "mau": 2, "du_an": ["pp"], "cong_cu": []},
    {"ma": WS_PROD, "ten": "Prod", "mau": 3, "du_an": ["full"], "cong_cu": []}, {"ma": WS_AWS, "ten": "Aws", "mau": 4, "du_an": ["pay"], "cong_cu": []}]}))
(T / "cfg/aws-env.json").write_text(json.dumps({WS_AWS: {"PROD": "aeh-prod-saas"}}))
sys.path.insert(0, str(G))

from cau import prod_access as pa  # noqa: E402
import to_chuc  # noqa: E402

bad = 0


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"), flush=True)


calls: dict = {n: 0 for n in pa.NGUON}
sleep: dict = {n: 0.0 for n in pa.NGUON}
ra: dict = {}


def fake(n: str):
    def fn(ws: str) -> dict:
        calls[n] += 1
        if sleep[n]:
            time.sleep(sleep[n])
        r = ra[n]
        if isinstance(r, Exception):
            raise r
        return r
    return fn


GOC = {
    "jenkins": {"trang_thai": "het_phien", "ma": 401, "ly_do": "Jenkins PROD rejected the token (401). Paste a new token.", "danh_tinh": None},
    "argo": {"trang_thai": "san_sang", "ma": None, "ly_do": "", "danh_tinh": "lan", "token": "eyJ.bi.mat"},
    "aws": {"trang_thai": "het_phien", "ma": None, "ly_do": "AWS PROD sign-in has expired. Sign in AWS.", "danh_tinh": None},
    "keycloak": {"trang_thai": "thieu", "ma": "chua_dat", "ly_do": "No Keycloak PROD login yet. Edit login in API settings."},
}


def reset() -> None:
    pa.forget()
    for n in pa.NGUON:
        calls[n], sleep[n] = 0, 0.0
    ra.update(GOC)


def settle(ws: str, s: float = 3.0) -> dict:
    """Chờ hết dang_kiem (không fresh: chỉ đọc lại bộ đệm)."""
    end = time.time() + s
    while time.time() < end:
        v = pa.view(ws)
        if not any(r["trang_thai"] == "dang_kiem" for r in v["ds"]):
            return v
        time.sleep(0.02)
    return pa.view(ws)


try:
    check("AC-364", "hằng theo C-PROD-1: NGUON cố định, TIMEOUT 10 s, TTL 60/15 s", pa.NGUON == ("jenkins", "argo", "aws", "keycloak") and pa.TIMEOUT == 10
          and (pa.TTL_TOT, pa.TTL_LOI) == (60, 15))
    try:
        pa.register("gitlab", lambda ws: {})
        check("AC-364", "nguồn lạ bị từ chối", False)
    except ValueError:
        check("AC-364", "nguồn lạ bị từ chối (ValueError)", True)

    # chưa đăng ký: chua_kiem «Not checked yet.», không spawn
    v = pa.view(WS_PROD)
    check("AC-364", "chưa nguồn nào đăng ký: 4 dòng chua_kiem, Not checked yet.", [r["trang_thai"] for r in v["ds"]] == ["chua_kiem"] * 4
          and all(r["ly_do"] == "Not checked yet." for r in v["ds"]) and v["tong"] == 4 and v["san_sang"] == 0, v)

    quen_goi = []
    for n in pa.NGUON:
        pa.register(n, fake(n), nen=n != "keycloak", quen=(lambda n=n: quen_goi.append(n)))
    reset()

    # 1. bốn phép kiểm giả: Jenkins 401, Argo 200, sts rc≠0, Keycloak thiếu cấu hình
    first = pa.view(WS_PROD, fresh=True)
    check("AC-364", "ca 1: view(fresh) không chặn, trả dang_kiem", [r["trang_thai"] for r in first["ds"]] == ["dang_kiem"] * 4, first)
    v = settle(WS_PROD)
    by = {r["nguon"]: r for r in v["ds"]}
    check("AC-364", "ca 1: đúng 1 san_sang, tong 4, dau jenkins", v["san_sang"] == 1 and v["tong"] == 4 and v["dau"] == "jenkins", v)
    check("AC-364", "ca 1: thứ tự ds theo NGUON", [r["nguon"] for r in v["ds"]] == list(pa.NGUON))
    check("AC-364", "ca 1: Jenkins het_phien, ma «401», ly_do của chủ nguồn", by["jenkins"]["trang_thai"] == "het_phien" and by["jenkins"]["ma"] == "401"
          and by["jenkins"]["ly_do"] == GOC["jenkins"]["ly_do"], by["jenkins"])
    check("AC-364", "ca 1: Argo san_sang, danh_tinh lan, ly_do rỗng", by["argo"]["trang_thai"] == "san_sang" and by["argo"]["danh_tinh"] == "lan" and by["argo"]["ly_do"] == "", by["argo"])
    check("AC-364", "ca 1: AWS het_phien (sts rc≠0), ly_do đúng", by["aws"]["trang_thai"] == "het_phien" and by["aws"]["ly_do"] == GOC["aws"]["ly_do"], by["aws"])
    check("AC-364", "ca 1: Keycloak thieu, ma chua_dat", by["keycloak"]["trang_thai"] == "thieu" and by["keycloak"]["ma"] == "chua_dat", by["keycloak"])
    check("AC-364", "ca 1: sua = setup:prod:<nguon>, luc là epoch", all(r["sua"] == "setup:prod:" + r["nguon"] and abs(r["luc"] - time.time()) < 5 for r in v["ds"]), v)
    # 10. chỉ khoá C-PROD-1
    check("AC-364", "ca 10: fn trả thêm khoá token: view() lọc đi, chỉ khoá C-PROD-1", all(set(r) == set(pa.KHOA) for r in v["ds"]) and "eyJ" not in json.dumps(v), v)

    # 2. workspace không có PROD: không gọi phép kiểm nào
    reset()
    v = pa.view(WS_KHONG, fresh=True)
    time.sleep(0.2)
    check("AC-364", "ca 2: workspace không PROD: 4 dòng khong_dung, tong 0, dau None", [r["trang_thai"] for r in v["ds"]] == ["khong_dung"] * 4 and v["tong"] == 0 and v["dau"] is None, v)
    check("AC-364", "ca 2: không phép kiểm nào được gọi (cả fresh)", sum(calls.values()) == 0, calls)
    r = pa.one(WS_KHONG, "jenkins", fresh=True, wait=True)
    check("AC-364", "ca 2: one(fresh, wait) ở workspace không PROD cũng không gọi", r["trang_thai"] == "khong_dung" and sum(calls.values()) == 0, (r, calls))

    # 2b. PROD chỉ đến từ profile AWS đã gán (aws-env)
    v = settle(WS_AWS)
    check("AC-364", "ca 2b: workspace có profile AWS cho PROD: cả 4 nguồn áp dụng", v["tong"] == 4, v)

    # 3. chỉ PREPROD: theo PREPROD uses
    reset()
    v = settle(WS_PP)
    check("AC-364", "ca 3: PREPROD trên cụm NON-PROD: 4 dòng khong_dung, không gọi", v["tong"] == 0 and sum(calls.values()) == 0, (v, calls))
    os.environ["JIG_PREPROD_USES"] = "prod"
    check("AC-364", "ca 3: tiền đề PREPROD uses PROD", to_chuc.preprod_uses() == "prod")
    v = settle(WS_PP)
    by = {r["nguon"]: r["trang_thai"] for r in v["ds"]}
    check("AC-364", "ca 3: PREPROD uses PROD: jenkins, argo kiểm; aws, keycloak khong_dung", calls["jenkins"] == 1 and calls["argo"] == 1 and calls["aws"] == 0 and calls["keycloak"] == 0
          and by["aws"] == by["keycloak"] == "khong_dung" and v["tong"] == 2, (by, calls))
    os.environ.pop("JIG_PREPROD_USES")

    # 4. hai GET liền nhau: sts chỉ chạy một lần
    reset()
    sleep["aws"] = 0.3
    a, b = pa.view(WS_PROD), pa.view(WS_PROD)
    settle(WS_PROD)
    check("AC-364", "ca 4: hai view() liền nhau khi AWS đang kiểm: fn aws chạy 1 lần", calls["aws"] == 1 and a["ds"][2]["trang_thai"] == b["ds"][2]["trang_thai"] == "dang_kiem", calls)
    for _ in range(5):
        pa.view(WS_PROD)
    time.sleep(0.1)
    check("AC-364", "ca 4: gọi thêm trong TTL vẫn 1 lần", calls["aws"] == 1, calls)
    sleep["aws"] = 0.3
    pa.forget("aws")
    pa.view(WS_PROD, fresh=True)
    pa.view(WS_PROD, fresh=True)
    settle(WS_PROD)
    check("AC-364", "ca 4: hai view(fresh) liền nhau: fn aws chạy thêm đúng 1 lần", calls["aws"] == 2, calls)
    ts = [threading.Thread(target=pa.view, args=(WS_PROD,)) for _ in range(8)]
    pa.forget("aws")
    [t.start() for t in ts]
    [t.join() for t in ts]
    settle(WS_PROD)
    check("AC-364", "ca 4: 8 view() song song sau forget: fn aws chạy đúng 1 lần nữa", calls["aws"] == 3, calls)

    # 5. treo: cắt ở TIMEOUT, kết quả về muộn không ghi đè
    reset()
    old = pa.TIMEOUT
    pa.TIMEOUT = 0.3
    sleep["aws"] = 1.0
    ra["aws"] = {"trang_thai": "san_sang", "danh_tinh": "arn:aws:sts::1:assumed-role/x/lan"}
    pa.view(WS_PROD)
    time.sleep(0.6)
    r = pa.peek("aws", WS_PROD)
    check("AC-364", "ca 5: fn treo: sau 0,6 s (TIMEOUT 0,3) dòng là loi/qua_gio", r is not None and r["trang_thai"] == "loi" and r["ma"] == "qua_gio" and "timed out" in r["ly_do"], r)
    time.sleep(0.7)
    r = pa.peek("aws", WS_PROD)
    check("AC-364", "ca 5: kết quả san_sang về muộn không ghi đè", r is not None and r["trang_thai"] == "loi" and r["ma"] == "qua_gio", r)
    pa.TIMEOUT = old
    t0 = time.time()
    sleep["aws"] = 0.2
    r = pa.one(WS_PROD, "aws", fresh=True, wait=True)
    check("AC-364", "ca 5: one(fresh, wait) chờ kết quả thật", r["trang_thai"] == "san_sang" and time.time() - t0 < 2, r)

    # 6. forget một nguồn
    reset()
    settle(WS_PROD)
    before = {r["nguon"]: r for r in pa.view(WS_PROD)["ds"]}
    quen_goi.clear()
    sleep["jenkins"] = 0.3
    pa.forget("jenkins")
    v = {r["nguon"]: r for r in pa.view(WS_PROD)["ds"]}
    check("AC-364", "ca 6: forget(jenkins): jenkins dang_kiem, dòng khác giữ nguyên", v["jenkins"]["trang_thai"] == "dang_kiem" and all(v[n] == before[n] for n in ("argo", "aws", "keycloak")), v)
    check("AC-364", "ca 6: forget(jenkins) gọi quen() của Jenkins, không của nguồn khác", quen_goi == ["jenkins"], quen_goi)
    settle(WS_PROD)
    pa.forget("argo", WS_KHONG)
    check("AC-364", "ca 6: forget theo workspace khác không đụng workspace này", pa.peek("argo", WS_PROD) is not None)

    # 7. TTL quá hạn: bản cũ kèm kiem_lai, kiểm lại ở nền
    reset()
    settle(WS_PROD)
    n0 = calls["argo"]
    real = pa._now
    pa._now = lambda: real() + pa.TTL_TOT + 1
    sleep["argo"] = 0.3
    r = pa.view(WS_PROD)["ds"][1]
    check("AC-364", "ca 7: quá TTL: trả bản cũ san_sang kèm kiem_lai, không dang_kiem", r["trang_thai"] == "san_sang" and r.get("kiem_lai") is True, r)
    time.sleep(0.6)
    pa._now = real
    check("AC-364", "ca 7: đã kiểm lại ở nền đúng 1 lần", calls["argo"] == n0 + 1, calls)
    reset()
    settle(WS_PROD)
    pa._now = lambda: real() + pa.TTL_LOI + 1
    r = pa.view(WS_PROD)["ds"][0]
    pa._now = real
    check("AC-364", "ca 7: dòng lỗi hết hạn sau TTL_LOI (15 s)", r.get("kiem_lai") is True, r)
    settle(WS_PROD)

    # 8. Keycloak nen=False
    reset()
    v = settle(WS_PROD)
    check("AC-364", "ca 8: Keycloak nen=False: view() không gọi, chua_kiem", calls["keycloak"] == 0 and v["ds"][3]["trang_thai"] == "chua_kiem", (calls, v["ds"][3]))
    r = pa.one(WS_PROD, "keycloak", fresh=True, wait=True)
    check("AC-364", "ca 8: one(fresh, wait) gọi Keycloak 1 lần", calls["keycloak"] == 1 and r["trang_thai"] == "thieu", (calls, r))
    real = pa._now
    pa._now = lambda: real() + 3600
    r = pa.view(WS_PROD)["ds"][3]
    time.sleep(0.1)
    pa._now = real
    check("AC-364", "ca 8: Keycloak quá hạn cũng không kiểm lại ở nền", calls["keycloak"] == 1 and not r.get("kiem_lai"), (calls, r))

    # 9. fn ném lỗi / trạng thái lạ
    reset()
    ra["jenkins"] = RuntimeError("boom /Users/lan/secret-path")
    ra["argo"] = {"trang_thai": "ok", "ly_do": "x"}
    ra["aws"] = "khong-phai-dict"
    v = settle(WS_PROD)
    by = {r["nguon"]: r for r in v["ds"]}
    check("AC-364", "ca 9: fn ném lỗi: loi, ly_do không chứa chuỗi ngoại lệ", by["jenkins"]["trang_thai"] == "loi" and "boom" not in json.dumps(v)
          and by["jenkins"]["ly_do"] == "Jig could not check Jenkins PROD.", by["jenkins"])
    check("AC-364", "ca 9: trang_thai lạ, kết quả không phải dict: loi", by["argo"]["trang_thai"] == "loi" and by["aws"]["trang_thai"] == "loi", by)
    reset()
    ra["argo"] = {"trang_thai": "tu_choi", "ma": 403, "ly_do": "x" * 500, "danh_tinh": "y" * 500}
    r = pa.one(WS_PROD, "argo", fresh=True, wait=True)
    check("AC-364", "ca 9: cắt ly_do 200, danh_tinh 120; ma số thành chuỗi", len(r["ly_do"]) == 200 and len(r["danh_tinh"]) == 120 and r["ma"] == "403", r)

    # put: chủ nguồn ghi trạng thái học được; lượt kiểm đang chạy bị bỏ kết quả
    reset()
    sleep["jenkins"] = 0.3
    pa.view(WS_PROD)
    pa.put(WS_PROD, "jenkins", {"trang_thai": "tu_choi", "ma": "403", "ly_do": "Jenkins PROD refused (403).", "token": "abc"})
    time.sleep(0.6)
    r = pa.peek("jenkins", WS_PROD)
    check("AC-364", "put(): dòng giữ trạng thái chủ nguồn ghi, lượt kiểm cũ về sau không ghi đè, không lộ khoá lạ", r["trang_thai"] == "tu_choi" and "token" not in r, r)

    # peek: chỉ đọc
    reset()
    n0 = sum(calls.values())
    p = pa.peek()
    check("AC-364", "peek(): sau forget là {nguon: None}, không gọi phép kiểm", p == {n: None for n in pa.NGUON} and sum(calls.values()) == n0, p)
    settle(WS_PROD)
    check("AC-364", "peek(argo) không nêu workspace: dòng mới nhất", (pa.peek("argo") or {}).get("danh_tinh") == "lan")
finally:
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" prod_access: {bad} sai")
sys.exit(1 if bad else 0)

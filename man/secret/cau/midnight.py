"""Màn Secrets theo prototype Midnight (PRD Jig Midnight §4.6, FR-200 đến FR-204). Phần cầu mới của tab Secrets; các tab còn lại dùng
hàm 1.22 ở sm.py, matrix.py. Chỉ tên secret, tên key, trạng thái; value chỉ ra trang ở reveal() (FR-203, M-SM12).

- profiles(): profile AWS của workspace (Project đang dùng), env của từng profile theo một nguồn (M-SM5): Setup › Workspaces › `AWS environment per env`
  (nguon/aws/env_profile, khoá theo mã workspace đang mở, D-76 S6), chưa đặt thì profile mà `locate` đã chứng minh, rồi đoán theo tên profile.
- secrets(): SM của Project trên account của profile (nguon/aws/sm_ds), đệm 60 giây; kèm trạng thái tệp đã fetch trên Mac (tên key, không value).
- reveal(): mọi field của một secret từ tệp đã fetch mới nhất của env, không gọi AWS; PROD che, Show từng field (AC-384), không phiên (AC-386). Không ghi value vào nhật ký (ghi tên secret).
- fetch(): Fetch một hay nhiều secret của một env, GỘP vào tệp hiện có (giữ .backup-), gõ tên env ở mọi env (FR-171, M-SM7 chữ hoa).
- push_plan(): dry-run Push của env theo profile đang chọn hay profile của Setup (M-SM5), dùng sm.sm_push_plan (hàng xoá field không tích sẵn, M-SM8).
- AC-383 (FR-238, C-PROD-2 theo secret): hàng PROD của secrets() và mục của push_plan("PROD") có `quyen` {doc, ghi, ly_do_doc, ly_do_ghi}.
  doc từ AccessDenied của list (sm_boto), ghi từ iam simulate-principal-policy (sm_ds.permissions, nhớ 10 phút; secrets() chạy nền, push_plan chờ);
  AccessDenied thật (Fetch rc=5, Push) ghi đè qua sm_ds.learn. C-PROD-1 chưa san_sang thì ghi null, lý do từ C-PROD-1.
"""

from __future__ import annotations

import contextvars
import copy
import functools
import json
import os
import re
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import du_an

from cau import activity, config, confirm, owner, prod_access, runner, workspaces
from nguon.aws import client as aws
from nguon.aws import env_profile, sm_ds, sso
from nguon.aws import prod as aws_prod  # AC-382: phép kiểm C-PROD-1 của AWS PROD (man/secret/cau/__init__ đăng ký); AC-416: co_tep
from man.secret.cau import goi_y, sm, tep_tay

LIST_TTL = 60  # giây, PRD §7 «đệm 60 giây»
SECRET_NAME = re.compile(r"^[\w/+=.@-]{1,512}$")
HIGH = ("PREPROD", "PROD")


def project_envs() -> list[str]:
    """Env của màn Secrets: env thấp của Project + PROD khi nguồn AWS có cấu hình PROD cho Project đang mở (D-80, du_an.envs_man)."""
    return [str(e).upper() for e in du_an.envs_man("prod" in config.SM_ENV and _has_prod())]


def _has_prod() -> bool:
    """AC-416 (FR-244): PROD có ở Secrets khi Setup đã gán profile cho PROD hay Project đang mở có tệp PROD đã lưu (resources/<tag>/prod).
    Không theo Project khai PROD (du-an.json «prod», envs cũ)."""
    return bool(setup_map().get("PROD")) or aws_prod.co_tep(du_an.tag())


def _ws() -> str:
    return str(workspaces.active().get("ma") or "")


def prod_row(fresh: bool = False) -> dict:
    """AC-382 (FR-238): C-PROD-1 của AWS PROD cho workspace đang mở, từ cau/prod_access (không chặn: dang_kiem thì trang hỏi lại).
    fresh: xoá đệm rồi kiểm lại; quen của nguồn (aws_prod.forget_prod) làm lượt kiểm này hỏi sts (mở PROD ở Secrets, Retry)."""
    ws = _ws()
    if fresh:
        prod_access.forget("aws", ws)
    return prod_access.one(ws, "aws", fresh=fresh)


def setup_map() -> dict[str, str]:
    """D-76 S6, M-SM5: {ENV: profile} mà Setup › Workspaces đã gán cho workspace đang mở (env_profile, Setup ghi). Workspace chưa có khoá thì
    theo bảng của All projects (''). 2.0.0 đọc trường `aws_profile` của Project, trường không ai ghi, nên lựa chọn ở Setup bị bỏ qua."""
    d, w = env_profile.read(), _ws()
    return {e: p for e, p in (d[w] if w in d else d.get("", {})).items() if p}


LOCATE_TTL = 600  # giây: mỗi lượt dò là một sts và một list_secrets mỗi profile (AC-516, sm_ds.probe), đệm 10 phút theo Project; Refresh của trang đọc lại


def _by_name(env: str, items: list[dict]) -> list[str]:
    """Đoán theo tên profile: cfm-sit, aeh-uat, x-nonprod (mọi env thấp). Chỉ dùng khi Setup chưa gán và `locate` không ra."""
    out = []
    for p in items:
        parts = set(re.split(r"[^a-z0-9]+", p["id"].lower()))
        if env.lower() in parts or ("nonprod" in parts and env not in HIGH):
            out.append(p["id"])
    return out


_loc_lock = threading.Lock()
_loc_at = owner.PerProject()   # env -> lúc `locate` xong (theo Project)
_loc_run = owner.PerProject()  # env -> đang dò
_loc_err = owner.PerProject()  # env -> câu lỗi của lần dò gần nhất (D-76 S3), trang báo theo từng env
_loc_again = owner.PerProject()  # env -> Refresh (moi) đến khi đang dò: dò thêm một lượt sau lượt này (D-76 S2)


def _probe(envs: list[str]) -> str | None:
    """AC-516: một lượt sm_ds.probe cho các env (viết hoa). Được: ghi aws.measured[env] cho mọi env đã dò (cả tập rỗng), sso.remember các profile
    có sts thành công. Hỏng: trả MỘT câu lỗi (đã che account id) cho mọi env, giữ aws.measured cũ (D-76 S3)."""
    low = [e.lower() for e in envs if e.lower() in config.SM_ENV]
    if not low:
        return None
    items = [{"id": p["id"], "region": p.get("region") or ""} for p in sso.profiles()]
    luc0, g0 = time.time(), {p["id"]: sso.sts_gen(p["id"]) for p in items}
    r = sm_ds.probe(items, low)
    if r.get("loi"):
        return re.sub(r"\b\d{12}\b", "…", str(r["loi"]))[:200]
    got = r.get("env") or {}
    for e in low:
        aws.measured[e] = set(got.get(e) or ())
    for p, arn, acct in r.get("sts") or ():
        if p in g0:
            sso.remember(p, arn, acct, luc0, g0[p])
    return None


def _locate_one(envs: list[str]) -> None:
    """AC-516: một luồng mỗi lượt cho mọi env đến hạn của Project; Refresh lúc đang dò (D-76 S2) dò thêm một lượt chỉ cho env được đánh dấu."""
    while True:
        why = None
        try:
            why = _probe(envs)
        except Exception as e:  # noqa: BLE001 — dò hỏng thì env rơi xuống đoán theo tên, trang vẫn hiện và báo lỗi
            why = f"locate failed: {type(e).__name__}"
        finally:
            again = []
            with _loc_lock:
                for env in envs:
                    if why:
                        _loc_err[env] = str(why)
                    else:
                        _loc_err.pop(env, None)
                    if _loc_again.pop(env, None):
                        again.append(env)
                    else:
                        _loc_run.pop(env, None)
                        _loc_at[env] = time.time()
        if not again:
            return
        envs = again


def _locate(envs: list[str], new: bool = False) -> bool:
    """D-76: dò profile nào đã đăng nhập có secret của env (aws.measured). Chạy NỀN: AC-516 một luồng `owner.spawn` mỗi lượt cho mọi env đến hạn
    (một tiến trình `sm_boto probe`), mang phạm vi Project của yêu cầu: trang hiện ngay theo nguồn đang có, rồi đọc lại khi xong (trả True khi còn env đang dò)."""
    now, todo = time.time(), []
    with _loc_lock:
        for e in envs:
            if _loc_run.get(e) and new:
                _loc_again[e] = True  # D-76 S2: lượt đang chạy bắt đầu trước khi đăng nhập SSO, kết quả của nó có thể đã cũ
            if _loc_run.get(e) or (not new and now - _loc_at.get(e, 0) < LOCATE_TTL):
                continue
            _loc_run[e] = True
            todo.append(e)
    if todo:
        owner.spawn(_locate_one, todo)
    with _loc_lock:
        return any(_loc_run.get(e) for e in envs)


def env_map(items: list[dict], new: bool = False) -> tuple[dict[str, list[str]], bool]:
    """profile → [ENV] (M-SM5). Setup › Workspaces đã gán (setup_map) thì CHỈ theo Setup: profile ngoài bảng không thuộc workspace.
    Chưa gán thì xét TỪNG env: profile mà `locate` chứng minh có secret của env, không ra mới đoán theo tên profile (D-76). Trả kèm cờ còn đang dò.
    2.0.0 cho `locate` và đoán tên loại trừ nhau, và không bao giờ chạy `locate` khi mở trang, nên account chứa SIT/PT/UAT có tên không mang
    tên env (vd `default`) bị bỏ, màn chỉ còn PREPROD."""
    envs, names = project_envs(), {p["id"] for p in items}
    setup = setup_map()
    out: dict[str, list[str]] = {}
    if setup:
        for e in envs:
            p = setup.get(e)
            if isinstance(p, str) and p in names:
                out.setdefault(p, []).append(e)
        return out, False
    envs = [e for e in envs if e != "PROD"]  # AC-416 (Q-S3): PROD chỉ theo Setup, không `locate`, không đoán tên
    running = _locate(envs, new)
    for e in envs:
        for x in [x for x in sorted(aws.measured.get(e.lower(), ()) or ()) if x in names] or _by_name(e, items):
            out.setdefault(x, []).append(e)
    return out, running


# AC-701 (FR-316): profiles() nhớ trong MỘT request (fetch, push_plan, secrets gọi nó nhiều lần). Chỉ ở đây; sso.profiles, _token_fresh, session_ok
# luôn đọc ~/.aws/config và cache. Giá trị là {} của request (khoá "v": bản kết quả), không token; request sau bắt đầu lại từ None.
_nho_profiles: contextvars.ContextVar[dict | None] = contextvars.ContextVar("sm_nho_profiles", default=None)


def _mot_lan(f):
    """AC-701: bọc một đường của request: trong đó profiles() đọc ~/.aws/config, hỏi sts một lần. Tái nhập: lớp trong dùng chung bản của lớp ngoài."""
    @functools.wraps(f)
    def boc(*a, **k):
        if _nho_profiles.get() is not None:
            return f(*a, **k)
        tok = _nho_profiles.set({})
        try:
            return f(*a, **k)
        finally:
            _nho_profiles.reset(tok)
    return boc


def profiles(new: bool = False) -> dict:
    """FR-200: profile của workspace kèm env, Role · Region, trạng thái phiên đọc từ cache SSO (đếm lùi ở trang theo `left`).
    FR-228: profile của workspace mà cache quá hạn thì hỏi sts (sso.profiles check, nhớ 60 giây); Refresh (`new`) bỏ nhớ sts.
    AC-701: trong đường bọc _mot_lan thì lần sau trả bản đã tính (bản sao); `new` luôn tính lại."""
    nho = _nho_profiles.get()
    if nho is not None and not new and "v" in nho:
        return copy.deepcopy(nho["v"])
    if new:
        sso.forget()
    items = sso.profiles()
    m, running = env_map(items, new)
    if any(p["id"] in m and p["status"] != "ok" for p in items):
        items = sso.profiles(check=set(m))  # chỉ profile thuộc workspace, không hỏi mọi profile của ~/.aws/config
    cur = du_an.current()
    setup = bool(setup_map())
    mine = [p for p in items if p["id"] in m]
    if not mine:
        mine = items  # chưa nối profile nào với env: liệt kê mọi profile để chọn
    elif not setup:  # D-76 S1: `locate` bỏ qua profile chưa đăng nhập hay hết phiên, nên vẫn liệt kê nó (env rỗng) để bấm Sign in rồi dò lại
        mine = [p for p in items if p["id"] in m or p["status"] != "ok"]
    shared = _shared(items)
    out = [{"id": p["id"], "role": p["role"], "region": p["region"], "envs": m.get(p["id"], []), "status": p["status"], "left": p["left"], "shared": p["id"] in shared}
           for p in mine]
    order = {e: i for i, e in enumerate(project_envs())}  # D-76: profile theo thứ tự env (SIT trước), trang mở profile đầu khi chưa nhớ lựa chọn
    out.sort(key=lambda p: min((order.get(e, 99) for e in p["envs"]), default=99))
    r = {"profile": out, "ws": {"ten": cur.get("ten") or cur.get("ma") or "", "tag": du_an.tag(), "du_an": cur.get("ma") or ""}, "envs": project_envs(),
         "co_setup": setup, "loi_do": {} if setup else {e: _loc_err[e] for e in project_envs() if _loc_err.get(e)},  # D-76 S3
         "doi_chieu": du_an.compare_on(cur), "dang_do": running}  # Compare with code của Project (Fill secrets nói «Compare with code is off for this project»)
    if nho is not None:
        nho["v"] = copy.deepcopy(r)
    return r


def _shared(items: list[dict]) -> set[str]:
    """Profile mà workspace khác cũng gán ở Setup › Workspaces: account dùng chung nhiều workspace (badge `shared`, D-76 S6)."""
    me, found = _ws(), set()
    for w, m in env_profile.read().items():
        if w != me:
            found |= {v for v in m.values() if v}
    return found & {p["id"] for p in items}


def _profile(pid: str) -> dict | None:
    return next((p for p in profiles()["profile"] if p["id"] == pid), None)


def _local(env: str) -> tuple[dict, int]:
    """Tệp đã fetch mới nhất của env: {secret_key: [field]} (chỉ tên) và tuổi theo phút."""
    p = sm.env_new_file(env.lower())
    if not p:
        return {}, 0
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        age = int((time.time() - p.stat().st_mtime) // 60)
    except (OSError, ValueError):
        return {}, 0
    out = {}
    for e in data if isinstance(data, list) else []:
        if isinstance(e, dict) and isinstance(e.get("secret_key"), str) and aws.own(e["secret_key"], du_an.secret_repos()):
            v = e.get("secret_value")
            out[e["secret_key"]] = sorted(v) if isinstance(v, dict) else []
    return out, age


def show_in_finder(env: str, name: str) -> dict:
    """POST /sm/finder (nút Show in Finder ở đầu nhóm env): mở Finder, chọn sẵn tệp secret của env. Chỉ tệp aws_secrets_* trong thư mục resources của Project; tên không có đường."""
    e = str(env or "").lower()
    if e not in [str(x).lower() for x in config.SM_ENV] or not re.fullmatch(r"aws_secrets_[\w.-]+\.json", str(name or "")):
        return {"loi": "Invalid request."}
    p = config.ROOT / "resources" / du_an.tag() / e / name
    if not p.is_file():
        return {"loi": "The file is not on this Mac any more."}
    try:
        ok = subprocess.run(["/usr/bin/open", "-R", str(p)], capture_output=True, timeout=10).returncode == 0
    except (OSError, subprocess.SubprocessError):
        ok = False
    return {"ok": True} if ok else {"loi": "Finder did not open."}


def file_path(env: str) -> str:
    return str(config.ROOT / "resources" / du_an.tag() / env.lower() / f"aws_secrets_{env.lower()}.json")


CANNOT_READ = "Your role cannot read this secret (AccessDenied)."


def _rights(pid: str, region: str, rows: list[dict], prod: dict | None, wait: bool) -> bool:
    """AC-383: gắn `quyen` vào từng hàng PROD (tên, arn, doc của list). wait=False: chưa có bản nhớ quyền ghi thì kiểm ở nền, trả True (trang hỏi lại).
    Không bao giờ thử ghi để biết quyền."""
    ready = (prod or {}).get("trang_thai") == "san_sang"
    role = (sso.sts_peek(pid) or {}).get("arn", "") if ready else ""
    arns = sorted({x["arn"] for x in rows if x.get("arn")})
    g = (sm_ds.permissions(pid, region, arns, role) if wait else sm_ds.peek(pid, role, arns)) if ready and arns else None
    pending = ready and bool(arns) and g is None
    if pending:
        sm_ds.check_later(pid, region, arns, role)
    hoc = sm_ds.learned(pid)
    for x in rows:
        h, w = hoc.get(x["name"], {}), (g or {}).get(x.get("arn"), {})
        doc = h["doc"] if "doc" in h else x.get("doc")
        ghi = (h["ghi"] if "ghi" in h else w.get("ghi")) if ready else None
        if not ready:
            why = (prod or {}).get("ly_do") or "AWS PROD is not ready."
        elif ghi is None:
            why = "Checking permission…" if pending else w.get("ly_do") or "Permission not checked."
        else:
            why = "" if ghi else (h.get("ly_do_ghi") if "ghi" in h else w.get("ly_do")) or "Your role cannot write this secret."
        x["quyen"] = {"doc": doc, "ghi": ghi, "ly_do_doc": "" if doc is not False else h.get("ly_do_doc") or CANNOT_READ, "ly_do_ghi": why}
    return pending


def _read_rights(pid: str, rows: list[dict]) -> None:
    """AC-632: hàng env khác PROD cũng mang `quyen.doc` (doc của list, điều AWS đã trả lời ghi đè) để trang tắt Fetch lẻ và Fetch all bỏ secret bị từ chối.
    Quyền ghi env thấp không kiểm: ghi None, không lý do (trang không vẽ ghi chú)."""
    hoc = sm_ds.learned(pid)
    for x in rows:
        h = hoc.get(x["name"], {})
        doc = h["doc"] if "doc" in h else x.get("doc")
        x["quyen"] = {"doc": doc, "ghi": None, "ly_do_doc": "" if doc is not False else h.get("ly_do_doc") or CANNOT_READ, "ly_do_ghi": ""}


@_mot_lan
def secrets(pid: str, new: bool = False) -> dict:
    """FR-202: SM của Project trên account của profile, chỉ tên. Secret của workspace khác chỉ đếm (`hidden`)."""
    if new:
        sm_ds.forget(pid)  # AC-383: Refresh hỏi lại quyền theo secret, bỏ điều đã học
        runner.delete_buffer("sm-ds:" + pid)  # AC-733: tăng thế hệ khoá, Refresh không gộp vào lượt list đang bay mang --nho cũ
    p = _profile(pid)
    if not p:
        return {"loi": f"Profile {pid} is not in ~/.aws/config."}
    if p["status"] != "ok":
        return {"loi": sm_ds.SIGNED_OUT, "dang_nhap": True}
    envs = [e.lower() for e in (p["envs"] or [e for e in project_envs() if e != "PROD"])]  # AC-416: profile chưa gán không liệt kê secret PROD
    d = runner.memo("sm-ds:" + pid, LIST_TTL, lambda: sm_ds.list_secrets(pid, p["region"], du_an.tag(), envs, sorted(du_an.USED), du_an.secret_repos() is not None), new,
                    cu_toi_da=600)  # AC-451: đệm cũ ≤ 10 phút trả ngay, làm mới nền (AC-349)
    if d.get("loi"):
        if d.get("dang_nhap"):
            sso.forget(pid)  # FR-228: AWS báo hết phiên (rc=3) thì lần sau hỏi sts lại, không tin kết quả đã nhớ
        return d
    now, local = time.time(), {e: _local(e) for e in envs}
    own = []
    for x in d["own"]:
        e = x["env"].lower()
        have, age = local.get(e, ({}, 0))
        f = {"phut": age, "keys": have[x["name"]]} if x["name"] in have else None
        own.append({**x, "upd": max(0, int((now - x["changed"]) // 60)) if x.get("changed") else None, "fetched": f, "path": file_path(e)})
    out = {"own": own, "hidden": d["hidden"], "envs": [e.upper() for e in envs]}
    _read_rights(pid, [x for x in own if x["env"] != "PROD"])  # AC-632: Fetch bỏ secret AWS từ chối đọc ở mọi env
    if "prod" in envs:
        out["prod"] = prod_row()  # AC-382: trang vẽ lý do tắt Fetch PROD mà không gọi riêng
        if _rights(pid, p["region"], [x for x in own if x["env"] == "PROD"], out["prod"], wait=False):
            out["dang_kiem_quyen"] = True  # AC-383: trang đọc lại /sm/ds tới khi có quyền ghi
    return out


def reveal(env: str, secret: str, field: str = "", dich: str = "") -> dict:
    """FR-203, M-SM12: mọi value của MỘT secret từ tệp đã fetch mới nhất của env. Không gọi AWS, không đệm; nhật ký chỉ có tên secret. AC-386 (FR-238): không chốt phiên PROD.
    AC-384 (D-79): PROD che mặc định — không có `field` thì chỉ trả tên field (`an`); có `field` thì đúng một value, nhật ký ghi `<secret>:<field>`,
    `dich` là env đích của Add missing: kèm `goi_y` (tên env PROD đổi sang env đích)."""
    e = env.lower()
    if e not in config.SM_ENV or not SECRET_NAME.match(secret) or ".." in secret or len(field) > 300 or (dich and dich.lower() not in config.SM_ENV):
        return {"loi": "Invalid request."}
    p = sm.env_new_file(e)
    if not p:
        return {"loi": "Fetch first — values are read from the local file", "chua_fetch": True}
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"loi": "The local secret file is not in the expected format. Fetch it again."}
    entry = next((x for x in data if isinstance(x, dict) and x.get("secret_key") == secret), None)
    if entry is None:  # FR-227 (AC-350): Compare envs › Add missing fields gọi theo tên ngắn (aws.key_of, như /sm/so-env, /sm/them-thieu); chỉ nhận khi đúng một mục khớp
        same = [x for x in data if isinstance(x, dict) and isinstance(x.get("secret_key"), str) and sm.aws.key_of(x["secret_key"]) == secret]
        entry = same[0] if len(same) == 1 else None
    v = entry.get("secret_value") if entry else None
    if goi_y.is_prod(e):
        return _reveal_one(e, entry, v, field, dich)
    if not isinstance(v, dict):
        return {"loi": "Not in local file — fetch again", "khong_co": True}
    activity.log_action("reveal", "ok", env=e, doi_tuong=sm.aws.key_of(secret))
    return {"gt": {k: goi_y.text(x) for k, x in v.items()}}


def _reveal_one(e: str, entry: dict | None, v, field: str, dich: str) -> dict:
    """AC-384: PROD — một field mỗi lần. Secret dạng chuỗi tách field như Compare envs (sm.as_fields); không tách được thì field là «(value)»."""
    if entry is None:
        return {"loi": "Not in local file — fetch again", "khong_co": True}
    fields, _ = sm.as_fields(v)
    if fields is None:
        fields = {"(value)": v}
    if not field:
        return {"an": True, "keys": sorted(fields)}
    if field not in fields:
        return {"loi": "Not in local file — fetch again", "khong_co": True}
    shown = goi_y.text(fields[field])
    activity.log_action("reveal", "ok", env=e, doi_tuong=f"{sm.aws.key_of(entry['secret_key'])}:{field}", nguon="aws")  # AC-389: danh tính AWS PROD
    out = {"gt": {field: shown}}
    if dich and dich.lower() != e:
        out["goi_y"] = goi_y.swap_env(shown, e, dich.lower())
    return out


@_mot_lan
def fetch(d: dict) -> dict:
    """FR-204: Fetch các secret đã chọn của một env vào tệp hiện tại: thay đúng các mục đó, giữ mục khác, bản trước thành .backup-."""
    pid, env, names = str(d.get("profile") or ""), str(d.get("env") or "").upper(), d.get("ten")
    if env.lower() not in config.SM_ENV or not isinstance(names, list) or not 0 < len(names) <= 500 or not all(isinstance(n, str) and SECRET_NAME.match(n) for n in names):
        return {"loi": "Invalid request."}
    typed = confirm.typed(env, d, always=True)  # FR-171: Fetch gõ tên env ở mọi env, chữ hoa (M-SM7)
    if typed:
        return typed  # AC-386 (FR-238): gõ env là chốt của Fetch PROD; không còn phiên PROD, quyền do AWS (C-PROD-1) quyết
    listed = secrets(pid)
    if listed.get("loi"):
        return listed
    known = {x["name"] for x in listed["own"] if x["env"] == env}
    if not set(names) <= known:
        return {"loi": "Some secrets are not in the list of this workspace any more. Refresh and try again.", "giu": True}
    # AC-383, AC-632: secret AWS đã từ chối đọc (list hay Fetch trước) thì từ chối ở đây, không gọi AWS — ở mọi env, không chỉ PROD
    no = [x["name"] for x in listed["own"] if x["env"] == env and x["name"] in names and (x.get("quyen") or {}).get("doc", x.get("doc")) is False]
    if no:
        return {"loi": "Your role cannot read " + ", ".join(no) + ". The file is unchanged.", "tu_choi": no}
    p = _profile(pid)
    if not sm.sm_lock.acquire(blocking=False):
        return {"loi": sm.sm_lock.busy("A fetch or save is already running"), "giu": True}
    e = env.lower()
    directory = config.ROOT / "resources" / du_an.tag() / e
    tmp = None
    try:
        directory.mkdir(parents=True, exist_ok=True)
        fd, name = tempfile.mkstemp(prefix=".jig-lay-", suffix=".json", dir=directory)
        os.close(fd)
        tmp = Path(name)
        rc, why, denied = sm_ds.get_values(pid, p["region"], names, tmp)
        skipped: list[str] = []
        while rc == 5:  # AC-383 (+AC-389): AWS từ chối đọc tên này — học doc=False, Activity tu_choi kèm tên
            for n in denied:
                sm_ds.learn(pid, n, "doc", False, CANNOT_READ)
            activity.log_action("fetch", "tu_choi", env=e, doi_tuong=pid, ghi_chu="denied: " + ", ".join(denied), nguon=sm.aws_source(e))
            rest = [n for n in names if n not in denied]
            if not denied or not rest or skipped:  # AC-632: thử lại MỘT lần với phần còn lại; lần hai vẫn bị từ chối thì dừng, tệp không đổi
                return {"loi": why + " The file is unchanged.", "tu_choi": skipped + denied}
            skipped, names = list(denied), rest
            rc, why, denied = sm_ds.get_values(pid, p["region"], names, tmp)
        if rc or not tmp.is_file():
            activity.log_action("fetch", sm.aws_result(rc, why), env=e, doi_tuong=pid, ghi_chu="%d secrets" % len(names), nguon=sm.aws_source(e))
            return {"loi": (why or "Fetch failed.") + " The file is unchanged.", **({"dang_nhap": True} if rc == 3 else {})}
        new = {x["secret_key"]: x for x in json.loads(tmp.read_text(encoding="utf-8"))}
        root = directory / f"aws_secrets_{e}.json"
        base = sm.env_new_file(e)  # tệp làm việc; chưa có thì bản .fetch- mới nhất (PROD trước 26/11): gộp vào đó, không để mất secret khác
        if root.is_file():
            items = json.loads(root.read_text(encoding="utf-8"))
            seen = set()
            for i, x in enumerate(items):
                if isinstance(x, dict) and x.get("secret_key") in new:
                    items[i] = new[x["secret_key"]]
                    seen.add(x["secret_key"])
            items += [v for k, v in sorted(new.items()) if k not in seen]
            items = [x for x in items if not isinstance(x, dict) or aws.own(str(x.get("secret_key") or ""), du_an.secret_repos())]  # Fetch dọn secret không thuộc repo đang dùng
            old = sm.write_current_file(e, items)
            kept = f" Previous version in {old.name}."
        else:
            items = [x for x in (json.loads(base.read_text(encoding="utf-8")) if base else []) if isinstance(x, dict) and x.get("secret_key") not in new
                     and aws.own(str(x.get("secret_key") or ""), du_an.secret_repos())]
            t2 = directory / f"aws_secrets_{e}.moi.json"
            t2.write_text(json.dumps(sorted(items + list(new.values()), key=lambda x: x["secret_key"]), ensure_ascii=False, indent=2), encoding="utf-8")
            t2.chmod(0o600)
            t2.replace(root)
            tep_tay.mine(directory, e)  # AC-622: tệp Jig vừa ghi không phải bản sửa tay, lần Fetch/Save sau không đổi tên .tay-
            kept = ""
        activity.log_event("FETCH", e, "profile=%s" % pid, "secret=%d" % len(new))
        activity.log_action("fetch", "ok", env=e, doi_tuong=pid, ghi_chu="%d secrets merged into %s" % (len(new), root.name) + ("; skipped %d denied" % len(skipped) if skipped else ""), nguon=sm.aws_source(e))
    except (OSError, ValueError, KeyError, TypeError):
        return {"loi": "Fetch failed. The file is unchanged."}
    finally:
        if tmp:
            tmp.unlink(missing_ok=True)
        sm.sm_lock.release()
    sm.export_later()  # AC-703: chỉ đường thành công (đường lỗi đã return trong try), sau khi nhả sm_lock
    skip = f" Skipped {len(skipped)}: your role cannot read {', '.join(skipped)}." if skipped else ""  # AC-632
    return {"ok": True, "ket_qua": f"Fetched {len(new)} into {root.name}.{kept}{skip}", "tep": root.name, "doi_chieu": sm.start_compare(e, "build"),
            **({"bo_qua": skipped} if skipped else {})}


def _one_key(env: str, keys) -> bool:
    """AC-698 (E-S1): keys của Save and push là list đúng 1 tên secret hợp lệ, có trong tệp secret hiện tại của env."""
    if not isinstance(keys, list) or len(keys) != 1 or not isinstance(keys[0], str) or not SECRET_NAME.match(keys[0]):
        return False
    try:
        data = json.loads(Path(file_path(env)).read_text(encoding="utf-8"))
        return any(isinstance(e, dict) and e.get("secret_key") == keys[0] for e in data)
    except (OSError, ValueError, TypeError):
        return False


@_mot_lan
def push_plan(env: str, keys=None, pid: str = "") -> dict:
    """FR-204 Push: profile của env theo Setup (M-SM5); chưa đăng nhập thì trả khoa để trang hiện thẻ khoá. Dry-run, không ghi.
    keys (AC-698, Save and push một field): chỉ dry-run đúng secret đó; None là cả tệp (cột Changes của tab Secrets).
    pid: profile đang chọn ở tab Secrets, phải mang env này; rỗng thì profile đầu tiên mang env."""
    E = env.upper()
    if E.lower() not in config.SM_ENV:
        return {"loi": "Invalid environment."}
    if keys is not None and not _one_key(E, keys):
        return {"loi": "Invalid request."}
    pr = {"prod": prod_row()} if E == "PROD" else {}  # AC-382: C-PROD-1 của AWS PROD, trang tắt Push kèm lý do
    p = next((x for x in profiles()["profile"] if E in x["envs"] and pid in ("", x["id"])), None)
    if not p or p["status"] != "ok":
        return {"khoa": {"profile": p["id"] if p else pid, "env": E}, **pr}
    # M-SM5: Setup (hay `locate`, tên) là nguồn của profile; skill vẫn kiểm account khi ghi. Không ghi vào aws.measured rồi đọc lại: luồng `locate`
    # nền có thể ghi đè giữa hai bước làm Push từ chối «Locate has not confirmed» (D-76 S5)
    if E == "PROD" and pr["prod"].get("trang_thai") == "san_sang":
        owner.spawn(_rights_early, p, pr["prod"])  # AC-700: kiểm quyền ghi song song với dry-run; _push_rights gộp vào lượt `quyen` này (sm_ds.permissions)
    r = sm.sm_push_plan(E.lower(), p["id"], known=True, keys=keys)
    if E == "PROD" and r.get("muc"):
        _push_rights(p, r, pr["prod"])
    return {**r, "profile": p["id"], "env": E, **pr}



@_mot_lan
def changes(env: str, pid: str, secret: str, field: str = "") -> dict:
    """GET /sm/khac: các field của MỘT secret mà tệp trên Mac khác AWS, kèm value cũ (AWS) và mới (tệp). Đọc AWS một secret, không ghi gì.
    Cùng luật so với dry-run của skill (_field_diff); secret không phải tập field thì một hàng «(value)».
    AC-384 (D-79): PROD không có `field` thì chỉ trả tên field (`an`); có `field` thì đúng một hàng có value. Nhật ký chỉ có tên."""
    e = env.lower()
    if e not in config.SM_ENV or not SECRET_NAME.match(secret) or len(field) > 300:
        return {"loi": "Invalid request."}
    p = next((x for x in profiles()["profile"] if e.upper() in x["envs"] and x["id"] == pid), None)
    if not p or p["status"] != "ok":
        return {"loi": f"Sign in to {pid} on the Secrets tab first."}
    f = Path(file_path(e))
    try:
        entry = next((x for x in json.loads(f.read_text(encoding="utf-8")) if isinstance(x, dict) and x.get("secret_key") == secret), None)
    except (OSError, ValueError):
        entry = None
    if entry is None:
        return {"loi": "Not in local file — fetch again"}
    fd, name = tempfile.mkstemp(prefix=".jig-lay-", suffix=".json", dir=f.parent)
    os.close(fd)
    tmp = Path(name)
    try:
        rc, why, _ = sm_ds.get_values(pid, p["region"], [secret], tmp)
        if rc:
            return {"loi": why or "Could not read the secret from AWS."}
        old = json.loads(tmp.read_text(encoding="utf-8"))[0]["secret_value"]
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return {"loi": "Could not read the secret from AWS."}
    finally:
        tmp.unlink(missing_ok=True)
    new = entry.get("secret_value")
    if not (isinstance(old, dict) and isinstance(new, dict)):
        old, new = {"(value)": old}, {"(value)": new}
    raw = lambda v: json.dumps(v, ensure_ascii=False, sort_keys=True)  # noqa: E731
    rows = []
    for k in sorted(set(old) | set(new)):
        kind = "them" if k not in old else "bot" if k not in new else "doi"
        if kind == "doi" and raw(old[k]) == raw(new[k]):
            continue
        show = raw if kind == "doi" and goi_y.text(old[k]) == goi_y.text(new[k]) else goi_y.text  # chỉ khác kiểu (5 và "5"): hiện dạng JSON để thấy khác
        rows.append({"ten": k, "loai": kind, **({"cu": show(old[k])} if k in old else {}), **({"moi": show(new[k])} if k in new else {})})
    if goi_y.is_prod(e):
        if not field:
            return {"hang": [{"ten": r["ten"], "loai": r["loai"], "an": True} for r in rows]}
        rows = [r for r in rows if r["ten"] == field]
    activity.log_action("reveal", "ok", env=e, doi_tuong=sm.aws.key_of(secret) + (f":{field}" if field else ""), nguon=sm.aws_source(e))
    return {"hang": rows}


def _rights_early(p: dict, prod: dict) -> None:
    """AC-700 (E-S8): luồng nền của push_plan PROD: danh sách secret (đệm) rồi quyền ghi, ghi bản nhớ quyền dù dry-run hỏng hay bị khoá.
    Lỗi chỉ vào nhật ký cầu; _push_rights tự hỏi lại (hay nhận cùng ngoại lệ khi gộp vào lượt này), như bản tuần tự."""
    try:
        rows = [dict(x) for x in secrets(p["id"]).get("own") or [] if x.get("env") == "PROD"]
        _rights(p["id"], p["region"], rows, prod, wait=True)
    except Exception as e:  # noqa: BLE001 — luồng nền: không để ngoại lệ thoát ra luồng trần
        activity.log_event("QUYEN loi", type(e).__name__)


def _push_rights(p: dict, r: dict, prod: dict) -> None:
    """AC-383: quyen.ghi của từng mục Push PROD (tên → ARN từ danh sách secret đã đệm); mục ghi=false thì cầu từ chối ở sm_push (push_plans[ma]["chan"])."""
    listed = secrets(p["id"])
    rows = {x["name"]: dict(x) for x in listed.get("own") or [] if x.get("env") == "PROD"}
    _rights(p["id"], p["region"], list(rows.values()), prod, wait=True)
    chan = {}
    for m in r["muc"]:
        q = rows[m["key"]]["quyen"] if m["key"] in rows else {"ghi": None, "ly_do_ghi": "Permission not checked: not in the secret list."}
        m["quyen"] = {"ghi": q["ghi"], "ly_do": q["ly_do_ghi"]}
        if q["ghi"] is False:
            m["chon"] = False
            chan[m["key"]] = q["ly_do_ghi"]
    job = sm.push_plans.get(r.get("ma"))
    if job is not None:
        job["chan"] = chan

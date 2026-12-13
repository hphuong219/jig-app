"""Secrets Manager: fetch, đối chiếu env, đẩy, điền key thiếu (AC-97, AC-104, AC-105, AC-111)."""

from __future__ import annotations

import json
import os
import re
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path

import cai_dat
import du_an
from devops_xuat import is_secret
from du_an import ENV_JENKINS

from cau import activity, codes, config, export, owner, project, runner


from nguon.aws import client as aws
from nguon.aws import sm_ds
from nguon.jenkins import client as jk
from man.secret.cau import goi_y, matrix, tep_tay
SECRET_FILE = re.compile(r"^aws_secrets_[a-z]+[\w.-]*\.json$")
DELETABLE_FILE = re.compile(r"^aws_secrets_[a-z]+\.(backup|truoc|fetch)-\d{4}-\d{2}-\d{2}-\d{4}\.json$")  # chỉ bản do trang này sinh; .truoc- là tên cũ (PRD 3b: .backup-)


sm_plans = owner.Plans()
push_plans = owner.Plans()
plan_locks: dict[str, object] = {}  # đường tệp kế hoạch của skill -> khoá: lập và chạy không chen nhau, kể cả hai Project cùng tag
FIELD_NAME = re.compile(r"^[A-Z][A-Z0-9_]{0,99}$")
REQUIRED_GROUPS = ("bat_buoc_thieu", "mac_dinh_local", "thieu_so_tham_chieu", "ngoai_bat_buoc", "bi_mat_rong", "bat_buoc_canh_bao", "mac_dinh_local_canh_bao")
WARN_GROUPS = ("bat_buoc_canh_bao", "mac_dinh_local_canh_bao")  # FR-143: khuôn node, bắt buộc theo bộ đọc chỉ ⚠, không chặn (Phương 26/11 câu 2)  # kết quả đối chiếu đáng điền
NO_DEFAULT_GROUP = "khong_mac_dinh"  # mã đọc, không có mặc định: cần điền khi tệp chưa có hay rỗng (AC-190)
COMPARE_MODES = ("main", "build")
COMPARE_LABEL = {  # nhóm của kiem_env → (màu, nhãn) ở Fill secrets; nặng trước
    "bat_buoc_thieu": ("nang", "required"), "gia_tri_sai": ("nang", "invalid value"), "mac_dinh_local": ("nang", "code default only works locally"),
    "thieu_so_tham_chieu": ("nang", "set in another environment"), "bi_mat_rong": ("nang", "empty secret"), "ngoai_bat_buoc": ("vua", "required, supplied externally"),
    "nham_moi_truong": ("vua", "points to another environment"), "khong_mac_dinh": ("vua", "code reads it, no default"), "co_dieu_kien": ("", "conditionally needed"),
    "mac_dinh": ("", "code default"), "nguon_ngoai": ("", "supplied externally"), "thua": ("", "not read by code"),
    "bat_buoc_canh_bao": ("vua", "required by code (warning)"), "mac_dinh_local_canh_bao": ("vua", "code default only works locally (warning)"),
}
COMPARE_PY = os.environ.get("CAU_DOI_CHIEU_PY", str(Path(config.BRIDGE_FILE).resolve().parent / "doi_chieu_env.py"))
COMPARE_DIR = config.CODE_FILE.parent / "doi-chieu"
COMPARE_TTL = 300
compare_lock = owner.JobLock("Compare with code")
compare_running: dict = {}
sm_lock = owner.JobLock("Secrets")


def plan_file(p: Path):
    """Skill ghi kế hoạch ra một tệp chung (upload_plan.json chung mọi Project). Giữ khoá này từ lúc skill ghi tới lúc cầu đọc xong, và suốt lúc chạy."""
    return plan_locks.setdefault(str(p), threading.Lock())


def sm_sso(new: bool) -> dict:
    def fetch():
        rc, out = aws.run_sm("profiles", limit=30)
        line = [d.split() for d in out.splitlines()[2:] if len(d.split()) >= 5 and re.fullmatch(r"\d{12}|-", d.split()[1])]  # không có profile thì skill in hướng dẫn, không phải bảng
        items = []
        for d in line:
            rc, res = aws.run_sm("check-auth", "--profile", d[0], limit=30)
            items.append({"profile": d[0], "account": d[1], "ok": rc == 0 and "STATUS=OK" in res})
        return {"profile": items, "phien": sorted({d[3] for d in line})}
    return runner.memo("sso", 30, fetch, new)


def file_path(env: str, name: str) -> Path | None:
    if env not in config.SM_ENV or not SECRET_FILE.match(name) or ".." in name:
        return None
    p = config.ROOT / "resources" / du_an.tag() / env / name
    return p if p.is_file() else None


def secret_files(env: str) -> list:
    """(tệp, stat) của env. Bỏ tệp tạm .moi đang ghi dở; tệp vừa đổi tên giữa lúc liệt kê thì bỏ qua, yêu cầu khác đang lưu cùng lúc."""
    out = []
    for p in (config.ROOT / "resources" / du_an.tag() / env).glob("aws_secrets_*.json"):
        try:
            if not p.name.endswith(".moi.json"):
                out.append((p, p.stat()))
        except OSError:
            pass
    return out


def extra_version(env: str) -> set[str]:
    """Mỗi env giữ bản hiện tại và một back-up mới nhất; còn lại là thừa."""
    items = [x for x in secret_files(env) if x[0].name != f"aws_secrets_{env}.json" and ".tay-" not in x[0].name]  # bản dựng tay giữ lại không tính là thừa
    return {p.name for p, _ in sorted(items, key=lambda x: x[1].st_mtime, reverse=True)[1:]}


def sm_file() -> dict:
    items, now_ts = [], time.time()
    surplus = {env: extra_version(env) for env in config.SM_ENV}
    file = [(env, p, st) for env in config.SM_ENV for p, st in secret_files(env)]
    summary, fetched = {}, matrix.state_read()["fetch"]
    for env, p, st in sorted(file, key=lambda x: x[2].st_mtime, reverse=True):  # mới nhất lên đầu, không gom theo env
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            number = len(data)
        except ValueError:
            data, number = [], None
        except OSError:  # tệp vừa bị lượt lưu khác đổi tên
            continue
        if p == env_new_file(env):  # dòng Fetched của tab Fetch: số service, số field của tệp mới nhất
            summary[env] = {"fetch": fetched.get(env, ""), "so_service": number or 0, "so_field": sum(len(e.get("secret_value")) for e in data if isinstance(e, dict) and isinstance(e.get("secret_value"), dict))}
        items.append({"env": env, "ten": p.name, "luc": time.strftime("%Y-%m-%d %H:%M", time.localtime(st.st_mtime)), "tuoi": int((now_ts - st.st_mtime) // 86400), "phut": max(0, int((now_ts - st.st_mtime) // 60)),
                   "so_key": number, "quyen": oct(st.st_mode)[-3:], "hien_tai": p.name == f"aws_secrets_{env}.json", "thua": p.name in surplus[env],
                   "xoa_duoc": bool(DELETABLE_FILE.match(p.name)) or p.name in surplus[env]})
    return {"tep": items, "tom": summary, "hom_nay": time.strftime("%Y-%m-%d")}


KV_LINE = re.compile(r"^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=(.*)$")
BRACE_PART = re.compile(r"^\s*([A-Za-z_][A-Za-z0-9_.-]*)=(.*)$")
STRING_SHAPE = {"rong": "empty text", "json": "JSON in text", "dong": "KEY=VALUE lines", "ngoac": "{KEY=VALUE, …} text"}


def as_fields(v) -> tuple[dict | None, str]:
    """Secret không phải object key–value thì thử tách chuỗi thành field để vẫn so được từng field.
    Trả (field, dạng): dạng "" là object sẵn; None là chuỗi không tách được, so cả chuỗi."""
    if isinstance(v, dict):
        return v, ""
    if v is None:
        return {}, "rong"
    if not isinstance(v, str):
        return None, ""
    s = v.strip()
    if not s:
        return {}, "rong"
    if s[0] == "{":
        try:
            d = json.loads(s)
            if isinstance(d, dict):
                return d, "json"
        except ValueError:
            pass
        if s.endswith("}"):  # {K=V, K2=V2}: kiểu Map.toString; phần nào không đúng khuôn thì không đoán
            parts = [BRACE_PART.match(x) for x in s[1:-1].split(",")] if s[1:-1].strip() else []
            if parts and all(parts):
                return {m.group(1): m.group(2).strip() for m in parts}, "ngoac"
    lines = [x for x in s.splitlines() if x.strip() and not x.lstrip().startswith("#")]
    found = [KV_LINE.match(x) for x in lines]
    if found and all(found) and (len(found) > 1 or re.fullmatch(r"[A-Z][A-Z0-9_]*", found[0].group(1))):  # một dòng `a=b` dễ là chính value (chuỗi kết nối), chỉ nhận khi key viết kiểu biến môi trường
        return {m.group(1): m.group(2).strip().strip("'\"") for m in found}, "dong"
    return None, ""


def file_count(a: Path, b: Path, only_names: bool) -> dict:
    """Chỉ trả tên field. Value đọc để so trong tiến trình này, không đi ra ngoài."""
    def read(p):
        return {aws.key_of(e["secret_key"]): e.get("secret_value") for e in json.loads(p.read_text(encoding="utf-8"))}
    A, B, found = read(a), read(b), []
    for k in sorted(set(A) | set(B)):
        x, y = A.get(k), B.get(k)
        if k not in A or k not in B:
            found.append({"secret": k, "chi_co": "sau" if k not in A else "truoc", "them": [], "bot": [], "doi": []})
            continue
        (fx, dx), (fy, dy) = as_fields(x), as_fields(y)
        if fx is None or fy is None:
            if x != y and not only_names:
                found.append({"secret": k, "chi_co": "", "them": [], "bot": [], "doi": ["(string value)"]})
            continue
        swap = [] if only_names else sorted(f for f in set(fx) & set(fy) if str(fx[f]) != str(fy[f]))
        add, bot = sorted(set(fy) - set(fx)), sorted(set(fx) - set(fy))
        if add or bot or swap:
            h = {"secret": k, "chi_co": "", "them": add, "bot": bot, "doi": swap}
            if dx or dy:
                h["dang"] = [STRING_SHAPE[d] for d in (dx, dy) if d]
            found.append(h)
    return {"truoc": a.name, "sau": b.name, "chi_ten": only_names, "khac": found}


def sm_compare(d: dict) -> dict:
    a, b = file_path(str(d["env_a"]), str(d["ten_a"])), file_path(str(d["env_b"]), str(d["ten_b"]))
    if not a or not b:
        return {"loi": "File not found."}
    if d["env_a"] != d["env_b"]:  # theo thứ tự env của project, không theo thứ tự tệp trong bảng
        (a, ea), (b, eb) = sorted(((a, str(d["env_a"])), (b, str(d["env_b"]))), key=lambda x: config.SM_ENV.index(x[1]))
        return env_count(a, b, ea, eb)
    return file_count(a, b, False)


SECRET_NAME = re.compile(r"pass|secret|token|private|credential|salt|cert|dsn|(^|_)key($|_)|apikey|api_key", re.I)
NUMBERED = {"chi_a": 0, "chi_b": 0, "rong": 0, "trung_bi_mat": 0, "nhac_env": 0, "kieu": 1, "trung": 2, "khac": 3}  # 0 phải xem, 1 nên xem, 2–3 thường


def value_kind(v) -> str:
    """Loại giá trị để người đọc đoán đúng sai mà không thấy giá trị."""
    if v is None or v == "":
        return "empty"
    if isinstance(v, bool):
        return "boolean"
    if isinstance(v, (int, float)):
        return "number"
    if isinstance(v, (dict, list)):
        return "JSON"
    s = str(v).strip()
    if not s:
        return "empty"
    if s.lower() in ("true", "false"):
        return "boolean"
    if re.fullmatch(r"-?\d+(\.\d+)?", s):
        return "number"
    if re.match(r"^[a-z][a-z0-9+.-]*://", s, re.I):
        return "URL"
    if s[0] in "{[":
        try:
            json.loads(s)
            return "JSON"
        except ValueError:
            pass
    return "text"


def env_mentions(v, env: str, env_list: list) -> list:
    """Tên env khác xuất hiện như một từ trong giá trị: UAT mà trỏ `api.sit.…`. `prod` không khớp trong `preprod`."""
    s = json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else str(v or "")
    return [e for e in env_list if e != env and re.search(rf"(?<![a-z0-9]){re.escape(e)}(?![a-z0-9])", s, re.I)]


def field_count(d: dict) -> str:
    return f"{len(d)} field" + ("" if len(d) == 1 else "s")


def env_new_file(env: str) -> Path | None:
    """Tệp làm việc của env. PROD trước 26/11 chỉ có bản .fetch-: máy chưa Fetch PROD lại thì lấy bản mới nhất đó."""
    root = config.ROOT / "resources" / du_an.tag() / env
    p = root / f"aws_secrets_{env}.json"
    if p.is_file():
        return p
    items = sorted(root.glob(f"aws_secrets_{env}.fetch-*.json"), key=lambda x: x.stat().st_mtime)
    return items[-1] if items else None


def env_count(a: Path, b: Path, env_a: str, env_b: str) -> dict:
    """So hai env theo từng field: tên, loại giá trị, nhận xét và value hai bên (M-SM12; PROD che, goi_y.show, AC-384). Không băm."""
    shape = {}  # (secret, "a"|"b") -> dạng chuỗi đã tách
    def read(p, side):
        found = {}
        for e in (x for x in json.loads(p.read_text(encoding="utf-8")) if aws.own(x["secret_key"], du_an.secret_repos())):  # chỉ secret của repo đang dùng
            v, name = e.get("secret_value"), aws.key_of(e["secret_key"])
            fields, dang = as_fields(v)
            found[name] = fields if fields is not None else {"(value)": v}
            if fields is None or dang and dang != "rong":  # secret rỗng là object rỗng: Add missing fields thêm được vào đó
                shape[(name, side)] = STRING_SHAPE.get(dang, "text")
        return found
    try:
        A, B = read(a, "a"), read(b, "b")
    except (ValueError, KeyError, TypeError, AttributeError):
        return {"loi": "A secret file is not in the expected format. Fetch it again."}
    env_list = sorted(set(config.SM_ENV) | {env_a, env_b})
    row = []
    for s in sorted(set(A) | set(B)):
        if s not in B or s not in A:
            row.append({"secret": s, "field": "", "a": "missing" if s not in A else field_count(A[s]), "b": "missing" if s not in B else field_count(B[s]), "ket": ["chi_a" if s not in B else "chi_b"]})
            continue
        text = [f"{env.upper()}: {shape[(s, side)]}" for side, env in (("a", env_a), ("b", env_b)) if (s, side) in shape]
        if not A[s] and not B[s]:  # cả hai bên rỗng: vẫn hiện một dòng, đừng để secret biến mất khỏi bảng
            row.append({"secret": s, "field": "", "a": "empty", "b": "empty", "ket": ["khac"], "nhac_a": [], "nhac_b": [], "chuoi": text})
            continue
        for f in sorted(set(A[s]) | set(B[s])):
            has_a, has_b = f in A[s], f in B[s]
            x, y = A[s].get(f), B[s].get(f)
            kind_a, kind_b = value_kind(x) if has_a else "missing", value_kind(y) if has_b else "missing"
            env_hits_a, env_hits_b = env_mentions(x, env_a, env_list) if has_a else [], env_mentions(y, env_b, env_list) if has_b else []
            finish = []
            if not has_a or not has_b:
                finish.append("chi_a" if has_a else "chi_b")
            elif (kind_a == "empty") != (kind_b == "empty"):
                finish.append("rong")
            elif kind_a != "empty":
                if x == y or str(x) == str(y):
                    finish.append("trung_bi_mat" if f == "(value)" or SECRET_NAME.search(f) else "trung")
                elif kind_a != kind_b:
                    finish.append("kieu")
            if env_hits_a or env_hits_b:
                finish.append("nhac_env")
            h = {"secret": s, "field": f, "a": kind_a, "b": kind_b, "ket": finish or ["khac"], "nhac_a": env_hits_a, "nhac_b": env_hits_b}
            if text:
                h["chuoi"] = text  # Jig chỉ thêm field vào secret dạng object, nên dòng này không có nút thêm
            elif has_a != has_b and f != "(value)":  # cho nút thêm field: chép sang env kia thì value có nhắc env nào khác env đích không, field có phải bí mật không
                h.update(nhac_chep=env_mentions(x if has_a else y, env_b if has_a else env_a, env_list), bi_mat=bool(is_secret(f) or SECRET_NAME.search(f)))
            row.append(goi_y.show(h, {"a": (env_a, has_a, x), "b": (env_b, has_b, y)}))
    row.sort(key=lambda h: (min(NUMBERED[k] for k in h["ket"]), h["secret"], h["field"]))
    counter = {k: sum(k in h["ket"] for h in row) for k in NUMBERED}
    now_ts = time.time()
    file = lambda p: {"ten": p.name, "tuoi": int((now_ts - p.stat().st_mtime) // 86400), "luc": time.strftime("%Y-%m-%d %H:%M", time.localtime(p.stat().st_mtime)),
                     "dau": str(p.stat().st_mtime_ns), "lam_viec": p.name == f"aws_secrets_{env_a if p == a else env_b}.json",
                     "moi_nhat": p == env_new_file(env_a if p == a else env_b)}
    return {"kieu": "env", "env_a": env_a, "env_b": env_b, "tep_a": file(a), "tep_b": file(b), "hang": row, "dem": counter}


def sm_compare_env(env_a: str, env_b: str) -> dict:
    if env_a not in config.SM_ENV or env_b not in config.SM_ENV:
        return {"loi": "Choose two environments of this project."}
    if env_a == env_b:
        return {"loi": "Choose two different environments."}
    a, b = env_new_file(env_a), env_new_file(env_b)
    missing = [e.upper() for e, p in ((env_a, a), (env_b, b)) if not p]
    if missing:
        return {"loi": f"No secret file for {' and '.join(missing)} on this Mac yet. Fetch it first."}
    res = env_count(a, b, env_a, env_b)
    if not res.get("loi"):  # A3 (03/12): trang thấy value (M-SM12, M-SM13) → MỘT dòng Activity cho mỗi lần so; chỉ tên env và số field, không value
        shown = [e.upper() for e, side in ((env_a, "a"), (env_b, "b")) if any("v" + side in h for h in res["hang"])]
        activity.log_action("compare-env", "ok", env=env_a, doi_tuong=f"{env_a.upper()} vs {env_b.upper()}",
                            ghi_chu=f"{len(res['hang'])} rows, values shown: {', '.join(shown) or 'none'}")
    return res


AWS_DENIED = re.compile(r"AccessDenied|not authorized to perform")


def aws_source(env: str) -> str | None:
    """AC-389 (FR-238): việc chạm PROD ghi Activity kèm nguồn «aws»; cau/activity điền danh tính AWS PROD từ C-PROD-1. Env khác không mang danh tính PROD."""
    return "aws" if goi_y.is_prod(env) else None


def aws_result(rc: int, text: str) -> str:
    """AC-389: kết quả cho Activity của lệnh AWS. AWS từ chối danh tính (AccessDenied) là «tu_choi», lỗi khác «loi»; chỉ đọc chữ, không ghi chữ đó."""
    return "ok" if rc == 0 else "tu_choi" if AWS_DENIED.search(text or "") else "loi"


def sm_delete(env: str, name: str, confirm_code: str) -> dict:
    p = file_path(env, name)
    if not p or not (DELETABLE_FILE.match(name) or name in extra_version(env)):
        return {"loi": "Only .backup- and .fetch- files made by this page, or extra back-ups, can be deleted."}
    refuse = codes.check_code(confirm_code)  # AC-386 (FR-238): xoá tệp PROD chỉ còn gõ «PROD» (cau/server confirm.refusal) và mã; không phiên PROD
    if refuse:
        return {"loi": refuse}
    p.unlink()
    activity.log_event("XOA", env, name)
    activity.log_action("delete-file", "ok", env=env, doi_tuong=name, nguon=aws_source(env))
    return {"ket_qua": f"Deleted {name}."}


def sm_measure(env: str) -> dict:
    if env not in config.SM_ENV:
        return {"loi": f"Environment {env} is not allowed here."}
    rc, log = aws.run_sm("locate", "--env", env)
    if not re.search(r"^RESULT=", log, re.M):  # D-76 S3: skill không chạy tới kết luận (thiếu skill, timeout, chưa cài boto3, lỗi): báo, không nuốt
        lines = [x.strip() for x in log.splitlines() if x.strip()]
        why = re.sub(r"\b\d{12}\b", "…", lines[-1] if lines else f"locate stopped (exit {rc}).")[:200]  # không lộ account id (Q-G6)
        return {"log": log, "profile": [], "loi_do": why}  # giữ aws.measured cũ: một lần dò hỏng không xoá profile đã chứng minh
    search = re.search(r"^RESULT=FOUND .*?: (.+)$", log, re.M)
    items = [p.strip() for p in search.group(1).split(",")] if search else []
    aws.measured[env] = set(items)
    return {"log": log, "profile": items}


def sm_plan(env: str, profile: str) -> dict:
    if env not in config.SM_ENV or not config.PROFILE.match(profile) or profile not in aws.measured.get(env, ()):
        return {"loi": "Locate has not confirmed that this profile holds secrets for this environment. Find profiles again."}
    file = config.ROOT / "plans" / du_an.tag() / env / "fetch_plan.json"
    with plan_file(file):
        rc, log = aws.run_sm("match", "--profile", profile, "--env", env, "--project", du_an.tag(), "--services", ",".join(sorted(du_an.USED)))
        if rc != 0 or not file.is_file():
            return {"loi": "Could not build the key list. See the log. SSO has usually expired.", "log": log}
        text = file.read_text(encoding="utf-8")
    job_plan = json.loads(text)
    if job_plan.get("env") != env or job_plan.get("profile") != profile:
        return {"loi": "Plan file does not match the environment or profile. Build it again.", "log": log}
    item = [{"key": i["secret_key"], "loai": i.get("type") or "?", "service": i.get("service") or "-", "khop": "+".join(i.get("match") or []),
            "co_value": bool(i.get("has_value")), "chon": "leaf==service" in (i.get("match") or [])} for i in job_plan["items"]
            if i.get("service") or du_an.secret_repos() is None]  # chỉ secret khớp repo đang dùng (ClassForMe giữ luật cũ): khớp tag mà không khớp repo (grounding…) thì bỏ
    if not item:
        return {"loi": "No matching keys.", "log": log}
    code = secrets.token_urlsafe(16)
    sm_plans[code] = {"env": env, "tep": str(file), "chu": text, "khoa": {m["key"] for m in item}, "account": job_plan.get("account"), "het": time.time() + config.PLAN_TTL}
    root = config.ROOT / "resources" / du_an.tag() / env
    target = root / f"aws_secrets_{env}.json"
    note = "This is PROD: production secrets will be written to the Mac disk. " if env == "prod" else ""
    if tep_tay.hand_made(root, env):
        note += f"The current {target.name} was not written by Jig, so it is kept as aws_secrets_{env}.tay-<time>.json and never removed by Jig."
    elif target.exists():
        note += "The current file will be renamed to .backup-<time>, not lost."
    return {"ma": code, "env": env, "profile": profile, "account": job_plan.get("account"), "muc": item, "log": log, "dich": str(target), "chu_y": note}


def sm_fetch(code: str, confirm: str, drop: list[str], confirm_code: str = "") -> dict:
    foreign = sm_plans.refusal(code)
    if foreign:
        return foreign
    job_plan = sm_plans.get(code)
    if not job_plan or job_plan["het"] < time.time():
        sm_plans.pop(code, None)
        return {"loi": "List expired or already used. Build it again."}
    env = job_plan["env"]
    typed = confirm.strip().upper() == env.upper()  # M-SM7: gõ chữ hoa như prototype; cầu so không phân biệt hoa thường như cau/confirm.py
    refuse = codes.check_code(confirm_code) if env == "prod" and typed else None  # Q-M2: codes.check_code trả None ở đường Secrets
    if refuse:
        return {"loi": refuse, "giu": True}
    sm_plans.pop(code, None)  # dùng một lần
    if not typed:
        return {"loi": "Environment name does not match. Build the list again."}
    if not set(drop) <= job_plan["khoa"] or set(drop) == job_plan["khoa"]:
        return {"loi": "Invalid key list. Build it again."}
    if not sm_lock.acquire(blocking=False):
        return {"loi": sm_lock.busy("A fetch is already running")}
    try:
        directory = config.ROOT / "resources" / du_an.tag() / env
        directory.mkdir(parents=True, exist_ok=True)
        tmp, root, at = directory / f"aws_secrets_{env}.moi.json", directory / f"aws_secrets_{env}.json", time.strftime("%Y-%m-%d-%H%M")
        tmp.unlink(missing_ok=True)
        plan = Path(job_plan["tep"])
        with plan_file(plan):
            if not plan.is_file() or plan.read_text(encoding="utf-8") != job_plan["chu"]:  # lượt lập khác đã đè: chạy đúng danh sách người dùng đã xem
                plan.write_text(job_plan["chu"], encoding="utf-8")
            rc, log = aws.run_sm("fetch", "--plan", str(plan), "--out", str(tmp), *(["--exclude", ",".join(drop)] if drop else []))
        activity.log_event("FETCH", env, "account=%s" % job_plan["account"], "key=%d" % (len(job_plan["khoa"]) - len(drop)), "rc=%s" % rc)
        activity.log_action("fetch", "ok" if rc == 0 and tmp.is_file() else aws_result(rc or 1, log), env=env, doi_tuong=job_plan["account"],
                            ghi_chu="%d keys" % (len(job_plan["khoa"]) - len(drop)), nguon=aws_source(env))  # AC-617: như Push
        if rc != 0 or not tmp.is_file():
            tmp.unlink(missing_ok=True)
            return {"loi": "Fetch failed. The old file is unchanged.", "log": log}
        tmp.chmod(0o600)
        if root.exists() and not file_count(root, tmp, False)["khac"]:  # không xoay, kẻo mất back-up thật
            tmp.unlink()
            tep_tay.mine(directory, env)  # giống AWS: bản dựng tay (nếu có) cũng chính là bản trên AWS
            matrix.note_fetched(env)
            return {"ket_qua": "Done. AWS matches the current file, so the file and its back-up are unchanged.", "log": log, "doi_chieu": start_compare(env, "build")}
        hand, target = tep_tay.keep(directory, env, at), root  # PROD: bản dựng tay được giữ riêng (tep_tay.py), không xoay
        old = directory / f"aws_secrets_{env}.backup-{at}.json" if root.exists() else None
        if old:
            root.rename(old)
        tmp.rename(target)
        tep_tay.mine(directory, env)
        number = file_count(old or hand, target, False) if old or hand else None
        keep = old  # back-up của lần này; bản tự đặt tên không tự xoá, chỉ đánh dấu thừa
        for p in directory.glob("aws_secrets_*.json"):
            if DELETABLE_FILE.match(p.name) and p != keep:
                p.unlink()
                activity.log_event("XOA-TU-DONG", env, p.name)
        export.run_export()
        matrix.note_fetched(env)
        return {"ket_qua": f"Done. Wrote {target}." + (f" The file Jig did not write is kept as {hand.name}." if hand else "") + " The file holds real secrets, delete it when no longer needed.", "log": log, "so": number, "doi_chieu": start_compare(env, "build", target)}
    finally:
        sm_lock.release()


def parse_diff(text: str) -> dict:
    """`+a,b -c ~d` của skill: chỉ tên field."""
    found = {"them": [], "bot": [], "doi": []}
    for t in text.split():
        if re.fullmatch(r"[+~-][\w.,-]+", t):  # bỏ qua "->" trong câu mô tả của skill
            found[{"+": "them", "-": "bot", "~": "doi"}[t[0]]] = t[1:].split(",")
    return found


def sm_push_plan(env: str, profile: str, known: bool = False) -> dict:
    """Dry-run upload của skill: so tệp hiện tại với AWS, chưa ghi gì. Key làm mất dữ liệu trên AWS thì bỏ tick sẵn.
    known: người gọi đã có nguồn của profile (Setup, `locate`, tên; màn Midnight, M-SM5) nên không đòi aws.measured: luồng `locate` nền ghi đè
    measured bất cứ lúc nào (D-76 S5). Trang 1.22 (/sm/day-lap) vẫn đòi profile mà `locate` đã chứng minh."""
    if env not in config.SM_ENV or not config.PROFILE.match(profile) or not (known or profile in aws.measured.get(env, ())):
        return {"loi": "Locate has not confirmed that this profile holds secrets for this environment. Find profiles again."}
    file = config.ROOT / "resources" / du_an.tag() / env / f"aws_secrets_{env}.json"
    if not file.is_file():
        return {"loi": f"No secret file for {env} yet."}
    plan = config.ROOT / "plans" / "upload_plan.json"
    with plan_file(plan):
        rc, log = aws.run_sm("upload", "--profile", profile, "--file", str(file))
        if rc != 0 or not plan.is_file():
            return {"loi": "Could not compare with AWS. See the log. SSO has usually expired.", "log": log}
        text = plan.read_text(encoding="utf-8")
    job_plan = json.loads(text)
    if Path(job_plan.get("file", "")).resolve() != file.resolve() or job_plan.get("profile") != profile:
        return {"loi": "Plan file does not match the environment or profile. Build it again.", "log": log}
    vals = {e["secret_key"]: e.get("secret_value") for e in json.loads(file.read_text(encoding="utf-8"))}
    item = []
    for i in job_plan["items"]:
        d, v, warnings = parse_diff(i.get("detail") or ""), vals.get(i["secret_key"]), []
        empty = [f for f in d["doi"] if isinstance(v, dict) and not str(v.get(f) if v.get(f) is not None else "").strip()]
        if d["bot"]:
            warnings.append("Will delete on AWS: " + ", ".join(d["bot"]))
        if empty:
            warnings.append("Will overwrite with empty on AWS: " + ", ".join(empty))
        item.append({"key": i["secret_key"], "trang_thai": i["status"], **d, "canh_bao": warnings, "ghi": i["status"] == "UPDATE", "chon": i["status"] == "UPDATE" and not warnings})
    code = secrets.token_urlsafe(16)
    push_plans[code] = {"env": env, "profile": profile, "account": job_plan.get("account"), "chu": text, "khoa": {m["key"] for m in item if m["ghi"]}, "het": time.time() + config.PLAN_TTL}
    return {"ma": code, "env": env, "profile": profile, "account": job_plan.get("account"), "tep": file.name, "luc": time.strftime("%Y-%m-%d %H:%M", time.localtime(file.stat().st_mtime)), "muc": item, "log": log}


def sm_push(code: str, confirm: str, confirm_code: str, selected: list[str]) -> dict:
    """GHI lên AWS qua `upload --execute` của skill. Skill tự dừng nếu tệp đổi, account đổi, hoặc value trên AWS đổi sau dry-run."""
    foreign = push_plans.refusal(code)
    if foreign:
        return foreign
    job_plan = push_plans.get(code)
    if not job_plan or job_plan["het"] < time.time():
        push_plans.pop(code, None)
        return {"loi": "List expired or already used. Build it again."}
    if confirm.strip().upper() != job_plan["env"].upper():  # M-SM7: gõ chữ hoa như prototype; cầu so không phân biệt hoa thường như cau/confirm.py
        return {"loi": "Environment name does not match.", "giu": True}
    if not selected or not set(selected) <= job_plan["khoa"]:
        return {"loi": "Invalid key list.", "giu": True}
    blocked = _write_denied(job_plan, selected)
    if blocked:  # AC-383 (C-PROD-2): quyền ghi theo secret đã biết là không — không gửi lên AWS
        return {"loi": "Writing " + ", ".join(blocked) + " is not allowed for your role. Unselect it and push again.", "giu": True, "tu_choi": blocked}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    if not push_plans.pop(code, None):  # dùng một lần
        return {"loi": "List already used. Build it again."}
    if not sm_lock.acquire(blocking=False):
        return {"loi": sm_lock.busy("A fetch or save is already running")}
    try:
        owner.need_scope()
        file, plan = config.ROOT / "plans" / "upload_plan.json", json.loads(job_plan["chu"])  # kế hoạch người dùng đã xem, không phải tệp chung: lượt so của Project khác có thể đã đè tệp
        for i in plan["items"]:
            if i["status"] == "UPDATE" and i["secret_key"] not in selected:
                i["status"] = "BO_QUA"
        with plan_file(file):
            file.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
            rc, log = aws.run_sm("upload", "--execute", "--plan", str(file))
        ok = re.findall(r"\[OK\] (\S+)", log)
        _learn_push(job_plan, selected, ok, log)
        matrix.note_pushed(job_plan["env"], [aws.key_of(k) for k in ok if k in selected])
        activity.log_event("UPLOAD", job_plan["env"], "account=%s" % job_plan["account"], "ok=%d/%d" % (len(ok), len(selected)), "rc=%s" % rc, ",".join(ok)[:1200])
        activity.log_action("push", "ok" if rc == 0 and len(ok) == len(selected) else aws_result(rc or 1, log), env=job_plan["env"], doi_tuong=job_plan["account"],
                            ghi_chu="%d/%d pushed" % (len(ok), len(selected)), nguon=aws_source(job_plan["env"]))
        return {"ok": ok, "hong": [k for k in selected if k not in ok], "log": log, "rc": rc}
    finally:
        sm_lock.release()


PUSH_FAIL = re.compile(r"\[LỖI\] (\S+): (.*)")


def _write_denied(job_plan: dict, selected: list[str]) -> list[str]:
    """AC-383: tên trong `selected` mà quyền ghi đã biết là False: theo kế hoạch (simulate lúc lập, `chan`) rồi điều AWS vừa trả lời thật (sm_ds.learn)."""
    if not goi_y.is_prod(job_plan["env"]) or not job_plan.get("profile"):
        return []
    hoc, chan = sm_ds.learned(job_plan["profile"]), job_plan.get("chan") or {}
    return [k for k in selected if (hoc[k]["ghi"] if "ghi" in hoc.get(k, {}) else (False if k in chan else None)) is False]


def _learn_push(job_plan: dict, selected: list[str], ok: list[str], log: str) -> None:
    """AC-383: AccessDenied thật khi Push ghi đè quyền ghi (lần sau nút tắt); [OK] thì ghi True. Chỉ PROD."""
    if not goi_y.is_prod(job_plan["env"]) or not job_plan.get("profile"):
        return
    for k in ok:
        if k in selected:
            sm_ds.learn(job_plan["profile"], k, "ghi", True)
    for k, why in PUSH_FAIL.findall(log or ""):
        if k in selected and AWS_DENIED.search(why):
            sm_ds.learn(job_plan["profile"], k, "ghi", False, "AWS denied writing this secret (AccessDenied) on the last push.")


def sm_fields(env: str) -> dict:
    """Field và value hiện tại của tệp để sửa tay. Có value thật: chỉ cầu nối 127.0.0.1 phục vụ, không ghi nhật ký.
    AC-394 (FR-238, D-79): PROD che mặc định — mỗi field `gt: null`, `an: true`, `ngan` = số byte của value đang có khi ngắn hơn `min_byte` (cầu tính thay trang);
    trang xem một field bằng /sm/gia-tri?field=, so value định dán bằng /sm/so-truong (không trả value)."""
    if env not in config.SM_ENV:
        return {"loi": "Invalid environment."}
    file = config.ROOT / "resources" / du_an.tag() / env / f"aws_secrets_{env}.json"
    if not file.is_file():
        return {"loi": f"No secret file for {env} yet."}
    used, rules, hidden = fill_compare(env), matrix.byte_rules(), goi_y.is_prod(env)
    target = (used or {}).get("dich") or {}
    found, skipped = [], []  # skipped: secret không phải tập field (một giá trị) nên Fill không sửa được; chỉ tên và lý do, không bao giờ có giá trị
    for e in json.loads(file.read_text(encoding="utf-8")):
        v, name = e.get("secret_value"), aws.key_of(e["secret_key"])
        if not isinstance(v, dict):
            skipped.append({"ten": name, "ly_do": "not a set of fields"})
            continue
        x = target.get(name) or {}
        need = {b.split(" ")[0] for k in REQUIRED_GROUPS for b in x.get(k) or []}
        warn = {b.split(" ")[0] for k in WARN_GROUPS for b in x.get(k) or []}
        no_default = {b.split(" ")[0] for b in x.get(NO_DEFAULT_GROUP) or []}
        card, default, call, read = {}, {}, {}, set()  # nhãn theo field, mặc định trong mã, chữ gợi ý của ô, field mã đọc
        for group, (layer, label) in COMPARE_LABEL.items():
            for b in x.get(group) or []:
                f, after = b.split(" ")[0], b.split(" ", 1)[1].strip() if " " in b else ""
                read |= set() if group == "thua" else {f}
                if group == "mac_dinh":  # "B = 30s" là giá trị; "B (lý do)" là cách mã tự chọn
                    default[f] = after[2:] if after.startswith("= ") else after.strip("()")
                    label = "code default: " + default[f] if after.startswith("= ") else default[f]
                    call[f] = "empty: code uses " + default[f] if after.startswith("= ") else "empty: " + default[f]
                elif group == "thieu_so_tham_chieu":
                    label = "set in " + after.strip("()").replace(",", ", ").upper()
                elif group == "co_dieu_kien" and after:
                    label = "needed " + after.strip("()")
                elif group == "gia_tri_sai":
                    label = "invalid value: " + b.rsplit(" — ", 1)[-1]
                card.setdefault(f, []).append([layer, label])
        def o(f, g, new):
            has, rule = str(g if g is not None else "").strip() != "", rules.get(f) or (0, "")
            no_def = f in no_default and f not in default and not has  # chưa có hay rỗng mà mã không có mặc định: phải điền
            if hidden:  # AC-394: value PROD không rời cầu; chỉ cờ có value và số byte khi phạm luật độ dài (như tooShort của trang)
                size = len(str(g).encode("utf-8")) if has else 0
                shown = {"gt": None, "an": True, "ngan": size if rule[0] and size < rule[0] else 0}
            else:
                shown = {"gt": "" if g is None else str(g)}
            return {"ten": f, **shown, "co": has, "bi_mat": is_secret(f), "can": f in need or no_def, "khong_md": no_def and f not in need, "canh_bao": f in warn,
                    "moi": new, "the": card.get(f, []), "mac_dinh": default.get(f, ""), "goi": call.get(f, ""), "min_byte": rule[0], "luat": rule[1]}
        items = sorted((o(f, g, False) for f, g in v.items()), key=lambda d: (d["co"], not d["can"], d["khong_md"], d["ten"]))  # bắt buộc trước, không mặc định sau
        items += sorted((o(f, None, True) for f in (need | read) - set(v)), key=lambda d: (not d["can"], d["khong_md"], d["ten"] in default, d["ten"]))
        found.append({"key": e["secret_key"], "ten": name, "truong": items, "co_doi_chieu": bool(x), "nhan": ((used or {}).get("nguon") or {}).get(name, {}).get("nhan", "")})
    based = {"che_do": used.get("che_do"), "luc": used.get("luc")} if target else None
    return {"tep": file.name, "sua_luc": int(file.stat().st_mtime), "co_doi_chieu": bool(target), "doi_chieu": based, "bo_qua": skipped, "ghi_chu": (used or {}).get("ghi_chu") or [], "service": sorted(found, key=lambda s: (-sum(not d["co"] and (d["can"] or not d["moi"]) for d in s["truong"]), s["ten"]))}


def write_current_file(env: str, items: list) -> Path:
    """Ghi tệp hiện tại của env: giữ bản .backup-, ghi qua tệp tạm rồi đổi tên, quyền 600, dọn bản .backup-/.truoc-/.fetch- cũ. Gọi khi đang giữ khoa_sm."""
    directory = config.ROOT / "resources" / du_an.tag() / env
    root, at = directory / f"aws_secrets_{env}.json", time.strftime('%Y-%m-%d-%H%M')
    hand = tep_tay.keep(directory, env, at)  # PROD: sửa bản dựng tay thì bản gốc giữ riêng, không vào luật dọn
    old = hand or directory / f"aws_secrets_{env}.backup-{at}.json"
    if not old.exists():  # lưu hai lần trong một phút thì giữ bản trước lần đầu
        old.write_bytes(root.read_bytes())
    old.chmod(0o600)
    tmp = directory / f"aws_secrets_{env}.moi.json"
    tmp.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.chmod(0o600)
    tmp.replace(root)
    tep_tay.mine(directory, env)
    for p in directory.glob("aws_secrets_*.json"):
        if not hand and DELETABLE_FILE.match(p.name) and p != old:
            p.unlink()
            activity.log_event("XOA-TU-DONG", env, p.name)
    return old


def sm_add_missing(d: dict, confirm_code: str) -> dict:
    """Thêm vào env đích các field env kia có mà đích chưa có. Chép value thì đọc thẳng từ tệp nguồn; value sửa trên trang giữ kiểu của nguồn.
    Chỉ thêm field mới vào secret đã có ở cả hai env; không ghi đè field đang có, không tạo secret mới, không gửi lên AWS.
    AC-385 (Q2-4 b2): nguồn PROD chép như mọi env, cả field bí mật; value đi thẳng tệp sang tệp, không ra trang (che chỉ là che hiển thị, AC-384)."""
    env_a, env_b, target, items = str(d.get("env_a")), str(d.get("env_b")), str(d.get("dich")), d.get("them")
    if env_a not in config.SM_ENV or env_b not in config.SM_ENV or env_a == env_b or target not in (env_a, env_b) or not isinstance(items, list) or not 0 < len(items) <= 300:
        return {"loi": "Invalid request."}
    source = env_b if target == env_a else env_a
    current_val = {e: env_new_file(e) for e in (env_a, env_b)}
    if not current_val[target] or current_val[target].name != f"aws_secrets_{target}.json":
        return {"loi": f"{target.upper()} has no working file on this Mac, only fetched copies. Fields can be added only to a working file."}
    head = d.get("dau") or {}
    if not isinstance(head, dict) or any(not current_val[e] or head.get(e) != str(current_val[e].stat().st_mtime_ns) for e in (env_a, env_b)):
        return {"loi": "A secret file changed since you compared. Compare again.", "giu": True}
    item = []
    for x in items:
        if not isinstance(x, dict) or not FIELD_NAME.match(str(x.get("field") or "")) or x.get("cach") not in ("chep", "moi") or not isinstance(x.get("gt", ""), str) or len(x.get("gt", "")) > 8192:
            return {"loi": "Invalid request."}
        if x["cach"] == "moi" and not x.get("gt", "").strip():
            return {"loi": f"Type a value for {x['field']} or copy it from {source.upper()}.", "giu": True}
        item.append((str(x.get("secret") or ""), x["field"], x["cach"], x.get("gt", "")))
    if len({(s, f) for s, f, _, _ in item}) != len(item):
        return {"loi": "Invalid request."}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    if not sm_lock.acquire(blocking=False):
        return {"loi": sm_lock.busy("A fetch or save is already running"), "giu": True}
    try:
        if any(head.get(e) != str(current_val[e].stat().st_mtime_ns) for e in (env_a, env_b)):
            return {"loi": "A secret file changed since you compared. Compare again.", "giu": True}
        try:
            dd, dn = json.loads(current_val[target].read_text(encoding="utf-8")), json.loads(current_val[source].read_text(encoding="utf-8"))
            example = {aws.key_of(e["secret_key"]): e for e in dd}
            src_values = {aws.key_of(e["secret_key"]): e.get("secret_value") for e in dn}
        except (ValueError, KeyError, TypeError, AttributeError):
            return {"loi": "A secret file is not in the expected format. Fetch it again."}
        for s in {s for s, *_ in item if s in example and example[s].get("secret_value") in ("", None)}: example[s]["secret_value"] = {}  # secret rỗng: object, sửa tại chỗ trong dd
        for s, f, mode, vals in item:
            if s not in example or not isinstance(example[s].get("secret_value"), dict) or not isinstance(src_values.get(s), dict) or f not in src_values[s]:
                return {"loi": f"{s}: {f} is not in {source.upper()} any more. Compare again.", "giu": True}
            if f in example[s]["secret_value"]:
                return {"loi": f"{s}: {f} is already in {target.upper()}. Compare again.", "giu": True}
        for s, f, mode, vals in item:
            example[s]["secret_value"][f] = src_values[s][f] if mode == "chep" else goi_y.same_kind(vals, src_values[s][f])
        old = write_current_file(target, dd)
        matrix.note_saved(target, {s: [f for s2, f, _, _ in item if s2 == s] for s, _, _, _ in item})
        copy = sum(c == "chep" for _, _, c, _ in item)
        activity.log_event("THEM-THIEU", target, "tu=" + source, "field=%d" % len(item), "chep=%d" % copy, ",".join(sorted(f"{s}:{f}" for s, f, _, _ in item))[:1500])
        activity.log_action("add-missing", "ok", env=target, doi_tuong=current_val[target].name, ghi_chu="%d fields from %s, %d copied" % (len(item), source.upper(), copy),
                            nguon=aws_source(target))
        export.run_export()
        return {"ket_qua": f"Fields added to {current_val[target].name}: {len(item)} ({copy} copied from {source.upper()}). Previous version in {old.name}. Not pushed to AWS.",
                "doi_chieu": start_compare(target, "build")}
    finally:
        sm_lock.release()


def sm_paste_log(env: str, service: str, count) -> dict:
    """FR-123: dán cả cụm vào Fill chỉ điền bản nháp trên trang; cầu không nhận value, chỉ ghi số field và tên service vào nhật ký."""
    if env not in config.SM_ENV or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", service) or type(count) is not int or not 0 < count <= 500:
        return {"loi": "Invalid request."}
    activity.log_action("paste-fill", "ok", env=env, doi_tuong=service, ghi_chu="%d fields filled from a paste, not saved yet" % count)
    return {"ok": True}


def sm_same_values(env: str, secret_key: str, values) -> dict:
    """AC-394 (Q2-5 a): Paste JSON ở PROD giữ «skipped: same value already» mà value không về trang. Trang gửi value định dán của một secret,
    cầu so với tệp làm việc và chỉ trả TÊN field trùng; không trả value, không ghi nhật ký (paste-fill ghi ở /sm/dan)."""
    if env not in config.SM_ENV or not isinstance(secret_key, str) or not isinstance(values, dict) or not 0 < len(values) <= 500 \
            or any(not isinstance(f, str) or not FIELD_NAME.match(f) or not isinstance(v, str) or len(v) > 8192 for f, v in values.items()):
        return {"loi": "Invalid request."}
    file = config.ROOT / "resources" / du_an.tag() / env / f"aws_secrets_{env}.json"
    try:
        entry = next((e for e in json.loads(file.read_text(encoding="utf-8")) if isinstance(e, dict) and e.get("secret_key") == secret_key), None)
    except (OSError, ValueError):
        return {"loi": f"No secret file for {env} yet."}
    current = entry.get("secret_value") if entry else None
    if not isinstance(current, dict):
        return {"loi": "Some keys are not in this file. Reload the file."}
    same = lambda a, b: secrets.compare_digest(a.encode("utf-8"), b.encode("utf-8"))
    return {"trung": sorted(f for f, v in values.items() if f in current and current[f] is not None and same(str(current[f]), v))}


def sm_save(env: str, replace: dict, confirm_code: str) -> dict:
    """Ghi value người dùng điền vào tệp hiện tại. Không gửi lên AWS. Nhật ký chỉ có tên field."""
    if env not in config.SM_ENV or not isinstance(replace, dict):
        return {"loi": "Invalid request."}
    new = {(k, f): v for k, d in replace.items() if isinstance(d, dict) for f, v in d.items() if isinstance(v, str)}
    if not new or len(new) > 500 or any(not FIELD_NAME.match(f) or len(v) > 8192 for (_, f), v in new.items()):
        return {"loi": "No valid fields to save."}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    if not sm_lock.acquire(blocking=False):
        return {"loi": sm_lock.busy("A fetch or save is already running"), "giu": True}
    try:
        directory = config.ROOT / "resources" / du_an.tag() / env
        root = directory / f"aws_secrets_{env}.json"
        items = json.loads(root.read_text(encoding="utf-8"))
        by_secret_key = {e["secret_key"]: e for e in items}
        if any(k not in by_secret_key or not isinstance(by_secret_key[k].get("secret_value"), dict) for k, _ in new):
            return {"loi": "Some keys are not in this file. Reload the page.", "giu": True}
        new = {(k, f): v for (k, f), v in new.items() if v.strip() or str(by_secret_key[k]["secret_value"].get(f) or "").strip()}  # ô trống chỉ có nghĩa khi xoá value đang có
        if not new:
            return {"loi": "No valid fields to save.", "giu": True}
        for (k, f), v in new.items():
            by_secret_key[k]["secret_value"][f] = v
        old = write_current_file(env, items)
        matrix.note_saved(env, {aws.key_of(k): [f for k2, f in new if k2 == k] for k, _ in new})
        activity.log_event("LUU", env, "field=%d" % len(new), ",".join(sorted(f"{aws.key_of(k)}:{f}" for k, f in new))[:1500])
        activity.log_action("save", "ok", env=env, doi_tuong=root.name, ghi_chu="%d fields" % len(new), nguon=aws_source(env))
        export.run_export()
        return {"ket_qua": f"Fields saved to {root.name}: {len(new)}. Previous version in {old.name}. Not pushed to AWS.", "doi_chieu": start_compare(env, "build")}
    finally:
        sm_lock.release()


def compare_ref(env: str, mode_flag: str) -> dict:
    """Commit cần đối chiếu mỗi repo: rc rồi sha của build mới nhất ở env, không có thì main. Prod chưa có Jenkins, lấy theo preprod."""
    repos = du_an.compared_repos()  # ClassForMe: 12 repo CFM_GROUP như trước; Project khác: repo khuôn node, web (FR-142)
    if mode_flag == "main":
        return {r: ["main"] for r in du_an.USED if r in repos}
    k = jk.status_table(False)
    if "bang" not in k:
        raise RuntimeError("Could not read builds from Jenkins: " + str(k.get("loi"))[:200])
    found = {}
    for r in (x for x in du_an.USED if x in repos):  # kiem_env.py chỉ biết cấu trúc mã của 12 repo CFM; Project khác đi bộ đọc Node
        b = k["bang"].get(r, {}).get(ENV_JENKINS[env]) or {}
        found[r] = [x for x in (b.get("rc"), b.get("sha")) if x] + ["main"]
    return found


def mark_builds(p: Path, env: str) -> None:
    """FR-92 vòng 3: số build và tag của build mà phép so build đã dùng (nhãn «#n · tag»). Bảng Jenkins đã đệm khi compare_ref đọc."""
    k, found = jk.status_table(False), json.loads(p.read_text(encoding="utf-8"))
    for r, n in (found.get("nguon") or {}).items():
        b = ((k.get("bang") or {}).get(r) or {}).get(ENV_JENKINS.get(env, env)) or {}
        if b.get("so") and not n.get("loi") and n.get("ref") in (b.get("rc"), b.get("sha")):
            n.update(so=b["so"], tag=b.get("rc") or "")
    p.write_text(json.dumps(found, ensure_ascii=False), encoding="utf-8")


def compare_dir() -> Path:
    """FR-133: kết quả đối chiếu của mỗi Project một thư mục; ClassForMe giữ chỗ cũ (trước đây chỉ nó so được)."""
    return COMPARE_DIR if du_an.code() == du_an.CFM["ma"] else COMPARE_DIR / du_an.code()


def compare_path(env: str, mode_flag: str) -> Path:
    """Kết quả đối chiếu lưu riêng theo chế độ (AC-190): phép so build tự chạy sau Fetch, Push, Save không đè kết quả main."""
    return compare_dir() / f"{env}.{mode_flag}.json"


def read_compare(env: str, mode_flag: str) -> dict | None:
    """Kết quả của một chế độ; chưa có tệp riêng thì đọc tệp cũ <env>.json nếu nó thuộc chế độ đó (tệp lỗi cũ không ghi chế độ, tính là build)."""
    for p, own in ((compare_path(env, mode_flag), True), (compare_dir() / f"{env}.json", False)):
        if not p.is_file():
            continue
        try:
            k = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if own or (k.get("che_do") or "build") == mode_flag:
            return k
    return None


def fill_compare(env: str) -> dict | None:
    """Fill secrets dùng kết quả hợp lệ (có `dich`) mới hơn trong hai chế độ, theo lúc so."""
    found = [k for m in COMPARE_MODES if (k := read_compare(env, m)) and k.get("dich")]
    return max(found, key=lambda k: str(k.get("luc") or ""), default=None)


def run_compare(env: str, mode_flag: str, file: Path) -> None:
    """Còn repo chưa quét mã (quét nền hỏng hay chưa xong) thì quét trước, rồi so trong phạm vi mới để thấy khuôn vừa ghi."""
    if not du_an.unscanned():
        return _run_compare(env, mode_flag, file)
    compare_running.update(env=env, che_do=mode_flag, buoc="Checking the code of this project first", du_an=du_an.code())
    with project.scanned():
        _run_compare(env, mode_flag, file)


def _run_compare(env: str, mode_flag: str, file: Path) -> None:
    found = compare_path(env, mode_flag)
    tmp = compare_dir() / f"{env}.{mode_flag}.tmp"
    try:
        compare_dir().mkdir(mode=0o700, parents=True, exist_ok=True)
        compare_running.update(env=env, che_do=mode_flag, buoc="Reading builds from Jenkins", du_an=du_an.code())
        if not du_an.current().get("doi_chieu"):
            bad = next((x["ly_do"] for x in ((du_an.khuon() or {}).get("repos") or {}).values() if x["ly_do"].startswith("Could not ")), "")
            raise RuntimeError(bad.rstrip(".") + ". Compare again to retry." if bad else "Jig checked the code: no repo of this project can be compared yet.")
        reference = {e: str(p) for e in config.SM_ENV if e != env and (p := config.ROOT / "resources" / du_an.tag() / e / f"aws_secrets_{e}.json").is_file()}
        stdin_data = {"env": env, "tep": str(file), "ra": str(tmp), "che_do": mode_flag, "tham_chieu": reference, "ref": compare_ref(env, mode_flag)}
        k = du_an.khuon()
        if k and k["kieu"] != "cfm":  # FR-142: khuôn và đường GitLab của Project; ClassForMe gửi đúng như trước
            stdin_data.update(khuon=k, du_an=du_an.code(), gitlab={r: du_an.gitlab(r) for r in stdin_data["ref"]})
        p = subprocess.Popen([sys.executable, COMPARE_PY], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True,
                             cwd=str(Path(COMPARE_PY).parent), env=owner.child_env(PATH=config.PATH_ENV))
        watchdog = threading.Timer(COMPARE_TTL, p.kill)
        watchdog.start()
        p.stdin.write(json.dumps(stdin_data))
        p.stdin.close()
        last = []
        for line in p.stderr:
            compare_running["buoc"] = line.strip()
            last = (last + [line.strip()])[-4:]
        rc = p.wait()
        watchdog.cancel()
        activity.log_event("DOI-CHIEU", env, mode_flag, file.name, "rc=%s" % rc)
        if rc != 0 or not tmp.is_file():
            raise RuntimeError("Comparison failed: " + " ".join(last)[-300:])
        tmp.chmod(0o600)
        if mode_flag == "build":
            mark_builds(tmp, env)
        tmp.replace(found)
    except (OSError, ValueError, RuntimeError) as e:
        found.write_text(json.dumps({"env": env, "che_do": mode_flag, "loi": str(e), "luc": time.strftime("%Y-%m-%d %H:%M")}, ensure_ascii=False), encoding="utf-8")
    finally:
        compare_running.clear()
        compare_lock.release()


def start_compare(env: str, mode_flag: str, file: Path | None = None) -> dict:
    file = file or config.ROOT / "resources" / du_an.tag() / env / f"aws_secrets_{env}.json"
    if not du_an.compare_on():
        return {"loi": "Compare with code is off for this project: no repo Jig can compare. Rescan its code in Setup › Workspaces › All projects › Edit."}
    if env not in config.SM_ENV or mode_flag not in ("build", "main"):
        return {"loi": "Invalid comparison request."}
    if not file.is_file():
        return {"loi": f"No secret file for {env} yet."}
    if not compare_lock.acquire(blocking=False):
        return {"loi": compare_lock.busy(f"Already comparing {compare_running.get('env', '')}").removesuffix(" Wait for it to finish.") + " Wait for it to finish."}
    owner.spawn(run_compare, env, mode_flag, file)
    return {"ok": True}


def view_compare(env: str, mode_flag: str = "build") -> dict:
    if env not in config.SM_ENV or mode_flag not in COMPARE_MODES:
        return {"loi": "Invalid environment."}
    own = dict(compare_running) if compare_running.get("du_an") == du_an.code() else None  # tiến độ của Project khác không hiện ở đây
    return {"dang": own, "che_do": mode_flag, "ket_qua": matrix.apply_ignore(read_compare(env, mode_flag), env)}


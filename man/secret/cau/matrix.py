"""FR-103 ma trận kiểm env (tab Overview của Secrets) và FR-98 Ignore with reason. Tách khỏi sm.py để module ≤ 800 dòng (AC-128).
Chỉ tên biến và nhóm, không bao giờ có value."""

from __future__ import annotations

import getpass
import json
import re
import threading
import time
from pathlib import Path

import du_an

from cau import activity, config
from nguon.aws.client import key_of, own as own_secret


# FR-103: ma trận kiểm env cho tab Overview. Mỗi env lấy kết quả Compare with code mới nhất (fill_compare: build hay main, cái nào so sau);
# mỗi ô là số lỗi phải sửa và số cần xem của một service. Chỉ tên biến và nhóm, không có value (kết quả so chỉ giữ tên).
MATRIX_FIX = ("bat_buoc_thieu", "gia_tri_sai", "mac_dinh_local")
MATRIX_REVIEW = ("thieu_so_tham_chieu", "khong_mac_dinh", "ngoai_bat_buoc", "bi_mat_rong", "nham_moi_truong", "co_dieu_kien", "bat_buoc_canh_bao", "mac_dinh_local_canh_bao")


RULE_GROUP = "gia_tri_sai"  # ⛔: value có mà sai luật viết trong mã (độ dài, khuôn), khác ❌ thiếu
NOT_CHECKED_GROUP = "nguon_ngoai"  # ◌: cấp ngoài tệp secret, mã không có luật để Jig kiểm


def var_name(item) -> str:
    m = VAR_HEAD.match(str(item))
    return m.group(0) if m else str(item).split(" ")[0]


VAR_HEAD = re.compile(r"[A-Za-z_][A-Za-z0-9_.-]*")


def matrix_cell(k: dict, repo: str) -> dict:
    """tt: loi ❌ thiếu, luat ⛔ chỉ sai luật, vua ⚠, chua_kiem ◌, ok ✓. `bien` là tên biến, `chi_tiet` phần sau tên (luật, mặc định), không value."""
    src, x = (k.get("nguon") or {}).get(repo) or {}, (k.get("dich") or {}).get(repo)
    if src.get("nhan") in ("repo_trong", "khong_so") and not x:  # FR-144: repo trống, khuôn chưa hỗ trợ: nhãn, không phải lỗi
        return {"tt": "chua_kiem", "loi": 0, "xem": 0, "luat": 0, "ds": [], "chua_kiem": [], "nhan": src["nhan"], "ly_do": src.get("ly_do", "")}
    if src.get("loi") or not x:
        why = "Could not pull code" if src.get("loi") else "No key in the secret file" if repo in (k.get("vang_key") or []) else "No result"
        return {"tt": "loi", "loi": 1, "xem": 0, "luat": 0, "ds": [{"nhom": "khong_doc", "bien": "", "chu": why}]}
    ds = [{"nhom": g, "bien": n, "chi_tiet": str(v)[len(n):].strip(" —")} for g in MATRIX_FIX + MATRIX_REVIEW for v in (x.get(g) or []) for n in [var_name(v)]]
    fix, rule = sum(d["nhom"] in MATRIX_FIX for d in ds), sum(d["nhom"] == RULE_GROUP for d in ds)
    unchecked = [var_name(v) for v in x.get(NOT_CHECKED_GROUP) or []]
    tt = ("luat" if fix == rule else "loi") if fix else "vua" if ds else "chua_kiem" if unchecked else "ok"
    return {"tt": tt, "loi": fix, "xem": len(ds) - fix, "luat": rule, "ds": ds, "chua_kiem": unchecked, "bo_qua": x.get("bo_qua") or [], **({"nhan": src["nhan"]} if src.get("nhan") else {}),
            "ref": str(src.get("ref") or ""), "sha": str(src.get("sha") or "")}


def only_used(k: dict) -> dict:
    """Kết quả so đã lưu có thể có repo vừa bỏ tick «Used» ở Setup › Workspaces: bỏ khỏi nguon (repo) và dich (secret) trước khi tới trang."""
    repos = du_an.secret_repos()
    if repos is None or not isinstance(k, dict):
        return k
    out = dict(k)
    if isinstance(k.get("nguon"), dict):
        out["nguon"] = {r: v for r, v in k["nguon"].items() if r in repos}
    if isinstance(k.get("dich"), dict):
        out["dich"] = {n: v for n, v in k["dich"].items() if own_secret(n, repos)}
    return out


def matrix() -> dict:
    with state_lock:
        return _matrix()


def _matrix() -> dict:
    from man.secret.cau import sm  # sm gọi apply_ignore của module này: nạp muộn để không vòng
    envs, rows, when, st = [e for e in config.SM_ENV], {}, {}, state_read()
    for e in envs:
        k = apply_ignore(sm.fill_compare(e), e)
        if not k:
            continue
        when[e] = {"luc": k.get("luc", ""), "che_do": k.get("che_do") or "build"}
        for r in (k.get("nguon") or {}):
            o = rows.setdefault(r, {})[e] = matrix_cell(k, r)
            o.update(push_mark(st, e, r, k.get("luc", "")))
    state_write(st)
    pending = {e: {s: f for s, f in (st["chua_day"].get(e) or {}).items() if f} for e in envs}
    return {"env": envs, "luc": when, "hang": [{"service": r, "o": rows[r]} for r in sorted(rows)], "chua_day": pending, "nguon": source_of(rows)}


# FR-103 vòng 3: trạng thái sau ghi, theo service. chua_day: field đã lưu vào tệp trên Mac mà chưa push (badge của Push to AWS, ô «fixed in Mac file»);
# da_day: lần push (giờ, số build đang chạy lúc đó). Build mới hơn số đó = đã deploy (loaded since #n); chưa thấy build mới = ⏳ deploy to load.
# Số build đọc từ bảng trạng thái Jenkins đã đệm (không gọi mạng ở đây). Chỉ tên field, không value.
state_lock = threading.RLock()  # đọc-sửa-ghi của hai yêu cầu cùng lúc không mất dòng của nhau


def state_file() -> Path:
    """FR-133: mỗi Project một tệp; ClassForMe giữ tên cũ."""
    return config.CODE_FILE.parent / ("sm-state.json" if du_an.code() == du_an.CFM["ma"] else f"sm-state.{du_an.code()}.json")


def state_read() -> dict:
    try:
        k = json.loads(state_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        k = {}
    k = k if isinstance(k, dict) else {}
    for name in ("chua_day", "da_day", "fetch"):
        k[name] = k.get(name) if isinstance(k.get(name), dict) else {}
    return k


def state_write(k: dict) -> None:
    f = state_file()
    try:
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(k, ensure_ascii=False), encoding="utf-8")
        tmp.replace(f)
    except OSError:
        pass


def build_now(env: str, repo: str) -> int | None:
    from cau import runner
    from du_an import ENV_JENKINS
    k = (runner.memory.get(runner.counter_lock("bang")) or (0, {}))[1]
    b = ((k.get("bang") or {}).get(repo) or {}).get(ENV_JENKINS.get(env, env)) if isinstance(k, dict) else None
    try:
        return int(b.get("so")) if b and b.get("so") is not None else None
    except (TypeError, ValueError):
        return None


def note_saved(env: str, fields: dict) -> None:
    with state_lock:
        k = state_read()
        e = k["chua_day"].setdefault(env, {})
        for svc, names in fields.items():
            e[svc] = sorted(set(e.get(svc) or []) | set(names))
        state_write(k)


def note_pushed(env: str, services: list) -> None:
    with state_lock:
        k = state_read()
        for svc in services:
            (k["chua_day"].get(env) or {}).pop(svc, None)
            k["da_day"].setdefault(env, {})[svc] = {"luc": time.strftime("%Y-%m-%d %H:%M"), "so": build_now(env, svc)}
        state_write(k)


def in_file(env: str, repo: str) -> dict | None:
    """Field của một service trong tệp làm việc → có value hay không, không trả value; không đọc được tệp thì None. vd: {"A": "x", "B": ""} → {"A": True, "B": False}"""
    try:
        items = json.loads((config.ROOT / "resources" / du_an.tag() / env / f"aws_secrets_{env}.json").read_text(encoding="utf-8"))
        return {f: bool(str("" if v is None else v).strip()) for e in items if key_of(e["secret_key"]) == repo and isinstance(e.get("secret_value"), dict) for f, v in e["secret_value"].items()}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def push_mark(k: dict, env: str, repo: str, compared: str) -> dict:
    out = {}
    pending = (k["chua_day"].get(env) or {}).get(repo)
    now_in = in_file(env, repo) if pending else None
    if now_in is not None:  # AC-779: tệp quyết, không theo giờ so: key không còn trong tệp thì không phải «đã lưu»; key đang trống thì lượt so nói thiếu là thiếu thật
        pending = [f for f in pending if f in now_in]
        out["trong"] = [f for f in pending if not now_in[f]]
    if pending:
        out["chua_day"] = pending
    pushed = (k["da_day"].get(env) or {}).get(repo)
    if pushed:
        now = build_now(env, repo)
        if pushed.get("so") is None and now is not None:
            pushed["so"] = now  # lúc push chưa đọc Jenkins: lấy build thấy đầu tiên làm mốc
        elif now is not None and now > pushed["so"]:
            pushed["nap"] = now
        out["day"] = dict(pushed, sau_so=compared >= pushed.get("luc", ""))
    return out


def source_of(rows: dict) -> dict:
    """Repo → đường GitLab (cho Open code) của project đang chọn."""
    return {r: du_an.gitlab(r) for r in rows if r in du_an.SERVICES}


# Why/Open code: tệp:dòng nơi mã đọc biến, quét mã đã kéo về của Compare with code (~/.cache/fa-cau/nguon/<repo>@<sha>, khuôn srcroot/).
# Đường trả là đường trong repo của service, kèm link GitLab blob đúng commit. Chưa có mã đã kéo (máy khác, đã dọn) thì trả rỗng.
def locate(env: str, repo: str) -> dict:
    import os
    import jig_check
    import to_chuc
    from man.secret.cau import sm
    k = sm.fill_compare(env) if env in config.SM_ENV else None
    src = ((k or {}).get("nguon") or {}).get(repo) or {}
    sha = str(src.get("sha") or "")
    d = Path(os.environ.get("CAU_NGUON", "~/.cache/fa-cau/nguon")).expanduser() / f"{repo}@{sha}"
    if not k or not re.fullmatch(r"[0-9a-f]{6,40}", sha) or not RULE_NAME.match(repo) or not d.is_dir():
        return {"vi_tri": {}, "sha": sha}
    try:
        s = jig_check.Source(d, repo)
        find, t = s.locator(), jig_check.target_of(repo)
    except (jig_check.Unmeasurable, OSError, KeyError):
        return {"vi_tri": {}, "sha": sha}
    own = jig_check.K.GO.get(t) or jig_check.K.WEB.get(t) or ""
    base = to_chuc.url("gitlab").rstrip("/")
    path = du_an.gitlab(repo) if repo in du_an.SERVICES else ""
    names = {var_name(v) for g in MATRIX_FIX + MATRIX_REVIEW for v in ((k.get("dich") or {}).get(repo) or {}).get(g) or []}
    out = {}
    for n in sorted(names):
        for place in find(t, n):
            rel, _, line = place.rpartition(":")
            rel = rel[len(own) + 1:] if rel.startswith(own + "/") else rel[len("srcroot/"):] if rel.startswith("srcroot/shared/") else rel
            url = f"{base}/{path}/-/blob/{sha}/{rel}#L{line}" if base and path else ""
            out.setdefault(n, []).append({"tep": rel, "dong": int(line) if line.isdigit() else 0, "url": url})
    return {"vi_tri": out, "sha": sha}


def byte_rules() -> dict:
    """Luật độ dài viết trong mã (kiem_env.VALUE «≥ n bytes»): tên field → (số byte tối thiểu, câu luật). Fill chặn lưu value ngắn hơn."""
    import kiem_env
    if (du_an.khuon() or {}).get("kieu") != "cfm":  # FR-143: luật độ dài là của mã ClassForMe, không áp cho Project khác
        return {}
    return {k: (int(m.group(1)), d) for k, (_, d) in kiem_env.VALUE.items() if (m := re.match(r"≥ (\d+) bytes", d))}


# FR-98: Ignore with reason. Luật bỏ qua ghi trong repo devops (config.ROOT/.jig/ignore.json, tên theo góp ý persona 3b; JSON vì Jig không có trình đọc YAML):
# mỗi dòng {bien, service, env, ly_do, nguoi, ngay}. Phát hiện đã bỏ qua rời nhóm của nó sang `bo_qua` (kèm lý do), không tính vào ô ❌ của ma trận
# hay số phải sửa. Chỉ tên biến, không value. Fill secrets vẫn đọc kết quả gốc (fill_compare), bỏ qua không làm mất gợi ý điền.
RULE_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_.-]{0,127}$")


def rules_file() -> Path:
    return config.ROOT / ".jig" / "ignore.json"


def ignore_rules() -> list[dict]:
    try:
        k = json.loads(rules_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return [r for r in (k.get("bo_qua") if isinstance(k, dict) else []) or [] if isinstance(r, dict) and r.get("bien")]


def ignore_add(d: dict) -> dict:
    name, svc, env, why = (str(d.get(x) or "").strip() for x in ("bien", "service", "env", "ly_do"))
    if not RULE_NAME.match(name) or not RULE_NAME.match(svc) or env not in config.SM_ENV:
        return {"loi": "Invalid finding."}
    if not du_an.current().get("doi_chieu"):  # luật bỏ qua nằm chung một tệp với jig check; chỉ Project có Compare with code mới có phát hiện để bỏ qua
        return {"loi": "Compare with code is off for this project. Scan its code in Setup › Project first."}
    if len(why) < 3:
        return {"loi": "Write why this finding can be ignored.", "giu": True}
    row = {"bien": name, "service": svc, "env": env, "ly_do": why[:300], "nguoi": getpass.getuser(), "ngay": time.strftime("%Y-%m-%d")}
    f = rules_file()
    with state_lock:
        rules = [r for r in ignore_rules() if (r["bien"], r.get("service"), r.get("env")) != (name, svc, env)] + [row]
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps({"bo_qua": rules}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        tmp.replace(f)
    activity.log_action("ignore", "ok", env=env, repo=svc, doi_tuong=name, ghi_chu=why[:200])
    return {"ok": True, "ket_qua": f"Ignored {name} for {svc} on {env.upper()}. Written to {f.name} in the devops repo; commit it to share."}


def apply_ignore(k: dict | None, env: str) -> dict | None:
    """Bản sao kết quả so đã rút các phát hiện bị bỏ qua sang dich[repo]['bo_qua']. Cùng hàm với `jig check` (FR-97): jig_check.apply_rules."""
    import jig_check  # tệp gốc của Jig, cạnh devops_cau.py; nạp muộn như sm

    return jig_check.apply_rules(k, env, ignore_rules(), MATRIX_FIX + MATRIX_REVIEW)

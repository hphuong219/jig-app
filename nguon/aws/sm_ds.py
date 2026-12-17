"""Phía cầu của nguon/aws/sm_boto.py (PRD Jig Midnight FR-202, FR-204): chạy lệnh boto3 trong venv của bộ tool, đọc JSON chỉ có tên.

Hàm công khai: list_secrets(profile, region, project, envs, services) → {"own": [...], "hidden": n} hay {"loi", "dang_nhap"?};
get_values(profile, region, names, out) → (rc, câu lỗi, [tên AWS từ chối]). Value chỉ đi từ AWS vào tệp `out`, không qua cầu hay trang.
plan_upload(profile, file, keys, skill) → (rc, log): dry-run Push qua `so` (AC-699), plan ở plans/upload_plan.json như skill.
probe(items, envs) → {"env": {env: [profile]}, "sts": [(profile, arn, account)]} hay {"loi"}: AC-516, một tiến trình `sm_boto probe` cho mọi env, mọi profile.

AC-383 (FR-238, C-PROD-2 theo secret): mỗi secret của list có `doc` (đọc được / AWS từ chối / chưa biết). Quyền ghi:
- permissions(profile, region, arns, role_arn) → {arn: {"ghi", "ly_do"}}: lệnh `quyen` (iam simulate-principal-policy, không PutSecretValue),
  nhớ QUYEN_TTL giây theo (profile, role_arn); peek(...) chỉ đọc bản nhớ (None khi chưa có / hết hạn / thiếu ARN).
- learn(profile, name, act, val, why): AccessDenied thật (Fetch rc=5, Push «[LỖI] … not authorized») hay Push thành công ghi đè ngay, theo tên secret;
  learned(profile) → {tên: {"doc"?, "ghi"?, "ly_do"}}; forget(profile=None): bỏ cả hai (Refresh của trang).

AC-702 (FR-316, B-5): list_secrets nhớ {arn: (stamp, keys)} theo profile (_ten_khoa; chỉ ARN, mốc đổi, tên key — không value, không doc) và gửi
cho `sm_boto list --nho -` qua stdin: secret có mốc đổi khớp không GetSecretValue lại (trả doc None). Secret bị từ chối (keys None) không nhớ.
forget(profile) bỏ cả bản nhớ này (Refresh); lượt list bắt đầu trước forget không ghi lại (thế hệ _quyen_the_he của AC-700)."""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

import cai_dat

from cau import config, owner

BOTO_PY = os.environ.get("CAU_AWS_BOTO_PY") or str(Path(__file__).resolve().parent / "sm_boto.py")
SIGNED_OUT = "AWS sign-in has expired for this profile. Sign in again."
QUYEN_TTL = 600  # giây: kết quả simulate theo (profile, role) — PRD bỏ phiên PROD, AC-383
_quyen: dict[str, dict] = {}  # AC-383: profile -> {"role", "luc", "ghi": {arn: {...}}, "hoc": {tên: {...}}}; chỉ tên, ARN, cờ, lý do
_quyen_khoa = threading.Lock()
_quyen_chay: set[str] = set()  # AC-383: profile đang chạy `quyen` ở nền (trang hỏi lại /sm/ds mỗi 1,5 giây: không chạy chồng)
# AC-700 (E-S8): lượt `quyen` đang chạy theo (profile, role) → (thế hệ lúc bắt đầu, Event, kết quả hay ngoại lệ, ARN); người đến sau cùng khoá, cùng thế hệ,
# ARN nằm trong lượt đó thì chờ Event (không giữ _quyen_khoa lúc chờ, D-129). Thế hệ theo profile (khoá None: forget() cả Mac) tăng ở forget().
_quyen_bay: dict[tuple[str, str], tuple[tuple[int, int], threading.Event, dict, frozenset]] = {}
_quyen_the_he: dict[str | None, int] = {}
TEN_TRAN, TEN_PROFILE = 4000, 32  # AC-702: trần mục mỗi profile (bỏ mục cũ nhất), trần số profile (bỏ cả profile cũ nhất)
_ten_khoa: dict[str, dict[str, tuple[str, list[str]]]] = {}  # AC-702: profile -> {arn: (stamp, keys)}; không value, không doc
_ten_khoa_lock = threading.Lock()


def _run(*args: str, limit: int = 120, stdin: str | None = None) -> tuple[int, str, str]:
    cai_dat.wait_install(limit)
    py = config.ROOT / ".venv/bin/python"
    try:
        r = subprocess.run([str(py) if py.exists() else sys.executable, BOTO_PY, *args], capture_output=True, text=True, timeout=limit, input=stdin,
                           cwd=str(config.ROOT), env=owner.child_env(PATH=config.PATH_ENV))
    except subprocess.TimeoutExpired:
        return 124, "", f"Not finished after {limit} s."
    return r.returncode, r.stdout, r.stderr


def _fail(rc: int, err: str) -> dict:
    if rc == 3:
        return {"loi": SIGNED_OUT, "dang_nhap": True}
    if "install boto3" in err:
        return {"loi": "AWS tools are not installed. Open Setup."}
    if rc == 124:
        return {"loi": "AWS did not answer in time. Try again."}
    return {"loi": "Could not read secrets from AWS. Check the profile and try again."}


def list_secrets(profile: str, region: str, project: str, envs: list[str], services: list[str], by_repo: bool = False) -> dict:
    with _quyen_khoa:
        g0 = _gen(profile)  # AC-702: thế hệ lúc bắt đầu; forget() giữa lượt thì không ghi bản nhớ
    with _ten_khoa_lock:
        nho = {a: [st, ks] for a, (st, ks) in _ten_khoa.get(profile, {}).items()}
    rc, out, err = _run("list", "--profile", profile, "--region", region or "ap-southeast-1", "--project", project, "--envs", ",".join(envs), "--services", ",".join(services),
                        *(["--theo-repo"] if by_repo else []), "--nho", "-", stdin=json.dumps(nho))
    if rc:
        return _fail(rc, err)
    try:
        d = json.loads(out)
    except ValueError:
        return {"loi": "Could not read secrets from AWS. Check the profile and try again."}
    own = [x for x in d.get("own") or [] if isinstance(x, dict) and isinstance(x.get("name"), str)]
    moi = {}
    for x in own:  # AC-702: nhớ chỉ secret có ARN, mốc đổi và keys là list (bị từ chối hay lỗi thì không)
        st, ks, arn = x.get("stamp"), x.get("keys"), x.get("arn")
        if isinstance(st, str) and st and isinstance(arn, str) and arn and isinstance(ks, list):
            moi[arn] = (st, [str(k) for k in ks])
    _remember(profile, moi, g0)
    for x in own:  # chỉ giữ trường đã biết: tên, không value
        for k in list(x):
            if k not in ("name", "env", "svc", "arn", "changed", "keys", "doc"):
                del x[k]
        x["keys"] = [str(k) for k in x["keys"]] if isinstance(x.get("keys"), list) else None
        x["doc"] = x.get("doc") if isinstance(x.get("doc"), bool) else None  # AC-383
    return {"own": own, "hidden": int(d.get("hidden") or 0)}


def _remember(profile: str, moi: dict, g0: tuple[int, int]) -> None:
    """AC-702: ghi bản nhớ tên key của profile (mục mới nhất ở cuối, quá TEN_TRAN bỏ mục đầu; quá TEN_PROFILE bỏ profile ít dùng nhất)."""
    if not moi:
        return
    with _ten_khoa_lock:
        with _quyen_khoa:
            if _gen(profile) != g0:  # Refresh giữa lượt: kết quả chỉ về người đã hỏi
                return
        m = _ten_khoa.pop(profile, {})
        for a, v in moi.items():
            m.pop(a, None)
            m[a] = v
        while len(m) > TEN_TRAN:
            del m[next(iter(m))]
        _ten_khoa[profile] = m
        while len(_ten_khoa) > TEN_PROFILE:
            del _ten_khoa[next(iter(_ten_khoa))]


def get_values(profile: str, region: str, names: list[str], out: Path) -> tuple[int, str, list[str]]:
    args = ["get", "--profile", profile, "--region", region or "ap-southeast-1", "--out", str(out)]
    for n in names:
        args += ["--name", n]
    rc, so, err = _run(*args)
    if rc == 5:  # AC-383: AWS từ chối đọc một số tên; sm_boto không ghi tệp
        try:
            denied = [str(n) for n in json.loads(so).get("tu_choi") or [] if n in names]
        except (ValueError, AttributeError):
            denied = []
        return 5, "Your role cannot read " + (", ".join(denied) or "some of these secrets") + " (AccessDenied).", denied
    return rc, ("" if rc == 0 else _fail(rc, err)["loi"]), []


def probe(items: list[dict], envs: list[str]) -> dict:
    """AC-516 (FR-276): env của mọi profile SSO (items: {"id", "region"}) trong một lần `sm_boto probe`, trần 240 s như client.run_sm (locate cũ).
    env: profile có secret của env (st ok, n > 0), như RESULT=FOUND của `locate`; sts: profile có sts thành công (để sso.remember).
    Hỏng (quá giờ, thiếu boto3, lỗi, JSON hỏng) → {"loi": câu đã che account id}; người gọi giữ aws.measured cũ."""
    ids = [str(x.get("id") or "") for x in items if x.get("id")]
    if not ids or not envs:
        return {"env": {e: [] for e in envs}, "sts": []}
    args = ["probe", "--envs", ",".join(envs)]
    for x in items:
        if x.get("id"):
            args += ["--profile", str(x["id"]), "--region", str(x.get("region") or "")]
    rc, out, err = _run(*args, limit=240)
    d = None
    if rc == 0:
        try:
            d = json.loads(out).get("p")
        except (ValueError, AttributeError):
            d = None
    if not isinstance(d, dict):
        if rc in (3, 124) or "install boto3" in err:
            why = _fail(rc, err)["loi"]
        else:
            lines = [x.strip() for x in (err or "").splitlines() if x.strip()]
            why = lines[-1] if rc and lines else f"Could not check AWS profiles (exit {rc})."
        return {"loi": re.sub(r"\b\d{12}\b", "…", why)[:200]}
    env: dict[str, list[str]] = {e: [] for e in envs}
    seen = []
    for p in sorted(set(ids)):
        x = d.get(p)
        if not isinstance(x, dict) or x.get("st") != "ok":
            continue
        n = x.get("envs") if isinstance(x.get("envs"), dict) else {}
        for e in envs:
            if isinstance(n.get(e), int) and n[e] > 0:
                env[e].append(p)
        if isinstance(x.get("arn"), str) and x["arn"]:
            seen.append((p, x["arn"], str(x.get("account") or "")))
    return {"env": env, "sts": seen}


def plan_upload(profile: str, file: str, keys: list[str] | None, skill: str) -> tuple[int, str]:
    """AC-699 (FR-316): dry-run Push bằng `sm_boto so` (đọc AWS song song, hàm của skill ghim `skill`), thay `upload` tuần tự của skill.
    Cùng trần 240 s và cùng cách dọn log như client.run_sm; plan ghi plans/upload_plan.json như skill (người gọi giữ sm.plan_file)."""
    rc, out, err = _run("so", "--skill", skill, "--profile", profile, "--file", file, *(("--keys", ",".join(keys)) if keys else ()), limit=240)
    log = out + err
    if "install boto3" in log:
        return rc, "AWS tools are not installed. Open Setup.\n"
    return rc, cai_dat.trim_guide(log, "Not signed in to AWS for this. Open Setup.")


def _entry(profile: str, role_arn: str) -> dict:
    """Bản nhớ quyền của profile; role đổi (đăng nhập role khác) thì bỏ cả kết quả simulate lẫn điều đã học. Gọi khi giữ _quyen_khoa."""
    e = _quyen.get(profile)
    if e is None or (role_arn and e["role"] and e["role"] != role_arn):
        e = _quyen[profile] = {"role": role_arn, "luc": 0.0, "ghi": {}, "hoc": {}}
    elif role_arn and not e["role"]:
        e["role"] = role_arn
    return e


def peek(profile: str, role_arn: str, arns: list[str]) -> dict | None:
    """Quyền ghi đã nhớ (≤ QUYEN_TTL giây, cùng role, đủ mọi ARN); không chạy lệnh nào."""
    with _quyen_khoa:
        e = _quyen.get(profile)
        if not e or (role_arn and e["role"] != role_arn) or time.time() - e["luc"] > QUYEN_TTL or not set(arns) <= set(e["ghi"]):
            return None
        return {a: dict(e["ghi"][a]) for a in arns}


def _gen(profile: str) -> tuple[int, int]:
    """AC-700: thế hệ bản nhớ quyền của profile (forget cả Mac, forget profile). Gọi khi giữ _quyen_khoa."""
    return _quyen_the_he.get(None, 0), _quyen_the_he.get(profile, 0)


def permissions(profile: str, region: str, arns: list[str], role_arn: str = "") -> dict:
    """{arn: {"ghi": True|False|None, "ly_do"}}: bản nhớ, không có thì một lượt `quyen`. Lỗi lệnh (SSO, quá giờ) → ghi None, không nhớ.
    AC-700: một lượt mỗi (profile, role) tại một lúc; người đến sau nhận đúng kết quả (hay ngoại lệ) của lượt đó. Sau forget() không gộp vào lượt cũ,
    lượt cũ không ghi bản nhớ (E-S8)."""
    arns = sorted({a for a in arns if a})
    if not arns:
        return {}
    seen = peek(profile, role_arn, arns)
    if seen is not None:
        return seen
    k = (profile, role_arn)
    with _quyen_khoa:
        g0, bay = _gen(profile), _quyen_bay.get(k)
        if bay and bay[0] == g0 and set(arns) <= bay[3]:
            ev, hold = bay[1], bay[2]
            chu = False
        else:
            ev, hold, chu = threading.Event(), {}, True
            if not bay or bay[0] != g0:
                _quyen_bay[k] = (g0, ev, hold, frozenset(arns))
    if not chu:
        ev.wait()
        if "loi" in hold:
            raise hold["loi"]
        return {a: dict(hold["kq"][a]) for a in arns}
    try:
        hold["kq"] = _check(profile, region, arns, role_arn, g0)
        return {a: dict(v) for a, v in hold["kq"].items()}
    except BaseException as e:
        hold["loi"] = e
        raise
    finally:
        with _quyen_khoa:
            if k in _quyen_bay and _quyen_bay[k][1] is ev:
                del _quyen_bay[k]
        ev.set()


def _check(profile: str, region: str, arns: list[str], role_arn: str, g0: tuple[int, int]) -> dict:
    """Một lượt `quyen` (simulate, không PutSecretValue); ghi bản nhớ chỉ khi chưa forget() từ lúc bắt đầu (g0)."""
    args = ["quyen", "--profile", profile, "--region", region or "ap-southeast-1"]
    for a in arns:
        args += ["--arn", a]
    rc, so, err = _run(*args, limit=60)
    try:
        d = json.loads(so) if rc == 0 else {}
    except ValueError:
        d = {}
    got = d.get("quyen") if isinstance(d.get("quyen"), dict) else None
    if got is None:
        why = "Permission not checked: " + _fail(rc, err)["loi"] if rc else "Permission not checked."
        return {a: {"ghi": None, "ly_do": why} for a in arns}
    res = {}
    for a in arns:
        x = got.get(a) if isinstance(got.get(a), dict) else {}
        g = x.get("ghi") if isinstance(x.get("ghi"), bool) else None
        res[a] = {"ghi": g, "ly_do": str(x.get("ly_do") or ("" if g else "Permission not checked."))[:300]}
    with _quyen_khoa:
        if _gen(profile) == g0:  # AC-700: Refresh giữa lượt thì kết quả chỉ về người đã hỏi, không vào bản nhớ
            e = _entry(profile, role_arn)  # khoá theo danh tính người gọi đưa (sts của AC-355), không theo ARN IAM lệnh in ra
            e["ghi"].update(res)
            e["luc"] = time.time()
    return res


def check_later(profile: str, region: str, arns: list[str], role_arn: str = "") -> None:
    """permissions() ở luồng nền (owner.spawn); một lượt mỗi profile tại một lúc."""
    with _quyen_khoa:
        if profile in _quyen_chay:
            return
        _quyen_chay.add(profile)

    def go():
        try:
            permissions(profile, region, arns, role_arn)
        finally:
            with _quyen_khoa:
                _quyen_chay.discard(profile)
    owner.spawn(go)


def learn(profile: str, name: str, act: str, val: bool, why: str = "") -> None:
    """AWS vừa trả lời thật cho một secret (act «doc» hay «ghi»): ghi đè điều simulate hay list đã nói, tới khi forget/đổi role."""
    if act not in ("doc", "ghi") or not name:
        return
    with _quyen_khoa:
        h = _entry(profile, "")["hoc"].setdefault(name, {})
        h[act] = bool(val)
        h["ly_do_" + act] = "" if val else str(why or "")[:300]


def learned(profile: str) -> dict:
    with _quyen_khoa:
        e = _quyen.get(profile)
        return {n: dict(v) for n, v in (e["hoc"] if e else {}).items()}


def forget(profile: str | None = None) -> None:
    with _quyen_khoa:
        _quyen_the_he[profile] = _quyen_the_he.get(profile, 0) + 1  # AC-700: lượt `quyen` đang chạy không ghi, request sau không gộp vào nó
        if profile is None:
            _quyen.clear()
        else:
            _quyen.pop(profile, None)
    with _ten_khoa_lock:  # AC-702: Refresh đọc lại tên key và doc
        if profile is None:
            _ten_khoa.clear()
        else:
            _ten_khoa.pop(profile, None)

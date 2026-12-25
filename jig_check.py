#!/usr/bin/env python3
"""jig_check.py — `jig check` (FR-97): so env của service CFM với mã, chạy ngoài app (Mac hoặc agent Jenkins Linux). Chỉ cần python3 stdlib.

    jig check --env uat [--secrets aws_secrets_uat.json] [--ref sit=aws_secrets_sit.json] [--json] [--gitlab-mr] [repo]

  · repo: gốc classforme-viper (có srcroot/) hoặc repo tách của MỘT service (mang shared/ riêng); mặc định thư mục hiện tại.
    Repo tách: tên service lấy từ --service, rồi JIG_SERVICE, rồi tên remote origin, rồi tên thư mục.
  · --secrets: tệp aws-sm (`[{secret_key, secret_value}]`) hoặc thư mục `<service>.env`. Mặc định: JIG_SECRETS, rồi
    ./aws_secrets_<env>.json, rồi $DEVOPS_TOOL_HOME/resources/classforme/<env>/aws_secrets_<env>.json.
  · --ref: env tham chiếu (lặp được). Mặc định như app: aws_secrets_<e>.json cạnh tệp secret (../<e>/), trừ env đang kiểm và prod.
  · --ignore: luật bỏ qua của FR-98. Mặc định $DEVOPS_TOOL_HOME/.jig/ignore.json, rồi <repo>/.jig/ignore.json. Đã bỏ qua thì không chặn.
  · --gitlab-mr: FR-99, sửa hoặc thêm đúng một bình luận trên MR (xem jig_mr.py).

Cùng lõi với Compare with code của app: doi_chieu_env.py gọi scan_sources() và compare() ở đây, kiem_env.py quét và so.
Không bao giờ in value: kiem_env.HIDDEN_VALUE bật, value trong tệp secret chỉ dùng để biết «có đặt hay không» và kiểm khuôn.

Thoát: 0 không có phát hiện mức chan · 1 có · 2 không đo được (thiếu tệp secret, repo không có mã, không nhận ra service…).

Mã phát hiện (giữ nguyên giữa các bản; nhóm là khoá của kiem_env.check, nhãn như Compare with code):
  mã                        mức        nhóm                  nghĩa
  ENV-THIEU-BAT-BUOC        chan       bat_buoc_thieu        mã bắt buộc biến này (MustEnv, rỗng thì dừng, cờ bật) mà env không đặt
  ENV-GIA-TRI-SAI           chan       gia_tri_sai           value sai kiểu/khuôn mã đòi (bool, duration, số, khuôn riêng)
  ENV-MAC-DINH-LOCAL        chan       mac_dinh_local        env không đặt, mặc định trong mã chỉ đúng ở local (localhost…)
  ENV-THIEU-KEY             chan       vang_key              tệp secret không có key nào của service
  ENV-CHEO-LECH             chan       kiem_cheo (❌)        lệch giữa các service cùng env (cờ di trú, stream, token nội bộ…)
  ENV-THIEU-SO-THAM-CHIEU   canh_bao   thieu_so_tham_chieu   env tham chiếu có, env này không
  ENV-KHONG-MAC-DINH        canh_bao   khong_mac_dinh        mã đọc, không có mặc định, env không đặt
  ENV-NGOAI-BAT-BUOC        canh_bao   ngoai_bat_buoc        bắt buộc (cờ bật) nhưng cấp từ nguồn ngoài, phải soi manifest
  ENV-BI-MAT-RONG           canh_bao   bi_mat_rong           biến bí mật có key mà rỗng
  ENV-NHAM-MOI-TRUONG       canh_bao   nham_moi_truong       value trỏ sang env khác
  ENV-CO-DIEU-KIEN          canh_bao   co_dieu_kien          bắt buộc khi cờ/nhánh khác bật
  ENV-CHEO-CAN-XEM          canh_bao   kiem_cheo (⚠)        kiểm chéo cần xem lại
  ENV-MAC-DINH              thong_tin  mac_dinh              không đặt, mã có mặc định
  ENV-NGUON-NGOAI           thong_tin  nguon_ngoai           cấp từ nguồn ngoài, không kiểm
  ENV-THUA                  thong_tin  thua                  env có, mã không đọc
  ENV-KHONG-CO-MA           thong_tin  khong_co_ma           key trong tệp secret không thuộc service nào đã quét (chỉ khi quét cả gốc)
  ENV-DA-BO-QUA             thong_tin  bo_qua                đã bỏ qua có lý do (FR-98), không tính vào mức chặn
"""
from __future__ import annotations

import argparse
import contextlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kiem_env as K  # noqa: E402

# 12 repo CFM, cùng danh sách với du_an.CFM_GROUP (tests/jig_check.py giữ hai bên khớp). Không import du_an: nó kéo cấu hình của app.
REPOS = ("bff-marketplace", "bff-portal", "conversation", "file-asset", "governance-trust", "identity-account",
         "int-data-sync", "notification", "order-fulfilment", "storefront-catalog", "admin-console-web", "marketplace-web")
CODE_EXTS = {".go", ".ts", ".tsx", ".js", ".mjs", ".cjs"}
GROUPS = (  # (nhóm kiem_env, mã, mức, nhãn) — nhãn theo NHOM_DC của trang Secrets 1.22 (gỡ ở AC-392); màn Midnight dùng GROUP_TEXT của man/secret/trang/sm.js
    ("bat_buoc_thieu", "ENV-THIEU-BAT-BUOC", "chan", "Required but missing"),
    ("gia_tri_sai", "ENV-GIA-TRI-SAI", "chan", "Invalid value"),
    ("mac_dinh_local", "ENV-MAC-DINH-LOCAL", "chan", "Code default only works locally"),
    ("thieu_so_tham_chieu", "ENV-THIEU-SO-THAM-CHIEU", "canh_bao", "Set in another environment, not here"),
    ("khong_mac_dinh", "ENV-KHONG-MAC-DINH", "canh_bao", "Not set, code has no default"),
    ("ngoai_bat_buoc", "ENV-NGOAI-BAT-BUOC", "canh_bao", "Required, supplied externally"),
    ("bi_mat_rong", "ENV-BI-MAT-RONG", "canh_bao", "Empty secret"),
    ("nham_moi_truong", "ENV-NHAM-MOI-TRUONG", "canh_bao", "Points to another environment"),
    ("co_dieu_kien", "ENV-CO-DIEU-KIEN", "canh_bao", "Conditionally required"),
    ("mac_dinh", "ENV-MAC-DINH", "thong_tin", "Has a default in code"),
    ("nguon_ngoai", "ENV-NGUON-NGOAI", "thong_tin", "Supplied externally"),
    ("thua", "ENV-THUA", "thong_tin", "Jig does not see the code reading it"),
)
EXTRA_CODES = {"vang_key": ("ENV-THIEU-KEY", "chan", "No key in the secret file"),
               "cheo_lech": ("ENV-CHEO-LECH", "chan", "Cross-service mismatch"),
               "cheo_xem": ("ENV-CHEO-CAN-XEM", "canh_bao", "Cross-service check to review"),
               "khong_co_ma": ("ENV-KHONG-CO-MA", "thong_tin", "In the secret but not in the scanned services"),
               "bo_qua": ("ENV-DA-BO-QUA", "thong_tin", "Ignored with a reason")}
LEVELS = ("chan", "canh_bao", "thong_tin")
NAME_IN_LINE = re.compile(r'"([A-Z][A-Z0-9_]{2,})"|\benv\.([A-Z_][A-Z0-9_]*)|env\[\s*[\'"]([A-Z_][A-Z0-9_]*)[\'"]')


class Unmeasurable(Exception):
    """Không đo được: thoát 2."""


# ---- lõi dùng chung với doi_chieu_env.py (Compare with code) ----

def target_of(repo: str) -> str:
    return K.LEAF.get(repo, repo)


def repo_of(target: str) -> str:
    return next((r for r, t in K.LEAF.items() if t == target), target)


def layout_path(target: str, part: tuple) -> Path:
    """Chỗ một tệp của repo tách nằm trong khuôn srcroot/: shared/ của service Go về srcroot/shared, còn lại về thư mục của service."""
    if part[0] == "shared" and target in K.GO:
        return Path("srcroot", *part)
    return Path(K.GO.get(target) or K.WEB[target], *part)


def scan_sources(dirs: list) -> tuple:
    """[(target, thư mục đã đặt theo khuôn srcroot/)] → (code, merge) như kiem_env cần: mỗi repo quét riêng, shared/ của repo nào tính cho repo đó."""
    K.HIDDEN_VALUE = True
    code = {}
    merge = SimpleNamespace(condition={}, by_flag={}, default={}, kind={}, implicit={}, stream_tg=set(), has={}, stream={})
    for t, d in dirs:
        q = K.Scan(d)
        code[t] = q.go(t) if t in K.GO else q.web(t)
        for name in ("condition", "by_flag", "default", "kind", "implicit", "has", "stream"):
            getattr(merge, name).update(getattr(q, name))
        merge.stream_tg |= q.stream_tg
    return code, merge


def compare(env_name: str, env: dict, reference: dict, code: dict, merge) -> tuple:
    """kiem_env.check im lặng, value ẩn. Trả (kết quả theo target, kiểm chéo, target vắng key)."""
    K.HIDDEN_VALUE = True
    with contextlib.redirect_stdout(io.StringIO()):
        res, _ = K.check(env_name, env, reference, code, set(), set(K.EXTERNAL_SOURCE.split(",")), merge)
    return res, res.pop("_kiem_cheo"), res.pop("_vang_key")


def apply_rules(k: dict | None, env: str, rules: list, groups: tuple) -> dict | None:
    """FR-98: bản sao kết quả so đã rút phát hiện bị bỏ qua (đúng biến, service, env) sang dich[repo]['bo_qua']. cau/matrix.py cũng gọi hàm này."""
    rules = {(r["bien"], r.get("service")): r for r in rules if r.get("env") == env}
    if not k or not rules or not isinstance(k.get("dich"), dict):
        return k
    k = {**k, "dich": {r: dict(x) for r, x in k["dich"].items()}}
    for repo, x in k["dich"].items():
        moved = []
        for g in groups:
            keep = []
            for item in x.get(g) or []:
                name = str(item).split(" ")[0]
                r = rules.get((name, repo))
                if r:
                    moved.append({"bien": name, "nhom": g, "ly_do": r["ly_do"], "nguoi": r.get("nguoi", ""), "ngay": r.get("ngay", "")})
                else:
                    keep.append(item)
            if g in x:
                x[g] = keep
        if moved:
            x["bo_qua"] = moved
    return k


def read_rules(path: Path | None) -> list:
    if not path:
        return []
    try:
        k = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        raise Unmeasurable(f"Could not read the ignore file {path}: {e}") from None
    return [r for r in (k.get("bo_qua") if isinstance(k, dict) else []) or [] if isinstance(r, dict) and r.get("bien")]


# ---- repo cục bộ ----

class Source:
    """Mã của một lần chạy, đã đặt theo khuôn srcroot/. `origin` đổi đường trong khuôn về đường trong repo người dùng đưa."""

    def __init__(self, repo: Path, service: str | None):
        self.repo, self.tmp, self.origin = repo, None, {}
        if (repo / "srcroot").is_dir():
            self.root, self.full = repo, not service
            wanted = [target_of(s) for s in service.split(",")] if service else list(K.GO) + list(K.WEB)
            unknown = [t for t in wanted if t not in K.GO and t not in K.WEB]
            if unknown:
                raise Unmeasurable("Unknown service: " + ", ".join(unknown))
            self.targets = [t for t in wanted if (repo / (K.GO.get(t) or K.WEB[t])).is_dir()]
        else:
            name = service or os.environ.get("JIG_SERVICE") or remote_name(repo) or repo.name
            t = target_of(name)
            if t not in K.GO and t not in K.WEB:
                raise Unmeasurable(f"Cannot tell which service {repo} is (got '{name}'). Pass --service, one of: " + ", ".join(REPOS))
            self.tmp = Path(tempfile.mkdtemp(prefix="jig-check-"))
            self.root, self.full, self.targets = self.tmp, False, [t]
            self.place_split(repo, t, self.tmp)
        if not self.targets:
            raise Unmeasurable(f"No service code found in {repo}")

    def place_split(self, src: Path, t: str, dest: Path) -> None:
        for d, subdirs, files in os.walk(src):
            subdirs[:] = [s for s in subdirs if s not in (".git", "node_modules")]
            for f in files:
                p = Path(d, f)
                part = p.relative_to(src).parts
                if p.suffix not in CODE_EXTS or not p.is_file():
                    continue
                rel = layout_path(t, part)
                (dest / rel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(p, dest / rel)
                self.origin[str(rel)] = str(Path(*part))
        (dest / "srcroot").mkdir(parents=True, exist_ok=True)

    def dirs(self) -> list:
        return [(t, self.root) for t in self.targets]

    def close(self) -> None:
        if self.tmp:
            shutil.rmtree(self.tmp, ignore_errors=True)

    def locator(self):
        """Tên biến → [tệp:dòng] trong mã của từng target (thư mục của target trước, rồi shared/). Đường là đường trong repo người dùng."""
        index = {}
        for t in self.targets:
            own = self.root / (K.GO.get(t) or K.WEB[t])
            places = [own] + ([self.root / "srcroot/shared"] if t in K.GO else [])
            found = {}
            for base in places:
                if not base.is_dir():
                    continue
                for f in sorted(base.rglob("*")):
                    if f.suffix not in CODE_EXTS or not f.is_file() or K.skip(f):
                        continue
                    rel = str(f.relative_to(self.root))
                    shown = self.origin.get(rel, rel)
                    for n, line in enumerate(f.read_text(errors="ignore").splitlines(), 1):
                        if line.lstrip().startswith(("//", "*")):
                            continue
                        for m in NAME_IN_LINE.finditer(line):
                            found.setdefault(next(g for g in m.groups() if g), []).append(f"{shown}:{n}")
            index[t] = found
        return lambda t, name: (index.get(t) or {}).get(name, [])[:3]


def remote_name(repo: Path) -> str:
    try:
        u = subprocess.run(["git", "-C", str(repo), "remote", "get-url", "origin"], capture_output=True, text=True, timeout=10).stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return re.sub(r"\.git$", "", u.rstrip("/").split("/")[-1].split(":")[-1]) if u else ""


def head_sha(repo: Path) -> str:
    try:
        return subprocess.run(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"], capture_output=True, text=True, timeout=10).stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return ""


def find_secrets(env: str, given: str | None) -> Path:
    home = Path(os.environ.get("DEVOPS_TOOL_HOME") or "~/Library/Application Support/Jig/devops").expanduser()
    trial = [given] if given else [os.environ.get("JIG_SECRETS"), f"aws_secrets_{env}.json", str(home / "resources/classforme" / env / f"aws_secrets_{env}.json")]
    for p in (Path(x).expanduser() for x in trial if x):
        if p.exists():
            return p
    raise Unmeasurable(f"No secret file for {env}. Pass --secrets (tried: " + ", ".join(x for x in trial if x) + ")")


def find_references(env: str, secrets: Path, given: list) -> dict:
    if given:
        out = {}
        for x in given:
            name, _, src = x.partition("=")
            if not src or not Path(src).expanduser().exists():
                raise Unmeasurable(f"--ref must be ENV=FILE with an existing file: {x}")
            out[name] = Path(src).expanduser()
        return out
    base = secrets.parent.parent if secrets.is_file() else None  # khuôn của app: resources/<tag>/<env>/aws_secrets_<env>.json
    return {e: p for e in K.ENVIRONMENT if e not in (env, "prod") and base and (p := base / e / f"aws_secrets_{e}.json").is_file()}


def find_ignore(given: str | None, repo: Path) -> Path | None:
    if given:
        return Path(given).expanduser()
    home = os.environ.get("DEVOPS_TOOL_HOME")
    for p in ([Path(home).expanduser() / ".jig/ignore.json"] if home else []) + [repo / ".jig/ignore.json"]:
        if p.is_file():
            return p
    return None


def load_env(path: Path) -> dict:
    try:
        return K.read_env(path)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        raise Unmeasurable(f"Could not read {path.name}: {type(e).__name__}") from None


# ---- phát hiện ----

def detail(rest: str) -> str:
    """Phần sau tên biến của một dòng kiem_env («(default '…')», «— not a bool»), bỏ ngoặc bao ngoài."""
    rest = rest.strip(" —")
    return rest[1:-1] if rest.startswith("(") and rest.endswith(")") and rest.count("(") == 1 else rest

def findings(k: dict, locate) -> list:
    """Kết quả so (khuôn của doi_chieu_env: dich theo repo, vang_key, kiem_cheo, khong_co_ma) → danh sách phát hiện có mã, mức, tệp:dòng."""
    out = []
    for repo in sorted(k["dich"]):
        x = k["dich"][repo]
        for g, ma, muc, label in GROUPS:
            for item in x.get(g) or []:
                name = str(item).split(" ")[0]
                out.append({"ma": ma, "muc": muc, "service": repo, "bien": name, "nhom": g, "chu": label,
                            "chi_tiet": detail(str(item)[len(name):]), "vi_tri": locate(target_of(repo), name)})
        for b in x.get("bo_qua") or []:
            ma, muc, label = EXTRA_CODES["bo_qua"]
            out.append({"ma": ma, "muc": muc, "service": repo, "bien": b["bien"], "nhom": b["nhom"], "chu": label,
                        "chi_tiet": f"{b['ly_do']} ({b.get('nguoi', '')}, {b.get('ngay', '')})", "vi_tri": locate(target_of(repo), b["bien"])})
    for repo in k.get("vang_key") or []:
        ma, muc, label = EXTRA_CODES["vang_key"]
        out.append({"ma": ma, "muc": muc, "service": repo, "bien": "", "nhom": "vang_key", "chu": label, "chi_tiet": "", "vi_tri": []})
    for line in k.get("kiem_cheo") or []:
        ma, muc, label = EXTRA_CODES["cheo_lech" if line.startswith("❌") else "cheo_xem"]
        m = re.search(r"\b([A-Z][A-Z0-9_]{2,})\b", line)
        out.append({"ma": ma, "muc": muc, "service": "", "bien": m.group(1) if m else "", "nhom": "kiem_cheo", "chu": label, "chi_tiet": line[2:], "vi_tri": []})
    for name in k.get("khong_co_ma") or []:
        ma, muc, label = EXTRA_CODES["khong_co_ma"]
        out.append({"ma": ma, "muc": muc, "service": name, "bien": "", "nhom": "khong_co_ma", "chu": label, "chi_tiet": "", "vi_tri": []})
    return out


def run(a) -> tuple:
    """(kết quả so theo khuôn doi_chieu_env, danh sách phát hiện, Source, env đã đọc) — Source còn mở, người gọi đóng."""
    repo = Path(a.repo).expanduser().resolve()
    if not repo.is_dir():
        raise Unmeasurable(f"No such directory: {repo}")
    env = a.env.lower()
    secrets = find_secrets(env, a.secrets)
    refs = find_references(env, secrets, a.ref)
    rules = read_rules(find_ignore(a.ignore, repo))
    e = load_env(secrets)
    reference = {k: load_env(p) for k, p in refs.items()}
    src = Source(repo, a.service)
    try:
        code, merge = scan_sources(src.dirs())
        if not any(code[t][0] for t in code):
            raise Unmeasurable(f"The code in {repo} reads no env variable: wrong folder?")
        res, cross, absent = compare(env, e, reference, code, merge)
    except SystemExit as x:  # kiem_env.Scan thoát khi không có srcroot/
        src.close()
        raise Unmeasurable(str(x.code)) from None
    except Unmeasurable:
        src.close()
        raise
    k = {"env": env, "tep": secrets.name, "luc": time.strftime("%Y-%m-%d %H:%M"), "repo": str(repo), "sha": head_sha(repo),
         "tham_chieu": sorted(reference), "dich": {repo_of(t): x for t, x in res.items()}, "vang_key": [repo_of(t) for t in absent],
         "kiem_cheo": cross, "khong_co_ma": sorted(set(e) - set(code)) if src.full else []}
    k = apply_rules(k, env, rules, tuple(g[0] for g in GROUPS if g[2] != "thong_tin"))
    k["_merge"] = merge
    return k, findings(k, src.locator()), src, {"env": e, "reference": reference}


def summary(found: list) -> dict:
    return {m: sum(1 for f in found if f["muc"] == m) for m in LEVELS}


def print_human(k: dict, found: list, out=sys.stdout) -> None:
    n = summary(found)
    print(f"jig check · env {k['env'].upper()} · {k['tep']} · reference: {', '.join(k['tham_chieu']) or 'none'} · code {k['repo']}"
          + (f" @ {k['sha']}" if k["sha"] else ""), file=out)
    for level, mark in (("chan", "BLOCK"), ("canh_bao", "WARN ")):
        for f in (x for x in found if x["muc"] == level):
            where = " · " + ", ".join(f["vi_tri"]) if f["vi_tri"] else ""
            what = " ".join(x for x in (f["service"], f["bien"]) if x)
            print(f"{mark} {f['ma']}  {what} — {f['chu']}{' (' + f['chi_tiet'] + ')' if f['chi_tiet'] else ''}{where}", file=out)
    info = {}
    for f in (x for x in found if x["muc"] == "thong_tin"):
        info.setdefault((f["ma"], f["service"]), []).append(f["bien"] or f["service"])
    for (ma, svc), names in sorted(info.items()):
        print(f"info  {ma}  {svc} ({len(names)}): {', '.join(names)}", file=out)
    print(f"Result: {n['chan']} blocking · {n['canh_bao']} to review · {n['thong_tin']} info → "
          + ("FAIL (exit 1)" if n["chan"] else "PASS (exit 0)"), file=out)


def parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="jig check", description="Check a service env against the code (same result as Compare with code in Jig).")
    ap.add_argument("repo", nargs="?", default=".", help="classforme-viper root (srcroot/) or one service repo; default: current folder")
    ap.add_argument("--env", required=True, help="environment to check, e.g. uat")
    ap.add_argument("--secrets", help="aws_secrets_<env>.json (aws-sm format) or a folder of <service>.env files")
    ap.add_argument("--ref", action="append", default=[], metavar="ENV=FILE", help="reference environment; repeatable")
    ap.add_argument("--service", help="service name of a split repo, or a comma list to limit a srcroot/ scan")
    ap.add_argument("--ignore", help="FR-98 ignore file (.jig/ignore.json)")
    ap.add_argument("--json", action="store_true", help="print findings as JSON (names only, never values)")
    ap.add_argument("--gitlab-mr", action="store_true", help="FR-99: write one comment on the merge request (reads CI variables)")
    ap.add_argument("--base", help="--gitlab-mr: target branch or commit to diff against (default from CI variables)")
    return ap


def main(argv: list | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv[:1] == ["check"]:
        argv = argv[1:]
    a = parser().parse_args(argv)
    try:
        k, found, src, envs = run(a)
    except Unmeasurable as e:
        print(f"jig check: cannot measure — {e}", file=sys.stderr)
        return 2
    merge = k.pop("_merge")
    rc = 1 if summary(found)["chan"] else 0
    try:
        mr = None
        if a.gitlab_mr:
            import jig_mr
            try:
                mr = jig_mr.run(a, k, src, merge, envs)
            except jig_mr.MrError as e:
                print(f"jig check: merge request comment not written — {e}", file=sys.stderr)
                rc = rc or 2
    finally:
        src.close()
    if a.json:
        print(json.dumps({"env": k["env"], "tep": k["tep"], "luc": k["luc"], "sha": k["sha"], "tham_chieu": k["tham_chieu"], "so": summary(found),
                          "thoat": rc, "phat_hien": found, **({"mr": mr} if mr else {})}, ensure_ascii=False, indent=1))
    else:
        print_human(k, found)
        if mr:
            print(f"Merge request comment: {mr['ket_qua']} ({len(mr['bien_moi'])} new variable(s) missing somewhere)")
    return rc


if __name__ == "__main__":
    sys.exit(main())

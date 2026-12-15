"""Image đang chạy trên Argo của vài repo ở một env, cho cột Argo của màn Jenkins (chỉ đọc).

Chạy argo_token.py app-bang (tiến trình con chỉ mang token của cụm của env, như màn Argo) và chỉ giữ thứ cột cần: sync, health, tag image của app
và từng pod (tên, trạng thái, ready, tag). Không có token hay value nào đi qua tệp này. Đệm 10 giây theo env và danh sách repo để nhiều cửa sổ
cùng theo một build không gọi Argo nhiều lần."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import du_an
import to_chuc

from cau import config, owner, prod_session, runner
from nguon.argo import cum

TTL = 10
REPO_MAX = 20
POD_MAX = 40


def child_env(env: str) -> dict:
    """Như man/argo child_env: token PROD chỉ khi env thuộc cụm prod và có phiên PROD; không bao giờ kèm sẵn từ cầu."""
    out = {k: v for k, v in owner.child_env().items() if k not in ("ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN")}
    out["PATH"] = config.PATH_ENV
    if to_chuc.cluster(env) == "prod":
        out.update(prod_session.argo_env())
    return out


def _text(x: object, n: int) -> str:
    return str(x or "")[:n]


def _app(a: dict) -> dict:
    pods = [p for p in a.get("pods") or [] if isinstance(p, dict)][:POD_MAX]
    return {"ten": _text(a.get("ten"), 253), "sync": _text(a.get("sync"), 40), "health": _text(a.get("health"), 40), "tag": _text(a.get("tag"), 128),
            "dang": bool(a.get("dang")), "cay_loi": _text(a.get("cay_loi"), 40),
            "pods": [{"ten": _text(p.get("ten"), 253), "tt": _text(p.get("tt"), 60), "ready": bool(p.get("ready")), "tag": _text(p.get("tag"), 128)} for p in pods]}


def rollout(env: str, repos: list[str], new: bool = False) -> dict:
    """{"env", "app": {repo: {ten, sync, health, tag, dang, pods}}, "khong": [repo không có app]} hay {"loi": dang-nhap|chua-dat|argo|qua-gio|repo|env}.
    Repo có nhiều app trùng tên (trung) thì lấy app đầu: cột chỉ cần biết image đã lên chưa."""
    e = str(env or "").strip().upper()
    if e not in [str(x).upper() for x in du_an.ENV_ORDER]:
        return {"loi": "env"}
    want = sorted({str(r) for r in repos if str(r) in du_an.SERVICES})[:REPO_MAX]
    if not want:
        return {"loi": "repo"}
    if to_chuc.cluster_state("argo", e)["not_set"]:
        return {"loi": "chua-dat"}
    if not cum.token_state(e)["co"]:
        return {"loi": "dang-nhap"}

    def fetch():
        try:
            r = subprocess.run([sys.executable, str(Path(config.BRIDGE_FILE).resolve().parent / "argo_token.py"), "app-bang", du_an.tag(), e.lower(), *want],
                               capture_output=True, text=True, timeout=60, env=child_env(e))
            k = json.loads(r.stdout.strip().splitlines()[-1])
        except subprocess.TimeoutExpired:
            return {"loi": "qua-gio"}
        except (OSError, subprocess.SubprocessError, IndexError, ValueError):
            return {"loi": "argo"}
        if not isinstance(k, dict) or k.get("loi"):
            return {"loi": str((k or {}).get("loi") or "argo") if isinstance(k, dict) else "argo"}
        found: dict[str, dict] = {}
        for a in k.get("apps") or []:
            if isinstance(a, dict) and a.get("repo") in want and a["repo"] not in found:
                found[a["repo"]] = _app(a)
        return {"env": e, "app": found, "khong": [r for r in want if r not in found]}
    return runner.memo("jk-argo:" + e + ":" + ",".join(want), TTL, fetch, new)

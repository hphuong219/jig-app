"""Nguồn Argo theo cụm (FR-172, FR-199, phía cầu): trạng thái token của cụm mà một env đi tới, cho chip token ở đầu màn Argo (M-A7).
Không có token nào đi qua tệp này: cầu chỉ biết có token không và còn bao nhiêu phút (argo_token.status đọc Keychain hay biến của phiên PROD).
Không có câu chữ của màn ngoài câu Not set chung của cụm (to_chuc.NOT_SET)."""

from __future__ import annotations

import base64
import json
import time

import to_chuc
from argo_token import status as argo_status

from cau import prod_session

NOT_SET_TEXT = "Argo PROD: Not set. Add its address in Setup › General."


def _minutes(token: str) -> int:
    try:
        part = token.split(".")[1]
        exp = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))["exp"]
    except (IndexError, KeyError, ValueError):
        return 0
    return max(0, int((exp - time.time()) // 60))


def token_state(env: str) -> dict:
    """{cum, co, con_phut, not_set}: token Argo của cụm của env. Cụm PROD: token của phiên PROD (bộ nhớ của cầu) trước, rồi Keychain ARGO_PROD_TOKEN (Q-M10)."""
    which = to_chuc.cluster(env)
    if which == "prod" and not to_chuc.cluster_url("argo", "prod"):
        return {"cum": which, "co": False, "con_phut": 0, "not_set": True}
    if which == "prod":
        t = prod_session.argo_env().get("ARGO_PROD_TOKEN", "")
        if t:
            n = _minutes(t)
            return {"cum": which, "co": n > 0, "con_phut": n, "not_set": False}
    k = argo_status(which)
    return {"cum": which, "co": bool(k.get("co")) and k.get("con_phut", 0) > 0, "con_phut": int(k.get("con_phut") or 0), "not_set": False}

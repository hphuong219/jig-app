"""Nguồn Argo theo cụm (FR-172, FR-199, phía cầu): trạng thái token của cụm mà một env đi tới, cho chip token ở đầu màn Argo (M-A7).
Không có token nào đi qua tệp này: cầu chỉ biết có token không và còn bao nhiêu phút (argo_token.status đọc Keychain; cụm PROD là ARGO_PROD_TOKEN, FR-237).
Không có câu chữ của màn ngoài câu Not set chung của cụm (to_chuc.NOT_SET)."""

from __future__ import annotations

import to_chuc
from argo_token import status as argo_status

NOT_SET_TEXT = "Argo PROD: Not set. Add its address in Setup › General."


def token_state(env: str) -> dict:
    """{cum, co, con_phut, not_set}: token Argo của cụm của env. Cụm PROD: Keychain ARGO_PROD_TOKEN (Q-M10, FR-237)."""
    which = to_chuc.cluster(env)
    if which == "prod" and not to_chuc.cluster_url("argo", "prod"):
        return {"cum": which, "co": False, "con_phut": 0, "not_set": True}
    k = argo_status(which)
    return {"cum": which, "co": bool(k.get("co")) and k.get("con_phut", 0) > 0, "con_phut": int(k.get("con_phut") or 0), "not_set": False}

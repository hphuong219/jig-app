"""Đăng nhập Argo, danh sách app (AC-127) và Sync (FR-127)."""

from __future__ import annotations

import json
import re
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path

import du_an
import to_chuc

from cau import activity, config, owner, prod_access, runner, workspaces
from nguon.argo import cum


def argo_list(new: bool = False) -> dict:
    """App Argo của repo trong project đang chọn. Chỉ đọc; ghi duy nhất là sync_run ở dưới, Jig không xoá."""
    def fetch():
        try:
            r = subprocess.run([sys.executable, str(Path(config.BRIDGE_FILE).resolve().parent / "argo_token.py"), "app-ds", du_an.tag(), ",".join(e.lower() for e in envs()), *sorted(du_an.USED)],
                               capture_output=True, text=True, timeout=90, env=child_env(envs()))
            k = json.loads(r.stdout.strip().splitlines()[-1])
        except subprocess.TimeoutExpired:
            k = {"loi": "qua-gio"}
        except (OSError, subprocess.SubprocessError, IndexError, ValueError):
            k = {"loi": "argo"}
        for by_env in (k.get("bang") or {}).values() if isinstance(k.get("bang"), dict) else ():
            for items in by_env.values():
                for a in items:
                    a["chu"] = clean(a.get("chu"), 300)  # FR-163, AC-252: câu health che secret ở cầu, trước khi đệm và trước khi tới trang
        return {**k, "luc": time.strftime("%H:%M:%S"), "url": to_chuc.url("argo"), "tag": du_an.tag()}
    # AC-322: runner.memo không gộp lời gọi đồng thời; lô mở nhiều kế hoạch cùng lúc (find_app) lúc đệm lạnh thì chỉ một tiến trình app-ds,
    # lời gọi sau chờ rồi trúng đệm. Khoá theo Project (runner.counter_lock), không sửa cau/runner.py.
    with _list_guard:
        lock = _list_locks.setdefault(runner.counter_lock("argo-app"), threading.Lock())
    at = du_an.state()
    with lock:
        k = runner.memo("argo-app", 20, fetch, new)
    bang = k.get("bang") if isinstance(k.get("bang"), dict) else {}
    _remember([(repo, env, a.get("ten")) for repo, by_env in bang.items() if isinstance(by_env, dict)
               for env, items in by_env.items() for a in items or [] if isinstance(a, dict)], k, at, "argo-app", 20)  # AC-511
    return k


_list_guard = threading.Lock()
_list_locks: dict[str, threading.Lock] = {}

# AC-511 (FR-275, Q1-3): ánh xạ app -> (repo, env, lúc thấy) theo Project, trong runner.memory khoá «argo-tv». Bảng (argo_list, table) nạp vào; find_app đọc trước
# khi phải gọi app-ds. Mỗi mục sống MEMBER_TTL tính từ lần Argo trả nó gần nhất (lúc đọc của đệm bảng, không phải lúc trả đệm). Việc ghi không xoá khoá này (delete_buffer
# argo-app, argo-bang:… khác tên); Project đổi hay đổi repo thì runner.drop_memory bỏ (after_project_switch). App đã xoá khỏi Argo trong 10 phút: tiến trình con
# trả khong-app như cũ. Mọi việc ghi vẫn đọc lại app ngay trước khi gửi.
MEMBER_TTL = 600


def _remember(rows, k: dict, at, lock: str, ttl: int) -> None:
    """rows: (repo, ENV, app) của một kết quả bảng `k` mà runner.memo trả ở khoá `lock` (đệm `ttl` giây). Không ghi khi kết quả lỗi, Project đổi giữa lúc đọc
    (doi_du_an), hay Project của phạm vi đã đổi repo từ lúc bắt đầu. Lúc của mục = lúc Argo trả bảng: k lấy từ đệm thì là hạn của đệm trừ ttl."""
    if not isinstance(k, dict) or k.get("loi") or k.get("doi_du_an"):
        return
    now = time.time()
    with du_an.guard:
        if at.outdated() or at.moved():
            return
        cached = runner.memory.get(runner.counter_lock(lock))
        luc = min(now, cached[0] - ttl) if cached and cached[1] is k else now
        key = runner.counter_lock("argo-tv")
        got = runner.memory.get(key)
        old = dict(got[1]) if got and isinstance(got[1], dict) else {}
        for repo, env, app in rows:
            if not app:
                continue
            seen = old.get(app)
            if not seen or luc >= seen[2]:  # bảng mới hơn mục đang có thì thay (kể cả app đổi env, đổi repo)
                old[app] = (str(repo or ""), str(env or "").upper(), luc)
        old = {a: v for a, v in old.items() if now - v[2] <= MEMBER_TTL}
        runner.memory[key] = (now + MEMBER_TTL, old)  # dict mới mỗi lần ghi: người đọc không thấy dict đang sửa


def _member(app: str) -> tuple[str, str] | None:
    """(repo, env) của app từ ánh xạ của Project đang chọn: mục chưa quá MEMBER_TTL, repo còn trong Project, env còn trong Project. Không thì None."""
    got = runner.memory.get(runner.counter_lock("argo-tv"))
    hit = got[1].get(app) if got and isinstance(got[1], dict) else None
    if not hit or time.time() - hit[2] > MEMBER_TTL:
        return None
    if hit[0] not in config.SERVICES or hit[1] not in [str(e).upper() for e in config.ENV_ORDER]:
        return None
    return hit[0], hit[1]


HIDDEN = "[hidden by Jig]"  # Argo: câu health, events, tin commit, log, tệp Download và câu hỏi Ask Claude cùng một chữ


def clean(text: object, n: int) -> str:
    """AC-252: che chuỗi giống token, mật khẩu, khoá (bộ lọc của Ask Claude) rồi mới cắt: cắt trước thì mẩu token cắt dở lọt khỏi bộ che.
    Nạp muộn: cau.ssh kéo theo cau.setup, mà cau.setup nạp tệp này."""
    from cau.claude import SECRET
    text = str(text or "")
    for p in SECRET:  # cùng chữ với log và tệp Download (cau/argo_log.HIDDEN)
        text = p.sub(lambda m: m.group(1) + m.group(2) + HIDDEN, text)
    return text[:n]


def child_env(envs) -> dict:
    """FR-122, FR-237: biến của tiến trình con không bao giờ mang token Argo từ cầu; argo_token.py tự đọc token của đúng cụm từ Keychain
    (read_token: ARGO_PROD_TOKEN cho cụm prod). envs giữ cho người gọi cũ."""
    env = {k: v for k, v in owner.child_env().items() if k not in ("ARGO_PROD_TOKEN", "ARGO_NONPROD_TOKEN")}
    env["PATH"] = config.PATH_ENV
    return env


def envs() -> list[str]:
    """AC-413 (D-80, FR-243, FR-246): env Argo của Project đang chọn = env thấp của Project (bỏ PROD) + PROD khi có URL Argo PROD (biến, Setup,
    devops.env: cum.prod_configured, cùng luật với «co» của C-PROD-1). Project khai hay không khai PROD không tính. Không mạng, không tiến trình con.
    Mọi phép kiểm env của cầu Argo (bảng, quyền, danh sách app, tìm app) đi qua đây, không đọc config.ENV_ORDER."""
    return du_an.envs_man(cum.prod_configured())


def type_env(env: str) -> str:
    """FR-237 (AC-381): env người dùng phải gõ để ghi. Env đi cụm prod (PROD, PREPROD uses PROD) gõ «PROD»; env khác gõ đúng tên nó.
    Nguồn duy nhất của trường go trong kế hoạch Sync và xoá (server chốt qua PLAN_ENV của màn)."""
    return "PROD" if to_chuc.cluster(env) == "prod" else str(env or "").upper()


def write_source(env: str) -> dict:
    """AC-389: dòng Activity của ghi lên cụm prod mang nguồn argo (danh tính từ C-PROD-1); cụm nonprod không mang."""
    return {"nguon": "argo"} if to_chuc.cluster(env) == "prod" else {}


# FR-127, FR-197, FR-199: Sync một app Argo. Chốt như mọi Đường ghi: app phải thuộc bảng Argo của Project đang chọn (tên và env lấy từ bảng của cầu, không tin trang),
# kế hoạch hết hạn 10 phút, gõ đúng tên env ở mọi env (FR-171, prototype), đọc lại ngay trước khi gửi. Không hỏi mã (Q-M2). Cụm PROD: token Argo PROD
# của Keychain, quyền thật là RBAC của Argo; env đi cụm PROD (kể cả PREPROD uses PROD) gõ «PROD» (FR-237, type_env; server chốt qua PLAN_ENV).
sync_plans = owner.Plans()
sync_running = owner.PerProject()  # app vừa gửi sync -> env: hỏi tiến độ không phải đọc lại cả bảng
SYNC_TTL = 600
SYNC_TEXT = {"dang-nhap": "Your Argo sign-in has ended. Sign in to Argo.", "quyen": "Your Argo account is not allowed to do this. Ask your Argo admin for the sync permission.",
             "argo": "Argo cannot be reached. Nothing was synced.", "qua-gio": "Argo did not answer in time. Nothing was synced.", "khong-app": "This app is no longer in Argo.",
             "dang-chay": "A sync is already running for this app. Wait for it to finish.", "doi-ban": "The Git revision changed since you opened this box, so nothing was synced. Open Sync again to see the new one.",
             "khong-ro": "Argo did not answer, so Jig does not know if the sync started. Open the app in Argo to check.",
             "chua-dat": cum.NOT_SET_TEXT + " Nothing was synced."}


def child(*params: str, limit: int = 60, env: str = "") -> dict:
    """Chạy argo_token.py (tiến trình riêng, chỉ mang token của cụm của env) và đọc dòng JSON cuối. env mặc định là tham số thứ hai (lệnh env app …)."""
    e = env or (params[1] if len(params) > 1 else "")
    try:
        r = subprocess.run([sys.executable, str(Path(config.BRIDGE_FILE).resolve().parent / "argo_token.py"), *params], capture_output=True, text=True, timeout=limit,
                           env=child_env([e] if e else []))
        k = json.loads(r.stdout.strip().splitlines()[-1])
    except subprocess.TimeoutExpired:
        return {"loi": "qua-gio"}
    except (OSError, subprocess.SubprocessError, IndexError, ValueError):
        return {"loi": "argo"}
    if not isinstance(k, dict):
        return {"loi": "argo"}
    if e and to_chuc.cluster(e) == "prod" and (k.get("loi") == "dang-nhap" or k.get("kieu") in ("dang-nhap", "dang_nhap")):
        prod_access.forget("argo")  # AC-379: Argo PROD từ chối token giữa chừng: C-PROD-1 kiểm lại (thành het_phien), nút ghi tắt theo
    return k


def prod_src(env: str) -> dict | None:
    """AC-379 (C-PROD-1): dòng Argo PROD của workspace đang mở cho trang, khi env đi cụm prod; cụm nonprod thì None. Đọc qua prod_access.view (không chặn)."""
    if to_chuc.cluster(env) != "prod":
        return None
    ws = str(workspaces.active().get("ma") or "")
    return next((r for r in prod_access.view(ws)["ds"] if r["nguon"] == "argo"), None)


def find_app(app: str) -> tuple[str, str] | None:
    """(repo, env) của app trong bảng Argo của Project đang chọn; không có thì None. AC-511: ánh xạ app -> (repo, env) còn hạn (10 phút) trước;
    rồi bảng đệm của riêng env mà tên app mở đầu (GET /argo/bang trang vừa đọc; không đệm thì không gọi Argo); cuối cùng bảng mọi env (/argo/app, đệm 20 giây, một app-ds). FR-199: env cụm PROD có khi có token PROD."""
    hit = _member(app)
    if hit:
        return hit
    for e in envs():  # bảng riêng của env theo tiền tố tên app (cụm PROD, bảng mọi env đã nguội)
        if app.startswith(str(e).lower() + "-"):
            got = runner.memory.get(runner.counter_lock("argo-bang:" + str(e).upper()))  # chỉ đệm còn hạn, không gọi Argo cho tên lạ
            hit = next((a for a in (got[1] if got and got[0] > time.time() else {}).get("apps") or [] if a.get("ten") == app), None)
            if hit:
                return hit.get("repo") or "", str(e).upper()
    k = argo_list()
    for repo, by_env in (k.get("bang") or {}).items():
        for env, items in by_env.items():
            if any(a["ten"] == app for a in items):
                return repo, env
    return None


def sync_plan(app: str) -> dict:
    """Mở hộp Sync: Argo so lại với Git, trả bản sẽ lên, resource lệch và mã kế hoạch. Không ghi gì."""
    at = find_app(app)
    if not at:
        return {"loi": "This app is not in the Argo list of this project. Refresh the list."}
    repo, env = at
    if can_i_get(env, app, "sync", QUYEN_TTL) is False:  # AC-380: can-i «no» hay 403 đã học (5 phút); POST thẳng không qua được, không chỉ trang tắt nút
        return {"loi": SYNC_NO, "kieu": "quyen"}
    k = child("app-xem", env.lower(), app, "moi")
    if k.get("loi"):
        return {"loi": SYNC_TEXT.get(k["loi"], SYNC_TEXT["argo"]).replace(" Nothing was synced.", ""), "kieu": k["loi"]}
    now = time.time()
    for c in [c for c, p in list(sync_plans.items()) if now - p["luc"] > SYNC_TTL]:
        sync_plans.pop(c, None)
    code = secrets.token_hex(8)
    go = type_env(env)
    sync_plans[code] = {"app": app, "repo": repo, "env": env, "go": go, "ban": k["ban"], "luc": now}
    return {**k, "ma": code, "env": env, "go": go, "cum": to_chuc.cluster(env), "repo": repo, "co_ma": config.CODE_FILE.is_file(), "url": to_chuc.url("argo"),
            "han": SYNC_TTL}  # AC-325 (FR-217): thời hạn kế hoạch (giây); lô dài mở lại kế hoạch trước khi hết hạn


def sync_state(app: str) -> dict:
    """Tiến độ của lần sync: chỉ đọc, không bắt Argo so lại."""
    env = sync_running.get(app) or (find_app(app) or ("", ""))[1]
    return child("app-xem", env.lower(), app) if env else {"loi": "khong-app"}


def drop_tables(env: str) -> None:
    """AC-706: sau một việc ghi, bỏ đệm bảng của env: khoá cả bảng argo-bang:ENV và mọi khoá một repo, một app (argo-bang:ENV:repo, argo-bang:ENV:repo:app).
    Hai lời gọi, không một tiền tố trần «argo-bang:ENV», để env khác cùng đầu chữ không bao giờ khớp."""
    runner.delete_buffer("argo-bang:" + env)
    runner.delete_buffer("argo-bang:" + env + ":", starts=True)


def hard_refresh(app: str) -> dict:
    """FR-217 (AC-328): Hard refresh một app = GET app ?refresh=hard (Argo bỏ đệm manifest, đọc lại Git và cụm). Không kế hoạch, không gõ env, không ghi gì
    lên cụm, không vào Activity (Q-5): chỉ một dòng log cầu. Cụm PROD dùng token Argo PROD của Keychain như mọi đường đọc (FR-237: không chặn)."""
    at = find_app(app)
    if not at:
        return refusal("khong-app")
    _, env = at
    if to_chuc.cluster_state("argo", env)["not_set"]:
        return refusal("chua-dat")
    k = child("app-xem", env.lower(), app, "cung", limit=90)
    activity.log_event("ARGO-REFRESH", env, app, k.get("loi") or "ok")
    drop_tables(env)  # dòng của app đọc lại theo Argo vừa làm mới
    runner.delete_buffer("argo-aws:" + app)  # AC-707: khoá AWS đọc lại theo Argo vừa làm mới
    if k.get("loi"):
        return {**refusal(k["loi"]), "app": app, "env": env}
    return {"ok": True, "app": app, "env": env, "health": k.get("health") or "", "sync": k.get("sync") or ""}


def sync_run(code: str, confirm_text: str, confirm_code: str) -> dict:
    """GHI: sync đúng app của kế hoạch. giu=True khi người dùng sửa được ngay trong hộp (mã sai, gõ thiếu tên env)."""
    foreign = sync_plans.refusal(code)
    if foreign:
        return foreign
    p = sync_plans.get(code)
    if not p or time.time() - p["luc"] > SYNC_TTL:
        return {"loi": "This sync box has expired. Open Sync again."}
    go = p.get("go") or type_env(p["env"])
    if confirm_text != go:  # FR-171, FR-237: gõ đúng env của kế hoạch ở mọi env; cụm PROD gõ «PROD» (JIG.confirm phân biệt hoa thường; server đã so chữ hoa)
        return {"loi": f"Type {go} to confirm.", "giu": True}
    # Q-M2, FR-171: Argo không hỏi mã xác nhận (confirm_code bỏ qua, giữ tham số cho trang 1.22)
    if not sync_plans.pop(code, None):  # một kế hoạch một lần gửi: bấm hai lần không sync hai lần
        return {"loi": "This sync box has expired. Open Sync again."}
    owner.need_scope()
    with du_an.guard:  # AC-734: đệm can-i rồi danh tính lúc bắt đầu (đệm trước: đổi token giữa hai bước thì đệm đã cũ, câu bị bỏ)
        dem = _cani()
    ai = _who(p["env"])
    k = child("sync", p["env"].lower(), p["app"], p["ban"], limit=90)
    kind = "khong-ro" if k.get("loi") == "qua-gio" else k.get("loi")  # quá giờ lúc ghi: không biết đã gửi hay chưa
    activity.log_event("ARGO-SYNC", p["env"], p["app"], kind or "ok")
    res = "ok" if not kind else "khong_ro" if kind == "khong-ro" else "tu_choi" if kind in ("quyen", "dang-nhap") else "loi"  # AC-389: 401/403 là Argo từ chối danh tính này
    activity.log_action("argo-sync", res, env=p["env"], repo=p["repo"], doi_tuong=p["app"], ref=p["ban"][:40], **write_source(p["env"]))
    runner.delete_buffer("argo-app")
    drop_tables(p["env"])
    runner.delete_buffer("argo-aws:" + p["app"])  # AC-707 (E-0.10): Sync có thể đổi ExternalSecret
    if kind == "quyen":  # AC-380: Argo trả 403 cho sync: nút Sync của app tắt 5 phút, sync_plan từ chối
        can_i_put(p["env"], p["app"], "sync", False, hoc=True, ai=ai, dem=dem)
    if kind:
        text = SYNC_TEXT.get(kind) or ("Argo refused the sync" + (": " + k["chu"] if k.get("chu") else "") + ". Nothing was synced.")
        return {"loi": text, "kieu": kind.replace("-", "_"), "url": to_chuc.url("argo") + "/applications/" + p["app"]}
    sync_running[p["app"]] = p["env"]
    return {"ok": True, "app": p["app"], "env": p["env"]}


# FR-164: cột Commit. Commit của service suy từ image tag (GitLab, qua jenkins_cfm.py tag-commit), revision của manifest qua revisions/{rev}/metadata.
# Tag không đổi commit và revision không đổi nội dung, nên đọc được thì giữ suốt đời tiến trình; lỗi của một tag giữ 5 phút để không hỏi GitLab mỗi lần vẽ bảng.
COMMIT_MAX = 40
COMMIT_ERROR_TTL = 300
COMMIT_PAIR = re.compile(r"([A-Za-z0-9][A-Za-z0-9._-]{0,99})=([A-Za-z0-9][A-Za-z0-9._+-]{0,127})")
commit_memo: dict = {}  # (mã Project, repo, tag) -> (hết hạn hay None là mãi, kết quả)
revision_memo: dict = {}  # (app, rev) -> kết quả
memo_lock = threading.Lock()


def drop_commits(code: str) -> None:
    """Project đổi repo (link GitLab) hay bị xoá: commit đã tra của nó không còn chắc đúng."""
    with memo_lock:
        for k in [k for k in commit_memo if k[0] == code]:
            commit_memo.pop(k, None)


owner.on_change(drop_commits)


def commits(asked: list[str]) -> dict:
    """GET /argo/commit?c=repo=tag…: commit của từng cặp. Chỉ gọi tiến trình con cho cặp chưa có trong đệm. Lỗi chung (token GitLab, mạng) không đệm."""
    if len(asked) > COMMIT_MAX:
        return {"loi": f"Ask for at most {COMMIT_MAX} commits at a time."}
    code, now, found, need = du_an.code(), time.time(), {}, []
    for x in asked:
        m = COMMIT_PAIR.fullmatch(str(x))
        if not m:
            r, _, t = str(x).partition("=")
            found[f"{r}|{t}"] = {"loi": "Jig cannot read this tag."}
            continue
        with memo_lock:
            hit = commit_memo.get((code, m[1], m[2]))
        if hit and (hit[0] is None or hit[0] > now):
            found[f"{m[1]}|{m[2]}"] = hit[1]
        elif x not in need:
            need.append(x)
    if need:
        at = du_an.state()
        rc, out = runner.run("tag-commit", *need, limit=90)
        if at.outdated() or at.moved():  # như runner.memo: Project đổi repo giữa lúc đọc thì không đệm kết quả cũ
            return {"loi": "The project changed while Jig was reading. Refresh to see the current project.", "doi_du_an": True}
        try:
            k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else None
        except (IndexError, ValueError):
            k = None
        if not isinstance(k, dict) or not isinstance(k.get("commit"), dict):
            return {"loi": runner.classify(rc or 1, out, "GitLab")["loi"]}
        for x in need:
            r, _, t = x.partition("=")
            v = k["commit"].get(f"{r}|{t}")
            if not isinstance(v, dict):
                continue
            v = {**v, **{f: clean(v[f], n) for f, n in (("tieu_de", 160), ("tac_gia", 80)) if f in v}}
            with memo_lock:
                commit_memo[(code, r, t)] = (now + COMMIT_ERROR_TTL if v.get("loi") else None, v)
            found[f"{r}|{t}"] = v
    return {"commit": found}


READ_TEXT = {"dang-nhap": SYNC_TEXT["dang-nhap"], "quyen": "Your Argo account cannot read this app. Ask your Argo admin for read access.", "argo": "Argo cannot be reached.",
             "qua-gio": "Argo did not answer in time.", "khong-app": "This app is not in the Argo list of this project. Refresh the list.", "prod": "Jig reads Argo nonprod only.",
             "sai-ban": "Jig cannot read this revision.", "chua-dat": cum.NOT_SET_TEXT, "env": "This project has no such environment."}


def read_target(app: str) -> tuple[str, dict | None]:
    """Env của app lấy từ bảng Argo của Project đang chọn, không tin trang. App ngoài bảng hay env cụm prod thì từ chối (như Sync)."""
    at = find_app(app) if app else None
    if not at:
        return "", refusal("khong-app")
    if to_chuc.cluster_state("argo", at[1])["not_set"]:  # FR-172: cụm PROD chưa có địa chỉ: Not set, không gọi Argo nào
        return "", refusal("chua-dat")
    return at[1], None


# AC-552 (FR-292, Q1-8): cổng đọc riêng cho app chỉ thấy qua /argo/tim. runner.memory khoá «argo-ngoai» (counter_lock: theo Project, ghi dưới du_an.guard)
# giữ {app: (ENV, lúc)}: chỉ tim() nạp đúng dòng vừa trả cho trang; mỗi mục sống OUT_TTL, trần OUT_MAX (bỏ mục cũ nhất); owner.on_change → runner.drop_memory
# bỏ khi Project đổi hay sửa repo. Chỉ read_target_doc đọc (vi-sao, log, log/c, log/song, log/tai, hoi); find_app, read_target và mọi đường ghi không đọc (FR-165).
OUT_TTL = 600
OUT_MAX = 200
OUT_AGAIN = "Search again to read this app."


def read_target_doc(app: str) -> tuple[str, dict | None, bool]:
    """Đích của đường CHỈ ĐỌC: app của bảng như read_target; app vừa tìm thấy (argo-ngoai) thì env của mục đó khi còn hạn, env còn của Project,
    tên mở đầu «<env>-», cụm không Not set. Trả (env, từ chối, ngoài Project). Mục quá OUT_TTL: khong-app kèm câu tìm lại, không gọi Argo.
    App có trong ánh xạ bảng (argo-tv) hay không có trong argo-ngoai đi đúng read_target (tim() không bao giờ trả app của bảng: cua_du_an)."""
    got = runner.memory.get(runner.counter_lock("argo-ngoai")) if app else None
    hit = got[1].get(app) if got and isinstance(got[1], dict) else None
    if not hit or _member(app):
        return (*read_target(app), False)
    e, luc = hit
    if time.time() - luc > OUT_TTL:
        return "", {**refusal("khong-app"), "cau": OUT_AGAIN}, False
    if e not in [str(x).upper() for x in envs()] or not app.startswith(e.lower() + "-"):
        return "", refusal("khong-app"), False
    if to_chuc.cluster_state("argo", e)["not_set"]:
        return "", refusal("chua-dat"), False
    return e, None, True


def refusal(kind: str) -> dict:
    """Lỗi của đường đọc trong tab Argo: kiểu (dang-nhap, quyen, argo, qua-gio, khong-app, prod) và câu cho người đọc."""
    return {"loi": kind if kind in READ_TEXT else "argo", "cau": READ_TEXT.get(kind, READ_TEXT["argo"])}


REVISION_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._/+-]{0,199}")


def revision(app: str, rev: str) -> dict:
    """GET /argo/ban: tin commit của revision manifest (FR-164). Đệm theo (app, rev) suốt đời tiến trình; lỗi không đệm."""
    env, refuse = read_target(app)
    if refuse:
        return refuse
    if not REVISION_RE.fullmatch(rev or "") or ".." in rev:
        return refusal("sai-ban")
    with memo_lock:
        hit = revision_memo.get((app, rev))
    if hit:
        return hit
    k = child("ban-xem", env.lower(), app, rev)
    if k.get("loi"):
        return refusal(str(k["loi"]))
    v = {"chu": clean(k.get("chu"), 160), "ai": clean(k.get("ai"), 80), "luc": str(k.get("luc") or "")[:40]}
    with memo_lock:
        revision_memo[(app, rev)] = v
    return v


DELETE_NO = "Your Argo token cannot delete resources of this app."
SYNC_NO = "Your Argo account cannot sync this app."
UNCHECKED = "Permission not checked"


# AC-380 (C-PROD-2 theo app): đệm can-i chung của màn và đường ghi, khoá runner "argo-cani" (counter_lock: theo Project) giữ
# {(ENV, app, act, danh tính): (lúc, True|False, học)}. Danh tính là danh_tinh của C-PROD-1 ở cụm prod, "" ở nonprod: token đổi người thì khoá đổi.
# Chỉ đệm câu trả lời chắc (yes/no), lỗi không đệm. học=True: Argo vừa trả 403 lúc ghi; giữ QUYEN_TTL dù Refresh, can-i «yes» không đè.
# AC-514 (tăng tốc) đọc chung: đường ghi dùng mục ≤ 60 s. Không token trong khoá hay giá trị.
QUYEN_TTL = 300
QUYEN_ACTS = ("sync", "delete")


def _who(env: str) -> str:
    if to_chuc.cluster(env) != "prod":
        return ""
    return str((prod_src(env) or {}).get("danh_tinh") or "")


def _cani() -> dict:
    k = runner.counter_lock("argo-cani")
    hit = runner.memory.get(k)
    if not hit or not isinstance(hit[1], dict):
        hit = runner.memory[k] = (float("inf"), {})
    return hit[1]


def can_i_get(env: str, app: str, act: str, toi_da: int = 60, ai: str | None = None):
    """True, False theo đệm; None khi chưa có hay đã quá toi_da giây (mục học từ 403 sống QUYEN_TTL)."""
    ai = _who(env) if ai is None else ai
    with du_an.guard:
        x = _cani().get((str(env).upper(), app, act, ai))
    if not x or time.time() - x[0] > (QUYEN_TTL if x[2] else toi_da):
        return None
    return x[1]


def can_i_put(env: str, app: str, act: str, val: bool, hoc: bool = False, ai: str | None = None, dem: dict | None = None) -> None:
    """Ghi một câu trả lời chắc. Mục học từ 403 còn hạn thì can-i thường không đè.
    AC-734: dem là dict đệm người gọi chụp bằng _cani() TRƯỚC tiến trình con (cùng ai lúc đó). Chỉ ghi khi khoá argo-cani vẫn trỏ đúng dict ấy (is):
    đăng nhập Argo, dán token, Sign in PROD, đổi Project đều thay dict, nên câu của lượt bắt đầu trước đó bị bỏ, không vào đệm mới."""
    if val not in (True, False):
        return
    ai = _who(env) if ai is None else ai
    k = (str(env).upper(), app, act, ai)
    with du_an.guard:
        if dem is not None:
            hit = runner.memory.get(runner.counter_lock("argo-cani"))
            if not hit or hit[1] is not dem:
                return
        d = _cani()
        old = d.get(k)
        if not hoc and old and old[2] and time.time() - old[0] <= QUYEN_TTL:
            return
        d[k] = (time.time(), val, hoc)


def can_i_forget(env: str = "", keep_hoc: bool = False) -> None:
    """Bỏ đệm can-i của một env (Refresh: giữ mục học từ 403), hay của mọi env."""
    e = str(env).upper()
    with du_an.guard:
        d = _cani()
        for k in [k for k, v in d.items() if (not e or k[0] == e) and not (keep_hoc and v[2])]:
            d.pop(k, None)


def quyen(env: str, new: bool = False) -> dict:
    """AC-380 GET /argo/quyen?env=: can-i sync và delete của mọi app trong bảng env này (bảng của cầu, không tin trang) khi env đi cụm prod và
    Argo PROD san_sang (C-PROD-1). Cụm nonprod: không hỏi gì (Why? và hộp vẫn hỏi can-i delete lúc mở). Kết quả theo khuôn JIG.prodGate:
    quyen[app] = {"quyen": {sync, delete}, "ly_do": {sync, delete}}; null là «Permission not checked» (nút vẫn bật, Q-A). Đệm QUYEN_TTL theo
    Project, env, danh tính (argo-cani); new (Refresh) bỏ đệm của env này trừ mục học từ 403."""
    e = str(env or "").strip().upper()
    if e not in [str(x).upper() for x in envs()]:
        return {"loi": "env", "cau": READ_TEXT["env"], "env": e}
    if to_chuc.cluster(e) != "prod":
        return {"env": e, "cum": "nonprod", "src": None, "quyen": {}}
    with du_an.guard:  # AC-734: chụp đệm can-i trước danh tính; đăng nhập giữa chừng thay dict, câu của lượt này bị bỏ
        dem = _cani()
    src = prod_src(e)
    out = {"env": e, "cum": "prod", "src": src, "quyen": {}}
    if not src or src.get("trang_thai") != "san_sang":
        return {**out, "ly_do": str((src or {}).get("ly_do") or "")}
    ai = str(src.get("danh_tinh") or "")
    if new:
        can_i_forget(e, keep_hoc=True)
    got = runner.memory.get(runner.counter_lock("argo-bang:" + e))  # bảng trang vừa đọc (20 s); hết hạn thì đọc lại
    t = got[1] if got and got[0] > time.time() and isinstance(got[1], dict) else table(e)
    apps = {str(a["ten"]): str(a.get("du_an_argo") or "") for a in t.get("apps") or [] if isinstance(a, dict) and a.get("ten")}
    need = [(p, a) for a, p in apps.items() if p and any(can_i_get(e, a, act, QUYEN_TTL, ai) is None for act in QUYEN_ACTS)]
    if need:
        k = runner.single_flight(runner.counter_lock("argo-quyen:" + e + ":" + ai + ":" + str(id(dem))), du_an.state().version,  # AC-734: id đệm trong khoá lượt: sau đăng nhập không gộp vào lượt của token cũ
                                 lambda: child("quyen", e.lower(), *[p + "/" + a for p, a in need], limit=30, env=e))
        if not isinstance(k, dict) or k.get("loi"):
            out["loi_quyen"] = str((k or {}).get("loi") or "argo") if isinstance(k, dict) else "argo"
        else:
            for a, v in (k.get("quyen") or {}).items():
                if a in apps and isinstance(v, dict):
                    for act in QUYEN_ACTS:
                        can_i_put(e, a, act, v.get(act), ai=ai, dem=dem)
    no = {"sync": SYNC_NO, "delete": DELETE_NO}
    for a in apps:
        v = {act: can_i_get(e, a, act, QUYEN_TTL, ai) for act in QUYEN_ACTS}
        out["quyen"][a] = {"quyen": v, "ly_do": {act: no[act] if v[act] is False else UNCHECKED if v[act] is None else "" for act in QUYEN_ACTS}}
    return out
DELETE_UNKNOWN = "Jig could not ask Argo whether your token can delete resources of this app."


def last_push(env: str) -> dict | None:
    """FR-166: lần Push secret gần nhất từ Jig của Project này ở env này (Activity). Dòng push của Secrets không ghi repo, nên tính theo env. Không có value."""
    for d in activity.read_actions({"du_an": du_an.code(), "env": env, "thao_tac": "push"}):
        if d.get("ket_qua") == "ok" and d.get("luc"):
            try:
                at = time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime(time.mktime(time.strptime(d["luc"], "%Y-%m-%d %H:%M:%S"))))
            except ValueError:
                continue
            return {"luc": at, "ai": d.get("nguoi") or "", "pham_vi": "env"}  # lần Push của cả env trong Project, không riêng repo này
    return None


def why(app: str, new: bool = False, doc: bool = False) -> dict:
    """GET /argo/vi-sao (FR-165, ba phần đầu): lần sync cuối, resource không khoẻ, Warning 1 giờ. Đọc khi mở, đệm 10 giây theo app.
    Mọi câu che secret ở đây, trước khi đệm và trước khi tới trang (AC-252). doc (AC-552, chỉ đường đọc): app vừa tìm thấy ngoài Project cũng đọc được,
    đệm riêng argo-why-ngoai, lệnh con «why … doc» không hỏi can-i; quyen_xoa null, không day_luc, ngoai true. Đường ghi (argo_xoa) gọi không doc."""
    if doc:
        env, refuse, out_app = read_target_doc(app)
    else:
        (env, refuse), out_app = read_target(app), False
    if refuse:
        return refuse

    def fetch():
        with du_an.guard:  # AC-735: chụp đệm argo-cani (rồi danh tính) TRƯỚC con, như AC-734; đổi token giữa chừng thì câu can-i của lượt này bị bỏ
            dem = _cani()
        ai = _who(env)
        k = child("why", env.lower(), app, *(["doc"] if out_app else []))
        if k.get("loi"):
            return refusal(str(k["loi"]))
        op = k.get("op") or {}
        out = {"ten": k.get("ten") or app, "env": env, "health": k.get("health") or "", "sync": k.get("sync") or "", "ban": k.get("ban") or "", "url": to_chuc.url("argo"),
               "chu": clean(k.get("chu"), 300),
               "op": {**op, "chu": clean(op.get("chu"), 300), "hong": [{**x, "chu": clean(x.get("chu"), 200)} for x in op.get("hong") or []]},
               "hong": [{**x, "chu": clean(x.get("chu"), 300)} for x in k.get("hong") or []], "loi_hong": str(k.get("loi_hong") or ""),
               "canh": [{**x, "chu": clean(x.get("chu"), 300)} for x in k.get("canh") or []], "loi_canh": str(k.get("loi_canh") or ""),
               "lech": [{f: clean(x.get(f), 253) for f in ("kind", "ten", "ns", "tt")} for x in k.get("lech") or [] if isinstance(x, dict)]}
        if isinstance(k.get("tin"), dict):
            out["tin"] = {"chu": clean(k["tin"].get("chu"), 160), "ai": clean(k["tin"].get("ai"), 80)}
        yes = k.get("quyen_xoa") if k.get("quyen_xoa") in (True, False) else None
        out.update(pods=[{**{f: clean(x.get(f), 253) for f in ("ten", "ns", "health", "luc")}, "chu": clean(x.get("chu"), 300), "khoi_dong": int(x.get("khoi_dong") or 0),
                          "containers": [clean(c, 253) for c in x.get("containers") or []], "hong": bool(x.get("hong"))} for x in k.get("pods") or []],
                   loi_pods=str(k.get("loi_pods") or ""),
                   secrets=[{f: clean(x.get(f), 300 if f == "aws" else 253) for f in ("ten", "ns", "es", "aws")} for x in k.get("secrets") or []],
                   quyen_xoa=yes, quyen_xoa_cau="" if yes else DELETE_NO if yes is False else DELETE_UNKNOWN, day_luc=last_push(env))
        if out_app:
            out.update(quyen_xoa=None, quyen_xoa_cau="", day_luc=None, ngoai=True)
        else:
            can_i_put(env, app, "delete", yes, ai=ai, dem=dem)  # AC-735: can-i của Why? vào đệm chung ngay lúc đọc, gắn đệm của token lúc đó; open_plan không nạp lại từ đệm Why? 10 s
        return out
    if not out_app:
        _why_stamp(app, env)
    return runner.memo(("argo-why-ngoai:" if out_app else "argo-why:") + app, 10, fetch, new)


def _why_stamp(app: str, env: str) -> None:
    """AC-741: tem đệm argo-why:<app> = (dict argo-cani hiện hành, danh tính). Đổi token (đăng nhập Argo, dán token: dict bị thay; Sign in PROD người khác:
    danh tính đổi) thì tem khác lần trước → bỏ đệm Why? của app (tăng thế hệ khoá: lượt cũ đang chạy không ghi đệm, request này không gộp vào nó).
    Tem nằm trong runner.memory (khoá argo-why-tem:<app>, như argo-cani) nên bỏ cùng đệm Project; tem vắng thì không bỏ đệm.
    Ghi tem qua runner.memo(new=True) (D-129 L3: chỉ cau/runner.py ghi runner.memory); du_an.guard là RLock, thứ tự guard rồi _flights_lock đúng L5."""
    with du_an.guard:  # như AC-734: chụp đệm can-i trước danh tính
        cur = _cani()
    ai = _who(env)
    lock = "argo-why-tem:" + app
    with du_an.guard:  # so và ghi tem trong một khối: hai request cùng lúc chỉ một cái bỏ đệm
        old = runner.memory.get(runner.counter_lock(lock))
        tem = old[1] if old and isinstance(old[1], tuple) and len(old[1]) == 2 else None
        if tem is not None and (tem[0] is not cur or tem[1] != ai):
            runner.delete_buffer("argo-why:" + app)
        if tem is None or tem[0] is not cur or tem[1] != ai:
            runner.memo(lock, float("inf"), lambda: (cur, ai), new=True)  # hàm không gọi gì ngoài: lượt dẫn xong ngay, _settle ghi (inf, (cur, ai))


# AC-707 (FR-317): mở rộng một dòng chỉ đọc khoá AWS của ExternalSecret (GET /argo/vi-sao?phan=aws), không chạy Why?. Tọa độ ES (tên, ns, group, version) lấy từ
# đệm bảng của cầu còn hạn (argo-bang:ENV, rồi argo-bang:ENV:<repo>), không tin trang; không có thì tiến trình con đọc lại resource-tree. Đệm argo-aws:<app> 10 giây,
# khác argo-why; hard_refresh, sync_run, argo_xoa bỏ đệm này cùng chỗ bỏ bảng.
AWS_TTL = 10
ES_PART = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,252}")


def _es_coords(app: str, env: str) -> list[str]:
    """[es, ns, group, version] của dòng app trong đệm bảng còn hạn (chỉ đọc runner.memory, không gọi Argo); thiếu một phần hay không có dòng thì []."""
    hit = _member(app)
    now = time.time()
    for key in ["argo-bang:" + env] + ([f"argo-bang:{env}:{hit[0]}", f"argo-bang:{env}:{hit[0]}:{app}"] if hit and hit[1] == env and hit[0] else []):  # AC-706: cả dòng đọc theo tên
        got = runner.memory.get(runner.counter_lock(key))
        if not got or got[0] <= now or not isinstance(got[1], dict):
            continue
        row = next((a for a in got[1].get("apps") or [] if isinstance(a, dict) and a.get("ten") == app), None)
        if row:
            c = [str(row.get(f) or "") for f in ("es", "es_ns", "es_nhom", "es_ban")]
            return c if all(ES_PART.fullmatch(x) for x in c) else []
    return []


def aws(app: str, new: bool = False) -> dict:
    """GET /argo/vi-sao?phan=aws: {ten, env, aws} hay từ chối. App phải thuộc bảng của Project (read_target: app chỉ có trong argo-ngoai bị từ chối khong-app).
    Câu che ở cầu trước khi đệm (AC-252)."""
    env, refuse = read_target(app)
    if refuse:
        return refuse

    def fetch():
        k = child("es-aws", env.lower(), app, *_es_coords(app, env))
        if k.get("loi"):
            return refusal(str(k["loi"]))
        return {"ten": app, "env": env, "aws": clean(k.get("aws"), 300)}
    return runner.memo("argo-aws:" + app, AWS_TTL, fetch, new)


# FR-192: bảng của một env (GET /argo/bang?env=). Cầu đọc app của env đó và resource-tree từng app (song song tối đa 6 ở tiến trình con), đệm 20 giây.
# Câu health che secret ở đây trước khi đệm. Env của cụm PROD chưa có địa chỉ: Not set, không gọi Argo. Token theo cụm (chip đầu trang, M-A7).
TABLE_TTL = 20


def _pods(xs) -> list:
    """Pod của một dòng bảng theo khuôn trang (table và tiến độ việc ghi AC-513 dùng chung), đã che."""
    return [{"ten": clean(x.get("ten"), 253), "tt": clean(x.get("tt"), 60), "ready": bool(x.get("ready")), "khoi_dong": int(x.get("khoi_dong") or 0),
             "luc": clean(x.get("luc"), 40), "rs": clean(x.get("rs"), 253)} for x in xs or [] if isinstance(x, dict)]


def tree_row(t: dict) -> dict:
    """AC-513 (FR-193): phần resource-tree của một dòng (tree_summary của xoa-xem) theo khuôn trường của table(), đã che; ns rỗng thì không có (trang giữ ns cũ)."""
    out = {f: clean(t.get(f), 253) for f in ("rs", "deploy", "secret", "es", "es_ns", "es_nhom", "es_ban")}
    out.update(so_secret=int(t.get("so_secret") or 0), pods=_pods(t.get("pods")), **({"ns": clean(t["ns"], 253)} if t.get("ns") else {}))
    return out


def table(env: str, new: bool = False, only: str = "", app: str = "") -> dict:
    """only: chỉ dòng của một repo (trang đọc lại một dòng đang chạy việc ghi để hiện pod và health thật giữa các bước, FR-193), không đụng đệm của cả bảng.
    app (AC-706, FR-317): trang đọc lại một dòng sau khi ghi một app; chỉ dùng khi ánh xạ argo-tv nói app là dòng của (only, env) này (E-A1), không thì bỏ:
    tiến trình con đọc theo tên (GET app + tree, không danh sách), khoá đệm argo-bang:ENV:repo:app."""
    e = str(env or "").strip().upper()
    if e not in [str(x).upper() for x in envs()]:
        return {"loi": "env", "cau": READ_TEXT["env"], "env": e}
    if only and only not in du_an.USED:
        return {"loi": "repo", "cau": "This project has no such repo.", "env": e}
    st = to_chuc.cluster_state("argo", e)
    head = {"env": e, "cum": st["cum"], "url": st["url"], "not_set": st["not_set"], "token": cum.token_state(e)}
    src = {"src": prod_src(e)} if st["cum"] == "prod" else {}  # AC-379: ngoài đệm của bảng, mỗi lần đọc lấy C-PROD-1 mới của prod_access
    if st["not_set"]:
        return {**head, **src, "loi": "chua-dat", "cau": cum.NOT_SET_TEXT, "luc": time.strftime("%H:%M")}

    ten = app if only and app and _member(app) == (only, e) else ""  # E-A1: tên trang gửi chỉ vào argv khi khớp ánh xạ của Project

    def fetch():
        k = child("app-bang", du_an.tag(), e.lower(), *(["--ten", ten] if ten else []), *([only] if only else sorted(du_an.USED)), limit=120, env=e)
        if k.get("loi"):
            return {**head, **refusal(str(k["loi"])), "luc": time.strftime("%H:%M")}
        apps = []
        for a in k.get("apps") or []:
            if not isinstance(a, dict):
                continue
            repo = str(a.get("repo") or "")
            apps.append({**{f: clean(a.get(f), 253) for f in ("ten", "sync", "health", "luc", "tag", "ban", "ai", "ns", "rs", "deploy", "secret", "es", "es_ns", "es_nhom", "es_ban", "du_an_argo")},
                         "repo": repo, "nhom": str(config.SERVICES.get(repo) or ""),  # SERVICES: repo -> nhóm (boundaries, experiences)
                          "chu": clean(a.get("chu"), 300), "dang": bool(a.get("dang")),
                         "so_secret": int(a.get("so_secret") or 0), "cay_loi": str(a.get("cay_loi") or ""), "pods": _pods(a.get("pods"))})
        return {**head, "apps": apps, "trung": k.get("trung") or {}, "khong": k.get("khong") or [], "luc": time.strftime("%H:%M"), "tag": du_an.tag()}
    at = du_an.state()
    lock = "argo-bang:" + e + (":" + only if only else "") + (":" + ten if ten else "")
    k = runner.memo(lock, TABLE_TTL, fetch, new)
    _remember([(a.get("repo"), e, a.get("ten")) for a in k.get("apps") or [] if isinstance(a, dict)], k, at, lock, TABLE_TTL)  # AC-511, kể cả khi chỉ một repo (only) hay một app
    return {**k, **src}


# AC-550 (FR-290): tìm app của cụm ứng với env theo chữ, kể cả app thuộc repo ngoài Project. Một tiến trình con app-tim đọc danh sách gọn của cả cụm
# (một GET /api/v1/applications), đệm 20 giây theo Project và cụm (runner.memo «argo-tim:<cụm>», pham-vi.md); chữ tìm lọc ở cầu, không đi vào argv,
# không làm khoá đệm (runner.memory không dọn khoá hết hạn). Chỉ đọc, không Activity (Q1-5), không ghi argo-tv (AC-511): app tìm thấy không thành app của bảng;
# dòng vừa trả vào argo-ngoai (AC-552) để chỉ đường đọc mở được.
TIM_TTL = 20
TIM_MAX = 50
TIM_Q = re.compile(r"[a-z0-9._-]{3,64}")


def _seen(rows: list, env: str, at=None) -> None:
    """AC-552: nạp đúng các dòng vừa trả cho trang vào argo-ngoai (app -> (ENV, lúc)). Bỏ mục quá OUT_TTL, giữ OUT_MAX mục mới nhất.
    Project đổi hay sửa repo từ lúc tim() bắt đầu thì không ghi."""
    now = time.time()
    with du_an.guard:
        if at is not None and (at.outdated() or at.moved()):
            return
        key = runner.counter_lock("argo-ngoai")
        got = runner.memory.get(key)
        old = {a: v for a, v in (got[1] if got and isinstance(got[1], dict) else {}).items() if now - v[1] <= OUT_TTL}
        for r in rows:
            ten = r.get("ten") if isinstance(r, dict) else ""
            if ten:
                old.pop(ten, None)  # thứ tự của dict là thứ tự thấy: mục vừa thấy về cuối
                old[ten] = (env, now)
        while len(old) > OUT_MAX:
            old.pop(next(iter(old)))
        runner.memory[key] = (now + OUT_TTL, old)  # dict mới mỗi lần ghi: người đọc không thấy dict đang sửa


def _hint(v) -> str:
    """AC-556 (FR-291): goi_y của lệnh con chỉ qua khi là tên repo hợp lệ (du_an.REPO_NAME, không «..»); khác thì rỗng (trang không hiện nút Add)."""
    t = clean(v, 101)  # REPO_NAME ≤ 100: cắt ở 101 để tên quá dài bị từ chối, không bị cắt thành một tên khác
    return t if du_an.REPO_NAME.fullmatch(t) and ".." not in t else ""


def tim(env: str, q: str, new: bool = False) -> dict:
    """GET /argo/tim?env=&q=: app có tên mở đầu «<env>-» khớp q (tên bỏ tiền tố env, hay đoạn cuối một đường ảnh), bỏ app đã có trong bảng của Project.
    q chữ thường 3..64 ký tự [a-z0-9._-], sai thì không gọi Argo (ngan). Xếp: khớp đầu tên, khớp tên, khớp ảnh, rồi theo tên; trần TIM_MAX (con)."""
    e = str(env or "").strip().upper()
    if e not in [str(x).upper() for x in envs()]:
        return {"loi": "env", "cau": READ_TEXT["env"], "env": e}
    q = str(q or "").strip().lower()
    if not TIM_Q.fullmatch(q):
        return {"env": e, "apps": [], "ngan": True}
    st = to_chuc.cluster_state("argo", e)
    head = {"env": e, "cum": st["cum"], "url": st["url"], "not_set": st["not_set"], "token": cum.token_state(e)}
    if st["not_set"]:
        return {**head, "apps": [], "loi": "chua-dat", "cau": cum.NOT_SET_TEXT}
    same = [str(x).upper() for x in envs() if to_chuc.cluster(x) == st["cum"]]
    at = du_an.state()

    def fetch():
        k = child("app-tim", du_an.tag(), ",".join(x.lower() for x in same), *config.SERVICES, limit=120, env=e)
        if k.get("loi"):
            return refusal(str(k["loi"]))
        apps = [{**{f: clean(a.get(f), 253) for f in ("ten", "ns", "du_an_argo", "sync", "health", "ban")}, "chu": clean(a.get("chu"), 300),
                 "anh": [clean(x, 253) for x in (a.get("anh") or [])[:5]], "cua_du_an": bool(a.get("cua_du_an")),
                 "goi_y": _hint(a.get("goi_y")), "vao_bang": bool(a.get("vao_bang"))}
                for a in k.get("apps") or [] if isinstance(a, dict)]
        return {"apps": apps, "con_cum": bool(k.get("con_cum")), "envs": same, "luc": time.strftime("%H:%M")}
    lock = "argo-tim:" + st["cum"]
    k = runner.memo(lock, TIM_TTL, fetch, new)
    if not k.get("loi") and k.get("envs") != same:  # env của cụm đổi (PREPROD uses) trong lúc đệm còn hạn: đọc lại
        k = runner.memo(lock, TIM_TTL, fetch, True)
    if k.get("loi"):
        return {**head, **k, "apps": []}
    pre, rows = e.lower() + "-", []
    for a in k.get("apps") or []:
        ten = a["ten"]
        if not ten.startswith(pre) or a["cua_du_an"]:
            continue
        short = ten[len(pre):].lower()
        if q in short:
            rows.append((0 if short.startswith(q) else 1, ten, {**a, "khop": "ten"}))
            continue
        hit = next((x for x in a["anh"] if q in x.rsplit("/", 1)[-1].lower()), "")
        if hit:
            rows.append((2, ten, {**a, "khop": "anh", "anh_khop": hit}))
    rows.sort(key=lambda r: (r[0], r[1]))
    out = [{f: v for f, v in r[2].items() if f != "cua_du_an"} for r in rows[:TIM_MAX]]
    _seen(out, e, at)
    return {**head, "q": q, "apps": out, "con": len(rows) > TIM_MAX, "con_cum": bool(k.get("con_cum")), "luc": k.get("luc") or ""}


LINK_TTL = 30


def links(app: str) -> dict:
    """FR-196 GET /argo/links?app=: Service nội bộ và HTTPRoute của app (managed-resources). Chỉ đọc, đệm 30 giây theo app."""
    env, refuse = read_target(app)
    if refuse:
        return refuse

    def fetch():
        k = child("links", env.lower(), app, env=env)
        if k.get("loi"):
            return refusal(str(k["loi"]))
        return {"env": env, "app": app, "svc": [{f: clean(x.get(f), 300) for f in ("ten", "ns", "kieu", "url")} | {"port": int(x.get("port") or 0)} for x in k.get("svc") or []],
                "route": [{f: clean(x.get(f), 300) for f in ("ten", "host", "path", "url")} for x in k.get("route") or []]}
    return runner.memo("argo-links:" + app, LINK_TTL, fetch)

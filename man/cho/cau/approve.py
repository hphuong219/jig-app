"""Màn Waiting (FR-215, man/cho): duyệt build đang chờ (Approve, Reject kèm lý do, Approve nhiều) và thay đổi sắp duyệt (FR-53).
Build chờ duyệt và gate đọc qua nguon/jenkins; không gọi mã của màn Jenkins. Đường 1.22 (/duyet, /duyet/tu-choi, /duyet/nhieu không hanh_dong)
còn giữ cho nonprod; build PROD chỉ duyệt trên Waiting (AC-378, Q-F). Không còn phiên PROD (D-77): ghi PROD là gõ env, mã, token và quyền của nguồn."""

from __future__ import annotations

import json

import du_an

from cau import activity, codes, confirm, prod_access, runner
from man.cho.cau import board
from nguon.jenkins import client as jk
from nguon.jenkins import waiting_src

def changes(url: str, new: bool = False) -> dict:
    """FR-53: thay đổi sắp duyệt của một build đang chờ. Tag sắp lên lấy từ chính danh sách chờ duyệt của cầu (không nhận từ trang).
    Tag «đang chạy» là tag của build thành công gần nhất ở env đó (Argo tạm dừng), trang ghi rõ như vậy. Lỗi không bao giờ thành 0 commit."""
    b = next((x for x in jk.pending().get("build", []) if x["url"] == url), None)
    if not b:
        return {"loi": "This build is no longer waiting for approval."}
    ref = b["rc_tag"] if b["env"] not in ("PT",) else b["image_tag"]

    def fetch():
        rc, out = runner.run("thay-doi", url, ref or "", limit=60)
        try:
            k = json.loads(out.strip().splitlines()[-1])
        except (IndexError, ValueError):
            k = None
        if not isinstance(k, dict):
            return {**runner.classify(rc, out), "den": ref}
        for src, name in (("loi_jenkins", "Jenkins"), ("loi_gitlab", "GitLab")):
            if k.get(src):
                k[src] = runner.classify(1, k[src], name)["loi"]
        return k
    return runner.memo(f"thay-doi:{url}:{ref}", 120, fetch, new)


APPROVE_MAX = 20  # một lần gõ mã, mỗi mục vẫn do người dùng tick và vẫn kiểm riêng
OLD_ROUTE_PROD = "Approve PROD builds on Waiting on me. Nothing was sent."


def prod_source(b: dict) -> str | None:
    """AC-389: build ở cụm Jenkins PROD (PROD, PREPROD uses = prod) ghi Activity kèm nguồn để activity điền danh tính C-PROD-1."""
    return "jenkins" if b.get("cum") == "prod" or confirm.norm(b.get("env")) == "PROD" else None


def drop_table(rc: int) -> None:
    """AC-739 (Jenkins P5): answer thành công đổi build trên bảng Status của màn Jenkins. Bỏ đệm mọi khoá `bang`, `bang:<env>` và tăng thế hệ
    (runner.delete_buffer starts), nên Refresh sau đó mở lượt đọc mới, không gộp vào lượt đã chạy trước POST. Khoá đệm của nguon/jenkins/client.status_table."""
    if rc == 0:
        runner.delete_buffer("bang", starts=True)


def answer_build(items: list, url: str, id_input: str, action: str, reason: str = "") -> dict:
    """Mọi điều kiện kiểm lại tại lúc POST vì Jenkins đổi trạng thái được bất cứ lúc nào."""
    b = next((x for x in items if x["url"] == url and x["id"] == id_input), None)
    if not b:
        return {"loi": "This build is no longer waiting for approval."}
    if not b["duoc"]:
        return {"loi": "This build cannot be answered here. Open it in Jenkins."}
    if confirm.norm(b.get("env")) == "PROD":  # AC-378, Q-F: đường 1.22 không gõ env, nên build PROD chỉ duyệt trên Waiting; nonprod như cũ
        return {"loi": OLD_ROUTE_PROD, "url": url}
    if action == "proceed" and not b["gate"]["ok"]:
        return {"loi": ("Gate not passed, so nothing was approved." if not b["gate"].get("loi") else b["gate"]["ly_do"] + " Nothing was approved."), "url": url}
    rc, out = runner.run("answer", url, action, "--input-id", id_input, "--yes", limit=60)
    drop_table(rc)
    activity.log_event("DUYET", b["env"], b["repo"], action, url, "rc=%s" % rc)
    activity.log_action("approve" if action == "proceed" else "reject", activity.write_res(rc, out), nguon=prod_source(b), env=b["env"], repo=b["repo"], doi_tuong=url,
                 ref=b.get("rc_tag") or b.get("image_tag"), gate=("passed" if b["gate"]["ok"] else "") if action == "proceed" else "", ghi_chu=reason[:200])
    if rc == 0:
        return {"ok": True}
    if "không có input" in out:
        return {"loi": "This build is no longer waiting for approval.", "url": url}
    k = runner.classify(rc, out, write=True)
    return {"loi": k["loi"] if k["kieu"] == "khong_ro" else k["loi"] + " Nothing was approved.", "kieu": k["kieu"], "url": url}


def read_error(k: dict, write_jobs: str) -> dict | None:
    """Đọc lại lúc POST mà lỗi thì nói lỗi đọc, không nói mục đã hết chờ (FR-36)."""
    return {"loi": f"{k['loi']} Nothing was {write_jobs}.", "kieu": k.get("kieu", "loi")} if k.get("loi") else None


def approved(url: str, id_input: str, action: str, confirm_code: str) -> dict:
    """GHI: Approve hoặc Reject đúng một build."""
    if action not in ("proceed", "abort"):
        return {"loi": "Invalid action."}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    read = jk.pending(True)
    k = read_error(read, "approved" if action == "proceed" else "rejected") or answer_build(read.get("build", []), url, id_input, action)
    runner.delete_buffer("cho-duyet")
    return k


REASON_MIN = 3


def rejected(url: str, id_input: str, reason: str, confirm_code: str) -> dict:
    """GHI: Reject đúng một build, kèm lý do bắt buộc (prototype P:798). Input step của Jenkins không nhận lý do khi abort,
    nên lý do nằm ở Activity (ghi_chu của dòng reject) cho người khởi chạy đọc; không gửi vào Jenkins."""
    reason = " ".join(str(reason or "").split())
    if len(reason) < REASON_MIN:
        return {"loi": "Write a short reason so the person who started it knows why.", "giu": True}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    read = jk.pending(True)
    k = read_error(read, "rejected") or answer_build(read.get("build", []), url, id_input, "abort", reason)
    runner.delete_buffer("cho-duyet")
    return k


def approved_many(item: list, confirm_code: str) -> dict:
    """GHI: Approve các build người dùng đã tick, gõ mã một lần. Build nào trượt thì chỉ build đó không đi. Không có Reject hàng loạt."""
    item_list = list({(str(x["url"]), str(x["id"])) for x in item})
    if not 1 <= len(item_list) <= APPROVE_MAX:
        return {"loi": f"Tick between 1 and {APPROVE_MAX} builds."}
    refuse = codes.check_code(confirm_code)
    if refuse:
        return {"loi": refuse, "giu": True}
    read = jk.pending(True)
    if read_error(read, "approved"):
        return read_error(read, "approved")
    items = read.get("build", [])
    name = {x["url"]: f"{x['repo']} #{x['so']}" for x in items}
    res = [{"ten": name.get(u, u), **answer_build(items, u, i, "proceed")} for u, i in item_list]
    runner.delete_buffer("cho-duyet")
    return {"kq": res}


# ── Waiting Midnight (FR-176, FR-177): duyệt, từ chối theo lô ngay trên Waiting ──
# Đi qua POST /duyet/nhieu (bí danh /cho/duyet/nhieu) với trường hanh_dong, nên server kiểm mã trước khi gọi (cau/confirm.CODE, AC-264).
# Khác đường 1.22: không chặn theo gate (Q-M3, chốt 30/11 theo prototype), Reject theo lô có lý do ≥ 3 ký tự (M-W2), gõ tên env ở PREPROD, PROD
# (confirm.typed: env chỉ biết sau khi tra build), mọi mục cùng env đang chọn, tối đa 20 mục của một Project (M-W4: Project của header).
# AC-378 (D-77): không còn phiên PROD; PROD chỉ cần gõ env, mã (server), token và quyền của Jenkins PROD.
# AC-377, AC-606 (D-112): build cụm PROD đã tick đọc MỚI quyền submit lúc POST (waiting_src.check_submit, mục đã học 403 đè false); false thì không
# gửi build đó; null (đọc lỗi, quá giờ, Jenkins không trả) vẫn gửi (Q-A), Jenkins là chốt cuối. 403 lúc gửi: client.learn_denied, đọc lại trang.
WAITING_MAX = 20
NO_RIGHT = "Your Jenkins PROD account cannot approve this step."


def denied(b: dict) -> str:
    """AC-377: lý do không gửi vì quyền (rỗng: được gửi). Chỉ build cụm PROD; build không có khoá quyen là chưa rõ, như null."""
    if b.get("cum") != "prod" or (b.get("quyen") or {}).get("submit") is not False:
        return ""
    ly = b.get("ly_do") if isinstance(b.get("ly_do"), dict) else {}
    return str(ly.get("submit") or "").strip() or NO_RIGHT


def answer_waiting(item: list, action: str, env: str, reason: str, d: dict) -> dict:
    """GHI: Approve (proceed) hay Reject (abort) các build người dùng đã tick ở env đang chọn. Mỗi mục kiểm lại tại lúc POST trên lần đọc mới;
    mục trượt không kéo mục khác. Trả {kq: [{url, id, ten, ok|loi}]} hay {loi, giu?, can_go_env?} khi không gửi gì."""
    if action not in ("proceed", "abort"):
        return {"loi": "Invalid action."}
    pairs = list(dict.fromkeys((str(x["url"]), str(x["id"])) for x in item))
    if not 1 <= len(pairs) <= WAITING_MAX:
        return {"loi": f"Tick between 1 and {WAITING_MAX} builds."}
    reason = " ".join(str(reason or "").split())[:200]
    if action == "abort" and len(reason) < REASON_MIN:
        return {"loi": "Write a short reason so the person who started it knows why.", "giu": True}
    env = confirm.norm(env)
    typed = confirm.typed(env, d)
    if typed:
        return {**typed, "giu": True}
    read = waiting_src.read(du_an.code(), "jenkins")
    if "jenkins" in (read.get("loi") or {}):
        k = runner.classify(read.get("rc") or 1, str(read["loi"]["jenkins"]))
        return {"loi": f"{k['loi']} Nothing was {'approved' if action == 'proceed' else 'rejected'}.", "kieu": k["kieu"]}
    code = du_an.code()
    builds = {(b["url"], b["id"]): b for b in read.get("build") or []}
    fresh = waiting_src.check_submit(code, [p for p in pairs if (builds.get(p) or {}).get("cum") == "prod" and builds[p].get("duoc")
                                            and confirm.norm(builds[p]["env"]) == env])
    for p, r in fresh.items():
        if p in builds:
            builds[p] = {**builds[p], "quyen": {"submit": r.get("submit")}, "ly_do": {"submit": str(r.get("ly_do") or "")}, "quyen_luc": r.get("luc") or 0}
    res = []
    for url, id_input in pairs:
        b = builds.get((url, id_input))
        name = f"{b['repo']} #{b['so']}" if b else url
        if not b:
            res.append({"url": url, "id": id_input, "ten": name, "loi": "This build is no longer waiting for approval."})
        elif confirm.norm(b["env"]) != env:
            res.append({"url": url, "id": id_input, "ten": name, "loi": f"This build is on {b['env']}, not {env}. Nothing was sent."})
        elif not b.get("duoc"):
            res.append({"url": url, "id": id_input, "ten": name, "loi": "This build cannot be answered here. Open it in Jenkins."})
        elif denied(b):
            res.append({"url": url, "id": id_input, "ten": name, "loi": f"{denied(b)} Nothing was sent.", "kieu": "quyen"})
        else:
            res.append({"url": url, "id": id_input, "ten": name, **send_answer(b, action, reason)})
    runner.delete_buffer("cho-duyet")
    board.forget(du_an.code(), "jenkins")
    return {"kq": res}


def send_answer(b: dict, action: str, reason: str) -> dict:
    rc, out = runner.run("answer", b["url"], action, "--input-id", b["id"], "--yes", limit=60)
    drop_table(rc)
    activity.log_event("DUYET", b["env"], b["repo"], action, b["url"], "rc=%s" % rc)
    activity.log_action("approve" if action == "proceed" else "reject", activity.write_res(rc, out), nguon=prod_source(b), env=b["env"], repo=b["repo"],
                        doi_tuong=b["url"], ref=b.get("rc_tag") or b.get("image_tag"), ghi_chu=reason)
    if rc == 0:
        return {"ok": True}
    if "không có input" in out:
        return {"loi": "This build is no longer waiting for approval."}
    k = runner.classify(rc, out, write=True)
    if prod_source(b) and k["kieu"] == "quyen":  # AC-606: 403 của Jenkins PROD: đệm quyền của cầu học 10 phút, lượt đọc sau dòng này tắt
        jk.learn_denied(b["url"], b["id"])
        board.forget(du_an.code(), "jenkins")
    elif prod_source(b) and k["kieu"] == "het_han":  # 401: C-PROD-1 kiểm lại (ra het_phien), thanh lô tắt theo nguồn
        prod_access.forget("jenkins")
    done = "approved" if action == "proceed" else "rejected"
    return {"loi": k["loi"] if k["kieu"] == "khong_ro" else f"{k['loi']} Nothing was {done}.", "kieu": k["kieu"]}


def handled(urls: list) -> dict:
    """FR-177: build đã rời hàng chờ mà không phải do mình: ai duyệt hay từ chối. Chỉ URL build của Project này."""
    urls = [u for u in dict.fromkeys(str(x) for x in urls) if u.startswith("http")][:40]
    return {"xu_ly": waiting_src.handled(du_an.code(), urls) if urls else {}}


def view_log(url: str) -> dict:
    """Ngăn kéo log của Waiting: 150 dòng cuối của một build của Project này (như GET /log của màn Jenkins 1.22). Chỉ đọc."""
    known = {b["url"] for b in ((board.cache.get(du_an.code()) or {}).get("jenkins") or (0, 0, {}))[2].get("build") or []}
    if url not in known and not du_an.build_correct(url):  # build ở cụm PROD: chỉ build đang có trên Waiting
        return {"loi": "Only builds of the current project can be viewed."}
    rc, out = runner.run("log", url, "--tail", "150", limit=60)
    if rc != 0:
        return {"loi": runner.classify(rc, out)["loi"]}
    return {"log": out}

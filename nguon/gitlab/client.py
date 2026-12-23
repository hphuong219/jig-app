"""Đọc và ghi GitLab từ cầu (FR-215, nguon/gitlab). Token chỉ ở tiến trình con.
- mr_list(new): MR đang mở của nhóm GitLab của Project, qua jenkins_cfm.py `mr-ds` (runner.run) như 1.22; route `/mr` 1.22 của Git (man/git/cau/__init__.py) và tests/pham_vi.py dùng.
  Bảng Open của màn Git qua mr_page: MR có user_notes_count == 0 không đọc discussions (AC-693).
- mr_rows(pairs, check) (AC-504): kiểm trước khi ghi và đọc lại sau ghi của màn GitLab, chỉ các MR đã tick, một tiến trình gl_cmd.py `mr-mot` đọc song song;
  Waiting (man/cho/cau/mr.py) kiểm Merge bằng mr_rows(check=True) từ AC-697.
- Màn GitLab Midnight (FR-186 đến FR-190) qua nguon/gitlab/gl_cmd.py (run): mr_page(state, new) cho Open, Merged, Closed; mr_row(pid, iid); mr_detail(pid, iid);
  close, merge (squash, xoá nhánh nguồn). Merge của Waiting, merge cũ, tag vẫn qua runner.run (mr-gop, tao-tag của jenkins_cfm.py). Không có approve: duyệt MR làm trên GitLab.
Không câu chữ giao diện: lỗi trả {"loi", "kieu"} theo runner.classify; câu của màn nằm ở man/git/cau.

Hàm công khai: mr_list(new), run(*lệnh), mr_page(state, new), mr_row(pid, iid), mr_close_row(pid, iid), mr_rows(pairs, check), mr_detail(pid, iid, new, pl), drop_pages(), drop_gen(code), drop_details(), close(pid, iid),
accept_mr(pid, iid, sha, squash, delete)."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import time
from pathlib import Path

import cai_dat
import du_an

from cau import config, owner, runner

GL_PY = os.environ.get("CAU_GITLAB_PY", str(Path(__file__).resolve().parent / "gl_cmd.py"))
WRITES = frozenset({"mr-dong", "mr-gop"})  # lệnh ghi của gl_cmd.py
STATES = ("opened", "merged", "closed")
MEMO_S = {"opened": 20, "merged": 60, "closed": 60}


def mr_list(new: bool = False) -> dict:
    """MR đang mở của cả nhóm GitLab của project đang chọn. Chỉ đọc."""
    def fetch():
        rc, out = runner.run("mr-ds", limit=90)
        try:
            k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else None
        except (IndexError, ValueError):
            k = None
        if not isinstance(k, dict):
            return {"mr": [], **runner.classify(rc, out, "GitLab")}
        return {**k, "luc": time.strftime("%H:%M:%S")}
    return runner.memo("mr", 20, fetch, new)


def run(*params: str, limit: int = 90, project: str = "") -> tuple[int, str]:
    """gl_cmd.py trong tiến trình con, Project của phạm vi qua JIG_DU_AN (owner.child_env) như runner.run. Lệnh ghi ngoài phạm vi thì dừng."""
    if params[0] in WRITES:
        owner.need_scope()
    if not (config.SKILLS / "jenkins/scripts/jenkins.py").is_file():
        return 127, config.MISSING_SKILL
    try:
        r = subprocess.run([sys.executable, GL_PY, *params], capture_output=True, text=True, timeout=limit, cwd=str(config.ROOT), env=owner.child_env(project))
    except subprocess.TimeoutExpired:
        return 124, f"Not finished after {limit} s: {' '.join(params[:3])}\n"
    return r.returncode, cai_dat.trim_guide(r.stdout + r.stderr, "Jenkins or GitLab token is missing or rejected. Open Setup.")


def _read(*params: str, limit: int = 90) -> dict:
    rc, out = run(*params, limit=limit)
    try:
        k = json.loads(out.strip().splitlines()[-1]) if rc == 0 else None
    except (IndexError, ValueError):
        k = None
    if not isinstance(k, dict):
        return runner.classify(rc, out, "GitLab")
    return k


def mr_page(state: str, new: bool = False) -> dict:
    """MR theo trạng thái (opened, merged, closed) cho bảng của màn GitLab. Đệm 20 giây (mở), 60 giây (đã merge, đã đóng) theo Project."""
    if state not in STATES:
        return {"mr": [], "loi": "Unknown state.", "kieu": "tu_choi"}

    def fetch():
        k = _read("mr-ds", state, limit=120)
        return {"mr": [], **k} if "loi" in k else {**k, "luc": time.strftime("%H:%M:%S")}
    return runner.memo("mr-" + state, MEMO_S[state], fetch, new, cu_toi_da=300)  # AC-349: bản cũ ≤ 5 phút + làm mới nền


def mr_row(pid: int, iid: int) -> dict:
    """Một MR đọc lại ngay (sau ghi, hay kiểm trước ghi). {"mr": hàng} hay {"loi", "kieu"}; MR ngoài Project là tu_choi 404."""
    return _read("mr-mot", str(int(pid)), str(int(iid)), limit=60)


def mr_close_row(pid: int, iid: int) -> dict:
    """AC-694 (FR-314): MR đọc lại trước Close, chỉ một GET chi tiết (không approvals, không discussions). Khuôn như mr_row; nguoi_duyet, can, duoc rỗng."""
    return _read("mr-mot", "--dong", str(int(pid)), str(int(iid)), limit=60)


def mr_rows(pairs: list, check: bool = True) -> dict:
    """AC-504 (FR-272): các MR đã tick [(pid, iid)] trong một tiến trình con, đọc song song. {"mr": [hàng], "loi_repo": {}} (khuôn của mr_list) hay {"loi", "kieu"}.
    MR 404, ngoài Project, không còn mở: không có hàng. Đọc chi tiết lỗi: hàng {pid, iid, repo: "", loi}. check: kiểm trước khi ghi, không đọc discussions."""
    return _read("mr-mot", *(["--kiem"] if check else []), *[f"{int(p)}:{int(i)}" for p, i in pairs], limit=90)


DETAIL_S = 60  # AC-347 (FR-225): ngăn kéo mở lại cùng MR trong 60 giây đọc từ đệm
DETAIL = "mr-xem-"


def mr_detail(pid: int, iid: int, new: bool = False, pl: int = 0) -> dict:
    """Ngăn kéo: đệm 60 giây theo Project và MR, lượt đọc trùng gộp (runner.memo); lỗi không đệm. Bản đệm dùng chung: hàm gọi chép trước khi sửa.
    AC-695: pl (id pipeline của hàng, 0 là không có) cho job đọc cùng vòng với chi tiết. Khoá đệm không gồm pl: kết quả không phụ thuộc pl
    (gl_cmd so pl với head pipeline của chi tiết), nên lượt mang pl khác gộp vào lượt đang chạy vẫn đúng."""
    return runner.memo(f"{DETAIL}{int(pid)}-{int(iid)}", DETAIL_S,
                       lambda: _read("mr-xem", str(int(pid)), str(int(iid)), str(max(int(pl or 0), 0)), limit=90), new)


def drop_details() -> None:
    """Bỏ đệm ngăn kéo của mọi MR của Project đang dùng (sau ghi, hay Refresh của bảng).
    AC-716 (FR-318): qua runner.delete_buffer theo tiền tố, nên khoá đang có lượt mr-xem chạy (chưa có mục đệm) cũng tăng thế hệ
    và lượt đó về sau không ghi lại bản cũ."""
    runner.delete_buffer(DETAIL, starts=True)


_drops: dict[str, int] = {}  # AC-748: mã Project → số lần drop_pages() đã chạy cho Project đó; chỉ tăng, không bỏ khi đổi hay xoá Project (tránh ABA)
_drops_lock = threading.Lock()  # khoá lá: thân chỉ đọc/ghi _drops, không gọi hàm nào khác


def drop_pages() -> None:
    """Sau mỗi lệnh ghi: bỏ đệm danh sách MR của Project (cả danh sách 1.22 của Waiting) và đệm ngăn kéo (AC-347).
    AC-748: xong mới tăng thế hệ drop_gen của Project, để ai thấy thế hệ mới thì đệm cũ đã bị bỏ."""
    for s in STATES:
        runner.delete_buffer("mr-" + s)
    runner.delete_buffer("mr")
    drop_details()
    code = du_an.code()
    with _drops_lock:
        _drops[code] = _drops.get(code, 0) + 1


def drop_gen(code: str) -> int:
    """AC-748: thế hệ ghi MR của Project `code` (0 khi chưa có lần drop_pages() nào). Waiting so số này với lúc đệm nguồn gitlab;
    khác thì đọc lại GitLab, không đợi hết hạn. Chỉ đọc, không cần phạm vi Project."""
    with _drops_lock:
        return _drops.get(code, 0)


def close(pid: int, iid: int) -> tuple[int, str]:
    return run("mr-dong", str(int(pid)), str(int(iid)), limit=60)


def accept_mr(pid: int, iid: int, sha: str, squash: bool | None, delete: bool | None) -> tuple[int, str]:
    """Merge (GitLab gọi là accept) một MR đúng sha. squash, delete None: giữ cài đặt của MR (không gửi trường đó)."""
    f = lambda v: "-" if v is None else "1" if v else "0"
    return run("mr-gop", str(int(pid)), str(int(iid)), sha, f(squash), f(delete), limit=90)

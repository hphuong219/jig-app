#!/usr/bin/env python3
"""FR-301 (PRD ssh-gitlab-login 2026-12-15): tự login GitLab khi mở tab SSH. Mỗi AC một nhóm ca; đối số là mã AC cần chạy (không có thì chạy hết).

AC-641 (D-G4): công tắc theo Host «Sign in to GitLab when a terminal opens», mặc định BẬT với mọi env.
- Lưu ở $CAU_SSH_DK/gitlab-login.json (config.SSH_CONTROL_DIR), chỉ chứa {host: false} cho Host đã tắt; bật lại thì xoá khoá.
- Không đọc, không ghi nhãn env (add_host.host_env, env_tags không được gọi), không Setup.
- jig-fork có CAU_SSH_DK riêng nên tệp riêng: tắt ở Jig không tắt ở fork.
- Route POST /ssh/gitlab-login {host, bat}; Host đã tắt đọc ở GET /ssh/them-host (gitlab_tat).
Không cần Host hay tmux thật, không chạy gitlab-login.

    python3 man/ssh/tests/ssh_gitlab_login.py AC-641
"""
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
TMP = Path(os.path.realpath(tempfile.mkdtemp(prefix="jgl")))
os.environ["CAU_SSH_DK"] = str(TMP / "dk")
os.environ["CAU_SSH_CONFIG"] = str(TMP / "ssh" / "config")
os.environ["CAU_NHAT_KY"] = str(TMP / "nk.log")
os.environ["CAU_THAO_TAC"] = str(TMP / "tt.jsonl")
(TMP / "ssh").mkdir()
# Host mang nhãn env theo cả hai đường: dòng `# jig env=` và đoán theo tên
(TMP / "ssh" / "config").write_text("# jig env=PROD\nHost prod-app-01\n  HostName 10.0.0.1\n# jig env=DEV\nHost dev-app-01\n  HostName 10.0.0.2\n"
                                    "Host uat-app-01\n  HostName 10.0.0.3\nHost plain\n  HostName 10.0.0.4\n")
from cau import config  # noqa: E402
from man.ssh.cau import ROUTES, add_host, workspace  # noqa: E402

WANT = set(sys.argv[1:])
HOSTS = ["prod-app-01", "dev-app-01", "uat-app-01", "plain"]
broken_set = []


def check(code: str, name: str, correct: bool, detail=None) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + ("" if correct or detail is None else f"  {detail!r}"))
    if not correct:
        broken_set.append(code)


class FakeHandler:
    def __init__(self):
        self.reply = None

    def _json(self, d):
        self.reply = d


def route(method: str, path: str, body) -> dict:
    h = FakeHandler()
    ROUTES[(method, path)](h, body)
    return h.reply


def file_data():
    f = workspace.GITLAB_LOGIN_FILE
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def ac641() -> None:
    C = "AC-641"
    check(C, "tệp nằm đúng $CAU_SSH_DK/gitlab-login.json (config.SSH_CONTROL_DIR)",
          workspace.GITLAB_LOGIN_FILE == config.SSH_CONTROL_DIR / "gitlab-login.json" == TMP / "dk" / "gitlab-login.json", str(workspace.GITLAB_LOGIN_FILE))

    # Không đọc nhãn env: mọi đường của công tắc chạy khi host_env, env_tags nổ
    real = add_host.host_env, add_host.env_tags
    envs = {h: add_host.host_env(h) for h in HOSTS}

    def boom(*a, **k):
        raise AssertionError("công tắc GitLab không được đọc nhãn env")
    add_host.host_env = add_host.env_tags = boom
    try:
        check(C, "mặc định BẬT cho mọi Host, kể cả Host mang nhãn PROD, DEV; đọc không tạo tệp",
              all(workspace.gitlab_login_on(h) for h in HOSTS) and workspace.gitlab_login_off() == [] and file_data() is None, envs)
        r = route("POST", "/ssh/gitlab-login", {"host": "prod-app-01", "bat": False})
        check(C, "tắt Host PROD: tệp chỉ {prod-app-01: false}, chỉ Host đó tắt, phản hồi kèm danh sách tắt",
              r == {"ok": True, "tat": ["prod-app-01"]} and file_data() == {"prod-app-01": False}
              and not workspace.gitlab_login_on("prod-app-01") and all(workspace.gitlab_login_on(h) for h in HOSTS[1:]), [r, file_data()])
        mode = stat.S_IMODE(workspace.GITLAB_LOGIN_FILE.stat().st_mode)
        check(C, "tệp quyền 600, không có tệp tạm sót lại", mode == 0o600 and not workspace.GITLAB_LOGIN_FILE.with_suffix(".tmp").exists(), oct(mode))
        route("POST", "/ssh/gitlab-login", {"host": "dev-app-01", "bat": False})
        route("POST", "/ssh/gitlab-login", {"host": "dev-app-01", "bat": False})
        check(C, "tắt hai lần vẫn một khoá; tệp không bao giờ có true", file_data() == {"prod-app-01": False, "dev-app-01": False}, file_data())
        r = route("POST", "/ssh/gitlab-login", {"host": "prod-app-01", "bat": True})
        check(C, "bật lại thì xoá khoá (không ghi true)", r == {"ok": True, "tat": ["dev-app-01"]} and file_data() == {"dev-app-01": False}
              and workspace.gitlab_login_on("prod-app-01"), [r, file_data()])
        route("POST", "/ssh/gitlab-login", {"host": "dev-app-01", "bat": True})
        check(C, "bật lại Host cuối: tệp rỗng {}", file_data() == {}, file_data())
        before = file_data()
        bad = [route("POST", "/ssh/gitlab-login", b) for b in ({"host": "khong-co", "bat": False}, {"host": "", "bat": False},
                                                                {"host": "plain", "bat": "false"}, {"host": "plain", "bat": 0}, {"host": "plain"})]
        check(C, "Host ngoài ~/.ssh/config, thiếu host, bat không phải bool: từ chối, tệp không đổi", all(x.get("loi") and not x.get("ok") for x in bad) and file_data() == before, bad)
    finally:
        add_host.host_env, add_host.env_tags = real
    info = route("GET", "/ssh/them-host", {})  # trang Add host vẫn đọc env như cũ; phần gitlab_tat thì không
    check(C, "GET /ssh/them-host đọc được danh sách tắt (gitlab_tat) cho trang", info.get("gitlab_tat") == [], info.get("gitlab_tat"))
    route("POST", "/ssh/gitlab-login", {"host": "uat-app-01", "bat": False})
    info = route("GET", "/ssh/them-host", {})
    check(C, "GET /ssh/them-host sau khi tắt: gitlab_tat == [uat-app-01], các khoá cũ (env_host) giữ nguyên",
          info.get("gitlab_tat") == ["uat-app-01"] and "env_host" in info and "bastion" in info, info.get("gitlab_tat"))
    log = (TMP / "nk.log").read_text(encoding="utf-8") if (TMP / "nk.log").exists() else ""
    check(C, "nhật ký cầu ghi SSH-GITLAB-CONG-TAC <host> bat|tat", "SSH-GITLAB-CONG-TAC uat-app-01 tat" in log and "SSH-GITLAB-CONG-TAC prod-app-01 bat" in log, log[-300:])

    # Tệp hỏng hay sửa tay sai khuôn: không sập, coi là BẬT; chỉ false (đúng kiểu) mới là tắt
    for text in ("{not json", "[1,2]", '{"plain": true, "uat-app-01": 0, "dev-app-01": "false", "../x": false, "prod-app-01": false}'):
        workspace.GITLAB_LOGIN_FILE.write_text(text, encoding="utf-8")
        on = {h: workspace.gitlab_login_on(h) for h in HOSTS}
        want = {h: h != "prod-app-01" or not text.startswith('{"plain"') for h in HOSTS}
        check(C, f"tệp sửa tay {text[:24]!r}: chỉ khoá false đúng tên Host mới tắt, còn lại BẬT", on == want, on)
    r = route("POST", "/ssh/gitlab-login", {"host": "plain", "bat": False})
    check(C, "ghi sau khi tệp bị sửa tay: dọn khoá rác, chỉ còn {host: false}", file_data() == {"prod-app-01": False, "plain": False}, file_data())

    # jig-fork: CAU_SSH_DK riêng (build-app.sh) nên tệp riêng. Tắt ở Jig, fork vẫn BẬT; fork tắt Host khác, Jig không thấy
    fork = TMP / "fork-dk"
    code = ("import sys, json; from man.ssh.cau import workspace as w; print(json.dumps([str(w.GITLAB_LOGIN_FILE), w.gitlab_login_on('plain'), "
            "w.gitlab_login_on('prod-app-01'), w.ssh_gitlab_login_set('dev-app-01', False)]))")
    env = {**os.environ, "CAU_SSH_DK": str(fork), "CAU_NHAT_KY": str(TMP / "fork.log"), "PYTHONPATH": str(ROOT)}
    p = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, cwd=ROOT, timeout=60)
    try:
        out = json.loads(p.stdout.strip().splitlines()[-1])
    except (ValueError, IndexError):
        out = [p.stdout, p.stderr[-400:]]
    check(C, "jig-fork (CAU_SSH_DK khác): tệp riêng, Host Jig đã tắt vẫn BẬT ở fork; fork tắt dev-app-01 không chạm tệp Jig",
          out[:3] == [str(fork / "gitlab-login.json"), True, True] and json.loads((fork / "gitlab-login.json").read_text()) == {"dev-app-01": False}
          and workspace.gitlab_login_on("dev-app-01") and file_data() == {"prod-app-01": False, "plain": False}, out)

    # Không Setup, không nhãn env trong mã của công tắc
    src = (ROOT / "man/ssh/cau/workspace.py").read_text(encoding="utf-8")
    part = src[src.index("def gitlab_login_off"):src.index("def ssh_gitlab_login_set")]
    part += src[src.index("def ssh_gitlab_login_set"):]
    check(C, "mã công tắc không gọi env/Setup/Keychain (host_env, env_tags, setup, keychain)",
          not any(w in part for w in ("host_env", "env_tags", "setup", "keychain", "du_an")))


GROUPS = {"AC-641": ac641}
try:
    for k, fn in GROUPS.items():
        if not WANT or k in WANT:
            fn()
    unknown = WANT - set(GROUPS)
    if unknown:
        print("HONG không có nhóm ca cho " + ", ".join(sorted(unknown)))
        broken_set.append("?")
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print(f"{'HONG' if broken_set else 'ok'}: {len(broken_set)} ca hỏng")
sys.exit(1 if broken_set else 0)

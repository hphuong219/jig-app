#!/usr/bin/env python3
"""FR-171 (AC-264) phần cầu của màn SSH: lưu, tạo, đổi tên, xoá, tải lên tệp trên Host PREPROD, PROD phải gõ tên env (trường xac_nhan, header
X-Fa-Xac-Nhan cho /ssh/len), kể cả khi trang gửi thẳng; env thấp không đòi; SSH không hỏi mã. Env của host: dòng `# jig env=` của Add host,
không có thì đoán theo một đoạn tên (add_host.host_env), cùng bảng trang đọc ở GET /ssh/them-host (env_host). Không cần Host: hàm của màn là đồ giả."""
import io
import os
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
sys.path.append(str(Path(__file__).resolve().parents[3] / "tests"))
import co_lap  # noqa: F401  nhật ký, ~/.config, socket tmux ở chỗ tạm; trước khi nạp cầu
TMP = Path(tempfile.mkdtemp(prefix="jxn")).resolve()
os.environ["CAU_SSH_DK"] = str(TMP / "dk")
os.environ["CAU_SSH_CONFIG"] = str(TMP / "ssh" / "config")  # không đụng ~/.ssh/config thật
from man.ssh.cau import RAW_POST, ROUTES, add_host, files  # noqa: E402

broken_set = []


def check(code: str, name: str, correct: bool) -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}")
    if not correct:
        broken_set.append(code)


class H:
    """Đồ giả của bộ xử lý HTTP: _json ghi lại phản hồi; headers, rfile cho đường thân thô."""

    def __init__(self, headers=None, body=b""):
        self.headers, self.rfile, self.out = headers or {}, io.BytesIO(body), None

    def _json(self, v):
        self.out = v
        return v


ran = []
files.ssh_save = lambda *a: ran.append(("luu", a[0])) or {"ok": True, "ban": "1 1"}
files.ssh_create = lambda *a: ran.append(("tao", a[0])) or {"ok": True}
files.ssh_rename = lambda *a: ran.append(("doi-ten", a[0])) or {"ok": True}
files.ssh_delete = lambda *a: ran.append(("xoa", a[0])) or {"ok": True}
files.ssh_upload = lambda h: ran.append(("len", h.headers.get("X-Fa-Host"))) or {"ok": True}
files.ssh_upload_folder = lambda d: ran.append(("len-thu-muc", d.get("host"))) or {"ok": True}  # AC-759 (FR-319): kiem, tao, xong của Upload Folder

try:
    sshd = TMP / "ssh"
    sshd.mkdir()
    (sshd / "config").write_text("Include ~/.ssh/jig_hosts\nHost cfm-prod-app-01 cfm-preprod-db uat-app-01 nonprod-tool web7\n  User u\n")
    (sshd / "jig_hosts").write_text("# jig env=PROD\nHost web7\n  HostName web7\n  ProxyJump b\n")
    check("FR-171", "env của host: đoạn tên prod, preprod; nonprod không là PROD; dòng # jig env= thắng tên",
          [add_host.host_env(h) for h in ("cfm-prod-app-01", "cfm-preprod-db", "uat-app-01", "nonprod-tool", "web7")] == ["PROD", "PREPROD", "UAT", "", "PROD"])
    info = add_host.ssh_hosts_info()
    check("FR-171", "GET /ssh/them-host: env_host cho mọi host trang cần (cùng hàm với cầu)",
          info["env_host"] == {"cfm-prod-app-01": "PROD", "cfm-preprod-db": "PREPROD", "uat-app-01": "UAT", "web7": "PROD"} and info["env"] == {"web7": "PROD"})

    body = {"duong": "/home/u/a.txt", "chu": "x", "ban": "1 1", "cha": "/home/u", "ten": "b", "kieu": "tep", "ma": "m"}
    for path in ("/ssh/luu", "/ssh/tao", "/ssh/doi-ten", "/ssh/xoa", "/ssh/len-thu-muc"):
        f = ROUTES[("POST", path)]
        code = "AC-759" if path == "/ssh/len-thu-muc" else "FR-171"
        ran.clear()
        r = f(H(), {**body, "host": "cfm-prod-app-01"})
        check(code, f"{path} host PROD thiếu tên env: từ chối, không gửi gì tới Host", r == {"loi": "Type PROD to confirm. Nothing was sent.", "can_go_env": "PROD"} and not ran)
        r = f(H(), {**body, "host": "cfm-preprod-db", "xac_nhan": "prod"})
        check(code, f"{path} host PREPROD gõ sai env: từ chối", r.get("can_go_env") == "PREPROD" and not ran)
        r = f(H(), {**body, "host": "web7", "xac_nhan": "prod"})
        check(code, f"{path} env theo dòng # jig env=, so chữ hoa (M-SM7): gõ prod được", r.get("ok") is True and ran == [(path[5:], "web7")])
        ran.clear()
        r = f(H(), {**body, "host": "uat-app-01"})
        check(code, f"{path} env thấp: không đòi gõ env, không đòi mã (Q-M2)", r.get("ok") is True and ran == [(path[5:], "uat-app-01")])

    up = RAW_POST["/ssh/len"]
    ran.clear()
    h = H({"X-Fa-Host": "cfm-prod-app-01", "Content-Length": "5"}, b"hello")
    r = up(h)
    check("FR-171", "/ssh/len host PROD thiếu header X-Fa-Xac-Nhan: từ chối, vẫn đọc hết thân", r.get("can_go_env") == "PROD" and not ran and h.rfile.read() == b"")
    r = up(H({"X-Fa-Host": "cfm-prod-app-01", "X-Fa-Xac-Nhan": "PROD", "Content-Length": "5"}, b"hello"))
    check("FR-171", "/ssh/len host PROD gõ PROD: tải lên", r.get("ok") is True and ran == [("len", "cfm-prod-app-01")])
    ran.clear()
    r = up(H({"X-Fa-Host": "uat-app-01", "Content-Length": "1"}, b"x"))
    check("FR-171", "/ssh/len env thấp: tải lên ngay", r.get("ok") is True and ran == [("len", "uat-app-01")])
finally:
    shutil.rmtree(TMP, ignore_errors=True)

print(f"\n{'HONG: ' + ', '.join(sorted(set(broken_set))) if broken_set else 'xanh'}")
sys.exit(1 if broken_set else 0)

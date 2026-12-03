#!/usr/bin/env python3
"""AC-170 (FR-83): bộ dò công cụ do_may.py và phần của cầu (Setup, SSH). HOME, PATH, thư mục quen, login shell đều giả;
không cần Mac, không đụng ~/.config/fa-cau thật. Mỗi kiểm in một dòng theo mã đơn vị. `python3 tests/do_may.py AC-170`.
AC-335 (FR-220): ca brew của Install AWS tools không phụ thuộc máy (boto3, Homebrew thật)."""
import json
import os
import shutil
import stat
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-dm-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
for d in ("h", "a", "b", "c", "sh", "rong"):
    (T / d).mkdir()
ORIG_PATH = os.environ["PATH"]
os.environ.update(HOME=str(T / "h"), CAU_CONG_CU_TEP=str(T / "h/cfg/cong-cu.json"), CAU_CONG_CU_THU_MUC="", CAU_CONG_CU_SHELL="", PATH=str(T / "rong"),
                  CAU_MA_TEP=str(T / "h/ma.json"), CAU_NHAT_KY=str(T / "h/nk.log"), CAU_KHOA_APP_TEP=str(T / "h/khoa"), CAU_SSH_CONFIG=str(T / "h/ssh_config"),
                  CAU_SSH_DK=str(T / "h/dk"), DEVOPS_TOOL_HOME=str(T / "h/goc"))
for k in ("CAU_TMUX", "CAU_TTYD", "CAU_NODE", "CAU_AWS", "CAU_BREW", "CAU_SSH_BIN", "CAU_PYTHON"):
    os.environ.pop(k, None)
import do_may as M  # noqa: E402

broken = []
only = sys.argv[1:]


def check(code: str, name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + (f"  ({more})" if more and not correct else ""))
    if not correct:
        broken.append(code)


def tool(d: str, name: str, says: str, run: bool = True) -> str:
    """Công cụ giả: in câu phiên bản như công cụ thật (ssh in ra stderr)."""
    p = T / d / name
    p.write_text(f"#!/bin/sh\necho '{says}' >&2\necho '{says}'\n")
    p.chmod(0o755 if run else 0o644)
    return str(p)


def fresh(**env) -> None:
    for k in ("PATH", "CAU_CONG_CU_THU_MUC", "CAU_CONG_CU_SHELL", "CAU_TMUX"):
        os.environ.pop(k, None)
    os.environ.update({"PATH": str(T / "rong"), "CAU_CONG_CU_THU_MUC": "", "CAU_CONG_CU_SHELL": "", **env})
    M._shell_path = None
    M.cache_file().unlink(missing_ok=True)


cache = lambda: json.loads(M.cache_file().read_text()) if M.cache_file().is_file() else {}

# ── 1. giả PATH, giả thư mục quen, không có công cụ ───────────────────────────────────────────────────────────
tm_a = tool("a", "tmux", "tmux 3.5a")
ttyd_b = tool("b", "ttyd", "ttyd version 1.7.7-")
fresh(PATH=str(T / "a"))
check("AC-170", "tmux trong PATH giả được tìm thấy, nguồn path", M.locate("tmux") == (tm_a, "path"))
fresh(CAU_CONG_CU_THU_MUC=f"{T / 'c'}:{T / 'b'}")
check("AC-170", "PATH trống, ttyd ở thư mục quen thứ hai, nguồn thu-muc", M.locate("ttyd") == (ttyd_b, "thu-muc"))
fresh()
r = M.row("tmux")
check("AC-170", "không có công cụ: không đường, co=false, có cách cài", M.locate("tmux") == (None, "") and r["co"] is False and r["cai"] == "brew install tmux")
check("AC-170", "không có thì path_of là tên trần, không lấy /opt/homebrew cũ: gọi ra OSError, chỗ gọi báo chưa cài", M.path_of("tmux") == "tmux" and M.path_of("node") == "node")
tool("a", "node", "v22.1.0", run=False)
fresh(PATH=str(T / "a"))
check("AC-170", "tệp không có quyền chạy không tính là có", M.find("node") is None)
os.environ.pop("CAU_CONG_CU_THU_MUC")
dirs = M.usual_dirs()
os.environ["CAU_CONG_CU_THU_MUC"] = ""
check("AC-170", "mặc định thư mục quen có Homebrew Apple Silicon trước Intel, rồi ~/.local/bin", dirs.index("/opt/homebrew/bin") < dirs.index("/usr/local/bin") and str(T / "h/.local/bin") in dirs)

# ── 2. biến CAU_* thắng ────────────────────────────────────────────────────────────────────────────────────────
tm_c = tool("c", "tmux", "tmux 3.4")
fresh(PATH=str(T / "a"), CAU_TMUX=tm_c)
check("AC-170", "CAU_TMUX thắng PATH", M.locate("tmux") == (tm_c, "env"))
fresh(PATH=str(T / "a"), CAU_TMUX=str(T / "khong-co"))
check("AC-170", "CAU_TMUX trỏ tệp không có: báo không có, không lặng lẽ lấy tmux khác", M.locate("tmux") == (None, "env") and M.path_of("tmux") == str(T / "khong-co"))
os.environ.pop("CAU_TMUX")

# ── 3. cache: ghi lúc dò, cache cũ trỏ tệp đã mất ───────────────────────────────────────────────────────────────
fresh(PATH=str(T / "a"))
before = int(time.time())
M.scan()
c = cache()
check("AC-170", "scan ghi cache: đường, lúc dò, nguồn tu-dong", c.get("tmux", {}).get("duong") == tm_a and c["tmux"]["luc"] >= before and c["tmux"]["nguon"] == "tu-dong",
      json.dumps(c))
check("AC-170", "cache 600 trong thư mục 700", stat.S_IMODE(M.cache_file().stat().st_mode) == 0o600 and stat.S_IMODE(M.cache_file().parent.stat().st_mode) == 0o700)
check("AC-170", "công cụ không có thì không ghi dòng rác", "ttyd" not in c and "aws" not in c)
os.environ["PATH"] = str(T / "rong")
check("AC-170", "mở lại cầu với PATH trống vẫn có tmux nhờ cache", M.locate("tmux") == (tm_a, "cache"))
M.cache_file().write_text(json.dumps({"tmux": {"duong": str(T / "da-xoa/tmux"), "luc": 1, "nguon": "tu-dong"}, "ttyd": {"duong": str(T / "da-xoa/ttyd"), "luc": 1, "nguon": "nguoi-dung"}}))
os.environ["CAU_CONG_CU_THU_MUC"] = str(T / "b")
check("AC-170", "cache cũ trỏ tệp đã mất: bỏ qua, dò tiếp ra thư mục quen", M.locate("ttyd") == (ttyd_b, "thu-muc") and M.locate("tmux") == (None, ""))
M.scan()
c = cache()
check("AC-170", "scan bỏ dòng chết, ghi đường mới", c.get("ttyd", {}).get("duong") == ttyd_b and "tmux" not in c, json.dumps(c))
M.cache_file().write_text("{không phải json")
check("AC-170", "cache hỏng không làm văng", M.read_cache() == {} and M.locate("ttyd")[0] == ttyd_b)

# ── 4. login shell: chỉ khi deep, có hạn giờ, một lần mỗi tiến trình ────────────────────────────────────────────
tool("sh", "aws", "aws-cli/2.17.0 Python/3.12")
sh = T / "zsh-gia"
sh.write_text(f'#!/bin/sh\nprintf "%s|\\n" "$1" >> "{T}/sh-goi"\necho "chào từ .zshrc"\nprintf "\\n{M.MARK}/khong/co:{T / "sh"}{M.MARK}\\n"\n')
sh.chmod(0o755)
fresh(CAU_CONG_CU_SHELL=str(sh))
check("AC-170", "không deep thì không gọi shell", M.find("aws") is None and not (T / "sh-goi").exists())
check("AC-170", "deep: PATH của login shell, gọi -ilc", M.locate("aws", deep=True) == (str(T / "sh/aws"), "shell") and "-ilc" in (T / "sh-goi").read_text())
M.find("tmux", deep=True)
M.find("node", deep=True)
check("AC-170", "shell chỉ hỏi một lần cho mọi công cụ", len((T / "sh-goi").read_text().splitlines()) == 1)
treo = T / "zsh-treo"
treo.write_text(f"#!/bin/sh\n/bin/sleep 20 &\necho $! > {T}/con-treo\nwait\n")  # đường tuyệt đối: PATH của test trống
treo.chmod(0o755)
fresh(CAU_CONG_CU_SHELL=str(treo))
t0 = time.time()
got = M.find("aws", deep=True)
check("AC-170", "shell treo: hết 3 s thì bỏ, không có công cụ", got is None and 2.5 < time.time() - t0 < 4.5, f"{time.time() - t0:.1f}s")
con = int((T / "con-treo").read_text())
time.sleep(0.2)
try:
    os.kill(con, 0)
    alive = Path(f"/proc/{con}/stat").is_file() and Path(f"/proc/{con}/stat").read_text().split()[2] != "Z"
except ProcessLookupError:
    alive = False
check("AC-170", "shell treo: tiến trình con của shell cũng bị giết, không mồ côi", not alive)

# ── 5. nhập ở Setup: kiểm rồi mới lưu ───────────────────────────────────────────────────────────────────────────
fresh(PATH=str(T / "a"))
wrong = tool("c", "khong-phai", "hello")
k1, k2, k3, k4 = M.check("tmux", str(T / "khong/co")), M.check("tmux", wrong), M.check("tmux", "tuong-doi/tmux"), M.check("ttyd", tm_a)
tool("c", "noexec", "tmux 3.4", run=False)
k5 = M.check("tmux", str(T / "c/noexec"))
check("AC-170", "đường sai: không có tệp, không phải tmux, không tuyệt đối, sai công cụ, không chạy được đều báo", all(k.get("loi") for k in (k1, k2, k3, k4, k5)),
      json.dumps([k1, k2, k3, k4, k5]))
check("AC-170", "đường sai không ghi gì vào cache", cache() == {})
k = M.check("tmux", tm_c)
check("AC-170", "đường đúng: lưu nguồn nguoi-dung, trả đường và phiên bản", k.get("ok") and k["duong"] == tm_c and k["phien_ban"] == "tmux 3.4" and cache()["tmux"]["nguon"] == "nguoi-dung")
check("AC-170", "đường người dùng thắng PATH", M.locate("tmux") == (tm_c, "nguoi-dung"))
M.scan(new=True)
check("AC-170", "dò lại từ đầu vẫn giữ đường người dùng", cache()["tmux"]["duong"] == tm_c)
ssh_gia = tool("c", "ssh", "OpenSSH_9.8p1, LibreSSL 3.3.6")
check("AC-170", "ssh in phiên bản ra stderr vẫn nhận", M.check("ssh", ssh_gia).get("ok") is True)
k = M.check("tmux", "")
check("AC-170", "ô trống + Check: bỏ đường người dùng, về đường tự dò", k.get("ok") and k["duong"] == tm_a and (cache().get("tmux") or {}).get("nguon") != "nguoi-dung", json.dumps(k))
M.check("tmux", tm_c)
Path(tm_c).rename(tm_c + ".cu")
check("AC-170", "đường người dùng đã mất: về đường tự dò", M.locate("tmux") == (tm_a, "path"))
Path(tm_c + ".cu").rename(tm_c)
check("AC-170", "path_env có thư mục của công cụ đã dò, trước PATH", M.path_env().split(":")[0] in (str(T / "a"), str(T / "c")) and str(T / "c") in M.path_env())
check("AC-170", "check từ chối tên lạ", M.check("rm", "/bin/rm").get("loi") == "Unknown tool.")

# macOS chưa có Command Line Tools: /usr/bin/python3 chỉ là vỏ bật hộp cài Xcode, không được tính là có
if Path("/usr/bin/python3").is_file():
    fresh(PATH="/usr/bin")
    # AC-335: bỏ bước dang-chay (sys.executable) để đo đúng /usr/bin/python3 cả khi cầu chạy bằng python3 Homebrew trên Mac
    orig_plat, orig_exe, M.sys.platform, M.sys.executable, M._clt[:] = M.sys.platform, M.sys.executable, "darwin", "", [False]
    M.cache_file().parent.mkdir(parents=True, exist_ok=True)
    M.cache_file().write_text(json.dumps({"python3": {"duong": "/usr/bin/python3", "luc": 1, "nguon": "tu-dong"}}))
    stub = M.find("python3")
    M._clt[:] = [True]
    real = M.find("python3")
    M.sys.platform, M.sys.executable = orig_plat, orig_exe
    M._clt.clear()
    check("AC-170", "python3: /usr/bin/python3 khi chưa có CLT không tính (kể cả trong cache), có CLT thì dùng", stub is None and real == "/usr/bin/python3", f"{stub} {real}")

# python3 là chính tiến trình đang chạy cầu: Setup báo đúng bản đang chạy, không ghi vào cache (app tìm python3 theo cách riêng)
fresh(PATH="/usr/bin")
M.scan(new=True)
check("AC-170", "python3 báo đúng tiến trình đang chạy cầu (nguồn dang-chay), không ghi vào cache",
      M.locate("python3") == (sys.executable, "dang-chay") and "python3" not in cache(), f"{M.locate('python3')} {cache().get('python3')}")

# ── 6. cầu: Setup, SSH, aws, brew ───────────────────────────────────────────────────────────────────────────────
fresh(PATH=str(T / "rong"))
(T / "h/ssh_config").write_text("Host thu\n  HostName 127.0.0.1\n")
os.environ["PATH"] = ORIG_PATH  # import cầu cần python và lệnh hệ thống
import devops_cau as C  # noqa: E402
from cau import config  # noqa: E402
from cau import tools as setup  # noqa: E402  FR-215: dò công cụ ở lõi (cau/tools.py)
from man.ssh.cau import terminal  # noqa: E402
import cai_dat  # noqa: E402

os.environ["PATH"] = str(T / "rong")
config.TERM_MODE = "ttyd"  # FR-89: pty là mặc định; các kiểm AC-170 dưới đây đo đường ttyd (start_ttyd giả). Đường pty: tests/pty_mac_dinh.py (AC-185)
config.TMUX, terminal.TTYD = str(T / "khong/tmux"), str(T / "khong/ttyd")
st = C.setup_status()
check("AC-170", "Setup có hàng cho tmux, ttyd, ssh, aws, brew, node, python3", [x["ten"] for x in st["cong_cu"]] == ["tmux", "ttyd", "ssh", "aws", "brew", "node", "python3"])
check("AC-170", "Setup: tmux Not found kèm cách cài", next(x for x in st["cong_cu"] if x["ten"] == "tmux") == {**M.row("tmux"), "co": False})
r = C.ssh_open("thu")
check("AC-170", "SSH thiếu tmux, ttyd: báo cả hai, chỉ tới Setup, không bật ttyd", r.get("cai_dat") == ["tmux", "ttyd"] and "Setup" in r.get("loi", "") and "brew install tmux" in r["loi"]
      and not C.ssh_sessions, json.dumps(r))
k = C.setup_tool_check("tmux", tm_a)
check("AC-170", "nhập đường tmux ở Setup: cầu dùng ngay, không phải mở lại", k.get("ok") and config.TMUX == tm_a and C.TMUX == tm_a)
starts = []
orig_start = C.start_ttyd


def start_fake(*a):
    starts.append(terminal.TTYD)
    if not Path(terminal.TTYD).is_file():
        raise FileNotFoundError(terminal.TTYD)
    return type("P", (), {"poll": lambda s: None, "terminate": lambda s: None})()


C.start_ttyd, orig_keep, C.HOST_KEEP = start_fake, C.HOST_KEEP, False  # không để cầu ssh thật tới Host thử
r = C.ssh_open("thu")
check("AC-170", "còn thiếu ttyd: báo ttyd, chỉ tới Setup", r.get("cai_dat") == ["ttyd"] and "ttyd" in r.get("loi", ""), json.dumps(r))
os.environ["CAU_CONG_CU_THU_MUC"] = str(T / "b")
starts.clear()
r = C.ssh_open("thu")
check("AC-170", "ttyd vừa cài vào thư mục quen: cầu dò lại và bật bằng đường mới, không báo thiếu", starts == [str(T / "khong/ttyd"), ttyd_b] and "cai_dat" not in r, json.dumps([starts, r]))
C.start_ttyd, C.HOST_KEEP = orig_start, orig_keep
C.ssh_sessions.clear()
fake_tm = tool("c", "tmux-cua-test", "tmux 9")
config.TMUX = fake_tm
setup.apply_tools()
check("AC-170", "dò lại không ghi đè đường đang chạy được (gán của test)", config.TMUX == fake_tm)
setup.apply_tools(force=("tmux",))
check("AC-170", "người dùng vừa đặt (force) thì đổi", config.TMUX == tm_a)
os.environ["CAU_AWS"] = str(T / "khong/aws")
check("AC-170", "CAU_AWS trỏ tệp chưa có: aws chưa cài (e2e Setup giả cài bằng brew)", cai_dat.aws_cli() is None)
os.environ.pop("CAU_AWS")
fresh(PATH=str(T / "rong"), CAU_CONG_CU_THU_MUC=str(T / "sh"))
check("AC-170", "aws ở thư mục lạ do người dùng đặt: Setup thấy aws", cai_dat.aws_cli() == str(T / "sh/aws") and cai_dat.status()["aws_cli"] is True)
# AC-335 (FR-220): không phụ thuộc máy. Thư mục không có aws, không brew (aws_cli() None nên nhánh brew thật sự chạy);
# has_boto3 và _start_install giả: Mac không boto3 cũng không pip thật, .203 có boto3 vẫn gọi install_aws thật.
orig_boto3, orig_install, installs = cai_dat.has_boto3, cai_dat._start_install, []
cai_dat.has_boto3, cai_dat._start_install = (lambda: False), (lambda cmd: installs.append(cmd) or True)
fresh(PATH=str(T / "rong"))
k = cai_dat.install_aws()
check("AC-335", "không có brew: Install AWS tools báo rõ, chỉ tới Tools on this Mac, không cài gì",
      cai_dat.aws_cli() is None and "Homebrew not found" in k.get("loi", "") and "Tools on this Mac" in k["loi"] and not installs
      and cai_dat.status()["brew"] is False, json.dumps([k, installs]))
(T / "br").mkdir()
brew_x = tool("br", "brew", "Homebrew 4.4.0")
fresh(PATH=str(T / "rong"), CAU_CONG_CU_THU_MUC=str(T / "br"))
k = cai_dat.install_aws()
check("AC-335", "có brew, chưa aws, chưa boto3: một lần cài gồm brew install awscli rồi venv boto3 (giả, không chạy)",
      k == {"ok": True} and len(installs) == 1 and installs[0][0] == [brew_x, "install", "awscli"] and installs[0][-1][-1] == "boto3", json.dumps([k, installs]))
cai_dat.has_boto3, cai_dat._start_install = orig_boto3, orig_install
fresh(PATH=str(T / "rong"))
k = C.setup_tools(True)
check("AC-170", "Look again: dò sâu, trả danh sách hàng", [x["ten"] for x in k["ds"]][:2] == ["tmux", "ttyd"])
log = (T / "h/nk.log").read_text() if (T / "h/nk.log").is_file() else ""
check("AC-170", "nhật ký ghi việc đặt đường công cụ", "cong-cu" in log and "tmux" in log, log[-200:])
check("AC-170", "test không ghi vào ~/.config/fa-cau thật", str(M.cache_file()).startswith(str(T)))
shutil.rmtree(T, ignore_errors=True)
sys.exit(1 if [m for m in broken if not only or m in only] else 0)

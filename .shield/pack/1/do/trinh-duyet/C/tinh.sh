#!/bin/bash
# Chạy TRÊN MAC trong ô cổng CONG: đo bản dựng thật (build/Jig.app của /tmp/jigC-src) cho AC-115, AC-116, AC-128, AC-129.
# Cầu của bản dựng (Resources/cau/devops_cau.py) chạy với HOME trống ở CONG, Chrome headless riêng ở CONG+2, C/tinh.cjs đo trang.
set -u
S=/tmp/jigC-src; W=$HOME/jig-lk/C; DC=$S/.shield/pack/1/do/trinh-duyet/C; T=$(mktemp -d /tmp/jigC-tinh.XXXXXX)
PS=(); don() { for p in "${PS[@]}"; do kill "$p" 2>/dev/null; done; sleep 0.4; for p in "${PS[@]}"; do kill -9 "$p" 2>/dev/null; done; rm -rf "$T"; }
trap don EXIT
MA=$(cd "$S" && { find . \( -path ./.shield -o -path ./build -o -path ./.git -o -name node_modules -o -name __pycache__ -o -name "C_*" \) -prune -o -type f -print | sort | xargs shasum; shasum "$DC"/cd*.{sh,cjs,py} "$DC"/cd_gia_them.py; } 2>/dev/null | shasum | cut -c1-12)
for i in $(seq 1 600); do mkdir "$W/lock-dung" 2>/dev/null && break; sleep 2; done
if [ ! -f "$S/build/Jig.app/Contents/Resources/cau/devops_cau.py" ] || [ "$(cat "$S/build/.C-ma" 2>/dev/null)" != "$MA" ]; then
  (cd "$S" && /bin/zsh build-app.sh > "$W/build-tinh.log" 2>&1) && echo "$MA" > "$S/build/.C-ma" || echo "KHONG-DO dựng app hỏng: $(tail -3 "$W/build-tinh.log")"
fi
rmdir "$W/lock-dung" 2>/dev/null
CAU=$S/build/Jig.app/Contents/Resources/cau
[ -f "$CAU/devops_cau.py" ] || { echo "KHONG-DO không có bản dựng"; exit 3; }
mkdir -p "$T/h/Library/Logs" "$T/tmux"
case "$UNIT" in
AC-128)
  # vỏ devops_cau.py của bản dựng chạy như script; module ≤ 800 dòng; config không import gói; ssh/* không import jenkins, sm, argo; C.x = … ghi ở module chủ
  cd "$CAU" && env -i CONG_C="$((CONG + 3))" HOME="$T/h" PATH=/usr/bin:/bin TMUX_TMPDIR="$T/tmux" CAU_TERM=ttyd CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false /opt/homebrew/bin/python3 - <<'PY'
import ast, pathlib, subprocess, sys, os, time, json, urllib.request
ok = lambda ten, d, them="": print(("ok   " if d else "HONG ") + "AC-128 " + ten + ("" if d or not them else " | " + str(them)[:400]))
g = pathlib.Path(".")
mods = sorted(g.glob("cau/*.py")) + sorted(g.glob("cau/ssh/*.py"))
dai = {str(m): sum(1 for _ in m.open(encoding="utf-8")) for m in mods}
ok("bản dựng có gói cau/ với cau/ssh/ và cau/trang/", len(mods) > 10 and (g / "cau/trang/jenkins.html").is_file(), len(mods))
ok("mọi module của gói cau trong bản dựng ≤ 800 dòng", max(dai.values()) <= 800, sorted(dai.items(), key=lambda x: -x[1])[:3])
def imports(f):
    t = ast.parse(f.read_text(encoding="utf-8")); r = set()
    for n in ast.walk(t):
        if isinstance(n, ast.Import): r |= {a.name for a in n.names}
        elif isinstance(n, ast.ImportFrom): r |= {(n.module or "") + ("." + a.name if n.module in ("cau", "cau.ssh") else "") for a in n.names} | {n.module or ""}
    return r
ci = imports(g / "cau/config.py")
ok("cau/config.py không import gói cau", not any(x == "cau" or x.startswith("cau.") for x in ci), sorted(ci))
bad = {str(f): sorted(x for x in imports(f) if x in ("cau.jenkins", "cau.sm", "cau.argo")) for f in g.glob("cau/ssh/*.py")}
bad = {k: v for k, v in bad.items() if v}
ok("cau/ssh/* không import jenkins, sm, argo", not bad, bad)
# C.x = … ghi ở module chủ (đo trong tiến trình của bản dựng)
code = "import devops_cau as C\nfrom cau import config\nC.SSH_MAX = 4242\nprint(config.SSH_MAX)\nC.SSH_MAX = 7\nprint(config.SSH_MAX, C.SSH_MAX)"
r = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=60, env=os.environ)
ok("gán C.x trên vỏ devops_cau ghi vào module chủ (cau.config) và đọc lại đúng", r.stdout.split() == ["4242", "7", "7"], (r.stdout + r.stderr)[-300:])
# vỏ chạy như script: mở cầu ở cổng riêng, trả /phien-ban và trang
port = int(os.environ.get("CONG_C", "0")) or 0
p = subprocess.Popen([sys.executable, "devops_cau.py"], env={**os.environ, "CAU_PORT": str(port)}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
song = False
for _ in range(60):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/phien-ban", timeout=1) as x: song = x.status == 200; break
    except Exception: time.sleep(0.25)
tr = {}
if song:
    for u in ("/", "/jenkins", "/secret", "/cai-dat", "/ssh"):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}{u}", timeout=5) as x: tr[u] = (x.status, len(x.read()))
        except Exception as e: tr[u] = (0, str(e)[:80])
p.terminate(); p.wait(5)
ok("chạy Resources/cau/devops_cau.py như script: cầu mở cổng và trả trang Jenkins, Secret, Setup, SSH", song and all(v[0] == 200 and v[1] > 1000 for v in tr.values()), tr)
PY
  ;;
*)
  ( cd "$CAU" && exec env -i HOME="$T/h" PATH=/usr/bin:/bin TMUX_TMPDIR="$T/tmux" CAU_PORT="$CONG" CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false /opt/homebrew/bin/python3 devops_cau.py > "$T/cau.log" 2>&1 ) & PS+=($!)
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=$((CONG + 2)) --user-data-dir="$T/chrome" --no-first-run --disable-gpu about:blank > /dev/null 2>&1 & PS+=($!)
  for i in $(seq 1 60); do curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$((CONG + 2))/json/version" && curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban" && break; sleep 0.25; done
  curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$CONG/phien-ban" || { echo "KHONG-DO cầu bản dựng không mở: $(tail -5 "$T/cau.log")"; exit 3; }
  CAU_DIR="$CAU" SRC="$S" W="$W" T="$T" /opt/homebrew/bin/node "$DC/tinh.cjs"
  ;;
esac

#!/bin/bash
# Lát B, loại dung (chạy TRÊN MAC từ /tmp/jigB-src): dựng Jig.app bản phát hành và bản --kiem bằng chính build-app.sh (không --cai, không đụng
# /Applications), nhớ theo băm mã nguồn ở ~/jig-lk/B/dung/<băm>, rồi đo bản dựng theo UNIT. In ok/HONG/KHONG-DO, thoát 0/1/3.
set -u
D=$(cd "$(dirname "$0")/../../../../.." && pwd); cd "$D" || exit 3
[ "$(uname)" = Darwin ] || { echo "KHONG-DO chỉ chạy trên Mac"; exit 3; }
HONG=0; ok() { echo "ok   $UNIT $1"; }; hong() { echo "HONG $UNIT $1"; HONG=$((HONG+1)); }; kiem() { if eval "$2"; then ok "$1"; else hong "$1 ${3:-}"; fi; }
K=$( (find app ui ssh cau bo-mau -type f -not -path '*/__pycache__/*'; ls *.py *.html *.js build-app.sh VERSION) 2>/dev/null | LC_ALL=C sort | xargs shasum | shasum | cut -c1-12)
W=$HOME/jig-lk/B/dung/$K
if [ ! -x "$W/rel/Jig.app/Contents/MacOS/Jig" ] || [ ! -x "$W/kiem/Jig.app/Contents/MacOS/Jig" ]; then
  rm -rf "$HOME/jig-lk/B/dung"; mkdir -p "$W/rel" "$W/kiem"
  JIG_SO=1 /bin/zsh build-app.sh > "$W/rel.log" 2>&1 || { echo "KHONG-DO dựng bản phát hành lỗi"; tail -5 "$W/rel.log"; exit 3; }; mv build/Jig.app "$W/rel/"
  JIG_ID=vn.classforme.jig.thu-b JIG_SO=1 /bin/zsh build-app.sh --kiem > "$W/kiem.log" 2>&1 || { echo "KHONG-DO dựng bản --kiem lỗi"; tail -5 "$W/kiem.log"; exit 3; }; mv build/Jig.app "$W/kiem/"
fi
REL=$W/rel/Jig.app; KIEM=$W/kiem/Jig.app; R=$REL/Contents/Resources
echo "  bản dựng: $W ($(du -sh "$REL" | cut -f1))"
case $UNIT in
DUNG) echo "REL=$REL"; exit 0;;
AD-3)
  # Chuỗi Swift ngắn (≤ 15 byte, như CFM_KIEM_JS) nằm ngay trong lệnh máy, strings không thấy; nên đo bằng ký hiệu và chuỗi dài chỉ có trong #if KIEM.
  sym() { nm "$1/Contents/MacOS/Jig" 2>/dev/null | grep -c -E 'ghiKiem|KIEM_GOC|KIEM_AN|kiemThoat'; }; chu() { strings -a "$1/Contents/MacOS/Jig" | grep -c -E 'KHONG-CO-BAN-MOI|CHAY so=|CFM_KIEM_JS|CFM_KIEM_RA|kiem-env\.txt|kiem-log\.txt'; }
  sk=$(sym "$KIEM"); ck=$(chu "$KIEM"); sr=$(sym "$REL"); cr=$(chu "$REL")
  echo "  ký hiệu/chuỗi móc test: --kiem $sk/$ck, phát hành $sr/$cr"
  kiem "đối chứng: bản --kiem có ký hiệu và chuỗi của móc test (phép đo thấy được móc)" '[ "$sk" -ge 3 ] && [ "$ck" -ge 1 ]' "($sk/$ck)"
  kiem "binary bản phát hành không có ký hiệu ghiKiem, KIEM_GOC, KIEM_AN, kiemThoat" '[ "$sr" = 0 ]' "($sr)"
  kiem "binary bản phát hành không có chuỗi của móc test (CFM_KIEM_*, kiem-env.txt, kiem-log.txt, chuỗi ghi kiem-log)" '[ "$cr" = 0 ]' "($cr)"
  # Không chạy binary bản phát hành: nó mang bundle id thật, hiện cửa sổ trên màn của người dùng và ghi vào defaults của Jig thật.
  ;;
AD-2)
  for f in "$R/terminal_ime.js" "$R/phim.js" "$R/cau/app/terminal_ime.js"; do kiem "bản dựng có ${f#$W/rel/}" '[ -s "$f" ]'; done
  kiem "tệp bộ gõ trong bản dựng đúng bằng app/terminal_ime.js" 'cmp -s "$R/terminal_ime.js" app/terminal_ime.js && cmp -s "$R/cau/app/terminal_ime.js" app/terminal_ime.js && cmp -s "$R/phim.js" app/phim.js'
  # WKWebView thật của Jig (bản --kiem, ẩn, cầu thử 8741, HOME trống): đo trong mọi frame, cả frame khác origin (8744, trong dải cổng terminal CSP cho phép) và frame thêm sau khi trang nạp
  G=$(mktemp -d /tmp/jigB-ad2.XXXXXX); ditto "$KIEM" "$G/Jig.app"; mkdir -p "$G/h" "$G/tm" "$G/ngoai"
  printf '<!doctype html><p>ngoai</p><script>setTimeout(()=>parent.postMessage({ngoai:location.port,ime:!!window.JigIme,phim:!/native code/.test(HTMLElement.prototype.focus.toString())},"*"),300)</script>' > "$G/ngoai/index.html"
  /usr/bin/python3 -m http.server 8744 --bind 127.0.0.1 --directory "$G/ngoai" > /dev/null 2>&1 & PN=$!
  cat > "$G/a.js" <<'J'
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
await ngu(4000);
const ra = {};
for (const k of ['jk-khung', 'sm-khung', 'ssh-khung', 'cd-khung', 'ap-khung']) {
  const f = document.querySelector('#' + k + ' iframe'); let w = null; try { w = f && f.contentWindow; } catch (e) {}
  ra[k] = w ? { url: w.location.pathname, ime: !!w.JigIme, phim: !/native code/.test(w.HTMLElement.prototype.focus.toString()) } : null;
}
ra.chinh = { ime: !!window.JigIme };
const moi = document.createElement('iframe'); moi.src = '/jenkins?them=1'; document.body.append(moi); await ngu(2500);
ra.them = { ime: !!moi.contentWindow.JigIme, phim: !/native code/.test(moi.contentWindow.HTMLElement.prototype.focus.toString()) };
const tin = new Promise((ok) => { addEventListener('message', (e) => { if (e.data && e.data.ngoai) ok(e.data); }); setTimeout(() => ok(null), 6000); });
const ng = document.createElement('iframe'); ng.src = 'http://127.0.0.1:8744/'; document.body.append(ng);
ra.ngoai = await tin;
return JSON.stringify(ra);
J
  printf 'CAU_PORT=8741\nCAU_SSH_CONG=8744\nHOME=%s\nTMUX_TMPDIR=%s\nCAU_TMUX=/usr/bin/false\nCAU_TTYD=/usr/bin/false\nCFM_KIEM_JS=%s\nCFM_KIEM_RA=%s\n' "$G/h" "$G/tm" "$G/a.js" "$G/ra.txt" > "$G/kiem-env.txt"
  env -i HOME="$G/h" PATH=/usr/bin:/bin "$G/Jig.app/Contents/MacOS/Jig" > "$G/app.log" 2>&1 & P=$!
  for i in $(seq 1 120); do [ -s "$G/ra.txt" ] && break; sleep 0.5; done
  RA=$(cat "$G/ra.txt" 2>/dev/null); echo "  WKWebView: ${RA:-(không có kết quả)}"
  if [ -z "$RA" ]; then echo "KHONG-DO app --kiem không ghi kết quả"; tail -5 "$G/app.log" "$G/kiem-log.txt" 2>/dev/null | cut -c1-200; else
    for k in jk-khung sm-khung cd-khung ap-khung them ngoai; do
      kiem "frame $k có terminal_ime.js (JigIme) và phim.js do app tiêm" "printf %s '$RA' | /usr/bin/python3 -c 'import json,sys; d=json.load(sys.stdin)[\"$k\"]; sys.exit(0 if d and d[\"ime\"] and d[\"phim\"] else 1)'"; done
  fi
  kill "$P" 2>/dev/null; sleep 1; kill -9 "$P" 2>/dev/null; kill "$PN" 2>/dev/null; pkill -f "$G/" 2>/dev/null; sleep 0.5; rm -rf "$G";;
AC-60)
  S=$R/cau/skills; kiem "bản dựng có skill jenkins, argo, aws-sm" '[ -f "$S/jenkins/scripts/jenkins.py" ] && [ -d "$S/argo/scripts" ] && [ -d "$S/aws-sm/scripts" ]'
  la=$(cd "$S" && find . -type f | grep -v -E '^\./(argo|aws-sm|jenkins)/(scripts/[^/]+\.py|references/[^/]+\.md)$' | head -5 | tr '\n' ' ')
  kiem "skill trong bản dựng chỉ có scripts/*.py và references/*.md" '[ -z "$la" ]' "$la"
  ev=$(find "$REL" -iname 'devops.env*' -o -name plans -o -name resources | head -3 | tr '\n' ' '); kiem "bản dựng không có devops.env, plans/, resources/" '[ -z "$ev" ]' "$ev"
  E=$HOME/Documents/devops-tool-skill/devops.env
  if [ -f "$E" ]; then h=$(shasum -a 256 < "$E" | cut -c1-64); trung=$(find "$REL" -type f -size -2M -exec shasum -a 256 {} + | grep -c "^$h"); kiem "không tệp nào trong bản dựng trùng nội dung devops.env của máy dựng" '[ "$trung" = 0 ]'; fi
  # Chạy cầu của bản dựng với HOME trống (máy mới) và HOME có folder cũ
  for ca in moi cu; do
    G=$(mktemp -d /tmp/jigB-ac60.XXXXXX); mkdir -p "$G/h" "$G/tm"
    [ $ca = cu ] && mkdir -p "$G/h/Documents/devops-tool-skill/.skills/jenkins/scripts" && printf 'print("skill-cu")\n' > "$G/h/Documents/devops-tool-skill/.skills/jenkins/scripts/jenkins.py"
    env -i PYTHONDONTWRITEBYTECODE=1 HOME="$G/h" PATH=/usr/bin:/bin TMUX_TMPDIR="$G/tm" CAU_PORT=8743 CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false /opt/homebrew/bin/python3 "$R/cau/devops_cau.py" > "$G/cau.log" 2>&1 & P=$!
    for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:8743/ && break; sleep 0.25; done
    J=$(curl -s --max-time 5 http://127.0.0.1:8743/cai-dat/trang-thai); jk=$(curl -s --max-time 10 http://127.0.0.1:8743/jenkins | grep -c 'has no Jenkins, Argo or Secret tools')
    goc=$(printf %s "$J" | /usr/bin/python3 -c 'import json,sys; d=json.load(sys.stdin); print(d.get("goc",""), d.get("skill"))' 2>/dev/null)
    echo "  [$ca] goc/skill: ${goc/$G/<HOME-thu>}"
    if [ $ca = moi ]; then
      kiem "máy mới: thư mục dữ liệu là ~/Library/Application Support/Jig/devops, skill có (từ bản dựng)" '[ "$goc" = "$G/h/Library/Application Support/Jig/devops True" ]' "$goc"
      kiem "máy mới: trang Jenkins không báo thiếu skill" '[ "$jk" = 0 ]'
      kiem "máy mới: không tạo ~/Documents/devops-tool-skill" '[ ! -e "$G/h/Documents/devops-tool-skill" ]'
    else
      kiem "máy có folder cũ: giữ ~/Documents/devops-tool-skill" '[ "$goc" = "$G/h/Documents/devops-tool-skill True" ]' "$goc"
      kiem "máy có folder cũ: không tạo thư mục mới của app" '[ ! -e "$G/h/Library/Application Support/Jig/devops" ]'
    fi
    kill "$P" 2>/dev/null; sleep 0.5; pkill -f "$G/" 2>/dev/null; rm -rf "$G"
  done;;
AC-56)
  for f in token.css thanh-phan.css trang.css; do kiem "bản dựng có ui/$f đúng bằng nguồn" 'cmp -s "$R/cau/ui/$f" "ui/$f"'; done
  G=$(mktemp -d /tmp/jigB-ac56.XXXXXX); mkdir -p "$G/h" "$G/tm"
  env -i PYTHONDONTWRITEBYTECODE=1 HOME="$G/h" PATH=/usr/bin:/bin TMUX_TMPDIR="$G/tm" CAU_PORT=8743 CAU_TMUX=/usr/bin/false CAU_TTYD=/usr/bin/false /opt/homebrew/bin/python3 "$R/cau/devops_cau.py" > "$G/cau.log" 2>&1 & P=$!
  for i in $(seq 1 40); do curl -s -o /dev/null --max-time 1 http://127.0.0.1:8743/ && break; sleep 0.25; done
  mau=$(grep -o -- '--surface:#[0-9A-Fa-f]*' ui/token.css | head -1); lop=$(grep -o '\.j-nut{' ui/thanh-phan.css | head -1)
  for tr in "" jenkins secret ssh cai-dat api; do h=$(curl -s --max-time 10 "http://127.0.0.1:8743/$tr"); kiem "cầu của bản dựng phục vụ /$tr kèm token ($mau) và component (.j-nut)" '[ -n "$h" ] && printf %s "$h" | grep -q -- "$mau" && printf %s "$h" | grep -q -F "$lop"'; done
  kill "$P" 2>/dev/null; sleep 0.5; pkill -f "$G/" 2>/dev/null; rm -rf "$G";;
*) echo "KHONG-DO loại dung không có $UNIT"; exit 3;;
esac
[ $HONG = 0 ] && { echo GIU; exit 0; } || { echo "BI-PHA $HONG"; exit 1; }

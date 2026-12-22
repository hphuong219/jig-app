#!/bin/bash
# FR-319 Upload Folder, đầu cuối trên Mac: WebKit thật duyệt thư mục từ bảng chọn, cầu thử, ssh thật tới sshd thử loopback, nhà của Host trong thư mục thử.
#   /bin/bash tests/e2e_ssh_len_thu_muc_wk.sh          (tự đi qua e2e_thu.sh, cổng 8771; mac.py e2e gọi thẳng tệp này được)
# AC-752: cấu trúc và sha256 từng tệp, 0 byte, tên NFD. AC-763: tệp ẩn không lên và màn nói rõ (WebKit không đưa chúng cho trang); riêng thư mục chỉ có .env qua bảng chọn thì im lặng (giới hạn đã chấp nhận). AC-755: symlink trong cây đích → không ghi gì. AC-757: Cancel giữa một tệp lớn trên ssh thật.
# AC-758: đo giây 500 tệp nhỏ qua loopback (chỉ in số, không chấm: không phải LAN). AC-761: rác Finder không lên Host.
# Bảng chọn: delegate của bộ lái áp đúng khối bang-chon của app/main.swift lên NSOpenPanel (không hiện) rồi trả URL thư mục. NSOpenPanel bấm tay và kéo thả từ Finder: thử tay.
# HOME của cả cầu thử lẫn Host thử là thư mục tạm: không đọc, ghi ~/.ssh, ~/.config của người dùng. Không đụng cầu thật, app đang chạy.
set -u
if [ -z "${T:-}" ]; then
  NHA=$(mktemp -d /tmp/jig-nha.XXXXXX) || exit 3
  CAU_SSH_GIU=1 THU_NHA=1 CONG=${CONG:-8771} HOME=$NHA caffeinate -i /bin/bash "$(dirname "$0")/e2e_thu.sh" tests/e2e_ssh_len_thu_muc_wk.sh; MA=$?
  rm -rf "$NHA"; exit $MA
fi
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-tm; N=$T/nha; M=$W/mau; mkdir -p "$W" "$M"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   $1"; else echo "HONG $1 ${3:-}"; hong=$((hong+1)); fi; }
[ "${CAU_SSH_GIU:-0}" = 1 ] && [ "${THU_NHA:-0}" = 1 ] || { echo "HONG cần CAU_SSH_GIU=1 THU_NHA=1"; exit 3; }
[ "$("$SSH_THU" srv 'echo $HOME' 2>/dev/null)" = "$N" ] || { echo "HONG nhà của Host thử không phải thư mục thử: dừng"; exit 3; }
{ printf 'import Cocoa\nimport WebKit\n'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"
  echo '@MainActor func cauHinhBangChon(_ o: NSOpenPanel, _ p: WKOpenPanelParameters) {'; sed -n '/MARK: bang-chon/,/MARK: het-bang-chon/p' "$D/app/main.swift"; echo '}'; } > "$W/app.swift"
cp "$D/tests/wk_tab.swift" "$W/main.swift"
swiftc -swift-version 5 -D CHON -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
echo '' > "$W/gia.js"

# Thư mục mẫu trên Mac. A: phiếu; B: Cancel (big.bin thưa 1 GB đứng sau ba tệp nhỏ, trước 20 tệp nhỏ); N500: 500 tệp 1–4 KB trong 10 thư mục
python3 - "$M" "$N" <<'P'
import os, random, sys, unicodedata
m, n = sys.argv[1:]
def ghi(p, b):
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "wb").write(b)
r = random.Random(319)
for rel, b in {"x": b"x\n", "b/y": b"", "b/c/z": r.randbytes(3_000_001), "b/c/.sau": b"an sau\n", ".env": b"K=1\n", ".git/config": b"[core]\n",
               "co dau cach/" + unicodedata.normalize("NFD", "tệp é.txt"): b"nfd\n", "a'b $(id) \"q\".txt": b"quote\n",
               ".DS_Store": b"rac", "b/.DS_Store": b"rac", "b/._y": b"rac"}.items():
    ghi(f"{m}/A/{rel}", b)
for i in range(1, 4): ghi(f"{m}/B/a{i}.txt", b"a%d\n" % i)
with open(f"{m}/B/big.bin", "wb") as f: f.truncate(1 << 30)
for i in range(20): ghi(f"{m}/B/c{i:02}.txt", b"c\n")
for i in range(500): ghi(f"{m}/N500/d{i % 10}/f{i:03}.txt", r.randbytes(r.randint(1024, 4096)))
os.makedirs(f"{m}/A/rong")
for i in range(250): ghi(f"{m}/A/nhieu/n{i:03}", b"%d\n" % i)  # macOS này trả cả 250 trong một lô readEntries; vòng đọc nhiều lô do ssh_len_thu_muc.test.cjs giữ
# L: chỉ đo WebKit làm gì với symlink trên Mac và thư mục gói (.app)
ghi(f"{m}/chi_env/.env", b"K=1\n")
ghi(f"{m}/L/that.txt", b"that\n"); ghi(f"{m}/L/Goi.app/Contents/i", b"i\n")
os.symlink("that.txt", f"{m}/L/lk-tep"); os.symlink(f"{m}/A", f"{m}/L/lk-thu-muc")
for d in ("dich", "link/A", "ngoai", "huy", "nho", "keo"): os.makedirs(f"{n}/{d}")
os.symlink(f"{n}/ngoai", f"{n}/link/A/b")
P

F="document.querySelector('#ssh-khung iframe')"; S="$F.contentDocument"; SW="$F.contentWindow"
HANG="$S.querySelector('.sh-qi[data-tm]')"
# Mở menu chuột phải ở hàng thư mục ~/$1 rồi bấm Upload Folder… (đúng đường người dùng đi)
LEN() { echo "chon $M/$2"
  echo "js (n=>{const r=n.getBoundingClientRect();n.dispatchEvent(new ($SW.MouseEvent)('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+12,clientY:r.top+8}))})($S.querySelector('.sh-row[data-p\$=\"/nha/$1\"]'));'ok'"; echo "ngu 200"
  echo "js $SW.__toast=[];$SW.__t0=performance.now();[...$S.querySelectorAll('.sh-menu button')].find(n=>n.textContent.trim().startsWith('Upload Folder')).click();'ok'"; }
XONG="($HANG&&($HANG.classList.contains('done')||$HANG.classList.contains('err')))||$SW.__toast.length"
KQ() { echo "js '$1|'+[$HANG?$HANG.className:'',$HANG?$HANG.textContent.replace(/\\s+/g,' ').trim():'',$SW.__toast.join(' ; ')].join('|')"; }
{ echo "ngu 1500"; echo "theme light"; echo "js chuyen('ssh');'ok'"; echo "cho 10000 $F&&$SW.moHost"; echo "ngu 800"
  echo "js $SW.moHost('srv');'ok'"; echo "cho 25000 $S.querySelector('.sh-row[data-p\$=\"/nha/dich\"]')"; echo "ngu 1000"
  echo "js (()=>{const w=$SW;w.__toast=[];w.__xhr=[];new w.MutationObserver(m=>m.forEach(r=>r.addedNodes.forEach(n=>{if(n.classList&&n.classList.contains('toast'))w.__toast.push(n.textContent.trim())}))).observe(w.document.body,{childList:true,subtree:true});const s=w.XMLHttpRequest.prototype.setRequestHeader;w.XMLHttpRequest.prototype.setRequestHeader=function(k,v){if(k==='X-Fa-Duong')w.__xhr.push([performance.now(),decodeURIComponent(v)]);return s.call(this,k,v)};w.document.addEventListener('change',e=>{if(e.target.webkitdirectory)w.__chon=[...e.target.files].map(f=>f.webkitRelativePath)},true);w.__suKien=[];for(const t of ['change','cancel'])w.document.addEventListener(t,e=>{if(e.target.webkitdirectory)w.__suKien.push(t)},true);w.document.addEventListener('drop',e=>{const n=e.dataTransfer.items[0].webkitGetAsEntry(),d=n.createReader(),o=[];(function g(){d.readEntries(v=>{if(v.length){o.push(...v.map(k=>k.name));g()}else w.__keo=o})})()},true);return 'ok'})()"
  LEN dich A; echo "cho 40000 $XONG"; KQ a; echo "js 'webkit|'+$SW.__chon.length+' tệp: '+$SW.__chon.filter(v=>!v.includes('/nhieu/')).join(' , ')+' (và nhieu/)'"; echo "ngu 3000"
  LEN dich L; echo "cho 20000 $XONG"; KQ l; echo "js 'webkitL|'+$SW.__chon.join(' , ')"; echo "ngu 3000"
  # AC-753: thả cùng thư mục A vào hàng ~/keo; __keo: tên cấp đầu mà readEntries của WebKit trả, đọc riêng với mã của trang
  echo "js $SW.__toast=[];'ok'"
  echo "tha $M/A (()=>{const k=$F.getBoundingClientRect(),r=$S.querySelector('.sh-row[data-p\$=\"/nha/keo\"]').getBoundingClientRect();return (k.left+r.left+30)+','+(k.top+r.top+r.height/2)})()"
  echo "cho 40000 $XONG"; KQ keo; echo "js 'entries|'+$SW.__keo.sort().join(' , ')"; echo "ngu 3000"
  # AC-763: thư mục chỉ có .env, bảng chọn rồi kéo thả. __suKien: ô chọn bắn change hay cancel
  echo "js $SW.__suKien=[];'ok'"; LEN dich chi_env; echo "cho 6000 $XONG"; KQ env; echo "js 'suKienEnv|'+$SW.__suKien.join(',')"; echo "ngu 3000"
  # Người dùng bấm Cancel ở bảng chọn (không có lệnh chon → bộ lái trả nil): trang có phân biệt được với ca trên không
  echo "js $SW.__suKien=[];'ok'"; LEN dich chi_env | sed 1d; echo "ngu 1500"; echo "js 'suKienHuy|'+$SW.__suKien.join(',')"
  echo "js $SW.__toast=[];'ok'"
  echo "tha $M/chi_env (()=>{const k=$F.getBoundingClientRect(),r=$S.querySelector('.sh-row[data-p\$=\"/nha/keo\"]').getBoundingClientRect();return (k.left+r.left+30)+','+(k.top+r.top+r.height/2)})()"
  echo "cho 20000 $SW.__toast.length"; KQ envkeo; echo "ngu 3000"
  LEN link A; echo "cho 20000 $XONG"; KQ link; echo "ngu 3500"
  LEN huy B
  # Cancel khi ba tệp đầu đã xong và big.bin đang đi dở (hàng ghi 3/24 và % lớn hơn 0)
  echo "cho 40000 /3\\/24 files · ([2-9]|[1-9][0-9])%/.test($HANG?$HANG.textContent:'')"
  echo "js (()=>{const t=$HANG.textContent.replace(/\\s+/g,' ').trim();$HANG.querySelector('[data-qa=cancel]').click();$SW.__huy=performance.now();return 'luchuy|'+t})()"
  echo "cho 20000 $SW.__toast.length"; echo "ngu 1500"
  echo "chay ls -A '$N/huy/B' > '$W/huy1.txt'; pgrep -f 'huy/B.*fa-len[.]' > '$W/huy-ps.txt'; true"
  echo "ngu 4000"; echo "chay ls -A '$N/huy/B' > '$W/huy2.txt'"
  echo "js 'huy|'+[!!$HANG,$SW.__xhr.filter(v=>v[0]>$SW.__huy).length,$SW.__toast.join(' ; ')].join('|')"
  LEN nho N500; echo "cho 110000 $XONG"; echo "js 'giay|'+Math.round(performance.now()-$SW.__t0)"; KQ nho
  echo "het"; } > "$W/kb.txt"
# Bằng chứng tệp tạm có thật trước Cancel (không thì ca «không sót .fa-len» vô nghĩa)
( n=0; until [ -s "$W/co-tam" ] || [ $n -gt 30000 ]; do ls -A "$N/huy/B" 2>/dev/null | grep -q '^\.fa-len\.' && pgrep -f 'huy/B.*fa-len[.]' > "$W/co-tam"; sleep 0.01; n=$((n+1)); done ) & NEN=$!
env WK_FKA=app WK_HET=240 "$W/wk" "$E2E_URL" "$D" "$W/gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
kill $NEN 2>/dev/null; wait $NEN 2>/dev/null
sed 's/^/     /' "$W/ra.txt" | cut -c1-400
K() { grep "^js = $1|" "$W/ra.txt" | tail -1 | sed "s/^js = $1|//; s/ *\$//"; }

kiem 'AC-762 bảng chọn thật của WebKit: chọn được thư mục, tệp mờ, đủ 6 lần' "$([ "$(grep -c '^bang = thu-muc:true tep:false .*tra:true' "$W/ra.txt")" = 6 ] && echo 1)" "$(grep '^bang' "$W/ra.txt" | tr '\n' ';')"
# So cây: tên so ở dạng NFC (APFS coi hai dạng là một), nội dung so sha256. In một dòng ok/HONG mỗi điều.
python3 - "$M" "$N" <<'P' > "$W/so.txt"
import hashlib, os, sys, unicodedata
m, n = sys.argv[1:]
nfc = lambda s: unicodedata.normalize("NFC", s)
def cay(g):
    return {nfc(os.path.relpath(os.path.join(d, f), g)): hashlib.sha256(open(os.path.join(d, f), "rb").read()).hexdigest() for d, _, fs in os.walk(g) for f in fs}
rac = lambda p: os.path.basename(p) == ".DS_Store" or os.path.basename(p).startswith("._")
an = lambda p: any(s.startswith(".") for s in p.split("/"))
def in_(ten, ok, them=""):
    print(("ok   " if ok else "HONG ") + ten + ("" if ok else f" {them}"))
def chinh(cach, a, h):
    muon = {p: v for p, v in a.items() if not rac(p)}
    thuong, tep_an = {p: v for p, v in muon.items() if not an(p)}, {p: v for p, v in muon.items() if an(p)}
    sai, thua = {p for p, v in thuong.items() if h.get(p) != v}, set(h) - set(muon)
    ac = "AC-752 bảng chọn" if cach == "chon" else "AC-753 kéo thả"
    in_(f"{ac}: {len(thuong)} tệp thường lên đúng đường, sha256 khớp (0 byte, NFD, dấu cách, dấu nháy)", not sai, f"{len(sai)}: {sorted(sai)[:8]}")
    in_(f"AC-763 {ac[7:]}: tệp ẩn không lên, đúng như câu báo ({', '.join(sorted(tep_an))})", bool(tep_an) and not set(filter(an, h)), sorted(filter(an, h)))
    in_(f"{ac}: không có tệp thừa trên Host", not thua, sorted(thua)[:8])
    in_(f"AC-761 {ac[7:]}: .DS_Store, ._* không lên Host", not any(map(rac, h)), sorted(filter(rac, h)))
a = cay(f"{m}/A")
chinh("chon", a, cay(f"{n}/dich/A")); chinh("keo", a, cay(f"{n}/keo/A"))
in_("AC-753 kéo thả: thư mục rỗng A/rong được tạo", os.path.isdir(f"{n}/keo/A/rong"))
in_("AC-755 đích có b → symlink: không ghi gì qua link, không ghi gì cạnh nó", not os.listdir(f"{n}/ngoai") and os.listdir(f"{n}/link/A") == ["b"] and os.path.islink(f"{n}/link/A/b"), [os.listdir(f"{n}/ngoai"), os.listdir(f"{n}/link/A")])
s5, h5 = cay(f"{m}/N500"), cay(f"{n}/nho/N500") if os.path.isdir(f"{n}/nho/N500") else {}
in_(f"AC-752 500 tệp nhỏ: sha256 khớp cả ({len(h5)}/500)", s5 == h5)
P
cat "$W/so.txt"; hong=$((hong + $(grep -c '^HONG' "$W/so.txt")))
[ "$(wc -l < "$W/so.txt" | tr -d ' ')" = 11 ] || kiem 'so cây chạy hết' 0
kiem 'AC-752 hàng của A kết thúc Done' "$(K a | grep -q 'sh-qi done|' && echo 1)" "$(K a)"
CAU='Files and folders whose names start with a dot, and symlinks, are not uploaded\.'
kiem 'AC-763 bảng chọn: toast 255 files uploaded kèm câu tệp ẩn, symlink không lên' "$(K a | grep -q "255 files uploaded\..*$CAU" && echo 1)" "$(K a)"
kiem 'AC-763 kéo thả: toast 255 files uploaded kèm câu' "$(K keo | grep -q "255 files uploaded\..*$CAU" && echo 1)" "$(K keo)"
# Giới hạn Authority chấp nhận trong 2.4.6 (2026-12-22, PRD upload-folder «Thu hẹp»): WebKit không đưa tệp ẩn và bắn `cancel` y như khi người dùng bấm Cancel, nên
# màn im lặng. Ca này giữ đúng hành vi đã chấp nhận; khi làm phần tải tệp ẩn (hay WebKit đổi sự kiện) nó đỏ, lúc đó đổi lại thành «màn phải nói rõ».
kiem 'AC-763 (giới hạn đã chấp nhận) bảng chọn, thư mục chỉ có .env: WebKit bắn cancel như người dùng bấm Cancel, màn im lặng, Host không có gì mới' "$([ "$(K env)" = '||' ] && [ "$(K suKienEnv)" = cancel ] && [ "$(K suKienHuy)" = cancel ] && [ ! -e "$N/dich/chi_env" ] && echo 1)" "hàng|toast: $(K env); sự kiện: $(K suKienEnv); khi bấm Cancel: $(K suKienHuy); Host: $(ls -A "$N/dich" | tr '\n' ' ')"
kiem 'AC-763 kéo thả, thư mục chỉ có .env: màn nói câu đó, không «no files»' "$(K envkeo | grep "$CAU" | grep -qvi 'no files' && echo 1)" "$(K envkeo)"
kiem 'AC-755 trang báo có link trên Host, kể tên b' "$(K link | grep -q 'Jig does not write through links, so nothing was uploaded\. b' && echo 1)" "$(K link)"
kiem 'AC-757 Cancel lúc big.bin đang đi dở, đã có tệp tạm và lệnh ghi trên Host' "$([ -n "$(K luchuy)" ] && [ -s "$W/co-tam" ] && echo 1)" "$(K luchuy)"
kiem 'AC-757 sau Cancel: hàng biến mất, 0 yêu cầu tải mới, toast Cancelled after 3 of 24' "$(K huy | grep -q '^false|0|.*Cancelled after 3 of 24 files' && echo 1)" "$(K huy)"
kiem 'AC-757 trên Host chỉ có ba tệp đã xong, không .fa-len.*, không big.bin dở (1,5 s và 5,5 s sau)' "$([ "$(tr '\n' ',' < "$W/huy1.txt")" = 'a1.txt,a2.txt,a3.txt,' ] && cmp -s "$W/huy1.txt" "$W/huy2.txt" && echo 1)" "$(tr '\n' ',' < "$W/huy1.txt") / $(tr '\n' ',' < "$W/huy2.txt")"
kiem 'AC-757 không còn lệnh ghi treo trên Host' "$([ ! -s "$W/huy-ps.txt" ] && echo 1)" "$(tr '\n' ' ' < "$W/huy-ps.txt")"
kiem 'AC-760 nhật ký một dòng cho lô bị Cancel' "$([ "$(grep -c 'SSH-LEN-TM.*/huy/B 3/24 files.*cancelled' "$T/nk.log")" = 1 ] && echo 1)" "$(grep SSH-LEN "$T/nk.log")"
echo "     do: WebKit đưa cho trang khi chọn A: $(K webkit)"
echo "     do: readEntries của WebKit ở gốc A khi kéo thả: $(K entries)"
echo "     do: WebKit đưa cho trang khi chọn L (that.txt, Goi.app/Contents/i, lk-tep → tệp, lk-thu-muc → A): $(K webkitL)"
echo "     do: sự kiện của ô chọn khi thư mục chỉ có .env: $(K suKienEnv); khi người dùng bấm Cancel: $(K suKienHuy)"
echo "     do: 500 tệp nhỏ qua sshd loopback: $(K giay) ms, từ lúc bấm mục menu tới Done ($(K nho))"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

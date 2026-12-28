#!/bin/bash
# FR-125 trên Jig Midnight (FR-212, Q-M9, D-26): Setup › Appearance trên WebKit thật, với đúng lớp GiaoDien của app. Chạy trong cầu thử:
#   CHUP=<thư mục ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_gd_wk.sh
# Đo: theme (D-26: app luôn tối, mọi khung prefers-color-scheme tối; D-F6 PRD theme Frost: hai thẻ Midnight, Frost, bấm thì mọi khung đổi data-theme), cỡ chữ (pageZoom: innerWidth, có Extra large M-ST13),
# font và cỡ của terminal đang mở, rail chỉ icon, thứ tự (bàn phím D-58, kéo thả M-ST14 ở Setup › Tools), Reset chỉ terminal (M-ST6), mở lại còn nhớ,
# vị trí rail và Side panels, cửa sổ thứ hai nhận storage. UserDefaults riêng (suite), không chạm cài đặt của Jig thật.
# Thay đổi so với bản 1.22 (có nguồn): bỏ hai khẳng định Dark/Light đổi màu mọi khung (Q-M9, D-26: chỉ Midnight, app luôn tối) và thay bằng «mọi khung tối,
# theme khác không đổi gì» (14/12, D-F6: thêm Frost, đổi data-theme mọi khung, app vẫn tối); Reset về mặc định cả Appearance đổi thành chỉ Terminal (M-ST6); nút Move up thay bằng Option+↑ trên công tắc (D-58).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); W=$T/wk-gd; C=${CHUP:-$W}; mkdir -p "$W" "$C"
hong=0; kiem() { if [ "$2" = 1 ]; then echo "ok   FR-125 $1"; else echo "HONG FR-125 $1 ${3:-}"; hong=$((hong+1)); fi; }
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p;/MARK: giao-dien (/,/MARK: het-giao-dien/p' "$D/app/main.swift"
cat <<'S'
let SUITE = "vn.jig.thu.gd.\(ProcessInfo.processInfo.processIdentifier)"
final class NhanGD: NSObject, WKScriptMessageHandler {
  let gd = GiaoDien(kho: UserDefaults(suiteName: SUITE)!); weak var web: WKWebView?; var w2: WKWebView?, win2: NSWindow?
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
    if let d = m.body as? [String: Any], let k = d["thu"] { print("STORAGE", k); fflush(stdout); return }
    if gd.nhan(m.body), let w = web { NSApp.appearance = gd.beNgoai; w.appearance = nil; gd.ap(w); if let x = w2 { gd.ap(x) } }
    else { print("TU CHOI", m.body); fflush(stdout) }
  }
}
let NHAN = NhanGD()
func gdNap(_ w: WKWebView) {
  NHAN.web = w; w.configuration.userContentController.add(NHAN, name: "giaoDien")
  let x = WKWebView(frame: NSRect(x: 0, y: 0, width: 600, height: 400), configuration: w.configuration); NHAN.w2 = x
  // trong cửa sổ thật (ngoài màn hình), như cửa sổ phụ của Jig: WKWebView không có cửa sổ thì bị cho ngủ
  let n = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: 600, height: 400), styleMask: [.titled], backing: .buffered, defer: false); n.contentView = x; n.setFrameOrigin(NSPoint(x: -4000, y: -4000)); n.orderBack(nil); x.setValue(false, forKey: "windowOcclusionDetectionEnabled"); NHAN.win2 = n
  x.load(URLRequest(url: URL(string: URL_ + "cai-dat")!))
  DispatchQueue.main.asyncAfter(deadline: .now() + 6) { x.evaluateJavaScript("addEventListener('storage',e=>webkit.messageHandlers.giaoDien.postMessage({thu:e.key}));location.pathname") { v, e in print("W2", v ?? "nil"); fflush(stdout) } }
}
func gdSau() { let g = GiaoDien(kho: UserDefaults(suiteName: SUITE)!); print("NHO", g.theme, g.co); UserDefaults().removePersistentDomain(forName: SUITE); fflush(stdout) }
S
} > "$W/app.swift"
sed 's|    web.load(URLRequest(url: URL(string: URL_)!))|    gdNap(web); web.load(URLRequest(url: URL(string: URL_)!))|; s|    default: exit(0)|    default: gdSau(); exit(0)|' "$D/tests/wk_tab.swift" > "$W/main.swift"
grep -q gdNap "$W/main.swift" && grep -q gdSau "$W/main.swift" || { echo "HONG FR-125 không ghép được bộ lái"; exit 3; }
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/main.swift" "$W/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { echo "HONG FR-125 không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
CD="document.querySelector('#cd-khung iframe').contentDocument"; SW="document.querySelector('#ssh-khung iframe').contentWindow"
# Setup Midnight: F() tài liệu Setup, Q/QA, T chữ gọn, CHON(n,v) bấm ô seg như người (radio name=n value=v), SEL(s,v) đổi select
HAM="window.F=()=>$CD;window.Q=(s)=>F().querySelector(s);window.QA=(s)=>[...F().querySelectorAll(s)];window.T=(e)=>e?e.textContent.replace(/\\s+/g,' ').trim():'-';window.CHON=(n,v)=>{const i=Q('.st-seg input[name='+n+'][value=\"'+v+'\"]');i.click();return i.checked};window.SEL=(s,v)=>{const e=Q(s);e.value=v;e.dispatchEvent(new (F().defaultView.Event)('change',{bubbles:true}));return e.value===v};window.TOAST=()=>QA('.toast').map(T).join(' / ');'ok'"
TOI="[window,...[...document.querySelectorAll('main iframe, section.man iframe')].map(f=>f.contentWindow)].map(w=>w.matchMedia('(prefers-color-scheme: dark)').matches?1:0).join('')"
TERM="(()=>{const t=$SW.term;return t?[t.options.fontFamily,t.options.fontSize,t.cols].join(';'):'-'})()"
RAIL="[...document.querySelectorAll('aside .rail > .muc')].filter(n=>!n.hidden).map(n=>n.querySelector('.chu').textContent).join(',')"
{ echo "ngu 3500"; echo "js $HAM"; echo "js $SW.moHost('srv');'ok'"; echo "ngu 6000"; echo "js chuyen('ssh');'ok'"; echo "ngu 800"
  echo "js [$TERM,innerWidth].join('|')"                                                                         # 4
  # 5: lối vào của shell (FR-104 c-gd) mở Setup › Appearance; bốn thẻ của prototype; font có ≥ 4 phông; cỡ chữ terminal theo tập prototype (D-13)
  echo "js chuyen('cai-dat');F().defaultView.moO('c-gd');[Q('.st-nav [aria-selected=true]').dataset.tab,QA('.st-pane .st-card-head h3').map(T).join(','),QA('#st-tf option').length>=4,QA('#st-ts option').map(o=>o.value).join(','),!!Q('[data-look-reset]')].join('|')"
  echo "ngu 500"; echo "chup $C/gd.png"
  # 6: Theme (D-F6, F-ST1; PRD theme Lunar 2026-12-23, D-L7): ô chọn #st-theme đủ bốn theme; chọn Lunar, Frost thì shell và mọi khung đã nạp có data-theme=frost ngay (không nạp lại),
  # chỉ hiện tuỳ chọn của theme đang chọn; chọn Midnight thì về; báo app dark (D-26)
  FR="[document,...[...document.querySelectorAll('main iframe, section.man iframe')].map(f=>f.contentDocument)].filter(d=>d&&d.location.href!=='about:blank').map(d=>d.documentElement.dataset.theme)"
  THE="[...Q('#st-theme').options].map(o=>o.value).join(',')"
  echo "js (()=>{const a=$THE;SEL('#st-theme','lunar');const l=document.documentElement.dataset.troi==='lunar'&&!!document.querySelector('.tet-nen')&&!Q('[data-snow]');SEL('#st-theme','frost');const b=$FR.every(x=>x==='frost')&&!!Q('[data-snow]')&&!document.querySelector('.tet-nen');SEL('#st-theme','midnight');return [a,l,b,$FR.every(x=>x==='midnight'),Q('#st-theme').value,TOAST()].join('|')})()"; echo "ngu 900"
  echo "js $TOI"                                                                                                 # 7
  # 8, 9: Extra large (M-ST13, 125 %): trang còn 1024 px, không tràn ngang
  echo "js CHON('size','xl')"; echo "ngu 900"; echo "js [innerWidth,document.documentElement.scrollWidth<=innerWidth,F().documentElement.scrollWidth<=F().defaultView.innerWidth].join('|')"; echo "chup $C/gd-125.png"
  # 10, 11: Default: về 1280
  echo "js CHON('size','md')"; echo "ngu 900"; echo "js innerWidth"
  # 12: font, cỡ terminal (áp ngay, không qua Save)
  echo "js (()=>{const f=QA('#st-tf option').map(o=>o.value).includes('Monaco')?'Monaco':'Fira Code';window.__f=f;return [SEL('[data-look=termSize]','16'),SEL('[data-look=termFont]',f),Q('[data-savebar]').hidden].join('|')})()"; echo "ngu 900"
  # 13, 14: terminal đang mở đổi tại chỗ và fit lại (ít cột hơn)
  echo "js chuyen('ssh');'ok'"; echo "ngu 900"; echo "js [$TERM,window.__f].join('|')"; echo "chup $C/gd-term.png"
  # 15, 16: Rail labels Icon only: rail 58 px như prototype st-rail-icon, ô ≥ 32, chữ ẩn bằng mắt nhưng còn cho trình đọc màn hình
  echo "js chuyen('cai-dat');F().defaultView.moO('c-gd');CHON('railIcon','1')"; echo "ngu 600"
  echo "js (()=>{const l=[...document.querySelectorAll('aside .rail > .muc')].filter(n=>!n.hidden),r=l.map(n=>n.getBoundingClientRect());return [Math.round(document.querySelector('.rail').getBoundingClientRect().width),r.every(x=>x.width>=32&&x.height>=32),l.every(n=>n.querySelector('.chu').getBoundingClientRect().width<=1),l.every(n=>n.textContent.trim().length>1)].join('|')})()"
  # 17, 18: đổi thứ tự bằng bàn phím ở Setup › Tools (Option+↑, D-58; kéo thả M-ST14): SSH lên trên Secrets ở rail, focus ở lại công tắc
  echo "js (()=>{F().defaultView.JIG.setup.moO('tools');return 'ok'})()"; echo "ngu 500"
  echo "js (()=>{document.querySelector('#cd-khung iframe').focus();const i=Q('[data-rail=ssh] input');i.focus();i.dispatchEvent(new (F().defaultView.KeyboardEvent)('keydown',{key:'ArrowUp',altKey:true,bubbles:true}));return 'ok'})()"; echo "ngu 500"
  echo "js [$RAIL,F().activeElement&&F().activeElement.closest('[data-rail]')&&F().activeElement.closest('[data-rail]').dataset.rail,TOAST().includes('SSH is now number 5.')].join('|')"; echo "chup $C/gd-icon.png"
  # 19: app từ chối giá trị lạ
  echo "js webkit.messageHandlers.giaoDien.postMessage({theme:'x',co:500});'ok'"; echo "ngu 300"
  # 20, 21: tải lại: rail chỉ icon và thứ tự còn nhớ
  echo "js location.reload();'ok'"; echo "ngu 4500"; echo "js $HAM"; echo "js [document.documentElement.classList.contains('rail-icon'),$RAIL].join('|')"
  # 22..24: Large, rồi Reset to default của thẻ Terminal: chỉ terminal về Menlo 13 (M-ST6), cỡ chữ, rail, thứ tự giữ; toast của prototype (D-13)
  echo "js chuyen('cai-dat');F().defaultView.moO('c-gd');'ok'"; echo "ngu 800"; echo "js CHON('size','lg')"; echo "ngu 900"
  echo "js Q('[data-look-reset]').click();'ok'"; echo "ngu 900"
  echo "js (()=>{const k=JSON.parse(localStorage.getItem('jig-giao-dien')||'{}');return [$RAIL,document.documentElement.classList.contains('rail-icon'),innerWidth,k.font,k.tco,Q('#st-tf').value,Q('#st-ts').value,TOAST().includes('Appearance reset')].join('|')})()"
  # vị trí (D-25: Explorer là .sh-side trong màn SSH, prototype screens/ssh.js): mỗi cách đặt Rail side, Side panels; đo thứ tự trái sang phải của rail (khung),
  # Explorer và chỗ làm việc (trong màn SSH); tay kéo ở mép giữa; không tràn ngang. Đo ngay sau khi đổi (áp tại chỗ như 1.22), không tải lại màn SSH
  for v in left,left left,right right,left right,right; do
    echo "js chuyen('cai-dat');F().defaultView.moO('c-gd');CHON('railSide','${v%,*}');CHON('sideSide','${v#*,}');chuyen('ssh');'ok'"; echo "ngu 900"
    echo "js (()=>{const f=document.querySelector('#ssh-khung iframe'),o0=f.getBoundingClientRect(),d=f.contentDocument,R=(e)=>{const r=e.getBoundingClientRect();return {left:r.left+o0.left,right:r.right+o0.left,width:r.width}};const o=[['rail',document.querySelector('.rail').getBoundingClientRect()],['nav',R(d.querySelector('.sh-side'))],['main',R(d.querySelector('.sh-main'))]].filter(x=>x[1].width>0).sort((a,b)=>a[1].left-b[1].left),k=R(d.querySelector('.sh-drag')),n=R(d.querySelector('.sh-side')),m=R(d.querySelector('.sh-main'));return [o.map(x=>x[0]).join('-'),Math.abs(o.at(-1)[1].right-innerWidth)<=1,Math.abs((k.left+k.right)/2-(m.left>n.left?n.right:n.left))<=4,document.documentElement.scrollWidth<=innerWidth+1,d.documentElement.scrollWidth<=d.defaultView.innerWidth+1].join('|')})()"; echo "chup $C/gd-${v%,*}-${v#*,}.png"
  done
  echo "het"; } > "$W/kb.txt"
env WK_FKA=app "$W/wk" "$E2E_URL" "$D" "$D/tests/wk_kn_gia.js" < "$W/kb.txt" > "$W/ra.txt" 2>&1
sed 's/^/     /' "$W/ra.txt"
J() { grep '^js = ' "$W/ra.txt" | sed -n "${1}p" | sed 's/^js = //; s/ *$//'; }
kiem 'mặc định: terminal Menlo 13, trang 1280' "$(echo "$(J 4)" | grep -Eq '^Menlo, monospace;13;[0-9]+\|1280$' && echo 1)" "$(J 4)"
kiem 'lối vào c-gd mở Appearance: Theme, Text and motion, Layout, Terminal; ≥ 4 phông; cỡ 11, 12, 13, 14, 16 (D-13); có Reset to default' "$([ "$(J 5)" = 'appearance|Theme,Text and motion,Layout,Terminal|true|11,12,13,14,16|true' ] && echo 1)" "$(J 5)"
kiem 'Theme (D-L7): ô chọn bốn theme; Lunar có lớp trang trí, Frost chỉ hiện tuỳ chọn Frost, mọi khung Frost; Midnight thì mọi khung về Midnight; toast Theme applied' "$(echo "$(J 6)" | grep -q '^midnight,frost,storm,lunar|true|true|true|midnight|.*Theme applied' && echo 1)" "$(J 6)"
kiem 'D-26: mọi khung (khung và tám màn) tối' "$([ "$(J 7)" = 111111111 ] && echo 1)" "$(J 7)"
kiem 'Extra large: trang còn 1024 px, không tràn ngang' "$([ "$(J 9)" = '1024|true|true' ] && echo 1)" "$(J 9)"
kiem 'Default: trang về 1280' "$([ "$(J 11)" = 1280 ] && echo 1)" "$(J 11)"
kiem 'font, cỡ terminal áp ngay, không qua Save' "$([ "$(J 12)" = 'true|true|true' ] && echo 1)" "$(J 12)"
kiem 'terminal đang mở đổi sang phông đã chọn, cỡ 16 tại chỗ và fit lại (ít cột hơn)' "$(a=$(J 4); b=$(J 14); f=${b##*|}; t=${b%|*}; echo "$t" | grep -Eq "^\"$f\", Menlo, monospace;16;" && [ "${t##*;}" -lt "$(echo "${a%%|*}" | sed 's/.*;//')" ] && echo 1)" "$(J 14)"
kiem 'Icon only: rail 58 px, ô ≥ 32, chữ ẩn bằng mắt nhưng còn cho trình đọc màn hình' "$(echo "$(J 16)" | grep -Eq '^58\|true\|true\|true$' && echo 1)" "$(J 16)"
kiem 'đổi thứ tự bằng bàn phím: SSH lên trên Secrets ở rail, focus ở lại công tắc SSH, toast' "$([ "$(J 19)" = 'Waiting,Jenkins,GitLab,Argo CD,SSH,Secrets,API,Setup|ssh|true' ] && echo 1)" "$(J 19)"
kiem 'app từ chối giá trị lạ' "$(grep -q '^TU CHOI' "$W/ra.txt" && echo 1)"
kiem 'tải lại: rail chỉ icon và thứ tự còn nhớ' "$([ "$(J 23)" = 'true|Waiting,Jenkins,GitLab,Argo CD,SSH,Secrets,API,Setup' ] && echo 1)" "$(J 23)"
kiem 'Reset to default (M-ST6): chỉ terminal về Menlo 13; rail, thứ tự, cỡ Large giữ; toast Appearance reset' "$([ "$(J 27)" = 'Waiting,Jenkins,GitLab,Argo CD,SSH,Secrets,API,Setup|true|1163|Menlo|13|Menlo|13|true' ] && echo 1)" "$(J 27)"
kiem 'vị trí trái, trái: rail, Explorer, chỗ làm việc; tay kéo ở mép giữa; không tràn' "$([ "$(J 29)" = 'rail-nav-main|true|true|true|true' ] && echo 1)" "$(J 29)"
kiem 'Explorer (Side panels) bên phải, áp ngay' "$([ "$(J 31)" = 'rail-main-nav|true|true|true|true' ] && echo 1)" "$(J 31)"
kiem 'thanh công cụ bên phải' "$([ "$(J 33)" = 'nav-main-rail|true|true|true|true' ] && echo 1)" "$(J 33)"
kiem 'cả hai bên phải' "$([ "$(J 35)" = 'main-nav-rail|true|true|true|true' ] && echo 1)" "$(J 35)"
kiem 'cửa sổ khác cùng app nhận thay đổi ngay (storage)' "$(grep -q '^STORAGE jig-giao-dien' "$W/ra.txt" && echo 1)"
kiem 'app nhớ cỡ cho lần mở sau (theme của trang nhớ dark, D-26)' "$(grep -q '^NHO dark 110$' "$W/ra.txt" && echo 1)" "$(grep '^NHO' "$W/ra.txt")"
[ $hong = 0 ] && echo XANH || echo "HONG $hong"; exit $hong

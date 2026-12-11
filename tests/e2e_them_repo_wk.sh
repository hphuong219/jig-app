#!/bin/bash
# e2e_them_repo_wk.sh — AC-553, AC-554 (FR-291): hộp JIG.addRepo gọi từ khung Argo trong shell thật, cầu thật (tests/e2e_ws_cau.sh), skill Jenkins giả.
#   1. order-api: Find (tên trần) → một dòng nhóm GitLab khác, «Also adds QA»; Add → toast, khung Jenkins nạp lại, khung Argo (khung gọi) không;
#      du-an.json: pay có order-api, gitlab_nhom vẫn aeh/pay (Q1-9), env thêm QA, repo cũ còn đủ.
#   2. dup: cầu trả nhieu → hai ứng viên; chọn một → Find lại bằng link của nó → Add.
#   3. none: khong-ten → câu lỗi trong hộp, Add tắt; Cancel → {huy:true}.
#   4. order-api lần nữa: «Already in», Add tắt.
#   5. slow (cờ cham): Cancel lúc Find → /du-an/tim/huy, /du-an/tim/tien-do của lượt báo huy:true, không ghi gì.
# TRÊN MAC: CONG=<cổng> CHUP=<thư mục ảnh> /bin/bash tests/e2e_them_repo_wk.sh · CHẠY KHÔ phần cầu (Linux được): KHO=1 /bin/bash tests/e2e_them_repo_wk.sh
# Không đụng cầu 8301, ~/.config/fa-cau, Keychain, GitLab, Jenkins thật. Cổng CONG (mặc định 8553).
set -u
D=$(cd "$(dirname "$0")/.." && pwd); CONG=${CONG:-8553}; KHO=${KHO:-}
[ "$CONG" != 8301 ] || { echo "Không trỏ cầu thật 8301"; exit 3; }
PY=$(command -v /opt/homebrew/bin/python3 || command -v python3); [ -n "$PY" ] || { echo "HONG thiếu python3"; exit 3; }
W=$(mktemp -d "${TMPDIR:-/tmp}/jig-themrepo.XXXXXX") || exit 3; case "$W" in */jig-themrepo.*) ;; *) exit 3 ;; esac
WK=""
. "$D/tests/e2e_ws_cau.sh"
don() { ws_tat; [ -n "$WK" ] && kill "$WK" 2>/dev/null; rm -rf "$W"; }
trap don EXIT; trap 'exit 130' INT TERM HUP
if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$CONG/phien-ban"; then echo "HONG cổng $CONG đang có người dùng"; exit 3; fi
URL="http://127.0.0.1:$CONG/"; RA="$W/ra.txt"; : > "$RA"
noi() { echo "$1" | tee -a "$RA"; }
ws_gia
# tim-du-an giả của bộ này; lệnh khác chuyển cho jk.py của harness (giữ nguyên dữ liệu Waiting, Jenkins)
mv "$W/gia/jk.py" "$W/gia/jk_goc.py"
cat > "$W/gia/jk.py" <<'P'
import json, os, runpy, sys, time
GOC = os.path.dirname(os.path.abspath(__file__)); CO = os.path.join(os.path.dirname(GOC), "co")
C = sys.argv[1] if len(sys.argv) > 1 else ""
if C != "tim-du-an":
    sys.argv[0] = os.path.join(GOC, "jk_goc.py"); runpy.run_path(sys.argv[0], run_name="__main__"); sys.exit(0)
a, G = sys.argv[2], "https://gl.example/"
R = lambda p, envs: {"repo": p.rsplit("/", 1)[1], "nhom": "svc", "jenkins": "AEH/other/{env}/" + p.rsplit("/", 1)[1], "gitlab": p, "bang_chung": "ten", "envs": envs}
print("JIG_TIEN " + json.dumps({"buoc": "jenkins", "env": "SIT", "dang": True}), flush=True)
if a == "slow":
    het = time.time() + 60
    while os.path.exists(os.path.join(CO, "cham")) and time.time() < het: time.sleep(0.2)
if a in ("order-api", "slow"): print(json.dumps({"hang": [R("aeh/other/order-api", ["SIT", "QA"])], "gitlab_nhom": "aeh/other"}))
elif a == "dup": print(json.dumps({"loi": "nhieu", "ung_vien": [{"gitlab": "aeh/a/dup", "link": G + "aeh/a/dup"}, {"gitlab": "aeh/b/dup", "link": G + "aeh/b/dup"}], "con": False}))
elif a == G + "aeh/b/dup": print(json.dumps({"hang": [R("aeh/b/dup", ["SIT"])], "gitlab_nhom": "aeh/b"}))
elif a == "none": print(json.dumps({"loi": "khong-ten"}))
else: print(json.dumps({"loi": "khong-thay"}))
P
ws_chep "$D" "$W/src" || { noi "HONG không chép được mã thử"; exit 4; }
ws_trang_thai "$W/t"
ws_mo "$W/src" "$CONG" "$W/t" || exit 5
# Phần cầu (chạy khô được): tên trần qua /du-an/tim với header Project đích
H=(-H 'Content-Type: application/json' -H "Origin: http://127.0.0.1:$CONG" -H 'X-Jig-Project: pay')
K1=$(curl -s --max-time 20 -X POST "${H[@]}" -d '{"link":"dup","luot":"khotest0000dup01","ma":"pay"}' "${URL}du-an/tim")
echo "$K1" | "$PY" -c 'import json,sys; k=json.load(sys.stdin); sys.exit(0 if k.get("nhieu") and len(k.get("ung_vien") or [])==2 else 1)' \
  && noi "ok   AC-554 cầu thử: /du-an/tim tên trần trùng → nhieu + 2 ung_vien" || { noi "HONG AC-554 cầu thử /du-an/tim dup: $(echo "$K1" | head -c 300)"; exit 4; }
[ -z "$KHO" ] || { echo XANH; exit 0; }
[ "$(uname)" = Darwin ] || { echo "Chỉ chạy WebKit trên Mac; trên Linux dùng KHO=1"; exit 3; }
C=${CHUP:-$W/anh}; mkdir -p "$C" "$W/lai"
{ echo 'import Cocoa'; echo 'import WebKit'; sed -n '/MARK: tab-moi-nut/,/MARK: het-tab-moi-nut/p' "$D/app/main.swift"; } > "$W/lai/app.swift"; cp "$D/tests/wk_ws.swift" "$W/lai/main.swift"
swiftc -swift-version 5 -framework Cocoa -framework WebKit "$W/lai/main.swift" "$W/lai/app.swift" -o "$W/wk" 2> "$W/swiftc.log" || { noi "HONG không dựng được bộ lái"; cat "$W/swiftc.log"; exit 3; }
# Kịch bản phía trang (trong tệp vỏ để nằm trong scope của đơn vị AC-553)
cat > "$W/kb.js" <<'JS'
// Kịch bản phía trang của tests/e2e_them_repo_wk.sh (AC-553, AC-554). Bộ lái tests/wk_ws.swift nạp ở atDocumentStart của khung chính.
(() => {
  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 15) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const khung = (k) => document.querySelector('#' + k + '-khung iframe');
  const F = () => khung('ar'), D = () => F().contentDocument, Wn = () => F().contentWindow;
  const q = (s) => D().querySelector(s), qa = (s) => [...D().querySelectorAll(s)];
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const hop = () => qa('.backdrop').filter((x) => !x.classList.contains('out')).pop();
  const KB = (window.KB = {});
  KB.san = async () => !!F() && !F().hasAttribute('data-src') && D().readyState === 'complete' && !!Wn().JIG && typeof Wn().JIG.addRepo === 'function';
  KB.jkSan = async () => { const f = khung('jk'); return !!f && !f.hasAttribute('data-src') && f.contentDocument.readyState === 'complete' && !!f.contentWindow.JIG; };
  // Ghi lại mọi fetch của khung Argo (hộp dùng W.fetch lúc gọi)
  const nghe = () => { const w = Wn(); if (w.__goi) return; w.__goi = []; const g = w.fetch.bind(w); w.fetch = (u, o = {}) => { w.__goi.push({ u: String(u), b: o.body ? JSON.parse(o.body) : null, h: o.headers || {} }); return g(u, o); }; };
  const mo = async (o) => { nghe(); Wn().__p = Wn().JIG.addRepo(o); return cho(() => hop() && hop().querySelector('[data-ar-find]')); };
  const tim = async () => { hop().querySelector('[data-ar-find]').click(); return cho(() => !hop().querySelector('[data-ar-prog]').textContent && (hop().querySelector('[data-ar-res]').textContent || '')); };

  KB.them = buoc('AC-553', async () => {
    Wn().__giu = 1; khung('jk').contentWindow.__giu = 1;
    await mo({ repo: 'order-api', ma: 'pay', app: 'pay-order-sit', env: 'sit', anh: ['reg.example/aeh/order-api:1.4.0'] });
    const b = hop();
    kiem('AC-553', 'hộp mở trong khung Argo, Project đích pay, dòng ngữ cảnh có app và ảnh', !!b && q('[data-ar-dich]').value === 'pay' && /pay-order-sit/.test(chu(b.querySelector('.addrepo-ctx'))), b && chu(b));
    const r = await tim();
    kiem('AC-554', 'Find tên trần: một dòng aeh/other/order-api, «Also adds QA»', /aeh\/other\/order-api/.test(r) && /Also adds QA/.test(r), r);
    const a = b.querySelector('[data-ar-add]');
    kiem('AC-553', 'Add bật sau Find', !a.disabled, chu(b.querySelector('[data-ar-why]')));
    const g = Wn().__goi.find((x) => x.u === '/du-an/tim');
    kiem('AC-553', '/du-an/tim mang X-Jig-Project = pay và ma = pay', !!g && g.h['X-Jig-Project'] === 'pay' && g.b.ma === 'pay', g);
    a.click();
    const k = await Wn().__p;
    kiem('AC-553', 'Add xong trả {ok, ma:pay, repo:order-api}', k && k.ok && k.ma === 'pay' && k.repo === 'order-api', k);
    kiem('AC-553', 'toast «order-api added to …»', qa('.toast').some((t) => /order-api added to/.test(chu(t))), qa('.toast').map(chu));
    const nap = await cho(() => khung('jk').contentWindow && khung('jk').contentWindow.__giu === undefined && khung('jk').contentDocument.readyState === 'complete', 10);
    kiem('AC-553', 'khung Jenkins được nạp lại', !!nap, '');
    kiem('AC-553', 'khung Argo (khung gọi) không bị nạp lại', Wn().__giu === 1, '');
  });

  KB.dup = buoc('AC-553', async () => {
    await mo({ repo: 'dup', ma: 'pay' });
    const r = await tim();
    const c = [...hop().querySelectorAll('[data-ar-cand]')];
    kiem('AC-553', 'nhieu: hai ứng viên', c.length === 2 && /More than one GitLab repo is named dup/.test(r), r);
    Wn().__goi.length = 0; c[1].click();
    await cho(() => hop().querySelector('.addrepo-row'));
    const g = Wn().__goi.find((x) => x.u === '/du-an/tim');
    kiem('AC-553', 'chọn ứng viên: Find lại bằng link của nó', !!g && g.b.link === 'https://gl.example/aeh/b/dup', g);
    hop().querySelector('[data-ar-add]').click();
    const k = await Wn().__p;
    kiem('AC-553', 'Add ứng viên đã chọn', k && k.ok && k.repo === 'dup', k);
  });

  KB.none = buoc('AC-553', async () => {
    await mo({ repo: 'none', ma: 'pay' });
    const r = await tim();
    kiem('AC-553', 'khong-ten: câu của cầu trong hộp, Add tắt', /GitLab has no repo named none/.test(r) && hop().querySelector('[data-ar-add]').disabled, r);
    hop().querySelector('[data-ar-huy]').click();
    const k = await Wn().__p;
    kiem('AC-553', 'Cancel → {huy:true}', k && k.huy === true, k);
  });

  KB.lai = buoc('AC-553', async () => {
    await mo({ repo: 'order-api', ma: 'pay' });
    const r = await tim();
    kiem('AC-553', 'repo vừa thêm: «Already in», Add tắt', /Already in/.test(r) && hop().querySelector('[data-ar-add]').disabled, r);
    hop().querySelector('[data-ar-huy]').click(); await Wn().__p;
  });

  KB.huy = buoc('AC-553', async () => {
    await mo({ repo: 'slow', ma: 'pay' });
    Wn().__goi.length = 0;
    hop().querySelector('[data-ar-find]').click();
    const tien = await cho(() => chu(hop().querySelector('[data-ar-prog]')));
    kiem('AC-553', 'đang Find: có dòng tiến độ, Add tắt', !!tien && hop().querySelector('[data-ar-add]').disabled, tien);
    const luot = (Wn().__goi.find((x) => x.u === '/du-an/tim') || { b: {} }).b.luot;
    hop().querySelector('[data-ar-huy]').click();
    const k = await Wn().__p;
    kiem('AC-553', 'Cancel lúc Find → {huy:true}, gửi /du-an/tim/huy đúng luot', k && k.huy && Wn().__goi.some((x) => x.u === '/du-an/tim/huy' && x.b.luot === luot), Wn().__goi.map((x) => x.u));
    const v = await cho(async () => { const t = await (await Wn().fetch('/du-an/tim/tien-do?luot=' + luot)).json(); return t.huy ? t : null; }, 5);
    kiem('AC-553', 'cầu: lượt bị huỷ (tien-do huy:true)', !!v, v);
  });
})();
JS
K="$W/kb.txt"; kb() { echo "$*" >> "$K"; }; : > "$K"
kb "kich 1280 800"; kb "theme dark"; kb "mo ${URL}#jenkins"; kb "cho KB.jkSan()"; kb "js location.hash='#argo'"; kb "cho KB.san()"
kb "chay KB.them()"; kb "chup $C/them-repo-xong.png"
kb "chay KB.dup()"; kb "chay KB.none()"; kb "chup $C/them-repo-khong-ten.png"; kb "chay KB.lai()"
kb "co cham"; kb "chay KB.huy()"; kb "bo cham"; kb "het"
"$W/wk" "$URL" "$D" "$W/kb.js" "$W/co" < "$K" > "$W/chinh.log" 2>&1 & WK=$!; wait "$WK"; m=$?; WK=""
grep -E '^(ok  |HONG) ' "$W/chinh.log" | tee -a "$RA"; [ $m = 0 ] || { noi "HONG bộ lái dừng giữa chừng (mã $m)"; tail -15 "$W/chinh.log"; }
# Trạng thái cầu sau Add: Q1-9 và repo cũ
"$PY" - "$W/t/goc/du-an.json" <<'PYX' | tee -a "$RA"
import json, sys
p = next((x for x in json.load(open(sys.argv[1], encoding="utf-8"))["ds"] if x["ma"] == "pay"), {})
r, ok = p.get("repos") or {}, lambda a, t, d: print(("ok   " if d else "HONG ") + a + " " + t + ("" if d else "  (" + json.dumps(p)[:400] + ")"))
ok("AC-553", "du-an.json: pay có order-api và dup, repo cũ order-svc, ledger còn đủ", all(x in r for x in ("order-api", "dup", "order-svc", "ledger")))
ok("AC-554", "du-an.json: gitlab_nhom của pay vẫn aeh/pay (Q1-9)", p.get("gitlab_nhom") == "aeh/pay")
ok("AC-554", "du-an.json: env QA được thêm", "QA" in (p.get("envs") or []))
ok("AC-553", "du-an.json: không có repo slow, none", "slow" not in r and "none" not in r)
PYX
[ -z "${CHUP:-}" ] || cp "$W/chinh.log" "$C/" 2>/dev/null
H=$(grep -c '^HONG' "$RA"); O=$(grep -c '^ok ' "$RA"); echo "ok $O · HONG $H"; [ "$H" = 0 ] && echo XANH || echo "HONG $H"; [ "$H" = 0 ]

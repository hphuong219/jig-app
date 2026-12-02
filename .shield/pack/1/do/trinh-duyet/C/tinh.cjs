// Lát C (trinh-duyet): đo trang của bản dựng thật trên Chrome headless riêng. UNIT: AC-115 (trang SSH tách tệp, ghép đúng, CSP),
// AC-116 (token: cỡ chữ, chiều cao, tương phản sáng và tối, không vỡ trang), AC-129 (JS màn SSH ghép theo THU_TU, make check chặn định dạng và cú pháp).
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { chromium } = require(require('os').homedir() + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const U = process.env.UNIT, CONG = +process.env.CONG, CAU = process.env.CAU_DIR, SRC = process.env.SRC, W = process.env.W, T = process.env.T, URL_ = `http://127.0.0.1:${CONG}`;
let hong = 0, dem = 0;
const kiem = (ten, d, them = '') => { console.log(`${d ? 'ok  ' : 'HONG'} ${U} ${ten}${!d && them !== '' ? ' | ' + String(them).slice(0, 700) : ''}`); d ? dem++ : hong++; };
const ghi = (s) => console.log('     ' + s);
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = (f) => fs.readFileSync(f, 'utf8');
const DO = {};
DO['AC-115'] = async (b) => {
  for (const f of ['ssh/trang.html', 'ssh/trang.css', 'ssh/js/THU_TU']) kiem(`bản dựng có ${f}`, fs.existsSync(path.join(CAU, f)));
  const thu = doc(path.join(CAU, 'ssh/js/THU_TU')).split('\n').map((x) => x.trim()).filter(Boolean);
  kiem('bản dựng chép đủ mọi module JS trong THU_TU', thu.length > 5 && thu.every((t) => fs.existsSync(path.join(CAU, 'ssh/js', t))), thu.filter((t) => !fs.existsSync(path.join(CAU, 'ssh/js', t))));
  const r = await fetch(URL_ + '/ssh'), html = await r.text(), csp = r.headers.get('content-security-policy') || '';
  kiem('GET /ssh của bản dựng trả 200 và trang đã ghép (không còn chỗ giữ __SSH_*__)', r.status === 200 && !/__SSH_(CSS|JS|TERM)__/.test(html) && html.length > 30000, `${r.status} ${html.length}`);
  kiem('CSS của ssh/trang.css nằm nội tuyến trong trang', html.includes(doc(path.join(CAU, 'ssh/trang.css')).slice(0, 400)));
  kiem('CSP nội tuyến như bản trước tách (b1f37e6): cùng chỉ thị, frame-src chỉ self và dải ttyd loopback', /^default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'self'; connect-src 'self'; img-src data:; font-src data:; frame-src 'self'( http:\/\/127\.0\.0\.1:\d+)*; form-action 'none'; base-uri 'none'; frame-ancestors 'self'$/.test(csp), csp);
  const vo = doc(path.join(CAU, 'devops_cau.py'));
  kiem('vỏ devops_cau.py của bản dựng không còn chuỗi trang SSH (PAGE_SSH = """ hay HTML nội tuyến)', !/PAGE_SSH\s*=\s*["'(]/.test(vo) && !/<html|<script/i.test(vo), vo.length);
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), loi = [];
  p.on('pageerror', (e) => loi.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') loi.push('console: ' + m.text()); });
  await p.goto(URL_ + '/#ssh'); await ngu(2500);
  const f = p.frames().find((x) => new URL(x.url()).pathname === '/ssh');
  const co = f && await f.evaluate(() => ({ rong: !!document.querySelector('#rong'), tua: (document.querySelector('#r-tua') || {}).textContent, fn: typeof moHost }));
  kiem('trang SSH của bản dựng chạy trong trình duyệt: màn rỗng có, JS ghép chạy được (moHost)', !!co && co.rong && !!co.tua && co.fn === 'function', JSON.stringify(co));
  kiem('không lỗi JS hay lỗi CSP trên trang SSH của bản dựng', loi.length === 0, loi.join(' / '));
  await c.close();
  const mk = doc(path.join(SRC, 'Makefile'));
  kiem('make check có node --check cho JS màn SSH (từng module ssh/js/*.js)', /node --check \$\$f/.test(mk) && /for f in ssh\/js\/\*\.js/.test(mk), (mk.match(/.*node --check.*/g) || []).join(' / '));
};
DO['AC-129'] = async () => {
  const thu = doc(path.join(CAU, 'ssh/js/THU_TU')).split('\n').map((x) => x.trim()).filter(Boolean);
  const ghep = thu.map((t) => doc(path.join(CAU, 'ssh/js', t))).join('');
  const html = await (await fetch(URL_ + '/ssh')).text();
  // Cầu thay __CHUNG__ (cau/trang/chung.js) và __CSS__ (ui/*.css) trên cả trang lúc phục vụ: ghép đúng là mọi đoạn giữa các chỗ giữ đó nằm liền nhau, đúng thứ tự, trong một thẻ script
  const chung = doc(path.join(CAU, 'cau/trang/chung.js'));
  const mong = ghep.split('__CHUNG__').join(chung);
  const coCss = mong.includes('__CSS__');
  kiem('trang /ssh của bản dựng chứa đúng chuỗi ghép các module theo ssh/js/THU_TU (sau khi cầu thay __CHUNG__ bằng cau/trang/chung.js)', !coCss && html.includes('<script>' + mong + '</script>'), `${ghep.length} ký tự, __CSS__ trong JS: ${coCss}, có đoạn đầu: ${html.includes(mong.slice(0, 300))}`);
  const dao = [...thu].reverse().map((t) => doc(path.join(CAU, 'ssh/js', t))).join('');
  kiem('thứ tự ghép là THU_TU (đảo thứ tự thì không khớp)', !html.includes(dao));
  const dsNguon = fs.readdirSync(path.join(SRC, 'ssh/js')).filter((x) => x.endsWith('.js')).sort();
  kiem('mọi module ssh/js/*.js đều có trong THU_TU, không module nào bị bỏ', JSON.stringify(dsNguon) === JSON.stringify([...thu].sort()), JSON.stringify(dsNguon.filter((x) => !thu.includes(x))));
  for (const t of thu) { const r = spawnSync('/opt/homebrew/bin/node', ['--check', path.join(SRC, 'ssh/js', t)], { encoding: 'utf8' }); if (r.status) kiem(`node --check ${t}`, false, r.stderr); }
  kiem('mọi module qua node --check', true);
  // make check với Biome ghim: thiếu Biome thì dừng và nói cách cài; tệp lệch định dạng thì dừng; lỗi cú pháp thì dừng
  const BIN = path.join(W, 'bin'); fs.mkdirSync(BIN, { recursive: true });
  const cai = spawnSync('/bin/sh', [path.join(SRC, 'tools/cong-cu.sh')], { encoding: 'utf8', env: { ...process.env, JIG_CONG_CU: BIN }, timeout: 180000 });
  const biome = spawnSync('/bin/sh', [path.join(SRC, 'tools/cong-cu.sh'), 'in'], { encoding: 'utf8', env: { ...process.env, JIG_CONG_CU: BIN } }).stdout.trim().split(/\s+/)[0];
  if (!fs.existsSync(biome)) { console.log('KHONG-DO không tải được Biome ghim: ' + (cai.stderr || '').slice(-300)); process.exit(3); }
  ghi('Biome ghim: ' + biome + ' ' + spawnSync(biome, ['--version'], { encoding: 'utf8' }).stdout.trim());
  const sao = path.join(T, 'sao'); spawnSync('/usr/bin/rsync', ['-a', '--exclude', '.shield', '--exclude', 'build', '--exclude', 'node_modules', SRC + '/', sao + '/']);
  const mk = (env) => spawnSync('/usr/bin/make', ['-C', sao, 'check'], { encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120000 });
  const r0 = mk({ JIG_CONG_CU: path.join(T, 'trong') });
  kiem('thiếu Biome: make check dừng (khác 0) và nói cách cài', r0.status !== 0 && /thiếu .*biome.*tools\/cong-cu\.sh/s.test(r0.stdout + r0.stderr), (r0.stdout + r0.stderr).slice(-300));
  const f1 = path.join(sao, 'ssh/js', thu[3]); const goc = doc(f1);
  fs.writeFileSync(f1, goc.replace(/\n  /, '\n      '));
  const r1 = mk({ JIG_CONG_CU: BIN });
  kiem(`một module lệch định dạng (${thu[3]}): make check dừng ở bước Biome`, r1.status !== 0 && /format|Formatter|would have|differ/i.test(r1.stdout + r1.stderr), (r1.stdout + r1.stderr).slice(-400));
  fs.writeFileSync(f1, goc + '\nconst ( = 1;\n');
  const r2 = mk({ JIG_CONG_CU: BIN });
  kiem(`một module lỗi cú pháp: make check không xanh`, r2.status !== 0, (r2.stdout + r2.stderr).slice(-300));
  fs.writeFileSync(f1, goc);
  const rB = spawnSync(biome, ['format'], { encoding: 'utf8', cwd: SRC });  // như Makefile: biome.json chọn ssh/js/*.js, ssh/tach/*.js
  kiem('mã hiện tại qua biome format (không lệch định dạng)', rB.status === 0, (rB.stdout + rB.stderr).slice(-400));
  const tests = fs.readdirSync(path.join(SRC, 'tests')).filter((x) => /\.(py|cjs|js)$/.test(x)).filter((x) => doc(path.join(SRC, 'tests', x)).split('\n').some((d) => !/^\s*(#|\/\/)/.test(d) && /["'][^"'\n]*["']\s+in\s+C\.PAGE_SSH/.test(d)));
  kiem('tests/ không còn kiểm dạng "…" in C.PAGE_SSH', tests.length === 0, tests.join(', '));
};
DO['AC-116'] = async (b) => {
  const trang = [['jenkins', '/#jenkins', '#jk-khung iframe'], ['secret', '/#secret', '#sm-khung iframe'], ['setup', '/#cai-dat', '#cd-khung iframe'], ['ssh', '/#ssh', '#ssh-khung iframe']];
  const DO_TRANG = () => {
    const lum = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return { L: 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b), a: +a, rgb: [r, g, b] }; };
    const nen = (e) => { const lop = []; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; const l = lum(c); if (l && l.a > 0) { lop.push(l); if (l.a >= 1) break; } } if (!lop.length || lop[lop.length - 1].a < 1) lop.push(lum(getComputedStyle(document.documentElement).backgroundColor) || { rgb: [255, 255, 255], a: 1 }); let rgb = lop[lop.length - 1].rgb; for (let i = lop.length - 2; i >= 0; i--) rgb = rgb.map((v, k) => lop[i].rgb[k] * lop[i].a + v * (1 - lop[i].a)); return lum(`rgb(${rgb.join(',')})`).L; };
    const ti = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const hien = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0.2 && !e.closest('[hidden],[aria-hidden=true]') && r.bottom > 0 && r.top < innerHeight; };
    const chu = [...document.querySelectorAll('body *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && hien(e) && !e.disabled && !e.closest(':disabled') && !e.closest('.an-chu,.sr-only'));
    const nho = chu.map((e) => [e.tagName + '.' + e.className, parseFloat(getComputedStyle(e).fontSize), e.textContent.trim().slice(0, 20)]).filter((x) => x[1] < 12);
    const kem = chu.map((e) => { const s = getComputedStyle(e), c = lum(s.color); if (!c) return null; const n = nen(e); const l = c.a < 1 ? null : c.L; return l === null ? null : [e.tagName + '.' + String(e.className).slice(0, 30), ti(l, n).toFixed(2), e.textContent.trim().slice(0, 24)]; }).filter((x) => x && +x[1] < 4.5);
    const than = parseFloat(getComputedStyle(document.body).fontSize);
    const nut = [...document.querySelectorAll('.j-nut')].filter(hien).map((e) => [e.className, Math.round(e.getBoundingClientRect().height), Math.round(e.getBoundingClientRect().width)]);
    // #r-tim (ô tìm của màn rỗng SSH) theo prototype.html .search cao 40 px (FR-68): ngoại lệ có chủ đích, ghi riêng ở báo cáo
    const o = [...document.querySelectorAll('.j-o')].filter(hien).filter((e) => e.id !== 'r-tim').filter((e) => e.tagName !== 'TEXTAREA').map((e) => Math.round(e.getBoundingClientRect().height));
    const css = getComputedStyle(document.documentElement), tok = ['--cao-hang', '--cao-nut', '--co-than', '--co-nho', '--co-phu'].map((v) => [v, css.getPropertyValue(v).trim()]);
    const vien = (() => { const e = document.querySelector('.j-o'); if (!e) return null; const s = getComputedStyle(e); const c = lum(s.borderTopColor); return c ? ti(c.L, nen(e.parentElement || e)).toFixed(2) : null; })();
    const tran = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return { than, nho: nho.slice(0, 6), soNho: nho.length, kem: kem.slice(0, 6), soKem: kem.length, soChu: chu.length, nut: nut.filter((x) => !/j-nut--icon/.test(x[0]) ? x[1] !== 32 : x[1] !== 32 || x[2] !== 32).slice(0, 5), soNut: nut.length, o: o.filter((h) => h !== 32), soO: o.length, tok, vien, tran };
  };
  for (const theme of ['light', 'dark']) {
    const c = await b.newContext({ viewport: { width: 1180, height: 860 }, colorScheme: theme }), p = await c.newPage(), loi = [];
    p.on('pageerror', (e) => loi.push(String(e)));
    for (const [ten, u, khung] of trang) {
      await p.goto(URL_ + u); await ngu(1800);
      const f = p.frames().find((x) => { try { return x.url() && x.parentFrame() === p.mainFrame() && x !== p.mainFrame() && (x.url().includes('/' + (ten === 'setup' ? 'cai-dat' : ten))); } catch { return false; } });
      if (!f) { kiem(`${theme} ${ten}: có khung trang`, false, p.frames().map((x) => x.url()).join(' ')); continue; }
      const r = await f.evaluate(DO_TRANG);
      if (ten === 'jenkins' && theme === 'light') ghi('token: ' + JSON.stringify(r.tok));
      kiem(`${theme} ${ten}: chữ thân 14 px`, r.than === 14, r.than);
      kiem(`${theme} ${ten}: mọi chữ hiện ≥ 12 px (${r.soChu} phần tử chữ)`, r.soNho === 0, JSON.stringify(r.nho));
      kiem(`${theme} ${ten}: mọi cặp chữ/nền ≥ 4.5:1`, r.soKem === 0, `${r.soKem} cặp: ${JSON.stringify(r.kem)}`);
      kiem(`${theme} ${ten}: nút j-nut cao 32 px, nút biểu tượng 32×32 (${r.soNut} nút)`, r.nut.length === 0, JSON.stringify(r.nut));
      if (r.soO) kiem(`${theme} ${ten}: ô nhập j-o cao 32 px (${r.soO} ô)`, r.o.length === 0, JSON.stringify(r.o));
      if (r.vien !== null) kiem(`${theme} ${ten}: viền ô nhập --vien-dk ≥ 3:1 với nền`, +r.vien >= 3, r.vien);
      kiem(`${theme} ${ten}: trang không tràn ngang ở 1180 px`, r.tran <= 0, r.tran);
      await p.screenshot({ path: path.join(W, `tinh-116-${theme}-${ten}.png`) }).catch(() => {});
    }
    kiem(`${theme}: không lỗi JS`, loi.length === 0, loi.join(' / '));
    await c.close();
  }
  const tc = doc(path.join(CAU, 'ui/token.css')), tp = doc(path.join(CAU, 'ui/thanh-phan.css'));
  kiem('token: --cao-hang 28px, --cao-nut 32px trong bản dựng', /--cao-hang:\s*28px/.test(tc) && /--cao-nut:\s*32px/.test(tc), (tc.match(/--cao-(hang|nut):[^;]+/g) || []).join(' '));
  kiem('giữ tên class vai nút j-nut--chinh, --phu, --lang, --nguy, --icon', ['j-nut--chinh', 'j-nut--phu', 'j-nut--lang', 'j-nut--nguy', 'j-nut--icon'].every((x) => tp.includes('.' + x)));
};
(async () => {
  const f = DO[U]; if (!f) { console.log('KHONG-DO tinh không có phép đo cho ' + U); process.exit(3); }
  setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 600000).unref();
  const b = await chromium.connectOverCDP(`http://127.0.0.1:${CONG + 2}`);
  await f(b);
  console.log(hong ? `BI-PHA ${hong}` : `GIU ${dem}`); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('KHONG-DO ' + String(e && e.stack || e).slice(0, 500)); process.exit(3); });

// AC-262 (FR-169), AC-260, FR-168: helper dùng chung ui/jig.js (ES module) chạy trên DOM giả (tests/dom_gia.cjs), so với prototype/app.js của PRD Midnight.
// Bộ icon và logo phải chép NGUYÊN prototype; confirm có gate, Enter, Esc, bấm nền; drawer Esc, bấm nền; toast 3,2 giây; ago; envTabs, guard, stepper,
// poller, thẻ lỗi khi dựng màn hỏng. Không trình duyệt, không cầu.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { taoDom, suKien } = require('./dom_gia.cjs');

const G = path.join(__dirname, '..');
const PROTO = path.join(G, 'docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype');
const appJs = fs.readFileSync(path.join(PROTO, 'app.js'), 'utf8');

// window giả: sự kiện của window, CustomEvent, kho; jig.js đọc window lúc nạp nên dựng trước khi import
const nghe = {};
const doc = taoDom({ tuTao: false });
doc.readyState = 'complete';
doc.hidden = false;
const kho = {};
globalThis.window = {
  document: doc, addEventListener: (t, f) => { (nghe[t] ||= []).push(f); }, removeEventListener: (t, f) => { nghe[t] = (nghe[t] || []).filter((x) => x !== f); },
  dispatchEvent: (e) => { (nghe[e.type] || []).slice().forEach((f) => f(e)); return true; }, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } },
  localStorage: { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); } }, innerWidth: 1180, innerHeight: 760, location: { hash: '#jenkins', reload() {} },
  history: { replaceState: (a, b, h) => { window.location.hash = h; } }, navigator: {}, console: { error() {} },
};
window.top = window;
const phim = (key, target) => (nghe.keydown || []).slice().forEach((f) => f(suKien('keydown', { key, target })));
const ngat = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
let M;
test.before(async () => { M = await import(path.join(G, 'ui/jig.js')); });

test('FR-168, D-07 bộ icon: LINE 54 icon (42 của app.js + 9 của screens/ssh.js + 3 SVG viết tay của prototype) và BRAND 9 logo chép nguyên prototype; icon(), brand() sinh đúng chuỗi của prototype', () => {
  const line = vm.runInNewContext(appJs.slice(appJs.indexOf('const LINE = {') + 'const LINE = '.length, appJs.indexOf('};', appJs.indexOf('const LINE = {')) + 1).replace(/^/, '(') + ')');
  // + 9 icon riêng của màn SSH ở prototype/screens/ssh.js (P_, «Đề xuất đưa lên LINE của app.js»), chép nguyên.
  const sshJs = fs.readFileSync(path.join(PROTO, 'screens/ssh.js'), 'utf8'), iP = sshJs.indexOf('const P_ = {');
  const pSsh = vm.runInNewContext('(' + sshJs.slice(iP + 'const P_ = '.length, sshJs.indexOf('};', iP) + 1) + ')');
  assert.equal(Object.keys(pSsh).length, 9); for (const k of Object.keys(pSsh)) assert.ok(!(k in line), `icon ${k} của SSH trùng tên LINE`);
  // D-07: + 3 SVG viết tay của prototype (screens/argo.js: ⋯ tô, mũi tên lên; Wrap không có trong prototype nên dùng hình edit của screens/ssh.js), chép nguyên
  const argoJs = fs.readFileSync(path.join(PROTO, 'screens/argo.js'), 'utf8');
  const more = /const MORE = '(<svg[^']*<\/svg>)'/.exec(argoJs)[1], up = /data-l="up"[^>]*>(<svg[^>]*>)(<path[^>]*\/>)<\/svg>/.exec(argoJs);
  assert.deepStrictEqual({ ...M.LINE }, { ...line, ...pSsh, 'more-fill': more.replace(/^<svg[^>]*>|<\/svg>$/g, ''), 'chev-up': up[2], wrap: pSsh.edit }); assert.equal(Object.keys(M.LINE).length, 54);
  assert.deepStrictEqual([...M.FILL], ['more-fill'], 'chỉ ⋯ của Argo tô kín như prototype');
  assert.equal(String(M.icon('more-fill')).replace('class="ico "', 'class="ico"'), more, 'icon ⋯ tô: đúng thẻ svg của prototype');
  assert.equal(String(M.icon('chev-up')).replace('class="ico "', 'class="ico"').replace(' aria-hidden="true"', ''), up[1] + up[2] + '</svg>', 'mũi tên lên: đúng svg của prototype');
  const src = fs.readFileSync(path.join(PROTO, 'icons-brand.js'), 'utf8'), brand = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1));
  assert.deepStrictEqual(Object.fromEntries(Object.entries(M.BRAND).map(([k, v]) => [k, { d: v.d, c: v.c }])), brand);
  // hàm icon, brand của prototype chạy trên cùng dữ liệu
  const ctx = { window: { BRAND: brand }, LINE: line };
  const fnIcon = appJs.slice(appJs.indexOf('  const icon = '), appJs.indexOf('\n', appJs.indexOf('  const icon = ')));
  const fnBrand = appJs.slice(appJs.indexOf('  const brand = '), appJs.indexOf('\n  };', appJs.indexOf('  const brand = ')) + 5);
  vm.runInNewContext(fnIcon.replace('const icon', 'globalThis.icon') + '\n' + fnBrand.replace('const brand', 'globalThis.brand'), ctx);
  for (const n of [...Object.keys(line), 'khong-co']) assert.equal(String(M.icon(n)), ctx.icon(n), n);
  for (const [n, a, o] of [['jenkins', 22], ['jenkins', 24], ['gitlab', 12], ['helm', 12, { tile: true }], ['helm', 12, { mono: true }], ['sonarqube', 12], ['postman', 36], ['khong-co', 22]]) {
    assert.equal(String(M.brand(n, a, o)), ctx.brand(n, a, o), n + JSON.stringify(o || {}));
  }
  assert.deepStrictEqual(M.NAV.map((n) => [n.id, n.label, n.key]), [['cho', 'Waiting', ''], ['jenkins', 'Jenkins', '⌘1'], ['git', 'GitLab', '⌘4'], ['argo', 'Argo CD', '⌘6'], ['secret', 'Secrets', '⌘2'], ['ssh', 'SSH', '⌘3'], ['api', 'API', '⌘5']]);
});

test('FR-169 html`` tự escape; html``, icon(), raw() và mảng của chúng giữ nguyên; toString cho template thường', () => {
  const ten = '<img src=x onerror=1> & "q"';
  const h = M.html`<b>${ten}</b>${M.icon('x')}${[M.html`<i>${1}</i>`, '<s>']}${null}${false}`;
  assert.equal(String(h), `<b>&lt;img src=x onerror=1&gt; &amp; &quot;q&quot;</b>${M.icon('x')}<i>1</i>&lt;s&gt;`);
  assert.ok(h instanceof M.SafeHTML); assert.equal(`${M.raw('<b>')}`, '<b>');
});

test('AC-262 (FR-169) ago: khuôn just now, N min ago, N h ago, N d ago (đầu vào là phút, như prototype)', () => {
  assert.deepStrictEqual([0, 0.9, 1, 59.4, 59.6, 90, 23.6 * 60, 3 * 1440].map(M.JIG.ago), ['just now', 'just now', '1 min ago', '59 min ago', '60 min ago', '2 h ago', '24 h ago', '3 d ago']);
});

test('AC-262 (FR-169) confirm: gõ đúng tên env (phân biệt hoa thường) mới bật nút; Enter bấm khi đã bật; Esc và bấm nền là huỷ', async () => {
  const mo = (o) => { const p = M.JIG.confirm({ title: 'Restart pods', body: '<p>x</p>', confirm: 'Restart', danger: true, typeToConfirm: 'PROD', ...o }); return { p, bd: doc.querySelectorAll('.backdrop').at(-1) }; };
  let { p, bd } = mo();
  const nut = [...bd.querySelectorAll('.modal-foot .btn')].pop(), o = bd.querySelector('[data-gate]');
  assert.ok(bd.querySelector('.modal.danger')); assert.equal(nut.textContent, 'Restart'); assert.ok(nut.classList.contains('danger')); assert.equal(bd.querySelector('.field label').textContent, 'Type PROD to confirm');
  assert.equal(nut.disabled, true);
  o.value = 'prod'; o.dispatchEvent(suKien('input')); assert.equal(nut.disabled, true, 'phân biệt hoa thường');
  o.dispatchEvent(suKien('keydown', { key: 'Enter' })); await ngat(); assert.ok(bd.isConnected || bd.classList.contains('out'));
  o.value = ' PROD '; o.dispatchEvent(suKien('input')); assert.equal(nut.disabled, false);
  bd.dispatchEvent = bd.dispatchEvent.bind(bd);
  nut.click = () => bd.dispatchEvent(suKien('click', { target: nut }));  // DOM giả không nổi bọt: bấm nút là sự kiện click của nền với target là nút
  o.dispatchEvent(suKien('keydown', { key: 'Enter' }));
  assert.equal(await p, true);
  ({ p, bd } = mo({ typeToConfirm: undefined, danger: false })); assert.ok(bd.querySelector('.btn.primary')); phim('Escape'); assert.equal(await p, false);
  ({ p, bd } = mo({ typeToConfirm: undefined })); bd.dispatchEvent(suKien('click', { target: bd })); assert.equal(await p, false);
});

test('AC-262 (FR-169) drawer: rộng min(w, 96vw) qua --w; Esc đóng (không khi có hộp mở trên nó); bấm nền, nút Close đóng', async () => {
  const d = M.JIG.drawer({ title: 'order-svc <span class="faint">#12</span>', sub: 'UAT', width: 640 });
  const w = doc.querySelector('.drawer-wrap'); assert.equal(d.root.getAttribute('style'), '--w:640px'); assert.equal(w.querySelector('.drawer-head h2').textContent, 'order-svc #12');
  const hop = M.JIG.modal({ title: 'x' }); phim('Escape'); assert.ok(!w.classList.contains('out'), 'Esc đóng hộp trước'); await hop;
  phim('Escape'); assert.ok(w.classList.contains('out'));
  const d2 = M.JIG.drawer({ title: 'b' }), w2 = doc.querySelectorAll('.drawer-wrap').at(-1);
  w2.dispatchEvent(suKien('click', { target: w2 })); assert.ok(w2.classList.contains('out')); assert.equal(typeof d2.close, 'function');
  const w3 = (M.JIG.drawer({ title: 'c' }), doc.querySelectorAll('.drawer-wrap').at(-1)); w3.dispatchEvent(suKien('click', { target: w3.querySelector('[data-close]') })); assert.ok(w3.classList.contains('out'));
});

test('AC-262 (FR-169) toast: góc màn, role=status, icon theo loại, tự tắt sau 3,2 giây', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const x = M.JIG.toast('Copied: <code>a</code>', 'warn');
  assert.equal(x.getAttribute('role'), 'status'); assert.ok(x.parentNode.classList.contains('toasts')); assert.ok(x.querySelector('svg.ico')); assert.equal(x.querySelector('span').getAttribute('style'), 'color:var(--warn)');
  assert.equal(M.JIG.TOAST_MS, 3200);
  t.mock.timers.tick(3199); assert.ok(!x.classList.contains('out')); t.mock.timers.tick(1); assert.ok(x.classList.contains('out')); t.mock.timers.tick(220); assert.ok(!x.isConnected);
});

test('AC-331 (FR-218) toast có action không tự tắt sau TOAST_MS; bấm nút gọi onClick một lần rồi tắt', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const cu = M.JIG.TOAST_MS; M.JIG.TOAST_MS = 5;
  try {
    let dem = 0;
    const x = M.JIG.toast('PROD session needed', 'warn', { action: { label: 'Sign in <b>', onClick: () => { dem++; } } });
    assert.equal(x.getAttribute('role'), 'status');
    const nut = x.querySelector('[data-toast-act]'), dong = x.querySelector('[data-toast-close]');
    assert.ok(nut.classList.contains('btn') && nut.classList.contains('ghost') && nut.classList.contains('sm')); assert.equal(nut.textContent, 'Sign in <b>', 'label qua esc');
    assert.equal(dong.getAttribute('aria-label'), 'Dismiss'); assert.ok(dong.querySelector('svg.ico'));
    t.mock.timers.tick(60000); assert.ok(!x.classList.contains('out') && x.isConnected, 'có action: giữ tới khi bấm');
    x.dispatchEvent(suKien('click', { target: nut })); x.dispatchEvent(suKien('click', { target: nut }));
    assert.equal(dem, 1); assert.ok(x.classList.contains('out'));
    t.mock.timers.tick(220); assert.ok(!x.isConnected);
  } finally { M.JIG.TOAST_MS = cu; }
});

test('AC-331 (FR-218) toast: nút đóng tắt không gọi action; t.dong() tắt từ ngoài', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let dem = 0;
  const x = M.JIG.toast('a', 'info', { action: { label: 'Go', onClick: () => { dem++; } } });
  x.dispatchEvent(suKien('click', { target: x.querySelector('[data-toast-close]') }));
  assert.ok(x.classList.contains('out')); x.dispatchEvent(suKien('click', { target: x.querySelector('[data-toast-act]') }));
  assert.equal(dem, 0, 'đã tắt: action không chạy'); t.mock.timers.tick(220); assert.ok(!x.isConnected);
  const y = M.JIG.toast('b', 'ok', { action: { label: 'Go', onClick() {} } }); y.dong(); assert.ok(y.classList.contains('out'));
});

test('AC-331 (FR-218) toast ms riêng: {ms:5} tắt sau 5 ms dù TOAST_MS lớn; ms:0 không tự tắt; không opts thì không có nút', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const x = M.JIG.toast('a', 'ok', { ms: 5 });
  assert.ok(!x.querySelector('button'));
  t.mock.timers.tick(4); assert.ok(!x.classList.contains('out')); t.mock.timers.tick(1); assert.ok(x.classList.contains('out'));
  const y = M.JIG.toast('b', 'ok', { ms: 0 }); t.mock.timers.tick(100000); assert.ok(!y.classList.contains('out'));
  const z = M.JIG.toast('c', 'err', { action: { label: 'Retry', onClick() {} }, ms: 7 }); t.mock.timers.tick(7); assert.ok(z.classList.contains('out'), 'ms số thắng mặc định giữ của action');
  assert.ok(!M.JIG.toast('d').querySelector('button'), 'chữ ký cũ: không nút');
});

test('AC-331 ui.css: icon loại của toast 16px chỉ trúng span con (nút trong toast giữ .btn svg 15px)', () => {
  const css = fs.readFileSync(path.join(G, 'ui/ui.css'), 'utf8');
  assert.match(css, /\.toast>span>svg\{width:16px;height:16px;flex:none\}/); assert.ok(!/\.toast svg\{/.test(css));
  assert.match(css, /\.toast \.btn\{flex:none\}/);
});

test('AC-332 (FR-218, M-K11) ui.css: .check:disabled mờ 0.45, cursor not-allowed (khác ô bật); .selbar chỉ token và trùng từng khai báo của .ch-bar', () => {
  const css = fs.readFileSync(path.join(G, 'ui/ui.css'), 'utf8'), cho = fs.readFileSync(path.join(G, 'man/cho/trang/cho.css'), 'utf8');
  assert.match(css, /\.check:disabled\{opacity:\.45;cursor:not-allowed\}/);
  assert.match(css.slice(0, css.indexOf('*/')), /M-K11 \.check:disabled/, 'ghi lệch M-K11 ở đầu ui.css');
  const khai = (s, sel) => { const m = s.match(new RegExp('(?:^|\\n)' + sel.replace(/[.]/g, '\\.') + '\\{([^}]*)\\}')); assert.ok(m, sel); return m[1].split(';').filter(Boolean).sort(); };
  const sb = khai(css, '.selbar');
  assert.deepStrictEqual(sb, khai(cho, '.ch-bar'), '.selbar trùng từng khai báo .ch-bar');
  assert.deepStrictEqual(khai(css, '.selbar b'), khai(cho, '.ch-bar b')); assert.deepStrictEqual(khai(css, '.selbar .grow'), khai(cho, '.ch-bar .grow'));
  for (const d of sb.filter((x) => /^(color|background|border|box-shadow)/.test(x))) assert.match(d, /var\(--[a-z0-9-]+\)/, `${d} dùng token`);
  assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(sb.join(';')), '.selbar không mã màu thô');
});

test('FR-169 envTabs: .seg có pill, aria Environment, chấm màu env; busy giữ env và báo; shell hỏi envDang, đưa nhanEnv; sự kiện jig:env', async () => {
  let ban = 'A trigger batch is running', doi = [], ev = [];
  window.addEventListener('jig:env', (e) => ev.push(e.detail));
  M.JIG.env = 'SIT';
  const seg = M.JIG.envTabs({ envs: ['SIT', 'UAT', 'PREPROD', 'PROD'], onChange: (e) => doi.push(e), busy: () => ban });
  assert.ok(seg.classList.contains('seg')); assert.equal(seg.getAttribute('aria-label'), 'Environment'); assert.ok(seg.querySelector('.pill'));
  assert.equal(seg.querySelector('[data-env=PROD] .env-dot').getAttribute('style'), '--c:var(--env-prod)');
  seg.dispatchEvent(suKien('click', { target: seg.querySelector('[data-env=UAT]') }));
  assert.equal(M.JIG.env, 'SIT'); assert.deepEqual(doi, []); assert.match(doc.querySelectorAll('.toast').at(-1).textContent, /A trigger batch is running\. The environment stays SIT\./);
  ban = '';
  seg.dispatchEvent(suKien('click', { target: seg.querySelector('[data-env=UAT]') }));
  assert.equal(window.envDang(), 'UAT'); assert.deepEqual(doi, ['UAT']); assert.deepEqual(ev, ['UAT']); assert.equal(seg.querySelector('[data-env=UAT]').getAttribute('aria-selected'), 'true');
  window.nhanEnv('preprod'); assert.equal(M.JIG.env, 'PREPROD'); window.nhanEnv('DEV'); assert.equal(M.JIG.env, 'PREPROD', 'env lạ: đứng yên');
});

test('FR-171 guard (Jenkins, Waiting): PROD có callout đỏ, nút danger, gõ env; mã bắt buộc; lý do Reject ≥ 3 ký tự; trả lý do, mã, env', async () => {
  const p = M.JIG.guard({ title: 'Reject 1 build on PROD', confirm: 'Reject', env: 'PROD', reason: 'required' });
  const bd = doc.querySelectorAll('.backdrop').at(-1), m = bd.querySelector('.modal'), nut = [...bd.querySelectorAll('.modal-foot .btn')].pop();
  assert.ok(m.classList.contains('danger') && nut.classList.contains('danger')); assert.equal(bd.querySelector('.callout.err.jk-prod').textContent, 'PRODUCTION · Jenkins PROD');
  assert.deepStrictEqual(bd.querySelectorAll('.field label').map((l) => l.textContent), ['Reason (kept in Jig Activity; Jenkins does not record it)', 'Type PROD to confirm', 'Confirmation code']);
  assert.ok(!/Prototype: any 4\+ characters/.test(bd.innerHTML), 'M-J2: bỏ dòng mô phỏng');
  const go = (sel, v) => { bd.querySelector(sel).value = v; m.dispatchEvent(suKien('input')); };
  go('[data-r]', 'no'); go('[data-e]', 'PROD'); go('[data-c]', 'ma-thu'); assert.equal(nut.disabled, true, 'lý do < 3 ký tự');
  go('[data-r]', 'bad build'); assert.equal(nut.disabled, false);
  bd.dispatchEvent(suKien('click', { target: nut }));
  assert.deepStrictEqual(await p, { reason: 'bad build', code: 'ma-thu', env: 'PROD' });
  const q = M.JIG.guard({ title: 'Approve', confirm: 'Approve 2 on UAT', env: 'UAT' }), b2 = doc.querySelectorAll('.backdrop').at(-1);
  assert.ok([...b2.querySelectorAll('.modal-foot .btn')].pop().classList.contains('ok')); assert.equal(b2.querySelectorAll('[data-e]').length, 0, 'UAT không gõ env'); phim('Escape'); assert.equal(await q, null);
});

// ── AC-261 (FR-168): rail của shell đúng NAV của prototype (thứ tự, nhãn, logo, phím ở data-tip), rồi Find và Setup như prototype/app.js:168, :193 ──
test('AC-261 (FR-168) rail: thứ tự, nhãn, logo, phím đúng NAV của prototype/app.js; ui/jig.js NAV chép nguyên; Find, Setup cuối rail; crumb dựng theo NAV', () => {
  const shell = fs.readFileSync(path.join(G, 'shell.html'), 'utf8');
  const proto = [...appJs.slice(appJs.indexOf('const NAV = ['), appJs.indexOf('];', appJs.indexOf('const NAV = ['))).matchAll(/\{ id: '(\w+)', label: '([^']+)', ico: \(\) => (icon|brand)\('([\w-]+)'\), key: '([^']*)' \}/g)]
    .map((m) => ({ id: m[1], label: m[2], ico: m[3] === 'icon' ? 'ico' : 'brand', ten: m[4], key: m[5] }));
  assert.equal(proto.length, 7, 'đọc được NAV của prototype');
  const jig = M.NAV.map((n) => ({ id: n.id, label: n.label, key: n.key, svg: n.ico() }));
  assert.deepStrictEqual(jig.map((n) => [n.id, n.label, n.key]), proto.map((n) => [n.id, n.label, n.key]), 'ui/jig.js NAV chép nguyên prototype');
  proto.forEach((n, i) => assert.equal(String(jig[i].svg), String(n.ico === 'ico' ? M.icon(n.ten) : M.brand(n.ten)), `logo của ${n.label}`));
  const rail = shell.slice(shell.indexOf('<nav class="rail"'), shell.indexOf('</nav>', shell.indexOf('<nav class="rail"')));
  const items = [...rail.matchAll(/<a class="rail-item[^"]*"[^>]*data-id="(\w+)"[^>]*data-tip="([^"]*)"><i data-(ico|brand)="([\w-]+)"><\/i><span class="chu">([^<]+)<\/span>/g)]
    .map((m) => ({ id: m[1], tip: m[2], ico: m[3], ten: m[4], label: m[5] }));
  assert.deepStrictEqual(items.slice(0, 7).map((x) => [x.id, x.label, x.tip, x.ico, x.ten]),
    proto.map((n) => [n.id, n.label, n.label + (n.key ? ' ' + n.key : ''), n.ico, n.ten]), 'shell: bảy mục đầu rail đúng NAV, data-tip «Nhãn ⌘n»');
  assert.deepStrictEqual(items.slice(7).map((x) => [x.id, x.label]), [['find', 'Find'], ['setup', 'Setup']], 'sau vạch ngăn: Find rồi Setup');
  assert.ok(rail.indexOf('class="rail-sep"') > rail.indexOf('data-id="api"') && rail.indexOf('class="rail-sep"') < rail.indexOf('data-id="find"'), 'vạch ngăn giữa API và Find');
  assert.match(rail, /data-id="cho"[^>]*>.*?<span class="count cho-n" id="n-cho"><\/span>/, 'Waiting có ô số (huy hiệu) như prototype');
});

// ── AC-263 (FR-170): chuyển động như prototype (kiểm kê E): cùng keyframe, cùng reduced-motion 1 ms, Calm bỏ stagger ──
test('AC-263 (FR-170) keyframe của ui/ và màn chép nguyên prototype; reduced-motion 1 ms cho animation và transition; Calm bỏ stagger và hiệu ứng vào trang', () => {
  const kf = (files) => {
    const d = {};
    for (const f of files) {
      const s = fs.readFileSync(f, 'utf8');
      for (const m of s.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
        let i = m.index + m[0].length, sau = 1;
        while (sau && i < s.length) { if (s[i] === '{') sau++; else if (s[i] === '}') sau--; i++; }
        d[m[1]] = s.slice(m.index + m[0].length, i - 1).replace(/\s+/g, '');
      }
    }
    return d;
  };
  const ls = (d, re) => fs.readdirSync(d).filter((f) => re.test(f)).map((f) => path.join(d, f));
  const p = kf([path.join(PROTO, 'ui.css'), ...ls(path.join(PROTO, 'screens'), /\.css$/)]);
  const a = kf([...ls(path.join(G, 'ui'), /\.css$/), ...fs.readdirSync(path.join(G, 'man')).flatMap((m) => { const d = path.join(G, 'man', m, 'trang'); return fs.existsSync(d) ? ls(d, /\.css$/) : []; })]);
  // shBlink: con trỏ nhấp nháy của terminal vẽ tay trong prototype (screens/ssh.css); Jig dùng con trỏ của xterm.js nên không có keyframe này
  const BO = new Set(['shBlink']);
  const thieu = Object.keys(p).filter((k) => !BO.has(k) && !(k in a)), khac = Object.keys(p).filter((k) => k in a && a[k] !== p[k]);
  assert.deepStrictEqual(thieu, [], 'keyframe của prototype có trong Jig'); assert.deepStrictEqual(khac, [], 'keyframe giống từng chữ (bỏ khoảng trắng)');
  const ui = fs.readFileSync(path.join(G, 'ui/ui.css'), 'utf8');
  assert.match(ui, /@media \(prefers-reduced-motion:\s*reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{\s*animation-duration:\s*1ms\s*!important;\s*transition-duration:\s*1ms\s*!important\s*\}\s*\}/, 'reduced-motion: 1 ms');
  assert.match(ui, /\.stagger>\*\{animation:rowIn var\(--d-3\) var\(--ease\) both;animation-delay:calc\(var\(--i,0\) \* 28ms\)\}/, '.stagger như prototype');
  const calm = ui.match(/body\.st-calm[^{]*\{[^}]*\}/g) || [];
  assert.ok(calm.some((r) => /body\.st-calm \.stagger>\*/.test(r) && /body\.st-calm \.view>\*/.test(r) && /animation:none!important/.test(r)), 'Calm: bỏ stagger, hiệu ứng vào trang');
  const theme = fs.readFileSync(path.join(PROTO, 'theme/midnight.css'), 'utf8'), mine = fs.readdirSync(path.join(G, 'ui/theme')).map((f) => fs.readFileSync(path.join(G, 'ui/theme', f), 'utf8')).join('\n');
  for (const k of ['--ease', '--ease-spring', '--d-1', '--d-2', '--d-3']) {
    const v = (s) => (s.match(new RegExp(k.replace(/-/g, '\\-') + ':\\s*([^;]+);')) || [])[1];
    assert.equal(v(mine), v(theme), `${k} như prototype`);
  }
});

test('D-21 (FR-102) guard: app có Touch ID thì có nút Use Touch ID (.btn.ghost.sm, icon key) dưới ô mã; qua thì không cần mã, gõ env vẫn hỏi; huỷ thì gõ mã; không có app thì đúng khuôn prototype', async () => {
  const ngat2 = () => new Promise((r) => setTimeout(r, 5));
  // không có handler (trình duyệt, phép đo 1:1): không có nút
  delete window.touchIdGia;
  const p0 = M.JIG.guard({ title: 'Replay', confirm: 'Replay', env: 'SIT' }); await ngat2();
  let bd = doc.querySelectorAll('.backdrop').at(-1);
  assert.equal(bd.querySelectorAll('[data-tid]').length, 0); phim('Escape'); assert.equal(await p0, null);
  const goi = []; let tra = { huy: true };
  window.touchIdGia = { postMessage: async (o) => { goi.push(o); return o.hoi === 'co' ? { co: true } : tra; } };
  const p = M.JIG.guard({ title: 'Approve 1 build on PROD', confirm: 'Approve', env: 'PROD' }); await ngat2();
  bd = doc.querySelectorAll('.backdrop').at(-1); const m = bd.querySelector('.modal'), nut = [...bd.querySelectorAll('.modal-foot .btn')].pop(), t = bd.querySelector('[data-tid]');
  assert.ok(t && t.className === 'btn ghost sm' && t.textContent === 'Use Touch ID' && t.querySelector('svg.ico'), 'nút Touch ID theo component của prototype');
  bd.querySelector('[data-e]').value = 'PROD'; m.dispatchEvent(suKien('input')); assert.equal(nut.disabled, true, 'chưa mã, chưa Touch ID');
  await t.onclick(); assert.equal(nut.disabled, true, 'huỷ Touch ID: vẫn cần mã');
  assert.match(bd.querySelector('[role=status]').textContent, /Touch ID was cancelled\. Type the code instead\./);
  tra = { ok: true, nho: true, den: 1_900_000_000 };  // cầu trả như codes.touch_id: ok, nho, den (giây)
  await t.onclick(); assert.equal(nut.disabled, false, 'Touch ID qua: ô mã không bắt buộc');
  assert.match(bd.querySelector('[role=status]').textContent, /^Code confirmed until \d\d:\d\d$/, 'giờ hết hạn đọc từ den như 1.22');
  assert.ok(t.hidden && bd.querySelector('[data-c]').disabled, 'qua rồi: ẩn nút, khoá ô mã');
  assert.deepStrictEqual(goi.filter((x) => x.hoi === 'xac-nhan').map((x) => x.viec), ['confirm: Approve', 'confirm: Approve']);
  bd.querySelector('[data-e]').value = 'PRO'; m.dispatchEvent(suKien('input')); assert.equal(nut.disabled, true, 'PROD vẫn bắt gõ env');
  bd.querySelector('[data-e]').value = 'PROD'; m.dispatchEvent(suKien('input'));
  bd.dispatchEvent(suKien('click', { target: nut }));
  assert.deepStrictEqual(await p, { reason: '', code: '', env: 'PROD' });
  // cầu đang nhớ mã (code: 'optional'): không cần Touch ID, không có nút
  const p2 = M.JIG.guard({ title: 'Replay', confirm: 'Replay', env: 'SIT', code: 'optional' }); await ngat2();
  assert.equal(doc.querySelectorAll('.backdrop').at(-1).querySelectorAll('[data-tid]').length, 0); phim('Escape'); assert.equal(await p2, null);
  delete window.touchIdGia;
});

test('FR-169 stepper: bước na ẩn, thanh nối on sau bước xong, flow trước bước chạy, data-tip «Tên · trạng thái», icon theo tên stage', () => {
  const s = String(M.JIG.stepper([{ n: 'Checkout', st: 'done' }, { n: 'SonarQube', st: 'na' }, { n: 'Build', st: 'run' }, { n: 'Approval', st: 'wait' }, { n: 'Helm Deploy', st: 'todo' }]));
  const d = taoDom({ tuTao: false }).createElement('div'); d.innerHTML = s;
  assert.deepStrictEqual(d.querySelectorAll('.jk-step').map((x) => [x.className, x.getAttribute('data-tip')]), [['jk-step s-done', 'Checkout · done'], ['jk-step s-run', 'Build · running'], ['jk-step s-wait', 'Approval · waiting'], ['jk-step s-todo', 'Helm Deploy · not started']]);
  assert.deepStrictEqual(d.querySelectorAll('.jk-bar').map((x) => x.className.trim().replace(/\s+/g, ' ')), ['jk-bar on flow', 'jk-bar', 'jk-bar']);
  assert.equal(String(M.JIG.stageIcon('Security Scans (Trivy)')), String(M.icon('shield'))); assert.equal(String(M.JIG.stageIcon('Helm Deploy')), String(M.brand('helm', 12, { mono: true })));
});

test('FR-169 poller: «Updated just now · next in 10s», «· paused» khi có hộp, «Reading <nguồn>…» khi đọc; host rời DOM thì dừng', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  doc.querySelectorAll('.backdrop, .drawer-wrap').forEach((x) => x.remove());  // hộp của test trước
  const host = doc.createElement('div'); host.innerHTML = String(M.JIG.liveChip('Jig reads builds every 10 s')); doc.body.append(host); host.getClientRects = () => [1];
  let doc_ = 0; const p = M.JIG.poller(host, 10, async () => { doc_++; }, { source: 'Jenkins' });
  const chu = () => host.querySelector('[data-t]').textContent;
  assert.equal(chu(), 'Updated just now · next in 10s');
  t.mock.timers.tick(4000); assert.equal(chu(), 'Updated 4s ago · next in 6s');
  const bd = doc.createElement('div'); bd.className = 'backdrop'; doc.body.append(bd); t.mock.timers.tick(7000); assert.equal(doc_, 0, 'có hộp: không đọc'); assert.match(chu(), / · paused$/); bd.remove();
  t.mock.timers.tick(1000); await ngat(); assert.equal(doc_, 1); assert.match(chu(), /^Updated just now · next in 10s$/);
  host.remove(); t.mock.timers.tick(30000); assert.equal(doc_, 1, 'rời DOM thì dừng'); p.stop();
});

test('FR-215, FR-169 screen: dựng vào main.view#view; render ném lỗi thì thẻ lỗi tại chỗ, không ném ra ngoài; Promise bị từ chối cũng vậy', async () => {
  M.JIG.screen('argo', { render() { throw new Error('boom'); } });
  const v = doc.getElementById('view');
  assert.ok(v && v.classList.contains('view')); assert.match(v.textContent, /Argo CD could not open\. boom\. Other tools still work\./); assert.ok(v.querySelector('.callout.err')); assert.ok(v.querySelector('[data-reload]'));
  M.JIG.screen('git', { async render() { throw new Error('late'); } }); await ngat();
  assert.match(doc.getElementById('view').textContent, /GitLab could not open\. late\./);
  let ctx = null; M.JIG.screen('jenkins', { render(el, c) { ctx = c; el.innerHTML = String(M.JIG.pageHead({ brandName: 'jenkins', title: 'Jenkins', sub: 'x', actions: '' })); }, busy: () => 'Trigger running' });
  assert.ok(doc.querySelector('#view .page-head .brand-badge .brand-disc')); assert.deepEqual(Object.keys(ctx).sort(), ['envs', 'project', 'sub', 'ws']); assert.equal(window.jigDangDo(), 'Trigger running');
});

test('FR-169 popover: .ag-pop cạnh nút, [data-act] gọi onClick rồi đóng; Esc đóng', () => {
  const a = doc.createElement('button'); doc.body.append(a); let bam = '';
  const p = M.JIG.popover(a, '<div class="ag-menu"><button data-act="logs">Pod logs</button></div>', { width: 220, onClick: (x) => { bam = x; } });
  assert.ok(p.classList.contains('ag-pop')); assert.equal(p.style.width, '220px'); assert.ok(a.hasAttribute('data-pop'));
  p.dispatchEvent(suKien('click', { target: p.querySelector('[data-act]') })); assert.equal(bam, 'logs'); assert.ok(!p.isConnected); assert.ok(!a.hasAttribute('data-pop'));
  const q = M.JIG.popover(a, '<button data-act="x">x</button>'); (nghe.keydown || []).slice().forEach((f) => f(suKien('keydown', { key: 'Escape' }))); assert.ok(!q.isConnected);
});

test('FR-58, D-72 keepFocus: vẽ lại danh sách bằng innerHTML không làm con trỏ rơi về body; màn tự đặt focus hay không còn phần tử tương ứng thì để yên', () => {
  const d = taoDom({ tuTao: false }); let goi = null;
  class MO { constructor(f) { goi = f; } observe() {} }
  const k = M.keepFocus(d, MO); assert.equal(M.keepFocus(d, MO), k, 'cài một lần mỗi document');
  const box = d.createElement('div'); d.body.append(box);
  const ve = (n) => { box.innerHTML = `<div class="ch-bar"><input type="checkbox" data-all aria-label="Select all builds on UAT"><button data-apv>Approve ${n} on UAT</button></div>`
    + '<label class="ch-jrow" data-id="41"><input type="checkbox" data-c aria-label="Select api-one #41"><button>Log</button></label>'
    + '<label class="ch-jrow" data-id="17"><input type="checkbox" data-c aria-label="Select web-two #17"><button>Log</button></label>'; };
  const vao = (el) => { el.focus(); (d.nghe.focusin || []).forEach((f) => f(suKien('focusin', { target: el }))); };
  ve(2); vao(box.querySelector('[data-id="41"] [data-c]'));
  ve(1); d.activeElement = d.body; goi([]);
  assert.equal(d.activeElement.getAttribute('aria-label'), 'Select api-one #41', 'Space trên ô tick: con trỏ về ô mới cùng dòng');
  vao(box.querySelectorAll('button').find((b) => b.textContent === 'Log' && b.closest('[data-id="17"]')));
  ve(1); d.activeElement = d.body; goi([]);
  assert.equal(d.activeElement.closest('[data-id]').getAttribute('data-id'), '17', 'hai nút Log cùng nhãn: khoá dòng phân biệt');
  vao(box.querySelector('[data-all]')); ve(0); const tu = box.querySelector('[data-id="17"] [data-c]'); tu.focus(); goi([]);
  assert.equal(d.activeElement, tu, 'màn đã tự đặt focus thì lớp chung không giành');
  vao(box.querySelector('[data-id="41"] [data-c]')); box.innerHTML = '<p>No builds waiting</p>'; d.activeElement = d.body; goi([]);
  assert.equal(d.activeElement, d.body, 'dòng đã đi: không đoán chỗ khác');
  assert.equal(M.focusKey(d.body), ''); assert.equal(M.focusKey(Object.assign(d.createElement('button'), { id: 'x' })), '#x');
});

test('FR-169 nền của shell: khung nạp lại (pagehide) lúc hộp còn mở thì tắt nền, không để phủ rail', async () => {
  const goi = [], top0 = window.top; window.top = { jigNen: (bat) => goi.push(bat) };
  try {
    const p = M.JIG.confirm({ title: 'Delete workspace X?', body: '<p>x</p>' }); await ngat();
    assert.deepEqual(goi, [true]);
    (nghe.pagehide || []).slice().forEach((f) => f(suKien('pagehide')));
    assert.deepEqual(goi, [true, false], 'pagehide tắt nền của shell');
    (nghe.pagehide || []).slice().forEach((f) => f(suKien('pagehide')));
    assert.deepEqual(goi, [true, false], 'không còn hộp thì pagehide không gọi nữa');
    window.top = top0; phim('Escape'); await ngat(); assert.equal(await p, false, 'Esc vẫn đóng hộp như cũ');
  } finally { window.top = top0; }
});

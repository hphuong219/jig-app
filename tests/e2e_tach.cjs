// AC-186, AC-187 (FR-90) trên WKWebView thật, hai cửa sổ: cửa sổ chính như app, cửa sổ phụ do QuanLyTach của app dựng (tests/wk_tach.swift).
// Chạy qua tests/e2e_tach.sh trên Mac, cầu thử đã mở (đường pty mặc định, FR-89), Host "srv" trỏ sshd thử. Không đụng cầu thật 8301.
// E2E_TACH_CHI_193=1: dừng sau khối AC-193 (lượt GIU=0). E2E_TACH_TTYD=1: cầu thử chạy CAU_TERM=ttyd, chỉ đo mục bị mờ. ANH: thư mục ảnh.
const fs = require('fs'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK, ANH = process.env.ANH || '/tmp/jig-tach-anh', TTYD = process.env.E2E_TACH_TTYD === '1';
if (!T || !URL_ || !WK || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL, WK hoặc đang trỏ cầu thật'); process.exit(3); }
fs.mkdirSync(ANH, { recursive: true });
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const ghiLai = []; const kiem = (ma, ten, dung, them = '') => { const dong = `${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd(); console.log(dong); if (ma === 'AC-191' || ma === 'AC-193') ghiLai.push(dong); if (!dung) hong++; return dung; };
setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 900000).unref();
let lai, so = 0; const cho = new Map(), nhat = [];
const goi = (o, han = 20000) => new Promise((ok, sai) => { const id = ++so; const h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời ' + JSON.stringify(o).slice(0, 80))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c, w = '') => goi({ js: c, w }), k = (c) => goi({ js: `const w=${SSH},d=w.document;${c}` });
// Khai báo cấp đầu của trang SSH chỉ thấy trong realm của khung đó: chèn một thẻ script (CSP cấm eval, cho script nội tuyến).
const x = (bt) => k(`w.__e2e=undefined;const s=d.createElement('script');s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';d.head.append(s);s.remove();const r=w.__e2e;if(!r)throw new Error('script không chạy');if(r.loi)throw new Error(r.loi);return r.v`);
// Hỏi vòng bằng evaluate, không waitForFunction.
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(50); } };
const thu = (p) => p.catch(() => null);
const chuChinh = () => x(`(()=>{const b=XT.srv.term.buffer.active,o=[];for(let y=0;y<b.length;y++)o.push(b.getLine(y).translateToString(true));return o.join('\\n')})()`);
const chuPhu = (w) => js(`const b=XT.srv.term.buffer.active,o=[];for(let y=0;y<b.length;y++)o.push(b.getLine(y).translateToString(true));return o.join('\\n')`, w);
const ds = () => goi({ ds: 1 });
const coTm = () => Object.fromEntries(spawnSync('/opt/homebrew/bin/tmux', ['-L', process.env.SOCK, 'list-windows', '-a', '-F', '#{window_id} #{window_width}x#{window_height}'], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: process.env.TMUX_TMPDIR } }).stdout.trim().split('\n').map((l) => l.split(' ')));
// Đưa tab về cửa sổ chính: nút Move to Main Window của trang phụ (AC-189: nút đỏ và ⌘W nay tắt terminal)
const veW = (w) => js(`document.querySelector('#ve').click();return true`, w);
const tabChinh = () => x(`[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong')).map(t=>t.querySelector('.tab-ten').textContent)`);
const oTerm = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('#khung>.xt.hien').getBoundingClientRect();return [s.left+r.left+200,s.top+r.top+40]`);
const go = async (chu, w = '') => { for (const c of chu) { await goi({ phim: c, w }); await ngu(20); } };
const soDem = (t) => Math.max(0, ...[...t.matchAll(/DEM-(\d+)/g)].map((m) => +m[1]));
const sshVao = () => (fs.existsSync(path.join(T, 'sshd.log')) ? (fs.readFileSync(path.join(T, 'sshd.log'), 'utf8').match(/Accepted publickey/g) || []).length : -1);
const catMaster = () => spawnSync(process.env.SSH_THU, ['-o', `ControlPath=${T}/dk/%n`, '-O', 'exit', 'srv'], { encoding: 'utf8', timeout: 5000 });
const chup = async (ten, w = '') => { const f = path.join(ANH, ten + '.png'); const r = await thu(goi({ chup: f, w })); console.log('anh', f, JSON.stringify(r)); };
const menuTach = (i) => x(`(()=>{const d=[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong'))[${i}];d.oncontextmenu(new MouseEvent('contextmenu',{bubbles:true,clientX:60,clientY:20}));const n=[...document.querySelectorAll('.menu-tab [role=menuitem]')].find(b=>b.textContent.startsWith('Move to New Window'));const r={tat:n.getAttribute('aria-disabled'),title:n.title};n.click();return r})()`);

(async () => {
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, E2E_GOC: URL_ } });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } else nhat.push(o); } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => js(`const f=document.querySelector('#ssh-khung iframe');return !!(f&&f.contentWindow.document.querySelector('#khung'))`), 15000, 'trang ssh');
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 15000, 'danh sách Host');
  await k(`w.moHost('srv')`);
  if (TTYD) {
    await doi(() => x(`!!(PHIEN.srv&&PHIEN.srv.tabs.length)`), 20000, 'Phiên mở');
    const m = await menuTach(0);
    kiem('AC-186', 'cờ ttyd: Move to New Window mờ, title nói CAU_TERM=ttyd', m.tat === 'true' && /CAU_TERM=ttyd/.test(m.title), JSON.stringify(m));
    await ngu(800);
    kiem('AC-186', 'cờ ttyd: chọn mục mờ không mở cửa sổ nào', (await ds()).ds.length === 0 && !nhat.some((o) => o.tin === 'tach'));
    return;
  }
  await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 20000, 'terminal nối');
  // Tab 2 chạy đếm nền: đo chữ đang chạy không mất và chương trình không bị đụng khi tab đổi cửa sổ
  await x(`tabLam('moi')`);
  await doi(() => x(`PHIEN.srv.tabs.length===2&&PHIEN.srv.tabs[1].dang`), 10000, 'tab 2');
  const [id1, id2] = await x(`PHIEN.srv.tabs.map(t=>t.id)`);
  const oTab = (i) => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),t=[...d.querySelectorAll('#ttabs .ttab')].filter(x=>!x.classList.contains('ttab-cong'))[${i}];if(!t)return null;const r=t.querySelector('.tab-ten').getBoundingClientRect();return [s.left+r.left+r.width/2,s.top+r.top+r.height/2]`);
  const dangChon = () => x(`(PHIEN.srv.tabs.find(t=>t.dang)||{}).id`);
  const oDiem = (p) => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),e=d.elementFromPoint(${p[0]}-s.left,${p[1]}-s.top);return e?e.tagName+'.'+e.className+' '+(e.textContent||'').slice(0,20):null`);
  {
    const p1 = await oTab(0); await goi({ bam: p1, w: '' });
    const c1 = await doi(() => dangChon().then((v) => v === id1), 4000).catch(() => false);
    const p2 = await oTab(1); await goi({ bam: p2, w: '' });
    const c2 = await doi(() => dangChon().then((v) => v === id2), 4000).catch(() => false);
    kiem('AC-186', 'đối chứng: trước khi tách, bấm thật chuyển tab được', !!c1 && !!c2, `${JSON.stringify(p1)} ${await oDiem(p1)} → ${await dangChon()}`);
  }
  await ngu(1200);
  await goi({ bam: await oTerm() }); await ngu(200);
  await go('(for i in $(seq 1 900); do echo DEM-$i; sleep 0.3; done) &\n');
  await doi(() => chuChinh().then((t) => soDem(t) >= 3), 10000, 'đếm chạy');
  const vao0 = sshVao();
  await chup('1-truoc-tach');

  // AC-186: chuột phải → Move to New Window
  const m = await menuTach(1);
  kiem('AC-186', 'menu chuột phải có Move to New Window, không mờ ở đường pty trong app', m.tat === null, JSON.stringify(m));
  const W2 = 'srv\n' + id2;
  const c2 = await doi(async () => (await ds()).ds.find((c) => c.w === W2), 8000, 'cửa sổ phụ').catch(() => null);
  kiem('AC-186', 'app mở cửa sổ mới cho đúng tab', !!c2, JSON.stringify((await ds()).ds));
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W2), 10000, 'trang phụ nối').catch(() => null);
  kiem('AC-186', 'tiêu đề cửa sổ phụ là <Host> · <tên tab>', await doi(async () => (await ds()).ds.find((c) => c.w === W2)?.tua === 'srv · Terminal 2', 5000).catch(() => false), JSON.stringify((await ds()).ds.map((c) => c.tua)));
  kiem('AC-186', 'cửa sổ chính bỏ tab đó, còn Terminal 1', await doi(async () => JSON.stringify(await tabChinh()) === '["Terminal 1"]', 5000).catch(() => false), JSON.stringify(await tabChinh()));
  kiem('AC-186', 'cầu ghi tab vào phien.srv.tach (SSE tới cửa sổ chính)', await doi(() => x(`(ANH.phien.srv.tach||[]).includes(${JSON.stringify(id2)})`), 5000).catch(() => false));
  const n1 = soDem(await chuPhu(W2));
  await ngu(1500);
  const n2 = soDem(await chuPhu(W2));
  kiem('AC-186', 'cửa sổ phụ thấy chữ đã chạy trước khi tách và đếm vẫn chạy tiếp (chương trình không bị đụng)', n1 >= 3 && n2 > n1, `${n1} → ${n2}`);
  kiem('AC-186', 'không có kết nối SSH mới tới Host khi tách', sshVao() === vao0, `${vao0} → ${sshVao()}`);
  kiem('AC-186', 'cửa sổ phụ dùng chung processPool và dữ liệu: có cookie pty, không phải đăng nhập lại', await js(`return location.pathname==='/ssh/tach'&&typeof Terminal==='function'`, W2) === true);
  const le = await js(`const k=document.querySelector('#khung').getBoundingClientRect(),x=document.querySelector('#khung .xterm').getBoundingClientRect();return [x.left-k.left,k.right-x.right,x.top-k.top,k.bottom-x.bottom].map(Math.round)`, W2);
  kiem('AC-186', 'cửa sổ phụ có lề quanh terminal: 16 px trái phải, 12 px trên dưới', le[0] === 16 && le[1] === 16 && le[2] === 12 && le[3] === 12, JSON.stringify(le));
  await chup('2-chinh-sau-tach'); await chup('3-phu', W2);
  // AC-191 (FR-93, Phương 18/11 «sao lại có thanh scroll trông thô thế»): không còn thanh ngang dày nền đen ở đáy terminal, cả hai cửa sổ.
  const CUON = (D) => `const D=${D},xt=D.querySelector('#khung>.xt.hien')||D.querySelector('#khung>.xt'),vp=xt.querySelector('.xterm-viewport'),sc=xt.querySelector('.xterm-scrollable-element'),cs=(e)=>e.ownerDocument.defaultView.getComputedStyle(e);
    const ngang=[...xt.querySelectorAll('.scrollbar.horizontal')].filter((e)=>cs(e).display!=='none'&&e.getBoundingClientRect().height>0).length;
    const bg=cs(vp).backgroundColor,h=Math.round(xt.getBoundingClientRect().height),lo=Math.round(vp.getBoundingClientRect().height-sc.getBoundingClientRect().height);
    return JSON.stringify({ngang,bg,h,lo,sw:cs(vp).scrollbarWidth})`;
  for (const [ten, doc] of [['cửa sổ chính', await k(CUON('d'))], ['cửa sổ phụ', await js(CUON('document'), W2)]]) {
    const o = JSON.parse(doc);
    kiem('AC-191', `${ten}: không có phần tử thanh cuộn ngang hiện, .xt cao > 0`, o.ngang === 0 && o.h > 0, doc);
    kiem('AC-191', `${ten}: phần viewport thừa dưới hàng chữ (${o.lo} px) không tô nền đen đặc`, /^rgba\(0, 0, 0, 0\)$|^transparent$/.test(o.bg), doc);
  }
  await chup('2-chinh-sau-tach'); await chup('3-phu', W2);
  // AC-191, thanh dọc (Phương: «cả thanh cuộn dọc nữa»): in 300 dòng rồi đo rãnh và thanh dọc của xterm, mọi vùng cuộn khác của trang; ảnh lúc đang in
  await go('seq 1 300\n', W2); await ngu(1500);
  const DOC = (D) => `const D=${D},V=D.defaultView,xt=D.querySelector('#khung>.xt.hien')||D.querySelector('#khung>.xt'),vp=xt.querySelector('.xterm-viewport');
    const rai=vp.offsetWidth-vp.clientWidth,bar=[...xt.querySelectorAll('.scrollbar.vertical')].map((e)=>({w:Math.round(e.getBoundingClientRect().width),op:+V.getComputedStyle(e).opacity,bg:V.getComputedStyle(e).backgroundColor}));
    const vung=[...D.querySelectorAll('*')].filter((e)=>!xt.contains(e)&&/auto|scroll/.test(V.getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight).map((e)=>({c:e.className||e.id,rai:e.offsetWidth-e.clientWidth}));
    return JSON.stringify({rai,bar,vung})`;
  for (const [ten, doc] of [['cửa sổ chính', await k(DOC('d'))], ['cửa sổ phụ', await js(DOC('document'), W2)]]) {
    const o = JSON.parse(doc);
    kiem('AC-191', `${ten}: viewport không còn rãnh cuộn gốc, thanh dọc xterm (nếu có) rộng ≤ 8 px và nền trong suốt, vùng cuộn khác ≤ 9 px`, o.rai === 0 && o.bar.every((b) => b.w <= 8 && /^rgba\(0, 0, 0, 0\)$/.test(b.bg)) && o.vung.every((v) => v.rai <= 9), doc);
  }
  await chup('10-cuon-chinh'); await chup('10-cuon-phu', W2);

  // Gõ ở cửa sổ phụ: phím thật NSEvent, chữ tới đúng tab; Telex qua bộ gõ ngoài
  await goi({ key: 1, w: W2 });
  const bp = await js(`const r=document.querySelector('#khung').getBoundingClientRect();return [r.left+200,r.top+60]`, W2);
  await goi({ bam: bp, w: W2 }); await ngu(300);
  await go('echo PHU-$((40+2))\n', W2);
  { const gp = !!(await doi(() => chuPhu(W2).then((t) => /^PHU-42$/m.test(t)), 8000).catch(() => false)); let them = '';
    if (!gp) { const tt = await chuPhu(W2); them = JSON.stringify({ duoi: tt.trim().split('\n').slice(-4), che: spawnSync('/opt/homebrew/bin/tmux', ['-L', process.env.SOCK, 'list-panes', '-a', '-F', '#{pane_id}:#{pane_in_mode}:#{pane_current_command}'], { encoding: 'utf8' }).stdout.trim() }); }
    kiem('AC-186', 'gõ ở cửa sổ phụ: chữ tới Host, vọng về cửa sổ phụ', gp, them); }
  await go('echo IME-', W2);
  await goi({ ngoai: [{ k: 'vie' }, { x: 1 }, { c: 'ê' }, { k: 't' }, { x: 2 }, { c: 'ệt' }], w: W2 });
  await ngu(200); await go('\n', W2);
  kiem('AC-186', 'gõ tiếng Việt (bộ gõ ngoài, Telex) trong cửa sổ phụ: ra đúng «việt»', !!(await doi(() => chuPhu(W2).then((t) => /^IME-việt$/m.test(t)), 8000).catch(() => false)), (await chuPhu(W2)).split('\n').filter((l) => l.includes('IME')).join('|'));
  await goi({ key: 1, w: '' });
  kiem('AC-186', 'cửa sổ chính không nhận chữ gõ ở cửa sổ phụ', !/PHU-42/.test(await chuChinh()));
  // AC-191: cuộn lên thật (bánh xe vào xterm, tmux copy-mode nhận), đo thanh nào đang hiện, chụp lúc đang cuộn; rồi cuộn Explorer
  const LEN = (D) => `const D=${D},V=D.defaultView,xt=D.querySelector('#khung>.xt.hien')||D.querySelector('#khung>.xt'),sc=xt.querySelector('.xterm-screen'),r=sc.getBoundingClientRect();
    for(let i=0;i<8;i++)sc.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,deltaMode:0,bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    return true`;
  const THAY = (D) => `const D=${D},V=D.defaultView,xt=D.querySelector('#khung>.xt.hien')||D.querySelector('#khung>.xt');
    const hien=[...xt.querySelectorAll('.scrollbar')].map((e)=>{const c=V.getComputedStyle(e),sl=e.querySelector('.slider'),sr=sl&&sl.getBoundingClientRect();return {k:e.className,w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height),op:+c.opacity,sw:sr&&Math.round(sr.width),sbg:sl&&V.getComputedStyle(sl).backgroundColor}});
    const vp=xt.querySelector('.xterm-viewport');return JSON.stringify({rai:vp.offsetWidth-vp.clientWidth,hien})`;
  await k(LEN('d')); await js(LEN('document'), W2); await ngu(700);
  for (const [ten, doc] of [['cửa sổ chính', await k(THAY('d'))], ['cửa sổ phụ', await js(THAY('document'), W2)]]) {
    const o = JSON.parse(doc), dung = o.hien.filter((b) => b.op > 0.5 && /vertical/.test(b.k));
    kiem('AC-191', `${ten} đang cuộn lên (tmux copy-mode): không rãnh gốc, không thanh ngang hiện, thanh dọc đang hiện: ${dung.length ? JSON.stringify(dung.map((b) => [b.w, b.sw, b.sbg])) : 'không có (tmux cuộn, không qua thanh xterm)'}`, o.rai === 0 && !o.hien.some((b) => b.op > 0.5 && /horizontal/.test(b.k)) && dung.every((b) => b.w <= 8 && b.sw <= 6), doc);
  }
  await chup('11-cuon-len-chinh'); await chup('11-cuon-len-phu', W2);
  // AC-193 (Phương 18/11 «có, sửa cả hai trong 1.14.3»): đang cuộn (tmux copy-mode) mà gõ thì phím đầu không được mất. Đúng như Terminal.app: gõ chữ thường,
  // thoát copy-mode, về đáy, chữ tới shell. Hai cửa sổ cùng lúc đang cuộn; khối cuộn này đứng TRƯỚC các bước gõ sau nó nên các bước đó cũng đo lại điều này.
  { const tmx = (L, ...a) => spawnSync('/opt/homebrew/bin/tmux', ['-L', L, ...a], { encoding: 'utf8', env: { ...process.env, PATH: '/opt/homebrew/bin:' + process.env.PATH, TMUX_TMPDIR: L === 'jig' ? `${T}/htm` : process.env.TMUX_TMPDIR } });
    // GIU=1: bánh xe đi qua tmux Mac vào tmux Host (socket jig), copy-mode nằm ở Host. GIU=0: copy-mode ở tmux Mac. Đo cả hai.
    const host = tmx('jig', 'list-panes', '-a', '-F', '#{pane_id}').stdout.trim() !== '', L = host ? 'jig' : process.env.SOCK;
    const dangCuon = () => tmx(L, 'list-panes', '-a', '-F', '#{pane_in_mode}').stdout.trim().split('\n');
    console.log('tmux-copy-mode-o', host ? 'Host (jig)' : 'Mac');
    kiem('AC-193', 'đối chứng: cả hai pane đang ở copy-mode trước khi gõ', dangCuon().filter((v) => v === '1').length >= 2, JSON.stringify(dangCuon()));
    await goi({ key: 1, w: '' }); await x(`XT.srv.term.focus()||true`); await ngu(200); /* cửa sổ phụ vừa gõ: xterm chính chưa có focus, bánh xe không đem focus theo */ await go('echo JIG-VE-C\n', '');
    kiem('AC-193', 'cửa sổ chính: cuộn lên rồi gõ «echo JIG-VE-C» Enter, dòng chạy ở đáy (không mất phím đầu)', !!(await doi(() => chuChinh().then((t) => /^JIG-VE-C$/m.test(t)), 8000).catch(() => false)), (await chuChinh()).trim().split('\n').slice(-3).join('|'));
    await goi({ key: 1, w: W2 }); await go('echo JIG-VE-P\n', W2);
    kiem('AC-193', 'cửa sổ phụ: cuộn lên rồi gõ «echo JIG-VE-P» Enter, dòng chạy ở đáy', !!(await doi(() => chuPhu(W2).then((t) => /^JIG-VE-P$/m.test(t)), 8000).catch(() => false)), (await chuPhu(W2)).trim().split('\n').slice(-3).join('|'));
    kiem('AC-193', 'sau khi gõ cả hai pane đã thoát copy-mode', await doi(async () => dangCuon().every((v) => v === '0'), 3000).catch(() => false), JSON.stringify(dangCuon()));
    // phím điều hướng của tmux không bị bảng gõ-lại nuốt (gửi thẳng vào tmux: wk_tach chỉ phát từng ký tự, không có PageUp/Esc)
    const tm = (...a) => tmx(L, ...a);
    const pn = tm('list-panes', '-a', '-F', '#{pane_id}').stdout.split('\n').filter(Boolean)[0];
    tm('copy-mode', '-t', pn); tm('send-keys', '-t', pn, 'PPage'); tm('send-keys', '-t', pn, 'Up');
    kiem('AC-193', 'PageUp và mũi tên khi đang cuộn vẫn ở copy-mode (không thoát, không gửi cho shell)', tm('display', '-p', '-t', pn, '#{pane_in_mode}').stdout.trim() === '1');
    tm('send-keys', '-t', pn, 'Escape');
    kiem('AC-193', 'Esc thoát copy-mode', tm('display', '-p', '-t', pn, '#{pane_in_mode}').stdout.trim() === '0');
    tm('copy-mode', '-t', pn); tm('send-keys', '-t', pn, 'q');
    kiem('AC-193', 'q thoát copy-mode', tm('display', '-p', '-t', pn, '#{pane_in_mode}').stdout.trim() === '0'); }
  // E2E_TACH_CHI_193=1 (lượt GIU=0 của e2e_tach_mac.sh): chỉ đo gõ khi cuộn ở tmux Mac; AC-189 hỏi Host qua tmux nên cần GIU=1
  if (process.env.E2E_TACH_CHI_193 === '1') return;
  { const T_ = (...a) => spawnSync('/opt/homebrew/bin/tmux', ['-L', process.env.SOCK, ...a], { encoding: 'utf8', env: { ...process.env, PATH: '/opt/homebrew/bin:' + process.env.PATH } });
    for (const pn of T_('list-panes', '-a', '-F', '#{pane_id}').stdout.split('\n').filter(Boolean)) T_('send-keys', '-t', pn, '-X', 'cancel'); await ngu(400);
    console.log('tmux-che-do', JSON.stringify(T_('list-panes', '-a', '-F', '#{pane_id}:#{pane_in_mode}').stdout.trim())); }
  const EXP = `const V=d.defaultView;const c=[...d.querySelectorAll('*')].filter((x)=>/auto|scroll/.test(V.getComputedStyle(x).overflowY)&&x.scrollHeight>x.clientHeight+20&&/Applications/.test(x.textContent));
    const e=c[c.length-1];if(!e)return JSON.stringify({thieu:true,co:[...d.querySelectorAll('*')].filter((x)=>/auto|scroll/.test(V.getComputedStyle(x).overflowY)).map((x)=>x.className||x.id).slice(0,8)});
    e.scrollTop=Math.min(400,e.scrollHeight);return JSON.stringify({c:e.className||e.id,tong:e.scrollHeight,cao:e.clientHeight,rai:e.offsetWidth-e.clientWidth,st:e.scrollTop})`;
  let ex = await k(EXP); if (JSON.parse(ex).thieu) ex = await js(EXP.replace(/\bd\./g, 'document.'));  await ngu(250);
  kiem('AC-191', 'Explorer (Home nhiều thư mục) cuộn được, rãnh gốc ≤ 9 px (thanh nổi dùng luật chung ui/thanh-phan.css)', !JSON.parse(ex).thieu && JSON.parse(ex).rai <= 9 && JSON.parse(ex).st > 0, ex);
  await chup('12-explorer-cuon');
  // Cỡ: mỗi tab theo khung đang xem nó; cửa sổ phụ nhỏ hơn không làm co tab ở cửa sổ chính (thấy chấm trên ảnh lần đo đầu)
  const coChinh = await x(`XT.srv.term.cols+'x'+XT.srv.term.rows`), coPhu = await js(`return XT.srv.term.cols+'x'+XT.srv.term.rows`, W2), ct = coTm();
  kiem('AC-186', 'cỡ tab ở cửa sổ chính theo xterm chính, tab ở cửa sổ phụ theo xterm phụ', ct[id1] === coChinh && ct[id2] === coPhu, `tmux ${JSON.stringify(ct)} chính ${coChinh} phụ ${coPhu}`);
  await goi({ key: 1, w: W2 });

  // Phím và menu theo cửa sổ đang focus: ⌘⇧P ở cửa sổ phụ chạy ở cửa sổ chính
  const vt = nhat.length;
  await goi({ to: 'p', mod: ['cmd', 'shift'], w: W2 }); await ngu(500);
  kiem('AC-186', '⌘⇧P ở cửa sổ phụ: menu đi vào cửa sổ phụ, trang phụ chuyển về cửa sổ chính, Bảng lệnh mở ở đó',
    nhat.slice(vt).some((o) => o.menu === 'cmd+shift+p' && o.w === W2) && nhat.slice(vt).some((o) => o.vao === 'cmd+shift+p') && await doi(() => js(`return !document.querySelector('#bang').hidden`), 3000).catch(() => false), JSON.stringify(nhat.slice(vt)));
  await js(`document.querySelector('#bang-o').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return true`);

  // Trạng thái theo cửa sổ chính: sắp hết giờ, rồi đứt mạng
  await js(`await fetch('/ssh/gia-han',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({host:'srv',gio:0.25})});return true`);
  kiem('AC-186', 'sắp hết giờ: cửa sổ phụ hiện giờ còn lại như cửa sổ chính', await doi(() => js(`const g=document.querySelector('#gio');return !g.hidden&&/^1[34] m left$/.test(g.textContent)&&g.textContent`, W2), 6000).catch(() => false), await js(`return document.querySelector('#gio').textContent`, W2));
  await chup('4-phu-sap-het', W2);
  // Move to Main Window: tab về cửa sổ chính, phiên tmux vẫn chạy. Trước đó đặt khung để đo khung nhớ theo tab.
  const kh = await goi({ dat_khung: [120, 140, 720, 460], w: W2 });
  console.log('khung W2 sau khi đặt', JSON.stringify(kh));
  await ngu(300);
  await veW(W2);
  kiem('AC-186', 'Move to Main Window: cửa sổ phụ đóng', await doi(async () => !(await ds()).ds.length, 4000).catch(() => false));
  kiem('AC-186', 'tab về cửa sổ chính, đúng chỗ cũ', await doi(async () => JSON.stringify(await tabChinh()) === '["Terminal 1","Terminal 2"]', 3000).catch(() => false), JSON.stringify(await tabChinh()));
  await x(`tabLam('chon', ${JSON.stringify(id2)})`);
  const n3 = (await doi(async () => { const n = soDem(await chuChinh()); return n > n2 && n; }, 6000).catch(() => 0)) || soDem(await chuChinh());
  kiem('AC-186', 'phiên tmux của tab vẫn chạy sau khi đóng cửa sổ phụ', n3 > n2, `${n2} → ${n3}`);

  // Đứt mạng (cắt master): cửa sổ phụ đổi chấm cùng lúc cửa sổ chính
  await menuTach(1);
  await doi(async () => (await ds()).ds.find((c) => c.w === W2), 8000, 'cửa sổ trước khi cắt').catch(() => null);
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W2), 10000).catch(() => null);
  const t0 = Date.now();
  catMaster();
  const dut = await doi(() => js(`return document.querySelector('#dau').dataset.kieu!=='ok'&&document.querySelector('#dau').dataset.kieu`, W2), 8000).catch(() => false);
  kiem('AC-186', 'đứt mạng: cửa sổ phụ đổi chấm (đỏ hay vàng khi đang nối lại) cùng lúc cửa sổ chính', !!dut, `${dut} sau ${Date.now() - t0} ms`);
  await chup('5-phu-dut', W2);
  await doi(() => x(`PHIEN.srv&&PHIEN.srv.ket_noi==='xong'`), 30000, 'nối lại').catch(() => null);

  console.log('khung W2 trước nút đỏ', JSON.stringify((await ds()).ds.find((c) => c.w === W2)?.khung));
  await veW(W2);
  kiem('AC-186', 'Move to Main Window (lần hai): cửa sổ phụ đóng, tab về', await doi(async () => !(await ds()).ds.length && (await tabChinh()).length === 2, 4000).catch(() => false));
  await x(`tabLam('chon', ${JSON.stringify(id2)})`);

  // ⌘⇧N ở cửa sổ chính (menu Go → Bảng lệnh → tab đang chọn): mở lại đúng khung đã nhớ
  await goi({ key: 1, w: '' });
  await goi({ to: 'n', mod: ['cmd', 'shift'], w: '' });
  const c3 = await doi(async () => (await ds()).ds.find((c) => c.w === W2), 8000, 'mở lại bằng ⌘⇧N').catch(() => null);
  kiem('AC-186', '⌘⇧N tách tab đang chọn', !!c3);
  kiem('AC-186', 'mở lại: macOS đặt cửa sổ đúng khung đã nhớ cho tab này', !!c3 && JSON.stringify(c3.khung) === JSON.stringify(kh), `${JSON.stringify(kh)} → ${JSON.stringify(c3 && c3.khung)}`);
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W2), 10000).catch(() => null);
  await chup('6-mo-lai', W2);
  await veW(W2);
  await doi(async () => !(await ds()).ds.length && (await tabChinh()).length === 2, 4000, 'về lần ba').catch(() => null);

  // Màn hình phụ đã rút: khung đã nhớ nằm ở chỗ không còn màn hình nào → mở trên màn hình chính
  const man = (await ds()).man;
  const ra = man[0][0] + man[0][2] + 3000;
  await goi({ nho: ['JigTach srv ' + id1, `${ra} 200 700 450 ${ra - 100} 0 1920 1080 `] });
  await menuTach(0);
  const W1 = 'srv\n' + id1;
  const c4 = await doi(async () => (await ds()).ds.find((c) => c.w === W1), 8000, 'cửa sổ tab 1').catch(() => null);
  const m0 = man[0], f4 = c4 && c4.khung;
  kiem('AC-186', 'màn hình đã rút: cửa sổ mở trọn trong màn hình chính', !!f4 && f4[0] >= m0[0] && f4[1] >= m0[1] && f4[0] + f4[2] <= m0[0] + m0[2] && f4[1] + f4[3] <= m0[1] + m0[3], `${JSON.stringify(f4)} trong ${JSON.stringify(m0)}`);
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W1), 10000).catch(() => null);
  // Tab 2 cũng ra cửa sổ riêng: hai cửa sổ phụ cùng lúc, cửa sổ chính không còn tab nào
  await x(`tachTab(${JSON.stringify(id2)})`);
  await doi(async () => (await ds()).ds.length === 2, 8000, 'hai cửa sổ phụ').catch(() => null);
  kiem('AC-186', 'mọi tab ở cửa sổ riêng: cửa sổ chính ẩn xterm (một tab không hiện hai nơi), ghi rõ', await doi(() => k(`return /separate windows/.test(d.querySelector('#ttabs').textContent)&&!d.querySelector('#khung>.xt.hien')`), 8000).catch(() => false));
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W1), 10000).catch(() => null);
  await chup('8-chinh-khong-tab'); await chup('8-phu-tab1', W1); await chup('8-phu-tab2', W2);
  kiem('AC-186', 'mọi terminal đã tách: giữa vùng terminal có khối, nút Bring back từng tab và New Terminal', JSON.stringify(await k(`const t=d.querySelector('.tach-rong');return t?[...t.querySelectorAll('button')].map(b=>b.textContent):null`)) === '["Bring back Terminal 1","Bring back Terminal 2","New Terminal"]');
  await k(`[...d.querySelectorAll('.tach-rong button')].find(b=>b.textContent==='Bring back Terminal 1').click();return true`);
  kiem('AC-186', 'Bring back ở cửa sổ chính: cửa sổ phụ của tab đó đóng, tab về ngay', await doi(async () => !(await ds()).ds.find((c) => c.w === W1) && JSON.stringify(await tabChinh()) === '["Terminal 1"]', 3000).catch(() => false), JSON.stringify(await tabChinh()));
  for (const c of (await ds()).ds) await veW(c.w);
  await doi(async () => !(await ds()).ds.length && (await tabChinh()).length === 2, 4000).catch(() => null);

  // Lỗi 1.14.0 (Phương báo 18/11): sau "Move to Main Window" cửa sổ chính đơ, không chuyển tab được, kéo tách lần hai không ăn.
  // Ba vòng × hai cách trả tab về (nút Move to Main Window bấm thật trong trang phụ; Bring back bấm thật ở cửa sổ chính khi mọi tab đã tách):
  // kéo thả ra ngoài (đường keo của trang), trả về, bấm thật vào tab ở cửa sổ chính, rồi ⌘⇧N. ⌘W và nút đỏ nay tắt terminal (AC-189), đo riêng ở dưới.
  await doi(async () => (await tabChinh()).length === 2, 6000, 'hai tab trước vòng lặp').catch(() => null);
  const keoRa = (i) => k(`const t=[...d.querySelectorAll('#ttabs .ttab')].filter(x=>!x.classList.contains('ttab-cong'))[${i}];const dt=new w.DataTransfer();t.dispatchEvent(new w.DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));dt.dropEffect='none';t.dispatchEvent(new w.DragEvent('dragend',{bubbles:true,dataTransfer:dt}));return true`);
  const conKeo = () => k(`return [d.querySelector('#khung').classList.contains('dang-keo'),[...d.body.classList].filter(c=>c.startsWith('keo-')).join(' ')]`);
  const vongHong = [];
  for (let vong = 1; vong <= 3; vong++) {
    for (const cach of ['nut', 'bring']) {
      const ten = `vòng ${vong} ${cach}`;
      await goi({ key: 1, w: '' });
      await x(`tabLam('chon', ${JSON.stringify(id2)})`).catch(() => null);
      await doi(() => dangChon().then((v) => v === id2), 4000).catch(() => null);
      await keoRa(1).catch(() => null);
      const mo = await doi(async () => (await ds()).ds.find((c) => c.w === W2), 6000).catch(() => null);
      if (!kiem('AC-187', `${ten}: kéo thả ra ngoài mở cửa sổ phụ`, !!mo)) { vongHong.push(ten + ' keo'); continue; }
      await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W2), 10000).catch(() => null);
      if (cach === 'nut') { await goi({ key: 1, w: W2 }); const b = await js(`const r=document.querySelector('#ve').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`, W2); await goi({ bam: b, w: W2 }); }
      else {
        await x(`tachTab(${JSON.stringify(id1)})`);
        await doi(async () => (await ds()).ds.length === 2, 6000).catch(() => null);
        await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W1), 10000).catch(() => null);
        await goi({ key: 1, w: '' });
        const b = await k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),n=[...d.querySelectorAll('.tach-rong button')].find(x=>x.textContent==='Bring back Terminal 2');if(!n)return null;const r=n.getBoundingClientRect();return [s.left+r.left+r.width/2,s.top+r.top+r.height/2]`);
        kiem('AC-186', `${ten}: có nút Bring back Terminal 2 khi mọi tab đã tách`, !!b);
        if (b) await goi({ bam: b, w: '' });
        await doi(async () => !(await ds()).ds.find((c) => c.w === W2), 4000).catch(() => null);
        await veW(W1);
      }
      const ve = await doi(async () => !(await ds()).ds.length && (await tabChinh()).length === 2, 4000).catch(() => false);
      kiem('AC-186', `${ten}: cửa sổ phụ đóng, tab về`, !!ve, JSON.stringify(await tabChinh()));
      kiem('AC-187', `${ten}: không còn trạng thái kéo ở cửa sổ chính`, JSON.stringify(await conKeo()) === '[false,""]', JSON.stringify(await conKeo()));
      // Bấm thật (NSEvent) vào tab 1 rồi tab 2 ở cửa sổ chính
      await goi({ key: 1, w: '' });
      const p1 = await oTab(0);
      if (p1) await goi({ bam: p1, w: '' });
      const c1 = await doi(() => dangChon().then((v) => v === id1), 4000).catch(() => false);
      const p2 = await oTab(1);
      if (p2) await goi({ bam: p2, w: '' });
      const c2 = await doi(() => dangChon().then((v) => v === id2), 4000).catch(() => false);
      if (!kiem('AC-186', `${ten}: bấm thật chuyển tab ở cửa sổ chính được`, !!c1 && !!c2, `${await dangChon()} ${JSON.stringify(p1)} ${await oDiem(p1)}`)) {
        vongHong.push(ten + ' chuyen');
        if (vong === 1 && cach === 'nut') {
          await x(`(window.__bam=[],document.addEventListener('click',e=>window.__bam.push((e.target.className||'')+'|'+e.isTrusted),true),1)`);
          await goi({ bam: p1, w: '' }); await ngu(1500);
          console.log('chan-doan bam', JSON.stringify(await x(`window.__bam`)), 'dang', await dangChon(), 'bao', JSON.stringify(await k(`return d.querySelector('#bao').textContent`)), 'tach', JSON.stringify(await x(`ANH.phien.srv.tach`)), 'tabs', JSON.stringify(await x(`ANH.phien.srv.tabs.map(t=>t.id+(t.dang?'*':''))`)));
          await x(`tabLam('chon', ${JSON.stringify(id1)})`); await ngu(1500);
          console.log('chan-doan tabLam js', 'dang', await dangChon(), 'tabs', JSON.stringify(await x(`ANH.phien.srv.tabs.map(t=>t.id+(t.dang?'*':''))`)), 'DOI_TACH', JSON.stringify(await x(`DOI_TACH`)));
        }
      }
      // ⌘⇧N tách lại rồi trả về
      await goi({ to: 'n', mod: ['cmd', 'shift'], w: '' });
      const mo2 = await doi(async () => (await ds()).ds.find((c) => c.w === W2), 6000).catch(() => null);
      kiem('AC-186', `${ten}: ⌘⇧N tách lại được`, !!mo2);
      if (mo2) {
        await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W2), 10000).catch(() => null);
        await veW(W2);
        await doi(async () => !(await ds()).ds.length && (await tabChinh()).length === 2, 4000).catch(() => null);
      }
    }
  }
  console.log('vong hong', JSON.stringify(vongHong));

  // AC-187: thả tab ở một điểm màn hình. Trong cửa sổ chính: không mở gì. Ngoài: góc trên trái ở điểm thả, trên đúng màn hình.
  const chinh = (await ds()).chinh;
  await goi({ tha: [chinh[0] + 300, chinh[1] + 300], tin: { lam: 'tach', host: 'srv', tab: id1, ten: 'Terminal 1', keo: true } });
  await ngu(500);
  kiem('AC-187', 'thả trong cửa sổ chính: không mở cửa sổ nào', (await ds()).ds.length === 0);
  for (const [i, mh] of man.entries()) {
    const p = [mh[0] + 260, mh[1] + mh[3] - 180];
    await goi({ tha: p, tin: { lam: 'tach', host: 'srv', tab: id1, ten: 'Terminal 1', keo: true } });
    const c5 = await doi(async () => (await ds()).ds.find((c) => c.w === W1), 6000).catch(() => null);
    const f = c5 && c5.khung;
    kiem('AC-187', `thả ra ngoài trên màn hình ${i + 1}/${man.length}: mở cửa sổ, góc trên trái ở chỗ thả, trọn trong màn hình đó`,
      !!f && Math.abs(f[0] - (p[0] - 40)) <= 1 && Math.abs(f[1] + f[3] - (p[1] + 12)) <= 1 && f[0] >= mh[0] && f[0] + f[2] <= mh[0] + mh[2], `điểm ${JSON.stringify(p)} khung ${JSON.stringify(f)}`);
    if (c5) await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W1), 10000).catch(() => null);
    if (i === 0) await chup('7-tha', W1);
    if (c5) { await veW(W1); await doi(async () => !(await ds()).ds.length && (await tabChinh()).length === 2, 4000).catch(() => null); }
  }

  // AC-189 (Phương 18/11: «Tắt terminal, hỏi nếu đang chạy lệnh»): ⌘W và nút đỏ ở cửa sổ phụ tắt tab, không trả về.
  const coTab = async (id) => !!coTm()[id];
  const moTabMoi = async () => {
    const truoc = await x(`PHIEN.srv.tabs.map(t=>t.id)`);
    await x(`tabLam('moi')`);
    const sau = await doi(async () => { const v = await x(`PHIEN.srv.tabs.map(t=>t.id)`); return v.length > truoc.length && v; }, 10000, 'tab mới');
    const id = sau.find((t) => !truoc.includes(t));
    await ngu(1500);
    await x(`tachTab(${JSON.stringify(id)})`);
    await doi(async () => (await ds()).ds.find((c) => c.w === 'srv\n' + id), 6000, 'cửa sổ của tab mới');
    await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, 'srv\n' + id), 10000).catch(() => null);
    return id;
  };
  const hoi = (w) => js(`const h=document.querySelector('#hop');return h.hidden?null:[document.querySelector('#hop-tua').textContent,document.querySelector('#hop-noi').textContent,[...document.querySelectorAll('#hop-nut button')].map(b=>b.textContent)]`, w);
  const bamNut = async (w, chu) => { const b = await js(`const n=[...document.querySelectorAll('#hop-nut button')].find(x=>x.textContent===${JSON.stringify(chu)});const r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]`, w); await goi({ key: 1, w }); await goi({ bam: b, w }); };
  {
    // Shell rảnh: ⌘W tắt luôn, không hỏi
    const id3 = await moTabMoi(), W3 = 'srv\n' + id3;
    const r3 = await js(`return (await (await fetch('/ssh/tab',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({host:'srv',lam:'chay',id:${JSON.stringify(id3)}})})).json())`, W3);
    console.log('chay tab ranh', JSON.stringify(r3));
    if (!r3 || r3.ranh !== true) console.log('chan-doan host tmux', JSON.stringify(spawnSync('/opt/homebrew/bin/tmux', ['-L', 'jig', 'ls'], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: T + '/htm' } })), 'master', spawnSync(process.env.SSH_THU, ['-o', `ControlPath=${T}/dk/%n`, '-O', 'check', 'srv'], { encoding: 'utf8' }).stderr, 'giu', JSON.stringify(await x(`[PHIEN.srv.giu_tren_host, PHIEN.srv.tabs]`)), 'remote', JSON.stringify(spawnSync(process.env.SSH_THU, ['-o', `ControlPath=${T}/dk/%n`, 'srv', 'echo PATH=$PATH TMUX_TMPDIR=$TMUX_TMPDIR; command -v tmux'], { encoding: 'utf8', timeout: 5000 }).stdout));
    await goi({ key: 1, w: W3 }); await goi({ to: 'w', mod: ['cmd'], w: W3 });
    const dong3 = await doi(async () => !(await ds()).ds.find((c) => c.w === W3), 4000).catch(() => false);
    kiem('AC-189', '⌘W khi shell rảnh: cửa sổ phụ đóng, không hỏi', !!dong3 && r3 && r3.ranh === true, JSON.stringify(r3));
    kiem('AC-189', '⌘W khi shell rảnh: tab mất ở cửa sổ chính và cửa sổ tmux mất', await doi(async () => !(await x(`PHIEN.srv.tabs.map(t=>t.id)`)).includes(id3) && !(await coTab(id3)), 4000).catch(() => false), JSON.stringify(coTm()));
    // Đang chạy sleep 300: hỏi; Cancel giữ; Close Terminal tắt. Lần này bằng nút đỏ.
    const id4 = await moTabMoi(), W4 = 'srv\n' + id4;
    await goi({ key: 1, w: W4 });
    const bp4 = await js(`const r=document.querySelector('#khung').getBoundingClientRect();return [r.left+200,r.top+60]`, W4);
    await goi({ bam: bp4, w: W4 }); await ngu(200);
    await go('sleep 300\n', W4); await ngu(1500);
    await goi({ dong: 1, w: W4 });
    const h4 = await doi(() => hoi(W4), 4000).catch(() => null);
    kiem('AC-189', 'nút đỏ khi đang chạy sleep 300: hỏi trong cửa sổ phụ, nêu tên lệnh, Cancel / Close Terminal', !!h4 && /“sleep” is still running/.test(h4[1]) && JSON.stringify(h4[2]) === '["Cancel","Close Terminal"]', JSON.stringify(h4));
    await chup('9-hoi-dong', W4);
    await bamNut(W4, 'Cancel'); await ngu(800);
    kiem('AC-189', 'Cancel: cửa sổ phụ giữ nguyên, tmux còn, hộp thoại đóng', !!(await ds()).ds.find((c) => c.w === W4) && await coTab(id4) && (await hoi(W4)) === null);
    await goi({ key: 1, w: W4 }); await goi({ to: 'w', mod: ['cmd'], w: W4 });
    await doi(() => hoi(W4), 4000).catch(() => null);
    await bamNut(W4, 'Close Terminal');
    kiem('AC-189', 'Close Terminal: cửa sổ phụ đóng, tab và cửa sổ tmux mất', await doi(async () => !(await ds()).ds.find((c) => c.w === W4) && !(await coTab(id4)) && !(await x(`PHIEN.srv.tabs.map(t=>t.id)`)).includes(id4), 5000).catch(() => false));
  }

  // Disconnect ở cửa sổ chính: cửa sổ phụ của Host đóng theo
  await menuTach(1);
  await doi(async () => (await ds()).ds.length === 1, 8000, 'cửa sổ trước Disconnect').catch(() => null);
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W2), 10000).catch(() => null);
  // End on Host (cùng đường đóng cửa sổ phụ như Disconnect): tắt cả phiên trên Host, để lần mở lại sau chỉ có một tab
  await x(`lamHop('het','srv')`);
  kiem('AC-186', 'End on Host ở cửa sổ chính: cửa sổ phụ của Host đóng theo', await doi(async () => !(await ds()).ds.length, 8000).catch(() => false), JSON.stringify(nhat.filter((o) => o.tin).slice(-4)));

  // Tab cuối: mở lại Host (một tab), tách, ⌘W thì hỏi Disconnect; Disconnect đi đường của cửa sổ chính, cửa sổ phụ đóng
  await doi(() => x(`!PHIEN.srv`), 8000).catch(() => null);
  await k(`w.moHost('srv')`);
  await doi(() => x(`!!(PHIEN.srv&&PHIEN.srv.tabs.length&&XT.srv&&XT.srv.mo)`), 20000, 'mở lại Host');
  await ngu(3000);  // tmux trên Host nhận lại phiên cũ (nếu còn) trong vài giây đầu: chờ cho số tab đứng yên
  const [id5] = await x(`PHIEN.srv.tabs.map(t=>t.id)`), W5 = 'srv\n' + id5;
  if ((await x(`PHIEN.srv.tabs.length`)) === 1) {
    await x(`tachTab(${JSON.stringify(id5)})`);
    await doi(async () => (await ds()).ds.find((c) => c.w === W5), 6000, 'cửa sổ tab cuối');
    await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, W5), 10000).catch(() => null);
    await goi({ key: 1, w: W5 }); await goi({ to: 'w', mod: ['cmd'], w: W5 });
    const h5 = await doi(() => hoi(W5), 4000).catch(() => null);
    kiem('AC-189', 'tab cuối: hỏi Disconnect (Cancel / Disconnect), không tự đóng', !!h5 && h5[0] === 'This is the last terminal of srv' && JSON.stringify(h5[2]) === '["Cancel","Disconnect"]' && await coTab(id5), JSON.stringify(h5));
    await bamNut(W5, 'Disconnect');
    kiem('AC-189', 'tab cuối, Disconnect: Phiên ngắt như ở cửa sổ chính, cửa sổ phụ đóng', await doi(async () => !(await ds()).ds.length && await x(`!PHIEN.srv`), 8000).catch(() => false));
  } else kiem('AC-189', 'tab cuối: Host mở lại chỉ có một tab', false, JSON.stringify(await x(`PHIEN.srv.tabs`)));

  // ⌘Q hay app văng: không tắt terminal. Bộ lái (giữ vai app) thoát khi cửa sổ phụ đang mở; tmux còn, tab về cửa sổ chính sau TACH_GRACE.
  await doi(() => x(`!PHIEN.srv`), 8000).catch(() => null);
  await k(`w.moHost('srv')`);
  await doi(() => x(`!!(PHIEN.srv&&PHIEN.srv.tabs.length&&XT.srv&&XT.srv.mo)`), 20000, 'mở lại Host lần hai');
  const [id6] = await x(`PHIEN.srv.tabs.map(t=>t.id)`);
  await x(`tachTab(${JSON.stringify(id6)})`);
  await doi(async () => (await ds()).ds.find((c) => c.w === 'srv\n' + id6), 6000, 'cửa sổ trước khi thoát');
  await doi(() => js(`return !!(window.XT&&XT.srv&&XT.srv.mo)`, 'srv\n' + id6), 10000).catch(() => null);
  kiem('AC-186', 'tin tới app chỉ từ origin của cầu', nhat.filter((o) => o.tin).every((o) => o.goc === '127.0.0.1:' + new URL(URL_).port), JSON.stringify([...new Set(nhat.filter((o) => o.tin).map((o) => o.goc))]));
  lai.kill('SIGKILL'); lai = null;
  const anhCau = () => JSON.parse(spawnSync('/usr/bin/curl', ['-s', '-m', '2', URL_ + 'ssh/trang-thai'], { encoding: 'utf8' }).stdout || '{}');
  await ngu(500);
  kiem('AC-189', '⌘Q / app văng khi cửa sổ phụ đang mở: không tắt terminal, cửa sổ tmux còn', await coTab(id6), JSON.stringify(coTm()));
  kiem('AC-189', 'sau TACH_GRACE tab về cửa sổ chính (cầu bỏ dấu tách)', await doi(async () => { const a = anhCau(); return a.phien && a.phien.srv && (a.phien.srv.tach || []).length === 0 && a.phien.srv.tabs.some((t) => t.id === id6); }, 9000).catch(() => false));
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 400)); console.log('tin dong', JSON.stringify(nhat.filter((o) => o.dong_vi !== undefined))); hong = hong || 99; }).finally(async () => {
  if (lai) lai.kill();
  for (const d of ghiLai) console.log('tom-tat', d.slice(0, 300));
  for (const ma of ['AC-191', 'AC-193']) { const g = ghiLai.filter((d) => d.includes(` ${ma} `)); if (g.length) { const ok = g.filter((d) => d.startsWith('ok')).length; console.log(ok === g.length ? `XANH ${ma} e2e: ${ok} ok` : `DO ${ma} e2e: ${ok}/${g.length} ok`); } }
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
});

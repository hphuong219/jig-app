// FR-116 trên WKWebView thật: «mở có 2 terminal thì không mở được nữa». Mỗi ca: làm một việc rồi bấm + Terminal, so số tab ở trang với số cửa sổ tmux.
// Chạy qua tests/e2e_term_moi.sh trong cầu thử (tmux, sshd riêng). Không đụng cầu thật 8301.
const path = require('path'), fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const { T, E2E_URL: URL_, WK, SOCK, KHOI } = process.env;
if (!T || !URL_ || !WK || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL, WK hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, phep = 0, lai, so = 0; const cho = new Map();
const kiem = (ten, dung, them = '') => { phep++; if (!dung) hong++; console.log(`${dung ? 'ok  ' : 'HONG'} FR-116 ${ten} ${dung ? '' : them}`.trimEnd()); };
const goi = (o, han = 15000) => new Promise((ok, sai) => { const id = ++so, h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời ' + JSON.stringify(o).slice(0, 60))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 200))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c) => goi({ js: c, w: '' }), k = (c) => js(`const w=${SSH},d=w.document;${c}`);
const x = (bt) => k(`w.__e2e=undefined;const s=d.createElement('script');s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';d.head.append(s);s.remove();const r=w.__e2e;if(!r)throw new Error('script không chạy');if(r.loi)throw new Error(r.loi);return r.v===undefined||r.v===null?null:typeof r.v==='object'&&r.v.then?1:r.v`);
const doi = async (f, han = 12000) => { const t = Date.now(); for (;;) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() - t > han) return null; await ngu(80); } };
const tm = (...a) => spawnSync('/opt/homebrew/bin/tmux', ['-L', SOCK, ...a], { encoding: 'utf8', env: { ...process.env, TMUX: '' } }).stdout || '';
const cuaSo = () => tm('list-windows', '-t', '=web-srv', '-F', '#{window_id}').trim().split('\n').filter(Boolean).length;
const tab = () => x(`[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong')).length`);
const bao = () => x(`document.querySelector('#bao').textContent`);
const them = () => x(`document.querySelector('#ttabs .nut-moi').click()`);
const hop = async (ten, n) => { const ok = await doi(async () => (await tab()) === cuaSo() && (n === undefined || cuaSo() === n), 8000); const [a, b, c, s] = [await tab(), cuaSo(), await bao(), await x(`String(!!suaTen)`)]; kiem(ten, !!ok, `trang=${a} tmux=${b} mong=${n} suaTen=${s} báo=${c}`); };
const post = (u, b) => js(`return (await fetch(${JSON.stringify(u)},{method:'POST',headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(b))}})).json()`);
// Về đúng 2 tab, mọi tab đã báo chạy trong tmux trên Host
const hai = async () => {
  await x(`dongMenuTab(false)`).catch(() => 0);
  if (!(await x(`!!PHIEN.srv`))) { await x(`mo('srv')`); await doi(() => x(`!!(PHIEN.srv&&PHIEN.srv.tabs.length)`)); }
  for (let i = 0; i < 8 && cuaSo() > 2; i++) { const id = tm('list-windows', '-t', '=web-srv', '-F', '#{window_id}').trim().split('\n').at(-1); await post('/ssh/tab', { host: 'srv', lam: 'dong', id }); await ngu(150); }
  for (let i = 0; i < 4 && cuaSo() < 2; i++) { await post('/ssh/tab', { host: 'srv', lam: 'moi', id: '', thu_muc: '' }); await ngu(300); }
  await x(`nap()`); await doi(async () => cuaSo() === 2 && (await x(`PHIEN.srv.tabs.length===2&&PHIEN.srv.tabs.every(t=>t.host==='tmux'&&!t.dut)`)), 15000);
  await x(`typeof hienTerm==='function'&&hienTerm()`); await ngu(200);
};
(async () => {
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, E2E_GOC: URL_ } });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id !== undefined && cho.has(o.id)) { cho.get(o.id)(o); cho.delete(o.id); } } });
  setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 420000).unref();
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 20000); await x(`mo('srv')`); await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 20000);
  const KG = () => { try { return JSON.stringify(JSON.parse(fs.readFileSync(path.join(T, 'dk/khong-gian.json'), 'utf8')).host); } catch (e) { return 'không đọc được'; } };
  const ca = async (ten, f) => { if (process.env.E2E_CHI && !process.env.E2E_CHI.split(',').includes(ten)) return; try { await hai(); await f(); } catch (e) { kiem(ten + ' (chạy được)', false, e.message); } };
  await ca('thêm', async () => { await them(); await hop('2 tab, bấm + một lần', 3); await them(); await hop('bấm + lần nữa', 4); });
  await ca('dồn', async () => { for (let i = 0; i < 4; i++) await them(); await hop('bấm dồn 4 lần', 6); await them(); await ngu(800); kiem('chạm trần thì nói ra', /6 terminals at most/.test(await bao()), await bao()); });
  await ca('⌘T', async () => { await goi({ key: 1, w: '' }); for (let i = 0; i < 25; i++) { await goi({ to: 't', mod: ['cmd'], w: '' }); } await ngu(2500); console.log('     25 lần ⌘T liền nhau (bộ lái không gửi cờ lặp): tmux', cuaSo(), 'trang', await tab()); await hop('⌘T dồn: trang khớp tmux'); });
  await ca('Rename', async () => {
    await them(); await doi(async () => (await tab()) === 3);
    await x(`(()=>{const d=[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong'))[2];d.oncontextmenu(new MouseEvent('contextmenu',{bubbles:true,clientX:60,clientY:20}))})()`);
    const coSan = await x(`PHIEN.srv.tabs[2].host`); await doi(() => x(`PHIEN.srv.tabs[2].host==='tmux'`)); await ngu(300);
    console.log('     tab mới lúc mở menu: host =', JSON.stringify(coSan), '· lúc bấm Rename:', await x(`PHIEN.srv.tabs[2].host`), '· menu còn mở:', await x(`!!MT`));
    await x(`(()=>{const b=[...document.querySelectorAll('.menu-tab [role=menuitem]')].find(b=>b.textContent==='Rename');if(b)b.click()})()`); await ngu(300);
    console.log('     ô đổi tên trong hàng tab:', await x(`document.querySelectorAll('#ttabs .ttab-sua').length`));
    await them(); await hop('+ Terminal, chuột phải, chờ tab báo về Host, Rename, rồi bấm +', 4);
  });
  await ca('Phiên thôi', async () => {
    await x(`[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong'))[1].querySelector('.tab-ten').suaTen()`); await ngu(200);
    await post('/ssh/tat', { host: 'srv' }); await doi(() => x(`!PHIEN.srv`)); await ngu(500); console.log('     Phiên thôi khi đang đổi tên: suaTen =', await x(`String(!!suaTen)`));
    await x(`mo('srv')`); await doi(() => x(`!!(PHIEN.srv&&PHIEN.srv.tabs.length)`)); await ngu(6000); const n = cuaSo(); await them(); await hop('Phiên thôi khi đang đổi tên, mở lại, bấm +', n + 1);
  });
  await ca('khung ẩn', async () => {
    await x(`[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong'))[0].querySelector('.tab-ten').suaTen()`); await ngu(200);
    await js(`chuyen('jenkins');return 1`); await ngu(800); console.log('     sang Jenkins khi đang đổi tên: suaTen =', await x(`String(!!suaTen)`)); await js(`chuyen('ssh');return 1`); await ngu(300);
    await x(`tabLam('moi')`); await hop('sang Công cụ khác khi đang đổi tên, quay lại, mở terminal', 3);
  });
  await ca('SSE', async () => { await x(`(()=>{if(SK){SK.onerror=null;SK.close()}skSong=true;return 1})()`); await them(); await hop('luồng sự kiện chết mà trang tưởng còn sống (như sau khi Mac ngủ)', 3); await x(`(()=>{SK=null;skSong=false;skLoi=0;noiSuKien();return 1})()`); });
  await ca('Disconnect', async () => { await post('/ssh/tat', { host: 'srv' }); await doi(() => x(`!PHIEN.srv`)); await x(`mo('srv')`); await doi(() => x(`!!(PHIEN.srv&&PHIEN.srv.tabs.length)`)); await ngu(9000); const n = cuaSo(); console.log('     Disconnect 2 tab rồi mở lại: tmux', n, 'trang', await tab()); await them(); await hop('Disconnect, mở lại, bấm +', n + 1); });
  await ca('đứt', async () => {
    spawnSync(process.env.SSH_THU, ['-o', `ControlPath=${T}/dk/%n`, '-O', 'exit', 'srv'], { timeout: 5000 });  // cắt master: mọi tab ssh thoát 255, như rớt mạng await doi(() => x(`PHIEN.srv&&PHIEN.srv.tabs.some(t=>t.dut)`), 15000); console.log('     đứt ssh: tab đứt', await x(`PHIEN.srv?PHIEN.srv.tabs.filter(t=>t.dut).length:-1`));
    const n = cuaSo(); await them(); await ngu(2500); console.log('     bấm + khi đang đứt: tmux', n, '→', cuaSo(), 'trang', await tab(), JSON.stringify(await bao())); await post('/ssh/noi-lai', { host: 'srv', cay: '' }); await ngu(4000); await hop('đứt ssh, bấm +, nối lại: trang khớp tmux');
  });
  await ca('thư mục', async () => { for (const d of ['/khong/co/that', 'tuong-doi', '/a\\u0000b', '']) { const n = cuaSo(); await x(`(()=>{ft('srv').duong=${JSON.stringify(d)};return 1})()`); await them(); await ngu(2000); console.log('     thư mục Explorer', JSON.stringify(d), ': tmux', n, '→', cuaSo(), JSON.stringify(await bao())); } await x(`(()=>{ft('srv').duong='';return 1})()`); await hop('thư mục Explorer hỏng: trang khớp tmux'); });
  await ca('hẹp', async () => { for (const w of [900, 600, 420, 320]) { await js(`document.querySelector('#ssh-khung').style.width='${w}px';return 1`); await ngu(250); const r = await k(`const a=d.querySelector('#ttabs .nut-moi').getBoundingClientRect(),b=d.querySelector('#ttabs').getBoundingClientRect();return [Math.round(a.left),Math.round(a.right),Math.round(b.right),a.right<=b.right+1]`); console.log('     bề rộng', w, '2 tab: nút + [trái, phải, mép hàng, thấy trọn]', JSON.stringify(r)); } await js(`document.querySelector('#ssh-khung').style.width='';return 1`); });
  await ca('Reopen', async () => {
    for (let i = 0; i < 3; i++) { await them(); await ngu(600); } await doi(() => x(`PHIEN.srv.tabs.length===5&&PHIEN.srv.tabs.every(t=>t.host==='tmux')`)); await post('/ssh/khong-gian', { host: 'srv', tep: [], cay: '' }); await ngu(1000); console.log('     ảnh không gian trước khi tắt cầu:', KG());
    // Cầu thoát hẳn (SIGTERM: ghi ảnh không gian) rồi mới mất tmux, như tắt app rồi khởi động lại máy. Giết tmux lúc cầu còn sống thì cầu thấy Phiên thoát và bỏ ảnh (ws_drop).
    // Cầu tìm theo cổng nghe (pkill -f theo đường dẫn không khớp tiến trình Python của Homebrew trên macOS)
    const cong = new URL(URL_).port, pidCau = () => spawnSync('/usr/sbin/lsof', ['-t', '-iTCP:' + cong, '-sTCP:LISTEN'], { encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean);
    const p0 = pidCau(), t0 = Date.now(); for (const p of p0) process.kill(+p, 'SIGTERM');
    const het = await doi(() => !pidCau().length, 15000);
    console.log('     cầu', p0.join(','), het ? 'thoát sau ' + (Date.now() - t0) + ' ms' : 'QUÁ 15 s chưa thoát'); if (!p0.length || !het) throw new Error('không tắt được cầu thử');
    console.log('     sau khi cầu thoát:', KG()); tm('kill-server'); await ngu(500);
    spawn('/bin/bash', [KHOI], { detached: true, stdio: 'ignore' }).unref(); await doi(async () => (await fetch(URL_)).ok, 10000); await goi({ di: 'about:blank' }); await ngu(500); await goi({ di: URL_ + '#ssh' }); const coKg = await doi(() => k(`return !!d.querySelector('#kg-mo')`), 15000); console.log('     lúc trang mới nạp xong:', KG());
    if (!coKg) { console.log('     không thấy Reopen; /ssh/khong-gian =', JSON.stringify(await js(`return (await fetch('/ssh/khong-gian')).json()`).catch((e) => String(e))), '· PHIEN =', JSON.stringify(await x(`Object.keys(PHIEN)`).catch((e) => String(e)))); for (const f of ['nk.log', 'cau.out']) { try { console.log('     ' + f + ':\n' + fs.readFileSync(path.join(T, f), 'utf8').split('\n').filter((l) => /POST|pty|SSH-|Traceback|Error/.test(l)).slice(-30).map((l) => '       ' + l.slice(0, 200)).join('\n')); } catch {} } throw new Error('không có thẻ Reopen'); }
    await k(`d.querySelector('#kg-mo').click();return 1`); const dong = []; for (let i = 0; i < 14; i++) { await ngu(1000); dong.push(cuaSo()); } console.log('     Reopen 5 tab sau khi tmux ở Mac mất: số cửa sổ từng giây', dong.join(' ')); await hop('Reopen: trang khớp tmux'); const n = cuaSo(); await them(); await ngu(1500); await hop('sau Reopen, bấm +', Math.min(6, n + 1));
  });
})().catch((e) => { console.log('HONG', e.stack); hong++; }).finally(() => { try { lai.kill('SIGKILL'); } catch {} console.log(hong ? `HONG ${hong}/${phep}` : `XANH ${phep}`); process.exit(hong ? 1 : 0); });

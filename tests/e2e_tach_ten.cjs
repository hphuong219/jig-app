// FR-90, AC-186 trên WKWebView thật: lỗi Phương gặp ở 1.17 (26/11) «Move to New Window xong, tab vẫn còn ở cửa sổ chính, bấm không vào».
// Đường: chuột phải một tab, hàng tab vẽ lại khi menu còn mở (tab vừa mở báo về Host), chọn Rename; rồi Move to New Window. Thêm đường đối chứng: đổi tên xong (Enter) rồi Move.
// Chạy qua tests/e2e_tach_ten.sh trong cầu thử (pty, tmux, sshd riêng). Không đụng cầu thật 8301.
const path = require('path');
const { spawn } = require('child_process');
const { T, E2E_URL: URL_, WK } = process.env;
if (!T || !URL_ || !WK || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL, WK hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, phep = 0, lai, so = 0; const cho = new Map();
const kiem = (ten, dung, them = '') => { phep++; if (!dung) hong++; console.log(`${dung ? 'ok  ' : 'HONG'} AC-186 ${ten} ${dung ? '' : them}`.trimEnd()); return dung; };
const goi = (o, han = 15000) => new Promise((ok, sai) => { const id = ++so, h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời ' + JSON.stringify(o).slice(0, 60))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 200))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c, w = '') => goi({ js: c, w }), k = (c) => js(`const w=${SSH},d=w.document;${c}`);
const x = (bt) => k(`w.__e2e=undefined;const s=d.createElement('script');s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';d.head.append(s);s.remove();const r=w.__e2e;if(!r)throw new Error('script không chạy');if(r.loi)throw new Error(r.loi);return r.v===undefined?null:r.v`);
const doi = async (f, han = 12000) => { const t = Date.now(); for (;;) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() - t > han) return null; await ngu(80); } };
const ds = () => goi({ ds: 1 });
const HANG = `[...document.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong'))`;
const ten = () => x(`${HANG}.map(t=>t.querySelector('.tab-ten').textContent).join(',')`);
const menu = (i, chu) => x(`(()=>{const d=${HANG}[${i}];d.oncontextmenu(new MouseEvent('contextmenu',{bubbles:true,clientX:60,clientY:20}));return [...document.querySelectorAll('.menu-tab [role=menuitem]')].map(b=>b.textContent).join('|')})()`).then(() => (c) => x(`(()=>{const b=[...document.querySelectorAll('.menu-tab [role=menuitem]')].find(b=>b.textContent.startsWith(${JSON.stringify(c)}));if(!b)return 'khong-co';b.click();return 'ok'})()`)) ;
const bam = async (i) => { const r = await k(`const t=[...d.querySelectorAll('#ttabs .ttab')].filter(t=>!t.classList.contains('ttab-cong'))[${i}].querySelector('.tab-ten'),s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),q=t.getBoundingClientRect();return [s.left+q.left+q.width/2,s.top+q.top+q.height/2]`); await goi({ bam: r, w: '' }); await ngu(700); };
const post = (u, b) => js(`return (await fetch(${JSON.stringify(u)},{method:'POST',headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(b))}})).json()`);
// Về 3 tab, không cửa sổ phụ, mọi tab đã báo về Host
const ba = async () => {
  // Move to Main Window ở cửa sổ phụ (nút đỏ, ⌘W nay đóng luôn terminal: AC-189)
  for (const c of (await ds()).ds) { await js(`document.querySelector('#ve').click();return true`, c.w).catch(() => 0); await ngu(500); }
  await doi(async () => !(await ds()).ds.length, 8000);
  let n = await x(`PHIEN.srv.tat_ca`);
  while (n > 3) { const id = await x(`PHIEN.srv.tabs.at(-1).id`); await post('/ssh/tab', { host: 'srv', lam: 'dong', id }); await ngu(300); await x(`nap()`); await ngu(300); n = await x(`PHIEN.srv.tat_ca`); }
  while ((await x(`PHIEN.srv.tat_ca`)) < 3) { await post('/ssh/tab', { host: 'srv', lam: 'moi', id: '', thu_muc: '' }); await x(`nap()`); await ngu(600); }
  const du = await doi(() => x(`PHIEN.srv.tabs.length===3&&PHIEN.srv.tat_ca===3&&PHIEN.srv.tabs.every(t=>t.host==='tmux')`), 15000);
  if (!du) throw new Error('không về được 3 tab: ' + (await ten()));
  for (const [i, t] of (await x(`PHIEN.srv.tabs.map(t=>t.id)`)).entries()) await post('/ssh/tab', { host: 'srv', lam: 'doi-ten', id: t, ten: '' });
  await x(`nap()`); await ngu(500);
};
// Move to New Window với tab thứ i qua menu; kiểm cửa sổ phụ, hàng tab của cửa sổ chính, và bấm tab còn lại thì vào được
const move = async (nhan, i) => {
  const id = await x(`PHIEN.srv.tabs[${i}].id`), truoc = await ten();
  await (await menu(i))('Move to New Window');
  const c = await doi(async () => (await ds()).ds.find((y) => y.w === 'srv\n' + id), 8000);
  kiem(`${nhan}: app mở cửa sổ riêng cho tab`, !!c, JSON.stringify((await ds()).ds));
  await ngu(3800);  // quá TACH_CHO_MS: tab chỉ còn ẩn nhờ dấu của cầu
  const sau = await ten(), conTab = await x(`${HANG}.some(t=>t.dataset.id===${JSON.stringify(id)}||t.querySelector('.tab-ten').textContent===${JSON.stringify(truoc.split(',')[i])})`);
  kiem(`${nhan}: tab đã tách thôi hiện ở cửa sổ chính`, !conTab && sau.split(',').length === truoc.split(',').length - 1, `trước=${truoc} sau=${sau} suaTen=${await x('String(!!suaTen)')}`);
  const khac = await x(`PHIEN.srv.tabs.find(t=>!t.dang)`), j = await x(`${HANG}.findIndex(t=>!t.querySelector('.tab-ten').textContent.startsWith('x')&&t.getAttribute('aria-selected')!=='true')`);
  if (conTab) {  // 1.17: tab đã tách còn hiện. Bấm nó thì sao (Phương: «click thì không vào được»)
    const truocXem = await x(`XT.srv.tab`), n0 = await x(`${HANG}.length`);
    await bam(await x(`${HANG}.findIndex(t=>t.dataset.id===${JSON.stringify(id)}||t.querySelector('.tab-ten').textContent===${JSON.stringify(truoc.split(',')[i])})`));
    console.log('     bấm tab đã tách còn hiện: khung xem', truocXem, '→', await x(`XT.srv.tab`), '· hàng tab', n0, '→', await x(`${HANG}.length`));
  }
  await bam(j < 0 ? 0 : j);
  const dang = await x(`(()=>{const t=PHIEN.srv.tabs.find(t=>t.dang);return t&&t.id})()`), xem = await x(`XT.srv.tab`);
  kiem(`${nhan}: bấm tab còn lại thì cửa sổ chính chuyển sang đúng tab đó`, !!khac && dang === xem && dang !== id, `dang=${dang} khung xem=${xem} tách=${id}`);
};
(async () => {
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, E2E_GOC: URL_ } });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id !== undefined && cho.has(o.id)) { cho.get(o.id)(o); cho.delete(o.id); } } });
  setTimeout(() => { console.log('HONG hết giờ'); process.exit(3); }, 300000).unref();
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 20000); await x(`mo('srv')`); await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 20000);
  const ca = async (nhan, f) => { try { await ba(); await f(); } catch (e) { kiem(nhan + ' (chạy được)', false, e.message); } };
  await ca('đối chứng', () => move('không đổi tên', 1));
  await ca('Enter', async () => {
    await x(`${HANG}[1].querySelector('.tab-ten').ondblclick(new MouseEvent('dblclick'))`); await ngu(200);
    await x(`(()=>{const o=document.querySelector('.ttab-sua');o.value='JIg';o.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));o.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});return 1})()`); await ngu(800);
    kiem('đổi tên bằng Enter: tên lên tab', (await ten()).split(',')[1] === 'JIg', await ten());
    await move('đổi tên xong rồi Move', 1);
  });
  await ca('Rename qua menu', async () => {
    // Tab vừa mở chưa báo về Host: mở menu lúc đó, chờ nó báo (hàng tab vẽ lại), rồi mới chọn Rename, như người dùng vừa bấm + rồi chuột phải đặt tên
    const id = await x(`PHIEN.srv.tabs.at(-1).id`);
    await post('/ssh/tab', { host: 'srv', lam: 'dong', id }); await x(`nap()`); await ngu(400);
    await x(`document.querySelector('#ttabs .nut-moi').click()`); await doi(() => x(`PHIEN.srv.tabs.length===3`));
    const chon = await menu(2), host0 = await x(`PHIEN.srv.tabs[2].host`);
    await doi(() => x(`PHIEN.srv.tabs[2].host==='tmux'`), 15000); await ngu(400);
    console.log('     tab mới lúc mở menu: host =', JSON.stringify(host0), '· lúc chọn Rename: host =', await x(`PHIEN.srv.tabs[2].host`), '· menu còn mở:', await x(`!!MT`));
    await chon('Rename'); await ngu(400);
    const oTen = await x(`document.querySelectorAll('#ttabs .ttab-sua').length`);
    console.log('     ô đổi tên hiện trong hàng tab:', oTen, '· suaTen:', await x('String(!!suaTen)'));
    if (oTen) await x(`(()=>{const o=document.querySelector('.ttab-sua');o.value='JIg';o.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});return 1})()`);
    await ngu(800);
    await move('Rename qua menu khi hàng tab vừa vẽ lại, rồi Move', 2);
  });
  await ca('⌘⇧N từ ô tên', async () => {
    await x(`${HANG}[1].querySelector('.tab-ten').ondblclick(new MouseEvent('dblclick'))`); await ngu(200);
    await x(`(()=>{document.querySelector('.ttab-sua').value='db';return 1})()`);
    const id = await x(`PHIEN.srv.tabs[1].id`);
    await x(`tachTab(${JSON.stringify(id)})`);
    await doi(async () => (await ds()).ds.find((y) => y.w === 'srv\n' + id), 8000); await ngu(3800);
    kiem('⌘⇧N lúc đang gõ tên: tab đã tách thôi hiện, tên đã lưu', !(await ten()).split(',').includes('db') && (await ten()).split(',').length === 2 && (await x(`PHIEN.srv.tabs_tach.map(t=>t.ten).join()`)) === 'db', `${await ten()} · tách: ${await x(`PHIEN.srv.tabs_tach.map(t=>t.ten).join()`)}`);
  });
})().catch((e) => { console.log('HONG', e.stack); hong++; }).finally(() => { try { lai.kill('SIGKILL'); } catch {} console.log(hong ? `HONG ${hong}/${phep}` : `XANH ${phep}`); process.exit(hong ? 1 : 0); });

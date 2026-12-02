// AC-192 (FR-94) trên WKWebView thật, cờ pty: ✅ (U+2705) và chữ CJK chiếm 2 ô ở xterm như ở tmux; bảng khung có emoji không lệch cột, dòng gói không vỡ.
// Chạy qua tests/e2e_unicode.sh trên Mac, cầu thử đã mở. ANH: thư mục ảnh. Không đụng cầu thật 8301.
const fs = require('fs'), path = require('path');
const { spawn, spawnSync } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK, ANH = process.env.ANH || path.join(process.env.HOME, 'jig-anh', 'AC-192');
if (!T || !URL_ || !WK || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL, WK hoặc đang trỏ cầu thật'); process.exit(3); }
fs.mkdirSync(ANH, { recursive: true });
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0, ok = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd()); if (dung) ok++; else hong++; return dung; };
setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 240000).unref();
let lai, so = 0; const cho = new Map();
const goi = (o, han = 20000) => new Promise((okk, sai) => { const id = ++so; const h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời')); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : okk(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c) => goi({ js: c }), k = (c) => goi({ js: `const w=${SSH},d=w.document;${c}` });
const x = (bt) => k(`w.__e2e=undefined;const s=d.createElement('script');s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';d.head.append(s);s.remove();const r=w.__e2e;if(!r)throw new Error('script không chạy: '+${JSON.stringify(bt)});if(r.loi)throw new Error(r.loi);return r.v`);
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(50); } };
const oTerm = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('#khung>.xt.hien').getBoundingClientRect();return [s.left+r.left+200,s.top+r.top+40]`);
const tmuxCx = () => { const tm = (a) => spawnSync('/opt/homebrew/bin/tmux', ['-L', process.env.SOCK, ...a], { encoding: 'utf8', env: { ...process.env } }).stdout.trim(); const p = tm(['list-panes', '-a', '-F', '#{pane_id}']).split('\n')[0]; return +tm(['display-message', '-p', '-t', p, '#{cursor_x}']); };
// Cột (ô) của ký tự cuối cùng khác trống ở hàng chứa mốc; và cột con trỏ.
const cotCuoi = (mo) => x(`(()=>{const b=XT.srv.term.buffer.active;for(let y=b.length-1;y>=0;y--){const l=b.getLine(y),t=l.translateToString(true);if(t.includes(${JSON.stringify(mo)})){let c=-1;for(let i=0;i<l.length;i++){const e=l.getCell(i);if(e.getChars()===${JSON.stringify(mo.slice(-1))})c=i}return c}}return -2})()`);

(async () => {
  // Hai tệp: dòng 1 lẻ (không xuống dòng) để đo con trỏ; bảng khung có ✅, ① và CJK.
  fs.writeFileSync(path.join(T, 'u1.txt'), 'AB✅①漢');
  fs.writeFileSync(path.join(T, 'u2.txt'), '\n┌────────────┐\n│✅ab①漢cd   │\n│xxxxxxxxxxxx│\n│漢字漢字ghijkl│\n└────────────┘\n'.replace('│漢字漢字ghijkl│', '│漢字漢字ghij│'));
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'] });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => js(`const f=document.querySelector('#ssh-khung iframe');return !!(f&&f.contentWindow.document.querySelector('#khung'))`), 15000, 'trang ssh');
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 15000, 'danh sách Host');
  await k(`w.moHost('srv')`);
  await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 20000, 'terminal nối');
  await ngu(1500);
  kiem('AC-192', 'xterm dùng bảng Unicode 11', await x(`XT.srv.term.unicode.activeVersion`) === '11');
  await goi({ bam: await oTerm() }); await ngu(300);
  const go = async (s) => { for (const c of s) { await goi({ phim: c }); await ngu(25); } };
  await go(`clear; cat ${T}/u1.txt\n`);
  await ngu(800);
  const cxX = await x(`XT.srv.term.buffer.active.cursorX`), cxT = tmuxCx();
  kiem('AC-192', 'dòng AB✅①漢: con trỏ ở xterm trùng tmux', cxX === cxT && cxX >= 8, `xterm=${cxX} tmux=${cxT}`);
  await go(`\nclear; cat ${T}/u2.txt\n`);
  await ngu(1000);
  const cot = [];
  for (const m of ['│✅ab①漢cd   │', '│xxxxxxxxxxxx│', '│漢字漢字ghij│']) cot.push(await cotCuoi(m));
  kiem('AC-192', 'bảng khung: ký tự │ cuối của ba dòng (có ✅, ①, CJK) cùng một cột', cot[0] > 0 && cot[0] === cot[1] && cot[1] === cot[2], `cột=${cot.join(',')}`);
  const rong = await x(`(()=>{const b=XT.srv.term.buffer.active,r={};for(let y=0;y<b.length;y++){const l=b.getLine(y);for(let i=0;i<l.length;i++){const c=l.getCell(i),h=c.getChars();if(h==='✅'||h==='漢'||h==='①')r[h]=c.getWidth()}}return r['✅']+','+r['漢']+','+r['①']})()`);
  kiem('AC-192', 'ô nhớ của xterm: ✅ và chữ CJK rộng 2, ① rộng 1 như tmux', rong === '2,2,1', rong);
  const lanh = await x(`(()=>{const b=XT.srv.term.buffer.active;let t='';for(let y=0;y<b.length;y++)t+=b.getLine(y).translateToString(true)+'\\n';return t})()`);
  kiem('AC-192', 'dòng có ✅ đọc nguyên chữ, không vỡ rời rạc', lanh.includes('│✅ab①漢cd'));
  console.log('man', JSON.stringify(await x(`(()=>{const b=XT.srv.term.buffer.active,o=[];for(let y=b.viewportY;y<b.viewportY+8;y++)o.push(b.getLine(y).translateToString(true));return o})()`)));
  await x(`(XT.srv.term.refresh(0,XT.srv.term.rows-1),true)`); await ngu(1500);
  const f = path.join(ANH, 'bang-emoji.png'); console.log('anh', f, JSON.stringify(await goi({ chup: f }).catch((e) => String(e))));
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 400)); hong = hong || 99; }).finally(async () => {
  if (lai) lai.kill();
  console.log(hong ? `HONG AC-192 e2e: ${hong} hỏng, ${ok} ok` : `XANH AC-192 e2e: ${ok} ok`); process.exit(hong ? 1 : 0);
});

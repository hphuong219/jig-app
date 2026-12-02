// AC-132 (FR-74) trên WKWebView thật, cờ CAU_TERM=pty: cầu khởi động lại thì terminal tự nối lại trong ≤ 3 s và màn về như trước (tmux vẽ lại);
// đổi bố cục (FR-65) không dựng lại Terminal, không nối lại WebSocket, không mất chữ. Chạy qua tests/e2e_pty_noi_lai.sh trên Mac, cầu thử đã mở.
// KHOI: tệp chạy dựng lại cầu thử. Không đụng cầu thật 8301.
const fs = require('fs'), path = require('path');
const { spawn, execFileSync } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK, KHOI = process.env.KHOI;
if (!T || !URL_ || !WK || !KHOI || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL, WK, KHOI hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd()); if (!dung) hong++; return dung; };
setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 240000).unref();
let lai, so = 0; const cho = new Map();
const goi = (o, han = 20000) => new Promise((ok, sai) => { const id = ++so; const h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời')); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c) => goi({ js: c }), k = (c) => goi({ js: `const w=${SSH},d=w.document;${c}` });
// Khai báo cấp đầu của trang SSH (const XT…) chỉ thấy trong realm của khung đó. CSP cấm eval nhưng cho script nội tuyến: chèn một thẻ script.
const x = (bt) => k(`w.__e2e=undefined;const s=d.createElement('script');s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';d.head.append(s);s.remove();const r=w.__e2e;if(!r)throw new Error('script không chạy: '+${JSON.stringify(bt)});if(r.loi)throw new Error(r.loi);return r.v`);
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(50); } };
const chu = () => x(`(()=>{const b=XT.srv.term.buffer.active,o=[];for(let y=0;y<b.length;y++)o.push(b.getLine(y).translateToString(true));return o.join('\\n')})()`);
// Bấm thật (NSEvent) vào giữa khung xterm đang hiện: focus từ script bị phim.js chặn khi khung chưa được trao (AC-51).
const oTerm = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('#khung>.xt.hien').getBoundingClientRect();return [s.left+r.left+200,s.top+r.top+40]`);
const cauSong = () => { try { execFileSync('/usr/bin/curl', ['-s', '-o', '/dev/null', '-m', '1', URL_ + 'phien-ban']); return true; } catch { return false; } };

(async () => {
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'] });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => js(`const f=document.querySelector('#ssh-khung iframe');return !!(f&&f.contentWindow.document.querySelector('#khung'))`), 15000, 'trang ssh');
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 15000, 'danh sách Host');
  kiem('AC-132', 'cờ pty: trang có xterm.js của cầu', await x(`PTY===true&&typeof Terminal==='function'`) === true);
  await k(`w.moHost('srv')`);
  await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 20000, 'terminal nối');
  kiem('AC-132', 'khung terminal là xterm.js trong trang, không iframe ttyd', await k(`return !d.querySelector('#khung>iframe')&&!!d.querySelector('#khung>.xt.hien .xterm')`) === true);
  await ngu(1500);
  // Gõ bằng phím thật NSEvent vào xterm, chữ phải tới Host rồi vọng về
  await goi({ bam: await oTerm() }); await ngu(300);
  for (const c of 'echo NOI-LAI-$((6*7))\n') { await goi({ phim: c }); await ngu(25); }
  kiem('AC-132', 'phím thật tới Host qua WebSocket, chữ vọng về xterm', !!(await doi(() => chu().then((t) => /^NOI-LAI-42$/m.test(t)), 8000, 'vọng').catch(() => false)));
  await x(`(XT.srv.term.__so=1,XT.srv.ws.__so=1,XT.srv.el.__so=1)`);

  // Đổi bố cục qua lại (FR-65): cùng Terminal, cùng WebSocket, chữ còn
  await x(`doiBo('editor')`); await ngu(400); await x(`doiBo('panel')`); await ngu(400);
  kiem('AC-132', 'đổi bố cục: không dựng lại Terminal, không nối lại WebSocket, không mất chữ (SM-28)',
    await x(`XT.srv.term.__so===1&&XT.srv.ws.__so===1&&XT.srv.el.__so===1&&XT.srv.mo`) === true && /^NOI-LAI-42$/m.test(await chu()));

  // Cầu khởi động lại
  // python3 của Homebrew chạy lại chính nó dưới Python.app nên pid đổi: tìm cầu thử theo cổng đang nghe.
  const pid = +execFileSync('/usr/sbin/lsof', ['-ti', 'tcp:' + new URL(URL_).port, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0];
  process.kill(pid, 'SIGTERM');
  await doi(async () => !cauSong(), 5000, 'cầu tắt');
  await doi(() => x(`!XT.srv.mo`), 5000, 'WebSocket đứt');
  spawn('/bin/bash', [KHOI], { stdio: 'ignore', detached: true }).unref();
  await doi(async () => cauSong(), 15000, 'cầu lên lại');
  const t0 = Date.now();
  await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 10000, 'nối lại').catch(() => null);
  const ms = Date.now() - t0;
  kiem('AC-132', 'cầu khởi động lại: tự nối lại trong ≤ 3 s kể từ lúc cầu lên', ms <= 3000, `${ms} ms`);
  const lai_ = await doi(() => chu().then((t) => /^NOI-LAI-42$/m.test(t)), 5000, 'vẽ lại').catch(() => false);
  kiem('AC-132', 'màn về như trước: tmux vẽ lại chữ cũ, cùng một Terminal', !!lai_ && await x(`XT.srv.term.__so===1`) === true);
  kiem('AC-132', 'cầu nhận lại Phiên: thanh Phiên còn Host, gõ tiếp được', await doi(() => x(`!!PHIEN.srv`), 6000, 'PHIEN').catch(() => false) === true);
  await goi({ bam: await oTerm() }); await ngu(300);
  for (const c of 'echo SAU-$((40+2))\n') { await goi({ phim: c }); await ngu(25); }
  kiem('AC-132', 'sau khi nối lại phím vẫn tới Host', !!(await doi(() => chu().then((t) => /^SAU-42$/m.test(t)), 8000, 'vọng sau').catch(() => false)));
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 400)); hong = hong || 99; }).finally(async () => {
  if (lai) lai.kill();
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
});

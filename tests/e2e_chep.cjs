// Chép chữ trong terminal SSH (AC-85, AC-114, FR-90): kéo chọn bằng chuột thật rồi ⌘C, so từng byte với thứ pbcopy nhận.
// Chạy qua tests/e2e_chep.sh trên Mac. Hai cửa sổ WKWebView thật (tests/wk_tach.swift): chính "" và phụ "<host>\n<@tab>".
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK;
if (!T || !URL_ || !WK || /:8301/.test(URL_)) { console.log('Thiếu T, E2E_URL, WK hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} AC-85 ${ten} ${dung ? '' : them}`.trimEnd()); if (!dung) hong++; return dung; };
setTimeout(() => { console.log('HONG AC-85 hết giờ'); process.exit(3); }, 600000).unref();
let lai, so = 0; const cho = new Map(), tin = [];
const goi = (o, han = 20000) => new Promise((ok, sai) => { const id = ++so, h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời ' + JSON.stringify(o).slice(0, 80))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(String(r.loi))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ ...o, id }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c, w = '') => goi({ js: c, w }), k = (c) => js(`const w=${SSH},d=w.document;${c}`);
const x = (bt, w = '') => (w ? js(`const s=document.createElement('script');window.__e2e=undefined;s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';document.head.append(s);s.remove();const r=window.__e2e;if(r.loi)throw new Error(r.loi);return r.v`, w)
  : k(`w.__e2e=undefined;const s=d.createElement('script');s.textContent='window.__e2e=(()=>{try{return {v:('+${JSON.stringify(bt)}+')}}catch(e){return {loi:String(e)}}})()';d.head.append(s);s.remove();const r=w.__e2e;if(r.loi)throw new Error(r.loi);return r.v`));
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(60); } };
// Terminal của cửa sổ w: XT[host]. Toạ độ ô (cột, dòng) sang điểm của cửa sổ.
const H = (w) => (w ? w.split('\n')[0] : 'srv');
const HOST = { '': 'srv' };
const ten = (w) => (w ? H(w) : HOST['']);
const o_ = async (w, cot, dong) => { const r = await x(`(()=>{const t=XT[${JSON.stringify(ten(w))}].term,s=t.element.querySelector('.xterm-screen').getBoundingClientRect(),f=window.frameElement?window.frameElement.getBoundingClientRect():{left:0,top:0};return [f.left+s.left,f.top+s.top,s.width/t.cols,s.height/t.rows]})()`, w); return [r[0] + (cot + 0.5) * r[2], r[1] + (dong + 0.5) * r[3], r[2]]; };
const dong = (w) => x(`(()=>{const t=XT[${JSON.stringify(ten(w))}].term,b=t.buffer.active,o=[];for(let y=0;y<t.rows;y++)o.push(b.getLine(b.viewportY+y).translateToString(true));return o})()`, w);
const cot = (w) => x(`XT[${JSON.stringify(ten(w))}].term.cols`, w);
const tim = async (w, s) => doi(async () => { const d = await dong(w); let i = -1; d.forEach((l, j) => { if (l.startsWith(s)) i = j; }); return i >= 0 ? { i } : null; }, 8000, 'dòng ' + s).then((r) => r.i, async (e) => { console.log('     màn hình lúc đó: ' + JSON.stringify((await dong(w)).filter(Boolean))); throw e; });
const PB = path.join(T, 'pb.txt'), PBSO = path.join(T, 'pb.so');
const docPb = () => (fs.existsSync(PB) ? fs.readFileSync(PB, 'utf8') : null);
const soLan = () => (fs.existsSync(PBSO) ? fs.readFileSync(PBSO, 'utf8').split('\n').length - 1 : 0);
const key = async (w) => { await goi({ key: 1, w }); await ngu(80); };
const go = async (w, chu) => { await key(w); if (!w) await js(`document.querySelector('#ssh-khung iframe').focus()`); await x(`XT[${JSON.stringify(ten(w))}].term.focus()`, w); for (const c of chu) { await goi({ phim: c, w }); await ngu(12); } };
// In đúng nội dung: ghi tệp rồi cat, khỏi phụ thuộc cách shell hiểu ký tự. Xoá màn trước cho dòng đứng yên.
let nTep = 0; const inRa = async (w, noi, truoc = '') => { const f = path.join(T, 'in' + ++nTep); fs.writeFileSync(f, noi); await go(w, `clear; ${truoc}cat ${f}\n`); await ngu(700); };
const bao = (w) => x(`document.querySelector('#bao').textContent`, w);
// ⌘C trong cửa sổ w; trả chữ pbcopy nhận, hay null khi không chép (kèm câu báo)
const chep = async (w, han = 4000) => { const n = soLan(); await goi({ to: 'c', mod: ['cmd'], w }); const t = Date.now(); while (Date.now() - t < han) { if (soLan() > n) { await ngu(60); return fs.readFileSync(PB, 'utf8'); } await ngu(50); } return null; };
const keo = async (w, c1, d1, c2, d2, them = {}) => { await key(w); const a = await o_(w, c1, d1), b = await o_(w, c2, d2); await goi({ keo: [a[0], a[1], b[0], b[1]], w, ...them }); await ngu(700); };
const nhieu = async (w, c, d, n) => { await key(w); const a = await o_(w, c, d); await goi({ nhieu: [a[0], a[1], n], w }); await ngu(1100); };
const GIU = process.env.CAU_SSH_GIU || '0', VN = 'Tiếng Việt: thử «dấu» ưỡ', RONG = 'A漢字B✅C', DAI = (n) => Array.from({ length: n }, (_, i) => 'abcdefghij'[i % 10]).join('');
const J = JSON.stringify;

const { spawnSync } = require('child_process');
const dem = (nhan) => { for (const [n, d, l] of [['Host', T + '/htm', 'jig'], ['Mac', T + '/tm', process.env.SOCK]]) { const r = spawnSync('/opt/homebrew/bin/tmux', ['-L', l, 'list-buffers'], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: d } }); console.log('     [' + nhan + '] bộ đệm ' + n + ': ' + (r.stdout || r.stderr).trim().slice(0, 300)); const p = spawnSync('/opt/homebrew/bin/tmux', ['-L', l, 'list-panes', '-a', '-F', '#{session_name} mode=#{pane_in_mode} mouse=#{mouse_any_flag} cmd=#{pane_current_command}'], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: d } }); console.log('     [' + nhan + '] pane ' + n + ': ' + (p.stdout || p.stderr).trim().replace(/\n/g, ' | ').slice(0, 300)); } };
async function bo(w, nhan) {
  const t = (s) => nhan + ': ' + s;
  await inRa(w, 'DONG-DAU chu o dong tren cung\n\nmot hai ba bon\n' + VN + '\n' + RONG + ' het\n/opt/app-1/conf.d/nginx.conf:42 loi\nhttps://jenkins.example.com/job/a-b_c/12/?x=1&y=2 xong\n');
  let i = await tim(w, 'mot hai');
  await x(`(()=>{window.__sk=[];for(const t of ['mousedown','mousemove','mouseup'])document.addEventListener(t,e=>window.__sk.push(t+'@'+Math.round(e.clientX)+','+Math.round(e.clientY)+' b'+e.buttons),true);return 1})()`, w);
  await keo(w, 4, i, 6, i); if (process.env.SOI) { dem('sau kéo'); console.log('     sự kiện: ' + J(await x(`window.__sk.slice(0,20)`, w)) + ' ô ' + J(await o_(w, 4, i))); }
  kiem(t('kéo một đoạn trong dòng'), (await chep(w)) === 'hai', J(docPb()) + ' ' + (await bao(w)));
  await keo(w, 6, i, 4, i); { const c = await chep(w); kiem(t('kéo ngược phải sang trái'), c === 'hai', J(c)); }
  await keo(w, 0, i + 1, VN.length - 1, i + 1); { const c = await chep(w); kiem(t('tiếng Việt có dấu nguyên vẹn'), c === VN, J(c)); }
  await keo(w, 0, i + 2, 8, i + 2); { const c = await chep(w); kiem(t('chữ CJK và emoji hai ô'), c === RONG || c === 'A漢字B✅C', J(c)); }
  { const d0 = await tim(w, 'DONG-DAU'); await keo(w, 9, d0, 11, d0); const c = await chep(w); kiem(t('dòng trên cùng màn: kéo không cuộn, chép đúng'), d0 === 0 && c === 'chu', d0 + ' ' + J(c)); }
  await keo(w, 4, i, 5, i + 1); { const c = await chep(w); kiem(t('nhiều dòng: giữ xuống dòng, không thêm khoảng trắng cuối dòng'), c === 'hai ba bon\n' + VN.slice(0, 6), J(c)); }
  await keo(w, 5, i + 1, 4, i); { const c = await chep(w); kiem(t('kéo ngược từ dưới lên'), c === 'hai ba bon\n' + VN.slice(0, 6), J(c)); }
  await nhieu(w, 5, i, 2); { const c = await chep(w); kiem(t('bấm đúp chọn một từ'), c === 'hai', J(c)); }
  await nhieu(w, 8, i + 3, 2); { const c = await chep(w); kiem(t('bấm đúp vào đường dẫn lấy cả đường dẫn (như Terminal.app)'), c === '/opt/app-1/conf.d/nginx.conf:42' || c === '/opt/app-1/conf.d/nginx.conf', J(c)); }
  await nhieu(w, 12, i + 4, 2); { const c = await chep(w); kiem(t('bấm đúp vào URL lấy cả URL'), c === 'https://jenkins.example.com/job/a-b_c/12/?x=1&y=2', J(c)); }
  await nhieu(w, 5, i, 3); { const c = await chep(w); kiem(t('bấm ba lần chọn cả dòng'), (c || '').replace(/\n$/, '') === 'mot hai ba bon', J(c)); }
  // dòng dài gập
  const n = await cot(w), dai = DAI(n + 40);
  await inRa(w, 'dau\n' + dai + '\ncuoi\n'); i = await tim(w, 'dau');
  await keo(w, 0, i + 1, 39, i + 2); { const c = await chep(w); kiem(t('dòng dài bị gập: chép liền, không chèn xuống dòng'), c === dai, c && `${c.length}/${dai.length} ${c.includes('\n')}`); }
  // vùng lớn
  const lon = Array.from({ length: 20 }, (_, j) => String(j).padStart(2, '0') + ' ' + DAI(60)).join('\n');
  await inRa(w, lon + '\n'); i = await tim(w, '00 '); await keo(w, 0, i, 62, i + 19); { const c = await chep(w); kiem(t('20 dòng: đủ từng chữ'), c === lon, c && c.length + '/' + lon.length); }
  // kéo vượt mép trên: cuộn vào lịch sử
  await go(w, 'clear; seq 1 400\n'); await ngu(900);
  { const d = await dong(w), m = d.findIndex((l) => l === '395'); await keo(w, 2, m, 0, -1, { cham: 1.2 }); const c = await chep(w); const l = (c || '').split('\n'); kiem(t('kéo vượt mép trên: cuộn tiếp, chép cả phần đã trôi'), l.at(-1) === '395' && l.length > m + 1 && l.every((v, j) => !j || +v === +l[j - 1] + 1), c && `${l.length} dòng ${l[0]}..${l.at(-1)}`); }
  await go(w, 'clear\n'); await ngu(400);
  // chưa chọn gì
  fs.rmSync(PB, { force: true });
  await go(w, 'sleep 3; echo CON-SONG\n'); await ngu(400); { const c = await chep(w, 1500); await ngu(2600); kiem(t('⌘C không gửi Ctrl+C: lệnh đang chạy không bị ngắt'), (await dong(w)).some((l) => l === 'CON-SONG'), J(c)); }
  // Option+kéo: xterm tự chọn, menu Copy chép; Jig không giữ phím
  await inRa(w, 'option keo chon\n'); i = await tim(w, 'option'); await keo(w, 0, i, 5.4, i, { mod: ['alt'] });
  kiem(t('Option+kéo: xterm có đúng vùng chọn'), (await x(`XT[${J(ten(w))}].term.getSelection()`, w)) === 'option', J(await x(`XT[${J(ten(w))}].term.getSelection()`, w)));
  { const n0 = soLan(), m0 = tin.length; await goi({ to: 'c', mod: ['cmd'], w }); await ngu(900); kiem(t('Option+kéo rồi ⌘C: để menu Copy của app chép, cầu không chép chữ cũ'), soLan() === n0 && !tin.slice(m0).some((o) => o.vao === 'cmd+c')); }
  await x(`XT[${J(ten(w))}].term.clearSelection()`, w);
  // chương trình nhận chuột (vim, htop, Claude Code): kéo tới chương trình; ⌘C không được lặng lẽ chép chữ chọn từ trước
  await inRa(w, 'chon truoc day\n'); i = await tim(w, 'chon truoc'); await keo(w, 0, i, 3, i); kiem(t('đối chứng: chọn trước khi mở chương trình nhận chuột'), (await chep(w)) === 'chon');
  await go(w, "printf '\\033[?1002h\\033[?1006h'; cat > /dev/null\n"); await ngu(700); if (process.env.SOI) { dem('chương trình giữ chuột'); const te = { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: T + '/htm' } }, tn = spawnSync('/opt/homebrew/bin/tmux', ['-L', 'jig', 'list-sessions', '-F', '#{session_name}'], te).stdout.trim().split('\n'); for (const z of tn) console.log('     cờ', z, J(spawnSync('/opt/homebrew/bin/tmux', ['-L', 'jig', 'display-message', '-p', '-t', '=' + z + ':', '#{mouse_any_flag}'], te))); } await keo(w, 0, i, 8, i);
  { const c = await chep(w, 2000); if (process.env.SOI) console.log('     chep-term: ' + J(await js(`const r=await fetch('/ssh/chep-term',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({host:'srv'})});return await r.text()`)) + ' tmux Mac: ' + spawnSync('/opt/homebrew/bin/tmux', ['-L', process.env.SOCK, 'list-windows', '-a', '-F', '#{session_name} #{window_id} #{window_active} #{@jig_host}'], { encoding: 'utf8' }).stdout); kiem(t('chương trình nhận chuột: ⌘C không chép lại chữ chọn từ trước'), c === null, J(c)); }
  kiem(t('chương trình nhận chuột: có câu chỉ cách chép'), w ? /handles the mouse itself/.test(await bao(w)) || GIU !== '1' : /handles the mouse itself/.test(await bao(w)) || GIU !== '1', await bao(w));
  await keo(w, 0, i, 8, i, { mod: ['alt'] }); kiem(t('chương trình nhận chuột: Option+kéo vẫn chọn được'), (await x(`XT[${J(ten(w))}].term.getSelection()`, w)).length > 0, J(await x(`XT[${J(ten(w))}].term.getSelection()`, w)));
  await x(`XT[${J(ten(w))}].term.clearSelection()`, w); await goi({ to: 'c', mod: ['ctrl'], w }); await ngu(300); await go(w, "printf '\\033[?1002l\\033[?1006l'; clear\n"); await ngu(400);
  // màn phụ (less, vim không nhận chuột)
  await go(w, `printf 'trong less 1\\ntrong less 2\\n' > ${T}/l.txt; clear; less ${T}/l.txt\n`); await ngu(900); i = await tim(w, 'trong less 1'); await keo(w, 6, i, 9, i); { const c = await chep(w); kiem(t('trong less (màn phụ)'), c === 'less', J(c)); } await go(w, 'q'); await ngu(400);
  // hai lần chọn liền nhau: lấy lần sau
  await inRa(w, 'lan-mot lan-hai\n'); i = await tim(w, 'lan-mot'); await keo(w, 0, i, 6, i); await keo(w, 8, i, 14, i); { const c = await chep(w); kiem(t('hai lần chọn liền: chép lần sau cùng'), c === 'lan-hai', J(c)); }
  // Chương trình giữ chuột tự chép: tmux load-buffer (Claude Code trong tmux) và OSC 52 (vim). Chỉ tới clipboard khi người dùng bấm ⌘C.
  for (const [ten_, lenh, chu] of [['tmux load-buffer như Claude Code', 'printf tu-chep-1 | tmux load-buffer -', 'tu-chep-1'], ['OSC 52 như vim', "printf '\\033]52;c;T1NDNTI=\\007'", 'OSC52']]) {
    if (GIU !== '1') break;
    const n0 = soLan(); await go(w, `clear; ${lenh}; printf '\\033[?1002h\\033[?1006h'; cat > /dev/null\n`); await ngu(1500);
    kiem(t(ten_ + ': chương trình không tự ghi được clipboard của Mac'), soLan() === n0);
    const c = await chep(w); kiem(t(ten_ + ': ⌘C lấy đúng chữ nó vừa chép'), c === chu, J(c) + ' ' + (await bao(w)));
    await goi({ to: 'c', mod: ['ctrl'], w }); await ngu(300); await go(w, "printf '\\033[?1002l\\033[?1006l'; clear\n"); await ngu(400);
  }
}
(async () => {
  lai = spawn(WK, ['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t)), { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, E2E_GOC: URL_ } });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } else tin.push(o); } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 15000, 'danh sách Host');
  await k(`w.moHost('srv')`); await doi(() => x(`!!(XT.srv&&XT.srv.mo)`), 20000, 'terminal nối'); await ngu(2500);
  console.log('tmux trên Host:', process.env.CAU_SSH_GIU || '0');
  await go('', "export PS1='$ '\n"); await ngu(400);
  await bo('', 'cửa sổ chính');
  // hai tab: chọn ở tab 1, sang tab 2 chọn, mỗi tab chép chữ của mình
  await x(`tabLam('moi')`); await doi(() => x(`PHIEN.srv.tabs.length===2&&PHIEN.srv.tabs[1].dang`), 10000, 'tab 2'); await ngu(2500);
  const [id1, id2] = await x(`PHIEN.srv.tabs.map(t=>t.id)`);
  await go('', "export PS1='$ '\n"); await inRa('', 'cua tab hai\n'); let i = await tim('', 'cua tab'); await keo('', 0, i, 10, i); { const c = await chep(''); kiem('tab 2: chép chữ của tab 2', c === 'cua tab hai', J(c)); }
  // Host thứ hai: không lấy chữ của Host kia
  await k(`w.moHost('srv2')`); await doi(() => x(`!!(XT.srv2&&XT.srv2.mo)`), 20000, 'srv2'); await ngu(2500); HOST[''] = 'srv2';
  { const c = await chep('', 2500); kiem('Host khác vừa mở: ⌘C không chép chữ chọn ở Host trước', c === null, J(c)); }
  await go('', "export PS1='$ '\n"); await inRa('', 'cua host hai\n'); i = await tim('', 'cua host'); await keo('', 0, i, 11, i); { const c = await chep(''); kiem('Host thứ hai: chép chữ của nó', c === 'cua host hai', J(c)); }
  // Cửa sổ phụ của tab 1, Host srv, trong khi cửa sổ chính đang ở Host srv2
  await js(`window.webkit.messageHandlers.jigCuaSo.postMessage({lam:'tach',host:'srv',tab:${J(id1)},ten:'t1'})`); const w1 = 'srv\n' + id1;
  await doi(() => x(`!!(XT.srv&&XT.srv.mo)`, w1), 20000, 'cửa sổ phụ nối'); await ngu(1500);
  await go(w1, "export PS1='$ '\n");
  await inRa(w1, 'cua cua so phu\n'); i = await tim(w1, 'cua cua'); await keo(w1, 0, i, 13, i);
  { const m0 = tin.length, c = await chep(w1); kiem('cửa sổ phụ, cửa sổ chính ở Host khác: chép đúng chữ của cửa sổ phụ', c === 'cua cua so phu', J(c) + ' ' + (await bao(w1))); kiem('cửa sổ phụ: ⌘C không lôi cửa sổ chính lên trước', !tin.slice(m0).some((o) => o.vao === 'cmd+c'), J(tin.slice(m0))); kiem('cửa sổ phụ: có câu xác nhận số ký tự', /Copied 14 characters/.test(await bao(w1)), await bao(w1)); }
  await js(`chuyen('jenkins')`); await keo(w1, 4, i, 6, i); { const c = await chep(w1); kiem('cửa sổ phụ, cửa sổ chính ở Jenkins: vẫn chép được', c === 'cua', J(c)); } await js(`chuyen('ssh')`);
  // cửa sổ chính ở tab 2 cùng Host, cửa sổ phụ tab 1
  await k(`w.moHost('srv')`); HOST[''] = 'srv'; await ngu(1500); await inRa('', 'chu cua chinh\n'); i = await tim('', 'chu cua'); await keo('', 0, i, 12, i);
  await inRa(w1, 'chu cua phu\n'); let i2 = await tim(w1, 'chu cua phu'); await keo(w1, 0, i2, 10, i2);
  { const c = await chep(w1); kiem('hai cửa sổ cùng Host: ⌘C ở cửa sổ phụ chép chữ của cửa sổ phụ', c === 'chu cua phu', J(c)); }
  await key(''); await x(`XT.srv.term.focus()`); { const c = await chep(''); kiem('hai cửa sổ cùng Host: ⌘C ở cửa sổ chính chép chữ của cửa sổ chính', c === 'chu cua chinh', J(c)); }
  await bo(w1, 'cửa sổ phụ');
  // cỡ chữ và phóng to (FR-125): toạ độ chọn vẫn đúng
  await k(`w.localStorage.setItem('jig-giao-dien','{"tco":18,"font":"Monaco"}');w.dispatchEvent(new w.Event('jig-gd'))`); await ngu(1200); await inRa('', 'co chu muoi tam\n'); i = await tim('', 'co chu'); await keo('', 3, i, 5, i); { const c = await chep(''); kiem('terminal Monaco 18: kéo chọn đúng ô', c === 'chu', J(c)); }
  await k(`w.localStorage.removeItem('jig-giao-dien')`);
  const env = fs.existsSync(PBSO) ? [...new Set(fs.readFileSync(PBSO, 'utf8').trim().split('\n'))] : []; kiem('pbcopy luôn chạy với LC_CTYPE=UTF-8', env.length === 1 && env[0] === 'UTF-8', J(env));
  kiem('chữ chép không nằm trong nhật ký của cầu', !['nk.log', 'tt.jsonl', 'cau.out'].some((f) => fs.existsSync(path.join(T, f)) && /cua cua so phu|chu cua chinh|lan-hai/.test(fs.readFileSync(path.join(T, f), 'utf8'))));
  console.log(hong ? `HONG ${hong}` : 'XANH'); lai.kill(); process.exit(hong ? 1 : 0);
})().catch((e) => { console.log('HONG AC-85 không chạy hết: ' + e.message); lai && lai.kill(); process.exit(1); });

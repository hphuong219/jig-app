// Lát B của lăng kính trinh-duyet (Shield vòng 1). Chạy trên Mac dưới tests/e2e_thu.sh, Chrome headless của Mac qua CDP 9222 (không launch),
// nhắm cầu thử E2E_URL (cổng 8711), Host thử "srv" (sshd loopback). Mỗi UNIT một hàm; in "ok  "/"HONG" từng phép kiểm, "KHONG-DO" khi không đo được.
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const URL_ = process.env.E2E_URL, H = process.env.E2E_HOST || 'srv', GOC = process.env.E2E_GOC, T = process.env.T, UNIT = process.env.UNIT, NS = 'trinh-duyet-hunter';
if (!URL_ || !T || /:8301/.test(URL_)) { console.log('KHONG-DO thiếu E2E_URL/T hoặc đang trỏ cầu thật'); process.exit(3); }
const THU = path.join(T, 'nha', `${NS}.${UNIT}`); fs.mkdirSync(THU, { recursive: true });
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${UNIT} ${ten} ${them}`.trimEnd()); if (!dung) hong++; return dung; };
const post = async (d, t) => (await fetch(URL_ + d.replace(/^\//, ''), { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: new URL(URL_).origin }, body: JSON.stringify(t) })).json();
const docTep = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const doi = async (f, ms = 15000, buoc = 150) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await ngu(buoc); } return null; };

// Sự kiện giả lập trên ô nhập thật của xterm (term.textarea của Terminal đang chọn), theo chuỗi sự kiện WebKit với Telex của macOS.
const GIA = `window.__gia={t:()=>XT[chon].term.textarea,
  kd(o){const t=this.t();const e=new KeyboardEvent('keydown',Object.assign({bubbles:true,cancelable:true,composed:true},o));for(const p of ['keyCode','which'])if(o[p]!==undefined)Object.defineProperty(e,p,{value:o[p]});t.dispatchEvent(e);return e},
  ku(o){const t=this.t();const e=new KeyboardEvent('keyup',Object.assign({bubbles:true,cancelable:true,composed:true},o));for(const p of ['keyCode','which'])if(o[p]!==undefined)Object.defineProperty(e,p,{value:o[p]});t.dispatchEvent(e);return e},
  bi(loai,data){const t=this.t();t.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,cancelable:true,composed:true,inputType:loai,data}))},
  ip(loai,data,moi,comp){const t=this.t();this.bi(loai,data);t.value=moi;t.dispatchEvent(new InputEvent('input',{bubbles:true,composed:true,inputType:loai,data,isComposing:!!comp}))},
  cp(loai,data){this.t().dispatchEvent(new CompositionEvent(loai,{data,bubbles:true,composed:true}))},
  thay(moi){this.kd({keyCode:229,which:229,key:'Process',code:''});this.ip('insertReplacementText',null,moi)},
  nghe(){if(!window.__nhan){window.__nhan=[];XT[chon].term.onData(d=>window.__nhan.push(d))}window.__nhan.length=0},
  doc(){return window.__nhan.join('')}};`;

async function moTrang(b, { ime = true, rong = 1280, cao = 800 } = {}) {
  const c = await b.newContext({ viewport: { width: rong, height: cao } });
  // Như app: tiêm terminal_ime.js và phim.js vào mọi frame. ime:false là đối chứng: chặn cả bản tiêm lẫn bản trang SSH tự nạp.
  for (const f of ime ? ['terminal_ime.js', 'phim.js'] : ['phim.js']) await c.addInitScript({ content: fs.readFileSync(path.join(GOC, 'app', f), 'utf8') });
  if (!ime) await c.route('**/ssh/terminal_ime.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  const p = await c.newPage(); const loi = [];
  p.on('pageerror', (e) => loi.push(e.message)); p.on('dialog', (d) => d.accept().catch(() => {}));
  // Chrome của Mac dùng chung với lát khác: giả lập focus cho trang này, kẻo phím gõ rơi vào trang của lát khác hay không vào đâu.
  const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); await p.bringToFront().catch(() => {});
  await p.goto(URL_ + '#ssh'); await p.waitForSelector('#ssh-khung iframe'); await ngu(1800);
  const fr = p.frames().find((x) => /\/ssh(\?|$|#)/.test(x.url()));
  if (!fr) throw new Error('không thấy khung /ssh');
  const k = p.frameLocator('#ssh-khung iframe');
  const moHost = async (h = H) => {
    await fr.evaluate((h) => moHost(h), h);
    const ok = await doi(() => fr.evaluate(() => { const x = typeof XT !== "undefined" && XT[chon]; if (!x) return false; const b = x.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true); return s.trim().length > 0; }).catch(() => false), 30000, 300);
    if (!ok) throw new Error('terminal không lên chữ nào');
    await ngu(1500); await fr.evaluate(GIA);
  };
  const man = () => fr.evaluate(() => { const b = XT[chon].term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
  const dongCo = () => fr.evaluate(() => { const b = XT[chon].term.buffer.active; return b.getLine(b.baseY + b.cursorY).translateToString(true); });
  const vaoTerm = async () => { await k.locator('#khung>.xt.hien .xterm-screen').click({ position: { x: 30, y: 30 } }); await fr.evaluate(() => XT[chon].term.focus()); await ngu(150); };
  const go = async (s, ms = 600) => { await p.keyboard.type(s); await ngu(ms); };
  const choChu = (s, ms = 8000) => doi(async () => (await man()).includes(s), ms);
  return { c, p, fr, k, loi, moHost, man, dongCo, vaoTerm, go, choChu };
}

const DO = {};

// ---------- Bộ gõ (AC-1, 2, 3, 4, 5, 23, 38). Chrome thật, xterm.js thật của trang SSH (đường pty), shell zsh UTF-8 của Host thử.
const ghiHost = async (x, tep, lam, nhay = '') => { // gõ printf '%s\n' <chữ do lam() đẩy vào> > tep, rồi đọc tệp trên Host
  try { fs.unlinkSync(tep); } catch {}
  await x.fr.evaluate(() => { __gia.t().value = ''; }); await x.go(`printf '%s\\n' ${nhay}`, 250);
  await x.fr.evaluate(() => { __gia.t().value = ''; __gia.nghe(); });
  await lam(); await ngu(250);
  const nhan = await x.fr.evaluate(() => __gia.doc());
  await x.go(`${nhay} > ${tep}\n`, 300);
  const t = await doi(() => { const v = docTep(tep); return v === null ? null : { v }; }, 4000);
  return { tep: t ? t.v.replace(/\n$/, '') : null, nhan };
};
const TU = [['việt', ['v', 'vi', 'vie', 'viê', 'viêt', 'việt']], ['đường', ['d', 'đ', 'đu', 'đư', 'đưo', 'đươ', 'đươn', 'đương', 'đường']], ['người', ['n', 'ng', 'ngu', 'ngư', 'ngưo', 'ngươ', 'ngươi', 'người']], ['toán', ['t', 'to', 'toa', 'toan', 'toán']], ['hoà', ['h', 'ho', 'hoa', 'hoà']]];
const goThay = (x, chuoi) => x.fr.evaluate(async (c) => { for (const v of c) { __gia.thay(v); await new Promise((r) => setTimeout(r, 15)); } }, chuoi);
DO['AC-1'] = async ({ mo }) => {
  let x = await mo(); await x.moHost(); await x.vaoTerm();
  for (const [dung, chuoi] of TU) { const r = await ghiHost(x, path.join(THU, 'a1.txt'), () => goThay(x, chuoi)); kiem(`Telex thay chữ ra đúng "${dung}" trong tệp trên Host`, r.tep === dung, JSON.stringify(r)); }
  const r = await ghiHost(x, path.join(THU, 'a1.txt'), async () => { await goThay(x, ['v', 'vi', 'vie', 'viê', 'viêt', 'việt']); await x.fr.evaluate(() => { __gia.kd({ keyCode: 229, which: 229, key: ' ', code: 'Space' }); __gia.ip('insertText', ' ', 'việt '); }); await goThay(x, ['việt n', 'việt na', 'việt nam']); }, "'");
  kiem('hai từ trong cùng ngữ cảnh ô nhập: phần đầu không gửi lại', r.tep === 'việt nam', JSON.stringify(r));
  await x.c.close();
  x = await mo({ ime: false }); await x.moHost(); await x.vaoTerm(); let sai = 0;
  for (const [dung, chuoi] of TU) { const r2 = await ghiHost(x, path.join(THU, 'a1.txt'), () => goThay(x, chuoi)); if (r2.tep !== dung) sai++; await x.p.keyboard.press('Control+KeyU'); }
  kiem('đối chứng: chặn terminal_ime.js thì chữ sai, phép đo có răng', sai > 0, `sai ${sai}/${TU.length}`);
};
DO['AC-2'] = async ({ mo }) => {
  const x = await mo(); await x.moHost(); await x.vaoTerm();
  const doc = () => x.fr.evaluate(() => __gia.doc());
  await x.fr.evaluate(() => __gia.nghe()); const chu = 'trinhduyet hunter ABC 123 ~!@';
  await x.go(chu, 300); let d = await doc(); kiem('phím thường tới terminal đúng một lần', d === chu, JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200); await x.fr.evaluate(() => __gia.nghe());
  for (const c of 'tiếng việt') { await x.p.keyboard.insertText(c); await ngu(20); }
  await ngu(300); d = await doc(); kiem('insertText không kèm keydown tới đúng một lần', d === 'tiếng việt', JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200); await x.fr.evaluate(() => __gia.nghe());
  const cdp = await x.c.newCDPSession(x.p);
  await cdp.send('Input.imeSetComposition', { text: 'ệ', selectionStart: 1, selectionEnd: 1 }); await ngu(60); await cdp.send('Input.insertText', { text: 'ệ' }); await ngu(300);
  d = await doc(); kiem('tổ hợp bộ gõ của Chrome (imeSetComposition rồi insertText) tới đúng một lần', d === 'ệ', JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200); await x.fr.evaluate(() => { __gia.t().value = ''; __gia.nghe(); });
  await x.fr.evaluate(() => { __gia.kd({ keyCode: 229, which: 229, key: 'a', code: 'KeyA' }); __gia.ip('insertText', 'a', 'a'); }); await ngu(50); await x.go('bcd', 300);
  d = await doc(); kiem('insertText sau phím 229 rồi phím thường: không gửi đôi, không mất', d === 'abcd', JSON.stringify(d));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  const r = await ghiHost(x, path.join(THU, 'a2.txt'), () => x.go('x'.repeat(40) + 'y', 300));
  kiem('gõ nhanh 41 ký tự: Host nhận đúng, không lặp không mất', r.tep === 'x'.repeat(40) + 'y', JSON.stringify(r.tep));
};
DO['AC-3'] = async ({ mo }) => {
  const dem = (x) => x.fr.evaluate(async () => { const t = __gia.t(); window.__toi = 0; if (!window.__coNghe) { window.__coNghe = 1; t.addEventListener('keydown', () => { window.__toi++; }); } t.value = 'e'; __gia.nghe();
    __gia.kd({ keyCode: 229, which: 229, key: 'e', code: 'KeyE' }); __gia.bi('insertText', 'ê'); t.value = 'ê'; await new Promise((r) => setTimeout(r, 150)); return { nhan: __gia.doc(), toi: window.__toi }; });
  let x = await mo(); await x.moHost(); await x.vaoTerm();
  const a = await dem(x);
  kiem('keydown 229 không tới trình nghe của ô nhập xterm', a.toi === 0, JSON.stringify(a));
  kiem('xterm không gửi lại ô nhập khi độ dài không đổi (e -> ê)', a.nhan === '', JSON.stringify(a));
  await x.p.keyboard.press('Control+KeyU'); await x.c.close();
  x = await mo({ ime: false }); await x.moHost(); await x.vaoTerm();
  const c = await dem(x);
  kiem('đối chứng: chặn terminal_ime.js thì keydown 229 tới xterm, phép đo có răng', c.toi === 1, JSON.stringify(c));
  await x.p.keyboard.press('Control+KeyU');
};
DO['AC-4'] = async ({ mo }) => {
  const x = await mo(); await x.moHost(); await x.vaoTerm();
  const DK = ['Backspace', 'Delete', 'Enter', 'Escape', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'F1', 'Control+KeyC', 'Control+KeyA', 'Control+KeyL', 'Control+KeyE'];
  for (const k of DK) { await x.fr.evaluate(() => { __gia.t().value = 'abc'; }); await x.p.keyboard.press(k); await ngu(60); const v = await x.fr.evaluate(() => __gia.t().value); kiem(`${k} xoá ngữ cảnh ô nhập`, v === '', JSON.stringify(v)); }
  await x.p.keyboard.press('Control+KeyC'); await ngu(300);
  for (const k of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock']) { await x.fr.evaluate(() => { __gia.t().value = 'abc'; }); await x.p.keyboard.down(k); await ngu(40); const v = await x.fr.evaluate(() => __gia.t().value); await x.p.keyboard.up(k); kiem(`${k} (phím bổ trợ) giữ ngữ cảnh`, v === 'abc', JSON.stringify(v)); }
  await x.p.keyboard.press('Control+KeyU'); await ngu(200);
  // Falsifier: sau Backspace Telex không được sửa theo chữ đã xoá.
  const r = await ghiHost(x, path.join(THU, 'a4.txt'), async () => {
    await x.go('xy', 120); await x.fr.evaluate(() => { __gia.t().value = ''; for (const v of ['v', 'vi', 'vie']) __gia.thay(v); }); await ngu(120);
    await x.p.keyboard.press('Backspace'); await ngu(150);
    const sau = await x.fr.evaluate(() => __gia.t().value); kiem('sau Backspace ô nhập trống, Telex không còn thấy chữ đã xoá', sau === '', JSON.stringify(sau));
    await x.fr.evaluate(() => { __gia.thay('e'); __gia.thay('ê'); }); });
  kiem('Telex sau Backspace sửa trên chữ mới: Host nhận xyviê', r.tep === 'xyviê', JSON.stringify(r));
  await x.fr.evaluate(() => { __gia.t().value = ''; for (const v of ['a', 'ab', 'abc']) __gia.thay(v); __gia.nghe(); __gia.kd({ keyCode: 229, which: 229, key: 'Backspace', code: 'Backspace' }); __gia.ip('deleteContentBackward', null, 'ab'); }); await ngu(150);
  let n = await x.fr.evaluate(() => __gia.doc()); kiem('Backspace qua bộ gõ gửi đúng một lần xoá', n === '\x7f', JSON.stringify(n));
  await x.p.keyboard.press('Control+KeyU'); await ngu(100); await x.fr.evaluate(() => { __gia.t().value = ''; __gia.nghe(); });
  await x.p.keyboard.press('Backspace'); await ngu(150); n = await x.fr.evaluate(() => __gia.doc()); kiem('Backspace thật gửi đúng một lần xoá', n === '\x7f', JSON.stringify(n));
};
const themHost = (...ten) => { const cfg = path.join(T, 'cfg'), s = fs.readFileSync(cfg, 'utf8'), khoi = s.split(/^Host /m).find((b) => b.startsWith('srv\n')); for (const t of ten) if (!new RegExp(`^Host ${t.replace(/\./g, '\\.')}$`, 'm').test(s)) fs.appendFileSync(cfg, 'Host ' + khoi.replace(/^srv\n/, t + '\n')); };
const bamHost = async (x, h) => { await x.p.click('#hp-nut'); await x.p.waitForSelector(`#hp-menu .ssh-may[data-h="${h}"]`, { timeout: 5000 }); await x.p.click(`#hp-menu .ssh-may[data-h="${h}"]`); };
const chuCua = (x, h) => x.fr.evaluate((h) => { const b = XT[h].term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; }, h);
const ae = (x) => x.fr.evaluate(() => { const a = document.activeElement; return (a && a.className) + '|' + document.hasFocus(); });
DO['AC-5'] = async ({ mo }) => {
  themHost('srv2');
  const x = await mo(); await x.moHost('srv'); await x.moHost('srv2');
  for (let i = 0; i < 3; i++) for (const h of ['srv', 'srv2']) {
    await bamHost(x, h); const dau = `Q${i}${h}X`; await x.p.keyboard.type(`echo ${dau}\n`); await ngu(800);
    kiem(`bấm Host ${h} ở bộ chọn Host (lần ${i}) rồi gõ ngay: chữ tới terminal ${h}, đủ chữ đầu`, (await chuCua(x, h)).includes(`\n${dau}\n`), await ae(x));
    kiem(`sau khi bấm ${h}: focus ở ô nhập xterm của ${h}`, await x.fr.evaluate((h) => document.activeElement === XT[h].term.textarea, h), await ae(x));
  }
  // Đường pty: khung terminal là .xt trong trang SSH, shell luôn trao focus kèm lệnh (moHost, lenhSsh('focus')); iframe.focus() trần đo ở đường ttyd (AC-5-ttyd).
};
DO['AC-50'] = async ({ mo }) => {
  themHost('srv2');
  const x = await mo(); await x.moHost('srv2'); await x.moHost('srv');
  for (let i = 0; i < 6; i++) {
    // Đặt focus vào khung SSH (iframe là activeElement của trang ngoài) nhưng không ở ô nhập: đúng ca falsifier, focus() không làm gì.
    if (i % 2) await x.fr.evaluate(() => document.activeElement.blur()); else await x.k.locator('#khung').evaluate((n) => { n.tabIndex = -1; n.focus(); });
    await ngu(100);
    await bamHost(x, 'srv'); const dau = `R${i}SRVX`; await x.p.keyboard.type(`echo ${dau}\n`); await ngu(800);
    kiem(`bấm lại Host đang chọn (srv, lần ${i}) rồi gõ ngay: chữ tới terminal srv`, (await chuCua(x, 'srv')).includes(`\n${dau}\n`), await ae(x));
  }
  kiem('srv2 không nhận chữ gõ cho srv', !/R\dSRVX/.test(await chuCua(x, 'srv2')));
};
DO['AC-23'] = async ({ mo }) => {
  const goHoa = (x, chu) => async () => { await x.p.keyboard.down('Shift'); await ngu(20); let v = ''; for (const c of chu) { v += c; await x.fr.evaluate(([c1, v1]) => { __gia.kd({ keyCode: 229, which: 229, key: c1, code: 'KeyA', shiftKey: true }); __gia.ip('insertText', c1, v1); }, [c, v]); await ngu(15); } await x.p.keyboard.up('Shift'); await ngu(120); };
  let x = await mo(); await x.moHost(); await x.vaoTerm();
  let r = await ghiHost(x, path.join(THU, 'a23.txt'), goHoa(x, 'ABCĐ'));
  kiem('giữ Shift gõ qua bộ gõ: terminal nhận đúng một lần', r.nhan === 'ABCĐ', JSON.stringify(r.nhan));
  kiem('Host nhận đúng ABCĐ', r.tep === 'ABCĐ', JSON.stringify(r.tep));
  r = await ghiHost(x, path.join(THU, 'a23.txt'), async () => { await goHoa(x, 'H')(); await x.go('ello', 200); });
  kiem('chữ đầu qua bộ gõ khi giữ Shift, sau đó phím thường: Hello, không gửi đôi', r.tep === 'Hello' && r.nhan === 'Hello', JSON.stringify(r));
  await x.fr.evaluate(() => { __gia.t().value = ''; __gia.nghe(); }); await x.p.keyboard.press('Shift+KeyQ'); await ngu(200);
  const q = await x.fr.evaluate(() => __gia.doc()); kiem('Shift+chữ qua phím thường đúng một lần', q === 'Q', JSON.stringify(q));
  await x.p.keyboard.press('Control+KeyU'); await ngu(200); await x.c.close();
  x = await mo({ ime: false }); await x.moHost(); await x.vaoTerm();
  await x.fr.evaluate(() => { __gia.t().value = ''; __gia.nghe(); }); await goHoa(x, 'ABC')(); const d = await x.fr.evaluate(() => __gia.doc());
  console.log(`  tham khảo: chặn terminal_ime.js trên Chrome thì nhận ${JSON.stringify(d)} (lỗi gốc chỉ có ở WebKit, Chrome không tái hiện)`);
  await x.p.keyboard.press('Control+KeyU');
};
DO['AC-38'] = async ({ mo }) => {
  const soan = (x, ds, ket, giua) => x.fr.evaluate(async ([ds, ket, giua]) => { const out = []; __gia.cp('compositionstart', '');
    for (let i = 0; i < ds.length; i++) { const d = ds[i]; __gia.cp('compositionupdate', d); __gia.ip('insertCompositionText', d, d, true); __gia.kd({ keyCode: 229, which: 229, key: 'x', isComposing: true }); await new Promise((r) => setTimeout(r, 20)); out.push(__gia.doc());
      if (giua && i === giua) { __gia.kd({ key: 'Meta', code: 'MetaLeft', keyCode: 91, which: 91, metaKey: true, isComposing: true }); __gia.ku({ key: 'Meta', code: 'MetaLeft', keyCode: 91, which: 91 }); } }
    // Kết thúc như log WebKit thật (tests/telex-that.log): deleteCompositionText, insertFromComposition, compositionend. Huỷ: xoá rồi compositionend rỗng.
    __gia.ip('deleteCompositionText', null, '', true); if (ket) __gia.ip('insertFromComposition', ket, ket, true); else __gia.cp('compositionupdate', ''); __gia.cp('compositionend', ket); await new Promise((r) => setTimeout(r, 60)); out.push(__gia.doc()); return out; }, [ds, ket, giua || 0]);
  let x = await mo(); await x.moHost(); await x.vaoTerm(); let tung;
  let r = await ghiHost(x, path.join(THU, 'a38.txt'), async () => { tung = await soan(x, ['H', 'He', 'Hel', 'Hell', 'Hello'], 'Hello'); });
  kiem('chữ tạm ra terminal ngay từng chữ (sau mỗi compositionupdate terminal đã có chữ đó)', tung[0].length > 0 && tung[2].length > 0, JSON.stringify(tung));
  kiem('kết thúc composition: Host nhận Hello đúng một lần', r.tep === 'Hello', JSON.stringify(r));
  r = await ghiHost(x, path.join(THU, 'a38.txt'), async () => { tung = await soan(x, ['t', 'ti', 'tie', 'tiê', 'tiên', 'tiếng'], 'tiếng', 2); });
  kiem('bấm Cmd giữa từ: cả từ không gửi hai lần, Host nhận tiếng', r.tep === 'tiếng', JSON.stringify(r));
  r = await ghiHost(x, path.join(THU, 'a38.txt'), async () => { await x.go('ok', 100); tung = await soan(x, ['a', 'ab'], ''); });
  kiem('huỷ composition: chữ tạm xoá sạch, Host chỉ còn chữ trước đó', r.tep === 'ok', JSON.stringify(r));
  await x.c.close();
  x = await mo({ ime: false }); await x.moHost(); await x.vaoTerm();
  await x.fr.evaluate(() => { __gia.t().value = ''; __gia.nghe(); }); tung = await soan(x, ['H', 'He', 'Hel'], 'Hel');
  kiem('đối chứng: chặn terminal_ime.js thì chữ tạm không ra ngay, phép đo có răng', tung[0] === '', JSON.stringify(tung));
  await x.p.keyboard.press('Control+KeyU');
};

// ---------- Cầu và Host qua HTTP thật (AD-1, AC-9, AC-18, AC-52, AC-54)
const sh = (c, han = 20000) => execFileSync('/bin/bash', ['-c', c], { encoding: 'utf8', timeout: han, env: { ...process.env, TMUX_TMPDIR: path.join(T, 'tm') } });
const cayTien = () => { // mọi tiến trình con cháu của cầu thử (khoi.sh chạy python3 <src>/devops_cau.py)
  const ps = sh('ps -axo pid=,ppid=,command=').split('\n').map((d) => d.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map((m) => ({ pid: +m[1], ppid: +m[2], cmd: m[3] }));
  const goc = ps.filter((x) => x.cmd.includes(path.join(GOC, 'devops_cau.py'))).map((x) => x.pid); const co = new Set(goc);
  for (let doi = true; doi;) { doi = false; for (const x of ps) if (!co.has(x.pid) && co.has(x.ppid)) { co.add(x.pid); doi = true; } }
  return { goc, tat: [...co], ps };
};
DO['AD-1'] = async () => {
  const co = (process.env.CAU_TERM || 'pty') || 'pty';
  const r = await post('/ssh/mo', { host: H }); await ngu(4000);
  // Mở thêm một tab terminal để chắc có đủ tiến trình con (ttyd ở đường ttyd, PTY ở đường pty)
  const c = cayTien(); kiem('tìm được tiến trình cầu thử', c.goc.length > 0, JSON.stringify(c.goc));
  const nghe = sh(`/usr/sbin/lsof -nP -a -p ${c.tat.join(',')} -iTCP -sTCP:LISTEN -Fn 2>/dev/null || true`).split('\n').filter((d) => d.startsWith('n')).map((d) => d.slice(1));
  const udp = sh(`/usr/sbin/lsof -nP -a -p ${c.tat.join(',')} -iUDP -Fn 2>/dev/null || true`).split('\n').filter((d) => d.startsWith('n')).map((d) => d.slice(1));
  console.log(`  [${co}] mở Host: ${JSON.stringify(r).slice(0, 120)}; ${c.tat.length} tiến trình; nghe TCP: ${JSON.stringify(nghe)}; UDP: ${JSON.stringify(udp)}`);
  const cong = new URL(URL_).port;
  kiem(`[${co}] cầu thử nghe cổng ${cong} (phép đo thấy được socket nghe)`, nghe.some((n) => n.endsWith(':' + cong)), JSON.stringify(nghe));
  if (co === 'ttyd') kiem('[ttyd] có tiến trình ttyd con của cầu và nó có socket nghe', c.ps.some((x) => c.tat.includes(x.pid) && /ttyd/.test(x.cmd)) && nghe.length >= 2, JSON.stringify(nghe));
  const ngoai = nghe.concat(udp).filter((n) => !/^(127\.0\.0\.1|\[::1\]|localhost):\d+/.test(n.split('->')[0]));
  kiem(`[${co}] mọi socket nghe của cầu và tiến trình con chỉ ở loopback`, ngoai.length === 0, JSON.stringify(ngoai));
  await post('/ssh/tat', { host: H });
};
// Làm chậm lệnh chép của script lưu trên Host (chỉ khi cờ bật, chỉ lệnh có cksum) để cắt ssh đúng lúc đang chép đè tệp.
const CHAM = path.join(T, 'cham'), CO_CHAM = path.join(T, 'cham.on');
const batCham = () => {
  fs.mkdirSync(CHAM, { recursive: true });
  fs.writeFileSync(path.join(CHAM, 'cat'), `#!/bin/sh\nif [ $# -ge 1 ] && [ -f "$1" ] && [ -f ${CO_CHAM} ]; then exec /usr/bin/perl -e 'open(F,"<",$ARGV[0]) or exit 1; binmode F; binmode STDOUT; $|=1; while(read(F,$b,32768)){print $b; select(undef,undef,undef,0.05)}' "$1"; fi\nexec /bin/cat "$@"\n`); fs.chmodSync(path.join(CHAM, 'cat'), 0o755);
  const w = path.join(T, 'ssh'); if (!fs.existsSync(w + '.goc')) fs.copyFileSync(w, w + '.goc');
  fs.writeFileSync(w, `#!/bin/bash\nif [ -f ${CO_CHAM} ] && [[ "\${@: -1}" == *cksum* ]]; then a=("$@"); n=\${#a[@]}; a[$((n-1))]="PATH=${CHAM}:\\$PATH; \${a[$((n-1))]}"; exec /usr/bin/ssh -F ${path.join(T, 'cfg')} "\${a[@]}"; fi\nexec /usr/bin/ssh -F ${path.join(T, 'cfg')} "$@"\n`);
  fs.writeFileSync(CO_CHAM, '1');
};
const tatCham = () => { try { fs.unlinkSync(CO_CHAM); } catch {} };
// Theo dõi tệp: đổi cỡ (đang chép đè) thì giết mọi phiên sshd thử (đứt ssh thật) và gửi HUP, TERM cho shell và lệnh chép trên Host.
const catKhiGhi = (tep, cu) => new Promise((ok) => {
  const sshd = fs.readFileSync(path.join(T, 'sshd.pid'), 'utf8').trim(); const t0 = Date.now();
  const v = setInterval(() => { let n; try { n = fs.statSync(tep).size; } catch { return; }
    if (n !== cu || Date.now() - t0 > 20000) { clearInterval(v);
      const cham = sh(`pgrep -f '${CHAM}/cat|perl -e open' || true`).split('\n').filter(Boolean);
      const cha = cham.map((p) => sh(`ps -o ppid= -p ${p} || true`).trim()).filter(Boolean);
      // Mọi tiến trình sshd dưới sshd thử (sshd-session của từng kết nối, kể cả master): KILL là đứt TCP thật, như rớt mạng.
      const ps = sh('ps -axo pid=,ppid=,comm=').split('\n').map((d) => d.trim().split(/\s+/)).filter((x) => x.length >= 3); const con = new Set([+sshd]);
      for (let them = true; them;) { them = false; for (const [a, b] of ps) if (!con.has(+a) && con.has(+b)) { con.add(+a); them = true; } }
      const giet = ps.filter(([a, , c]) => con.has(+a) && +a !== +sshd && /sshd/.test(c)).map(([a]) => a);
      sh(`kill -KILL ${giet.join(' ') || 0} 2>/dev/null; for p in ${cham.concat(cha).join(' ')}; do kill -HUP $p; kill -TERM $p; done 2>/dev/null; true`);
      ok({ luc: n, cat: Date.now() - t0 <= 20000, tien: cham.length, giet: giet.length }); } }, 5);
});
const ck = (b) => sh(`cksum < '${b}'`).trim();
const dem = (t) => fs.readFileSync(t);
const moPhien = async () => { const r = await post('/ssh/mo', { host: H }); if (!r.ok) throw new Error('không mở được Phiên: ' + JSON.stringify(r)); await ngu(2500); };
// Sau khi đứt: bấm Reconnect như người dùng (/ssh/noi-lai) rồi chờ tới khi đọc được tệp qua kết nối mới.
const noiLai = async (tep) => { await post('/ssh/noi-lai', { host: H }).catch(() => {}); const r = await doi(async () => { const x = await post('/ssh/tep', { host: H, duong: tep }); return x.ban ? x : null; }, 30000, 1000); if (!r) throw new Error('nối lại không xong'); return r; };
DO['AC-18'] = async () => {
  await moPhien(); batCham(); const tep = path.join(THU, 'a.conf');
  const CU = 'dong cu\n'.repeat(120000), MOI = 'noi dung moi\n'.repeat(75000); // ~960 KB, 975 KB: dưới trần 1 MB
  for (let i = 0; i < 3; i++) {
    fs.writeFileSync(tep, CU); fs.chmodSync(tep, 0o640);
    const r0 = await noiLai(tep);
    const tam0 = new Set(sh('ls /tmp | grep "^tmp\\." || true').split('\n'));
    const q = catKhiGhi(tep, CU.length); const r = await post('/ssh/luu', { host: H, duong: tep, chu: MOI + i, ban: r0.ban }); const c = await q;
    await doi(() => !sh(`pgrep -f 'perl -e open' || true`).trim(), 20000, 200); await ngu(500);
    const sau = dem(tep).toString(); const moi = sau === MOI + i, cu = sau === CU;
    console.log(`  lần ${i}: cắt lúc tệp ${c.luc} B (giết ${c.giet} sshd, lệnh chép chậm thấy ${c.tien}); cầu trả ${JSON.stringify(r).slice(0, 140)}; sau: ${sau.length} B`);
    kiem(`lần ${i}: đã cắt ssh đúng lúc đang chép (điều kiện đo: tệp đang bị chép đè, có sshd bị giết, cầu không nhận được kết quả ok)`, c.cat && c.luc < (MOI + i).length && c.giet > 0 && c.tien > 0 && !r.ok, JSON.stringify(c) + JSON.stringify(r).slice(0, 100));
    kiem(`lần ${i}: tệp nguyên vẹn sau khi đứt ssh và HUP/TERM: đủ bản mới hoặc nguyên bản cũ, không cụt`, moi || cu, `cỡ ${sau.length}`);
    kiem(`lần ${i}: giữ quyền 640`, (fs.statSync(tep).mode & 0o777) === 0o640, (fs.statSync(tep).mode & 0o777).toString(8));
    const tam1 = sh('ls /tmp | grep "^tmp\\." || true').split('\n').filter((x) => x && !tam0.has(x)).filter((x) => { try { const n = fs.statSync('/tmp/' + x).size; return n === CU.length || n === (MOI + i).length; } catch { return false; } });
    kiem(`lần ${i}: không để lại tệp tạm của lần chép`, tam1.length === 0, JSON.stringify(tam1));
  }
  tatCham();
};
DO['AC-9'] = async () => {
  await moPhien(); batCham(); const tep = path.join(THU, 'b.conf'); const ban = (s) => sh(`printf %s '${''}' >/dev/null; cksum < '${tep}'`).trim();
  const goc = 'goc\n'.repeat(200000); fs.writeFileSync(tep, goc);
  const r0 = await post('/ssh/tep', { host: H, duong: tep }); if (!r0.ban) throw new Error('không đọc được tệp');
  const mat = async (chu, b) => { for (let i = 0; i < 3; i++) { const q = catKhiGhi(tep, fs.statSync(tep).size); const r = await post('/ssh/luu', { host: H, duong: tep, chu, ban: b }); const c = await q; await doi(() => !sh(`pgrep -f 'perl -e open' || true`).trim(), 20000, 200); await ngu(400);
    await noiLai(tep); if (c.cat && c.giet > 0 && dem(tep).toString() === chu && !r.ok) return r; } throw new Error('không cắt kịp phản hồi sau 3 lần'); };
  const A = 'ban mot\n'.repeat(130000), B = 'ban hai\n'.repeat(130000), C2 = 'ban ba\n'.repeat(140000), D = 'ban bon\n'.repeat(130000), E = 'ban nam\n'.repeat(130000);
  let r = await mat(A, r0.ban);
  kiem('ghi xong mà mất phản hồi: cầu báo lỗi kết nối, không báo xung đột', !!r.loi && !r.doi, JSON.stringify(r).slice(0, 160));
  r = await post('/ssh/luu', { host: H, duong: tep, chu: A, ban: r0.ban });
  kiem('lưu lại đúng bản đã ghi (bản cũ trong tay vẫn là bản trước) không báo xung đột', r.ok === true, JSON.stringify(r).slice(0, 160));
  const bA = r.ban; r = await mat(B, bA);
  r = await post('/ssh/luu', { host: H, duong: tep, chu: C2, ban: bA });
  kiem('mất phản hồi rồi sửa tiếp, lưu với bản cũ trong tay: không báo xung đột, Host có bản mới nhất', r.ok === true && dem(tep).toString() === C2, JSON.stringify(r).slice(0, 160));
  const bC = r.ban; r = await mat(D, bC);
  fs.appendFileSync(tep, '#nguoi-khac\n'); await ngu(200);
  r = await post('/ssh/luu', { host: H, duong: tep, chu: E, ban: bC });
  kiem('đối chứng: mất phản hồi rồi người khác sửa trên Host thì vẫn báo xung đột', r.doi === true, JSON.stringify(r).slice(0, 160));
  kiem('chữ của người khác không bị ghi đè', dem(tep).toString().endsWith('#nguoi-khac\n'));
  tatCham();
};
DO['AC-52'] = async ({ mo }) => {
  themHost('a.b', 'a-b'); const TM = '/opt/homebrew/bin/tmux', S = process.env.SOCK;
  const phien = () => sh(`${TM} -L ${S} list-sessions -F '#{session_name}' 2>/dev/null || true`).split('\n').filter(Boolean);
  const hex = 'webx-' + Buffer.from('a.b').toString('hex');
  // Phiên của bản cũ: tên web-a-b (khuôn cũ không phân biệt a.b với a-b), lệnh mở phiên nhắc a.b
  // Lệnh giữ khuôn lệnh terminal thật của app (ssh ... <host> ... ở giữa, một chuỗi argv như terminal.py/pty.py truyền cho tmux) nhưng không nối đi đâu.
  sh(`${TM} -L ${S} new-session -d -s web-a-b -x 120 -y 30 "/bin/sh -c 'echo JIG-PHIEN-CU-AB; exec /bin/sh -i' ssh -tt a.b -o ServerAliveInterval=15"`); await ngu(500);
  kiem('điều kiện đo: có Phiên kiểu cũ web-a-b', phien().includes('web-a-b'), JSON.stringify(phien()));
  const tt = await (await fetch(URL_ + 'ssh/trang-thai')).json().catch(() => ({})); await ngu(500);
  let ds = phien(); console.log('  sau trạng thái:', JSON.stringify(ds), 'giu=', JSON.stringify(tt.giu));
  kiem('Phiên cũ của a.b được đổi về tên mới của a.b, a-b không giữ nó', ds.includes(hex) && !ds.includes('web-a-b'), JSON.stringify(ds));
  kiem('Phiên cũ hiện là còn giữ cho a.b', (tt.giu || []).includes('a.b'), JSON.stringify(tt.giu));
  const x = await mo(); await x.moHost('a-b'); await x.moHost('a.b');
  ds = phien(); kiem('a.b và a-b là hai Phiên tmux khác nhau', ds.includes(hex) && ds.includes('web-a-b') && hex !== 'web-a-b', JSON.stringify(ds));
  const cap = (n) => sh(`${TM} -L ${S} capture-pane -p -S -200 -t '=${n}:' 2>/dev/null || true`);
  kiem('a.b nối lại đúng Phiên cũ của nó (còn dấu JIG-PHIEN-CU-AB)', cap(hex).includes('JIG-PHIEN-CU-AB'), cap(hex).slice(0, 200));
  kiem('a-b không nhận nhầm Phiên cũ của a.b', !cap('web-a-b').includes('JIG-PHIEN-CU-AB'));
  await x.vaoTerm(); await x.go('echo CHI-CUA-AB-$((7*6))\n', 1200);
  kiem('chữ gõ ở a.b chỉ ra Phiên của a.b', cap(hex).includes('CHI-CUA-AB-42') && !cap('web-a-b').includes('CHI-CUA-AB'), '');
  for (const h of ['a.b', 'a-b']) await post('/ssh/tat', { host: h });
};
DO['AC-54'] = async () => {
  const g = fs.realpathSync(THU), ngoai = `${g}/ngoai`, trang = `${g}/du an/trang`, chung = `${g}/du an/chung`;
  for (const d of [ngoai, `${trang}/con`, chung]) fs.mkdirSync(d, { recursive: true });
  const w = (f, c) => fs.writeFileSync(f, c);
  w(`${ngoai}/id_gia`, 'KHOA-GIA-NS'); w(`${ngoai}/that.css`, 'NGOAI-CSS'); w(`${trang}/.env`, 'ENV-GIA'); w(`${trang}/thuong.css`, 'ok-thuong'); w(`${trang}/con/c.css`, 'ok-con'); w(`${chung}/s.css`, 'ok-chung'); w(`${trang}/a.html`, '<link rel=stylesheet href=thuong.css><p>x');
  for (const [dich, ten] of [['../../ngoai/id_gia', 'khoa.css'], ['../../ngoai/that.css', 'ngoai.css'], ['.env', 'env.css'], ['thuong.css', 'trong.css'], ['../../ngoai', 'thumuc'], [`${ngoai}/id_gia`, 'tuyet.css']]) fs.symlinkSync(dich, `${trang}/${ten}`);
  fs.symlinkSync(`${ngoai}/id_gia`, `${trang}/anh.png`);
  const ds = ['thuong.css', 'con/c.css', '../chung/s.css', 'trong.css', 'khoa.css', 'ngoai.css', 'env.css', 'thumuc/that.css', 'tuyet.css', 'anh.png', '.env', '../../ngoai/id_gia'];
  await moPhien();
  const r = await post('/ssh/xem-phu', { host: H, goc: `${trang}/a.html`, ds });
  const co = Object.keys(r.ds || r.tep || r).filter((k) => !['loi'].includes(k)); const chu = JSON.stringify(r);
  console.log('  cầu trả các khoá:', JSON.stringify(co));
  kiem('đối chứng: tệp thường đúng đuôi trong cây trang đọc được (phép đo thấy được nội dung)', chu.includes('ok-thuong') || chu.includes(Buffer.from('ok-thuong').toString('base64')), chu.slice(0, 200));
  for (const k of ['khoa.css', 'ngoai.css', 'tuyet.css', 'thumuc/that.css', 'env.css', 'anh.png', '.env', '../../ngoai/id_gia']) kiem(`${k} (symlink/đuôi lạ ra ngoài) không có trong kết quả`, !co.includes(k), '');
  const lo = ['KHOA-GIA-NS', 'NGOAI-CSS', 'ENV-GIA'].filter((s) => chu.includes(s) || chu.includes(Buffer.from(s).toString('base64')));
  kiem('không lọt nội dung khoá giả, CSS ngoài, .env vào phản hồi', lo.length === 0, JSON.stringify(lo));
};

// ---------- Trang SSH trên Chrome thật (AC-47, AC-46, AC-33, AC-56, AC-5 đường ttyd)
const moTep = async (x, f) => { await x.fr.evaluate((f) => moDuong(f), f); await x.k.locator('.trang.hien .cm-content').waitFor({ timeout: 25000 }); await ngu(500); };
DO['AC-47'] = async ({ mo }) => {
  const f = path.join(THU, 'luu.txt'); fs.writeFileSync(f, 'dong goc\n');
  const x = await mo(); await x.moHost(); await moTep(x, f);
  await x.k.locator('.trang.hien .cm-content').click(); await x.p.keyboard.press('Meta+ArrowDown'); await x.p.keyboard.type('SUA-TU-TERM'); await ngu(300);
  kiem('điều kiện đo: Tab tệp có thay đổi chưa lưu, Host chưa đổi', !docTep(f).includes('SUA-TU-TERM'));
  await x.vaoTerm(); await x.fr.evaluate(() => __gia.nghe());
  kiem('điều kiện đo: con trỏ đang ở ô nhập terminal', await x.fr.evaluate(() => document.activeElement === XT[chon].term.textarea));
  await x.p.keyboard.press('Meta+KeyS');
  const luu = await doi(() => (docTep(f) || '').includes('SUA-TU-TERM'), 8000);
  kiem('Cmd+S từ terminal lưu Tab tệp đang mở: tệp trên Host có chữ mới', !!luu, JSON.stringify(docTep(f)));
  const nhan = await x.fr.evaluate(() => __gia.doc()); kiem('Cmd+S không gửi byte nào vào terminal', nhan === '', JSON.stringify(nhan));
  await x.k.locator('.trang.hien .cm-content').click(); await x.p.keyboard.press('Meta+ArrowDown'); await x.p.keyboard.type('-TRONG-TAB'); await ngu(200);
  await x.p.keyboard.press('Meta+KeyS');
  kiem('Cmd+S trong Tab tệp vẫn lưu (trình soạn lưu)', !!await doi(() => (docTep(f) || '').includes('SUA-TU-TERM-TRONG-TAB'), 8000), JSON.stringify(docTep(f)));
  kiem('trang không lỗi', x.loi.length === 0, JSON.stringify(x.loi));
};
DO['AC-46'] = async ({ mo }) => {
  const goc = path.join(THU, 'cay'); fs.mkdirSync(path.join(goc, 'dich'), { recursive: true }); fs.writeFileSync(path.join(goc, 'a.txt'), 'a\n');
  const x = await mo(); await x.moHost();
  await x.fr.evaluate((g) => napTep(g), goc); await ngu(1500);
  if (!await x.p.locator('#st').isVisible()) { await x.p.click('aside a[data-man=ssh]').catch(() => {}); await ngu(800); }
  await x.p.waitForSelector(`#st-ds .st-hang[data-duong="${goc}/dich"]`, { timeout: 15000 });
  // Ghi lại hàng đợi tải lên mà khung SSH báo cho shell (tiến độ, trạng thái)
  await x.p.evaluate(() => { window.__len = []; addEventListener('message', (e) => { if (e.data && e.data.ssh === 'tep' && e.data.len) window.__len.push(JSON.stringify(e.data.len)); }); });
  const tha = (sel, tep) => x.p.evaluate(([sel, tep]) => { const n = sel ? document.querySelector(sel).closest('.st-dong') || document.querySelector(sel) : document.querySelector('#st'); const dt = new DataTransfer();
    // Thư mục kéo từ Finder: WebKit cho một mục kind=file mà webkitGetAsEntry() là DirectoryEntry. Chrome không dựng được mục đó bằng script, nên giả lập đúng API ấy cho mục mang tên thư mục.
    const thuMucTen = tep.filter((t) => t[2]).map((t) => t[0]);
    if (thuMucTen.length && !DataTransferItem.prototype.__goc) { const g = DataTransferItem.prototype.webkitGetAsEntry; DataTransferItem.prototype.__goc = g; DataTransferItem.prototype.webkitGetAsEntry = function () { const f = this.getAsFile(); return f && window.__thuMuc && window.__thuMuc.includes(f.name) ? { isDirectory: true, isFile: false, name: f.name } : g.call(this); }; }
    window.__thuMuc = thuMucTen;
    for (const [ten, chu] of tep) dt.items.add(new File([chu], ten));
    const r = n.getBoundingClientRect(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.top + r.height / 2 };
    n.dispatchEvent(new DragEvent('dragenter', o)); n.dispatchEvent(new DragEvent('dragover', o)); n.dispatchEvent(new DragEvent('drop', o)); return [...dt.types]; }, [sel, tep]);
  const ten = `${NS}.AC-46`;
  await tha(`#st-ds .st-hang[data-duong="${goc}/dich"]`, [[ten + '.1.txt', 'vao-thu-muc-dich\n']]);
  kiem('thả lên hàng thư mục: tệp vào đúng thư mục đó', !!await doi(() => docTep(path.join(goc, 'dich', ten + '.1.txt')) === 'vao-thu-muc-dich\n', 10000));
  kiem('thả lên hàng thư mục: tệp không vào gốc của cây', !fs.existsSync(path.join(goc, ten + '.1.txt')));
  await tha(`#st-ds .st-hang[data-duong="${goc}/a.txt"]`, [[ten + '.2.txt', 'vao-thu-muc-chua\n']]);
  kiem('thả lên hàng tệp: tệp vào thư mục chứa tệp đó', !!await doi(() => docTep(path.join(goc, ten + '.2.txt')) === 'vao-thu-muc-chua\n', 10000));
  await x.p.evaluate(() => { window.__nho = []; const g = window.baoNho; window.baoNho = (t) => { window.__nho.push(t); return g && g(t); }; });
  await tha(`#st-ds .st-hang[data-duong="${goc}/dich"]`, [['thu-muc-keo', '', true], [ten + '.3.txt', 'kem-thu-muc\n']]);
  await doi(() => docTep(path.join(goc, 'dich', ten + '.3.txt')) !== null, 10000);
  kiem('thư mục kéo vào bị bỏ, không gửi đi như tệp rỗng', !fs.existsSync(path.join(goc, 'dich', 'thu-muc-keo')) && !fs.existsSync(path.join(goc, 'thu-muc-keo')), '');
  kiem('thư mục bị bỏ có báo cho người dùng, tệp đi kèm vẫn lên', (await x.p.evaluate(() => window.__nho)).some((t) => /folder was skipped/.test(t)) && docTep(path.join(goc, 'dich', ten + '.3.txt')) === 'kem-thu-muc\n', JSON.stringify(await x.p.evaluate(() => window.__nho)));
  // Tiến độ và huỷ: tệp 12 MB, giới hạn tốc độ gửi của trang 1 MB/s để kịp thấy % và bấm Cancel
  const cdp = await x.c.newCDPSession(x.p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: 1024 * 1024 });
  await x.p.evaluate(() => { window.__len = []; });
  await x.p.evaluate(([sel, ten]) => { const n = document.querySelector(sel).closest('.st-dong'); const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(12 * 1024 * 1024).fill(97)], ten)); const r = n.getBoundingClientRect(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.top + 5 }; n.dispatchEvent(new DragEvent('dragover', o)); n.dispatchEvent(new DragEvent('drop', o)); }, [`#st-ds .st-hang[data-duong="${goc}/dich"]`, ten + '.lon.bin']);
  const giua = await doi(() => x.p.evaluate(() => window.__len.map((s) => JSON.parse(s)).flat().find((it) => it.tt === 'dang' && it.pt > 0 && it.pt < 100)), 15000, 100);
  kiem('tải lên hiện tiến độ (% giữa 0 và 100) trong hàng đợi', !!giua, JSON.stringify(giua));
  const nut = x.p.locator('#st-q .st-len button', { hasText: 'Cancel' }); const coNut = await nut.isVisible().catch(() => false);
  kiem('hàng đang tải có nút Cancel', coNut);
  if (coNut) await nut.click(); await ngu(1500);
  const cuoi = await x.p.evaluate(() => { const a = window.__len.map((s) => JSON.parse(s)); return a.length ? a[a.length - 1] : []; });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  kiem('bấm Cancel: lần tải dừng, báo Cancelled', JSON.stringify(cuoi).includes('Cancelled'), JSON.stringify(cuoi).slice(0, 200));
  await ngu(1500); const conLai = fs.readdirSync(path.join(goc, 'dich')).filter((t) => t.includes('.lon.bin'));
  kiem('huỷ xong không để lại tệp dở trên Host', conLai.length === 0, JSON.stringify(conLai.map((t) => [t, fs.statSync(path.join(goc, 'dich', t)).size])));
};
DO['AC-33'] = async ({ mo, b }) => {
  const TM = '/opt/homebrew/bin/tmux', S = process.env.SOCK;
  const x = await mo(); await x.moHost(); await x.vaoTerm(); await x.go('seq 1 600\n', 1500);
  const phien = await x.fr.evaluate(() => XT[chon].tab); const pane = sh(`${TM} -L ${S} display -p -t '${phien}' '#{pane_id}' 2>/dev/null || true`).trim() || phien;
  const vt = () => sh(`${TM} -L ${S} display -p -t '${pane}' '#{pane_in_mode} #{scroll_position}' 2>/dev/null || true`).trim();
  const r = await x.k.locator('#khung>.xt.hien .xterm-screen').boundingBox(); await x.p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await x.fr.evaluate(() => { window.__bao = []; XT[chon].term.onData((d) => window.__bao.push(d)); XT[chon].term.onBinary((d) => window.__bao.push(d)); });
  const kq = [];
  for (let i = 0; i < 4; i++) { await x.p.mouse.wheel(0, -40); await ngu(500); const so = await x.fr.evaluate(() => window.__bao.join('').split('\x1b[<64;').length - 1); kq.push([so, vt()]); }
  console.log('  sau mỗi nhịp lăn: [số báo cuộn lên xterm gửi, tmux pane_in_mode scroll_position]', JSON.stringify(kq));
  const [so, v] = kq[kq.length - 1]; const pos = +(v.split(' ')[1] || -1);
  kiem('điều kiện đo: lăn chuột thật làm xterm gửi báo cuộn lên và tmux vào copy-mode', so > 0 && v.startsWith('1 '), JSON.stringify(kq));
  // Nhịp đầu chỉ đưa pane vào copy-mode (bảng root của tmux: copy-mode -e), như tmux mặc định; từ nhịp sau mỗi báo cuộn phải lùi đúng một dòng (mặc định tmux là 5).
  const vao = kq.findIndex(([, vv]) => vv.startsWith('1 '));
  const buoc = kq.slice(vao + 1).map(([n, vv], i) => [n - kq[vao + i][0], +vv.split(' ')[1] - +kq[vao + i][1].split(' ')[1]]);
  kiem('trong copy-mode, mỗi nhịp lăn lùi đúng một dòng (số dòng tăng bằng số báo cuộn, không phải 5)', buoc.length >= 2 && buoc.every(([a, d]) => a >= 1 && d === a), JSON.stringify(buoc));
  const tv = await x.fr.evaluate(() => { const v = XT[chon].el.querySelector('.xterm-viewport'); return v ? v.offsetWidth - v.clientWidth : -1; });
  kiem('khung terminal không có thanh cuộn rời của xterm', tv <= 0, String(tv));
  await x.c.close();
  // Thanh cuộn mảnh và chỉ hiện khi rê chuột: đo trên từng trang của cầu bằng ảnh chụp rãnh cuộn lúc không rê và lúc rê
  const c = await b.newContext({ viewport: { width: 900, height: 600 } }); const p = await c.newPage();
  for (const tr of ['', 'jenkins', 'secret', 'ssh', 'cai-dat', 'api']) {
    await p.goto(URL_ + tr); await ngu(1200);
    await p.evaluate(() => { const d = document.createElement('div'); d.id = 'tdh-cuon'; d.style.cssText = 'position:fixed;left:300px;top:200px;width:200px;height:150px;overflow:auto;z-index:2147483647;background:var(--surface)'; d.innerHTML = '<div style="height:2000px"></div>'; document.body.append(d); });
    const day = await p.evaluate(() => { const d = document.querySelector('#tdh-cuon'); return d.offsetWidth - d.clientWidth; });
    // Chrome của Mac chạy --hide-scrollbars nên ảnh chụp không có thanh cuộn: đọc kiểu tính được của ::-webkit-scrollbar-thumb lúc không rê và lúc rê.
    const mauNut = () => p.evaluate(() => getComputedStyle(document.querySelector('#tdh-cuon'), '::-webkit-scrollbar-thumb').backgroundColor);
    const sb = await p.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--sb)'; document.body.append(e); const v = getComputedStyle(e).color; e.remove(); return v; });
    await p.mouse.move(10, 590); await ngu(300); const m1 = await mauNut(); await p.mouse.move(400, 275); await ngu(300); const m2 = await mauNut();
    const trong = (m) => /rgba\(.*,\s*0\)$/.test(m) || m === 'transparent';
    kiem(`/${tr}: thanh cuộn mảnh (rộng ${day} px ≤ 9)`, day > 0 && day <= 9, String(day));
    // Lúc rê: Chrome headless không tính lại kiểu của nút cuộn theo :hover của phần tử (đo được m2 vẫn trong suốt), nên phần «hiện khi rê» đọc từ CSSOM trang đang phục vụ.
    const luat = await p.evaluate(() => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules].map((r) => r.cssText); } catch { return []; } }).filter((t) => /:hover::-webkit-scrollbar-thumb/.test(t)));
    kiem(`/${tr}: nút cuộn trong suốt khi không rê (kiểu tính được trên trang thật)`, trong(m1), JSON.stringify(m1));
    kiem(`/${tr}: trang đang phục vụ có luật :hover::-webkit-scrollbar-thumb tô màu token --sb`, luat.some((t) => /var\(--sb\)/.test(t)), JSON.stringify(luat));
  }
  await c.close();
};
const DS_TRANG = ['', 'jenkins', 'secret', 'ssh', 'cai-dat', 'api'];
DO['AC-56'] = async ({ b }) => {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await c.newPage();
  for (const che of ['light', 'dark']) { await p.emulateMedia({ colorScheme: che });
    for (const tr of DS_TRANG) {
      await p.goto(URL_ + tr); await ngu(1500);
      const r = await p.evaluate(() => {
        const out = { mau: [], lop: [], tuong: [], token: 0 };
        const MAU = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:black|white|red|green|blue|gray|grey|silver|yellow|orange|purple|navy|teal|maroon)\b/i;
        const selAll = [];
        for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch { continue; }
          // xterm.css vendor (MIT, ghim bản trong ssh/vendor) không phải CSS của Jig; trang.css ghi đè màu của nó bằng token
          const chuTo = (sh.ownerNode && sh.ownerNode.textContent) || ''; if ((sh.href || '').includes('/vendor/') || /xterm\.js authors|\.xterm \.composition-view/.test(chuTo.slice(0, 4000)) && /Copyright|xterm\.js/.test(chuTo.slice(0, 600))) { out.boQua = (out.boQua || 0) + 1; continue; }
          const di = (list) => { for (const r of list) { if (r.cssRules) di(r.cssRules); if (!r.style) continue; selAll.push(r.selectorText || '');
            for (let i = 0; i < r.style.length; i++) { const k = r.style[i], v = r.style.getPropertyValue(k); if (k.startsWith('--')) { out.token++; continue; } if (MAU.test(v) && !/var\(/.test(v)) out.mau.push(`${r.selectorText} { ${k}: ${v} }`); } } };
          di(rs); }
        for (const e of document.querySelectorAll('[style]')) { const v = e.getAttribute('style'); if (MAU.test(v) && !/var\(/.test(v.match(MAU) ? v : '')) out.mau.push(`<${e.tagName.toLowerCase()} style="${v.slice(0, 80)}">`); }
        const tat = selAll.join(' ');
        for (const cl of new Set([...document.querySelectorAll('[class*="j-"]')].flatMap((e) => [...e.classList].filter((c) => c.startsWith('j-'))))) if (!new RegExp('\\.' + cl.replace(/[-]/g, '\\-') + '(?![\\w-])').test(tat)) out.lop.push(cl);
        const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number); const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const nen = (e) => { const st = []; for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > 0)) st.push(c); if (c.length >= 3 && (c[3] === undefined || c[3] >= 0.99)) break; }
          let kq = [255, 255, 255]; for (const c of st.reverse()) { const a = c[3] === undefined ? 1 : c[3]; kq = [0, 1, 2].map((i) => c[i] * a + kq[i] * (1 - a)); } return kq; };
        for (const e of document.querySelectorAll('body *')) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const tx = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
          if (!tx) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('[disabled],[aria-disabled=true],[hidden]')) continue;
          const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; const fg = rgb(cs.color); const a = fg[3] === undefined ? 1 : fg[3]; const bg = nen(e); const f = [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
          const l1 = lum(f), l2 = lum(bg), cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); const lon = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
          if (cr < (lon ? 3 : 4.5)) out.tuong.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${[...e.classList].join('.')} "${tx.slice(0, 30)}" ${cr.toFixed(2)}`); }
        return out; });
      kiem(`[${che}] /${tr}: trang có token của ui/token.css`, r.token > 20, String(r.token));
      if (r.boQua) console.log(`  [${che}] /${tr}: bỏ qua ${r.boQua} stylesheet vendor của xterm.js`);
      kiem(`[${che}] /${tr}: không có màu rời ngoài token trong CSS và style của trang`, r.mau.length === 0, JSON.stringify([...new Set(r.mau)].slice(0, 8)));
      kiem(`[${che}] /${tr}: mọi class j-* đều có định nghĩa`, r.lop.length === 0, JSON.stringify(r.lop));
      kiem(`[${che}] /${tr}: chữ đang hiện đủ tương phản (4.5:1, chữ lớn 3:1)`, r.tuong.length === 0, `${r.tuong.length}: ${JSON.stringify([...new Set(r.tuong)].slice(0, 6))}`);
    } }
  await c.close();
};

DO.dbgcuon = async ({ b }) => {
  const c = await b.newContext({ viewport: { width: 900, height: 600 } }); const p = await c.newPage(); await p.goto(URL_ + 'jenkins'); await ngu(1200);
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'tdh-cuon'; d.style.cssText = 'position:fixed;left:300px;top:200px;width:200px;height:150px;overflow:auto;z-index:2147483647;background:var(--surface)'; d.innerHTML = '<div style="height:2000px"></div>'; document.body.append(d); });
  const px = async () => { const a = await p.screenshot({ clip: { x: 488, y: 200, width: 14, height: 60 } }); return require('crypto').createHash('md5').update(a).digest('hex').slice(0, 8); };
  await p.mouse.move(10, 590); await ngu(300); const a1 = await px();
  await p.mouse.move(400, 275); await ngu(300); const a2 = await px(); const hv = await p.evaluate(() => document.querySelector('#tdh-cuon').matches(':hover'));
  await p.addStyleTag({ content: '#tdh-cuon::-webkit-scrollbar-thumb{background:red!important}' }); await ngu(200); const a3 = await px();
  const cs = () => p.evaluate(() => { const d = document.querySelector('#tdh-cuon'); return ['::-webkit-scrollbar-thumb', '::-webkit-scrollbar'].map((q) => { const s = getComputedStyle(d, q); return q + '=' + s.backgroundColor + '/' + s.width; }).join(' '); });
  console.log('cs re', await cs()); await p.mouse.move(10, 590); await ngu(300); console.log('cs khong re', await cs());
  console.log('khong-re', a1, 're', a2, 'hover?', hv, 'do', a3, await p.evaluate(() => [...document.styleSheets].map((s) => { try { return [...s.cssRules].filter((r) => /scrollbar/.test(r.cssText)).map((r) => r.cssText).join(' | '); } catch { return 'x'; } }).join(' || ').slice(0, 600)));
  await c.close();
};
// ---------- AC-48: thư mục của từng tab terminal trên Host Linux thật (container), theo lúc ssh của tab mở
DO['AC-48'] = async ({ mo }) => {
  const x = await mo(); await x.moHost('lnx');
  const tabs = () => x.fr.evaluate(() => PHIEN[chon].tabs.map((t) => t.id));
  const chonTab = async (i) => { await x.k.locator('#ttabs .ttab:not(.ttab-cong) .tab-ten').nth(i).click(); await ngu(1200); await x.vaoTerm(); };
  const cwd = () => post('/ssh/cwd', { host: 'lnx' });
  await x.vaoTerm(); await x.go('mkdir -p /tmp/td-a /tmp/td-b /tmp/td-c && cd /tmp/td-a\n', 1200);
  await x.k.locator('#ttabs .nut-moi').click(); await ngu(3500);
  kiem('điều kiện đo: có hai tab terminal', (await tabs()).length === 2, JSON.stringify(await tabs()));
  await x.vaoTerm(); await x.go('cd /tmp/td-b\n', 1200);
  let r2 = await cwd(); await chonTab(0); let r1 = await cwd();
  console.log('  trước khi nối lại: tab2', JSON.stringify(r2), 'tab1', JSON.stringify(r1));
  kiem('tab 1 đọc ra thư mục của tab 1', r1.duong === '/tmp/td-a', JSON.stringify(r1));
  kiem('tab 2 đọc ra thư mục của tab 2', r2.duong === '/tmp/td-b', JSON.stringify(r2));
  // Chỉ tab 1 đứt: giết shell của tab 1 trên Host (ssh của tab thoát 255 như mất kết nối), rồi Reconnect: shell của tab 1 thành shell mới nhất trên Host
  const lnx = (c) => execFileSync(path.join(T, 'ssh'), ['-o', 'BatchMode=yes', 'lnx', c], { encoding: 'utf8' });
  const pid = lnx('for p in $(pgrep -u thu -f bash); do [ "$(readlink /proc/$p/cwd)" = /tmp/td-a ] && echo $p; done; true').trim();
  console.log('  shell của tab 1 trên Host:', pid); lnx(`kill -9 ${pid.split('\n').join(' ') || 0}; true`); await ngu(2500);
  const nl = await post('/ssh/noi-lai', { host: 'lnx' }); await ngu(5000); console.log('  nối lại:', JSON.stringify(nl).slice(0, 160));
  await chonTab(0); await x.go('cd /tmp/td-c\n', 1500);
  // Điều kiện đo: shell cũ của tab 1 đã chết, tab 1 có shell mới và shell đó mở SAU shell của tab 2 (thứ tự mở khác thứ tự tab)
  const thu = lnx('ps -o pid=,etimes= --sort=start_time -u thu | while read p e; do d=$(readlink /proc/$p/cwd 2>/dev/null); case "$d" in /tmp/td-*) echo "$p $e $d";; esac; done; true').trim().split('\n').map((d) => d.trim().split(/\s+/));
  console.log('  shell theo thứ tự mở:', JSON.stringify(thu));
  const c = thu.find((t) => t[2] === '/tmp/td-c'), bb = thu.find((t) => t[2] === '/tmp/td-b');
  kiem('điều kiện đo: shell cũ của tab 1 đã mất, shell mới của tab 1 mở sau shell của tab 2', !thu.some((t) => t[0] === pid.trim()) && c && bb && thu.indexOf(c) > thu.indexOf(bb), JSON.stringify(thu));
  const ps = execFileSync(path.join(T, 'ssh'), ['-o', 'BatchMode=yes', 'lnx', 'ps -o pid=,lstart=,tty=,args= -u thu | grep -v " ? " | grep bash || true'], { encoding: 'utf8' }); console.log('  shell trên Host:\n' + ps.split('\n').map((d) => '    ' + d).join('\n'));
  r1 = await cwd(); await chonTab(1); r2 = await cwd();
  console.log('  sau khi tab 1 nối lại: tab1', JSON.stringify(r1), 'tab2', JSON.stringify(r2));
  kiem('sau khi tab 1 nối lại: tab 1 đọc ra thư mục của chính nó, không nhảy sang thư mục của tab 2', r1.duong === '/tmp/td-c', JSON.stringify(r1));
  kiem('sau khi tab 1 nối lại: tab 2 vẫn đọc ra thư mục của tab 2', r2.duong === '/tmp/td-b', JSON.stringify(r2));
  await post('/ssh/tat', { host: 'lnx' });
};
// ---------- AC-5 ở đường ttyd (CAU_TERM=ttyd): mỗi Host một iframe ttyd khác origin, bản tiêm terminal_ime.js tự gắn vào window.term
DO['AC-5-ttyd'] = async ({ mo }) => {
  themHost('srv2');
  const x = await mo();
  const khungT = async (h) => { for (let i = 0; i < 80; i++) { const e = await x.k.locator(`#khung>iframe[data-h="${h}"]`).elementHandle({ timeout: 1000 }).catch(() => null); const f = e && await e.contentFrame().catch(() => null); if (f && await f.evaluate(() => !!window.term && window.term.buffer.active.length > 1).catch(() => false)) return f; await ngu(300); } throw new Error('không có khung ttyd của ' + h); };
  const chuF = (f) => f.evaluate(() => { const b = window.term.buffer.active; let s = ''; for (let i = 0; i < b.length; i++) s += b.getLine(i).translateToString(true) + '\n'; return s; });
  const aeF = (f) => f.evaluate(() => (document.activeElement && document.activeElement.className) + '|' + document.hasFocus());
  for (const h of ['srv', 'srv2']) { await x.fr.evaluate((h) => moHost(h), h); await khungT(h); await ngu(2000); }
  const F = { srv: await khungT('srv'), srv2: await khungT('srv2') };
  for (let i = 0; i < 2; i++) for (const h of ['srv', 'srv2']) {
    await bamHost(x, h); const dau = `T${i}${h}X`; await x.p.keyboard.type(`echo ${dau}\n`); await ngu(900);
    kiem(`[ttyd] bấm Host ${h} (lần ${i}) rồi gõ ngay: chữ tới terminal ${h}`, (await chuF(F[h])).includes(`\n${dau}\n`), await aeF(F[h]));
    kiem(`[ttyd] focus ở ô nhập xterm của ${h}`, (await aeF(F[h])).startsWith('xterm-helper-textarea'), await aeF(F[h]));
  }
  // focus khung ttyd (iframe.focus() từ trang SSH): focus phải xuống ô nhập của xterm
  const h = await x.fr.evaluate(() => chon), f = F[h];
  await f.evaluate(() => document.activeElement && document.activeElement.blur()); await x.p.click('#hp-nut'); await x.p.keyboard.press('Escape'); await ngu(200);
  kiem('[ttyd] điều kiện đo: ô nhập đã mất focus', !(await aeF(f)).startsWith('xterm-helper-textarea|true'), await aeF(f));
  await x.k.locator(`#khung>iframe[data-h="${h}"]`).evaluate((n) => { n.blur(); n.focus(); }); await ngu(300);
  kiem('[ttyd] iframe.focus() chuyển focus xuống ô nhập của xterm', (await aeF(f)).startsWith('xterm-helper-textarea'), await aeF(f));
  await x.p.keyboard.type('echo FOCUS-KHUNG\n'); await ngu(900);
  kiem('[ttyd] gõ ngay sau khi focus khung: chữ tới terminal', (await chuF(f)).includes('\nFOCUS-KHUNG\n'));
  // phím rơi vào BODY của khung (con trỏ không ở ô nhập): bản tiêm đưa về ô nhập
  await f.evaluate(() => { document.activeElement.blur(); document.body.tabIndex = -1; document.body.focus(); }); await ngu(150);
  kiem('[ttyd] điều kiện đo: con trỏ ở BODY của khung ttyd', (await f.evaluate(() => document.activeElement.tagName)) === 'BODY');
  await x.p.keyboard.type('echo BODYX\n'); await ngu(900);
  kiem('[ttyd] phím rơi vào BODY: phím đầu đưa con trỏ về ô nhập, các phím sau tới terminal', /\n(echo )?BODYX\n|cho BODYX\n|BODYX\n/.test(await chuF(f)) && (await aeF(f)).startsWith('xterm-helper-textarea'), (await chuF(f)).slice(-160));
};

DO.probe = async ({ mo }) => {
  const x = await mo(); await x.moHost(); await x.vaoTerm(); await x.go('echo PROBE-$((40+2))\n', 1200);
  kiem('terminal chạy lệnh', !!await x.choChu('PROBE-42'), JSON.stringify((await x.man()).trim().slice(-200)));
  kiem('trang không lỗi', x.loi.length === 0, JSON.stringify(x.loi));
};

(async () => {
  if (UNIT === 'AC-5' && (process.env.CAU_TERM || '') === 'ttyd') { DO['AC-5'] = DO['AC-5-ttyd']; }
  if (!DO[UNIT]) { console.log('KHONG-DO không có phép đo ' + UNIT); process.exit(3); }
  const han = setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, +(process.env.HAN || 300000)); han.unref();
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222'); const ctx = [];
  const mo = async (o) => { const x = await moTrang(b, o); ctx.push(x.c); return x; };
  try { await DO[UNIT]({ mo, b }); }
  catch (e) { console.log('KHONG-DO', String(e && e.stack || e).slice(0, 600)); for (const c of ctx) await c.close().catch(() => {}); process.exit(3); }
  for (const c of ctx) await c.close().catch(() => {});
  try { fs.rmSync(THU, { recursive: true, force: true }); } catch {}
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
})();

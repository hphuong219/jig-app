// Phát lại sự kiện bộ gõ vào xterm thật của ttyd. telex-that.log là log WKWebView thật với Simple Telex, 6/11/2026.
// Chạy trên Mac, cần Chrome CDP ở 9222 và ttyd. Các ca còn lại ghép từ đúng các đường đã thấy trong log thật.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.HOME + '/cfm-bmv/bug-sheet/node_modules/playwright-core');
const SHIM = process.env.IME_JS || path.join(__dirname, '../app/terminal_ime.js'), CONG = +process.env.CONG || 8372;
// CAU_TERM=pty (ADR-1, AC-133): không ttyd; trang có xterm.js 6.0.0 vendor của Jig và JigIme.gan(term), như trang SSH ở đường pty.
const PTY = (process.env.CAU_TERM || '').trim().toLowerCase() !== 'ttyd'; // FR-89: như cầu, không đặt là pty
const VENDOR = path.join(__dirname, '../ssh/vendor');
const TRANG_PTY = '<!doctype html><html><head><meta charset="utf-8"><style>' + (PTY ? fs.readFileSync(path.join(VENDOR, 'xterm.css'), 'utf8') : '') + '</style></head><body>'
  + '<div id="t" style="width:860px;height:440px"></div><script src="/xterm.js"></script><script src="/ime.js"></script>'
  + '<script>window.term=new Terminal({scrollback:0});term.open(document.getElementById("t"));JigIme.gan(term);term.onData(d=>term.write(d))</script></body></html>';
function moTrangPty() {
  const tep = { '/': [TRANG_PTY, 'text/html'], '/xterm.js': [fs.readFileSync(path.join(VENDOR, 'xterm.js')), 'text/javascript'], '/ime.js': [fs.readFileSync(SHIM), 'text/javascript'] };
  const sv = require('http').createServer((q, r) => { const t = tep[q.url]; r.writeHead(t ? 200 : 404, { 'Content-Type': t ? t[1] : 'text/plain' }); r.end(t ? t[0] : ''); });
  sv.listen(CONG, '127.0.0.1');
  return { kill: () => sv.close() };
}
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));

function docLog() {
  const r = [];
  for (const dong of fs.readFileSync(path.join(__dirname, 'telex-that.log'), 'utf8').split('\n')) {
    let m;
    if ((m = dong.match(/^\d+ (keydown|keyup|keypress) key=(\S+) code=(\d+) comp=(\w+) shift=(\w+)/))) r.push({ k: m[1], key: m[2], code: +m[3], comp: m[4] === 'true', shift: m[5] === 'true' });
    else if ((m = dong.match(/^\d+ (compositionstart|compositionupdate|compositionend) data="(.*)"/))) r.push({ k: m[1], data: m[2] });
    else if ((m = dong.match(/^\d+ input type=(\w+) data=(null|"[^"]*") comp=(\w+) val="(.*)"/))) r.push({ k: 'input', loai: m[1], data: m[2] === 'null' ? null : m[2].slice(1, -1), comp: m[3] === 'true', val: m[4] });
  }
  return r;
}
const phim = (key, code, them = {}) => ({ k: 'keydown', key, code, comp: false, shift: false, ...them });
const nhap = (data, val, them = {}) => ({ k: 'input', loai: 'insertText', data, comp: false, val, ...them });
const shift = phim('Shift', 16, { shift: true });

const CA = {
  'log thật: Shift mở composition, chữ ra ngay và đúng một lần': { su: docLog(), ra: 'SHsaSFADSAFDASFS' },
  'Shift rồi chữ qua insertText: chữ đầu còn nguyên': { su: [shift, nhap('H', 'H'), phim('H', 229, { shift: true }), nhap('E', 'HE'), phim('E', 229, { shift: true }), { k: 'keyup', key: 'Shift', code: 16 }], ra: 'HE' },
  'Shift+H qua keypress rồi chữ thường qua bộ gõ': { su: [shift, phim('H', 72, { shift: true }), { k: 'keypress', key: 'H', code: 72, shift: true }, { k: 'keyup', key: 'H', code: 72 }, { k: 'keyup', key: 'Shift', code: 16 }, nhap('e', 'He'), phim('e', 229), nhap('l', 'Hel'), phim('l', 229)], ra: 'Hel' },
  'chữ thường qua bộ gõ, không gửi hai lần': { su: [nhap('v', 'v'), phim('v', 229), nhap('i', 'vi'), phim('i', 229)], ra: 'vi' },
  'composition đổi dấu, kết thúc bằng phím thường': { su: [{ k: 'compositionstart', data: '' }, ...['t', 'ti', 'tie', 'tiê', 'tiên', 'tiếng'].flatMap((d) => [{ k: 'compositionupdate', data: d }, { k: 'input', loai: 'insertCompositionText', data: d, comp: true, val: d }, phim('x', 229, { comp: true })]), { k: 'compositionend', data: 'tiếng' }, phim('Enter', 13)], ra: 'tiếng\r' },
  'huỷ composition thì không còn chữ nào': { su: [{ k: 'compositionstart', data: '' }, { k: 'compositionupdate', data: 'ab' }, { k: 'input', loai: 'insertCompositionText', data: 'ab', comp: true, val: 'ab' }, { k: 'compositionupdate', data: '' }, { k: 'compositionend', data: '' }], ra: '' },
};

function phatTrang(su) {
  return (async () => {
    const t = document.querySelector('.xterm-helper-textarea'); t.focus(); t.value = '';
    window.__ra = []; window.__sau1 = null;
    const d = window.term.onData((x) => window.__ra.push(x));
    let meta = false, dem = 0;
    for (const s of su) {
      if (s.key === 'Meta') meta = s.k === 'keydown';
      if (s.k.startsWith('key')) {
        const e = new KeyboardEvent(s.k, { key: s.key, code: '', shiftKey: !!s.shift, metaKey: meta, isComposing: !!s.comp, bubbles: true, cancelable: true, composed: true });
        for (const p of ['keyCode', 'which']) Object.defineProperty(e, p, { value: s.code });
        if (s.k === 'keypress') Object.defineProperty(e, 'charCode', { value: s.key.charCodeAt(0) });
        t.dispatchEvent(e);
      } else if (s.k.startsWith('composition')) t.dispatchEvent(new CompositionEvent(s.k, { data: s.data, bubbles: true, composed: true }));
      else {
        t.dispatchEvent(new InputEvent('beforeinput', { data: s.data, inputType: s.loai, isComposing: s.comp, bubbles: true, composed: true }));
        t.value = s.val;
        t.dispatchEvent(new InputEvent('input', { data: s.data, inputType: s.loai, isComposing: s.comp, bubbles: true, composed: true }));
        if (++dem === 1) { await new Promise((r) => setTimeout(r, 30)); window.__sau1 = window.__ra.join(''); }
      }
      await new Promise((r) => setTimeout(r, 4));
    }
    await new Promise((r) => setTimeout(r, 60));
    d.dispose();
    return { ra: window.__ra, sau1: window.__sau1 };
  })();
}
const dong = (xs) => { const r = []; for (const c of xs.join('')) { if (c === '\x7f') r.pop(); else r.push(c); } return r.join(''); };

(async () => {
  const ttyd = PTY ? moTrangPty() : spawn('/opt/homebrew/bin/ttyd', ['-i', '127.0.0.1', '-p', String(CONG), '-W', '/bin/cat'], { stdio: 'ignore' });
  console.log(PTY ? 'đường pty: xterm.js 6.0.0 vendor + JigIme.gan(term)' : 'đường ttyd: xterm của ttyd + terminal_ime.js tiêm vào');
  let c, hong = 0;
  try {
    await ngu(800);
    const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
    c = await b.newContext({ viewport: { width: 900, height: 500 } });
    await c.addInitScript({ path: SHIM });
    const p = await c.newPage();
    await p.goto(`http://127.0.0.1:${CONG}/`);
    await p.waitForFunction(() => window.term && document.querySelector('.xterm-helper-textarea'));
    await ngu(500);
    for (const [ten, ca] of Object.entries(CA)) {
      const { ra, sau1 } = await p.evaluate(phatTrang, ca.su);
      const dat = dong(ra) === ca.ra && (ca.ra === '' || (sau1 || '').length > 0);
      if (!dat) hong++;
      console.log(`${dat ? 'ok  ' : 'HONG'} ${ten}\n     mong ${JSON.stringify(ca.ra)} nhan ${JSON.stringify(dong(ra))} sau-chu-dau ${JSON.stringify(sau1)}`);
    }
    // Phím thật qua trình duyệt, không có bộ gõ: đường thường không được nhân đôi.
    await p.evaluate(() => { window.__ra = []; window.term.onData((x) => window.__ra.push(x)); document.querySelector('.xterm-helper-textarea').focus(); });
    await p.keyboard.type('aB c!');
    await p.keyboard.press('Enter');
    await ngu(200);
    const ra = await p.evaluate(() => window.__ra);
    const dat = dong(ra) === 'aB c!\r'; if (!dat) hong++;
    console.log(`${dat ? 'ok  ' : 'HONG'} phím thường không bộ gõ\n     nhan ${JSON.stringify(dong(ra))}`);
  } finally {
    await c?.close().catch(() => {});
    ttyd.kill();
  }
  console.log(hong ? `DO ${hong}` : 'XANH');
  process.exit(hong ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

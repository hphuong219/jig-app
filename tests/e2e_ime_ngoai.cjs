// Bộ gõ ngoài (EVKey, OpenKey, GoTiengViet, UniKey Mac) trên WKWebView thật: chúng chặn phím thật rồi tự phát Backspace × n và một phím keyCode 0
// mang chuỗi Unicode. Đo chữ terminal nhận (onData của xterm và tệp do shell ghi) và chữ Tab tệp nhận. Chạy qua tests/e2e_ime_ngoai.sh trên Mac.
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const T = process.env.T, URL_ = process.env.E2E_URL, WK = process.env.WK;
if (!T || !URL_ || !WK || !process.env.SOCK || /:8301/.test(URL_) || process.env.SOCK === 'fa-cau') { console.log('Thiếu T, E2E_URL, WK, SOCK hoặc đang trỏ cầu thật'); process.exit(3); }
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let hong = 0; const kiem = (ma, ten, dung, them = '') => { console.log(`${dung ? 'ok  ' : 'HONG'} ${ma} ${ten} ${them}`.trimEnd()); if (!dung) hong++; return dung; };
setTimeout(() => { console.log('KHONG-DO hết giờ'); process.exit(3); }, 1500000).unref();
const DIR = path.join(T, 'nha', 'wk-ime'); fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(path.join(DIR, 'van.txt'), '\n');
// Ghi sự kiện ở ô nhập của xterm trước terminal_ime.js (nạp trước nên nghe trước), và mọi chữ xterm gửi đi, về khung chính.
const GHI = path.join(DIR, 'ghi.js');
fs.writeFileSync(GHI, `(function(){const g=(s)=>{try{top.postMessage({ime:s},'*')}catch(e){}};
for(const k of ['keydown','keypress','beforeinput','input','compositionstart','compositionupdate','compositionend'])addEventListener(k,(e)=>{const t=e.target;if(!t||!t.classList||!t.classList.contains('xterm-helper-textarea'))return;g(k+' key='+(e.key??'')+' kc='+(e.keyCode??'')+' cc='+(e.charCode??'')+' type='+(e.inputType??'')+' data='+JSON.stringify(e.data??null)+' val='+JSON.stringify(t.value))},true);
const c=setInterval(()=>{if(window.term){clearInterval(c);window.term.onData((d)=>g('DATA '+JSON.stringify(d)))}},100)})();`);

// "tiếng Việt" gõ Telex qua bộ gõ ngoài. k: phím thật đi qua, x: số Backspace bộ gõ phát, c: chuỗi bộ gõ phát.
const KIEU = {
  // OpenKey/EVKey mặc định: một phím mang cả đoạn chữ mới (lùi 2 rồi gửi "ệt").
  'cả đoạn một phím': [{ k: 'tie' }, { x: 1 }, { c: 'ê' }, { x: 1 }, { c: 'ế' }, { k: 'ng Vie' }, { x: 1 }, { c: 'ê' }, { k: 't' }, { x: 2 }, { c: 'ệt' }],
  // Gõ "tieengs": dấu đặt cuối từ nên lùi 3 rồi gửi "ếng".
  'dấu cuối từ, lùi 3': [{ k: 'tie' }, { x: 1 }, { c: 'ê' }, { k: 'ng' }, { x: 3 }, { c: 'ếng' }, { k: ' Vie' }, { x: 1 }, { c: 'ê' }, { k: 't' }, { x: 2 }, { c: 'ệt' }],
  // Gửi từng chữ một phím (chế độ "gửi từng phím").
  'từng chữ một phím': [{ k: 'tie' }, { x: 1 }, { c: 'ê' }, { x: 1 }, { c: 'ế' }, { k: 'ng Vie' }, { x: 1 }, { c: 'ê' }, { k: 't' }, { x: 2 }, { c: 'ệ' }, { c: 't' }],
  // Sửa lỗi gợi ý trình duyệt: gửi một ký tự trống rồi lùi thêm một.
  'ký tự trống trước khi lùi': [{ k: 'tie' }, { c: ' ' }, { x: 2 }, { c: 'ê' }, { c: ' ' }, { x: 2 }, { c: 'ế' }, { k: 'ng Vie' }, { c: ' ' }, { x: 2 }, { c: 'ê' }, { k: 't' }, { c: ' ' }, { x: 3 }, { c: 'ệt' }],
  // Mọi chữ, kể cả chữ không đổi, đều là phím tổng hợp keyCode 0.
  'toàn phím tổng hợp': [...'tie'].map((c) => ({ c })).concat([{ x: 1 }, { c: 'ê' }, { x: 1 }, { c: 'ế' }], [...'ng Vie'].map((c) => ({ c })), [{ x: 1 }, { c: 'ê' }, { c: 't' }, { x: 2 }, { c: 'ệt' }]),
};
// GoTiengViet: Backspace × n rồi chữ Unicode, keyCode 0 hoặc keyCode của phím vừa bấm (e 14, s 1, j 38), không dùng marked text.
const KC = { e: 14, s: 1, j: 38 };
const gtv = (kc) => [{ k: 'tie' }, { x: 1 }, { c: 'ê', kc: kc && KC.e }, { k: 'ng' }, { x: 3 }, { c: 'ếng', kc: kc && KC.s }, { k: ' Vie' }, { x: 1 }, { c: 'ê', kc: kc && KC.e }, { k: 't' }, { x: 2 }, { c: 'ệt', kc: kc && KC.j }];
Object.assign(KIEU, {
  'GoTiengViet keyCode 0': gtv(false),
  'GoTiengViet keyCode phím vừa bấm': gtv(true),
  // Phím thật không bị chặn: nó tới trước, bộ gõ lùi thêm một để xoá nó.
  'GoTiengViet phím thật lọt qua': [{ k: 'tiee' }, { x: 2 }, { c: 'ê', kc: 14 }, { k: 'ngs' }, { x: 4 }, { c: 'ếng', kc: 1 }, { k: ' Viee' }, { x: 2 }, { c: 'ê', kc: 14 }, { k: 'tj' }, { x: 3 }, { c: 'ệt', kc: 38 }],
  'GoTiengViet từng chữ, keyCode phím vừa bấm': [{ k: 'tie' }, { x: 1 }, { c: 'ê', kc: 14 }, { k: 'ng' }, { x: 3 }, { c: 'ế', kc: 1 }, { c: 'n', kc: 1 }, { c: 'g', kc: 1 }, { k: ' Vie' }, { x: 1 }, { c: 'ê', kc: 14 }, { k: 't' }, { x: 2 }, { c: 'ệ', kc: 38 }, { c: 't', kc: 38 }],
  // Phím thật người dùng bấm tiếp lọt vào giữa loạt tổng hợp: kết quả theo đúng thứ tự sự kiện, như ô nhập thường.
  'GoTiengViet phím thật xen giữa loạt': [{ k: 'tie' }, { x: 1 }, { k: 'n' }, { c: 'ê', kc: 14 }, { k: 'g' }, { x: 3 }, { k: ' ' }, { c: 'ếng', kc: 1 }, { k: 'Vie' }, { x: 1 }, { c: 'ê', kc: 14 }, { k: 't' }, { x: 2 }, { k: 'x' }, { c: 'ệt', kc: 38 }],
});
// Chữ một ô nhập thường nhận từ đúng chuỗi sự kiện đó.
const mong = (su) => { const r = []; for (const b of su) { for (let i = 0; i < (b.x || 0); i++) r.pop(); if (b.k) r.push(...b.k); if (b.c) r.push(...b.c); } return r.join(''); };
const NHIP = [['dồn 0ms', { kieu: 'don' }], ['lượt', { kieu: 'luot' }], ['1.5ms', { nghi: 1.5 }], ['10ms', { nghi: 10 }], ['chậm 40ms', { nghi: 40 }]];

let lai, so = 0; const cho = new Map();
const goi = (o, han = 20000) => new Promise((ok, sai) => { const id = ++so; const h = setTimeout(() => { cho.delete(id); sai(new Error('lái không trả lời: ' + JSON.stringify(o).slice(0, 120))); }, han); cho.set(id, (r) => { clearTimeout(h); r.loi ? sai(new Error(r.loi.slice(0, 300))) : ok(r.kq); }); lai.stdin.write(JSON.stringify({ id, ...o }) + '\n'); });
const SSH = `document.querySelector('#ssh-khung iframe').contentWindow`;
const js = (c) => goi({ js: c }), k = (c) => goi({ js: `const w=${SSH},d=w.document;${c}` });
const doi = async (f, han = 15000, ten = '') => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > han) throw new Error('hết giờ chờ ' + ten); await ngu(150); } };
const gui = (m) => js(`${SSH}.postMessage(${JSON.stringify(m)},location.origin)`);
const oTerm = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('#khung>iframe.hien,#khung>.xt.hien').getBoundingClientRect();return [s.left+r.left+200,s.top+r.top+40]`);
const oSoan = () => k(`const s=document.querySelector('#ssh-khung iframe').getBoundingClientRect(),r=d.querySelector('.trang.hien .cm-content').getBoundingClientRect();return [s.left+r.left+r.width-20,s.top+r.top+8]`);
const gon = (a) => { const r = []; for (const c of a.join('')) { if (c === '\x7f') r.pop(); else r.push(c); } return r.join(''); };
const KET = path.join(DIR, 'ket.txt');

(async () => {
  lai = spawn(WK, [GHI, ...['terminal_ime.js', 'phim.js'].map((t) => path.join(__dirname, '..', 'app', t))], { stdio: ['pipe', 'pipe', 'inherit'] });
  let du = ''; lai.stdout.on('data', (b) => { du += b; let i; while ((i = du.indexOf('\n')) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); let o; try { o = JSON.parse(l); } catch { continue; } if (o.id) { const f = cho.get(o.id); cho.delete(o.id); if (f) f(o); } } });
  await ngu(800); await goi({ di: URL_ + '#ssh' });
  await doi(() => js(`const f=document.querySelector('#ssh-khung iframe');return !!(f&&f.contentWindow.document.querySelector('#khung'))`), 15000, 'trang ssh');
  await js(`window.__ime=[];addEventListener('message',e=>{if(e.data&&e.data.ime)window.__ime.push(e.data.ime)})`);
  await doi(() => k(`return !!d.querySelector('#rong .r-dong')`), 15000, 'danh sách Host');
  await k(`w.moHost('srv')`);
  await doi(() => k(`return !!d.querySelector('#khung>iframe[data-h="srv"],#khung>.xt[data-h="srv"]')`), 15000, 'terminal'); await ngu(2500);
  await goi({ bam: await oTerm() }); await ngu(300);
  // Điều kiện đo: gõ thường ra được tệp.
  await goi({ ngoai: [{ k: `: ; echo ok > ${KET}\n` }], nghi: 20 }); await ngu(800);
  if (!kiem('AC-130', 'điều kiện đo: terminal nhận phím thường', fs.existsSync(KET) && fs.readFileSync(KET, 'utf8').trim() === 'ok')) throw new Error('terminal không nhận phím');
  const mat = {};
  for (const [ten, su] of Object.entries(KIEU)) for (const [nhip, o] of NHIP) {
    fs.rmSync(KET, { force: true });
    await goi({ ngoai: [{ k: `: ; echo '` }], nghi: 15 }); await ngu(300);
    await js(`window.__ime=[]`);
    await goi({ ngoai: su, ...o }); await ngu(500);
    const su2 = await js(`return window.__ime`);
    const ra = gon(su2.filter((x) => x.startsWith('DATA ')).map((x) => JSON.parse(x.slice(5))));
    await goi({ ngoai: [{ k: `' > ${KET}\n` }], nghi: 15 }); await ngu(700);
    const tep = fs.existsSync(KET) ? fs.readFileSync(KET, 'utf8').replace(/\n$/, '') : null;
    const MUON = mong(su); { const m = [...MUON], r = [...ra], L = m.map(() => Array(r.length + 1).fill(0)).concat([Array(r.length + 1).fill(0)]); for (let i = m.length - 1; i >= 0; i--) for (let j = r.length - 1; j >= 0; j--) L[i][j] = m[i] === r[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]); mat[`${ten}/${nhip}`] = m.length - L[0][0]; }
    kiem('AC-130', `terminal, ${ten}, ${nhip}: ra "${MUON}"`, ra === MUON && tep === MUON, `xterm gửi=${JSON.stringify(ra)} tệp=${JSON.stringify(tep)}`);
    if (process.env.IME_LOG && ra !== MUON) console.log(su2.join('\n'));
  }
  console.log('SO-CHU-MAT ' + JSON.stringify(mat));

  // Tab tệp (CodeMirror) với cùng loạt sự kiện.
  await gui({ ssh: 'tep', lam: 'moDuong', duong: path.join(DIR, 'van.txt') });
  await doi(() => k(`return !!d.querySelector('.trang.hien .cm-content')&&d.querySelector('#ed-dau>.trang-dau')?.textContent.includes('van.txt')`), 8000, 'trình soạn'); await ngu(500);
  for (const [ten, su] of Object.entries(KIEU)) for (const [nhip, o] of NHIP) {
    await goi({ bam: await oSoan() }); await ngu(200); await goi({ ngoai: [{ x: 40 }] }); await ngu(300);
    await goi({ ngoai: su, ...o }); await ngu(500);
    const MUON = mong(su);
    const chu = await k(`return d.querySelector('.trang.hien .cm-content').innerText.replace(/\\n+$/,'')`);
    kiem('AC-130', `Tab tệp, ${ten}, ${nhip}: ra "${MUON}"`, chu === MUON, JSON.stringify(chu));
  }
})().catch((e) => { console.log('KHONG-DO', String(e.message || e).slice(0, 400)); hong = hong || 99; }).finally(async () => {
  if (lai) lai.kill(); fs.rmSync(DIR, { recursive: true, force: true });
  console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
});

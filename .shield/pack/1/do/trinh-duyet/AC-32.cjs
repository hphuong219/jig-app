// AC-32, PRD §8: quét DOM đã render của cả bốn trang và mọi Bảng, câu lỗi JSON của cầu, chuỗi trong binary phát hành. Chỉ xem Jenkins và Secret, không bấm nút nào.
const { chay, ngu, post, URL_, fs } = require('./_lib.cjs');
const VI = '[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]';
const TU = /\b(khong|chua|xong|tep|thu muc|ket noi|bam|chon|luu|huy|ngat|tai len|tai ve|dang chay|that bai|thanh cong)\b/i;
const quet = (doc) => { const vi = new RegExp(doc, 'i'), ra = []; const di = (n) => { if (['SCRIPT', 'STYLE', 'IFRAME'].includes(n.tagName)) return; for (const a of ['title', 'aria-label', 'placeholder', 'alt', 'value']) { const v = n.getAttribute && n.getAttribute(a); if (v) ra.push(v); } for (const x of n.childNodes) { if (x.nodeType === 3 && x.textContent.trim()) ra.push(x.textContent.trim()); else if (x.nodeType === 1) di(x); } }; di(document.documentElement); return { lang: document.documentElement.lang, title: document.title, sot: ra.filter((t) => vi.test(t)), tat: ra }; };
chay('AC-32', async ({ mo, kiem }) => {
  const x = await mo(); const { p, c } = x;
  for (const d of ['', 'jenkins', 'secret', 'ssh']) {
    const q = await c.newPage(); await q.goto(URL_ + d); await ngu(1600);
    const r = await q.evaluate(quet, VI);
    kiem(`trang /${d} không còn chữ tiếng Việt, lang=en`, r.sot.length === 0 && r.lang === 'en' && !new RegExp(VI, 'i').test(r.title), r.sot.slice(0, 4).join(' | ').slice(0, 160));
    const khongDau = r.tat.filter((t) => TU.test(t)); kiem(`trang /${d} không có tiếng Việt bỏ dấu`, khongDau.length === 0, khongDau.slice(0, 4).join(' | ').slice(0, 160));
    await q.close();
  }
  // Mọi Bảng trên Khung
  await x.moHost('srv'); await x.hienNav();
  const bang = async (ten) => { const t = await p.locator('#bang').innerText(), ph = await p.getAttribute('#bang-o', 'placeholder'); kiem(`Bảng ${ten} tiếng Anh`, !new RegExp(VI, 'i').test(t + ph) && !TU.test(t + ph), (t + ph).slice(0, 100)); };
  await x.bam('Meta+Shift+KeyP', 300); await bang('lệnh'); await p.keyboard.press('Escape'); await ngu(250);
  await p.keyboard.press('Meta+KeyK'); await x.bam('Meta+KeyS', 300); await bang('phím'); await p.keyboard.press('Escape'); await ngu(250);
  await x.bam('Meta+KeyO', 300); await bang('Host'); await p.keyboard.press('Escape'); await ngu(250);
  await x.bam('Meta+KeyP', 900); await bang('tệp'); await p.keyboard.press('Escape'); await ngu(250);
  await x.bam('Meta+Shift+KeyF', 300); await bang('tìm'); await p.keyboard.press('Escape'); await ngu(250);
  const fr = p.frames().find((f) => f.url().endsWith('/ssh')); const r = await fr.evaluate(quet, VI);
  kiem('trang SSH khi có Phiên không còn chữ tiếng Việt', r.sot.length === 0, r.sot.slice(0, 4).join(' | ').slice(0, 160));
  // Câu lỗi JSON của cầu
  const cau = [['/ssh/mo', { host: 'khong-co' }], ['/ssh/thu-muc', { host: 'khong-co', duong: '' }], ['/ssh/tep', { host: 'srv', duong: '' }], ['/ssh/luu', { host: 'srv', duong: '', chu: '', ban: '' }], ['/ssh/tai-ve', { host: 'srv', duong: 'x' }], ['/ssh/gia-han', { host: 'srv', gio: 99 }], ['/ssh/tab', { host: 'khong-co', lam: 'moi' }], ['/ssh/cwd', { host: 'khong-co' }], ['/ssh/tim', { host: 'khong-co', duong: '/', kieu: 'ten' }], ['/ssh/khong-co', {}], ['/ssh/mo', {}]];
  for (const [d, t] of cau) { const k = await post(d, t).catch((e) => ({ loi: String(e) })); kiem(`câu trả về của ${d} tiếng Anh`, !new RegExp(VI, 'i').test(JSON.stringify(k)), String(k.loi || '').slice(0, 90)); }
  const a = await (await fetch(URL_ + 'khong-co')).json(); kiem('404 tiếng Anh', !new RegExp(VI, 'i').test(JSON.stringify(a)), a.loi);
  // Chuỗi Swift ngắn nằm thẳng trong lệnh máy nên đọc binary không thấy; AD-2 chứng minh binary trùng bản dựng từ main.swift, nên quét chuỗi trong nguồn đó.
  const nhiPhan = fs.readFileSync('/Applications/Jig.app/Contents/MacOS/Jig').toString('utf8');
  const chuoi = (nhiPhan.match(new RegExp(`[A-Za-z ,.:'-]{0,40}${VI}[A-Za-z ,.:'${VI.slice(1, -1)}-]{0,40}`, 'gi')) || []).filter((t) => /[a-z]{2}/i.test(t));
  kiem('binary Jig không có chuỗi dài tiếng Việt', chuoi.length === 0, chuoi.slice(0, 4).join(' | ').slice(0, 160));
  const sw = fs.readFileSync(`${require('./_lib.cjs').NGUON}/app/main.swift`, 'utf8').split('\n').filter((d) => !/^\s*\/\//.test(d)).map((d) => d.replace(/\s\/\/ .*$/, '')).flatMap((d) => d.match(/"(?:[^"\\]|\\.)*"/g) || []).filter((t) => new RegExp(VI, 'i').test(t));
  kiem('menu và hộp thoại trong main.swift không có tiếng Việt', sw.length === 0, sw.slice(0, 4).join(' | ').slice(0, 160));
}, { han: 150000 });

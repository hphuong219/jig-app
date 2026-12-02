// AC-33: bánh xe thật qua CDP, vị trí cuộn đọc từ tmux. Chỉ đo số dòng mỗi nhịp và thanh cuộn đã tính kiểu, cảm nhận mượt không đo được.
const { chay, ngu, xa, xaVao, tmuxS, nha, NS, URL_ } = require('./_lib.cjs');
const DIR = `${NS}.AC-33`;
const kieu = (sel) => { const n = sel ? document.querySelector(sel) : document.documentElement; if (!n) return null; const a = getComputedStyle(n, '::-webkit-scrollbar'), t = getComputedStyle(n, '::-webkit-scrollbar-thumb'); return { rong: a.width, thumb: t.backgroundColor, cuon: n.scrollHeight > n.clientHeight, ro: n.matches(':hover') }; };
const trong = (c) => /rgba\(0, 0, 0, 0\)|transparent/.test(c);
chay('AC-33', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('lnx', `rm -rf ${DIR}`));
  xa('lnx', `rm -rf ${DIR}; mkdir ${DIR}`); xaVao('lnx', `cat > ${DIR}/dai.conf`, 'dong\n'.repeat(400)); xaVao('lnx', `cat > ${DIR}/dai2.conf`, 'dong\n'.repeat(400)); xaVao('lnx', `cat > ${DIR}/doc.md`, '# tieu de\n\n' + 'doan van\n\n'.repeat(200));
  const x = await mo(); const f = await x.moHost('lnx'); const { p, k } = x; await x.hienNav();
  await x.go('seq 1 400', 900);
  const vt = () => { const s = tmuxS('display-message', '-p', '-t', '=web-lnx:', '#{pane_in_mode} #{scroll_position} #{history_size}').trim().split(' '); return { mode: +s[0], pos: +(s.length > 2 ? s[1] : 0), lichSu: +s[s.length - 1] }; };
  const hop = await k.locator('#khung>iframe.hien').boundingBox(); await p.mouse.move(hop.x + hop.width / 2, hop.y + hop.height / 2); await ngu(150);
  const nhip = async (d) => { await p.mouse.wheel(0, d); await ngu(350); return vt(); };
  const a = await nhip(-120); console.log('  nhịp đầu:', JSON.stringify(a));
  kiem('nhịp lăn đầu vào chế độ cuộn', a.mode === 1, JSON.stringify(a));
  let cu = a.pos, sai = 0; for (let i = 0; i < 6; i++) { const b = await nhip(-120); if (b.pos - cu !== 1) { sai++; console.log('  nhịp lên', cu, '->', b.pos); } cu = b.pos; }
  kiem('lăn lên: một dòng mỗi nhịp, sáu nhịp', sai === 0, `sai ${sai}`);
  sai = 0; for (let i = 0; i < 3; i++) { const b = await nhip(120); if (cu - b.pos !== 1) { sai++; console.log('  nhịp xuống', cu, '->', b.pos); } cu = b.pos; }
  kiem('lăn xuống: một dòng mỗi nhịp', sai === 0, `sai ${sai}`);
  const kb = tmuxS('list-keys', '-T', 'copy-mode').split('\n').concat(tmuxS('list-keys', '-T', 'copy-mode-vi').split('\n')).filter((l) => /Wheel(Up|Down)Pane/.test(l));
  kiem('tmux gắn đúng một dòng ở cả hai bảng phím', kb.length === 4 && kb.every((l) => /-N 1 scroll-/.test(l)), kb.map((l) => l.replace(/\s+/g, ' ').slice(-50)).join(' ; '));
  await p.keyboard.press('Escape').catch(() => {}); tmuxS('send-keys', '-t', '=web-lnx:', '-X', 'cancel'); await ngu(300);
  // Tab thứ hai dùng cùng bảng phím
  await x.bam('Meta+KeyT', 3000); await x.go(' seq 1 400', 1200); await p.mouse.move(hop.x + hop.width / 2 + 7, hop.y + hop.height / 2 + 7); await ngu(300);
  const c9 = await nhip(-120); const c0 = await nhip(-120), c1 = await nhip(-120); console.log('  tab 2:', JSON.stringify([c9, c0, c1]), JSON.stringify(tmuxS('capture-pane', '-p', '-t', '=web-lnx:').trim().slice(-120))); kiem('tab terminal thứ hai cũng một dòng mỗi nhịp', c1.pos - c0.pos === 1, `${c0.pos} -> ${c1.pos}`);
  tmuxS('send-keys', '-t', '=web-lnx:', '-X', 'cancel');
  // Thanh dọc của xterm
  const vp = await f.evaluate(() => { const n = document.querySelector('.xterm-viewport'); return n ? getComputedStyle(n, '::-webkit-scrollbar').display : '?'; });
  kiem('xterm không còn rãnh thanh cuộn trống', vp === 'none', vp);
  // Thanh cuộn theo trang
  const D = `${nha('lnx')}/${DIR}`;
  await x.moTep(`${D}/dai.conf`); const ssh = p.frames().find((q) => q.url().endsWith('/ssh'));
  await p.mouse.move(5, 5); await ngu(250);
  let s = await ssh.evaluate(kieu, '.trang.hien .cm-scroller'); kiem('trình soạn: thanh 9px, ẩn khi không rê', s.cuon && s.rong === '9px' && trong(s.thumb), JSON.stringify(s));
  await x.moTep(`${D}/dai2.conf`); const bb = await k.locator('.trang.hien .cm-scroller').boundingBox(); // kiểu của thanh cuộn bị Chrome nhớ theo phần tử, nên đo rê trên một phần tử chưa đọc lần nào
   await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await ngu(300); await p.mouse.move(bb.x + bb.width / 2 + 3, bb.y + bb.height / 2 + 3); await ngu(300);
  s = await ssh.evaluate(kieu, '.trang.hien .cm-scroller'); kiem('trình soạn: hiện khi rê', !trong(s.thumb), JSON.stringify(s));
  await p.mouse.move(5, 5); await ngu(200);
  for (const [ten, duong] of [['Khung', ''], ['Jenkins', 'jenkins'], ['Secret', 'secret']]) {
    const q = await x.c.newPage(); await q.goto(URL_ + duong); await ngu(1200);
    const r = await q.evaluate(kieu, null); kiem(`${ten}: thanh 9px, ẩn khi không rê`, r.rong === '9px' && trong(r.thumb), JSON.stringify(r)); await q.close();
  }
  await p.mouse.move(5, 5); await ngu(150);
  const sd = await p.evaluate(kieu, '#st-ds'); kiem('Cây tệp: thanh 9px, ẩn khi không rê', sd.rong === '9px' && trong(sd.thumb), JSON.stringify(sd));
  // Khung xem Markdown tự có CSS riêng
  await p.fill('#st-duong', `${D}/doc.md`); await p.press('#st-duong', 'Enter'); await k.locator('.trang.hien iframe.md').waitFor({ timeout: 8000 }); await ngu(500);
  await p.mouse.move(5, 5); await ngu(250);
  const md = await (await k.locator('.trang.hien iframe.md').elementHandle()).contentFrame();
  const m = await md.evaluate(kieu, null); kiem('xem Markdown: thanh 9px, ẩn khi không rê', m.rong === '9px' && trong(m.thumb), JSON.stringify(m));
}, { han: 150000 });

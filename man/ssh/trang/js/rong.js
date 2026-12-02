// Màn rỗng (FR-68): ô tìm, tối đa 5 Host mở gần nhất (cùng danh sách ssh-gan với Khung) có nút Open, rồi mọi Host. Chỉ vẽ lại khi danh sách, chữ tìm hay Host gần đây đổi.
// GIU_SO: số terminal còn chạy trên Host của từng Host trong GIU, cầu đếm từ tmux ở Mac (AC-160). Không có số thì ghi chung chung.
let kyRong = '',
  GIU_SO = {};
const boDauR = t =>
  t
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0111/gi, 'd')
    .toLowerCase();
const veRong = () => {
  const q = boDauR($('#r-tim').value.trim()),
    gan = (nhoDoc('ssh-gan', []) || []).filter(h => MAY.some(m => m.ten === h)).slice(0, 5),
    ky = JSON.stringify([MAY, GIU, GIU_SO, q, gan, dangMo]);
  if (ky === kyRong) return;
  kyRong = ky;
  const hop = m => !q || boDauR(m.ten + ' ' + (m.dia_chi || '')).includes(q),
    dong = (m, chinh) => {
      const d = el('div', null, 'r-dong'),
        ai = el('div', null, 'r-ai'),
        giu = GIU.includes(m.ten),
        // P:655: Host còn terminal chạy trên Host thì nút là Resume
        b = el(
          'button',
          dangMo === m.ten ? 'Opening…' : giu ? 'Resume' : 'Open',
          'j-nut ' + (chinh ? 'j-nut--chinh' : 'j-nut--phu'),
        );
      d.dataset.h = m.ten;
      ai.append(el('b', m.ten), el('span', m.dia_chi || ''));
      d.append(el('span', null, 'cham' + (giu ? ' giu' : '')), ai);
      const so = GIU_SO[m.ten];
      if (giu)
        d.append(
          el('span', so ? `${so} ${so === 1 ? 'terminal' : 'terminals'} running` : 'Terminals still running', 'r-meta'),
        );
      b.type = 'button';
      b.setAttribute('aria-label', (giu ? 'Resume ' : 'Open ') + m.ten);
      d.append(b);
      d.onclick = () => {
        nhoGhi('ssh-gan', [m.ten, ...(nhoDoc('ssh-gan', []) || []).filter(x => x !== m.ten)].slice(0, 5));
        mo(m.ten);
      };
      return d;
    };
  const g = $('#r-gan'),
    t = $('#r-tat'),
    dsG = gan.map(h => MAY.find(m => m.ten === h)).filter(hop),
    dsT = MAY.filter(hop);
  g.replaceChildren(el('div', 'Recent', 'r-nhom'), ...dsG.map((m, i) => dong(m, !i)));
  g.hidden = !dsG.length;
  t.replaceChildren(
    el('div', `All Hosts (${MAY.length})`, 'r-nhom'),
    ...dsT.map(m => dong(m, !dsG.length && m === dsT[0])),
  );
  if (!dsT.length)
    t.append(el('p', MAY.length ? 'No matching Hosts.' : 'Add Hosts to ~/.ssh/config on this Mac, then reopen Jig.'));
};
$('#r-tim').oninput = () => veRong();
$('#r-tim').onkeydown = e => {
  const d = $('#rong .r-dong');
  if (e.key === 'Enter' && d) {
    e.preventDefault();
    d.click();
  } else if (e.key === 'ArrowDown' && d) {
    e.preventDefault();
    d.querySelector('button').focus();
  } else if (e.key === 'Escape' && e.target.value) {
    e.preventDefault();
    e.target.value = '';
    veRong();
  }
};
$('#rong').addEventListener('keydown', e => {
  if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.target.tagName !== 'BUTTON') return;
  e.preventDefault();
  const n = [...$('#rong').querySelectorAll('.r-dong button')],
    i = n.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
  (n[i] || $('#r-tim')).focus();
});
// P:657: Host missing? Open ~/.ssh/config: cầu mở tệp bằng trình soạn chữ của Mac (open -t). Không mở được thì chép đường dẫn và nói ra.
$('#r-config').onclick = async () => {
  const r = await gui('/ssh/mo-config', {}).catch(() => ({ loi: 'Jig cannot be reached.' }));
  if (r.ok) {
    const t = 'Opened ' + r.duong + ' in your text editor. Save it, and new Hosts show here.';
    if (CHA && parent.baoNho) parent.baoNho(t);
    else bao(t);
    nap().catch(() => {});
    return;
  }
  const c = !!r.duong && typeof chepChu === 'function' && (await chepChu(r.duong));
  bao(r.loi + (c ? ' The path is copied.' : ''), true);
};

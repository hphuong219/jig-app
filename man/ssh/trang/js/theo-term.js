// Dải này hiện cả lúc xem tệp, nên reveal phải theo chỗ người dùng đang đứng. WebKit không focus nút khi bấm, nên activeElement vẫn là chỗ cũ.
let vungCuoi = '';
addEventListener(
  'focusin',
  e => {
    const t = e.target;
    if (t.closest && t.closest('.cm-editor')) vungCuoi = 'tep';
    else if (laTerm(t)) vungCuoi = 'term';
  },
  true,
);
const tepDangDung = () => {
  const b = tabHien(),
    a = document.activeElement,
    v = laTerm(a) ? 'term' : a && a.closest && a.closest('.cm-editor') ? 'tep' : vungCuoi;
  return b && (!termHien() || v !== 'term') ? b : null;
};
const hienTrongCay = async d => {
  const t = ft(chon),
    g = t.duong.replace(/\/$/, ''),
    cha = d.replace(/\/[^/]*$/, '') || '/';
  if (d.startsWith(g + '/')) {
    let c = g;
    for (const x of cha
      .slice(g.length + 1)
      .split('/')
      .filter(Boolean)) {
      c += '/' + x;
      await moCay(chon, c);
    }
  } else await napTep(cha);
  if (CHA) parent.postMessage({ ssh: 'hien-cay', duong: d }, CHA);
};
const theoTerm = async () => {
  const b = tepDangDung();
  if (b) {
    bao('');
    return hienTrongCay(b.duong);
  }
  if (!PHIEN[chon]) return;
  const r = await gui('/ssh/cwd', { host: chon });
  if (r.loi) return bao(r.loi, true);
  bao('');
  napTep(r.duong);
};
// ttyd đọc tuỳ chọn từ query mỗi lần nối, nên đổi theme chỉ cần nạp lại khung: Phiên nằm ở tmux, không mất gì. Đường pty đổi màu tại chỗ (pty.js, nơi có MAU_TM).
const urlTerm = k => {
  const s = getComputedStyle(document.documentElement),
    g = typeof gdDoc === 'function' ? gdDoc() : null;
  return (
    k.url +
    '?theme=' +
    encodeURIComponent(
      JSON.stringify(Object.fromEntries(MAU_TM.map(t => [t, s.getPropertyValue('--tm-' + t).trim()]))),
    ) +
    // FR-125: font và cỡ người dùng chọn; mặc định thì ttyd giữ Menlo 13 của nó
    (g && (g.font !== 'Menlo' || g.tco !== 13)
      ? '&fontSize=' + g.tco + '&fontFamily=' + encodeURIComponent(gdFont(g))
      : '')
  );
};
const napLaiTerm = () =>
  document.querySelectorAll('#khung>iframe').forEach(f => {
    const k = PHIEN[f.dataset.h];
    if (k) {
      delete f.dataset.xong;
      f.src = urlTerm(k);
    }
  });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', napLaiTerm);
// FR-125: chỉ nạp lại khi font hay cỡ đổi thật (Appearance còn mục khác)
if (typeof gdNghe === 'function') {
  const ky = g => g.font + g.tco;
  let cu = ky(gdDoc());
  gdNghe(g => {
    if (ky(g) === cu) return;
    cu = ky(g);
    napLaiTerm();
  });
}

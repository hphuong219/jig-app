// Lệnh lưu sẵn của từng Host. Insert gõ lệnh vào terminal mà không bấm Enter: người dùng đọc lại rồi tự chạy.
let LC = null;
const lcBao = (s, nang) => {
  const b = LC.querySelector('[data-bao]');
  b.textContent = s || '';
  b.classList.toggle('nang', !!nang);
};
const goLenh = async id => {
  const h = LC && !LC.hidden ? LC.dataset.h : chon;
  if (!PHIEN[h]) return bao('Open a Host first.', true);
  const r = await gui('/ssh/lenh-luu/go', { host: h, id });
  if (r.loi) return LC && !LC.hidden ? lcBao(r.loi, true) : bao(r.loi, true);
  dongLenh(false);
  hienTerm();
};
const lcDs = r => {
  const u = LC.querySelector('.pt-ds'),
    ds = r.lenh || [];
  u.replaceChildren(
    ...ds.map(x => {
      const li = el('li'),
        t = el('span', null, 'ten');
      t.append(el('b', x.ten), el('code', x.lenh));
      t.title = x.lenh;
      li.append(t);
      const g = el('button', 'Insert', 'nho j-nut j-nut--lang');
      g.type = 'button';
      g.title = 'Type it into the terminal without pressing Enter';
      g.onclick = () => goLenh(x.id);
      const d = el('button', '×', 'nho j-nut j-nut--lang');
      d.type = 'button';
      d.setAttribute('aria-label', 'Delete ' + x.ten);
      d.onclick = () =>
        haiLan(d, 'Delete?', async () => {
          lcDs(await gui('/ssh/lenh-luu/xoa', { host: LC.dataset.h, id: x.id }));
        });
      li.append(g, d);
      return li;
    }),
  );
  if (!ds.length) u.append(el('li', 'No saved commands yet.', 'goi'));
};
const taoLenh = () => {
  const p = el('div', null, 'pt');
  p.id = 'lc';
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', 'Saved commands');
  p.hidden = true;
  p.innerHTML =
    '<div class="pt-dau"><h2>Saved commands</h2><span class="day"></span><button type="button" class="nho j-nut j-nut--lang" data-dong aria-label="Close Saved commands">×</button></div><ul class="pt-ds"></ul><form class="pt-f"><label class="pt-rong">Name<input class="j-o" name="ten" autocomplete="off" maxlength="60"></label><label class="pt-rong">Command<input class="j-o j-o--mono" name="lenh" autocomplete="off" spellcheck="false" maxlength="2000"></label><p class="goi pt-rong">Insert types the command into the terminal without pressing Enter. Do not save passwords: commands are kept on this Mac as plain text.</p><button class="j-nut j-nut--chinh pt-rong">Save command</button></form><p class="goi" data-bao role="status"></p>';
  const f = p.querySelector('form');
  p.querySelector('[data-dong]').onclick = () => dongLenh(true);
  p.onkeydown = e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      dongLenh(true);
    }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const nut = f.querySelector('.j-nut--chinh');
    nut.disabled = true;
    lcBao('');
    try {
      const k = await gui('/ssh/lenh-luu', { host: LC.dataset.h, ten: f.ten.value, lenh: f.lenh.value });
      if (k.loi) return lcBao(k.loi, true);
      f.reset();
      lcDs(k);
      f.ten.focus();
    } finally {
      nut.disabled = false;
    }
  };
  document.body.append(p);
  return p;
};
const nutPhien = () => {
  const n = $('#t-menu');
  return n && n.hidden ? $('#t-claude') : n;
};
const dongLenh = ve => {
  if (!LC || LC.hidden) return;
  LC.hidden = true;
  if (ve) {
    const n = nutPhien();
    if (n) n.focus();
    else vaoTerm();
  }
};
const moLenh = async () => {
  if (!PHIEN[chon]) return bao('Open a Host first.', true);
  if (!LC) LC = taoLenh();
  if (!LC.hidden && LC.dataset.h === chon) return dongLenh(true);
  LC.dataset.h = chon;
  lcBao('');
  LC.hidden = false;
  // AC-182: nút Commands cũ đã thành nút Claude; bảng mở dưới nút Session ▾, hay dưới nút Claude cạnh nó khi Session ▾ ẩn (FR-62 sửa 25/11)
  const n = nutPhien(),
    r = n ? n.getBoundingClientRect() : { bottom: 40, top: 40, right: innerWidth - 8 },
    c = LC.offsetHeight;
  LC.style.right = Math.max(8, innerWidth - r.right) + 'px';
  LC.style.top = (r.bottom + 4 + c > innerHeight ? Math.max(8, r.top - 4 - c) : r.bottom + 4) + 'px';
  LC.querySelector('[name=ten]').focus();
  lcDs(await lay('/ssh/lenh-luu?host=' + encodeURIComponent(chon)));
};
// AC-182 (FR-86): nút Claude ở chỗ nút Commands cũ trên hàng tab: mở một tab Claude mới ở thư mục Explorer đang trỏ; Explorer chưa có đường thì home, như Open Claude in Folder.
const thuMucClaude = () => (chon && FT[chon] && FT[chon].duong) || '';
// FR-116: chú thích của + ghi đường đầy đủ terminal mới sẽ mở.
const goiYMoi = () =>
  'New terminal in ' + (thuMucClaude() || 'your home folder') + ' (⌘T). Right-click for New Terminal at Home.';
const datClaude = () => {
  const m = $('.nut-moi');
  if (m && m.title !== goiYMoi()) m.title = goiYMoi();
  const n = $('#t-claude');
  if (!n) return;
  const s = 'New Claude session in ' + (thuMucClaude() || 'your home folder');
  if (n.title === s) return;
  n.title = s;
  n.setAttribute('aria-label', s);
};
const moClaude = () => {
  if (!PHIEN[chon]) return bao('Open a Host first.', true);
  tabLam('claude', '', false, thuMucClaude());
};

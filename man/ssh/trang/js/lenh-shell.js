const vaoNoi = () => {
  const b = tabHien();
  if (b && b.ed && !b.md && !(termHien() && vungCuoi === 'term')) b.ed.focus();
  else vaoKhung(khungHien());
};
const LENH_KHUNG = {
  // Bảng lệnh gửi focus ngay sau lệnh (Close Tab): hộp thoại vừa mở thì con trỏ ở lại hộp, không thì Enter và Esc rơi vào tệp hay terminal (FR-69)
  focus() {
    if (!HOP) return vaoNoi();
    if (!$('#hop').contains(document.activeElement)) ($('#hop-nut .chinh') || $('#hop-nut button')).focus();
  },
  // Cmd+J: bố cục editor thì đưa terminal về panel; bố cục panel thì ẩn hay hiện panel. Không có tệp thì panel chiếm cả vùng, không ẩn được.
  panel() {
    if (!PHIEN[chon]) return;
    if (boCuc() === 'editor') return doiBo('panel');
    if (!ft(chon).tabs.length) return vaoTerm();
    PN_AN = !PN_AN;
    ve();
    PN_AN ? vaoNoi() : vaoTerm();
  },
  'bo-editor'() {
    if (PHIEN[chon]) doiBo('editor');
  },
  'bo-panel'() {
    if (PHIEN[chon]) doiBo('panel');
  },
  dong() {
    if (HOP) return;
    const a = document.activeElement,
      k = PHIEN[chon];
    if (k && k.tabs.length > 1 && (laTerm(a) || (boCuc() === 'editor' && termHien()))) {
      const x = $('#ttabs .ttab[aria-selected="true"] .tab-x');
      if (x) return x.click();
    }
    const x = $('#tabs .tab[aria-selected="true"] .tab-x');
    if (x) x.click();
  },
  // FR-138: Close All Files, Close Files to the Left, to the Right, tính theo tệp đang xem
  'dong-nhieu'(v) {
    dongNhieu(String(v), tabHien());
  },
  'term-moi'() {
    if (PHIEN[chon]) tabLam('moi');
  },
  'term-nha'() {
    if (PHIEN[chon]) tabLam('moi', '', false, '');
  },
  'term-ten'() {
    if (!PHIEN[chon]) return;
    if (!termHien()) hienTab('');
    setTimeout(() => {
      const b = $('#ttabs .ttab[aria-selected="true"] .tab-ten') || $('#ttabs .tab-ten');
      if (b && b.suaTen) b.suaTen();
    }, 50);
  },
  'term-tab'(v) {
    const ds = (PHIEN[chon] && PHIEN[chon].tabs) || [];
    if (ds.length < 2) return hienTerm();
    const i = ds.findIndex(t => t.dang);
    tabLam('chon', ds[(i + v + ds.length) % ds.length].id);
  },
  cwd() {
    theoTerm();
  },
  // FR-118: shell báo Explorer ẩn hay hiện
  ben(v) {
    const an = !!(v && v.an);
    if (an !== BEN_AN) {
      BEN_AN = an;
      kyTerm = '';
      ve();
    }
  },
  // P:1057: ⌘⌥→ / ⌘⌥← sang Host đang mở kế bên, theo thứ tự danh sách Phiên ở cột bên
  host(v) {
    const l = Object.keys(PHIEN);
    if (l.length < 2) return vaoNoi();
    const i = l.indexOf(chon);
    mo(l[(i + (v < 0 ? -1 : 1) + l.length) % l.length]);
  },
  cong() {
    moCong(true);
  },
  'lenh-luu'() {
    moLenh();
  },
  'lenh-go'(id) {
    goLenh(String(id));
  },
  async 'chep-term'() {
    if (!PHIEN[chon]) return;
    const t = PHIEN[chon].tabs.find(x => x.dang),
      r = await gui('/ssh/chep-term', { host: chon, tab: t ? t.id : '' });
    if (r.loi) bao(r.loi, true);
    else {
      bao('');
      if (parent.baoNho) parent.baoNho('Copied ' + r.so + (r.so === 1 ? ' character' : ' characters'));
    }
    vaoTerm();
  },
  async han(g) {
    const r = await gui('/ssh/gia-han', { host: chon, gio: g });
    if (r.loi) return bao(r.loi, true);
    bao('This Session now ends in ' + han(Math.round(g * 60)) + '.');
    nap();
  },
  // Ctrl+Tab: bố cục panel đi qua Tab tệp; bố cục editor đi qua cả Tab tệp lẫn tab terminal trên cùng hàng.
  tab(v) {
    const t = ft(chon),
      k = PHIEN[chon],
      ed = boCuc() === 'editor',
      dt = ed && k ? k.tabs : [],
      ds = [...t.tabs.map(b => 'f' + b.duong), ...dt.map((x, i) => 't' + i)];
    if (!ds.length) return;
    const i = ds.indexOf(tabHien() ? 'f' + t.hien : 't' + dt.findIndex(x => x.dang)),
      m = ds[(Math.max(i, 0) + (i < 0 ? 0 : v) + ds.length) % ds.length];
    if (m[0] === 'f') return hienTab(m.slice(1));
    const x = dt[+m.slice(1)];
    if (x.dang) return hienTerm();
    raTerm(t);
    tabLam('chon', x.id);
  },
  luu() {
    const b = tabHien();
    if (b) luu(b);
  },
  tim() {
    const b = tabHien();
    if (b && b.ed) b.ed.tim();
  },
  // Đi qua đúng nút trong menu, nên Reload from Host vẫn hỏi bằng hộp thoại của FR-69 khi có thay đổi chưa lưu (FR-21).
  'tep-nut'(k) {
    const b = tabHien(),
      n = b && b.tepNut[k];
    if (!n || n.style.display === 'none') return;
    n.click();
  },
  'dong-so'(n) {
    const b = tabHien();
    if (!b || !b.ed) return;
    const d = b.ed.view.state.doc,
      l = d.line(Math.min(Math.max(1, n), d.lines));
    b.ed.view.dispatch({ selection: { anchor: l.from }, scrollIntoView: true });
    b.ed.focus();
  },
  noi() {
    if (PHIEN[chon] && PHIEN[chon].dut) $('#t-noi').click();
  },
  ngat() {
    if (!PHIEN[chon]) return vaoNoi();
    hoiPhien('ngat', vaoNoi);
  },
  het() {
    if (!PHIEN[chon] || !GIU_HOST) return vaoNoi();
    hoiPhien('het', vaoNoi);
  },
  rieng() {
    if (PHIEN[chon]) $('#t-tab').click();
  },
  // ⌘⇧N, Bảng lệnh (FR-90): tab terminal đang chọn ra cửa sổ riêng
  tach() {
    const k = PHIEN[chon],
      t = k && k.tabs.find(x => x.dang);
    if (!k) return vaoNoi();
    if (!t) return bao(coTach() || 'No terminal tab to move.', true);
    tachTab(t.id);
  },
};
addEventListener('message', e => {
  if (!CHA || e.source !== parent || e.origin !== CHA || !e.data) return;
  const m = e.data;
  if (m.jig === 'lenh' && LENH_KHUNG[m.k]) return LENH_KHUNG[m.k](m.v);
  if (m.ssh === 'hoi') return baoTep();
  if (m.ssh !== 'tep' || !PHIEN[chon]) return;
  const it = LEN.find(x => x.id === m.id);
  if (m.lam === 'vao') napTep(String(m.duong || ''));
  else if (m.lam === 'moCay') moCay(chon, String(m.duong));
  else if (m.lam === 'gap') gapCay(chon, String(m.duong));
  else if (m.lam === 'moi') lamMoi(String(m.host), String(m.duong));
  else if (m.lam === 'daTao') daTao(String(m.host), String(m.cha), String(m.duong), m.kieu);
  else if (m.lam === 'daDoiTen') daDoiTen(String(m.host), String(m.cu), String(m.moi));
  else if (m.lam === 'daXoa') daXoa(String(m.host), String(m.duong));
  else if (m.lam === 'term') tabLam('moi', '', false, String(m.duong));
  else if (m.lam === 'claude') tabLam('claude', '', false, String(m.duong));
  else if (m.lam === 'moDuong') moDuong(String(m.duong), +m.dong || 0);
  else if (m.lam === 'tai') taiVe(String(m.duong), !!m.thu_muc);
  else if (m.lam === 'len') themLen(m.files || [], m.thu_muc);
  else if (m.lam === 'ghiDe' && it) {
    it.de = true;
    it.tt = 'cho';
    chayLen();
  } else if (m.lam === 'bo' && it) boLen(it);
  else if (m.lam === 'huy' && lenDang) lenDang.abort();
});
addEventListener(
  'keydown',
  e => {
    if (
      !doi ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.isComposing ||
      !(e.target.tagName === 'BODY' || laTerm(e.target))
    )
      return;
    const k =
      e.key === 'Enter'
        ? '\r'
        : e.key === 'Tab'
          ? '\t'
          : e.key === 'Backspace'
            ? '\x7f'
            : [...e.key].length === 1
              ? e.key
              : '';
    if (!k) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    goCho = k === '\x7f' && goCho ? [...goCho].slice(0, -1).join('') : goCho + k;
  },
  true,
);
window.soChuaLuu = () => Object.keys(FT).reduce((n, h) => n + soDoi(h), 0);
addEventListener('beforeunload', e => {
  if (Object.keys(FT).some(soDoi) || lenDang) {
    e.preventDefault();
    e.returnValue = '';
  }
});
$('#t-menu').onclick = () => ($('#m-phien').hidden ? moMenu() : dongMenu(true));
$('#t-menu').onkeydown = e => {
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && $('#m-phien').hidden) {
    e.preventDefault();
    moMenu();
  }
};
$('#m-phien').addEventListener('keydown', phimMenu);
$('#hop').addEventListener('keydown', phimHop);
// Cú bấm thứ hai của bấm đúp rơi vào nền hay thân hộp thoại thì không được kéo con trỏ ra body: phím Enter, Esc phải còn tới phimHop (FR-69).
$('#hop').addEventListener('mousedown', e => {
  if (!e.target.closest('button')) e.preventDefault();
});
addEventListener('mousedown', e => {
  if (!e.target.closest('.phien-mo')) dongMenu(false);
});
addEventListener('blur', () => dongMenu(false));
$('#t-them').onclick = async () => {
  await gui('/ssh/gia-han', { host: chon });
  nap();
};
$('#t-noi').onclick = async () => {
  const r = await gui('/ssh/noi-lai', { host: chon, cay: ft(chon).duong || '' });
  if (r.loi) bao(r.loi, true);
  await nap();
  hienTerm();
};

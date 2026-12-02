// ── Tab terminal ra cửa sổ riêng (FR-90, AC-186, AC-187). App mở một NSWindow chứa trang /ssh/tach?host=&tab=, trang đó nối /ssh/pty với tach=1
// vào đúng cửa sổ tmux của tab: không mở phiên SSH mới, chữ đang chạy vẫn chạy. Cầu ghi tab đó vào phien[h].tach, cửa sổ này thôi hiện nó.
// Đóng cửa sổ phụ thì trang phụ gửi {"t":"ve"}, cầu bỏ dấu, tab hiện lại ở đây. Chỉ đường pty và chỉ trong app (webkit.messageHandlers.jigCuaSo).
// 'host\nid' -> lúc bấm tách. Cầu ghi dấu khi trang phụ nối xong; trong lúc chờ, tab đã thôi hiện ở đây
const TACH_CHO = {};
// quá chừng này mà cầu chưa ghi (app không mở được cửa sổ) thì tab hiện lại
const TACH_CHO_MS = 3000;
// host -> id tab đã xin cầu chọn thay cho tab vừa tách: không xin lại mỗi ảnh
const DOI_TACH = {};
// Tin cho app. Ngoài app (trình duyệt, test không có app) thì không có handler: trả false, không báo gì.
const baoCuaSo = m => {
  try {
    window.webkit.messageHandlers.jigCuaSo.postMessage(m);
    return true;
  } catch {
    return false;
  }
};
// Lý do không tách được, rỗng là tách được. Ghi vào title của mục bị mờ.
const coTach = () =>
  !PTY
    ? 'Separate windows need the built-in terminal. Jig is running with CAU_TERM=ttyd.'
    : !(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.jigCuaSo)
      ? 'Separate windows work only in the Jig app.'
      : '';
// Phiên theo cầu, bỏ tab đang ở cửa sổ riêng. so là số của tab trong cả Phiên (soTab, FR-114), để tên mặc định Terminal N không đổi khi tab khác rời đi hay đóng.
const tabCon = phien =>
  Object.fromEntries(
    Object.entries(phien || {}).map(([h, p]) => {
      const so = soTab(h, p.tabs || []),
        tach = [...(p.tach || [])],
        tabs = (p.tabs || []).map((t, i) => ({ ...t, so: so(t) || i + 1 }));
      tabs.forEach(t => {
        const c = TACH_CHO[h + '\n' + t.id];
        if (c && Date.now() - c < TACH_CHO_MS && !tach.includes(t.id)) tach.push(t.id);
      });
      return [
        h,
        {
          ...p,
          tach,
          tat_ca: tabs.length,
          tabs: tabs.filter(t => !tach.includes(t.id)),
          tabs_tach: tabs.filter(t => tach.includes(t.id)),
        },
      ];
    }),
  );
// Tab đang chọn của Host vừa ra cửa sổ riêng: chọn tab còn lại đầu tiên, ở đây ngay và ở cầu (phiên gốc), để khung xem của cửa sổ này đổi theo.
const doiTabTach = () =>
  Object.entries(PHIEN).forEach(([h, p]) => {
    if (!p.tach.length || !p.tabs.length || p.tabs.some(t => t.dang)) return;
    const t = p.tabs[0];
    t.dang = true;
    if (DOI_TACH[h] === t.id) return;
    DOI_TACH[h] = t.id;
    gui('/ssh/tab', { host: h, lam: 'chon', id: t.id }).catch(() => {});
  });
// Tách một tab của Host đang chọn. keo: thả ra ngoài cửa sổ (AC-187); app xét chỗ thả, trong cửa sổ thì bỏ qua, nên không giấu tab trước.
const tachTab = (id, keo) => {
  const ly = coTach(),
    k = PHIEN[chon],
    t = k && k.tabs.find(x => x.id === id);
  if (!t) return;
  if (ly) return bao(ly, true);
  // ⌘⇧N lúc đang gõ tên tab: lưu tên trước, để hàng tab vẽ lại ngay, tab đã tách thôi hiện ở đây
  if (suaTen) suaTen.ket(true);
  baoCuaSo({ lam: 'tach', host: chon, tab: t.id, ten: t.ten || 'Terminal ' + t.so, keo: !!keo });
  if (keo) return;
  TACH_CHO[chon + '\n' + t.id] = Date.now();
  setTimeout(() => ANH && apDung(ANH), TACH_CHO_MS + 50);
  if (ANH) apDung(ANH);
};
// Đưa tab đang ở cửa sổ riêng về đây: app đóng cửa sổ phụ theo đúng đường của ⌘W (trang phụ báo cầu {"t":"ve"} trước).
const veTab = (h, id) => baoCuaSo({ lam: 've', host: h, tab: id });
// Mọi terminal của Host đang ở cửa sổ riêng: giữa vùng terminal là một khối nói điều đó, mỗi cửa sổ phụ một nút đưa về, và New Terminal.
const veTachRong = (k, th) => {
  let d = $('#tach-rong');
  const hien = !!k && th && !k.tabs.length && !!k.tat_ca;
  if (!hien) {
    if (d) d.remove();
    return;
  }
  const o = $(boCuc() === 'editor' ? '#ed-than' : '#pn-than'),
    ky = JSON.stringify([chon, k.tabs_tach.map(t => [t.id, t.ten, t.so])]);
  if (d && d.parentNode === o && d.dataset.ky === ky) return;
  if (d) d.remove();
  d = el('div', null, 'tach-rong');
  d.id = 'tach-rong';
  d.dataset.ky = ky;
  d.setAttribute('role', 'status');
  const hop = el('div', null, 'tach-hop');
  hop.append(
    el(
      'p',
      k.tat_ca === 1 ? 'This terminal is in a separate window.' : 'All terminals are in separate windows.',
      'tach-cau',
    ),
  );
  const hang = el('div', null, 'tach-nut');
  k.tabs_tach.forEach(t => {
    const ten = t.ten || 'Terminal ' + t.so,
      b = el('button', 'Bring back ' + ten, 'j-nut j-nut--phu');
    b.type = 'button';
    b.title = 'Close its window and show it here';
    b.onclick = () => veTab(chon, t.id);
    hang.append(b);
  });
  const m = el('button', 'New Terminal', 'j-nut j-nut--chinh');
  m.type = 'button';
  m.title = 'New terminal (⌘T)';
  m.onclick = () => tabLam('moi');
  hang.append(m);
  hop.append(hang);
  d.append(hop);
  o.append(d);
};
// Menu chuột phải của tab terminal: Move to New Window (mờ kèm lý do khi không tách được), Rename, Close.
// MT_VE: con trỏ về đâu khi Esc; tab terminal thì về terminal, Tab tệp thì về tab (FR-138).
let MT = null,
  MT_VE = null;
// Bấm ra ngoài hay cửa sổ mất focus thì đóng. Chỉ nghe lúc menu mở.
const ngoaiMenuTab = e => {
  if (MT && !MT.contains(e.target)) dongMenuTab(false);
};
const roiMenuTab = () => dongMenuTab(false);
const dongMenuTab = ve => {
  if (!MT) return;
  const tra = MT_VE || vaoTerm;
  MT.remove();
  MT = null;
  removeEventListener('mousedown', ngoaiMenuTab, true);
  removeEventListener('blur', roiMenuTab);
  if (ve) tra();
};
// Menu nổi ở hàng tab terminal: chuột phải trên một tab, hay trên nút + (FR-116); và ở Tab tệp (FR-138). cac: [chu, phim, lam, tat]. tra: con trỏ về đâu khi Esc.
const menuNoi = (e, d, nhan, cac, tra) => {
  e.preventDefault();
  dongMenuTab(false);
  const m = el('div', null, 'j-menu menu-tab');
  m.setAttribute('role', 'menu');
  m.setAttribute('aria-label', nhan);
  const muc = (chu, phim, lam, tat) => {
    const n = el('button', null, tat ? 'tat' : '');
    n.type = 'button';
    n.setAttribute('role', 'menuitem');
    n.tabIndex = -1;
    n.append(el('span', chu, 'muc-chu'));
    if (phim) n.append(el('kbd', phim, 'j-phim'));
    if (tat) {
      n.setAttribute('aria-disabled', 'true');
      n.title = tat;
    }
    n.onclick = () => {
      if (tat) return;
      dongMenuTab(false);
      lam();
    };
    m.append(n);
    return n;
  };
  cac.forEach(c => muc(...c));
  m.addEventListener('keydown', v => {
    const ns = [...m.querySelectorAll('[role=menuitem]')],
      i = ns.indexOf(document.activeElement);
    if (v.key === 'Escape') {
      v.preventDefault();
      v.stopPropagation();
      dongMenuTab(true);
    } else if (v.key === 'ArrowDown' || v.key === 'ArrowUp') {
      v.preventDefault();
      ns[(i + (v.key === 'ArrowDown' ? 1 : -1) + ns.length) % ns.length].focus();
    } else if (v.key === 'Tab') dongMenuTab(false);
  });
  const r = d.getBoundingClientRect();
  m.style.left = Math.round(e.clientX || r.left) + 'px';
  m.style.top = Math.round(e.clientY || r.bottom) + 'px';
  document.body.append(m);
  MT = m;
  MT_VE = tra;
  addEventListener('mousedown', ngoaiMenuTab, true);
  addEventListener('blur', roiMenuTab);
  m.querySelector('[role=menuitem]').focus();
};
const moMenuTab = (e, x, d, b) => {
  const ds = (PHIEN[chon] && PHIEN[chon].tabs) || [];
  menuNoi(e, d, 'Terminal ' + (x.ten || x.so), [
    ['Move to New Window', '⌘⇧N', () => tachTab(x.id), coTach()],
    // Hàng tab có thể đã vẽ lại từ lúc menu mở (tab vừa mở báo về Host, Phiên đổi trạng thái): lấy tab đang có, không lấy phần tử lúc mở menu
    [
      'Rename',
      '',
      () => {
        const n = [...$('#ttabs').querySelectorAll('.ttab')].find(y => y.dataset.id === x.id);
        if (n) n.querySelector('.tab-ten').suaTen();
      },
    ],
    ...(ds.length > 1 ? [['Close', '⌘W', () => dongTerm(x, b.textContent)]] : []),
  ]);
};
// FR-116: menu của nút +. Mặc định mở ở thư mục của Explorer; ở Home phải chọn.
const moMenuMoi = (e, d) =>
  menuNoi(e, d, 'New terminal', [
    ['New Terminal', '⌘T', () => tabLam('moi')],
    ['New Terminal at Home', '', () => tabLam('moi', '', false, '')],
  ]);

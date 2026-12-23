// ── Phiên (FR-63, FR-64): trạng thái bằng chữ, menu Session, hộp thoại xác nhận. Ba thứ cùng đọc ttPhien nên chữ trên thanh, menu và hộp thoại không lệch nhau.
let GIU_HOST = true,
  HOP = null;
const conLai = m => (m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' m' : m + ' m');
// Giờ còn lại chỉ hiện (kèm Extend) khi dưới GAN_HET phút (FR-63 sửa theo AC-150).
const GAN_HET = 15;
const soTerm = n => n + ' ' + (n === 1 ? 'terminal' : 'terminals');
// k là Phiên từ /ssh/trang-thai. ket_noi do cầu tính (dang, xong, lai, dut); cầu cũ chưa có thì suy từ dut và tu_noi như trước.
const ttPhien = k => {
  const tt = k.ket_noi || (k.dut ? (k.tu_noi ? 'lai' : 'dut') : 'xong'),
    it = k.con_phut < GAN_HET,
    g = GIU_HOST ? k.giu_tren_host : false;
  return {
    tt,
    chu: {
      dang: 'Connecting',
      xong: 'Connected',
      lai: `Reconnecting (${Math.max(1, k.lan_noi || 0)} of ${k.toi_da_noi || 8})`,
      dut: 'Disconnected',
    }[tt],
    kieu: { dang: 'tin', xong: 'ok', lai: 'vua', dut: 'nang' }[tt],
    ic: { dang: '○', xong: '●', lai: '↻', dut: '✕' }[tt],
    giu:
      g === true
        ? [
            'Keeps running on Host',
            'Keeps running',
            'This Host has tmux: terminals keep running when you disconnect, close Jig or lose the network.',
          ]
        : g === false
          ? [
              'Stops when disconnected',
              'Stops on disconnect',
              'This Host has no tmux: what runs in its terminals stops when the connection closes.',
            ]
          : null,
    giuNang: g === false,
    gio: Number.isFinite(k.con_phut) ? conLai(k.con_phut) + ' left' : 'End time unknown', // AC-768: cầu chưa đọc được mốc thì không có con_phut
    it,
    them: it && tt !== 'lai' && tt !== 'dut',
    noi: tt === 'lai' || tt === 'dut',
  };
};
// Cụm Phiên (AC-150): Connected thì không hiện gì về kết nối. Đứt hay đang nối lại: chấm #t-noi (đỏ, vàng), bấm là Reconnect.
// chuPhien là chữ đầy đủ (Disconnected · Keeps running on Host · 3 h 59 m left): ở title, aria-label của chấm, dòng đầu menu Session, vùng status ẩn #t-phien.
const chuPhien = t => [t.chu, t.giu && t.giu[0], t.gio].filter(Boolean).join(' · ');
const veThanh = k => {
  const t = ttPhien(k),
    b = $('#t-tt'),
    h = $('#t-han'),
    n = $('#t-noi'),
    du = chuPhien(t);
  b.className = 'phien-tt phien-tt--' + t.kieu;
  b.dataset.tt = t.tt;
  $('#t-tt-ic').textContent = t.ic;
  $('#t-tt-chu').textContent = t.chu;
  $('#t-giu').textContent = t.giu ? t.giu[0] : '';
  $('#t-gio').textContent = t.gio;
  h.hidden = !t.it;
  h.textContent = t.gio;
  $('#t-them').hidden = !t.them;
  $('#t-them').title =
    (Number.isFinite(k.con_phut) ? 'Session ends in ' + conLai(k.con_phut) : 'Session end time unknown') +
    '. Add ' +
    gio(k.han_phut) +
    '.';
  n.hidden = !t.noi;
  n.className = 'cham-noi cham-noi--' + t.kieu;
  n.title = du + '. Click to reconnect.';
  n.setAttribute('aria-label', 'Reconnect. ' + du);
};
const mucPhien = k => {
  const t = ttPhien(k),
    ds = [];
  if (t.noi) ds.push({ id: 'noi', chu: 'Reconnect', ta: 'Run ssh again in every terminal.' });
  ds.push({
    id: 'them',
    chu: 'Extend…',
    ta: `${Number.isFinite(k.con_phut) ? 'Session ends in ' + conLai(k.con_phut) : 'Session end time unknown'}. Add time.`,
  });
  // AC-182: nút Commands trên hàng tab nay là nút Claude; lệnh lưu sẵn vào từ đây (và Bảng lệnh: Insert Saved Command, Manage Saved Commands)
  ds.push({
    id: 'lenh',
    chu: 'Saved Commands…',
    ta: 'Commands kept for this Host. Insert types one without pressing Enter.',
  });
  ds.push({
    id: 'ngat',
    chu: 'Disconnect',
    ta: t.giuNang
      ? 'Close the connection. This Host has no tmux: terminals stop.'
      : t.giu
        ? 'Close the connection. Terminals keep running on the Host.'
        : 'Close the connection to this Host.',
  });
  if (GIU_HOST && !t.giuNang)
    ds.push({
      id: 'het',
      chu: 'End on Host…',
      ta: "Stop everything in this Session's terminals, then disconnect.",
      nguy: true,
    });
  return ds;
};
// Nội dung hộp thoại: câu hậu quả có số, nút ghi đúng động từ. chinh là nút Enter chọn; End on Host không có nút chinh nên Enter không kết thúc gì.
const noiHop = (loai, h, k, luu) => {
  const t = ttPhien(k),
    n = soTerm((k.tabs && k.tabs.length) || 1),
    cl = luu ? `${luu} unsaved ${luu === 1 ? 'file stays' : 'files stay'} open in Jig. Open ${h} again to save.` : '';
  if (loai === 'ngat')
    return {
      tua: `Disconnect ${h}?`,
      cau: [
        t.giuNang
          ? `Your terminals will stop. This Host has no tmux, so what runs in ${n} ends when you disconnect.`
          : t.giu
            ? `${n} will keep running on ${h}${(k.tabs || []).some(x => /^claude\b/i.test(x.ten || '')) ? ' (Claude Code too)' : ''}. Open the Host again to continue where you left off.`
            : `This closes ${n} on ${h}.`,
        cl,
      ],
      nut: [
        { chu: 'Cancel' },
        { chu: 'Disconnect', lop: t.giuNang ? 'j-nut--nguy' : 'j-nut--chinh', lam: 'ngat', chinh: true },
      ],
    };
  if (loai === 'het')
    return {
      tua: `End everything on ${h}?`,
      cau: [`This stops what is running in ${n} on ${h}, then disconnects:`, cl],
      ds: (k.tabs || []).map(
        (x, i) => x.ten || 'Terminal ' + ((typeof SO_TAB !== 'undefined' && SO_TAB[h] && SO_TAB[h].id[x.id]) || i + 1),
      ),
      nut: [{ chu: 'Cancel' }, { chu: 'End ' + n, lop: 'j-nut--nguy', lam: 'het' }],
    };
  return {
    tua: `Extend the Session on ${h}?`,
    cau: [
      `${Number.isFinite(k.con_phut) ? 'It ends in ' + conLai(k.con_phut) : 'Its end time is unknown'}. Extend makes it end ${gio(k.han_phut)} from now.`,
      'To choose another length, use Set Session Timeout in Commands.',
    ],
    nut: [{ chu: 'Cancel' }, { chu: 'Extend to ' + gio(k.han_phut), lop: 'j-nut--chinh', lam: 'them', chinh: true }],
  };
};
const dongHop = ve => {
  const o = HOP;
  if (!o) return;
  HOP = null;
  $('#hop').hidden = true;
  if (ve && o.ve) o.ve();
  // bo: hộp đóng mà không qua nút có việc (Cancel, Esc, Phiên thôi giữa chừng), vd Ask Claude chờ câu trả lời (hoi-claude.js)
  if (o.bo) o.bo();
};
// Hộp thoại không nhận bấm hay Enter trong HAI_MS đầu: Enter giữ lâu hay bấm đúp ở menu không lọt qua bước hỏi (FR-21).
const moHop = (d, ve, lam) => {
  const o = $('#hop'),
    noi = $('#hop-noi'),
    hang = $('#hop-nut');
  $('#hop-tua').textContent = d.tua;
  noi.textContent = '';
  d.cau.filter(Boolean).forEach(c => noi.append(el('p', c)));
  if (d.ds) {
    const u = el('ul');
    d.ds.forEach(x => u.append(el('li', x)));
    noi.append(u);
  }
  if (d.pre) noi.append(el('pre', d.pre, 'hop-pre'));
  HOP = { luc: Date.now(), ve };
  hang.textContent = '';
  d.nut.forEach(x => {
    const b = el('button', x.chu, 'j-nut ' + (x.lop || 'j-nut--phu') + (x.chinh ? ' chinh' : ''));
    b.type = 'button';
    if (x.lam) b.dataset.lam = x.lam;
    b.onclick = () => {
      if (!HOP || (x.lam && Date.now() - HOP.luc < HAI_MS)) return;
      if (x.lam) HOP.bo = null;
      dongHop(!x.lam);
      if (x.lam) lam(x.lam);
    };
    hang.append(b);
  });
  o.hidden = false;
  nhaTerm();
  (hang.querySelector('.chinh') || hang.querySelector('button')).focus();
};
const phimHop = e => {
  if (!HOP) return;
  const ds = [...$('#hop-the').querySelectorAll('button')],
    a = document.activeElement;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    return dongHop(true);
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat || Date.now() - HOP.luc < HAI_MS) return;
    const b = ds.includes(a) ? a : $('#hop-nut .chinh');
    if (b) b.click();
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    const i = ds.indexOf(a);
    ds[i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + ds.length) % ds.length].focus();
  }
};
const lamHop = async (loai, h) => {
  if (loai === 'them') {
    const r = await gui('/ssh/gia-han', { host: h });
    if (r.loi) return bao(r.loi, true);
    return nap();
  }
  const k = PHIEN[h],
    t = k ? ttPhien(k) : {},
    ly = {
      kieu: loai === 'het' ? 'het' : t.giu && !t.giuNang ? 'giu' : 'ngat',
      n: (k && k.tabs && k.tabs.length) || 1,
    };
  const r = await gui('/ssh/tat', loai === 'het' ? { host: h, tren_host: true } : { host: h });
  if (r.loi) return bao(r.loi, true);
  delete PHIEN[h];
  ketThuc(h, ly);
  await nap();
};
// ve: con trỏ về đâu khi thôi (nút Session nếu mở từ menu, chỗ làm việc nếu từ Bảng lệnh). Host lấy lúc hỏi, không lấy lại sau await.
// h: Host của hộp thoại, mặc định Host đang chọn. Danh sách Phiên ở cột bên của shell gọi ngatHost(h) cho Host khác (AC-180).
const hoiPhien = (loai, ve, h = chon) => {
  const k = PHIEN[h];
  if (!k) return ve && ve();
  dongMenu(false);
  moHop(noiHop(loai, h, k, soDoi(h)), ve, l => {
    lamHop(l, h);
    vaoNoi();
  });
  HOP.h = h;
};
const dongMenu = ve => {
  const m = $('#m-phien');
  if (m.hidden) return;
  m.hidden = true;
  $('#t-menu').setAttribute('aria-expanded', 'false');
  if (ve) $('#t-menu').focus();
};
// Một mục của menu Session, gọi từ menu trong cụm (Session ▾) hay từ ⋯ của hàng Host ở cột bên (chon-host.js).
const lamMuc = (id, ve) => {
  if (id === 'noi') return $('#t-noi').click();
  if (id === 'lenh') return moLenh();
  hoiPhien(id, ve);
};
const moMenu = () => {
  const k = PHIEN[chon],
    m = $('#m-phien');
  if (!k) return;
  m.textContent = '';
  // Dòng đầu menu: chữ đầy đủ của Phiên (AC-150), không phải mục chọn
  const t = ttPhien(k),
    dau = el('div', null, 'muc-tt');
  dau.setAttribute('role', 'presentation');
  dau.append(
    el('b', t.chu),
    el(
      'span',
      [t.giu && t.giu[0], t.gio]
        .filter(Boolean)
        .map(x => ' · ' + x)
        .join(''),
    ),
  );
  m.append(dau);
  mucPhien(k).forEach(x => {
    const b = el('button', null, x.nguy ? 'muc-nguy' : '');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.tabIndex = -1;
    b.dataset.lam = x.id;
    b.append(el('span', x.chu, 'muc-chu'), el('span', x.ta, 'muc-ta'));
    b.onclick = () => {
      dongMenu(false);
      lamMuc(x.id, () => $('#t-menu').focus());
    };
    m.append(b);
  });
  m.hidden = false;
  $('#t-menu').setAttribute('aria-expanded', 'true');
  m.querySelector('[role=menuitem]').focus();
};
const phimMenu = e => {
  const m = $('#m-phien');
  if (m.hidden) return;
  const ds = [...m.querySelectorAll('[role=menuitem]')],
    i = ds.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    ds[(i + (e.key === 'ArrowDown' ? 1 : -1) + ds.length) % ds.length].focus();
  } else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    ds[e.key === 'Home' ? 0 : ds.length - 1].focus();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    dongMenu(true);
  } else if (e.key === 'Tab') dongMenu(false);
};
// ── hết Phiên
window.ngatHost = h => hoiPhien('ngat', vaoNoi, h);

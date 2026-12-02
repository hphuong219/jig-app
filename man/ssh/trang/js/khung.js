const veKhung = () => {
  const h = $('#khung'),
    t = ft(chon),
    k = PHIEN[chon],
    ed = boCuc() === 'editor',
    coTep = !!t.tabs.length,
    cur = tabHien(),
    th = !!k && termHien();
  if (PTY) veXt(th);
  veTachRong(k, th);
  [...h.querySelectorAll(':scope>iframe')].forEach(f => {
    if (!PHIEN[f.dataset.h] || PHIEN[f.dataset.h].url !== f.dataset.u) f.remove();
  });
  Object.entries(PTY ? {} : PHIEN).forEach(([x, p]) => {
    let f = [...h.querySelectorAll(':scope>iframe')].find(y => y.dataset.h === x);
    if (!f) {
      f = el('iframe');
      f.dataset.h = x;
      f.dataset.u = p.url;
      f.src = urlTerm(p);
      f.title = 'Terminal on ' + x;
      f.allow = 'clipboard-read; clipboard-write';
      f.onload = () => {
        f.dataset.xong = 1;
        if (chon === x && !tabHien() && !doi && !dangGoNoiKhac()) f.focus();
      };
      h.append(f);
    }
    f.classList.toggle('hien', x === chon && th);
  });
  // Bố cục panel: hàng tab terminal là đầu panel. Bố cục editor: nó nối tiếp Tab tệp trên cùng một hàng. Chỉ hàng tab đổi chỗ, iframe thì không.
  const tt = $('#ttabs'),
    cum = $('#cum'),
    cho = ed ? $('#ed-dau') : $('#pn-dau');
  if (tt.parentNode !== cho) cho.insertBefore(tt, cum.parentNode === cho ? cum : null);
  h.classList.toggle('bo-editor', ed);
  h.classList.toggle('pn-day', !ed && !coTep);
  $('#ed').hidden = !k || (!ed && !coTep);
  $('#pn').hidden = !k || ed || (PN_AN && coTep);
  $('#chia-ke').hidden = !k || ed || !coTep || PN_AN;
  $('#pn-mo').hidden = !k || ed || !coTep || !PN_AN;
  h.querySelectorAll('.trang').forEach(d => d.classList.toggle('hien', !!cur && d === cur.el));
  const cg = !!k && congHien();
  // AC-152 (FR-65b): bố cục panel chỉ một terminal, Ports không mở: hàng tab của panel thôi chiếm chỗ, các nút của nó nổi ở góc trên phải (CSS #pn.noi). Iframe không đổi chỗ, chỉ toạ độ ô terminal đổi (datTerm).
  $('#pn').classList.toggle('noi', !!k && !ed && (k.tabs || []).length <= 1 && !cg);
  if (cg || PT) {
    if (!PT) PT = taoCong();
    const o = $(ed ? '#ed-than' : '#pn-than');
    if (PT.parentNode !== o) o.append(PT);
    const moi = cg && (PT.hidden || PT.dataset.h !== chon);
    PT.hidden = !cg;
    if (moi) napCong();
  }
  // Cụm Phiên (AC-150) ở mép phải hàng tab trên cùng: hàng Tab tệp khi nó hiện, không thì hàng tab terminal của panel.
  const tren = $('#ed').hidden ? $('#pn-dau') : $('#ed-dau');
  if (cum.parentNode !== tren) {
    const f = cum.contains(document.activeElement) && document.activeElement;
    tren.append(cum);
    if (f) f.focus();
  }
  cum.hidden = !k;
  const kp = KHOI_PHUC[chon],
    dangKhoi = !!kp && !!k && Date.now() < kp.het && (k.tabs || []).filter(t => !t.dut).length < kp.n;
  if (kp && k && !dangKhoi) delete KHOI_PHUC[chon];
  h.classList.toggle('dang-khoi', dangKhoi);
  // FR-109: Mac thiếu tmux thì màn One thing before <Host> (can-tmux.js) thay màn Open a Host.
  // P:666-667: đang nối Host khi chưa có Phiên nào để hiện thì vùng giữa nói đang nối hay đang nhận lại bao nhiêu terminal, thay cho màn Open a Host.
  const ct = typeof veCanTmux === 'function' && veCanTmux(k),
    hn = dangKhoi ? chon : !k && !ct && !PHIEN[dangMo || doi] ? dangMo || doi : '',
    kpn = dangKhoi ? kp : hn && KHOI_PHUC[hn];
  $('#khoi-phuc').hidden = !hn;
  if (hn) {
    $('#kp-tua').textContent = kpn ? `Restoring ${soTerm(kpn.n)} on ${hn}…` : `Connecting to ${hn}…`;
    $('#kp-chu').textContent = kpn
      ? 'Your terminals kept running on the Host. Bringing back their tabs, names and the files you had open.'
      : 'Using your SSH key from ~/.ssh/config.';
  }
  datThanh(cur);
  datClaude();
  $('#rong').hidden = !!k || ct || !!hn;
  $('#r-tua').textContent = CHA
    ? MAY.length
      ? 'Open a Host'
      : 'No Hosts found in ~/.ssh/config'
    : 'Open this page from Jig: /#ssh';
  $('#r-phim').hidden = !CHA || !MAY.length;
  if (!k) veRong();
  // FR-62: Session ▾ chỉ hiện khi cột bên ẩn (chon-host.js)
  if (typeof datNutPhien === 'function') datNutPhien();
  veTerm(k);
  if (k) {
    veTabs();
    $('#t-tab').href = urlTerm(k);
    veThanh(k);
  } else dongMenu(false);
  datTerm();
  gonHang();
  veDai();
};
// AC-151 (FR-65b): hàng công cụ của tệp đang xem đứng trên hàng Tab tệp, ngay trước cụm Phiên; hàng của tab khác về lại trang của nó (ẩn theo .trang).
const datThanh = cur => {
  const o = $('#ed-dau'),
    bar = cur && !$('#ed').hidden ? cur.bar : null,
    f = document.activeElement;
  o.querySelectorAll(':scope>.trang-dau').forEach(x => {
    if (x !== bar && x.trangCua) x.trangCua.prepend(x);
  });
  if (!bar) return;
  bar.trangCua = cur.el;
  const cum = $('#cum'),
    sau = cum.parentNode === o ? cum : null;
  if (bar.parentNode !== o || bar.nextElementSibling !== sau) {
    o.insertBefore(bar, sau);
    if (f && bar.contains(f) && document.activeElement !== f) f.focus();
  }
};
// AC-151: hàng tab trên cùng tràn thì bớt dần, theo thứ tự FR-65b: trước hết cỡ tệp và số dòng (.gon-1), rồi chữ của Source/Preview, còn biểu tượng (.gon-2). Tab vẫn cuộn ngang (AC-31), nút không bị đẩy ra.
const gonHang = () => {
  const o = $('#ed-dau');
  if (!o || !o.classList) return;
  o.classList.remove('gon-1', 'gon-2');
  if ($('#ed').hidden) return;
  const tran = () => [...o.querySelectorAll(':scope>.tabs,:scope>.ttabs')].some(x => x.scrollWidth > x.clientWidth + 1);
  if (!tran()) return;
  o.classList.add('gon-1');
  if (tran()) o.classList.add('gon-2');
};
let hGon = 0;
const henGon = () => {
  if (hGon || typeof requestAnimationFrame !== 'function') return;
  hGon = requestAnimationFrame(() => {
    hGon = 0;
    gonHang();
  });
};
// Toạ độ của ô đang chứa terminal (dưới hàng tab của panel, hay dưới hàng tab ở bố cục editor), đặt chung cho mọi iframe ttyd qua biến CSS của #khung.
const datTerm = () => {
  const h = $('#khung'),
    o = $(boCuc() === 'editor' ? '#ed-than' : '#pn-than');
  if (!o || !o.getBoundingClientRect) return;
  const a = h.getBoundingClientRect(),
    b = o.getBoundingClientRect();
  if (!b.width || !b.height) return;
  [
    ['x', b.left - a.left],
    ['y', b.top - a.top],
    ['w', b.width],
    ['h', b.height],
  ].forEach(([n, v]) => h.style.setProperty('--tm-' + n, Math.round(v) + 'px'));
};
const ve = () => {
  veKhung();
  baoCha();
  if (typeof khoiTep === 'function') khoiTep(chon);
};
// ly: vì sao Phiên thôi, do lamHop báo (FR-113). Không có là tự hết (hết mốc, Host đóng): chữ «ended» chỉ dùng ở đây và ở End on Host.
// FR-114: Tab tệp đang mở lúc Phiên thôi, để mở lại Host thì mở lại đúng các tệp đó theo thứ tự (khoiTep). Chỉ đường dẫn, nội dung đọc lại từ Host.
const TEP_CU = 'jig-tep-cu:';
const ketThuc = (h, ly) => {
  const n = soDoi(h);
  if (n) {
    bao(
      `The Session on ${h} ended with ${n} unsaved ${n === 1 ? 'file' : 'files'}. Open this Host again to save.`,
      true,
    );
    return;
  }
  delete SO_TAB[h];
  try {
    const ds = FT[h] ? FT[h].tabs.map(b => b.duong) : [];
    if (ds.length) localStorage.setItem(TEP_CU + h, JSON.stringify(ds.slice(0, 50)));
  } catch (e) {}
  if (FT[h])
    FT[h].tabs.forEach(b => {
      b.el.remove();
      if (b.bar) b.bar.remove();
    });
  delete FT[h];
  if (h !== chon) return;
  if (ly && ly.kieu === 'giu')
    bao(`Disconnected from ${h}. ${soTerm(ly.n)} still running.`, false, { chu: 'Open', lam: () => mo(h) });
  else if (ly && ly.kieu === 'het') bao(`Ended everything on ${h}.`);
  else if (ly) bao(`Disconnected from ${h}.`);
  else bao('The Session on ' + h + ' ended.');
};
// NHIP_MS: dấu đứt có ngay lúc ssh trong pane thoát (mã 255), nên độ trễ tới lúc dải hiện là một nhịp hỏi cộng thời gian /ssh/trang-thai. 4 s cũ vượt 3 s của FR-66.
// Khi luồng SSE /ssh/su-kien đang sống (su-kien.js, FR-75) thì trạng thái tới bằng sự kiện; hỏi vẫn chạy mỗi NHIP_SK_MS để đối chiếu (ADR-4).
const NHIP_MS = 2000,
  NHIP_SK_MS = 30000;
// PB: phiên bản của ảnh đã vẽ (phien_ban của cầu). Ảnh cũ hơn tới muộn, qua SSE hay qua hỏi, không được vẽ đè: Host vừa mở không bị giật về Host khác (AC-7).
let PB = 0,
  ANH = null;
const apDung = k => {
  if (k.phien_ban < PB) return false;
  if (k.phien_ban) PB = k.phien_ban;
  // FR-90: ảnh nguyên vẹn đi tới các cửa sổ phụ qua app (tab của chúng nằm trong k.phien[h].tach); cửa sổ này chỉ vẽ tab còn ở đây.
  if (k !== ANH) baoCuaSo({ lam: 'trang-thai', k });
  ANH = k;
  const cu = PHIEN;
  MAY = k.may;
  PHIEN = tabCon(k.phien);
  GIU = k.giu;
  GIU_SO = k.giu_so || {};
  TOI_DA = k.toi_da;
  HAN_PHUT = k.han_phut;
  GIU_HOST = !!k.giu_host;
  Object.keys(PHIEN).forEach(h => {
    if (!PHIEN[h].tat_ca && cu[h]) PHIEN[h].tabs = cu[h].tabs;
  });
  doiTabTach();
  Object.keys(cu)
    .filter(h => !PHIEN[h])
    .forEach(ketThuc);
  theoDai(PHIEN, Date.now());
  if (!PHIEN[chon]) {
    chon = Object.keys(PHIEN)[0] || '';
    kyTab = '';
    veTep();
  }
  if (HOP && !PHIEN[HOP.h]) dongHop(false);
  ve();
  return true;
};
const nap = async () => {
  clearTimeout(nhip);
  const n = ++soNap;
  let k;
  try {
    k = await lay('/ssh/trang-thai');
  } catch {
    // Cầu không trả lời (đang khởi động lại): giữ nhịp hỏi, không báo gì; lượt hỏi mới hơn đã hẹn nhịp thì thôi.
    if (n === soNap) nhip = setTimeout(nap, NHIP_MS);
    return;
  }
  if (n < daNap) return;
  daNap = n;
  apDung(k);
  hoiTiep();
  nhip = setTimeout(nap, skSong ? NHIP_SK_MS : Object.keys(PHIEN).length ? NHIP_MS : 30000);
};
const chuyen = h => {
  chon = h;
  bao('');
  dongMenu(false);
  ve();
  veTep();
  const b = tabHien();
  if (b && b.ed && !b.md) b.ed.focus();
  else if (!b && !doi) vaoTerm();
};

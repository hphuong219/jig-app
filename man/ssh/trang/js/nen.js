__CHUNG__;
const gui = async (d, t) =>
  (await fetch(d, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) })).json();
// Danh sách host nằm ở menu trái của shell.html, nói chuyện qua postMessage. Đường dẫn ngẫu nhiên của terminal không gửi ra ngoài trang này.
const CHA = window.parent !== window && (location.ancestorOrigins || [])[0] === location.origin ? location.origin : '';
// Bố cục (FR-65): 'panel' là terminal ở panel dưới Tab tệp, 'editor' là cả nhóm terminal lên chung hàng với Tab tệp. Nhớ theo từng Host. Panel ẩn được (Cmd+J, bấm đúp đường kẻ) và nhớ chiều cao.
const nhoDoc = (k, mac) => {
    try {
      const v = localStorage.getItem(k);
      return v == null ? mac : JSON.parse(v);
    } catch {
      return mac;
    }
  },
  nhoGhi = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
let BO = nhoDoc('jig-bo-cuc', {}),
  PN_AN = false,
  PN_CAO = +nhoDoc('jig-panel-cao', 0) || 0;
if (!BO || typeof BO !== 'object') BO = {};
// AC-183 (FR-87): thư mục Explorer của từng Host, nhớ ở localStorage của trang như bố cục: còn sau Disconnect, End on Host, mở lại Host, thoát mở lại app, cầu khởi động lại.
// Không để ở khong-gian.json của cầu: tệp đó là "không gian lần trước" để Reopen, bị xoá khi người dùng tự ngắt (ws_drop).
let CAY = nhoDoc('jig-cay', {});
if (!CAY || typeof CAY !== 'object' || Array.isArray(CAY)) CAY = {};
const cayNho = h => (typeof CAY[h] === 'string' && CAY[h].startsWith('/') ? CAY[h] : '');
const ghiCay = (h, d) => {
  if (!h || typeof d !== 'string' || !d.startsWith('/') || CAY[h] === d) return;
  CAY[h] = d;
  nhoGhi('jig-cay', CAY);
};
const boCuc = (h = chon) => (BO[h] === 'editor' ? 'editor' : 'panel');
let MAY = [],
  PHIEN = {},
  GIU = [],
  TOI_DA = 6,
  HAN_PHUT = 240,
  chon = '',
  dangMo = '',
  muon = '',
  doi = '',
  goCho = '',
  dangGiao = '',
  soNap = 0,
  daNap = 0,
  nhip = null,
  luot = 0,
  kyTab = '',
  kyTerm = '';
const FT = {};
// nut: { chu, lam } thêm một nút sau câu báo (FR-113: Open sau Disconnect).
const bao = (t, loi, nut) => {
  const b = $('#bao');
  b.textContent = t || '';
  b.hidden = !t;
  b.className = 'bao ' + (loi ? 'nang' : 'tin');
  if (t && nut) {
    const n = el('button', nut.chu, 'j-nut j-nut--phu bao-nut');
    n.type = 'button';
    n.onclick = nut.lam;
    b.append(' ', n);
  }
};
const han = m => (m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min');
const gio = m => (m % 60 ? han(m) : m / 60 + (m === 60 ? ' hour' : ' hours'));
const ft = h => FT[h] || (FT[h] = { tabs: [], hien: '', mo: {}, o: 'term', truoc: 'term', congTren: false });
const coDoi = b => !!b.ed && b.ed.doi();
const LA_MD = /\.(md|markdown)$/i,
  LA_HTML = /\.html?$/i,
  coXem = t => LA_MD.test(t) || LA_HTML.test(t),
  LA_LOG = /\.(log|out)(\.\d+)?$/i;
const soDoi = h => (FT[h] ? FT[h].tabs.filter(coDoi).length : 0);
// tabHien là Tab tệp đang thấy: ở bố cục panel là tệp đang chọn, ở bố cục editor chỉ khi tệp đứng trước terminal.
const tabHien = () => {
  const t = FT[chon];
  if (!t || (boCuc() === 'editor' && t.truoc !== 'tep')) return null;
  return t.tabs.find(b => b.duong === t.hien) || null;
};
const termHien = () => {
  const t = ft(chon);
  return boCuc() === 'editor' ? t.truoc !== 'cong' && !tabHien() : (!PN_AN || !t.tabs.length) && t.o !== 'cong';
};
const congHien = () => {
  const t = ft(chon);
  return boCuc() === 'editor' ? t.truoc === 'cong' && t.congTren : (!PN_AN || !t.tabs.length) && t.o === 'cong';
};
const HAI_MS = 600;
const huyHai = n => {
  if (!n.dataset.hoi) return;
  clearTimeout(+n.dataset.hoi);
  delete n.dataset.hoi;
  n.onkeydown = null;
  n.textContent = n.dataset.goc;
  n.classList.remove('nguy');
};
const haiLan = (n, hoi, lam) => {
  if (n.dataset.hoi) {
    if (Date.now() - n.dataset.luc < HAI_MS) return;
    huyHai(n);
    return lam();
  }
  n.dataset.goc = n.textContent;
  n.textContent = hoi;
  n.classList.add('nguy');
  n.dataset.luc = Date.now();
  n.dataset.hoi = setTimeout(() => huyHai(n), 3000);
  n.focus();
  n.onkeydown = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      huyHai(n);
    }
  };
};
const baoCha = () => {
  if (CHA)
    parent.postMessage(
      {
        ssh: 'trang-thai',
        may: MAY,
        mo: Object.fromEntries(Object.entries(PHIEN).map(([h, k]) => [h, k.con_phut])),
        dut: Object.keys(PHIEN).filter(h => PHIEN[h].dut),
        noi: Object.keys(PHIEN).filter(h => PHIEN[h].tu_noi),
        giu: GIU,
        giu_so: typeof GIU_SO !== 'undefined' ? GIU_SO : {},
        chon,
        dang: dangMo || doi,
        phien: typeof dsPhien === 'function' ? dsPhien() : [],
        sel: typeof hostChon === 'function' ? hostChon() : chon,
      },
      CHA,
    );
};

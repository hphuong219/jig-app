// Explorer của shell đang ẩn hay hiện (shell báo qua lệnh ben): ẩn thì Session ▾ hiện trong cụm (chon-host.js). Nút ⇥ Explorer ở hàng tab đã bỏ (Phương 25/11);
// mở lại bằng biểu tượng SSH ở thanh công cụ, ⌘B hay Bảng lệnh.
let BEN_AN = false;
// FR-114: số của tab terminal (Terminal 3) gắn với tab từ lúc nó xuất hiện, không theo vị trí: đóng một tab thì các tab khác giữ số. Phiên thôi thì đếm lại (ketThuc).
const SO_TAB = {};
const soTab = (h, ds) => {
  const m = SO_TAB[h] || (SO_TAB[h] = { n: 0, id: {} });
  ds.forEach(x => {
    if (!(x.id in m.id)) m.id[x.id] = ++m.n;
  });
  return x => m.id[x.id];
};
// Đóng tab terminal (Phương 25/11: «hiện nút close sau khi ấn x không phù hợp»): cùng luật với cửa sổ riêng (AC-189). Bấm một lần: shell rảnh hay tab đã đứt thì đóng luôn;
// đang chạy lệnh, hay Jig không biết, thì hỏi bằng hộp thoại nói rõ lệnh nào. Trong lúc cầu hỏi Host (hạn 1,5 s) tab mờ đi và × khoá, nên bấm đúp hay ⌘W liền tay không đóng nhầm tab khác.
const DANG_DONG = new Set();
const dongTerm = async (x, ten) => {
  const h = chon,
    k = PHIEN[h];
  if (!k || DANG_DONG.has(x.id)) return;
  const oTep = !termHien(),
    danh = co => {
      DANG_DONG[co ? 'add' : 'delete'](x.id);
      if (h === chon && PHIEN[h]) veTerm(PHIEN[h]);
    },
    goi = lam => gui('/ssh/tab', { host: h, lam, id: x.id }).catch(() => ({ loi: 'Jig cannot be reached.' }));
  const dong = async () => {
    danh(true);
    const r = await goi('dong');
    if (r.loi) bao(r.loi, true);
    await nap();
    danh(false);
    if (h !== chon || suaTen) return;
    oTep ? vaoNoi() : hienTerm();
  };
  if (x.dut) return dong();
  danh(true);
  const r = await goi('chay');
  danh(false);
  // Đổi Host, có hộp khác đang mở, hay Phiên thôi giữa lúc hỏi: thôi, không đóng thứ người dùng không còn nhìn thấy
  if (r.ranh === true && PHIEN[h]) return dong();
  if (h !== chon || HOP || !PHIEN[h]) return;
  if (r.loi) return bao(r.loi, true);
  moHop(
    {
      tua: 'Close ' + ten + '?',
      cau: [
        r.ranh === false
          ? '“' + r.lenh + '” is still running in ' + ten + '. Closing the terminal stops it.'
          : 'Jig could not tell if a command is running. Closing the terminal stops anything running in it.',
      ],
      nut: [
        { chu: 'Cancel', chinh: true },
        { chu: 'Close Terminal', lop: 'j-nut--nguy', lam: 'dong' },
      ],
    },
    () => (oTep ? vaoNoi() : vaoTerm()),
    dong,
  );
  HOP.h = h;
};
// Hàng tab terminal (FR-65): luôn thấy mọi terminal và +. Ở panel, sau + là Ports (lối chuột duy nhất tới Ports, AC-150), rồi nút đưa nhóm terminal lên hàng Tab tệp và nút ẩn panel; ở bố cục editor, hàng này nối tiếp Tab tệp và kết thúc bằng nút biểu tượng Terminals to panel (AC-150: gọn như hai nút của panel, dính mép phải khi hàng cuộn).
// Bấm tab terminal chỉ chọn terminal, không đổi bố cục. Kéo tab lên hàng Tab tệp (hay xuống vùng thả) mới đổi bố cục.
const veTerm = k => {
  const h = $('#ttabs');
  h.hidden = !k;
  if (suaTen && !dangSua()) suaTen.ket(!!k && suaTen.h === chon);
  if (LC && !LC.hidden && (!k || LC.dataset.h !== chon)) LC.hidden = true;
  if (h.hidden) return;
  if (suaTen) return;
  const t = ft(chon),
    ed = boCuc() === 'editor',
    coTep = !!t.tabs.length,
    hien = termHien(),
    cg = congHien(),
    ds = k.tabs || [],
    ky = JSON.stringify([chon, ds, ed, hien, cg, coTep, !!t.congTren, k.cong, [...DANG_DONG]]);
  if (ky === kyTerm) return;
  kyTerm = ky;
  h.textContent = '';
  // FR-90: mọi tab của Host đang ở cửa sổ riêng thì nói ra, không để hàng trống
  if (!ds.length && k.tat_ca)
    h.append(
      el(
        'span',
        k.tat_ca === 1 ? 'Terminal is in a separate window' : 'Terminals are in separate windows',
        'goi tach-ghi',
      ),
    );
  const so = soTab(chon, ds);
  ds.forEach((x, i) => {
    const d = el(
      'div',
      null,
      'ttab j-tab j-tab--nho' + (x.dut ? ' dut' : '') + (DANG_DONG.has(x.id) ? ' dang-dong' : ''),
    );
    d.setAttribute('role', 'tab');
    d.dataset.id = x.id;
    if (DANG_DONG.has(x.id)) d.setAttribute('aria-busy', 'true');
    d.setAttribute('aria-selected', !!x.dang && hien);
    const ten = x.ten || 'Terminal ' + (x.so || so(x) || i + 1),
      b = el('button', ten, 'tab-ten j-tab-ten');
    b.type = 'button';
    b.title =
      (x.dut ? 'Disconnected. ' : '') +
      (ed ? 'Drag down to move terminals back to the panel. ' : coTep ? 'Drag up next to your files. ' : '') +
      'Double-click to rename';
    b.onclick = () => {
      if (x.dang && hien) return vaoTerm();
      if (x.dang) return hienTerm();
      raTerm(ft(chon));
      tabLam('chon', x.id);
    };
    b.ondblclick = e => {
      e.preventDefault();
      suaTenTab(d, b, x, (x.so || so(x) || i + 1) - 1);
    };
    b.suaTen = () => suaTenTab(d, b, x, (x.so || so(x) || i + 1) - 1);
    // FR-90: chuột phải trên tab có Move to New Window (cua-so.js)
    d.oncontextmenu = e => moMenuTab(e, x, d, b);
    d.append(el('span', null, 'cham'), b);
    keoTab(d, x.id);
    if (ds.length > 1) {
      const n = el('button', '×', 'tab-x j-tab-x');
      n.type = 'button';
      n.setAttribute('aria-label', 'Close ' + ten);
      n.title = 'Close (⌘W)';
      n.disabled = DANG_DONG.has(x.id);
      n.onclick = () => dongTerm(x, ten);
      d.append(n);
    }
    h.append(d);
  });
  const nut = (chu, goiY, lam, lop) => {
    const n = el('button', chu, 'j-nut ' + (lop || 'j-nut--lang'));
    n.type = 'button';
    n.title = goiY;
    n.setAttribute('aria-label', chu);
    n.onclick = lam;
    h.append(n);
    return n;
  };
  // Ports (FR-67, sửa 25/11): nằm ở góc, trong cụm cùng Claude và Session, ở cả hai bố cục; × chỉ khi đang mở ở bố cục editor.
  const oCong = $('.cum-cong') || h;
  if (oCong !== h) oCong.textContent = '';
  const tabCong = () => {
    const d = el('div', null, 'ttab ttab-cong j-tab j-tab--nho');
    d.setAttribute('role', 'tab');
    d.setAttribute('aria-selected', cg);
    const b = el('button', 'Ports', 'tab-ten j-tab-ten');
    b.type = 'button';
    b.title = 'Forwarded ports and ports listening on the Host';
    if (k.cong) b.append(el('span', String(k.cong), 'dem'));
    b.onclick = () => moCong();
    d.append(b);
    if (ed && t.congTren) {
      const x = el('button', '×', 'tab-x j-tab-x');
      x.type = 'button';
      x.setAttribute('aria-label', 'Close Ports');
      x.onclick = dongCong;
      d.append(x);
    }
    oCong.append(d);
  };
  tabCong();
  // P:681: nút có chữ + Terminal; tên đọc lên vẫn là New terminal
  const nm = nut('+ Terminal', goiYMoi(), () => tabLam('moi'), 'j-nut--lang nut-moi');
  nm.setAttribute('aria-label', 'New terminal');
  nm.oncontextmenu = e => moMenuMoi(e, e.currentTarget);
  h.append(el('span', null, 'day'));
  if (ed)
    nut(
      'Terminals to panel',
      'Move terminals back to the panel below (⌘J)',
      () => doiBo('panel'),
      'j-nut--icon j-ic j-ic--dua-xuong nut-xuong',
    );
  else if (coTep) {
    nut(
      'Move terminals next to your files',
      'Move terminals next to your files',
      () => doiBo('editor'),
      'j-nut--icon j-ic j-ic--dua-len nut-len',
    );
    nut(
      'Hide panel',
      'Hide panel (⌘J)',
      () => {
        PN_AN = true;
        ve();
        vaoNoi();
      },
      'j-nut--icon j-ic j-ic--an-pn nut-an',
    );
  }
};
// Đổi bố cục chỉ dời toạ độ của iframe ttyd, không dời iframe trong DOM, nên terminal không nạp lại, không mất chữ, không chạy lại lệnh.
const doiBo = (to, id) => {
  const h = chon,
    t = ft(h),
    k = PHIEN[h];
  if (!k) return;
  const cu = boCuc(h);
  if (to === 'editor') {
    BO[h] = 'editor';
    t.truoc = t.o === 'cong' ? 'cong' : 'term';
    t.congTren = t.o === 'cong';
  } else {
    delete BO[h];
    t.o = t.truoc === 'cong' ? 'cong' : 'term';
    t.congTren = false;
    PN_AN = false;
  }
  nhoGhi('jig-bo-cuc', BO);
  kyTab = kyTerm = '';
  const x = id != null && (k.tabs || []).find(y => String(y.id) === String(id));
  if (x && !x.dang) {
    raTerm(t);
    tabLam('chon', x.id);
  } else {
    if (x) raTerm(t);
    ve();
    termHien() ? vaoTerm() : vaoNoi();
  }
  if (cu !== to && CHA && parent.baoNho)
    parent.baoNho(
      to === 'editor'
        ? 'Terminals moved next to your files. Drag one down, or press ⌘J, to put them back in the panel.'
        : 'Terminals moved back to the panel.',
    );
};
// Kéo tab terminal: từ panel thả lên hàng Tab tệp, từ bố cục editor thả xuống vùng thả ở nửa dưới. Lúc kéo, iframe không nhận chuột để sự kiện kéo tới được chỗ thả.
let keoTerm = null;
const xongKeo = () => {
  keoTerm = null;
  document.body.classList.remove('keo-panel', 'keo-editor');
  $('#khung').classList.remove('dang-keo');
  $('#tha').hidden = true;
  $('#tha').classList.remove('tren');
  $('#ed-dau').classList.remove('tren');
};
const keoTab = (d, id) => {
  d.draggable = true;
  d.addEventListener('dragstart', e => {
    if (suaTen) return e.preventDefault();
    keoTerm = { id, tu: boCuc() };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', d.textContent);
    document.body.classList.add('keo-' + keoTerm.tu);
    $('#khung').classList.add('dang-keo');
    $('#tha').hidden = keoTerm.tu !== 'editor';
  });
  // AC-187: thả không vào chỗ nào (dropEffect none) thì báo app; app xét chỗ con trỏ, ngoài cửa sổ mới mở cửa sổ mới ở đó. Kéo trong cửa sổ như cũ.
  d.addEventListener('dragend', e => {
    const ra = !!keoTerm && !!e.dataTransfer && e.dataTransfer.dropEffect === 'none';
    xongKeo();
    if (ra && !coTach()) tachTab(id, true);
  });
};
const thaVao = (n, to) => {
  n.addEventListener('dragover', e => {
    if (!keoTerm || keoTerm.tu === to) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    n.classList.add('tren');
  });
  n.addEventListener('dragleave', e => {
    if (!n.contains(e.relatedTarget)) n.classList.remove('tren');
  });
  n.addEventListener('drop', e => {
    if (!keoTerm || keoTerm.tu === to) return;
    e.preventDefault();
    const id = keoTerm.id;
    xongKeo();
    doiBo(to, id);
  });
};

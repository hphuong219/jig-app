// hienTab(d) đưa tệp d ra trước; hienTab('') đưa terminal ra trước (bố cục panel: hiện panel, tệp vẫn ở trên).
const hienTab = d => {
  const t = ft(chon);
  if (d) {
    t.hien = d;
    t.truoc = 'tep';
  } else raTerm(t);
  dongMenu(false);
  ve();
  veTep();
  const b = tabHien();
  if (d && b && b.ed && !b.md) b.ed.focus();
  else if (!d || !b) {
    vaoKhung(khungHien(), true);
  }
};
// Tab chưa lưu hỏi bằng hộp thoại của FR-64 (FR-69), không còn bấm hai lần: Save là nút Enter và chỉ đóng khi lưu được; Discard vai nguy hiểm, không chọn sẵn; Cancel hay Esc giữ nguyên chữ (FR-21).
// Đóng tab thì gỡ cả hàng công cụ của nó: hàng của tab đang xem nằm trên hàng Tab tệp, ngoài b.el (AC-151).
// boTab là phần chung của đóng một tab và đóng nhiều tab (FR-138). Tab đang xem bị đóng thì sau lên thay; không có sau thì tab còn lại gần nhất bên trái, rồi bên phải (Left, Right: chính là tab được bấm chuột phải). Trả true khi đã đưa con trỏ đi (hienTab).
const boTab = (h, bo, sau) => {
  const t = ft(h),
    cu = [...t.tabs],
    i = cu.findIndex(b => b.duong === t.hien),
    la = bo.includes(cu[i]);
  bo = bo.filter(b => cu.includes(b));
  if (!bo.length) return false;
  bo.forEach(b => {
    t.tabs.splice(t.tabs.indexOf(b), 1);
    b.el.remove();
    if (b.bar) b.bar.remove();
  });
  baoTep();
  const con = b => t.tabs.includes(b);
  if (la)
    t.hien = (con(sau) ? sau : cu.slice(0, i).reverse().find(con) || cu.slice(i).find(con) || { duong: '' }).duong;
  if (h !== chon) return false;
  if (la && (boCuc(h) !== 'editor' || t.truoc === 'tep')) {
    hienTab(t.hien);
    return true;
  }
  ve();
  return false;
};
const dongTab = b => {
  const h = chon,
    bo = () => boTab(h, [b]);
  if (!coDoi(b)) return bo();
  moHop(
    {
      tua: `Save changes to ${b.ten}?`,
      cau: ['If you close without saving, your changes are lost.'],
      nut: [
        { chu: 'Discard', lop: 'j-nut--nguy', lam: 'bo' },
        { chu: 'Cancel' },
        { chu: 'Save', lop: 'j-nut--chinh', lam: 'luu', chinh: true },
      ],
    },
    vaoNoi,
    async l => {
      if (l === 'bo') return bo();
      await luu(b);
      if (coDoi(b) || b.xung || b.mat || b.loi) {
        if (h === chon) hienTab(b.duong);
      } else bo();
    },
  );
  HOP.h = h;
};
// ── Đóng nhiều Tab tệp (FR-138): Close All to the Left, to the Right, Close All Files ở menu chuột phải của tab và Bảng lệnh.
const HUONG = {
  trai: { lay: (ds, i) => ds.slice(0, Math.max(i, 0)), thieu: 'No files to the left.' },
  phai: { lay: (ds, i) => (i < 0 ? [] : ds.slice(i + 1)), thieu: 'No files to the right.' },
  het: { lay: ds => [...ds], thieu: 'No files are open.' },
};
// Tab của nhóm, tính lúc gọi. b là tab được bấm chuột phải, hay tệp đang xem khi gọi từ Bảng lệnh.
const nhomTep = (kieu, b) => {
  const ds = (PHIEN[chon] && FT[chon] && FT[chon].tabs) || [];
  return HUONG[kieu].lay(ds, ds.indexOf(b));
};
// Câu báo còn mấy tệp, để lần đóng sau xong hết thì gỡ đúng câu đó, không gỡ câu của việc khác.
let baoCon = '';
// Lưu nhiều tệp mất vài giây: người dùng đã sang chỗ khác (Bảng lệnh hay Công cụ khác ở Khung, terminal, hộp thoại khác) thì trả về chỗ đó, chữ đang gõ không rơi vào tệp.
const troDang = () => {
  const c = CHA && parent.document && parent.document.activeElement,
    a = document.activeElement;
  if (c && c !== window.frameElement && c !== parent.document.body) return c;
  return HOP || (a !== document.body && !$('#hop').contains(a)) ? a : null;
};
// Đóng bo, để lại con (chưa lưu); tệp đầu của con ra trước.
const dongNhom = (h, bo, con) => {
  const giu = troDang(),
    t = ft(h),
    n = con.length;
  let da = boTab(h, bo, con[0]);
  if (n && h === chon) {
    hienTab(con[0].duong);
    da = true;
  } else if (n) {
    t.hien = con[0].duong;
    t.truoc = 'tep';
  }
  if (n) {
    baoCon = `${n === 1 ? '1 file' : n + ' files'}${h === chon ? '' : ' on ' + h} stayed open because ${n === 1 ? 'it is' : 'they are'} not saved.`;
    bao(baoCon, true);
  } else if (baoCon && $('#bao').textContent === baoCon) bao('');
  if (giu && giu.isConnected) giu.focus();
  else if (!da && h === chon) vaoNoi();
};
// Lưu một tệp của nhóm. ⌘S đang chạy thì chờ nó xong (hạn 10 s) rồi mới xét.
const luuNhom = async b => {
  for (let i = 0; b.dangLuu && i < 100; i++) await new Promise(r => setTimeout(r, 100));
  await luu(b);
};
// Trong hộp thoại, hai tệp trùng tên thì ghi cả đường dẫn.
const keTep = ds => {
  const ten = ds.map(b => (ds.some(x => x !== b && x.ten === b.ten) ? b.duong : b.ten));
  return ten.length > 5 ? [...ten.slice(0, 5), `and ${ten.length - 5} more`] : ten;
};
// Nhóm chốt lúc bấm: tab mở thêm sau đó không bị đóng, tab đã đóng thì không lưu. Chỉ tệp kể trong hộp mới được lưu hay bỏ chữ; tệp khác mà có chữ mới thì ở lại.
const dongNhieu = (kieu, b) => {
  if (HOP || !HUONG[kieu]) return;
  const h = chon,
    nhom = nhomTep(kieu, b);
  if (!nhom.length) {
    const thieu = !nhomTep('het').length ? HUONG.het.thieu : b ? HUONG[kieu].thieu : 'Select a file tab first.';
    if (CHA && parent.baoNho) parent.baoNho(thieu);
    else bao(thieu);
    return vaoNoi();
  }
  const chua = nhom.filter(coDoi);
  if (!chua.length) return dongNhom(h, nhom, []);
  moHop(
    {
      tua: `Save changes to ${chua.length === 1 ? '1 file' : chua.length + ' files'}?`,
      cau: ['If you close without saving, your changes are lost.'],
      ds: keTep(chua),
      nut: [
        { chu: 'Discard All', lop: 'j-nut--nguy', lam: 'bo' },
        { chu: 'Cancel' },
        { chu: 'Save All', lop: 'j-nut--chinh', lam: 'luu', chinh: true },
      ],
    },
    vaoNoi,
    async l => {
      const mo = x => !!FT[h] && FT[h].tabs.includes(x);
      if (l === 'luu') for (const x of chua) if (PHIEN[h] && mo(x)) await luuNhom(x);
      // Phiên thôi giữa lúc lưu: giữ mọi tab, dải báo của ketThuc đã nói cách lấy lại
      if (!PHIEN[h]) return;
      const oLai = x =>
          l === 'bo'
            ? coDoi(x) && !chua.includes(x)
            : coDoi(x) || (x.mat && !!x.ed) || (chua.includes(x) && (x.xung || !!x.loi)),
        con = nhom.filter(x => mo(x) && oLai(x));
      dongNhom(
        h,
        nhom.filter(x => mo(x) && !oLai(x)),
        con,
      );
    },
  );
  HOP.h = h;
};
// Nút tên của tab b trên hàng Tab tệp, tìm lại theo thứ tự vì veTabs dựng lại hàng.
const nutTab = b => {
  const d = $('#tabs').querySelectorAll('.tab')[ft(chon).tabs.indexOf(b)];
  return d && d.querySelector('.tab-ten');
};
// Menu của Tab tệp: chuột phải, Shift+F10 hay phím Menu. Esc trả con trỏ về tab. Host đã đổi hay tab đã đóng trong lúc menu mở thì mục không làm gì.
const moMenuTep = (e, d, b) => {
  const h = chon,
    lam = f => () => h === chon && ft(h).tabs.includes(b) && f(),
    muc = (chu, kieu) => [chu, '', lam(() => dongNhieu(kieu, b)), nhomTep(kieu, b).length ? '' : HUONG[kieu].thieu];
  menuNoi(
    e,
    d,
    'File ' + b.ten,
    [
      [
        'Close',
        '⌘W',
        lam(() => {
          const la = b === tabHien();
          dongTab(b);
          if (!HOP && !la) vaoNoi();
        }),
      ],
      muc('Close All to the Left', 'trai'),
      muc('Close All to the Right', 'phai'),
      muc('Close All Files', 'het'),
    ],
    () => {
      const n = nutTab(b);
      if (n) n.focus();
      else vaoNoi();
    },
  );
};
// Chuột giữa trên tab làm đúng việc của nút × của tab đó, kể cả bước hỏi; tab không có × (tab Host, terminal cuối) thì thôi. Chỉ chặn tự cuộn của chuột giữa trong hàng tab.
// FR-69: Reload from Host khi có thay đổi chưa lưu và Overwrite khi xung đột hỏi bằng hộp thoại của FR-64, không còn bấm hai lần. Nút phá dữ liệu vai nguy hiểm và không chọn sẵn:
// con trỏ ban đầu và Enter rơi vào Cancel, Esc thôi; moHop bỏ cú bấm trong HAI_MS đầu nên bấm đúp không lọt qua (FR-21). Tab đã đóng trong lúc hỏi thì thôi.
const noiTep = (b, loai) =>
  loai === 'lay'
    ? {
        tua: `Discard your changes to ${b.ten}?`,
        cau: [`Reload from Host replaces this tab with the file on ${b.host}. Your unsaved changes are lost.`],
        nut: [{ chu: 'Cancel' }, { chu: 'Discard Changes', lop: 'j-nut--nguy', lam: 'lay' }],
      }
    : {
        tua: `Overwrite ${b.ten} on ${b.host}?`,
        cau: [
          `The file changed on ${b.host} after you opened it. Overwrite replaces it with your edits, and the changes made on the Host are lost.`,
          'To compare first, use Show diff.',
        ],
        nut: [{ chu: 'Cancel' }, { chu: 'Overwrite', lop: 'j-nut--nguy', lam: 'de' }],
      };
const hoiTep = (b, loai) => {
  const h = b.host;
  moThem(b, false);
  moHop(noiTep(b, loai), vaoNoi, async l => {
    if (!ft(h).tabs.includes(b)) return vaoNoi();
    if (l === 'lay') return napTrang(h, b);
    await luu(b, true);
    vaoNoi();
  });
  HOP.h = h;
};
const chuotGiua = h => {
  h.addEventListener('mousedown', e => {
    if (e.button === 1) e.preventDefault();
  });
  h.addEventListener('auxclick', e => {
    if (e.button !== 1) return;
    e.preventDefault();
    const d = e.target.closest('.j-tab'),
      x = d && h.contains(d) && d.querySelector('.tab-x');
    if (x) x.click();
  });
};
chuotGiua($('#tabs'));
chuotGiua($('#ttabs'));
const CAI = (() => {
  const mac = { ngat: true, co: 13, js: false };
  try {
    return { ...mac, ...JSON.parse(localStorage.getItem('ssh-doc') || '{}') };
  } catch (e) {
    return mac;
  }
})();
const moiTab = f => Object.values(FT).forEach(t => t.tabs.forEach(f));
const datCai = () => {
  document.documentElement.style.setProperty('--cm-co', CAI.co + 'px');
  try {
    localStorage.setItem('ssh-doc', JSON.stringify(CAI));
  } catch (e) {}
  moiTab(b => {
    if (b.ed) b.ed.view.requestMeasure();
    veTrang(b);
  });
};
const moCss = () => {
  const v = n => getComputedStyle(document.documentElement).getPropertyValue(n);
  return `html{color-scheme:light dark}::-webkit-scrollbar{width:9px;height:9px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background-color:transparent;background-clip:padding-box;border:2px solid transparent;border-radius:9px}:hover::-webkit-scrollbar-thumb{background-color:${v('--sb')}}::-webkit-scrollbar-thumb:hover{background-color:${v('--sb-dam')}}body{margin:0;padding:24px 32px;background:${v('--surface')};color:${v('--ink')};font:15px/1.7 system-ui,-apple-system,sans-serif}h1,h2,h3{line-height:1.3;margin:1.4em 0 .5em}body>:first-child{margin-top:0}h1{font-size:24px}h2{font-size:19px}h3{font-size:16px}a{color:${v('--accent')}}code{font:13px ${v('--mono')};background:${v('--code')};padding:1px 5px;border-radius:4px}pre{background:${v('--code')};padding:10px 12px;border-radius:5px;overflow:auto}pre code{background:none;padding:0}table{border-collapse:collapse;display:block;overflow:auto}th,td{border:1px solid ${v('--line')};padding:5px 10px;text-align:left}blockquote{margin:0;padding-left:12px;border-left:3px solid ${v('--line')};color:${v('--muted')}}img{max-width:100%}`;
};

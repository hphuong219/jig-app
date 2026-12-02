// Cây tệp ở Khung tô chấm cho tệp chưa lưu (AC-160): chỉ báo khi trạng thái chưa lưu của tab đổi, không báo mỗi phím gõ.
const baoDoi = b => {
  const c = coDoi(b);
  if (c === !!b.daBaoDoi) return;
  b.daBaoDoi = c;
  baoTep();
};
const veTrang = b => {
  const doi = coDoi(b),
    ed = b.ed;
  b.cong.style.display = ed ? 'flex' : 'none';
  b.chiCm.forEach(n => {
    n.style.display = ed ? '' : 'none';
  });
  b.nutLuu.style.display = ed && !ed.chiDoc && !b.md && doi ? '' : 'none';
  b.nutLuu.disabled = !!b.dangLuu;
  b.nutDe.style.display = b.nutKhac.style.display = b.xung ? '' : 'none';
  b.nutTao.style.display = b.mat && ed ? '' : 'none';
  b.nutNgat.setAttribute('aria-pressed', CAI.ngat);
  b.nutMd.style.display = ed && coXem(b.ten) ? '' : 'none';
  b.nutJs.style.display = ed && b.md && LA_HTML.test(b.ten) ? '' : 'none';
  b.nutJs.setAttribute('aria-pressed', CAI.js);
  b.nutMd.textContent = b.md ? 'Edit' : 'Preview';
  b.nutMd.setAttribute('data-md', b.md ? '1' : '');
  b.nutMd.title = b.md ? 'Edit the source (⌘⇧V)' : 'Show the preview (⌘⇧V)';
  if (b.nutSua) b.nutSua.style.display = ed && ed.chiDoc && b.khoa ? '' : 'none';
  b.nutDoan.style.display = b.cat ? '' : 'none';
  b.nutDoan.textContent = b.cuoi ? 'Show start' : 'Show end';
  b.tt.className = 'goi tt' + (b.xung || b.mat || b.loi ? ' hong' : '');
  b.tt.textContent = b.dangLuu
    ? 'Saving…'
    : [b.loi, b.xung ? 'Changed on the Host' : b.mat ? 'File no longer on the Host' : ''].filter(Boolean).join(' · ') ||
      (doi
        ? 'Unsaved'
        : b.luc
          ? 'Saved ' + b.luc
          : ed
            ? [
                b.cat ? (b.cuoi ? 'Last 1 MB of ' : 'First 1 MB of ') + coChu(b.co) : coChu(b.co),
                ed.soDong() + (ed.soDong() === 1 ? ' line' : ' lines'),
                ed.chiDoc ? (b.khoa ? 'read-only log' : 'read-only: ' + b.lyDo) : '',
                (b.md && b.xemBao) || '',
              ]
                .filter(Boolean)
                .join(' · ')
            : '');
  if (b === tabHien()) henGon();
};
// FR-115: tệp log (.log, .out, .log.1) hay tệp trong thư mục log/logs mở chỉ đọc; Edit mới cho sửa. Khoá chỉ đặt khi Host cho sửa (r.sua).
const khoaLog = (ten, duong) => LA_LOG.test(ten) || /(^|\/)logs?\/[^/]+$/i.test(duong || '');
const moKhoa = b => {
  b.khoa = false;
  if (b.ed && b.ed.datChiDoc) b.ed.datChiDoc(false);
  veTrang(b);
  if (b.ed) b.ed.focus();
};
// P:1050: gõ phím chữ vào tệp chỉ đọc thì nói vì sao không gõ được, cách 2 s một lần. Log khoá (FR-115) thì chỉ nút Edit.
const phimChiDoc = (b, e) => {
  if (!b.ed || !b.ed.chiDoc || b.md || !e.key || e.key.length !== 1 || e.metaKey || e.ctrlKey || e.isComposing) return;
  if (Date.now() - (b.chiDocLuc || 0) < 2000) return;
  b.chiDocLuc = Date.now();
  const t = b.khoa
    ? 'Read only. Press Edit to change this file.'
    : 'Read only: ' + (b.lyDo || 'Jig cannot change this file.');
  if (CHA && parent.baoNho) parent.baoNho(t);
  else bao(t);
};
const dien = (b, r) => {
  if (b.ed) {
    b.ed.huy();
    b.ed = null;
  }
  b.mdf = null;
  b.md = false;
  b.khac = null;
  b.than.textContent = '';
  b.xung = false;
  b.mat = false;
  b.loi = '';
  b.luc = '';
  b.cat = false;
  if (r.loi) b.than.append(el('p', r.loi, 'goi'));
  else if (r.kieu === 'anh') {
    const i = el('img');
    i.src = r.anh;
    i.alt = b.ten;
    const o = el('div', null, 'trang-anh');
    o.append(i);
    b.than.append(o);
  } else if (r.kieu === 'nhi_phan') b.than.append(el('p', 'This is a binary file and cannot be shown.', 'goi'));
  else if (r.kieu === 'lon') b.than.append(el('p', 'This image is larger than 3 MB and cannot be shown.', 'goi'));
  else {
    b.hop = el('div', null, 'cm-hop');
    b.than.append(b.hop);
    b.ban = r.ban;
    b.crlf = r.crlf;
    b.lyDo = r.ly_do;
    b.co = r.co;
    b.cat = r.cat;
    // Host không cho sửa thì đó là lý do chỉ đọc, không phải khoá log: không có nút Edit.
    if (!r.sua) b.khoa = false;
    b.ed = CM.tao({
      cha: b.hop,
      chu: r.chu,
      ten: b.ten,
      chiDoc: !r.sua || !!b.khoa,
      ngat: CAI.ngat,
      onDoi: () => {
        b.loi = '';
        veTrang(b);
        veTabs();
        baoDoi(b);
      },
      onLuu: () => luu(b),
    });
    b.hop.addEventListener('keydown', e => phimChiDoc(b, e), true);
    if (r.cat && b.cuoi) b.ed.cuoi();
    if (coXem(b.ten) && b.mdMacDinh) {
      b.mdMacDinh = false;
      xemMd(b, true);
    }
  }
  veTrang(b);
  veTabs();
  baoDoi(b);
};
const napTrang = async (h, b) => {
  b.than.textContent = '';
  b.than.append(el('p', 'Reading…', 'goi'));
  const r = await gui('/ssh/tep', { host: h, duong: b.duong, cuoi: !!b.cuoi });
  dien(b, r);
  if (h === chon && ft(h).hien === b.duong && b.ed && !b.md) b.ed.focus();
};
const luu = async (b, de, tao) => {
  if (b.dangLuu || !b.ed || b.ed.chiDoc || (!de && !tao && !coDoi(b))) return;
  const m = b.ed.moc(),
    chu = b.ed.lay();
  b.dangLuu = true;
  b.loi = '';
  veTrang(b);
  const r = await gui('/ssh/luu', {
    host: b.host,
    duong: b.duong,
    chu,
    ban: b.ban,
    crlf: b.crlf,
    de: !!de,
    tao: !!tao,
    // Cầu tắt hay trả lời hỏng (FR-21): nhả Saving…, giữ chữ và dấu xung đột hay mất, báo ở tab, bấm lưu lại được. Lần lưu đó có tới Host thì lần sau Host báo đổi, không ghi đè.
  }).catch(() => ({ loi: 'Could not save. Jig cannot be reached.', mat: b.mat }));
  b.dangLuu = false;
  b.mat = !!r.mat;
  if (r.doi) b.xung = true;
  else if (r.loi) b.loi = r.loi;
  else if (!r.mat) {
    b.xung = false;
    b.ban = r.ban;
    b.ed.datGoc(m);
    b.luc = new Date().toTimeString().slice(0, 5);
    dongKhac(b);
  }
  veTrang(b);
  veTabs();
  baoDoi(b);
};
const khacDong = (a, c) => {
  let i = 0,
    x = a.length,
    y = c.length;
  while (i < x && i < y && a[i] === c[i]) i++;
  while (x > i && y > i && a[x - 1] === c[y - 1]) {
    x--;
    y--;
  }
  const A = a.slice(i, x),
    C = c.slice(i, y),
    n = A.length,
    m = C.length,
    ra = [];
  if (n * m > 4e6) {
    A.forEach(t => ra.push(['-', t]));
    C.forEach(t => ra.push(['+', t]));
    return { dau: i, ra };
  }
  const w = m + 1,
    d = new Uint32Array((n + 1) * w);
  for (let p = n - 1; p >= 0; p--)
    for (let q = m - 1; q >= 0; q--)
      d[p * w + q] = A[p] === C[q] ? d[(p + 1) * w + q + 1] + 1 : Math.max(d[(p + 1) * w + q], d[p * w + q + 1]);
  let p = 0,
    q = 0;
  while (p < n || q < m) {
    if (p < n && q < m && A[p] === C[q]) {
      ra.push([' ', A[p]]);
      p++;
      q++;
    } else if (q < m && (p === n || d[p * w + q + 1] >= d[(p + 1) * w + q])) ra.push(['+', C[q++]]);
    else ra.push(['-', A[p++]]);
  }
  return { dau: i, ra };
};
const dongKhac = b => {
  if (b.khac) {
    b.khac.remove();
    b.khac = null;
  }
};
const xemKhac = async b => {
  if (b.khac) return dongKhac(b);
  const r = await gui('/ssh/tep', { host: b.host, duong: b.duong });
  if (r.kieu !== 'chu' || r.cat || r.loi) {
    b.loi = r.loi || 'Cannot compare: the file on the Host is over 1 MB or is not text.';
    return veTrang(b);
  }
  const ket = khacDong(r.chu.replace(/\r\n/g, '\n').split('\n'), b.ed.lay().split('\n')),
    o = el('div', null, 'khac');
  o.append(
    el(
      'p',
      ket.ra.length
        ? 'Lines with − are on the Host. Lines with + are your edits. From line ' + (ket.dau + 1) + '.'
        : 'The two versions are identical.',
      'goi',
    ),
  );
  ket.ra.forEach(([k, t]) => o.append(el('div', k + ' ' + t, k === '-' ? 'cu' : k === '+' ? 'moi' : '')));
  b.than.prepend(o);
  b.khac = o;
};
// Mục bấm được của menu …: dòng đầu là đường dẫn đầy đủ (AC-151), không phải mục.
const mucThem = b => [...b.them.children].filter(n => n.tagName === 'BUTTON' && n.style.display !== 'none');
const moThem = (b, v) => {
  b.them.hidden = !v;
  b.nutThem.setAttribute('aria-expanded', v);
  if (v) mucThem(b)[0].focus();
};
// WebKit không chuyển focus khi bấm nút, nên đóng theo chuột và theo lúc cửa sổ mất focus chứ không theo focusout.
const dongThem = e => {
  const b = tabHien();
  if (
    b &&
    b.them &&
    !b.them.hidden &&
    !(e.target.closest && (b.them.contains(e.target) || b.nutThem.contains(e.target)))
  )
    moThem(b, false);
};
addEventListener('mousedown', dongThem);
addEventListener('blur', dongThem);
const moTab = ten => moDuong(noi(ft(chon).duong, ten));
const moDuong = async (d, dong) => {
  const h = chon,
    t = ft(h),
    ten = d.split('/').pop(),
    toi = () => {
      if (dong && h === chon && t.hien === d) LENH_KHUNG['dong-so'](dong);
    };
  if (t.tabs.some(b => b.duong === d)) {
    hienTab(d);
    return toi();
  }
  const b = { host: h, duong: d, ten, cuoi: !dong && LA_LOG.test(ten), mdMacDinh: !dong, khoa: khoaLog(ten, d) };
  const nut = (chu, goiY, lam, lop) => {
      const n = el('button', chu, 'phu j-nut ' + (lop || 'j-nut--lang'));
      n.type = 'button';
      if (goiY) n.title = goiY;
      n.onclick = lam;
      return n;
    },
    muc = (chu, goiY, lam) => {
      const n = nut(chu, goiY, lam);
      n.className = 'phu';
      return n;
    },
    roi = f => e => {
      moThem(b, false);
      f(e);
    };
  b.el = el('div', null, 'trang');
  // AC-151 (FR-65b): không còn hàng đường dẫn riêng. Hàng công cụ này (cỡ, số dòng, Source/Preview, …) của tệp đang xem nằm trên hàng Tab tệp, trước cụm Phiên (datThanh ở khung.js); đường đầy đủ ở tooltip của tab và dòng đầu menu ….
  const bar = (b.bar = el('div', null, 'trang-dau'));
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'File');
  b.tt = el('span', null, 'goi tt');
  const dg = (b.dg = el('div', d, 'dc dg'));
  dg.title = d;
  dg.setAttribute('role', 'none');
  b.cong = el('div', null, 'cong');
  b.nutMd = nut('', '', () => xemMd(b, !b.md), 'j-nut--lang j-ic nut-md');
  b.nutJs = nut(
    'Run JS',
    'Run scripts in HTML previews. They stay isolated from Jig and have no network, but a broken script can freeze the app.',
    doiJs,
  );
  b.nutDoan = nut('', '', () => {
    if (coDoi(b)) return;
    b.cuoi = !b.cuoi;
    napTrang(h, b);
  });
  b.nutNgat = muc('Wrap', 'Wrap long lines', () => {
    CAI.ngat = !CAI.ngat;
    moiTab(x => {
      if (x.ed) x.ed.ngat(CAI.ngat);
    });
    datCai();
  });
  b.nutSua = nut(
    'Edit',
    'This log opened read-only so a stray key cannot change it. Click to edit.',
    () => moKhoa(b),
    'j-nut--phu',
  );
  b.cong.append(b.nutSua, b.nutMd, b.nutJs, b.nutDoan);
  const mTim = muc(
      'Find',
      'Find in file (⌘F)',
      roi(() => {
        if (b.md) xemMd(b, false);
        b.ed.tim();
      }),
    ),
    mNho = muc('Smaller Text', '', () => {
      CAI.co = Math.max(11, CAI.co - 1);
      datCai();
    }),
    mTo = muc('Larger Text', '', () => {
      CAI.co = Math.min(20, CAI.co + 1);
      datCai();
    }),
    mTai = muc(
      'Download',
      'Download this file',
      roi(() => taiVe(b.duong)),
    );
  b.nutLuu = nut('Save', 'Save (⌘S)', () => luu(b), 'j-nut--chinh');
  b.nutDe = nut('Overwrite', 'Replace the file on the Host with your edits', () => hoiTep(b, 'de'), 'j-nut--nguy');
  b.nutKhac = nut('Show diff', 'Compare the Host version with your edits', () => xemKhac(b), 'j-nut--phu');
  b.nutTao = nut('Recreate', 'Recreate the file on the Host from your edits', () => luu(b, false, true), 'j-nut--phu');
  const nap2 = muc(
    'Reload from Host',
    'Replace this tab with the file on the Host',
    roi(() => (coDoi(b) ? hoiTep(b, 'lay') : napTrang(h, b))),
  );
  // Thanh chỉ giữ thứ đang cần. Thao tác còn lại nằm ở menu này và ở Bảng lệnh.
  b.them = el('div', null, 'them j-menu');
  b.them.hidden = true;
  b.them.setAttribute('role', 'menu');
  b.them.append(dg, mTim, b.nutNgat, mNho, mTo, mTai, nap2);
  b.nutThem = nut('More', 'More file actions', () => moThem(b, b.them.hidden), 'j-nut--icon j-ic j-ic--them');
  b.nutThem.setAttribute('aria-haspopup', 'menu');
  b.nutThem.setAttribute('aria-expanded', 'false');
  b.tepNut = { ngat: b.nutNgat, nho: mNho, to: mTo, tai: mTai, lay: nap2, xem: b.nutMd };
  b.chiCm = [mTim, b.nutNgat, mNho, mTo];
  b.them.onkeydown = e => {
    if (e.key === 'Escape') {
      moThem(b, false);
      vaoNoi();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const ds = mucThem(b),
        i = ds.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
      ds[(i + ds.length) % ds.length].focus();
    }
  };
  bar.append(b.tt, b.cong, b.nutKhac, b.nutDe, b.nutTao, b.nutLuu, b.nutThem, b.them);
  b.than = el('div', null, 'trang-than');
  b.el.append(bar, b.than);
  $('#ed-than').append(b.el);
  t.tabs.push(b);
  veTrang(b);
  hienTab(d);
  await napTrang(h, b);
  toi();
};
const taiVe = async (d, tm) => {
  bao('');
  const r = await gui('/ssh/tai-ve', { host: chon, duong: d, thu_muc: !!tm });
  if (r.loi) return bao(r.loi, true);
  const a = el('a');
  a.href = '/ssh/tai?ma=' + encodeURIComponent(r.ma);
  a.download = '';
  document.body.append(a);
  a.click();
  a.remove();
};

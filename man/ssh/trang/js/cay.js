const coChu = n =>
  n == null ? '' : n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const noi = (d, t) => d.replace(/\/$/, '') + '/' + t;
const veTep = () => {
  if (!chon) return baoTep();
  const t = ft(chon);
  if (t.ds == null && !t.loi) {
    // AC-183: Host vừa mở (hay mở lại sau End session) mà chưa có đường nào thì Explorer vào lại thư mục đã nhớ
    const nho = !t.duong && cayNho(chon);
    return nho ? napTep(nho, true) : napTep(t.duong || '');
  }
  baoTep();
};
const napTep = async (d, tuNho) => {
  const h = chon,
    n = ++luot;
  dangDoc = true;
  baoTep();
  const r = await gui('/ssh/thu-muc', { host: h, duong: d });
  if (n !== luot) return;
  dangDoc = false;
  if (r.tep) {
    await napTep(r.thu_muc);
    if (h === chon) moDuong(r.tep);
    return;
  }
  const t = ft(h);
  // AC-183: thư mục đã nhớ không còn hay không đọc được thì về home, báo một câu; home cũng lỗi (đứt kết nối) thì Explorer báo lỗi đó như cũ, không báo câu về home
  if (r.loi && tuNho) {
    await napTep('');
    if (h === chon && !ft(h).loi) bao(`Could not open ${d} on ${h}, so Explorer shows your home folder.`);
    return;
  }
  if (!r.loi) ghiCay(h, r.duong);
  Object.assign(
    t,
    r.loi
      ? { duong: d || t.duong || '', ds: [], loi: r.loi }
      : { duong: r.duong, ds: r.ds, cat: r.cat, tran: r.tran, loi: '' },
  );
  baoTep();
  if (!r.loi) {
    await napNhieu(h, duoi(t, t.duong));
    boMat(t);
    baoTep();
  }
};
// Cây mở tại chỗ: t.ds là cấp gốc, t.mo giữ thư mục đang mở theo đường dẫn đầy đủ. Gập chỉ bỏ thư mục đó, nên mở lại thì các cấp trong vẫn như cũ.
const chaCua = d => d.replace(/\/[^/]*$/, '') || '/';
const dsCua = (t, d) => (d === t.duong ? t.ds : t.mo[d] && t.mo[d].ds);
const duoi = (t, d) => Object.keys(t.mo).filter(k => k.startsWith(noi(d, '')));
const napCon = async (h, d) => {
  const t = ft(h),
    o = t.mo[d];
  if (!o) return;
  const n = (o.so = (o.so || 0) + 1),
    r = await gui('/ssh/thu-muc', { host: h, duong: d });
  if (t.mo[d] !== o || o.so !== n) return;
  if (r.tep) delete t.mo[d];
  else Object.assign(o, r.loi ? { ds: [], cat: false, loi: r.loi } : { ds: r.ds, cat: r.cat, loi: '' });
  baoTep();
};
// Mỗi thư mục mở là một lệnh ssh: đọc vài cái một lúc, chừa chỗ cho terminal như SSH_PHU_LUONG ở cầu.
const napNhieu = async (h, ds) => {
  const con = [...ds],
    chay = async () => {
      while (con.length) await napCon(h, con.shift());
    };
  await Promise.all([chay(), chay(), chay()]);
};
// Thư mục đã mất trên Host thì thôi giữ. Danh sách cha bị cắt thì không kết luận được.
const boMat = t =>
  Object.keys(t.mo).forEach(k => {
    const c = chaCua(k),
      l = c === t.duong ? !t.cat && t.ds : t.mo[c] && !t.mo[c].cat && t.mo[c].ds;
    if (l && !l.some(x => x.thu_muc && noi(c, x.ten) === k)) delete t.mo[k];
  });
const moCay = async (h, d) => {
  const t = ft(h);
  if (t.mo[d] || d === t.duong) return;
  t.mo[d] = { ds: null, cat: false, loi: '' };
  baoTep();
  await napNhieu(h, [d, ...duoi(t, d)]);
  boMat(t);
  baoTep();
};
const gapCay = (h, d) => {
  delete ft(h).mo[d];
  baoTep();
};
const lamMoi = (h, d) => {
  const t = ft(h);
  if (d === t.duong) {
    if (h === chon) napTep(d);
    else t.ds = null;
  } else if (t.mo[d]) napCon(h, d);
};
const daTao = (h, c, d, kieu) => {
  lamMoi(h, c);
  if (kieu === 'tep' && h === chon) moDuong(d);
};
const theoTen = (d, cu, moi) => (d === cu ? moi : d.startsWith(cu + '/') ? moi + d.slice(cu.length) : d);
// Chữ đang sửa nằm trong tab, nên chỉ đổi đường dẫn của tab. Lần lưu sau ghi vào tên mới, b.ban vẫn đúng vì nội dung không đổi.
const daDoiTen = (h, cu, moi) => {
  const t = ft(h),
    c = chaCua(cu);
  t.tabs.forEach(b => {
    const m = theoTen(b.duong, cu, moi);
    if (m === b.duong) return;
    if (t.hien === b.duong) t.hien = m;
    b.duong = m;
    b.ten = m.split('/').pop();
    b.dg.textContent = b.dg.title = m;
    veTrang(b);
  });
  Object.keys(t.mo).forEach(k => {
    const m = theoTen(k, cu, moi);
    if (m !== k) {
      t.mo[m] = t.mo[k];
      delete t.mo[k];
    }
  });
  const x = (dsCua(t, c) || []).find(x => noi(c, x.ten) === cu);
  if (x) x.ten = moi.split('/').pop();
  if (h === chon) ve();
  baoTep();
  lamMoi(h, c);
};
// Tab của tệp vừa xoá đi theo luồng tệp mất của FR-13: giữ chữ, báo rõ, cho tạo lại.
const daXoa = (h, d) => {
  const t = ft(h),
    c = chaCua(d),
    l = dsCua(t, c),
    trong = k => k === d || k.startsWith(d + '/');
  t.tabs.forEach(b => {
    if (trong(b.duong)) {
      b.mat = true;
      b.xung = false;
      b.luc = '';
      veTrang(b);
    }
  });
  Object.keys(t.mo)
    .filter(trong)
    .forEach(k => delete t.mo[k]);
  if (l) {
    const i = l.findIndex(x => noi(c, x.ten) === d);
    if (i >= 0) l.splice(i, 1);
  }
  baoTep();
  lamMoi(h, c);
};

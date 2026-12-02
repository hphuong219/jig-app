// FR-62 (sửa 25/11, Phương chốt): quản lý Phiên SSH về cột bên, cùng chỗ với Explorer. Shell vẽ hàng Host (tên, chấm, số terminal, ▾, ⋯);
// trang này giữ dữ liệu, gửi sang qua baoCha, và làm việc khi shell gọi mucPhienHost, lamPhienHost. Không còn hàng tab Host trên màn SSH.
const dsHost = () => {
  const l = Object.keys(PHIEN),
    cho = doi || dangMo;
  if (cho && !PHIEN[cho]) l.push(cho);
  return l;
};
const hostChon = () => (doi && !PHIEN[doi] ? doi : chon);
// Mỗi Phiên một mục: kieu là màu chấm, du là chữ đầy đủ như dòng đầu menu Session (chuPhien, FR-63), ngan là một dòng cho danh sách. Host đang nối mà chưa có Phiên: cho + chu.
const dsPhien = () =>
  dsHost().map(h => {
    const k = PHIEN[h];
    if (!k) return { h, cho: true, chu: KHOI_PHUC[h] ? 'restoring…' : 'connecting…' };
    const t = ttPhien(k),
      n = (k.tabs && k.tabs.length) || 1;
    return { h, kieu: t.kieu, n, du: chuPhien(t) + ' · ' + soTerm(n), ngan: t.chu + ' · ' + t.gio };
  });
// Nút ⋯ của hàng Host: cùng các mục với menu Session (mucPhien), cho Host đang chọn.
window.mucPhienHost = () => {
  const k = PHIEN[chon];
  return k ? { h: chon, du: chuPhien(ttPhien(k)), muc: mucPhien(k) } : null;
};
window.lamPhienHost = id => lamMuc(id, vaoNoi);
// Cột bên đang hiện thì ⋯ của hàng Host lo việc của Session ▾; ẩn Explorer (⌘B) hay mở trang ngoài Jig thì Session ▾ hiện lại trong cụm.
const datNutPhien = () => {
  const n = $('#t-menu'),
    an = !!CHA && !BEN_AN;
  if (an === n.hidden) return;
  if (an) dongMenu(false);
  n.hidden = an;
};

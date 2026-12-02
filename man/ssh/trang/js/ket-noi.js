// FR-104: nút Connections của màn SSH. Có Phiên thì trong cụm ở mép phải hàng tab trên cùng (FR-62 sửa 25/11 bỏ hàng tab Host), không thêm thanh thứ hai;
// chưa có Phiên thì ở góc trên màn Open a Host. Trạng thái và hộp danh sách do shell giữ (ketNoiNut); trang này chỉ đặt nút.
(() => {
  const tao = window.top && window.top !== window && window.top.ketNoiNut;
  if (!tao) return;
  const cum = $('#cum'),
    rong = $('#rong');
  if (cum) cum.append(tao(document));
  if (rong) rong.append(tao(document));
})();

new ResizeObserver(() => {
  const d = $('#tabs .tab[aria-selected="true"]');
  if (d) d.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}).observe($('#tabs'));
datCai();
nap();
noiSuKien();
veKg();
// Gắn sự kiện của bố cục (FR-65): đứng sau nap() để kiểm cây tệp trích được đoạn trước đó mà không cần DOM.
{
  const r = new ResizeObserver(() => datTerm());
  ['#khung', '#ed-than', '#pn-than'].forEach(q => r.observe($(q)));
}
// AC-151: hàng Tab tệp đổi bề ngang thì xét lại chỗ bớt (cỡ, số dòng, chữ Source/Preview).
new ResizeObserver(() => henGon()).observe($('#ed-dau'));
$('#t-claude').onclick = () => moClaude();
// FR-112: lệnh có phím cũng có lối chuột. Màn rỗng ghi ⌘⇧P thì cạnh đó có nút mở Bảng lệnh của khung (shell.html nhận {jig:'phim'} như phím).
$('#r-lenh').onclick = () => {
  if (CHA) parent.postMessage({ jig: 'phim', k: 'cmd+shift+p' }, CHA);
};
$('#pn-mo').onclick = () => {
  PN_AN = false;
  ve();
  vaoTerm();
};
thaVao($('#ed-dau'), 'editor');
thaVao($('#tha'), 'panel');
// Đường kẻ giữa Tab tệp và panel: kéo để đổi chiều cao (120 px tới hết vùng), bấm đúp để ẩn. Bắt con trỏ nên kéo qua terminal không mất.
{
  const c = $('#chia-ke'),
    p = $('#pn');
  if (PN_CAO) p.style.height = PN_CAO + 'px';
  c.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    const kh = $('#khung'),
      y0 = e.clientY,
      h0 = p.offsetHeight,
      toi = kh.clientHeight - c.offsetHeight;
    c.classList.add('keo');
    kh.classList.add('dang-keo');
    const mv = v => {
        PN_CAO = Math.round(Math.min(toi, Math.max(120, h0 - (v.clientY - y0))));
        p.style.height = PN_CAO + 'px';
      },
      xong = () => {
        c.removeEventListener('pointermove', mv);
        c.removeEventListener('pointerup', xong);
        c.removeEventListener('pointercancel', xong);
        c.classList.remove('keo');
        kh.classList.remove('dang-keo');
        nhoGhi('jig-panel-cao', PN_CAO);
      };
    c.addEventListener('pointermove', mv);
    c.addEventListener('pointerup', xong);
    c.addEventListener('pointercancel', xong);
  });
  c.ondblclick = () => {
    if (!ft(chon).tabs.length) return;
    PN_AN = true;
    ve();
    vaoNoi();
  };
}

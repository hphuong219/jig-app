// Hàng Tab tệp chỉ có tệp (FR-65): không còn tab mang tên Host. Bố cục editor: tệp chỉ ở trạng thái chọn khi nó đứng trước terminal.
const veTabs = () => {
  const t = ft(chon),
    chonTep = boCuc() !== 'editor' || t.truoc === 'tep',
    ky = JSON.stringify([chon, t.hien, chonTep, t.tabs.map(b => [b.duong, coDoi(b)])]);
  if (ky === kyTab) return;
  kyTab = ky;
  const h = $('#tabs');
  h.textContent = '';
  // AC-160: tab chưa lưu mang lớp doi, chấm nằm ở chỗ × như prototype (rê tab thì lại thấy ×); tên không còn tiền tố ●.
  const nut = (ten, goiY, dang, bam, dong, doi, menu) => {
    const d = el('div', null, 'tab j-tab' + (doi ? ' doi' : ''));
    d.setAttribute('role', 'tab');
    d.setAttribute('aria-selected', dang);
    const b = el('button', ten, 'tab-ten j-tab-ten');
    b.type = 'button';
    b.title = goiY;
    if (doi) b.setAttribute('aria-label', ten + ', unsaved changes');
    b.onclick = bam;
    d.append(b);
    if (dong) {
      const x = el('button', '×', 'tab-x j-tab-x');
      x.type = 'button';
      x.setAttribute('aria-label', 'Close ' + ten);
      x.title = 'Close (⌘W)';
      x.onclick = dong;
      d.append(x);
    }
    // FR-138: macOS không sinh contextmenu từ Shift+F10 hay phím Menu, nên nghe phím
    d.oncontextmenu = e => menu(e, d);
    d.onkeydown = e => {
      if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) menu(e, d);
    };
    h.append(d);
  };
  t.tabs.forEach(b =>
    nut(
      b.ten,
      b.duong,
      chonTep && t.hien === b.duong,
      () => hienTab(b.duong),
      () => dongTab(b),
      coDoi(b),
      (e, d) => moMenuTep(e, d, b),
    ),
  );
  const dang = h.querySelector('.tab[aria-selected="true"]');
  if (dang) dang.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
// Ảnh dán trong terminal (app/phim.js gửi lên): chỉ nhận từ khung terminal của trang này, đúng origin của khung đó.
addEventListener('message', async e => {
  const d = e.data;
  if (!d || d.jig !== 'dan-anh' || !(d.anh instanceof ArrayBuffer)) return;
  const f = [...document.querySelectorAll('#khung>iframe')].find(x => x.contentWindow === e.source);
  if (!f || new URL(f.src, location.href).origin !== e.origin) return;
  danAnh(f.dataset.h, d.loai, d.anh);
});
// danAnh (AC-108) ở pty.js: cửa sổ phụ của một tab (FR-90) cũng dán ảnh.
const vaoTerm = () => vaoKhung(khungHien());
// Đưa terminal ra trước: bố cục editor thì terminal đứng trước tệp, bố cục panel thì hiện panel và chọn terminal thay cho Ports.
const raTerm = t => {
  t.truoc = 'term';
  t.o = 'term';
  if (boCuc() === 'panel') PN_AN = false;
};
const hienTerm = () => {
  raTerm(ft(chon));
  ve();
  vaoTerm();
};
// Đổi tên tab terminal tại chỗ: Enter hay rời ô thì lưu, Esc thì thôi. Để trống là về tên mặc định Terminal N. Tên nằm trong tmux nên Reconnect vẫn giữ.
// suaTen: lượt đổi tên đang mở {h, o, ket}. Trong lúc đó hàng tab không vẽ lại, nên nó chỉ được coi là đang mở khi ô còn nằm trong hàng tab, đang giữ con trỏ và đang hiện
// (dangSua): ô mất mà không có blur (hàng tab vẽ lại, panel ẩn, Phiên thôi) thì veTerm kết thúc nó, kẻo hàng tab đứng yên mãi: terminal mở thêm không hiện, tới trần 6 thì hết mở được.
let suaTen = null;
const dangSua = () =>
  !!suaTen &&
  suaTen.h === chon &&
  document.activeElement === suaTen.o &&
  $('#ttabs').contains(suaTen.o) &&
  !suaTen.o.closest('[hidden]');
const suaTenTab = (d, b, t, i) => {
  if (dangSua() || !$('#ttabs').contains(d)) return;
  if (suaTen) suaTen.ket(true);
  const h = chon,
    o = el('input', null, 'j-o ttab-sua');
  o.value = t.ten || '';
  o.placeholder = 'Terminal ' + (i + 1);
  o.maxLength = 40;
  o.spellcheck = false;
  o.autocomplete = 'off';
  o.setAttribute('aria-label', 'Rename ' + (t.ten || 'Terminal ' + (i + 1)));
  let xong = false;
  const ket = async luu => {
    if (xong) return;
    xong = true;
    suaTen = null;
    const moi = o.value.trim(),
      doi = luu && moi !== (t.ten || '');
    o.remove();
    b.hidden = false;
    if (doi) b.textContent = moi || o.placeholder;
    if (doi) {
      const r = await gui('/ssh/tab', { host: h, lam: 'doi-ten', id: t.id, ten: moi }).catch(() => ({
        loi: 'Could not rename the terminal.',
      }));
      if (r.loi) bao(r.loi, true);
    }
    kyTerm = '';
    await nap();
  };
  suaTen = { h, o, ket };
  o.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      ket(true).then(vaoTerm);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      ket(false).then(vaoTerm);
    }
  };
  o.onblur = () => ket(true);
  b.hidden = true;
  d.insertBefore(o, b);
  o.focus();
  o.select();
};
// FR-116: terminal mới (lam moi) không nói thư mục thì mở ở thư mục của Explorer, như ✻; '' là Home.
const tabLam = async (lam, id, oTep, thu_muc) => {
  // ⌘T lúc đang gõ tên: lưu tên rồi mở, để tab mới hiện ngay
  if (suaTen && (lam === 'moi' || lam === 'claude')) suaTen.ket(true);
  if (lam === 'moi' && thu_muc === undefined) thu_muc = thuMucClaude();
  const r = await gui('/ssh/tab', { host: chon, lam, id, thu_muc: thu_muc || '' }).catch(() => ({
    loi: 'Jig cannot be reached.',
  }));
  if (r.loi) bao(r.loi, true);
  else bao('');
  await nap();
  if (suaTen) return;
  oTep ? vaoNoi() : hienTerm();
};

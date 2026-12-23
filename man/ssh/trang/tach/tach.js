// Cửa sổ phụ của một tab terminal (FR-90, AC-186). /ssh/tach?host=&tab=@id: một Terminal của xterm.js (pty.js) nối /ssh/pty với tach=1 vào đúng
// cửa sổ tmux của tab, không mở phiên SSH mới. Trạng thái tới từ cửa sổ chính qua app (jigTrangThai), cùng ảnh với SSE ở đó; không nhận được
// lâu thì tự hỏi /ssh/trang-thai. Tab hay Phiên không còn thì báo app đóng cửa sổ. Đóng cửa sổ (app gọi jigVe) thì báo cầu để tab về cửa sổ chính.
const Q = new URLSearchParams(location.search),
  TH = Q.get('host') || '',
  TT = Q.get('tab') || '';
// Tên pty.js và phien.js đọc: trang này chỉ có một Host, không có Tab tệp, không chờ gõ.
let chon = TH,
  doi = '',
  PHIEN = {},
  GIU = [],
  PB = 0,
  lucAnh = 0,
  daThay = false,
  xong = false;
const tabHien = () => null;
// không có ảnh nào tới trong chừng này (cửa sổ chính chưa nạp, không ở trong app) thì tự hỏi cầu
const TACH_HOI_MS = 8000;
const bao = (t, loi) => {
  const b = $('#bao');
  b.textContent = t || '';
  b.hidden = !t;
  b.className = 'bao ' + (loi ? 'nang' : 'tin');
};
const gui = async (d, t) =>
  (await fetch(d, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) })).json();
const baoApp = m => {
  try {
    window.webkit.messageHandlers.jigCuaSo.postMessage(m);
    return true;
  } catch {
    return false;
  }
};
// Tên tab như ở cửa sổ chính: tên đặt, không thì Terminal N theo thứ tự trong cả Phiên.
const tenTab = (k, i) => (i < 0 ? '' : k.tabs[i].ten || 'Terminal ' + (i + 1));
// AC-765: Phiên hết hạn thì cửa sổ ở lại với lý do (terminal tự biến mất đúng là điều người dùng báo lỗi); ⌘W, nút đỏ hay Close Window mới đóng.
// Ba tên này nằm trong JIG.ssh vì AC-313 không cho thêm tên toàn cục.
const JIG = {
  ssh: {
    hetHan: false,
    dongCua: () => {
      if (!baoApp({ lam: 'dong', host: TH, tab: TT, ly: 'time limit' })) window.close();
    },
    ketHetHan: giu => {
      if (xong) return;
      xong = JIG.ssh.hetHan = true;
      boXt(TH);
      const cau = 'Session on ' + TH + ' reached its time limit.';
      $('#dau').dataset.kieu = 'vua';
      $('#tt').textContent = 'Time limit reached';
      $('#gio').hidden = $('#them').hidden = true;
      bao(
        cau +
          (giu === true
            ? ' Programs keep running in tmux on the Host.'
            : giu === false
              ? ' Programs that were not in tmux on the Host have stopped.'
              : '') +
          ' Reopen the Host in the main window.',
        true,
      );
      $('#ve').textContent = 'Close Window';
      $('#ve').title = '';
      $('#ve').onclick = JIG.ssh.dongCua;
    },
  },
};
// Hết: tab đã thoát, Phiên đã ngắt hay End on Host. Không nối lại nữa; app đóng cửa sổ, ngoài app thì để câu báo.
const ketThuc = cau => {
  if (xong) return;
  xong = true;
  boXt(TH);
  $('#dau').dataset.kieu = 'nang';
  $('#tt').textContent = cau;
  bao(cau, true);
  baoApp({ lam: 'dong', host: TH, tab: TT, ly: cau });
};
const apDung = k => {
  if (!k || !k.phien || xong || k.phien_ban < PB) return false;
  if (k.phien_ban) PB = k.phien_ban;
  lucAnh = Date.now();
  PHIEN = k.phien;
  GIU = k.giu || [];
  GIU_HOST = !!k.giu_host;
  const p = PHIEN[TH];
  if (!p) {
    // Cầu vừa khởi động lại: phiên tmux còn (giu) thì chờ terminal tự nối lại, không đóng
    // AC-765: chỉ hết hạn mới ở lại; thoát shell, Disconnect, End on Host thì đóng như trước. Cầu cũ không có dong_vi thì cũng như trước.
    const d = daThay && (k.dong_vi || []).find(v => v.host === TH);
    if (!GIU.includes(TH) && d && d.ly === 'het_han') JIG.ssh.ketHetHan(d.giu);
    else if (!GIU.includes(TH)) ketThuc(daThay ? 'The Session on ' + TH + ' ended.' : TH + ' is not open in Jig.');
    return true;
  }
  const i = (p.tabs || []).findIndex(t => t.id === TT);
  if (i < 0) {
    // Ảnh không có tab nào là tmux chưa trả lời: giữ nguyên
    if ((p.tabs || []).length) ketThuc('This terminal has closed.');
    return true;
  }
  daThay = true;
  const t = ttPhien(p),
    dut = !!p.tabs[i].dut || t.tt === 'dut',
    ten = TH + ' · ' + tenTab(p, i);
  document.title = ten;
  $('#ten').textContent = ten;
  $('#dau').dataset.kieu = dut ? 'nang' : t.kieu;
  $('#tt').textContent = dut ? 'Disconnected' : t.tt === 'xong' ? '' : t.chu;
  $('#dau').title = chuPhien(t);
  $('#gio').hidden = !t.it;
  $('#gio').textContent = t.gio;
  $('#them').hidden = !t.it;
  if (!XT[TH]) {
    taoXt(TH, { url: p.url, tabs: [{ id: TT, dang: true }] }, true);
    XT[TH].el.classList.add('hien');
    window.term = XT[TH].term;
  }
  return true;
};
const nap = async () => {
  try {
    apDung(await lay('/ssh/trang-thai'));
  } catch {}
};
// App gọi: ảnh trạng thái từ cửa sổ chính, và lúc sắp đóng cửa sổ. jigVe báo cầu bỏ dấu tách ngay, tab hiện lại ở cửa sổ chính.
window.jigTrangThai = k => apDung(k);
window.jigVe = () => {
  const x = XT[TH];
  if (x) xtLenh(x, { t: 've' });
  xong = true;
  return true;
};
// Về cửa sổ chính: trong app thì app đóng cửa sổ (gọi jigVe trước), ngoài app thì tự báo cầu rồi đóng.
const veChinh = () => {
  if (baoApp({ lam: 've', host: TH, tab: TT })) return;
  window.jigVe();
  window.close();
};
$('#ve').onclick = veChinh;
// AC-764: Extend ở cửa sổ phụ thêm một hạn như cũ của Phiên (han, ít nhất 15 phút) tính từ bây giờ; nút chỉ hiện khi còn dưới 15 phút nên không bao giờ rút ngắn.
$('#them').onclick = async () => {
  const b = $('#them');
  b.disabled = true;
  const r = await gui('/ssh/gia-han', { host: TH }).catch(() => ({ loi: 'Jig cannot be reached.' }));
  b.disabled = false;
  if (r.loi) return bao(r.loi, true);
  bao('');
  await nap();
};
// ── Đóng terminal (AC-189, Phương 18/11: «Tắt terminal, hỏi nếu đang chạy lệnh»). ⌘W và nút đỏ đóng tab như × ở cửa sổ chính, không trả tab về.
// Cầu hỏi Host tab có đang chạy lệnh (/ssh/tab chay, hạn 1,5 s): shell rảnh thì đóng luôn; đang chạy lệnh hay không biết thì hỏi;
// tab cuối của Phiên thì không đóng được, hỏi Disconnect như ở cửa sổ chính.
let HOI = null;
const dongHoi = () => {
  if (!HOI) return;
  HOI = null;
  $('#hop').hidden = true;
  if (XT[TH]) XT[TH].term.focus();
};
const moHoi = (tua, cau, nut, lam) => {
  $('#hop-tua').textContent = tua;
  $('#hop-noi').textContent = cau;
  const h = $('#hop-nut');
  h.textContent = '';
  const huy = el('button', 'Cancel', 'j-nut j-nut--phu');
  huy.type = 'button';
  huy.onclick = dongHoi;
  const co = el('button', nut, 'j-nut j-nut--nguy');
  co.type = 'button';
  co.onclick = () => {
    dongHoi();
    lam();
  };
  h.append(huy, co);
  HOI = { huy, co };
  $('#hop').hidden = false;
  huy.focus();
};
$('#hop').addEventListener('keydown', e => {
  if (!HOI) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    dongHoi();
  } else if (e.key === 'Tab') {
    e.preventDefault();
    (document.activeElement === HOI.huy ? HOI.co : HOI.huy).focus();
  }
});
const tatTab = async () => {
  const r = await gui('/ssh/tab', { host: TH, lam: 'dong', id: TT }).catch(() => ({ loi: 'Jig cannot be reached.' }));
  if (r.loi) return bao(r.loi, true);
  xong = true;
  boXt(TH);
  baoApp({ lam: 'dong', host: TH, tab: TT, ly: 'closed' });
};
let dangDong = false;
const dongTerm = async () => {
  if (JIG.ssh.hetHan) return JIG.ssh.dongCua();
  if (dangDong || HOI || xong) return;
  dangDong = true;
  const k = await gui('/ssh/tab', { host: TH, lam: 'chay', id: TT }).catch(() => ({ loi: '' }));
  dangDong = false;
  if (k.loi != null && !k.ok) return k.loi ? bao(k.loi, true) : bao('Jig cannot be reached.', true);
  const p = PHIEN[TH] || {},
    i = (p.tabs || []).findIndex(t => t.id === TT),
    ten = i < 0 ? 'this terminal' : tenTab(p, i);
  if (k.cuoi)
    return moHoi(
      'This is the last terminal of ' + TH,
      'A Session keeps at least one terminal. Disconnect to close it' +
        (GIU_HOST && p.giu_tren_host ? '; what runs in it keeps running on ' + TH + '.' : '.'),
      'Disconnect',
      async () => {
        const r = await gui('/ssh/tat', { host: TH }).catch(() => ({ loi: 'Jig cannot be reached.' }));
        if (r.loi) return bao(r.loi, true);
        ketThuc('The Session on ' + TH + ' ended.');
      },
    );
  if (k.ranh === true) return tatTab();
  moHoi(
    'Close ' + ten + '?',
    k.ranh === false
      ? '“' + k.lenh + '” is still running in ' + ten + '. Closing the terminal stops it.'
      : 'Jig could not tell if a command is running. Closing the terminal stops anything running in it.',
    'Close Terminal',
    tatTab,
  );
};
window.jigDong = () => {
  dongTerm();
  return true;
};
let henChep = 0;
const chepTerm = async () => {
  const r = await gui('/ssh/chep-term', { host: TH, tab: TT }).catch(() => ({ loi: 'Jig cannot be reached.' }));
  if (r.loi) return bao(r.loi, true);
  bao('Copied ' + r.so + (r.so === 1 ? ' character' : ' characters'));
  clearTimeout(henChep);
  henChep = setTimeout(() => {
    if ($('#bao').textContent.startsWith('Copied ')) bao('');
  }, 3000);
};
// Phím của app (phim.js bắt ở pha capture, báo lên window.top là chính trang này): ⌘W đóng cửa sổ này; phím khác thuộc cửa sổ chính, app chuyển sang đó.
addEventListener('message', e => {
  const d = e.data;
  if (e.source !== window || !d || d.jig !== 'phim' || typeof d.k !== 'string') return;
  if (d.k === 'cmd+w') return dongTerm();
  if (d.k === 'cmd+shift+n') return;
  // ⌘C: chép chữ chọn ở chính cửa sổ này (AC-85, FR-90), không phải của cửa sổ chính và không đưa cửa sổ chính lên
  if (d.k === 'cmd+c') return chepTerm();
  baoApp({ lam: 'phim', k: d.k });
});
addEventListener('pagehide', () => {
  if (!xong) window.jigVe();
});
if (!TH || !/^@\d+$/.test(TT)) ketThuc('This window has no terminal to show.');
else if (!PTY) ketThuc('Separate windows need the built-in terminal. Jig is running with CAU_TERM=ttyd.');
else {
  nap();
  setInterval(() => {
    if (!xong && Date.now() - lucAnh > TACH_HOI_MS) nap();
  }, TACH_HOI_MS / 2);
}

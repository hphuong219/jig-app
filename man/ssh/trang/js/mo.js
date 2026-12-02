// FR-114: Host đang nhận lại phiên trên Host: h -> { n, het }. Quá KHOI_PHUC_MS thì thôi chờ, hiện những gì đã về.
const KHOI_PHUC = {},
  KHOI_PHUC_MS = 20000;
// muon là Host bấm sau cùng, mọi nhánh chỉ hỏi biến này. Trong lúc doi còn đó, không terminal nào giữ focus nên phím không thể rơi vào Host cũ; phím ở lại trang này, giữ trong goCho, và chỉ giao cho đúng Host đã được bấm.
const san = h => {
  const k = PHIEN[h],
    f = khungCua(h);
  return !!(k && k.tabs.length && f && f.dataset.xong);
};
const boCho = () => {
  doi = '';
  goCho = '';
};
const nhaTerm = () => {
  const a = document.activeElement;
  if (laTerm(a)) a.blur();
};
const giao = async h => {
  if (dangGiao === h) return;
  dangGiao = h;
  for (let i = 0; i < 100 && doi === h && !san(h); i++) {
    await new Promise(r => setTimeout(r, 100));
    await nap().catch(() => {});
  }
  while (doi === h && goCho && san(h) && (!tabHien() || termHien())) {
    const t = goCho;
    goCho = '';
    const r = await gui('/ssh/go', { host: h, chu: t }).catch(() => ({
      loi: 'Could not send what you typed to the terminal.',
    }));
    if (r.loi) {
      bao(r.loi, true);
      break;
    }
  }
  dangGiao = '';
  if (doi === h) {
    if (goCho) bao('The terminal was not ready, so what you typed was not sent.', true);
    boCho();
    ve();
    vaoNoi();
  }
};
const mo = async h => {
  muon = h;
  if (doi !== h) boCho();
  if (PHIEN[h]) {
    if (!san(h)) doi = h;
    chuyen(h);
    if (doi === h) {
      nhaTerm();
      giao(h);
    }
    return;
  }
  doi = h;
  // FR-114: Host còn phiên tmux trên Host (GIU, AC-160): tới khi đủ số terminal, vùng terminal ghi Restoring N terminals…, không hiện terminal trống.
  if (GIU.includes(h) && (GIU_SO[h] || 0) > 0) KHOI_PHUC[h] = { n: GIU_SO[h], het: Date.now() + KHOI_PHUC_MS };
  ve();
  nhaTerm();
  if (dangMo) return;
  dangMo = h;
  bao('');
  baoCha();
  const r = await gui('/ssh/mo', { host: h }).catch(() => ({ loi: 'Could not open the terminal. Try again.' }));
  dangMo = '';
  await nap().catch(() => {});
  if (muon !== h) {
    if (muon && !PHIEN[muon]) mo(muon);
    return;
  }
  if (PHIEN[h] && !r.loi) {
    try {
      const ds = JSON.parse(localStorage.getItem(TEP_CU + h) || '[]');
      localStorage.removeItem(TEP_CU + h);
      if (Array.isArray(ds) && ds.length && !(FT[h] && FT[h].tabs.length) && !MO_TEP[h])
        MO_TEP[h] = ds.filter(d => typeof d === 'string');
    } catch (e) {}
    if (typeof boCanTmux === 'function') boCanTmux();
    chuyen(h);
    giao(h);
    return;
  }
  delete KHOI_PHUC[h];
  muon = '';
  boCho();
  // FR-109: chỉ thiếu tmux trên Mac thì màn One thing before <Host> (can-tmux.js) thay dải lỗi; lần Check again còn thiếu thì ghi tmux was not found…
  if (typeof chiThieuTmux === 'function' && chiThieuTmux(r)) return moCanTmux(h, !!CAN_TMUX && CAN_TMUX.h === h);
  if (typeof boCanTmux === 'function') boCanTmux();
  if (r.loi) bao(r.loi, true);
  if (r.loi && r.cai_dat) {
    // FR-83: máy thiếu tmux hay ttyd thì câu báo kèm đường tới Setup, nơi nhập được đường dẫn
    const a = document.createElement('a');
    a.textContent = 'Open Setup';
    a.href = '#';
    a.onclick = e => {
      e.preventDefault();
      top.location.hash = 'cai-dat';
    };
    $('#bao').append(' ', a);
  }
  ve();
  vaoNoi();
};
window.moHost = h => {
  if (MAY.some(x => x.ten === h)) mo(h);
};

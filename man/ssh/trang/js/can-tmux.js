// FR-109 (P:658-664): Mac thiếu tmux thì màn One thing before <Host> thay cho dải lỗi. Check again hỏi lại /ssh/mo (cầu dò sâu lại, setup.need_tools):
// còn thiếu thì câu tmux was not found…, có rồi thì Host mở như thường. Không có Continue without tmux (Q-S3 chưa chốt).
// CAN_TMUX: { h, dang } khi đang hiện màn này; mo() đặt và bỏ.
let CAN_TMUX = null;
const CT_LOI =
    'tmux was not found in /opt/homebrew/bin, /usr/local/bin or your PATH. If brew is still installing, wait for it to finish and check again.',
  CT_NHO = 'Can you install tmux on my Mac for Jig? brew install tmux';
// Chỉ thiếu tmux (đường pty, mặc định). Thiếu cả ttyd (CAU_TERM=ttyd) thì giữ dải lỗi kèm Open Setup như cũ.
const chiThieuTmux = r =>
  !!r && !!r.loi && Array.isArray(r.cai_dat) && r.cai_dat.length === 1 && r.cai_dat[0] === 'tmux';
// Chép chữ: trang này có quyền clipboard-write (shell.html); không được thì nhờ app như Copy Path của shell.
const chepChu = async t => {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch (e) {}
  try {
    top.webkit.messageHandlers.chep.postMessage(t);
    return true;
  } catch (e) {
    return false;
  }
};
const baoNhoCha = t => {
  if (CHA && parent.baoNho) parent.baoNho(t);
  else bao(t);
};
// Trả true khi màn đang hiện, để veKhung ẩn màn Open a Host.
const veCanTmux = k => {
  const o = $('#can-tmux'),
    hien = !!CAN_TMUX && !k;
  o.hidden = !hien;
  if (!hien) return false;
  $('#ct-tua').textContent = 'One thing before ' + CAN_TMUX.h;
  const l = $('#ct-lai');
  l.textContent = CAN_TMUX.dang ? 'Checking…' : 'I installed it, check again';
  l.disabled = !!CAN_TMUX.dang;
  $('#ct-loi').textContent = CAN_TMUX.loi || '';
  $('#ct-loi').hidden = !CAN_TMUX.loi;
  return true;
};
const moCanTmux = (h, lai) => {
  const dau = !CAN_TMUX;
  CAN_TMUX = { h, dang: false, loi: lai ? CT_LOI : '' };
  bao('');
  ve();
  if (dau) $('#ct-chep').focus();
  else if (lai) $('#ct-lai').focus();
};
const boCanTmux = () => {
  CAN_TMUX = null;
};
$('#ct-chep').onclick = async () =>
  baoNhoCha(
    (await chepChu('brew install tmux'))
      ? 'Copied: brew install tmux'
      : 'Could not copy. Type brew install tmux in Terminal.',
  );
$('#ct-nho').onclick = async () =>
  baoNhoCha(
    (await chepChu(CT_NHO)) ? 'Copied: “' + CT_NHO + '” Paste it to DevOps.' : 'Could not copy. Ask DevOps: ' + CT_NHO,
  );
$('#ct-lai').onclick = () => {
  if (!CAN_TMUX || CAN_TMUX.dang) return;
  CAN_TMUX.dang = true;
  CAN_TMUX.loi = '';
  ve();
  mo(CAN_TMUX.h);
};
$('#ct-lui').onclick = () => {
  boCanTmux();
  ve();
  $('#r-tim').focus();
};

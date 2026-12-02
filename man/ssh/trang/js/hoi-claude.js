// FR-107, FR-111: Ask Claude about a failure. The Jenkins page builds the question from what is on its screen and calls
// window.hoiClaude through the shell. A Claude tab opens in the Explorer folder of the selected Host and the question is typed
// into it. Jig never presses Return: the user reads the question and sends it.
let hoiCho = null;
// Same patterns as SECRET in cau/ssh/ask.py: the bridge hides these values again before typing, so the preview shows what is typed.
const HOI_CHE = [
  /\b([A-Z0-9_.-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|PWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CREDENTIALS?)[A-Z0-9_.-]*)(\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi,
  /\b(Bearer|Basic)(\s+)([A-Za-z0-9._~+/=-]{8,})/gi,
  /()()\b(glpat-[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abpr]-[A-Za-z0-9-]{10,})/g,
];
const cheHoi = chu => HOI_CHE.reduce((t, p) => t.replace(p, '$1$2[hidden]'), String(chu || ''));
const hoiClaude = async chu => {
  if (!PHIEN[chon] || PHIEN[chon].dut) {
    hoiCho = chu;
    bao('Open a Host to ask Claude. Your question is kept until a Host is connected.', false, {
      chu: 'Open a Host',
      lam: () => CHA && parent.postMessage({ jig: 'phim', k: 'cmd+o' }, CHA),
    });
    if (CHA) parent.postMessage({ jig: 'phim', k: 'cmd+o' }, CHA);
    return 'cho';
  }
  hoiCho = null;
  const h = chon;
  if (!(await xemHoi(h, thuMucClaude(), chu))) return 'huy';
  if (!PHIEN[h] || PHIEN[h].dut) {
    bao('The Session on ' + h + ' closed. Nothing was sent to Claude.', true);
    return 'loi';
  }
  bao('Opening Claude on ' + h + '. Jig types your question when Claude is ready…');
  let r;
  try {
    r = await gui('/ssh/hoi-claude', { host: h, chu, thu_muc: thuMucClaude() });
  } catch {
    r = { loi: 'Jig cannot be reached.' };
  }
  await nap();
  hienTerm();
  bao(r.loi || 'Your question is typed into Claude on ' + h + '. Read it, then press Return to send.', !!r.loi);
  return r.loi ? 'loi' : 'ok';
};
// P:769-771: the question is shown first. Open Claude tab goes on; Cancel, Esc or the Session closing answers false.
const xemHoi = (h, tm, chu) =>
  new Promise(xong => {
    try {
      window.focus();
    } catch (e) {}
    moHop(
      {
        tua: 'Ask Claude',
        cau: [
          `Opens Claude Code on ${h} in ${tm || 'your home folder'}, with this question typed in. Nothing is sent until you press Enter in Claude. No secret values are included.`,
        ],
        pre: cheHoi(chu),
        nut: [{ chu: 'Cancel' }, { chu: 'Open Claude tab', lop: 'j-nut--chinh', lam: 'go', chinh: true }],
      },
      () => {
        xong(false);
        vaoNoi();
      },
      () => xong(true),
    );
    HOP.h = h;
    HOP.bo = () => xong(false);
  });
// A Host connected after the user asked: ask now, once.
const hoiTiep = () => {
  if (hoiCho && PHIEN[chon] && !PHIEN[chon].dut) hoiClaude(hoiCho);
};
window.hoiClaude = hoiClaude;

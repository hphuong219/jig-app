// AC-509 (FR-274, FR-126), D-110: đo khung nào có tài liệu lúc mở app, khung nào nạp lại khi đổi Project, Workspace.
// Chạy trọn script của shell.html trên DOM giả (tests/ws_nap.cjs), không trình duyệt, không cầu. In một dòng JSON.
//   node tests/do_khung_nap.cjs                       — đo shell.html hiện tại
//   SHELL_HTML=/đường/shell.html node tests/do_khung_nap.cjs   — đo bản khác (số trước)
// Thoát 1 khi mở app ở #jenkins mà khung có tài liệu khác «ct jk ssh» (falsifier AC-509), hay SSH bị nạp lại.
const { mo, ngat, CC } = require('./ws_nap.cjs');

const W = { ma: 'dddddddd', ten: 'All tools', mau: 2, du_an: ['cfm', 'pay'], cong_cu: CC };
const W3 = { ma: 'eeeeeeee', ten: 'Other', mau: 4, du_an: ['tool'], cong_cu: CC };
const K = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'];
const coTaiLieu = (t) => K.filter((k) => !/^(cho |blank$)/.test(t.url(k)));
const chup = (t) => Object.fromEntries(K.map((k) => [k, t.f(k).nap]));
const napTu = (t, truoc) => K.filter((k) => t.f(k).nap > truoc[k]);

(async () => {
  const t = await mo({ ds: [W, W3], dang: W.ma, du_an: 'cfm', hash: '#jenkins', phien: { 'jig-ws-dang': JSON.stringify(W), 'jig-du-an': 'cfm' } });
  const luc_mo = coTaiLieu(t);
  // Người dùng đã mở Git, API, Setup, rồi đứng ở Secrets (Argo chưa mở)
  for (const m of ['git', 'api', 'cai-dat', 'secret']) { t.ctx.chuyen(m); await ngat(); }
  const da_mo = coTaiLieu(t), ssh0 = t.f('ssh').nap;
  let s = chup(t); await t.ctx.jigDoiDa('pay'); await ngat(); const doi_da = napTu(t, s);
  s = chup(t); await t.ctx.jigDoiWs(W3.ma); await ngat(); const doi_ws = napTu(t, s);
  const kq = { mo: luc_mo.join(' '), so_tai_lieu_mo: luc_mo.length + 1, da_mo: da_mo.join(' '), doi_da: doi_da.join(' '), doi_ws: doi_ws.join(' '), ssh: t.f('ssh').nap - ssh0 };
  console.log(JSON.stringify(kq));
  const sai = [];
  if (kq.mo !== 'ct jk ssh') sai.push(`mở app ở #jenkins có tài liệu ở «${kq.mo}», phải là «ct jk ssh»`);
  if (kq.ssh) sai.push(`SSH nạp lại ${kq.ssh} lần sau hai lần đổi`);
  if (sai.length) { console.error('SAI: ' + sai.join('; ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(2); });

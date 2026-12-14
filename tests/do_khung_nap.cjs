// AC-509, AC-510 (FR-274, FR-126, FR-133), D-110: đo khung nào có tài liệu lúc mở app, khung nào nạp khi đổi Project, Workspace.
// Chạy trọn script của shell.html trên DOM giả (tests/ws_nap.cjs), không trình duyệt, không cầu. In một dòng JSON.
//   node tests/do_khung_nap.cjs                       — đo shell.html hiện tại
//   SHELL_HTML=/đường/shell.html node tests/do_khung_nap.cjs   — đo bản khác (số trước)
// Nạp = reload, replace, hay gán src từ data-src (mở màn lần đầu, hay mở lại sau khi bị trả về); tính cả lần mở màn đích ngay sau khi đổi.
// Thoát 1 khi (AC-509) mở app ở #jenkins mà khung có tài liệu khác «ct jk ssh»; (AC-510) đổi Project hay Workspace mà > 3 khung nạp,
// khung ẩn không việc dở còn tài liệu (của Project cũ), mở API sau đó không mang Project mới, SSH nạp lại.
const { mo, ngat, CC } = require('./ws_nap.cjs');

const W = { ma: 'dddddddd', ten: 'All tools', mau: 2, du_an: ['cfm', 'pay'], cong_cu: CC };
const W3 = { ma: 'eeeeeeee', ten: 'Other', mau: 4, du_an: ['tool'], cong_cu: CC };
const K = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'], TRANG = { gt: 'git', ar: 'argo', sm: 'secret', ap: 'api', cd: 'cai-dat' };
const coTaiLieu = (t) => K.filter((k) => !/^(cho |blank$)/.test(t.url(k)));
const chup = (t) => Object.fromEntries(K.map((k) => [k, t.f(k).nap + t.f(k).mo]));
const napTu = (t, truoc) => K.filter((k) => t.f(k).nap + t.f(k).mo > truoc[k]);
// khung ẩn (không phải màn đang hiện, Waiting, Jenkins, SSH) mà còn tài liệu: tài liệu đó vẫn gửi được header của Project cũ
const anCon = (t) => Object.keys(TRANG).filter((k) => TRANG[k] !== t.man() && t.f(k).location.pathname !== 'about:blank' && !t.url(k).startsWith('cho ') && !t.f(k).doi);

(async () => {
  // Workspace Other đã nhớ Công cụ Git: đổi sang đó thì Git là màn đích
  const t = await mo({ ds: [W, W3], dang: W.ma, du_an: 'cfm', hash: '#jenkins', phien: { 'jig-ws-dang': JSON.stringify(W), 'jig-du-an': 'cfm' }, kho: { ['jig-ws-' + W3.ma]: '{"cong_cu":"git"}' } });
  const luc_mo = coTaiLieu(t);
  // Người dùng đã mở Git, API, Setup, rồi đứng ở Secrets (Argo chưa mở)
  for (const m of ['git', 'api', 'cai-dat', 'secret']) { t.ctx.chuyen(m); await ngat(); }
  const da_mo = coTaiLieu(t), ssh0 = chup(t).ssh;
  let s = chup(t); await t.ctx.jigDoiDa('pay'); await ngat(); const doi_da = napTu(t, s), an_da = anCon(t);
  s = chup(t); t.ctx.chuyen('api'); await ngat(); const api = t.url('ap'), mo_api = napTu(t, s);
  t.ctx.chuyen('secret'); await ngat();
  s = chup(t); await t.ctx.jigDoiWs(W3.ma); await ngat(); const doi_ws = napTu(t, s), an_ws = anCon(t);
  const kq = { mo: luc_mo.join(' '), so_tai_lieu_mo: luc_mo.length + 1, da_mo: da_mo.join(' '), doi_da: doi_da.join(' '), doi_ws: doi_ws.join(' '), man_ws: t.man(),
    an_con_tai_lieu: [...an_da, ...an_ws].join(' '), mo_api_sau_doi: mo_api.join(' '), ssh: chup(t).ssh - ssh0 };
  console.log(JSON.stringify(kq));
  const sai = [];
  if (kq.mo !== 'ct jk ssh') sai.push(`mở app ở #jenkins có tài liệu ở «${kq.mo}», phải là «ct jk ssh»`);
  if (doi_da.length > 3) sai.push(`đổi Project nạp ${doi_da.length} khung (${kq.doi_da}), tối đa 3`);
  if (doi_ws.length > 3) sai.push(`đổi Workspace nạp ${doi_ws.length} khung (${kq.doi_ws}), tối đa 3`);
  if (kq.an_con_tai_lieu) sai.push(`khung ẩn không việc dở còn tài liệu cũ: ${kq.an_con_tai_lieu}`);
  if (!/[?&]du_an=pay&/.test(api) || kq.mo_api_sau_doi !== 'ap') sai.push(`mở API sau khi đổi Project: «${api}», nạp «${kq.mo_api_sau_doi}»`);
  if (kq.ssh) sai.push(`SSH nạp lại ${kq.ssh} lần sau hai lần đổi`);
  if (sai.length) { console.error('SAI: ' + sai.join('; ')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(2); });

// AC-509, AC-510 (FR-274, FR-126, FR-133), D-110: đo khung nào có tài liệu lúc mở app, khung nào nạp khi đổi Project, Workspace.
// Chạy trọn script của shell.html trên DOM giả (tests/ws_nap.cjs), không trình duyệt, không cầu. `make check` chạy qua node --test tests/*.test.cjs.
//   node --test tests/khung_nap.test.cjs                              — đo shell.html hiện tại (số đo in ở dòng «# khung_nap {…}»)
//   SHELL_HTML=/đường/shell.html node --test tests/khung_nap.test.cjs  — đo bản khác (số trước)
// Nạp = reload, replace, hay gán src từ data-src (mở màn lần đầu, hay mở lại sau khi bị trả về); tính cả lần mở màn đích ngay sau khi đổi.
// Sai khi (AC-509) mở app ở #jenkins mà khung có tài liệu khác «ct jk ssh»; (AC-510) đổi Project hay Workspace mà > 3 khung nạp,
// khung ẩn không việc dở còn tài liệu (của Project cũ), mở API sau đó không mang Project mới, SSH nạp lại.
const test = require('node:test');
const assert = require('node:assert');
const { mo, ngat, CC } = require('./ws_nap.cjs');

const W = { ma: 'dddddddd', ten: 'All tools', mau: 2, du_an: ['cfm', 'pay'], cong_cu: CC };
const W3 = { ma: 'eeeeeeee', ten: 'Other', mau: 4, du_an: ['tool'], cong_cu: CC };
const K = ['ct', 'jk', 'gt', 'ar', 'sm', 'ap', 'cd', 'ssh'], TRANG = { gt: 'git', ar: 'argo', sm: 'secret', ap: 'api', cd: 'cai-dat' };
const coTaiLieu = (t) => K.filter((k) => !/^(cho |blank$)/.test(t.url(k)));
const chup = (t) => Object.fromEntries(K.map((k) => [k, t.f(k).nap + t.f(k).mo]));
const napTu = (t, truoc) => K.filter((k) => t.f(k).nap + t.f(k).mo > truoc[k]);
// khung ẩn (không phải màn đang hiện, Waiting, Jenkins, SSH) mà còn tài liệu: tài liệu đó vẫn gửi được header của Project cũ
const anCon = (t) => Object.keys(TRANG).filter((k) => TRANG[k] !== t.man() && t.f(k).location.pathname !== 'about:blank' && !t.url(k).startsWith('cho ') && !t.f(k).doi);

// Một kịch bản, đo một lần; các ca dưới đọc chung kết quả
const DO = (async () => {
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
  return { mo: luc_mo.join(' '), so_tai_lieu_mo: luc_mo.length + 1, da_mo: da_mo.join(' '), doi_da: doi_da.join(' '), doi_ws: doi_ws.join(' '), man_ws: t.man(),
    an_con_tai_lieu: [...an_da, ...an_ws].join(' '), mo_api_sau_doi: mo_api.join(' '), api, ssh: chup(t).ssh - ssh0 };
})();

test('AC-510 số đo khung nạp (in một dòng JSON)', async (c) => {
  const kq = await DO; c.diagnostic('khung_nap ' + JSON.stringify(kq));
  assert.ok(kq.da_mo, 'kịch bản chạy tới lúc đã mở Git, API, Setup, Secrets');
});

test('AC-509 mở app ở #jenkins: chỉ ct jk ssh có tài liệu', async () => {
  assert.equal((await DO).mo, 'ct jk ssh');
});

test('AC-510 đổi Project từ Secrets: ≤ 3 khung nạp', async () => {
  const kq = await DO; assert.ok(kq.doi_da.split(' ').filter(Boolean).length <= 3, `đổi Project nạp «${kq.doi_da}», tối đa 3`);
});

test('AC-510 đổi Workspace sang màn nhớ Git: ≤ 3 khung nạp', async () => {
  const kq = await DO; assert.ok(kq.doi_ws.split(' ').filter(Boolean).length <= 3, `đổi Workspace nạp «${kq.doi_ws}», tối đa 3`);
});

test('AC-510 sau hai lần đổi: khung ẩn không việc dở không còn tài liệu của Project, Workspace cũ', async () => {
  assert.equal((await DO).an_con_tai_lieu, '');
});

test('AC-510 mở API sau khi đổi Project: nạp đúng khung API, mang Project mới', async () => {
  const kq = await DO; assert.match(kq.api, /[?&]du_an=pay&/); assert.equal(kq.mo_api_sau_doi, 'ap');
});

test('AC-510 hai lần đổi: SSH nạp 0 lần', async () => {
  assert.equal((await DO).ssh, 0);
});

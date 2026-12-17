// Kịch bản của tests/e2e_prod_wk.sh (quyết định 26/11: PROD dùng được Fetch, Fill và Push) trên màn Secrets Midnight. KHÔNG chạy riêng: e2e_prod_wk.sh ghép
// phần hàm chung đầu tests/e2e_ws_wk.js lên trước, nên dùng thẳng KB, buoc, kiem, cho, ngu, bam, go, hien, cw, cd, sangMan, xong. Nhật ký kho giả đọc qua
// GET /__e2e/nk (tests/e2e_gop_cau.sh). Viết lại theo Midnight (FR-200 đến FR-204, D-22, Q-M2, M-SM9), giữ ý kiểm của 1.22:
//   - Fetch PROD ghi tệp làm việc aws_secrets_prod.json (không bản .fetch-): nút Fetch của nhóm PROD, hộp gõ PROD (thay ô mã xác nhận của 1.22, Q-M2);
//   - Fill secrets PROD thấy field của tệp làm việc: ngăn kéo Fill (D-23, D-56), env PROD;
//   - Push to AWS PROD: dry-run so tệp làm việc PROD với AWS, chưa ghi gì; hộp đẩy PROD danger, gõ PROD, không mã; viền PROD theo env của tab (M-SM9);
//   - AC-386 (FR-238, D-78): không còn phiên PROD. Quyền là của AWS (C-PROD-1, aws giả trả sts); ở Jig chốt PROD là gõ «PROD»: Fetch không gõ bị cầu
//     từ chối, gõ đúng thì chạy; Show một field, kế hoạch Push chạy thật; liệt kê tên không có value.
const q = (s) => cd('sm').querySelector(s), qq = (s) => [...cd('sm').querySelectorAll(s)];
const nk = async () => (await fetch('/__e2e/nk', { cache: 'no-store' })).json();
const post = async (duong, than) => (await fetch(duong, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(than) })).json();
const sach = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
const tab = async (id) => { bam(q('.tabs [data-id=' + id + ']')); await ngu(900); };
const hopMo = () => [...cd('sm').querySelectorAll('.backdrop')].filter((b) => !b.classList.contains('out')).pop();
const nutCuoi = () => [...hopMo().querySelectorAll('.modal-foot .btn')].pop();

KB.batDau = buoc('PROD', async () => {
  const p = await cho(async () => { const k = await (await fetch('/sm/prod?moi=1', { cache: 'no-store' })).json(); return k.trang_thai !== 'dang_kiem' && k; }, 15);
  kiem('AC-386', 'C-PROD-1 của AWS PROD (aws giả sts) sẵn sàng, không bước đăng nhập PROD riêng', p && p.trang_thai === 'san_sang', p);
  await sangMan('secret'); await xong('sm'); window.jigNapLai(['sm']); await ngu(800); await xong('sm'); await cho(() => q('.sm-pick-acct'), 15); await ngu(1500);
});
KB.fetchProd = buoc('PROD', async () => {
  kiem('PROD', 'tab Secrets: profile PROD theo Setup › Workspaces (M-SM5), phiên ok, liệt kê SM PROD', sach(q('.sm-pick-acct')) === 'prod-admin' && !!q('.sm-sess-ok') && qq('.sm-ghead b').map(sach).join(',') === 'PROD', [sach(q('.sm-pick-acct')), sach(q('.sm-sess')), qq('.sm-ghead b').map(sach)]);
  bam(q('[data-fetchall=PROD]')); await cho(hopMo, 5); await ngu(300);
  const g = hopMo().querySelector('[data-gate]');
  kiem('PROD', 'hộp Fetch PROD: ghi vào tệp làm việc aws_secrets_prod.json, danger, gõ PROD, không ô mã xác nhận (Q-M2)', /aws_secrets_prod\.json/.test(sach(hopMo())) && !/fetch-/.test(sach(hopMo())) && hopMo().querySelector('.modal.danger') && !!g && !/Confirmation code/i.test(sach(hopMo())), sach(hopMo()));
  kiem('PROD', 'chưa gõ PROD: nút Fetch khoá', nutCuoi().disabled);
  go(g, 'PROD'); await ngu(200); bam(nutCuoi());
  await cho(() => qq('.toast').some((t) => /Fetched .* PROD → aws_secrets_prod\.json/.test(sach(t))), 20);
  kiem('PROD', 'Fetch PROD xong: toast đã ghi aws_secrets_prod.json, hàng có badge fetched', qq('.toast').some((t) => /PROD → aws_secrets_prod\.json/.test(sach(t))) && !!q('.sm-row[data-n] .sm-fetched'), qq('.toast').map(sach));
  await tab('files'); await cho(() => /aws_secrets_prod\.json/.test(sach(q('.list'))), 10);
  kiem('PROD', 'Files on Mac: có tệp làm việc PROD (current)', qq('.sm-frow[data-i]').some((r) => /aws_secrets_prod\.json/.test(sach(r)) && /current/.test(sach(r))), qq('.sm-frow[data-i]').map(sach).join(' / ').slice(0, 300));
});
KB.fillProd = buoc('PROD', async () => {
  await tab('matrix'); bam(q('[data-fill0]')); await cho(() => q('.drawer .seg'), 10); await ngu(800);
  bam(qq('.drawer .seg button').find((b) => b.dataset.env === 'PROD')); await cho(() => /CUA/.test(sach(q('.drawer [data-flist]'))), 15);
  kiem('PROD', 'Fill secrets PROD (ngăn kéo Midnight) thấy field của tệp làm việc, không còn câu «no working file»; viền PROD theo ngăn kéo', /CUA/.test(sach(q('.drawer [data-flist]'))) && !/no working file/i.test(sach(q('.drawer'))) && cw('sm').envDang() === 'PROD', [sach(q('.drawer')).slice(0, 300), cw('sm').envDang()]);
  bam(q('.drawer [data-close]')); await ngu(500);
});
KB.pushProd = buoc('PROD', async () => {
  const m = (await nk()).sk.length;
  await tab('push'); bam(qq('.seg button').find((b) => b.dataset.env === 'PROD')); await cho(() => qq('.sm-prow[data-n]').length > 0, 20);
  // AC-699 (ngoại lệ D-124 có ghi): dry-run đi `sm_boto so` → 1 lần `so` (nhật ký tên boto), 0 lần skill `upload` không --execute
  const sk = (await nk()).sk.slice(m), s = sk.filter((x) => x[0] === 'boto' && x[2] === 'so'), cu = sk.filter((x) => x[0] === 'sm' && x[2] === 'upload' && !x.includes('--execute'));
  kiem('PROD', 'Push to AWS PROD: dry-run so tệp làm việc PROD với AWS (1 lần sm_boto so, 0 lần skill upload), thấy khác biệt, chưa ghi gì', qq('.sm-prow[data-n]').length > 0 && s.length === 1 && cu.length === 0 && !s[0].includes('--execute') && /\/prod\/aws_secrets_prod\.json$/.test(s[0][s[0].indexOf('--file') + 1]), [qq('.sm-prow[data-n]').map(sach), s, cu]);
  kiem('PROD', 'viền PROD theo env của tab Push (M-SM9), không đổi env chung', cw('sm').envDang() === 'PROD', cw('sm').envDang());
  // Hàng có cảnh báo (vd «Will delete on AWS») không tự chọn (chon của cầu 1.22, D-19): chưa chọn hàng nào thì Push chỉ báo, không mở hộp; người dùng tự tick
  const box = () => qq('.list .sm-prow[data-n] .check');
  if (!box().some((b) => b.checked)) {
    bam(q('[data-push]')); await ngu(600);
    kiem('PROD', 'chưa chọn hàng nào: Push báo Select at least one secret, không mở hộp', !hopMo() && qq('.toast').some((t) => /Select at least one secret/.test(sach(t))), qq('.toast').map(sach));
    bam(box()[0]); await ngu(200);
  }
  bam(q('[data-push]')); await cho(hopMo, 5); await ngu(300);
  kiem('PROD', 'hộp đẩy PROD: danger, gõ PROD, không mã xác nhận (Q-M2)', /^Push \d+ secrets to PROD$/.test(sach(hopMo().querySelector('h2'))) && !!hopMo().querySelector('.modal.danger') && !!hopMo().querySelector('[data-gate]') && nutCuoi().disabled && !/Confirmation code/i.test(sach(hopMo())), sach(hopMo()));
  bam(hopMo().querySelector('.modal-foot .btn')); await ngu(400);
  kiem('PROD', 'Cancel: không gửi /sm/day', !(await nk()).sk.slice(m).some((x) => x[0] === 'sm' && x.includes('--execute')));
});
KB.khongPhien = buoc('AC-386', async () => {
  const ten = ['pay/prod/order-svc'];
  const f0 = await post('/sm/fetch-mot', { profile: 'prod-admin', env: 'PROD', ten });
  const f1 = await post('/sm/fetch-mot', { profile: 'prod-admin', env: 'PROD', ten, xac_nhan: 'UAT' });
  kiem('AC-386', 'Fetch PROD không gõ hay gõ sai «PROD»: cầu từ chối (can_go_env), không vì phiên', f0.can_go_env === 'PROD' && f1.can_go_env === 'PROD' && !f0.ok && !f1.ok, [f0, f1]);
  const f = await post('/sm/fetch-mot', { profile: 'prod-admin', env: 'PROD', ten, xac_nhan: 'PROD' });
  kiem('AC-386', 'Fetch PROD gõ «PROD», AWS (giả) đủ quyền: chạy', !!f.ok && !f.loi, f);
  const a = await (await fetch('/sm/gia-tri?env=PROD&secret=pay%2Fprod%2Forder-svc', { cache: 'no-store' })).json();
  const r = await (await fetch('/sm/gia-tri?env=PROD&secret=pay%2Fprod%2Forder-svc&field=CUA', { cache: 'no-store' })).json();
  kiem('AC-386', 'reveal PROD: không field thì chỉ tên (che, AC-384); Show một field chạy thật', a.an === true && !JSON.stringify(a).includes('acc-pay') && r.gt && r.gt.CUA === 'acc-pay-gia', [a, r]);
  const p = await post('/sm/day-thu', { env: 'PROD' });
  kiem('AC-386', 'kế hoạch Push PROD chạy (không chốt phiên)', !p.loi && Array.isArray(p.muc), p);
  const l = await (await fetch('/sm/ds?profile=prod-admin', { cache: 'no-store' })).json();
  kiem('PROD', 'liệt kê tên secret PROD, không value', Array.isArray(l.own) && l.own.some((x) => x.name === 'pay/prod/order-svc') && !JSON.stringify(l).includes('acc-pay'), l);
});

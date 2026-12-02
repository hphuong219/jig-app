// FR-106: dữ liệu giả cho shell.html trong tests/wk_tab.swift (atDocumentStart). Chỉ thay /nhat-ky và /log; dòng hôm nay tính theo giờ máy. Không có giá trị thật nào.
(() => {
  const goc = window.fetch.bind(window), p = (n) => String(n).padStart(2, '0'), d = new Date(), H = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const r = (luc, thao_tac, k) => ({ luc: H + ' ' + luc, du_an: 'p1', thao_tac, ket_qua: 'ok', env: '', repo: '', doi_tuong: '', ref: '', gate: '', ghi_chu: '', ...k });
  const DAP = {
    '/nhat-ky': { dong: [
      r('11:42:10', 'trigger', { env: 'sit', repo: 'api-one', doi_tuong: 'http://jenkins.gia/job/api-one/41/', ref: 'v1.41' }),
      r('11:30:02', 'merge-mr', { repo: 'web-two', doi_tuong: 'http://gitlab.gia/g/web-two/-/merge_requests/482', ref: '9f3a1c2e', ghi_chu: 'feature/x -> develop' }),
      r('10:15:44', 'push', { env: 'PROD', ket_qua: 'loi', doi_tuong: 'acc-prod', ghi_chu: '2/3 pushed' }),
      r('09:58:01', 'approve', { env: 'uat', repo: 'api-one', doi_tuong: 'http://jenkins.gia/job/api-one/40/', ket_qua: 'khong_ro' }),
      r('09:02:33', 'fetch', { env: 'uat', doi_tuong: 'acc-uat', ghi_chu: '24 keys' }),
      { ...r('08:00:00', 'fetch', {}), luc: '2020-01-01 08:00:00' },
    ], tong: 6 },
    '/log': { log: 'Started by user dev\n[Pipeline] stage (Build)\n+ npm run build\nFinished: SUCCESS' },
  };
  window.fetch = (u, o) => { const k = Object.keys(DAP).find((x) => String(u).split('?')[0] === x); return k ? Promise.resolve(new Response(JSON.stringify(DAP[k]), { headers: { 'content-type': 'application/json' } })) : goc(u, o); };
})();

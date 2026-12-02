// FR-103, FR-98: dữ liệu giả cho trang /secret (màn Secrets Midnight) trong tests/wk_tab.swift (khung chính): ma trận 3 service × env của cầu thử,
// Fill secrets có field cần điền. Không có value thật. /sm/profile, /sm/ds, /sm/dang-nhap cũng giả ở đây: e2e không đọc ~/.aws của Mac, không gọi AWS.
(() => {
  window.__loi = []; addEventListener('error', (e) => __loi.push(e.message)); addEventListener('unhandledrejection', (e) => __loi.push(String(e.reason)));
  const goc = window.fetch.bind(window);
  const J = (d) => Promise.resolve(new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }));
  const MT = { env: ['sit', 'uat', 'prod'], luc: { sit: { luc: '2026-11-23 09:00', che_do: 'build' }, uat: { luc: '2026-11-23 10:00', che_do: 'main' } }, hang: [
    { service: 'identity-svc', o: { sit: { tt: 'ok', loi: 0, xem: 0, ds: [] }, uat: { tt: 'ok', loi: 0, xem: 0, ds: [] } } },
    { service: 'order-svc', o: { sit: { tt: 'ok', loi: 0, xem: 0, ds: [] }, uat: { tt: 'loi', loi: 1, xem: 1, ds: [{ nhom: 'bat_buoc_thieu', bien: 'ORD_DB_URL' }, { nhom: 'khong_mac_dinh', bien: 'ORD_REGION' }] } } },
    { service: 'pay-svc', o: { sit: { tt: 'vua', loi: 0, xem: 1, ds: [{ nhom: 'bi_mat_rong', bien: 'PAY_KEY' }] } } }] };
  const F = (ten, can) => ({ ten, gt: '', co: false, bi_mat: false, can, khong_md: false, moi: true, the: [], mac_dinh: '', goi: '' });
  const TR = (env) => ({ tep: 'aws_secrets_' + env + '.json', sua_luc: 0, co_doi_chieu: true, doi_chieu: null, service: [{ key: 'aeh-' + env + '-order-svc', ten: 'order-svc', truong: [F('ORD_REGION', false), F('ORD_DB_URL', true)], co_doi_chieu: true }] });
  const PROF = { profile: [{ id: 'thu-nonprod', role: 'DevOpsEngineer', region: 'ap-southeast-1', envs: ['SIT', 'UAT'], status: 'ok', left: 300, shared: false }], ws: { ten: 'Pay', tag: 'pay', du_an: 'pay' }, envs: ['SIT', 'UAT', 'PROD'], co_setup: true, doi_chieu: true };
  const BQ = [];
  window.fetch = (u, o) => {
    if (String(u) === '/sm/bo-qua') {  // FR-98: cầu giả rút biến khỏi ô như sm.apply_ignore
      const b = JSON.parse(o.body), c = MT.hang.find((h) => h.service === b.service).o[b.env], i = c.ds.findIndex((d) => d.bien === b.bien);
      if (i >= 0) { const [d] = c.ds.splice(i, 1); if (d.nhom === 'bat_buoc_thieu') c.loi--; else c.xem--; (c.bo_qua ||= []).push({ bien: b.bien, nhom: d.nhom, ly_do: b.ly_do, nguoi: 'an', ngay: '2026-11-23' }); c.tt = c.loi ? 'loi' : c.xem ? 'vua' : 'ok'; }
      BQ.push(b);
      return J({ ok: true, ket_qua: 'Ignored' });
    }
    const s = String(u), k = s.split('?')[0], env = (s.match(/env=([a-z]+)/) || [])[1] || 'sit';
    const d = k === '/sm/ma-tran' ? MT : k === '/sm/truong' ? TR(env) : k === '/sm/profile' ? PROF : k === '/sm/ds' ? { own: [], hidden: 0, envs: ['SIT', 'UAT'] } : k === '/sm/dang-nhap' ? { loi: 'Not in e2e' } : null;
    return d ? J(d) : goc(u, o);
  };
})();

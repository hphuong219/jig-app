// FR-121: dữ liệu giả cho trang /jenkins trong tests/wk_tab.swift (atDocumentStart, trang là khung chính): 4 build chờ duyệt (một PROD, một gate trượt), 3 MR (một nháp). Không có giá trị thật.
(() => {
  const goc = window.fetch.bind(window), OK = { ok: true, ly_do: '' };
  const B = (repo, env, them) => ({ url: 'https://jenkins.invalid/' + repo + '/' + env, id: 'i', repo, env, so: 12, rc_tag: 'v1.4.' + repo.length, ai: 'an', duoc: true, gate: OK, so_input: 1, ...them });
  const M = (iid, them) => ({ pid: 1, iid, repo: 'order-svc', tieu_de: 'Change ' + iid, nguon: 'feat-' + iid, dich: 'main', sha: 'abcdef1234567', tac_gia: 'an', nguoi_duyet: [], can: 1, pipeline: 'success', ...them });
  const D = { '/cho-duyet': { build: [B('order-svc', 'UAT'), B('identity-svc', 'UAT'), B('pay-svc', 'PROD'), B('cart-svc', 'UAT', { gate: { ok: false, ly_do: 'Gate not passed: test #3 is FAILURE.' } })], luc: '10:00:00' },
    '/mr': { mr: [M(41), M(42), M(43, { nhap: true })], luc: '10:00:00', nhom: 'cfm' } };
  window.fetch = (u, o) => { const k = String(u).split('?')[0]; return k in D ? Promise.resolve(new Response(JSON.stringify(D[k]), { headers: { 'content-type': 'application/json' } })) : goc(u, o); };
})();

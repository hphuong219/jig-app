// AC-365 (FR-233): dữ liệu giả cho tests/e2e_setup_prod_wk.sh (atDocumentStart, mọi khung qua WK_GIA_KHUNG=1). Cầu thử không có token PROD hay Project có PROD
// (D-29), nên ảnh Setup (/setup/m, /setup/kiem-het, /setup/ket-noi/*) được thêm env PROD vào Project và hộp PROD access (/setup/prod, /setup/prod/kiem) trả
// bốn trạng thái cố định: Jenkins het_phien, Argo san_sang, AWS thieu, Keycloak chua_kiem. Không có value thật nào; các đường khác là thật của cầu thử.
(() => {
  const goc = window.fetch.bind(window);
  const row = (nguon, trang_thai, ly_do = '', danh_tinh = null, ma = null) => ({ nguon, trang_thai, ma, ly_do, danh_tinh, sua: 'setup:prod:' + nguon, luc: Math.floor(Date.now() / 1000) });
  const PA = { ds: [row('jenkins', 'het_phien', 'Jenkins PROD rejected the token (HTTP 401). Paste a new one.', null, '401'), row('argo', 'san_sang', '', 'ops@argo'),
    row('aws', 'thieu', 'No AWS profile for PROD in this workspace.', null, 'chua_dat'), row('keycloak', 'chua_kiem', 'Not checked yet.')], san_sang: 1, tong: 4, dau: 'jenkins' };
  const json = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
  const prod = (m) => {
    if (m && Array.isArray(m.du_an_ds)) m.du_an_ds.forEach((p) => { p.envs = [...new Set([...(p.envs || []), 'PROD'])]; });
    if (m && m.conn) m.prod_access = PA;
    return m;
  };
  window.fetch = (u, o) => {
    const k = String(u).split('?')[0];
    if (k === '/setup/prod' || k === '/setup/prod/kiem') return Promise.resolve(json(PA));
    if (k !== '/setup/m' && k !== '/setup/kiem-het') return goc(u, o);
    return goc(u, o).then((r) => r.json()).then((m) => json(prod(m)));
  };
})();

// FR-126, FR-127: dữ liệu giả cho tests/e2e_tb_wk.sh (Midnight: /git/mr/ds của màn GitLab) (atDocumentStart, mọi khung): bảng Argo, hộp Sync, tiến độ; GitLab lỗi để chứng minh tab kia không bị kéo theo. Không có giá trị thật.
(() => {
  const goc = window.fetch.bind(window), R = 'c'.repeat(40), A = (ten, sync, health, tag) => ({ ten, sync, health, luc: '', tag });
  let gui = 0, hoi = 0;
  const K = () => ({ ma: 'm1', ten: 'uat-bff-marketplace', env: 'UAT', repo: 'bff-marketplace', ban: R, dich: 'main', nhieu: false, sync: 'OutOfSync', health: 'Healthy', tu_dong: false, dang: false, co_ma: true, url: 'https://argo.invalid', tin: { chu: 'Bump bff-marketplace to v1.3.0', ai: 'Lan' },
    lech: [{ kind: 'Deployment', ten: 'bff-marketplace', ns: 'uat', tt: 'OutOfSync', bo: false }, { kind: 'ConfigMap', ten: 'order-env', ns: 'uat', tt: 'OutOfSync', bo: false }, { kind: 'ConfigMap', ten: 'old-env', ns: 'uat', tt: 'OutOfSync', bo: true }], op: { pha: 'Succeeded', bat_dau: 't1', hong: [] } });
  const D = {
    '/argo/trang-thai': () => ({ con_phut: 55, dang: false, bao: '' }),
    '/argo/app': () => { const r = {}; ['bff-marketplace', 'bff-portal', 'conversation'].forEach((x, i) => { r[x] = { SIT: [A('sit-' + x, 'Synced', i === 2 ? 'Degraded' : 'Healthy', 'v1.3.0')], UAT: [A('uat-' + x, i || gui ? 'Synced' : 'OutOfSync', 'Healthy', 'v1.2.0')] }; }); return { bang: r, trung: {}, khong_doc: ['PREPROD'], luc: '10:00:00', url: 'https://argo.invalid', tag: '' }; },
    '/argo/sync/mo': () => K(),
    '/argo/sync': (u, o) => { if (o.method === 'POST') { gui++; hoi = 0; return { ok: true, app: 'uat-bff-marketplace', env: 'UAT' }; } hoi++; return hoi < 2 ? { dang: true, health: 'Progressing', op: {} } : { dang: false, health: 'Healthy', op: { pha: 'Succeeded', bat_dau: 't2', ban: R, chu: 'successfully synced (all tasks run)', hong: [] } }; },
    '/mr': () => ({ mr: [], loi: 'Cannot reach GitLab. Check your VPN or network.', kieu: 'khong_toi' }),
    '/git/mr/ds': () => ({ mr: [], loi: 'Cannot reach GitLab. Check your VPN or network.', kieu: 'khong_toi' }), // màn GitLab Midnight (FR-186) đọc MR ở đây
    '/cho-duyet': () => ({ build: [], luc: '10:00:00' }), '/cho-toi': () => ({ build: [], mr: [], loi: [], mot_phan: [], dem: 0, dang: 'a', so_du_an: 1, chu_ky: 5, luc: '10:00' }),
  };
  window.fetch = (u, o) => { const k = String(u).split('?')[0]; return k in D ? Promise.resolve(new Response(JSON.stringify(D[k](String(u), o || {})), { headers: { 'content-type': 'application/json' } })) : goc(u, o); };
})();

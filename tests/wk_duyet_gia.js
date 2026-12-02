// FR-58, FR-102 (D-21): dữ liệu giả cho trang Waiting Midnight (/cho) trong tests/wk_tab.swift, chạy ở atDocumentStart.
// /cho/doc: hai build chờ Approval ở UAT (api-one #41, web-two #17); /ma/nho: cầu chưa nhớ mã; /cho/duyet/nhieu ghi thân yêu cầu vào window.daGui.
// Touch ID giả (window.touchIdGia) trả lời theo window.tidTraLoi, ghi lời hỏi vào window.tidHoiDa. Mọi đường khác đi tới cầu thử. Không có giá trị thật.
(() => {
  const goc = window.fetch.bind(window), now = Date.now();
  window.daGui = []; window.tidHoiDa = []; window.tidTraLoi = { huy: true };
  window.touchIdGia = { postMessage: async (o) => { window.tidHoiDa.push(o.hoi); return o.hoi === 'co' ? { co: true } : window.tidTraLoi; } };
  const ST = ['Checkout', 'Build', 'Unit Test', 'Docker Push'].map((n) => ({ ten: n, tt: 'done' })).concat([{ ten: 'Approval', tt: 'wait' }]);
  const B = (repo, so, phut) => ({ url: `http://jenkins.gia/job/UAT/job/${repo}/${so}/`, id: 'in' + so, env: 'UAT', repo, so, ai: 'Dev Gia', ai_id: 'dev', cua_toi: false, luc: now - (phut + 20) * 6e4,
    cho_tu: now - phut * 6e4, tag: 'v1.' + so, rc_tag: 'v1.' + so, image_tag: '', stage: ST, so_input: 1, co_tham_so: false, duoc: true, du_an: 'p1', ten: 'CFM' });
  const DAP = {
    '/cho/doc': () => ({ ws: { ma: '', ten: 'All projects' }, du_an: [{ ma: 'p1', ten: 'CFM' }], dang: 'p1', envs: ['UAT'], chua_dat: [], build: [B('api-one', 41, 40), B('web-two', 17, 10)],
      mr: [], mr_da: [], nhom: [], loi: [], mot_phan: [], dem: 2, luc: '10:00', ngoai: { ds: [], dem: 0, loi: [], dang_doc: [] } }),
    '/ma/nho': () => ({ nho: false }),
    '/cho/duyet/nhieu': (o) => { const b = JSON.parse(o.body); window.daGui.push(b); return { kq: b.muc.map((x) => ({ ...x, ten: x.url.split('/job/').pop(), ok: true })) }; },
  };
  window.fetch = (u, o) => { const k = String(u).split('?')[0]; return k in DAP ? Promise.resolve(new Response(JSON.stringify(DAP[k](o || {})), { headers: { 'content-type': 'application/json' } })) : goc(u, o); };
})();

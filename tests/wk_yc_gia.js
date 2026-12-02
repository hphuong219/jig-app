// FR-173, FR-212 (D-60): dữ liệu giả cho tests/e2e_yc_wk.sh (atDocumentStart, mọi khung qua WK_GIA_KHUNG=1). Project có sẵn ClassForMe của cầu thử không có
// env PROD (D-29), nên ảnh /setup/m của Setup được thêm PROD vào env của mọi Project để thẻ Production bật nút Sign in to PROD… như workspace có PROD
// của prototype. Mọi thứ khác (phiên PROD, chốt ghi PROD của cầu, AWS) là thật của cầu thử. Không có value thật.
(() => {
  const goc = window.fetch.bind(window);
  const prod = (m) => { if (m && Array.isArray(m.du_an_ds)) m.du_an_ds.forEach((p) => { p.envs = [...new Set([...(p.envs || []), 'PROD'])]; }); return m; };
  window.fetch = (u, o) => {
    const k = String(u).split('?')[0];
    if (k !== '/setup/m' && k !== '/setup/kiem-het') return goc(u, o);
    return goc(u, o).then((r) => r.json()).then((m) => new Response(JSON.stringify(prod(m)), { headers: { 'content-type': 'application/json' } }));
  };
})();

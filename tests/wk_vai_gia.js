// FR-96: dữ liệu giả cho trang /cai-dat trong tests/wk_tab.swift (khung chính): kiểm địa chỉ và kiểm token trả kết quả giả, không gọi Jenkins, GitLab thật.
// GitLab địa chỉ đúng, Jenkins địa chỉ sai (để thấy ✗ và Skip for now); token GitLab đúng, Jenkins chưa có.
(() => {
  const goc = window.fetch.bind(window), R = (d) => Promise.resolve(new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } }));
  window.fetch = (u, o) => {
    const k = String(u).split('?')[0], b = o && o.body ? JSON.parse(o.body) : {};
    if (k === '/cai-dat/to-chuc/kiem') return R(/jenkins/i.test(b.ten) ? { loi: 'No answer from this address.' } : { ket_qua: 'Looks like ' + b.ten + '.', nhan_ra: true });
    if (k === '/cai-dat/kiem') return R(b.muc === 'gitlab' ? { ket_qua: 'Signed in as an' } : { loi: 'Jenkins token was rejected.' });
    return goc(u, o);
  };
})();

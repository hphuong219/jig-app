// FR-104: dữ liệu giả cho shell.html trong tests/wk_tab.swift (atDocumentStart, chỉ khung chính): /ket-noi có đủ bốn mức. Không có giá trị thật nào.
(() => {
  const goc = window.fetch.bind(window);
  const KN = { tieu_de: { tt: 'loi', chu: 'GitLab not working' }, ds: [
    { ma: 'jenkins', ten: 'Jenkins', tt: 'ok', chu: 'Working', luc: '10:05', sua: 'c-jenkins' },
    { ma: 'gitlab', ten: 'GitLab', tt: 'loi', chu: 'Token was rejected (HTTP 401). Create a new one.', luc: '10:05', tu: '09:40', sua: 'c-gitlab' },
    { ma: 'aws', ten: 'AWS', tt: 'vua', chu: 'SSO expires in 23 h', sua: 'c-aws' },
    { ma: 'argo', ten: 'Argo', tt: 'chua', chu: 'Not signed in', sua: 'c-argo' }] };
  window.fetch = (u, o) => (String(u).startsWith('/ket-noi') ? Promise.resolve(new Response(JSON.stringify(KN), { headers: { 'content-type': 'application/json' } })) : goc(u, o));
})();

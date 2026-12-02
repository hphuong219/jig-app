// FR-50, FR-53: dữ liệu giả cho tests/e2e_cho_wk.sh trong tests/wk_tab.swift (atDocumentStart, mọi khung, chạy lại sau mỗi lần tải lại).
// Hai Project: classforme (đang dùng) và other. /du-an/doi giả trả ok và ghi Project vào sessionStorage để lần tải sau /cho-toi nói đúng Project đang dùng.
(() => {
  const goc = window.fetch.bind(window), OK = { ok: true, ly_do: '' }, now = Date.now();
  let dang = 'classforme';
  try { dang = sessionStorage.getItem('gia-du-an') || 'classforme'; } catch (e) {}
  const B = (du_an, ten, repo, so, them) => ({ loai: 'build', du_an, ten, url: 'https://jenkins.invalid/' + du_an + '/' + repo + '/' + so + '/', id: 'i', env: 'UAT', repo, so, ai: 'an', cua_toi: false, luc: now - 125 * 60000, rc_tag: 'v1.3.0', image_tag: '', ...them });
  const CB = (b) => ({ url: b.url, id: 'i', repo: b.repo, env: b.env, so: b.so, rc_tag: b.rc_tag, image_tag: '', ai: 'an', duoc: true, gate: OK, so_input: 1 });
  const ct = [B('other', 'Other', 'notify-svc', 9, { cua_toi: true, luc: now - 300 * 60000 }), B('classforme', 'ClassForMe', 'order-svc', 806)];
  const mr = { loai: 'mr', du_an: 'classforme', ten: 'ClassForMe', pid: 1, iid: 41, repo: 'order-svc', tieu_de: 'Fix login redirect', tac_gia: 'Lan', luc: new Date(now - 30 * 60000).toISOString(), sha: 'abcdef1234567' };
  const td = { env: 'UAT', tu: 'v1.2.0', tu_so: 805, den: 'v1.3.0', so_commit: 4, link: 'https://gitlab.invalid/g/order-svc/-/compare/v1.2.0...v1.3.0',
    commit: [{ sha: 'a1b2c3d4', tieu_de: 'Add PII encryption', tac_gia: 'An' }, { sha: 'b2c3d4e5', tieu_de: 'Fix order total rounding', tac_gia: 'Lan' }, { sha: 'c3d4e5f6', tieu_de: 'Bump base image', tac_gia: 'Ha' }, { sha: 'd4e5f6a7', tieu_de: 'Add audit log', tac_gia: 'An' }] };
  const D = {
    '/cho-toi': () => ({ build: ct, mr: [mr], loi: [], mot_phan: [], dem: 3, dang, so_du_an: 2, chu_ky: 5, luc: '09:00' }),
    '/cho-duyet': () => ({ build: ct.filter((b) => b.du_an === dang).map(CB).concat(dang === 'classforme' ? [CB(B('classforme', '', 'identity-svc', 77, { rc_tag: 'v2.0.1' }))] : []), luc: '09:00:00' }),
    '/mr': () => ({ mr: [{ ...mr, nguon: 'fix', dich: 'main', nguoi_duyet: [], can: 1, pipeline: 'success' }], luc: '09:00:00', nhom: 'cfm' }),
    '/thay-doi': (u) => (u.includes('identity-svc') ? { env: 'UAT', tu: 'v2.0.1', tu_so: 70, den: 'v2.0.1', so_commit: 0, commit: [], link: 'https://gitlab.invalid/x' } : td),
    '/du-an/doi': (u, o) => { try { sessionStorage.setItem('gia-du-an', JSON.parse(o.body).ma); } catch (e) {} return { ok: true }; },
  };
  window.fetch = (u, o) => { const k = String(u).split('?')[0]; return k in D ? Promise.resolve(new Response(JSON.stringify(D[k](String(u), o || {})), { headers: { 'content-type': 'application/json' } })) : goc(u, o); };
})();

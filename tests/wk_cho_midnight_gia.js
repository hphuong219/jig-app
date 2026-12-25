// FR-174 đến FR-178 (Waiting Midnight): dữ liệu giả cho tests/e2e_cho_wk.sh và tests/e2e_chon_wk.sh trong tests/wk_tab.swift (atDocumentStart, mọi khung
// vì WK_GIA_KHUNG=1, chạy lại sau mỗi lần tải lại). Chỉ giả các đường của màn Waiting (/cho/*, /ma/nho, /cho-toi); workspace, Project, đổi workspace là
// cầu thử thật (kịch bản ghi du-an.json, workspace.json trong thư mục thử trước khi chạy). Dữ liệu theo workspace đang dùng của shell (top.jigWs()):
//   CFM (a1b2c3d4: classforme, pay): UAT notify-svc #9 (pay, chờ 5 h), order-svc #806 (classforme, 2 h 5 phút), report-svc #12 (classforme, có ô tham số:
//   Answer in Jenkins); PREPROD identity-svc #77, cart-svc #78; MR order-svc !41 (thiếu một lượt duyệt: Merge khoá), web-svc !7 (đủ duyệt: merge được), docs-svc !3 (nháp, không cần tôi);
//   việc ở workspace khác: ops-svc #5 (ops, UAT).
//   Ops (e5f60718: ops): UAT ops-svc #5.
// Mọi lời gọi ghi được chép vào window.__gia.ghi (đường, thân, header X-Jig-Project) để kịch bản kiểm. Build đã duyệt, từ chối thì rời lần đọc sau.
(() => {
  const goc = window.fetch.bind(window), now = Date.now();
  const G = (window.__gia = { ghi: [], xong: new Set() });
  const ST = ['Checkout', 'Build', 'Unit Test', 'SonarQube', 'Security Scans', 'Docker Push'].map((n) => ({ ten: n, tt: 'done' })).concat([{ ten: 'Approval', tt: 'wait' }, { ten: 'Helm Deploy', tt: 'pending' }]);
  const TEN = { classforme: 'ClassForMe', pay: 'Pay Core', ops: 'Ops Tools' };
  const B = (du_an, env, repo, so, phut, tag, them) => ({ url: `https://jenkins.invalid/job/${env}/job/${repo}/${so}/`, id: 'in' + so, env, repo, so, ai: 'An Vo', ai_id: 'anvo', cua_toi: false,
    luc: now - (phut + 9) * 6e4, cho_tu: now - phut * 6e4, tag, rc_tag: tag, image_tag: '', so_input: 1, co_tham_so: false, duoc: true, cum: env === 'PROD' ? 'prod' : 'nonprod', du_an, ten: TEN[du_an], stage: ST, ...them });
  const M = (iid, repo, tieu_de, phut, them) => ({ pid: 1, iid, repo, tieu_de, url: '', sha: 'abcdef12345' + iid, nguon: 'fix/' + iid, dich: 'main', tac_gia: 'Lan Pham', luc: new Date(now - phut * 6e4).toISOString(),
    nhap: false, xung_dot: false, pipeline: 'success', nguoi_duyet: [], can: 1, da_duyet: false, duoc: true, gop: 'not_approved', quyen_gop: true, threads: 0, du_an: 'classforme', ten: 'ClassForMe', ...them });
  const OPS = B('ops', 'UAT', 'ops-svc', 5, 40, 'v0.9.0', { cua_toi: true });
  const ngoai = (b) => ({ loai: 'build', du_an: b.du_an, ten: b.ten, url: b.url, id: b.id, env: b.env, repo: b.repo, so: b.so, ai: b.ai, cua_toi: b.cua_toi, luc: b.cho_tu, rc_tag: b.rc_tag, image_tag: '' });
  const ws = () => { try { return (window.top.jigWs && window.top.jigWs().ma) || ''; } catch (e) { return ''; } };
  const doc = () => {
    const ops = ws() === 'e5f60718';
    const build = (ops ? [OPS] : [B('pay', 'UAT', 'notify-svc', 9, 300, 'v1.3.0'), B('classforme', 'UAT', 'order-svc', 806, 125, 'v1.3.0'), B('classforme', 'UAT', 'report-svc', 12, 50, 'v1.4.9', { duoc: false, co_tham_so: true }),
      B('classforme', 'PREPROD', 'identity-svc', 77, 20, 'v2.0.1'), B('classforme', 'PREPROD', 'cart-svc', 78, 15, 'v2.0.2')]).filter((b) => !G.xong.has(b.url));
    // MR cần tôi (mr), MR tôi đã duyệt (mr_da); MR nháp không cần tôi nên cầu không gửi (board.py)
    const mr = ops ? [] : [M(41, 'order-svc', 'Fix login redirect', 30), M(7, 'web-svc', 'Add footer links', 50, { nguoi_duyet: ['Thu Tran'], gop: 'mergeable' })].filter((m) => !G.xong.has('mr' + m.iid));
    return { ws: { ma: ws(), ten: ops ? 'Ops' : 'CFM' }, du_an: ops ? [{ ma: 'ops', ten: TEN.ops }] : [{ ma: 'classforme', ten: TEN.classforme }, { ma: 'pay', ten: TEN.pay }], dang: ops ? 'ops' : 'classforme',
      envs: ops ? ['UAT'] : ['PT', 'UAT', 'PREPROD'], chua_dat: [], build, mr, mr_da: [], nhom: ['aehtechx/cfm'], loi: [], mot_phan: [], dem: build.length + mr.length, luc: '09:00', doc: [],
      ngoai: ops ? { ds: [], dem: 0, loi: [], dang_doc: [] } : { ds: [ngoai(OPS)], dem: 1, loi: [], dang_doc: [] } };
  };
  const hdr = (o) => { const h = (o && o.headers) || {}; return (typeof h.get === 'function' ? h.get('X-Jig-Project') : h['X-Jig-Project']) || ''; };
  const D = {
    '/cho/doc': () => doc(),
    '/cho-toi': () => { const k = doc(); return { build: k.build.map((b) => ({ ...b, loai: 'build' })), mr: k.mr.map((m) => ({ ...m, loai: 'mr' })), loi: [], mot_phan: [], dem: k.dem, dang: k.dang, so_du_an: k.du_an.length, chu_ky: 5, luc: '09:00', ngoai: k.ngoai }; },
    '/ma/nho': () => ({ nho: false, den: 0, luc: '', gio: 4 }),
    '/cho/xu-ly': () => ({ xu_ly: {} }),
    '/cho/log': () => ({ log: '[Pipeline] stage\nDeploy order-svc v1.3.0 to UAT? Proceed or Abort' }),
    '/cho/duyet/nhieu': (b) => { if (b.ma_xn !== '1234') return { loi: 'Wrong confirmation code.', giu: true }; (b.muc || []).forEach((x) => G.xong.add(x.url)); return { kq: (b.muc || []).map((x) => ({ ...x, ten: x.url, ok: true })) }; },
    '/cho/mr/dong': () => ({ ok: true }),
    '/cho/mr/gop': (b) => { G.xong.add('mr' + b.iid); return { ok: true, ten: 'order-svc !' + b.iid, dich: 'main' }; },
  };
  window.fetch = (u, o) => {
    const k = String(u).split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    if (!(k in D)) return goc(u, o);
    let b = {};
    try { b = o && o.body ? JSON.parse(o.body) : {}; } catch (e) { b = {}; }
    if (o && String(o.method || '').toUpperCase() === 'POST') G.ghi.push({ duong: k, than: b, du_an: hdr(o) });
    return Promise.resolve(new Response(JSON.stringify(D[k](b, String(u))), { headers: { 'content-type': 'application/json' } }));
  };
})();

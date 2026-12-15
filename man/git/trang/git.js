// Màn GitLab (PRD Jig Midnight §4.4, FR-186 đến FR-191): merge request của nhóm GitLab theo Project (Approve / bỏ approve / Merge / Close, chọn nhiều)
// và tạo tag. Khung render chép từ prototype/screens/git.js; MOCK và JIG.sleep thay bằng lời gọi cầu (/git/mr/ds, /git/mr/xem, /mr/duyet, /git/mr/bo-duyet,
// /mr/gop, /mr/gop-nhieu, /git/mr/dong, /git/repos, /tag/ke-hoach, /tag/chay). Lệch prototype chỉ ở dòng §9: M-G1 (approve và bỏ approve có hộp),
// M-G2 (Yours theo user_can_approve), M-G3 (Open in GitLab mở GITLAB_URL thật), M-G4 (link từng MR), M-G5 (chặng pipeline thật), M-G6 (ô ref từng repo);
// nhánh prototype không vẽ (lỗi đọc, 100 MR, nhiều Project, giới hạn 20) giữ câu 1.22 trong component prototype (L2).
import { JIG, esc, icon } from '/ui/jig.js';

const W = window;
// Phần nền 1.22 (ui/chung.js, nạp trước module này): workspace nhiều Project, header Project. typeof để chạy được cả khi không có (test, trang lẻ).
const C = {
  tai: () => { try { return typeof gopTai === 'function' ? gopTai() : null; } catch { return null; } },
  ds: () => { try { return typeof gopDs === 'function' ? gopDs() : null; } catch { return null; } },
  ten: (ma) => { try { return typeof daTen === 'function' ? daTen(ma) : ma; } catch { return ma; } },
  trang: () => { try { return typeof daTrang === 'function' ? daTrang() : ''; } catch { return ''; } },
  wsKhongDoc: () => { try { return typeof GOP_TT !== 'undefined' && !GOP_TT && typeof wsCo === 'function' && wsCo(); } catch { return false; } },
  get: async (ma, p) => { try { return ma && typeof layDa === 'function' ? await layDa(ma, p) : await JIG.get(p); } catch { return { loi: 'Jig cannot be reached.' }; } },
  post: async (ma, p, b) => { try { return ma && typeof guiDa === 'function' ? await guiDa(ma, p, b) : await JIG.post(p, b); } catch { return { loi: 'Jig cannot be reached.' }; } },
};
const MR_KHONG_DA = 'Jig could not read which projects are in this workspace.';
const MAX = 20; // 1.22 APPROVE_MAX, MERGE_MAX (L2, FR-187)
const LIST_MAX = { opened: 100, merged: 20, closed: 20 };
const cssq = (s) => String(s).replace(/["\\]/g, '\\$&');

// ── Người: tên, chữ cái, màu theo handle (prototype: avatar chữ cái; màu cố định theo handle) ──
// Chữ cái: chữ đầu của hai từ đầu như prototype (data.js: Khoa Le Van → KL) và màn Jenkins, Waiting
const PEOPLE = {};
let ME = '';
const initials = (n, h) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || h || '?').slice(0, 2)).toUpperCase(); };
const person = (h) => { const n = PEOPLE[h] || h; return { name: n, handle: h, initials: initials(n, h) }; };
const AV_C = ['var(--ws-1)', 'var(--ws-2)', 'var(--ws-3)', 'var(--ws-4)', 'var(--ws-5)'];
const avatar = (h, size = 24) => { const p = person(h); const c = AV_C[[...String(p.handle)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_C.length]; return `<span class="gl-av" style="--c:${c};--sz:${size}px" data-tip="${esc(p.name)}">${esc(p.initials)}</span>`; };

// ── Dữ liệu từ cầu: hàng của gl_cmd.py → MR theo khuôn prototype ──
const mins = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? Math.max(0, (Date.now() - t) / 60000) : 1e9; };
const toMr = (r, ma) => {
  const by = (r.nguoi_duyet_user || []).length ? r.nguoi_duyet_user : r.nguoi_duyet || [];
  by.forEach((h, i) => { if (h && !PEOPLE[h]) PEOPLE[h] = (r.nguoi_duyet || [])[i] || h; });
  const author = r.tac_gia_user || r.tac_gia || '';
  if (author) PEOPLE[author] = r.tac_gia || author;
  const env = r.env || null;
  return {
    du_an: ma, pid: r.pid, iid: r.iid, repo: r.repo, title: r.tieu_de || '', src: r.nguon || '', tgt: r.dich || '', author, by: [...by], need: r.can || 0,
    pipe: r.pipeline || '', upd: mins(r.luc), state: r.trang_thai || 'opened', draft: !!r.nhap, conflicts: !!r.xung_dot, threads: r.thread || 0,
    env: env && env.bien && env.bien.length ? env.bien : null, envMissing: env && env.thieu && env.thieu.length ? env.thieu : null,
    squash: !!r.squash, delSrc: !!r.xoa_nhanh, url: r.url || '', sha: r.sha || '', duoc: r.duoc, mineApproved: !!r.da_duyet, gop: r.gop || '', canMerge: !!r.quyen_gop, readErr: 'loi' in r,
  };
};
const DATA = { opened: null, merged: null, closed: null }; // { mrs, parts: [{ ma, ten, k }] }
let GROUP = ''; // nhóm GitLab của Project (workspace nhiều Project: các nhóm, nối bằng dấu phẩy; L2)
// Trang MR của nhóm cho Open in GitLab (M-G3): Project đang lọc, rồi Project đang chọn ở header, rồi Project đầu tiên có nhóm
const groupUrl = () => { const ps = DATA.opened?.parts || [], has = (p) => p.k && p.k.nhom_url; return (ps.find((p) => has(p) && ui.proj && p.ma === ui.proj) || ps.find((p) => has(p) && p.ma === C.trang()) || ps.find(has) || { k: {} }).k.nhom_url || ''; };

// ── Luật (prototype git.js:41-58, M-G2, L2) ──
const mine = (m) => !!ME && m.author === ME;
const approvedByMe = (m) => m.mineApproved || (!!ME && m.by.includes(ME));
const canApprove = (m) => m.state === 'opened' && !m.draft && (m.duoc !== false || approvedByMe(m));
const needsMe = (m) => m.state === 'opened' && !m.draft && m.duoc !== false && !approvedByMe(m);
// Lý do khoá Merge: năm lý do của prototype theo thứ tự (FR-188), rồi lý do GitLab khác mà 1.22 đã có (L2, man/git/cau/mr.py MERGE_REASON).
const REASON_122 = {
  not_approved: 'It still needs approval.', discussions_not_resolved: 'It has unresolved threads.', need_rebase: 'It needs a rebase.', blocked_status: 'Another merge request blocks it.',
  requested_changes: 'A reviewer requested changes.', not_open: 'It is no longer open.', checking: 'GitLab is still checking it. Refresh in a moment.',
  unchecked: 'GitLab is still checking it. Refresh in a moment.', preparing: 'GitLab is still checking it. Refresh in a moment.', approvals_syncing: 'GitLab is still checking it. Refresh in a moment.',
};
const mergeBlock = (m) => {
  if (m.draft) return 'Draft — mark as ready first';
  if (m.conflicts) return 'Has conflicts — rebase on ' + m.tgt;
  if (m.gop === 'mergeable' && m.canMerge) return '';
  if (m.pipe === 'failed') return 'Pipeline failed';
  if (m.pipe === 'running' || m.pipe === 'pending' || m.gop === 'ci_must_pass' || m.gop === 'ci_still_running') return 'Pipeline must pass (' + (m.pipe || 'none') + ')';
  const k = m.need - m.by.length;
  if (k > 0) return `Needs ${k} more approval${k > 1 ? 's' : ''}`;
  if (m.threads) return `${m.threads} unresolved thread${m.threads > 1 ? 's' : ''}`;
  if (REASON_122[m.gop]) return REASON_122[m.gop];
  if (m.readErr) return 'Jig could not read this merge request from GitLab.';
  if (m.gop === 'mergeable') return 'Merge is not allowed for your account.';
  return 'GitLab cannot merge it yet.';
};
const mergeable = (m) => m.state === 'opened' && !mergeBlock(m);
// D-05: user_can_approve false ở MR không phải của tôi: đúng nút Approve của prototype, trạng thái disabled của .btn; tip bọc ngoài như nút Merge khoá
// (nút disabled không nhận chuột nên tip đặt ở span bọc, cùng khuôn prototype dùng cho Merge)
const CANT_APPROVE = "You can't approve this MR";
const cantApprove = (attr) => `<span data-tip="${esc(CANT_APPROVE)}"><button class="btn sm ok" data-${attr}="approve" disabled>${icon('check')}Approve</button></span>`;
const blocked = (m) => m.state === 'opened' && !m.draft && m.duoc === false && !approvedByMe(m) && !mine(m);
const PIPE = { success: ['ok', 'passed'], failed: ['err', 'failed'], running: ['run', 'running'], pending: ['', 'pending'] };
// D-06: cầu (man/git/cau/mr.py PIPE_LABEL) ánh xạ trạng thái GitLab về tập của prototype; giá trị lạ còn lọt tới đây hiện «none» như prototype
const pipeBadge = (m) => { const [k, l] = PIPE[m.pipe] || ['', 'none']; return `<span class="badge ${k} gl-pipe">${m.pipe === 'running' ? '<span class="spin"></span>' : `<span class="dot ${k}"></span>`}${esc(l)}</span>`; };

const FILTERS = [
  { id: 'open', label: 'Open', src: 'opened', f: (m) => m.state === 'opened' },
  { id: 'me', label: 'Needs my approval', src: 'opened', f: needsMe },
  { id: 'mine', label: 'Mine', src: 'opened', f: (m) => m.state === 'opened' && mine(m) },
  { id: 'merged', label: 'Merged', src: 'merged', f: (m) => m.state === 'merged' },
  { id: 'closed', label: 'Closed', src: 'closed', f: (m) => m.state === 'closed' },
];
const allMrs = () => [...(DATA.opened?.mrs || []), ...(DATA.merged?.mrs || []), ...(DATA.closed?.mrs || [])];

const ui = { tab: 'mr', filter: 'open', q: '', proj: '', tagProj: '', sel: new Set() };
// seq: lượt đọc mới nhất (lượt cũ về sau không ghi đè); fresh: lượt Refresh đang chạy (đọc nền chờ nó, không vượt nó, như 1.22 veMr);
// writing: số lệnh ghi đang chờ GitLab (show không vẽ lại dưới chân chúng); extra: câu kết quả không rõ kèm link MR (1.22 moLink), xoá khi Refresh
const STATE = { draw: null, typing: false, plan: null, onKey: null, approveOne: null, selectAll: null, seq: 0, fresh: null, writing: 0, extra: [], wsSig: null, ro: null };
const key = (m) => (m.du_an ? m.du_an + '|' : '') + m.repo + ' !' + m.iid; // khoá trong trang: hai Project có thể trùng tên repo và số MR (FR-135)
const label = (m) => m.repo + ' !' + m.iid;
const many = () => !!C.ds();

// ── Đọc cầu ──
async function readState(state, fresh) {
  const p = `/git/mr/ds?state=${state}${fresh ? '&moi=1' : ''}`;
  const ps = C.ds();
  const parts = ps ? await Promise.all(ps.map(async (x) => ({ ma: x.ma, ten: x.ten, k: await C.get(x.ma, p) }))) : [{ ma: '', ten: '', k: await C.get('', p) }];
  return { mrs: [], parts };
}
const wsSig = () => JSON.stringify((C.ds() || []).map((p) => p.ma));
// AC-345 (FR-225): mỗi state ghi vào DATA ngay khi về và báo onState(s); trang vẽ bảng Open khi opened về, không chờ Merged/Closed
async function readAll(fresh, onState) {
  if (!fresh && STATE.fresh) return STATE.fresh; // đọc nền trong lúc Refresh: chờ Refresh, không đè kết quả của nó bằng bản đệm
  const seq = ++STATE.seq;
  const run = (async () => {
    await C.tai();
    if (STATE.wsSig === null) STATE.wsSig = wsSig();
    const take = (s, d) => {
      if (seq !== STATE.seq) return; // một lượt mới hơn đã bắt đầu: kết quả của nó mới được vẽ
      const groups = new Set();
      for (const part of d.parts) {
        const k = part.k || {};
        if (k.toi && k.toi.user) { ME = k.toi.user; PEOPLE[ME] = k.toi.ten || ME; }
        if (k.nhom) groups.add(k.nhom);
        for (const r of k.mr || []) d.mrs.push(toMr(r, part.ma));
      }
      DATA[s] = d;
      if (s === 'opened') GROUP = [...groups].join(', ');
      if (onState) try { onState(s); } catch (e) { W.console?.error?.(e); }
    };
    const S = ['opened', 'merged', 'closed'];
    if (C.wsKhongDoc()) S.forEach((s) => take(s, { mrs: [], parts: [{ ma: '', ten: '', k: { loi: MR_KHONG_DA } }] }));
    else await Promise.all(S.map((s) => readState(s, fresh).then((d) => take(s, d))));
    return seq === STATE.seq;
  })();
  if (fresh) { STATE.fresh = run; run.finally(() => { if (STATE.fresh === run) STATE.fresh = null; }).catch(() => {}); }
  return run;
}
// Đợi riêng bảng Open (moMuc chỉ cần opened): xong khi opened về, hay khi lượt đọc kết thúc
const readOpened = () => new Promise((res) => { readAll(false, (s) => s === 'opened' && res()).then(res, res); });
// Câu 1.22 cho lỗi đọc, repo không đọc được, repo không link, danh sách bị cắt (docCu của ui/cong-cu.js; git.js 1.22)
const docCu = (cau, k) => cau + ' ' + k.loi + ' ' + (k.doc_luc ? 'Last successful read at ' + k.doc_luc + '.' : 'No successful read yet.');
function notes(state) {
  const d = DATA[state]; if (!d) return [];
  const out = [];
  for (const p of d.parts) {
    const k = p.k || {}, tr = many() && p.ten ? p.ten + ': ' : '', lr = Object.keys(k.loi_repo || {});
    if (k.loi) out.push(['err', tr + docCu('Could not read merge requests.', k)]);
    if (lr.length) out.push(['err', tr + 'Could not read: ' + lr.join(', ') + '.']);
    if ((k.khong_link || []).length) out.push(['warn', tr + 'No GitLab link: ' + k.khong_link.join(', ') + '.']);
    if ((k.day || []).length) out.push(['warn', tr + `Showing only the latest ${LIST_MAX[state]} for: ` + k.day.join(', ') + '.']);
  }
  return out;
}

JIG.git = { needsMe, mergeable, mergeBlock, person, key, data: DATA, ui, reload: () => readAll(true).then(() => STATE.draw && STATE.draw()) };

JIG.screen('git', {
  render(el) {
    ui.sel = new Set();
    el.className = 'gl';
    el.innerHTML = JIG.pageHead({
      brandName: 'gitlab', title: 'GitLab',
      sub: `<span class="gl-group">${icon('folder')}<code data-group>${esc(GROUP)}</code></span>`,
      actions: `<button class="btn ghost" data-act="open-gl">${icon('external')}Open in GitLab</button><button class="btn" data-act="refresh">${icon('refresh')}Refresh</button>`,
    }) + '<div data-tabs id="gl-tabs"></div><div data-body id="gl-body"></div>';
    const tabs = JIG.tabs([{ id: 'mr', label: 'Merge requests', icon: icon('merge') }, { id: 'tag', label: 'Tags', icon: icon('box') }], { active: ui.tab, onChange: (id) => { ui.tab = id; draw(); } });
    el.querySelector('[data-tabs]').append(tabs.el);
    const body = el.querySelector('[data-body]');
    const groupEl = el.querySelector('[data-group]');
    // M-G3: mở trang MR của nhóm theo GITLAB_URL thật (không phải gitlab.com), như link 1.22 (target _blank: app Mac mở trình duyệt)
    el.querySelector('[data-act=open-gl]').onclick = () => {
      const url = groupUrl();
      if (!url) { JIG.toast('This project has no GitLab group. Set it in Setup.', 'warn'); return; }
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.click();
    };
    const refresh = el.querySelector('[data-act=refresh]');
    refresh.onclick = async () => {
      refresh.disabled = true; refresh.querySelector('svg')?.classList.add('gl-rot');
      if (ui.tab === 'mr') skeleton(body);
      STATE.extra = [];
      const mine = await readAll(true);
      refresh.disabled = false; refresh.querySelector('svg')?.classList.remove('gl-rot');
      draw();
      if (mine && !['opened', 'merged', 'closed'].some((s) => (DATA[s]?.parts || []).some((p) => p.k && p.k.loi))) JIG.toast('Merge requests read from GitLab just now');
    };
    const draw = () => { groupEl.textContent = GROUP; return ui.tab === 'mr' ? drawMr(body) : drawTags(body); };
    STATE.draw = draw;
    STATE.extra = [];
    if (ui.tab === 'mr') skeleton(body);
    // AC-345: mở màn đọc đệm (không moi=1); bảng vẽ ngay khi opened về, Merged/Closed về sau chỉ cập nhật đếm và danh sách của chúng
    let drawn = false;
    const early = (s) => {
      if (STATE.draw !== draw) return;
      if (drawn) { if (ui.tab === 'mr') STATE.upd?.(s); return; }
      if (s === 'opened' && ui.tab === 'mr') { drawn = true; draw(); }
    };
    return readAll(false, early).then(() => { if (!drawn && STATE.draw === draw) draw(); }).then(openPending);
  },
  // Shell mở lại màn (1.22 khiMo): đọc lại khi không có hộp, ngăn kéo hay lệnh ghi đang chạy; lựa chọn giữ theo khoá
  show() { if (STATE.draw && !STATE.writing && !document.querySelector('.backdrop,.drawer-wrap') && ui.tab === 'mr') readAll(false).then(() => !STATE.writing && STATE.draw()); },
  busy() {
    const ver = document.querySelector('#gl-body [data-ver]');
    return [STATE.typing ? 'text typed in the Merge box' : '', STATE.plan || (ver && ver.value.trim()) ? 'a tag list not created yet' : ''].filter(Boolean).join('; ');
  },
});

// Ý định mở mục của Waiting qua đổi workspace (shell ghi sessionStorage jig-mo-muc rồi nạp lại trang; 1.22 moMucCho('mr'), FR-131): mở hộp approve của MR đó
function openPending() {
  let x = null;
  try {
    const s = W.sessionStorage; x = JSON.parse(s.getItem('jig-mo-muc') || 'null');
    if (!x || x.loai !== 'mr') return;
    s.removeItem('jig-mo-muc');
    if (Date.now() - (x.t || 0) > 30000) return;
  } catch { return; }
  W.moMuc(x).then((l) => { if (l) try { W.top.baoCho && W.top.baoCho(l); } catch { /* shell không có */ } });
}

// Shell báo workspace đổi thành phần (sửa ở Setup, hay ở cửa sổ khác; 1.22 khiWs): đổi danh sách Project thì đọc và vẽ lại, bỏ lựa chọn và lọc Project cũ
window.khiWs = () => {
  if (STATE.wsSig === null) return;
  const s = wsSig(); if (s === STATE.wsSig) return;
  STATE.wsSig = s; ui.proj = ''; ui.sel.clear(); STATE.plan = null;
  readAll(false).then(() => STATE.draw && STATE.draw());
};

function skelRows() { return Array.from({ length: 6 }, () => '<div class="row gl-row"><span class="skel" style="width:16px;height:16px"></span><div style="display:grid;gap:6px"><span class="skel" style="width:40%"></span><span class="skel" style="width:70%"></span></div><span class="skel" style="width:70px"></span><span class="skel" style="width:60px"></span><span class="skel" style="width:50px"></span><span class="skel" style="width:120px;height:26px"></span></div>').join(''); }
function skeleton(body) {
  body.innerHTML = `<div class="card gl-card">${skelRows()}</div>`;
}

// ── Danh sách MR ──
function drawMr(body) {
  const all = allMrs();
  const ps = C.ds();
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, DATA[f.src] ? all.filter(f.f).length : ''])); // AC-345: state chưa về thì chưa có số
  body.innerHTML = `
      <div class="toolbar">
        <div class="seg gl-filter" role="tablist" aria-label="Filter merge requests"><span class="pill"></span>${FILTERS.map((f) => `<button role="tab" data-f="${f.id}" aria-selected="${f.id === ui.filter}">${esc(f.label)}<span class="gl-count" data-count="${f.id}">${counts[f.id]}</span></button>`).join('')}</div>
        ${ps ? `<div class="seg gl-projs" role="group" aria-label="Project"><button data-p="" aria-pressed="${!ui.proj}">All projects</button>${ps.map((p) => `<button data-p="${esc(p.ma)}" aria-pressed="${ui.proj === p.ma}">${esc(p.ten)}</button>`).join('')}</div>` : ''}
        <div class="grow"></div>
        <label class="search">${icon('search')}<input class="input" placeholder="Search repo, title, author" value="${esc(ui.q)}" data-q aria-label="Search merge requests"></label>
      </div>
      <div class="gl-notes" data-notes hidden></div>
      <div class="card gl-card">
        <div class="row head gl-row"><input type="checkbox" class="check" data-all aria-label="Select all you can act on"><span>Merge request</span><span>Author</span><span>Pipeline</span><span>Approvals</span><span>Updated</span><span class="gl-r">Actions</span></div>
        <div class="list stagger" data-list></div>
      </div>
      <div class="gl-bulk" data-bulk hidden></div>`;
  // Thanh lọc phân đoạn: dùng lại .seg của ui.css, tự đẩy viên pill
  const seg = body.querySelector('.gl-filter');
  const movePill = () => { const on = seg.querySelector('[aria-selected=true]'); const p = seg.querySelector('.pill'); if (on && p) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
  // Một ResizeObserver cho cả màn: vẽ lại (Refresh, quay lại màn, đổi tab) ngắt cái cũ, không giữ cây DOM đã gỡ suốt phiên app
  W.requestAnimationFrame?.(movePill); if (W.ResizeObserver) { STATE.ro?.disconnect(); STATE.ro = new W.ResizeObserver(movePill); STATE.ro.observe(seg); }
  seg.onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; ui.filter = b.getAttribute('data-f'); ui.sel.clear(); seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x === b))); movePill(); list(); };
  const projSeg = body.querySelector('.gl-projs');
  if (projSeg) projSeg.onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; ui.proj = b.getAttribute('data-p'); ui.sel.clear(); projSeg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); list(); };
  const q = body.querySelector('[data-q]'); q.oninput = () => { ui.q = q.value; list(); };
  const listEl = body.querySelector('[data-list]');
  const recount = () => FILTERS.forEach((f) => { const c = body.querySelector(`[data-count=${f.id}]`); const n = DATA[f.src] ? allMrs().filter(f.f).length : ''; if (c && c.textContent != n) { c.textContent = n; c.classList.remove('gl-bump'); void c.offsetWidth; c.classList.add('gl-bump'); } });
  // AC-345: một state về sau lần vẽ đầu: cập nhật đếm, vẽ lại danh sách chỉ khi bộ lọc đang xem đọc từ state đó
  STATE.upd = (st) => { if (!body.isConnected) return; recount(); if (FILTERS.find((x) => x.id === ui.filter).src === st) list(); };
  const visible = () => {
    const F = FILTERS.find((x) => x.id === ui.filter); const v = ui.q.trim().toLowerCase();
    return (DATA[F.src]?.mrs || []).filter(F.f).filter((m) => !ui.proj || m.du_an === ui.proj)
      .filter((m) => !v || [m.repo, m.title, m.src, m.tgt, person(m.author).name, '!' + m.iid].join(' ').toLowerCase().includes(v));
  };
  const selectable = (m) => needsMe(m) || mergeable(m);
  const drawNotes = () => {
    const F = FILTERS.find((x) => x.id === ui.filter), n = notes(F.src), box = body.querySelector('[data-notes]');
    // 1.22 moLink: kết quả không rõ (GitLab có thể đã làm) giữ ở đây kèm link mở MR, tới lần Refresh sau
    const ex = STATE.extra.map((x) => `<div class="callout warn">${icon('alert')}<span>${esc(x.t)}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">Open ${esc(x.lbl)}</a>` : ''}</span></div>`);
    box.innerHTML = n.map(([k, t]) => `<div class="callout ${k}">${icon('alert')}<span>${esc(t)}</span></div>`).join('') + ex.join('');
    box.hidden = !n.length && !ex.length; // không lỗi thì không có khối này (anatomy như prototype)
  };

  function list() {
    drawNotes();
    const ds = visible().sort((a, b) => a.upd - b.upd);
    const F = FILTERS.find((x) => x.id === ui.filter), failed = (DATA[F.src]?.parts || []).filter((p) => p.k && p.k.loi);
    if (!DATA[F.src]) listEl.innerHTML = skelRows(); // AC-345: state của bộ lọc này chưa về (Merged/Closed đọc sau Open)
    else if (!ds.length && failed.length) {
      // L2: không đọc được thì nói là không đọc được, không vẽ như danh sách rỗng (1.22 trangThaiDs 'loi', nút Retry)
      listEl.innerHTML = `<div class="empty">${icon('alert')}<b>Could not read merge requests.</b><span>${esc(failed.map((p) => (many() && p.ten ? p.ten + ': ' : '') + p.k.loi).join(' '))}</span><button class="btn sm" data-retry>Retry</button></div>`;
      listEl.querySelector('[data-retry]').onclick = () => document.querySelector('[data-act=refresh]')?.click();
    } else if (!ds.length) {
      const empty = { me: ['check', 'Nothing waits for your approval', 'You are all caught up.'], mine: ['user', 'You have no open merge requests', ''], merged: ['merge', 'No merged merge requests yet', ''], closed: ['close', 'No closed merge requests', ''] }[ui.filter] || ['merge', ui.q ? 'No merge request matches' : 'No open merge requests', ui.q ? 'Try another word.' : GROUP ? 'in ' + GROUP : ''];
      listEl.innerHTML = `<div class="empty">${icon(empty[0])}<b>${esc(empty[1])}</b><span>${esc(empty[2])}</span>${ui.q ? '<button class="btn sm" data-clear>Clear search</button>' : ''}</div>`;
      const c = listEl.querySelector('[data-clear]'); if (c) c.onclick = () => { ui.q = ''; q.value = ''; list(); };
    } else listEl.innerHTML = ds.map((m, i) => rowHtml(m, i)).join('');
    bulk();
  }
  function rowHtml(m, i) {
    const block = mergeBlock(m), open = m.state === 'opened', k = key(m);
    const ap = m.by.length >= m.need ? 'ok' : '';
    // M-G2: Yours theo user_can_approve (GitLab không cho tôi duyệt MR của tôi); MR không của tôi mà GitLab không cho duyệt: nút Approve khoá kèm tip (D-05)
    const approveBtn = !open ? '' : m.draft ? '<span class="badge">Draft</span>'
      : approvedByMe(m) ? `<button class="btn sm gl-approved" data-act="unapprove" data-tip="Click to remove your approval">${icon('check')}<span>Approved</span></button>`
        : m.duoc === false ? (mine(m) ? '<span class="badge info" data-tip="GitLab does not let you approve your own merge request">Yours</span>' : cantApprove('act'))
          : `<button class="btn sm ok" data-act="approve">${icon('check')}Approve</button>`;
    const mergeBtn = !open ? '' : `<span ${block ? `data-tip="${esc(block)}"` : ''}><button class="btn sm primary" data-act="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span>`;
    const closeBtn = !open ? '' : `<button class="btn sm ghost icon gl-close" data-act="close" data-tip="Close merge request" aria-label="Close ${esc(label(m))}">${icon('close')}</button>`;
    const stateBadge = m.state === 'merged' ? '<span class="badge run">Merged</span>' : m.state === 'closed' ? '<span class="badge err">Closed</span>' : '';
    const flags = [m.draft ? '<span class="badge">Draft</span>' : '', m.conflicts ? `<span class="badge err">${icon('alert')}Conflicts</span>` : '', m.threads ? `<span class="badge warn">${m.threads} threads</span>` : '', m.envMissing ? `<span class="badge warn" data-tip="Jig check: new env variables missing in ${esc(m.envMissing.join(', '))}">${icon('key')}env</span>` : ''].join('');
    const proj = many() && m.du_an ? `<span class="badge gl-proj">${esc(C.ten(m.du_an))}</span>` : '';
    const iid = m.url ? `<a class="gl-iid" href="${esc(m.url)}" target="_blank" rel="noopener" data-link title="Open in GitLab">!${m.iid}</a>` : `<span class="gl-iid">!${m.iid}</span>`;
    return `<div class="row gl-row ${ui.sel.has(k) ? 'sel' : ''}" data-k="${esc(k)}" style="--i:${i}" tabindex="0">
        ${selectable(m) ? `<input type="checkbox" class="check" data-pick ${ui.sel.has(k) ? 'checked' : ''} aria-label="Select ${esc(label(m))}">` : '<span></span>'}
        <div class="gl-main"><div class="gl-line1"><span class="gl-repo">${esc(m.repo)}</span>${iid}${proj}${flags}${stateBadge}</div>
          <div class="gl-title" title="${esc(m.title)}">${esc(m.title)}</div>
          <div class="gl-branch"><code>${esc(m.src)}</code>${icon('right')}<code>${esc(m.tgt)}</code></div></div>
        <div class="gl-author">${avatar(m.author)}<span title="${esc(person(m.author).name)}">${esc(person(m.author).name)}</span></div>
        <div>${pipeBadge(m)}</div>
        <div class="gl-appr ${ap}" data-appr><span class="gl-bars">${Array.from({ length: Math.max(m.need, m.by.length) }, (_, j) => `<i class="${j < m.by.length ? 'on' : ''}"></i>`).join('')}</span><span class="gl-num">${m.by.length}/${m.need}</span><span class="gl-stack">${m.by.slice(0, 3).map((h) => avatar(h, 18)).join('')}</span></div>
        <div class="faint gl-upd">${JIG.ago(m.upd)}</div>
        <div class="gl-acts">${approveBtn}${mergeBtn}${closeBtn}</div>
      </div>`;
  }
  const oneProject = (ds) => { const s = [...new Set(ds.map((m) => m.du_an || ''))]; return s.length < 2 ? '' : 'Pick items from one project. You ticked ' + s.map(C.ten).join(', ') + '.'; };
  function bulk() {
    const bar = body.querySelector('[data-bulk]');
    const ds = visible().filter((m) => ui.sel.has(key(m)));
    const ap = ds.filter(needsMe), mg = ds.filter(mergeable);
    const allBox = body.querySelector('[data-all]'), sel = visible().filter(selectable);
    allBox.checked = sel.length > 0 && sel.slice(0, MAX).every((m) => ui.sel.has(key(m))); allBox.indeterminate = !allBox.checked && sel.some((m) => ui.sel.has(key(m))); allBox.disabled = !sel.length;
    if (!ds.length) { if (!bar.hidden) { bar.classList.add('out'); setTimeout(() => { bar.hidden = true; bar.classList.remove('out'); }, 180); } return; }
    bar.hidden = false;
    const why = oneProject(ds); // FR-136, L2: Approve và Merge một Project mỗi lần
    bar.innerHTML = `<span class="gl-bulk-n">${ds.length}</span><span>selected</span><span class="faint">·</span><span class="faint">${why ? esc(why) : `${ap.length} to approve · ${mg.length} ready to merge`}</span><div class="grow"></div>
        <button class="btn ghost sm" data-b="clear">Clear</button>
        <button class="btn ok sm" data-b="approve" ${ap.length && !why ? '' : 'disabled'}>${icon('check')}Approve ${ap.length}</button>
        <button class="btn primary sm" data-b="merge" ${mg.length && !why ? '' : 'disabled'}>${icon('merge')}Merge ${mg.length}</button>
        <span class="kbd">⌘↵</span>`;
    bar.querySelector('[data-b=clear]').onclick = () => { ui.sel.clear(); list(); };
    bar.querySelector('[data-b=approve]').onclick = () => approveMany(ap);
    bar.querySelector('[data-b=merge]').onclick = () => mergeFlow(mg);
  }

  // Hành động
  const rowOf = (m) => listEl.querySelector(`[data-k="${cssq(key(m))}"]`);
  const rowFromHtml = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content ? t.content.firstChild : t.firstChild; };
  const replace = (m, row, fresh) => {
    if (fresh) Object.assign(m, toMr(fresh, m.du_an));
    const nr = rowFromHtml(rowHtml(m, 0)); nr.style.animation = 'none'; row.replaceWith(nr); return nr;
  };
  // Lệnh ghi đang chờ GitLab: show() không đọc rồi vẽ lại dưới chân nó (hàng, DATA giữ nguyên tới khi xong)
  const writing = async (fn) => { STATE.writing++; try { return await fn(); } finally { STATE.writing--; } };
  // GitLab không trả lời rõ (có thể đã làm): giữ câu kèm link MR ở khối ghi chú tới lần Refresh sau (1.22 moLink)
  const unsure = (x, m) => { if (x && x.kieu === 'khong_ro') { STATE.extra.push({ t: `${label(m)}: ${x.loi}`, url: x.url || m.url, lbl: label(m) }); drawNotes(); } };
  // M-G1 (L4, góp ý §0.4): approve và bỏ approve có hộp xác nhận; một MR dùng đúng hộp Approve nhiều MR của prototype.
  const approveBox = (ds) => JIG.confirm({ title: `Approve ${ds.length} merge request${ds.length > 1 ? 's' : ''}`, body: `<p>GitLab records the approval under your account. Approving does not merge.</p><ul class="gl-ul">${ds.map((m) => `<li><b>${esc(label(m))}</b> ${esc(m.title)}</li>`).join('')}</ul>`, confirm: `Approve ${ds.length}` });
  const unapproveBox = (m) => JIG.confirm({ title: `Remove your approval from ${esc(label(m))}?`, body: `<p><b>${esc(m.title)}</b></p><p>GitLab removes your approval. The merge request stays open and nothing is merged.</p>`, confirm: 'Remove approval' });
  async function approve(m, row, on = true) {
    if (!(await (on ? approveBox([m]) : unapproveBox(m)))) return;
    await writing(async () => {
      row = rowOf(m) || row;
      const b = row?.querySelector('[data-act=approve],[data-act=unapprove]');
      if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>' + (on ? 'Approving' : 'Removing'); }
      const r = on ? await C.post(m.du_an, '/mr/duyet', { muc: [{ pid: m.pid, iid: m.iid, sha: m.sha }] }) : await C.post(m.du_an, '/git/mr/bo-duyet', { pid: m.pid, iid: m.iid });
      const x = on && !r.loi ? (r.kq || [])[0] || { loi: 'GitLab did not answer.' } : r;
      await settleApprove(m, rowOf(m) || row, on, x);
    });
    recount(); bulk();
  }
  // gone: lô (approveMany) gom hàng rời vào đây để trượt ra cùng lúc rồi list() một lần (AC-455); không có thì một hàng tự trượt rồi list()
  async function settleApprove(m, row, on, x, gone) {
    if (!x || x.loi || !x.ok) {
      if (row) replace(m, row, x && x.mr);
      JIG.toast(`${esc(label(m))}: ${esc((x && x.loi) || 'GitLab did not answer.')}`, 'err');
      unsure(x, m);
      return;
    }
    if (x.mr) Object.assign(m, toMr(x.mr, m.du_an));
    else if (on) { if (!approvedByMe(m)) m.by.push(ME); m.mineApproved = true; } else { m.by = m.by.filter((h) => h !== ME); m.mineApproved = false; m.duoc = true; }
    m.upd = 0;
    const leaves = ui.filter === 'me' && on;
    ui.sel.delete(key(m));
    const say = () => JIG.toast(on ? `Approved <b>${esc(label(m))}</b> · ${m.by.length} of ${m.need}${mergeable(m) ? ' · ready to merge' : ''}. Approving does not merge.` : `Removed your approval from <b>${esc(label(m))}</b>`, on ? 'ok' : 'info');
    // toast báo sau khi hàng đã rời như trước; trong lô thì sau khi cả lô rời
    if (row && leaves && gone) { gone.push(row); (gone.say ||= []).push(say); return; }
    if (row && leaves) { await leave(row); list(); }
    if (row && !leaves) { const nr = replace(m, row); nr.querySelector('[data-appr]').classList.add('gl-pop'); if (mergeable(m)) nr.querySelector('[data-act=merge]').parentNode.classList.add('gl-ready'); }
    say();
  }
  async function approveMany(ds) {
    if (!ds.length || oneProject(ds)) return;
    ds = ds.slice(0, MAX);
    if (!(await approveBox(ds))) return;
    await writing(async () => {
      ds.forEach((m) => { const b = rowOf(m)?.querySelector('[data-act=approve]'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>Approving'; } });
      const r = await C.post(ds[0].du_an, '/mr/duyet', { muc: ds.map((m) => ({ pid: m.pid, iid: m.iid, sha: m.sha })) });
      if (r.loi) { ds.forEach((m) => { const row = rowOf(m); if (row) replace(m, row); }); JIG.toast(esc(r.loi), 'err'); return; } // lỗi chung của lô: một toast
      const gone = [];
      for (const m of ds) {
        const x = r.loi ? r : (r.kq || []).find((y) => y.pid === m.pid && y.iid === m.iid) || { loi: 'GitLab did not answer.' };
        await settleApprove(m, rowOf(m), true, x, gone);
      }
      if (gone.length) { await leaveAll(gone); list(); (gone.say || []).forEach((f) => f()); } // AC-455: mọi hàng rời cùng lúc, vẽ lại một lần
    });
    recount(); bulk();
  }
  async function mergeFlow(ds) {
    if (!ds.length || oneProject(ds)) return;
    ds = ds.slice(0, MAX);
    const one = ds.length === 1, m = ds[0];
    const tgts = [...new Set(ds.map((x) => x.tgt))].sort().join(', ');
    // FR-188, D-04 (bỏ Mixed của Q-M7): một MR lấy squash, force_remove_source_branch của MR; nhiều MR lấy mặc định của prototype
    // (Squash tắt, Delete source branch bật) và một bộ công tắc áp cho mọi MR trong lô
    const sq = one ? m.squash : false, dl = one ? m.delSrc : true;
    const v = await JIG.modal({
      title: one ? `Merge ${esc(label(m))}` : `Merge ${ds.length} merge requests`, width: 560,
      body: `${one ? `<p class="gl-mtitle">${esc(m.title)}</p><div class="gl-branch gl-branch-lg"><code>${esc(m.src)}</code>${icon('right')}<code>${esc(m.tgt)}</code></div>` : `<ol class="gl-ul">${ds.map((x) => `<li><b>${esc(label(x))}</b> <code>${esc(x.src)}</code> → <code>${esc(x.tgt)}</code></li>`).join('')}</ol><p>Merged one at a time in this order. Jig stops at the first one that fails.</p>`}
          <div class="gl-opts">
            <label class="gl-opt"><input type="checkbox" class="switch" data-o="squash" ${sq ? 'checked' : ''}><span><b>Squash commits</b><small>One commit on ${esc(tgts)}</small></span></label>
            <label class="gl-opt"><input type="checkbox" class="switch" data-o="del" ${dl ? 'checked' : ''}><span><b>Delete source branch</b><small>After the merge succeeds</small></span></label>
          </div>
          <div class="field" style="margin-top:14px"><label>Type <code>${esc(tgts)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false" placeholder="${esc(tgts)}"></div>
          <p class="faint" style="margin:10px 0 0;font-size:var(--fs-xs)">Jig reads each merge request again before sending. A merge cannot be undone.</p>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: one ? 'Merge' : `Merge ${ds.length}`, kind: 'primary', value: 'go' }],
      // Nút Merge trả về lựa chọn squash/xoá nhánh qua done() (chạy trước handler chung của modal)
      onMount(md, done) {
        const b = [...md.querySelectorAll('.modal-foot .btn')].pop(), g = md.querySelector('[data-gate]'); b.disabled = true;
        const opts = () => ({ squash: !!md.querySelector('[data-o=squash]').checked, del: !!md.querySelector('[data-o=del]').checked });
        g.oninput = () => { b.disabled = g.value.trim() !== tgts; STATE.typing = !!g.value.trim(); }; setTimeout(() => g.focus(), 50);
        g.onkeydown = (e) => { if (e.key === 'Enter' && !b.disabled) done(opts()); };
        b.addEventListener('click', () => { if (!b.disabled) done(opts()); });
      },
    });
    STATE.typing = false;
    if (!v || typeof v !== 'object') return;
    const o = v;
    await writing(() => mergeSend(ds, o, one, m, tgts));
    list();
  }
  async function mergeSend(ds, o, one, m, tgts) {
    for (const x of ds) { const row = rowOf(x); if (row) { row.classList.add('gl-busy'); const b = row.querySelector('[data-act=merge]'); if (b) b.innerHTML = '<span class="spin"></span>Merging'; } }
    const item = (x) => ({ pid: x.pid, iid: x.iid, sha: x.sha, squash: o.squash, xoa_nhanh: o.del }); // D-04: một bộ công tắc cho cả lô
    const r = one ? await C.post(m.du_an, '/mr/gop', { ...item(m), dich: tgts }) : await C.post(m.du_an, '/mr/gop-nhieu', { muc: ds.map(item), dich: tgts });
    const res = one ? [{ ...r, pid: m.pid, iid: m.iid }] : r.loi ? ds.map((x, i) => ({ ...r, pid: x.pid, iid: x.iid, bo: i > 0 })) : r.kq || []; // lỗi chung của lô: một toast
    const gone = [], say = [];
    for (const x of ds) {
      const row = rowOf(x), y = res.find((z) => z.pid === x.pid && z.iid === x.iid) || { loi: 'Not sent, because an earlier merge failed.', bo: true };
      if (!y.ok) {
        if (row) replace(x, row);
        if (!y.bo) { JIG.toast(`${esc(label(x))}: ${esc(y.loi || 'GitLab did not answer.')}`, 'err'); unsure(y, x); }
        continue;
      }
      const it = item(x);
      x.state = 'merged'; x.upd = 0; x.squash = !!it.squash; x.delSrc = !!it.xoa_nhanh; ui.sel.delete(key(x));
      DATA.opened.mrs = DATA.opened.mrs.filter((z) => z !== x); (DATA.merged ||= { mrs: [], parts: [] }).mrs.unshift(x);
      if (row) gone.push(row);
      say.push(() => JIG.toast(`Merged <b>${esc(label(x))}</b> into <code>${esc(x.tgt)}</code>${x.squash ? ' · squashed' : ''}${x.delSrc ? ' · source branch deleted' : ''}`, 'ok'));
    }
    await leaveAll(gone, 'merged'); // AC-455: mọi hàng đã merge trượt ra cùng lúc; mergeFlow list() một lần sau đó
    recount(); say.forEach((f) => f());
  }
  async function closeMr(m, row) {
    const ok = await JIG.confirm({ title: `Close ${esc(label(m))}?`, danger: true, confirm: 'Close merge request', body: `<p><b>${esc(m.title)}</b></p><p>The merge request is closed on GitLab, not merged. The branch <code>${esc(m.src)}</code> stays. Anyone can reopen it on GitLab.</p>` });
    if (!ok) return;
    const done = await writing(async () => {
      row = rowOf(m) || row;
      if (row) row.classList.add('gl-busy');
      const r = await C.post(m.du_an, '/git/mr/dong', { pid: m.pid, iid: m.iid });
      row = rowOf(m) || row;
      if (!r.ok) { if (row) row.classList.remove('gl-busy'); JIG.toast(`${esc(label(m))}: ${esc(r.loi || 'GitLab did not answer.')}`, 'err'); unsure(r, m); return false; }
      m.state = 'closed'; m.upd = 0; ui.sel.delete(key(m));
      DATA.opened.mrs = DATA.opened.mrs.filter((z) => z !== m); (DATA.closed ||= { mrs: [], parts: [] }).mrs.unshift(m);
      if (row) await leave(row, 'closed');
      return true;
    });
    if (!done) return;
    recount(); list();
    JIG.toast(`Closed <b>${esc(label(m))}</b>`, 'info');
  }
  // Hàng rời danh sách: trượt phải + mờ + gập chiều cao. Nhiều hàng chạy cùng lúc (AC-455): đọc hết chiều cao trước rồi mới đổi class
  // (không xen đọc/ghi layout), một hẹn giờ 460 ms cho cả lô
  // Hàng đã vẽ lại bằng replace() (vd vừa Approve) mang style animation:none, phải gỡ thì glLeave mới chạy
  function leaveAll(rows, kind = '') {
    if (!rows.length) return Promise.resolve();
    const hs = rows.map((row) => row.offsetHeight);
    rows.forEach((row, i) => { row.style.setProperty('--h', hs[i] + 'px'); row.style.animation = ''; row.classList.add('gl-leave'); if (kind) row.classList.add('gl-leave-' + kind); });
    return new Promise((r) => { setTimeout(() => { rows.forEach((row) => row.remove()); r(); }, 460); });
  }
  function leave(row, kind = '') { return leaveAll([row], kind); }
  const find = (k) => allMrs().find((m) => key(m) === k);
  const acts = (m) => ({ approve: (on) => approve(m, rowOf(m), on), merge: () => mergeFlow([m]), close: () => closeMr(m, rowOf(m)) });

  listEl.onclick = (e) => {
    const row = e.target.closest('[data-k]'); if (!row) return; const m = find(row.getAttribute('data-k')); if (!m) return;
    if (e.target.closest('[data-link]')) return; // M-G4: link mở MR trên GitLab
    if (e.target.closest('[data-pick]')) {
      const on = e.target.checked;
      if (on && ui.sel.size >= MAX) { e.target.checked = false; JIG.toast(`Tick between 1 and ${MAX} merge requests.`, 'warn'); return; }
      if (on) ui.sel.add(key(m)); else ui.sel.delete(key(m));
      row.classList.toggle('sel', on); bulk(); return;
    }
    const a = e.target.closest('[data-act]');
    if (a) { if (a.disabled) return; ({ approve: () => approve(m, row, true), unapprove: () => approve(m, row, false), merge: () => mergeFlow([m]), close: () => closeMr(m, row) })[a.getAttribute('data-act')](); return; }
    if (e.target.closest('[data-tip]') && e.target.closest('.gl-acts')) return;
    openDrawer(m, acts(m));
  };
  listEl.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('[data-k]')) e.target.click(); };
  body.querySelector('[data-all]').onchange = (e) => {
    const sel = visible().filter(selectable);
    if (e.target.checked && oneProject(sel)) { e.target.checked = false; JIG.toast('Show one project to select all of its merge requests.', 'warn'); return; }
    if (e.target.checked && sel.length > MAX) JIG.toast(`Selected the first ${MAX}. Jig acts on at most ${MAX} merge requests at a time.`, 'info');
    ui.sel.clear(); if (e.target.checked) sel.slice(0, MAX).forEach((m) => ui.sel.add(key(m)));
    list();
  };
  // ⌘↵ duyệt các MR đã chọn (giữ phím tắt Jig 1.22); ⌘A trong danh sách chọn hết (FR-121 của 1.22, Q-M4 không bỏ)
  const onKey = (e) => {
    if (!body.contains(listEl)) return W.removeEventListener('keydown', onKey);
    if (document.querySelector('.backdrop,.drawer-wrap')) return;
    if (e.metaKey && e.key === 'Enter') { const ap = visible().filter((m) => ui.sel.has(key(m)) && needsMe(m)); if (ap.length) { e.preventDefault(); approveMany(ap); } }
    if (e.metaKey && !e.shiftKey && String(e.key).toLowerCase() === 'a') { const a = document.activeElement; if (a && a.closest && a.closest('[data-list]')) { e.preventDefault(); const box = body.querySelector('[data-all]'); box.checked = !box.checked; box.onchange({ target: box }); } }
  };
  if (STATE.onKey) W.removeEventListener('keydown', STATE.onKey);
  STATE.onKey = onKey; W.addEventListener('keydown', onKey);
  STATE.approveOne = (m) => approve(m, rowOf(m), true);
  STATE.selectAll = () => { const box = body.querySelector('[data-all]'); if (!box || box.disabled) return; box.checked = true; box.onchange({ target: box }); box.focus?.(); };
  list();
}

// ── Ngăn kéo chi tiết MR ──
function openDrawer(m, act) {
  const open = m.state === 'opened', block = mergeBlock(m);
  const d = JIG.drawer({
    title: `${esc(m.repo)} <span class="gl-iid">!${m.iid}</span>`, width: 720,
    sub: `<code>${esc(m.src)}</code> → <code>${esc(m.tgt)}</code> · opened by ${esc(person(m.author).name)} · updated ${JIG.ago(m.upd)}`,
    actions: (m.url ? `<a class="btn sm ghost" href="${esc(m.url)}" target="_blank" rel="noopener" data-d="open">${icon('external')}Open in GitLab</a>` : '')
      + (open ? `${canApprove(m) ? `<button class="btn sm ${approvedByMe(m) ? 'gl-approved' : 'ok'}" data-d="approve">${icon('check')}${approvedByMe(m) ? 'Unapprove' : 'Approve'}</button>` : blocked(m) ? cantApprove('d') : ''}<span ${block ? `data-tip="${esc(block)}"` : ''}><button class="btn sm primary" data-d="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span><button class="btn sm danger" data-d="close">${icon('close')}Close</button>` : ''),
  });
  const r = d.root;
  const ab = r.querySelector('[data-d=approve]');
  ab?.addEventListener('click', () => { if (ab.disabled) return; d.close(); act.approve(!approvedByMe(m)); }); // D-05: nút khoá không gửi
  r.querySelector('[data-d=merge]')?.addEventListener('click', () => { d.close(); act.merge(); });
  r.querySelector('[data-d=close]')?.addEventListener('click', () => { d.close(); act.close(); });
  const head = () => `<h3 class="gl-dtitle">${esc(m.title)}</h3>
      <div class="gl-dmeta">${pipeBadge(m)}<span class="badge ${m.by.length >= m.need ? 'ok' : ''}">${m.by.length} of ${m.need} approvals</span>${m.conflicts ? '<span class="badge err">Conflicts</span>' : ''}${m.threads ? `<span class="badge warn">${m.threads} unresolved threads</span>` : ''}${block && open ? `<span class="faint">· Merge blocked: ${esc(block)}</span>` : ''}</div>`;
  d.el.innerHTML = head() + '<div class="card card-pad gl-sec"><div class="gl-stages"><span class="skel" style="width:100%;height:14px"></span></div></div><div class="gl-sec"><span class="skel" style="width:60%"></span></div>';
  return C.get(m.du_an, `/git/mr/xem?pid=${encodeURIComponent(m.pid)}&iid=${encodeURIComponent(m.iid)}`).then((k) => {
    if (k.loi) { d.el.innerHTML = head() + `<div class="callout err gl-sec">${icon('alert')}<span>${esc(k.loi)}</span></div>`; return; }
    drawDetail(d, m, k, head);
  });
}
function drawDetail(d, m, k, head) {
  const lp = k.loi_phan || {};
  const files = (k.tep || []).map((f) => ({ path: f.duong, add: f.them, del: f.bot }));
  const tot = files.reduce((a, f) => ({ add: a.add + f.add, del: a.del + f.del }), { add: 0, del: 0 });
  const maxL = Math.max(...files.map((f) => f.add + f.del), 1);
  // M-G5: chặng thật của pipeline (job theo stage), không phải bốn chặng giả
  const st = (k.chang || []).map((s) => `<div class="gl-stage ${esc(s.tt)}"><span class="dot ${esc(s.tt)}"></span>${esc(s.ten)}</div>`).join('<span class="gl-stage-line"></span>');
  const stages = st || `<span class="faint">${esc(lp.chang || (m.pipe ? 'No jobs in this pipeline.' : 'No pipeline for this merge request.'))}</span>`;
  const env = k.mr && k.mr.env && k.mr.env.bien && k.mr.env.bien.length ? k.mr.env : m.env ? { bien: m.env, thieu: m.envMissing || [] } : null;
  const miss = env && env.thieu && env.thieu.length ? env.thieu : null;
  const by = k.nguoi_duyet || [];
  by.forEach((p) => { if (p.user) PEOPLE[p.user] = p.ten || p.user; });
  d.el.innerHTML = `${head()}
      <div class="card card-pad gl-sec"><div class="gl-stages">${stages}</div></div>
      ${env ? `<div class="callout ${miss ? '' : 'info'} gl-sec">${icon('key')}<div><b>Jig check · new env variables</b><div>This merge request reads ${env.bien.map((v) => `<code>${esc(v)}</code>`).join(', ')} that ${esc(m.tgt)} does not.${miss ? ` Missing in <b>${esc(miss.join(', '))}</b> — add it in Secrets before deploying.` : ' Every environment has it.'}</div></div></div>` : ''}
      <div class="gl-sec"><div class="gl-h">Description</div><p class="muted" style="margin:0">${esc(k.mo_ta || 'No description.')}</p></div>
      <div class="gl-sec"><div class="gl-h">Approved by</div>${by.length ? `<div class="gl-people">${by.map((p) => `<span class="gl-person">${avatar(p.user || p.ten, 22)}${esc(p.ten || p.user)}</span>`).join('')}</div>` : `<span class="faint">${esc(lp.nguoi_duyet || 'Nobody yet')}</span>`}</div>
      <div class="gl-sec"><div class="gl-h">Changes <span class="faint">${files.length}${k.tep_cat ? '+' : ''} files</span><span class="gl-add">+${tot.add}</span><span class="gl-del">−${tot.del}</span></div>
        ${lp.tep ? `<span class="faint">${esc(lp.tep)}</span>` : `<div class="card stagger">${files.map((f, i) => `<div class="row gl-file" style="--i:${i}"><code title="${esc(f.path)}">${esc(f.path)}</code><span class="gl-add">+${f.add}</span><span class="gl-del">−${f.del}</span><span class="gl-diffbar"><i class="a" style="width:${(f.add / maxL) * 100}%"></i><i class="d" style="width:${(f.del / maxL) * 100}%"></i></span></div>`).join('')}</div>`}</div>`;
}

// Tên nút nhóm repo của 1.22 (ui/cong-cu.js nhanh): boundaries → Boundary, experiences → Web; nhóm khác giữ tên
const GRP_LABEL = { boundaries: 'Boundary', experiences: 'Web' };
// ── Tags: giữ khả năng của Jig 1.22 (lập danh sách tag theo repo, ô ref từng repo M-G6, gõ TAG để tạo) ──
async function drawTags(body) {
  const ps = C.ds();
  if (ps && !ps.some((p) => p.ma === ui.tagProj)) ui.tagProj = ps.some((p) => p.ma === C.trang()) ? C.trang() : ps[0].ma;
  const ma = ps ? ui.tagProj : '';
  STATE.plan = null; // vẽ lại bỏ kế hoạch cũ trên trang (cầu tự hết hạn nó)
  body.innerHTML = '<div class="gl-tags"><div class="card card-pad gl-tagform"><span class="skel" style="height:18px"></span></div><div class="card gl-tagout"></div></div>';
  const k = await C.get(ma, '/git/repos');
  if (ui.tab !== 'tag') return;
  const repos = k.repo || [];
  // D-19, D-35 (Q-M4, 1.22 nhanh của ui/cong-cu.js): chọn repo theo nhóm của Project. Một nút .btn.ghost.sm mỗi nhóm, sau Select all, chỉ khi Project
  // có từ hai nhóm; bấm thì chọn đúng các repo của nhóm đó (bỏ chọn repo khác) như 1.22. Danh sách repo vẫn phẳng như prototype.
  const grpOf = k.nhom || {}, groups = [...new Set(repos.map((r) => grpOf[r] || ''))].sort();
  const grpBtns = groups.length > 1 ? groups.map((g) => `<button class="btn ghost sm" data-grp="${esc(g)}">${esc(GRP_LABEL[g] || g || 'Repos')}</button>`).join('') : '';
  body.innerHTML = `${ps ? `<div class="seg gl-projs gl-tagproj" role="group" aria-label="Project">${ps.map((p) => `<button data-p="${esc(p.ma)}" aria-pressed="${p.ma === ma}">${esc(p.ten)}</button>`).join('')}</div>` : ''}<div class="gl-tags">
      <div class="card card-pad gl-tagform">
        <div class="field"><label>Version</label><input class="input" data-ver placeholder="auto" spellcheck="false"><small>Leave empty to compute per repo from the latest release tag.</small></div>
        <div class="gl-h" style="margin-top:16px">Repos <span class="faint" data-n></span><button class="btn ghost sm" data-allr style="margin-left:auto">Select all</button>${grpBtns}</div>
        <div class="gl-repos">${repos.map((r) => `<label class="gl-repo-opt"><input type="checkbox" class="check" value="${esc(r)}"><span>${esc(r)}</span><input class="input gl-ref" data-ref="${esc(r)}" placeholder="ref" aria-label="Ref for ${esc(r)}, empty = SIT build" spellcheck="false" autocomplete="off"></label>`).join('')}</div>
        <small class="faint">Uses the commit of the latest SIT build.</small>
        <button class="btn primary" data-plan style="margin-top:14px;width:100%">${icon('box')}Build tag list</button>
      </div>
      <div class="card gl-tagout" data-out><div class="empty">${icon('box')}<b>The tag list appears here</b><span>Nothing is created on GitLab until you confirm.</span></div></div></div>`;
  const tp = body.querySelector('.gl-tagproj');
  if (tp) tp.onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b || b.getAttribute('data-p') === ui.tagProj) return; STATE.plan = null; ui.tagProj = b.getAttribute('data-p'); drawTags(body); };
  const boxes = [...body.querySelectorAll('.gl-repos input[type=checkbox]')], n = body.querySelector('[data-n]');
  const cnt = () => { n.textContent = boxes.filter((b) => b.checked).length + ' of ' + boxes.length; }; cnt();
  boxes.forEach((b) => { b.onchange = cnt; });
  if (k.loi) body.querySelector('[data-out]').innerHTML = `<div class="card-pad"><div class="callout err">${icon('alert')}<span>${esc(k.loi)}</span></div></div>`;
  body.querySelector('[data-allr]').onclick = () => { const all = boxes.every((b) => b.checked); boxes.forEach((b) => { b.checked = !all; }); cnt(); };
  body.querySelectorAll('[data-grp]').forEach((x) => { x.onclick = () => { const g = x.getAttribute('data-grp'); boxes.forEach((b) => { b.checked = (grpOf[b.value] || '') === g; }); cnt(); }; });
  body.querySelector('[data-plan]').onclick = async () => {
    const pick = boxes.filter((b) => b.checked).map((b) => b.value), out = body.querySelector('[data-out]');
    if (!pick.length) { JIG.toast('Select at least one repo', 'warn'); return; }
    if (C.wsKhongDoc()) { out.innerHTML = `<div class="card-pad"><div class="callout err">${icon('alert')}<span>${esc(MR_KHONG_DA)}</span></div></div>`; return; } // 1.22: không đoán Project
    const btn = body.querySelector('[data-plan]'); btn.disabled = true; STATE.plan = null;
    out.innerHTML = `<div class="card-pad" style="display:grid;gap:10px">${pick.map(() => '<span class="skel" style="height:18px"></span>').join('')}</div>`;
    const ver = body.querySelector('[data-ver]').value.trim();
    const ref = (r) => (body.querySelector(`[data-ref="${cssq(r)}"]`)?.value || '').trim();
    const plan = await C.post(ma, '/tag/ke-hoach', { phien_ban: ver, dong: pick.map((r) => ({ repo: r, ref: ref(r) })) });
    btn.disabled = false;
    if (plan.loi) { out.innerHTML = `<div class="card-pad"><div class="callout err">${icon('alert')}<span>${esc(plan.loi)}</span></div></div>`; return; }
    const rows = plan.dong || [], ok = rows.filter((p) => p.ten), warn = rows.filter((p) => (p.canh_bao || []).length);
    STATE.plan = plan.ma || null;
    const note = (p) => (p.loi ? `<span class="gl-warn gl-bad" data-st>${icon('alert')}${esc(p.loi)}</span>` : (p.canh_bao || []).length ? `<span class="gl-warn" data-st>${icon('alert')}${esc(p.canh_bao.join('. '))}</span>` : '<span class="faint" data-st>—</span>');
    out.innerHTML = `<div class="card-head"><h3>Tags to create</h3><span class="badge info">${ok.length}</span>${warn.length ? `<span class="badge warn">${warn.length} warnings</span>` : ''}</div>
        <div class="list stagger">${rows.map((p, i) => `<div class="row gl-tagrow" style="--i:${i}" data-r="${esc(p.repo)}"><span>${esc(p.repo)}</span><span class="tag">${esc(p.ten || '—')}</span><code class="faint">${esc(p.sha || '—')}</code>${note(p)}</div>`).join('')}</div>
        <div class="card-pad gl-tagfoot"><span class="faint">${plan.ma ? 'Tags cannot be changed once created, and Jig does not delete tags.' : 'No repo can be tagged.'}</span>${plan.ma ? `<button class="btn primary" data-go>Create ${ok.length} tags</button>` : ''}</div>`;
    const go = out.querySelector('[data-go]');
    if (go) go.onclick = async () => {
      if (!await JIG.confirm({ title: `Create ${ok.length} tags on GitLab`, body: '<p>Tags cannot be changed or deleted from Jig.</p>', confirm: 'Create tags', typeToConfirm: 'TAG' })) return;
      go.disabled = true;
      const cell = (p) => out.querySelector(`[data-r="${cssq(p.repo)}"] [data-st]`);
      ok.forEach((p) => { const c = cell(p); if (c) c.innerHTML = '<span class="spin"></span>'; });
      const r = await C.post(ma, '/tag/chay', { ma: plan.ma, xac_nhan: 'TAG' });
      if (r.loi) {
        ok.forEach((p) => { const c = cell(p); if (c) c.outerHTML = note(p); });
        JIG.toast(esc(r.loi), 'err');
        if (r.giu) go.disabled = false; else { STATE.plan = null; go.remove(); }
        return;
      }
      STATE.plan = null;
      for (const p of r.dong || []) {
        const row = out.querySelector(`[data-r="${cssq(p.repo)}"]`), c = row && row.querySelector('[data-st]'); if (!c) continue;
        if (p.ok) c.innerHTML = `<span class="badge ok">${icon('check')}Created</span>`;
        else c.outerHTML = `<span class="gl-warn gl-bad" data-st>${icon('alert')}${esc(p.loi)}</span>`;
        row.classList.add('flash');
      }
      go.remove();
      const bad = (r.dong || []).filter((p) => !p.ok).length;
      if (bad) JIG.toast(`Failed tags: ${bad}. See the table.`, 'err'); else JIG.toast(`Created ${(r.dong || []).length} tags`);
      try { if (W.top && W.top.tagMoi) W.top.tagMoi(); } catch { /* shell không có */ }
    };
  };
}

// Bảng lệnh của shell «Select all you can approve» (FR-121 của 1.22, Q-M4 không bỏ): chọn hết MR chọn được ở bảng đang hiện.
window.chonHetDuyet = () => {
  if (ui.tab !== 'mr') document.querySelector('#gl-tabs [data-id=mr]')?.click();
  STATE.selectAll?.();
};

// FR-50 (1.22, L2): Review… của Waiting mở hộp approve của MR này qua shell (jigDenMuc gọi moMuc của trang). Trả lý do khi không làm được.
window.moMuc = async (x) => {
  if (ui.tab !== 'mr') document.querySelector('#gl-tabs [data-id=mr]')?.click();
  await readOpened(); // AC-345: không moi=1 (chỉ Refresh bỏ đệm); chỉ chờ bảng Open
  STATE.draw?.();
  const m = (DATA.opened?.mrs || []).find((y) => y.pid === x.pid && y.iid === x.iid && (!x.du_an || !y.du_an || y.du_an === x.du_an));
  if (!m || !needsMe(m)) return `${x.repo} !${x.iid} can no longer be approved by you.`;
  STATE.approveOne?.(m);
  return '';
};

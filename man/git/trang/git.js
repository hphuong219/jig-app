// Màn GitLab (PRD Jig Midnight §4.4, FR-186 đến FR-191): merge request của nhóm GitLab theo Project (Merge / Close, một MR hay chọn nhiều)
// và tạo tag. Khung render chép từ prototype/screens/git.js; MOCK và JIG.sleep thay bằng lời gọi cầu (/git/mr/ds, /git/mr/xem,
// /mr/gop, /mr/gop-nhieu, /git/mr/dong, /git/repos, /tag/ke-hoach, /tag/chay). Không có nút Approve: duyệt MR làm trên GitLab. Lệch prototype chỉ ở dòng §9: M-G3 (Open in GitLab mở GITLAB_URL thật), M-G4 (link từng MR), M-G5 (chặng pipeline thật), M-G6 (ô ref từng repo);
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
const LOST = 'Jig cannot be reached.'; // câu của JIG.post, C.post khi lời gọi không có trả lời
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
// AC-790: nhãn pipeline là none vì sao: 'unread', 'unknown', 'skipped'; '' là không có pipeline hay nhãn khác none. vd { pipeline: '', pipeline_vi: 'skipped' } → 'skipped'
const pipeWhy = (r) => r.pipeline_vi || (r.pipeline === null ? 'unread' : r.pipeline && !PIPE[r.pipeline] ? 'unknown' : '');
const toMr = (r, ma) => {
  const by = (r.nguoi_duyet_user || []).length ? r.nguoi_duyet_user : r.nguoi_duyet || [];
  by.forEach((h, i) => { if (h && !PEOPLE[h]) PEOPLE[h] = (r.nguoi_duyet || [])[i] || h; });
  const author = r.tac_gia_user || r.tac_gia || '';
  if (author) PEOPLE[author] = r.tac_gia || author;
  const env = r.env || null;
  return {
    du_an: ma, pid: r.pid, iid: r.iid, repo: r.repo, title: r.tieu_de || '', src: r.nguon || '', tgt: r.dich || '', author, by: [...by], need: r.can || 0,
    pipe: r.pipeline || '', pipeWhy: pipeWhy(r), upd: mins(r.luc), state: r.trang_thai || 'opened', draft: !!r.nhap, conflicts: !!r.xung_dot, threads: r.thread || 0,
    env: env && env.bien && env.bien.length ? env.bien : null, envMissing: env && env.thieu && env.thieu.length ? env.thieu : null,
    squash: !!r.squash, delSrc: !!r.xoa_nhanh, url: r.url || '', sha: r.sha || '', gop: r.gop || '', canMerge: !!r.quyen_gop, readErr: 'loi' in r,
    pl: r.pipeline_id > 0 ? r.pipeline_id : 0, // AC-695: id head pipeline của hàng, ngăn kéo gửi kèm để job đọc cùng vòng
  };
};
const DATA = { opened: null, merged: null, closed: null }; // { mrs, parts: [{ ma, ten, k }] }
let GROUP = ''; // nhóm GitLab của Project (workspace nhiều Project: các nhóm, nối bằng dấu phẩy; L2)
// Trang MR của nhóm cho Open in GitLab (M-G3): Project đang lọc, rồi Project đang chọn ở header, rồi Project đầu tiên có nhóm
const groupUrl = () => { const ps = DATA.opened?.parts || [], has = (p) => p.k && p.k.nhom_url; return (ps.find((p) => has(p) && ui.proj && p.ma === ui.proj) || ps.find((p) => has(p) && p.ma === C.trang()) || ps.find(has) || { k: {} }).k.nhom_url || ''; };

// ── Luật (prototype git.js:41-58, M-G2, L2) ──
const mine = (m) => !!ME && m.author === ME;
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
const PIPE = { success: ['ok', 'passed'], failed: ['err', 'failed'], running: ['run', 'running'], pending: ['', 'pending'] };
// D-06: cầu (man/git/cau/mr.py PIPE_LABEL) ánh xạ trạng thái GitLab về tập của prototype; giá trị lạ còn lọt tới đây hiện «none» như prototype
const pipeBadge = (m) => { const [k, l] = PIPE[m.pipe] || ['', 'none']; return `<span class="badge ${k} gl-pipe">${m.pipe === 'running' ? '<span class="spin"></span>' : `<span class="dot ${k}"></span>`}${esc(l)}</span>`; };

// AC-790 (Authority 24/12: vẫn cho merge nhưng ghi rõ tình trạng pipeline): câu trong hộp Merge. Passed và không có pipeline thì không ghi gì.
// vd pipe 'failed' → 'Pipeline failed. GitLab still allows this merge.'; pipe 'success' → ''
const PIPE_SAY = { failed: 'Pipeline failed.', running: 'Pipeline running.', pending: 'Pipeline pending.', skipped: 'Pipeline skipped.', unknown: 'Pipeline status not recognized.', unread: 'Jig cannot read this pipeline.' };
const pipeSay = (m) => { const t = PIPE_SAY[m.pipeWhy || m.pipe]; return t ? t + ' GitLab still allows this merge.' : ''; };
const PIPE_ASK = 'Checking the pipeline…';
const pipeNote = (t, bad) => (t ? `<span class="gl-warn ${bad ? 'gl-bad' : ''}">${t === PIPE_ASK ? '<span class="spin"></span>' : icon('alert')}${esc(t)}</span>` : '');

const FILTERS = [
  { id: 'open', label: 'Open', src: 'opened', f: (m) => m.state === 'opened' },
  { id: 'mine', label: 'Mine', src: 'opened', f: (m) => m.state === 'opened' && mine(m) },
  { id: 'merged', label: 'Merged', src: 'merged', f: (m) => m.state === 'merged' },
  { id: 'closed', label: 'Closed', src: 'closed', f: (m) => m.state === 'closed' },
];
const allMrs = () => [...(DATA.opened?.mrs || []), ...(DATA.merged?.mrs || []), ...(DATA.closed?.mrs || [])];

const ui = { tab: 'mr', filter: 'open', q: '', proj: '', tagProj: '', sel: new Map() }; // sel: khoá MR → commit lúc tích (AC-787)
// seq: lượt đọc mới nhất (lượt cũ về sau không ghi đè); fresh: lượt Refresh đang chạy (đọc nền chờ nó, không vượt nó, như 1.22 veMr);
// writing: số lệnh ghi đang chờ GitLab (show không vẽ lại dưới chân chúng); extra: câu kết quả không rõ kèm link MR (1.22 moLink), xoá khi Refresh
const STATE = { draw: null, typing: false, plan: null, onKey: null, openOne: null, selectAll: null, seq: 0, fresh: null, writing: 0, extra: [], wsSig: null, ro: null, acts: null, dr: null, lost: null, busy: new Set(), list: null };
// busy (AC-787): khoá các MR đang gửi Merge hay Close; list: hàm vẽ của bảng đang hiện
// lost (AC-787): { ma } khi mất câu trả lời của một lệnh Merge ở Project ma; còn nó thì không Merge, Close cho tới khi đọc lại được từ GitLab
// AC-774: khoá của MR trong trang là Project (FR-135), project_id và iid của GitLab, chỉ dùng trong mã; chữ trên màn lấy từ name, label.
// vd {du_an: 'pay', pid: 202, iid: 3} → 'pay|202|3'
const key = (m) => [m.du_an, m.pid, m.iid].join('|');
// Đường repo lấy từ url. vd 'https://gl/a/core/api/-/merge_requests/3' → 'a/core/api'; url rỗng → 'api (project 202)'
const repoPath = (m) => (/^https?:\/\/[^/]+\/(.+?)\/(?:-\/)?merge_requests\/\d+/i.exec(m.url) || [])[1] || `${m.repo} (project ${m.pid})`;
// Tên repo trên màn: hàng, hộp, ngăn kéo, toast đều qua hàm này. vd api !3 đứng một mình → 'api'; còn MR khác cũng là api !3 → 'a/core/api'
const name = (m) => (Object.values(DATA).some((d) => d && d.mrs.some((x) => x.iid === m.iid && x.repo === m.repo && x.pid !== m.pid)) ? repoPath(m) : m.repo);
// vd {repo: 'api', iid: 3} → 'api !3'; trùng → 'a/core/api !3'
const label = (m) => name(m) + ' !' + m.iid;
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
      if (s === 'opened') {
        GROUP = [...groups].join(', ');
      }
      if (onState) try { onState(s); } catch (e) { W.console?.error?.(e); }
    };
    const S = ['opened', 'merged', 'closed'];
    if (C.wsKhongDoc()) S.forEach((s) => take(s, { mrs: [], parts: [{ ma: '', ten: '', k: { loi: MR_KHONG_DA } }] }));
    else await Promise.all(S.map((s) => readState(s, fresh).then((d) => take(s, d))));
    if (fresh && seq === STATE.seq && STATE.lost && !DATA.opened.parts.some((p) => (!p.ma || p.ma === STATE.lost.ma) && (!p.k || p.k.loi))) {
      STATE.lost = null; STATE.extra = STATE.extra.filter((x) => !x.lost);
    }
    return seq === STATE.seq;
  })();
  if (fresh) { STATE.fresh = run; run.finally(() => { if (STATE.fresh === run) STATE.fresh = null; }).catch(() => {}); }
  return run;
}
// AC-787: tích là chọn đúng commit đang hiện; MR có commit khác thì bỏ tích và nói ra (như Waiting). Gọi mỗi lần vẽ bảng
function untick() {
  const moved = (DATA.opened?.mrs || []).filter((m) => ui.sel.has(key(m)) && ui.sel.get(key(m)) !== m.sha);
  moved.forEach((m) => ui.sel.delete(key(m)));
  if (moved.length) JIG.toast(`${moved.map((m) => `<b>${esc(label(m))}</b>`).join(', ')}: new commits arrived, no longer selected.`, 'warn');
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

JIG.git = { mergeable, mergeBlock, person, key, data: DATA, ui, reload: () => readAll(true).then(() => STATE.draw && STATE.draw()) };

JIG.screen('git', {
  render(el) {
    ui.sel = new Map();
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
      STATE.extra = STATE.extra.filter((x) => x.lost);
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
  // Shell mở lại màn (1.22 khiMo): đọc lại khi không có hộp hay lệnh ghi đang chạy; lựa chọn giữ theo khoá.
  // AC-748 (P2): ngăn kéo đang mở không chặn nữa: bảng đọc và vẽ lại dưới ngăn kéo, rồi ngăn kéo đọc lại MR của nó (đệm đã bỏ khi màn khác ghi)
  show() {
    if (!STATE.draw || STATE.writing || document.querySelector('.backdrop') || ui.tab !== 'mr') return;
    readAll(false).then(() => {
      if (STATE.writing || ui.tab !== 'mr') return;
      STATE.draw();
      const dr = STATE.dr; if (dr) dr.reload(allMrs().find((m) => key(m) === dr.key));
    });
  },
  busy() {
    const ver = document.querySelector('#gl-body [data-ver]');
    return [STATE.typing ? 'text typed in the Merge box' : '', STATE.plan || (ver && ver.value.trim()) ? 'a tag list not created yet' : ''].filter(Boolean).join('; ');
  },
});

// Ý định mở mục của Waiting qua đổi workspace (shell ghi sessionStorage jig-mo-muc rồi nạp lại trang; 1.22 moMucCho('mr'), FR-131): mở ngăn kéo của MR đó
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
        <label class="search">${icon('search')}<input class="input" placeholder="Search repo, title, author, branch" value="${esc(ui.q)}" data-q aria-label="Search merge requests"></label>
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
  const selectable = (m) => m.state === 'opened';
  const drawNotes = () => {
    const F = FILTERS.find((x) => x.id === ui.filter), n = notes(F.src), box = body.querySelector('[data-notes]');
    if (!box) return; // Refresh đang đọc hay đang ở Tags: lần vẽ kế tiếp hiện các câu này
    // 1.22 moLink: kết quả không rõ (GitLab có thể đã làm) giữ ở đây kèm link mở MR, tới lần Refresh sau
    const ex = STATE.extra.map((x) => `<div class="callout warn">${icon('alert')}<span>${esc(x.t)}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">Open ${esc(x.lbl)}</a>` : ''}</span></div>`);
    box.innerHTML = n.map(([k, t]) => `<div class="callout ${k}">${icon('alert')}<span>${esc(t)}</span></div>`).join('') + ex.join('');
    box.hidden = !n.length && !ex.length; // không lỗi thì không có khối này (anatomy như prototype)
  };

  // AC-787: MR của các hàng đang hiện. Bấm hàng, thanh lô, phím tắt lấy ở đây, không lấy ở DATA: DATA có thể đã mới hơn cái người dùng nhìn
  let drawn = [];
  function list() {
    if (!body.contains(listEl)) { if (STATE.list !== list) STATE.list(); return; } // Refresh đã thay bảng này: vẽ bảng đang hiện
    untick(); drawNotes();
    const ds = drawn = visible().sort((a, b) => a.upd - b.upd);
    const F = FILTERS.find((x) => x.id === ui.filter), failed = (DATA[F.src]?.parts || []).filter((p) => p.k && p.k.loi);
    if (!DATA[F.src]) listEl.innerHTML = skelRows(); // AC-345: state của bộ lọc này chưa về (Merged/Closed đọc sau Open)
    else if (!ds.length && failed.length) {
      // L2: không đọc được thì nói là không đọc được, không vẽ như danh sách rỗng (1.22 trangThaiDs 'loi', nút Retry)
      listEl.innerHTML = `<div class="empty">${icon('alert')}<b>Could not read merge requests.</b><span>${esc(failed.map((p) => (many() && p.ten ? p.ten + ': ' : '') + p.k.loi).join(' '))}</span><button class="btn sm" data-retry>Retry</button></div>`;
      listEl.querySelector('[data-retry]').onclick = () => document.querySelector('[data-act=refresh]')?.click();
    } else if (!ds.length) {
      const empty = { mine: ['user', 'You have no open merge requests', ''], merged: ['merge', 'No merged merge requests yet', ''], closed: ['close', 'No closed merge requests', ''] }[ui.filter] || ['merge', ui.q ? 'No merge request matches' : 'No open merge requests', ui.q ? 'Try another word.' : GROUP ? 'in ' + GROUP : ''];
      listEl.innerHTML = `<div class="empty">${icon(empty[0])}<b>${esc(empty[1])}</b><span>${esc(empty[2])}</span>${ui.q ? '<button class="btn sm" data-clear>Clear search</button>' : ''}</div>`;
      const c = listEl.querySelector('[data-clear]'); if (c) c.onclick = () => { ui.q = ''; q.value = ''; list(); };
    } else listEl.innerHTML = ds.map((m, i) => rowHtml(m, i)).join('');
    bulk();
  }
  function rowHtml(m, i) {
    const block = mergeBlock(m), open = m.state === 'opened', k = key(m);
    const ap = m.by.length >= m.need ? 'ok' : '';
    const mergeBtn = !open ? '' : `<span ${block ? `data-tip="${esc(block)}"` : ''}><button class="btn sm primary" data-act="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span>`;
    const closeBtn = !open ? '' : `<button class="btn sm danger" data-act="close" aria-label="Close ${esc(label(m))}">${icon('close')}Close</button>`;
    const stateBadge = m.state === 'merged' ? '<span class="badge run">Merged</span>' : m.state === 'closed' ? '<span class="badge err">Closed</span>' : '';
    const flags = [m.draft ? '<span class="badge">Draft</span>' : '', m.conflicts ? `<span class="badge err">${icon('alert')}Conflicts</span>` : '', m.threads ? `<span class="badge warn">${m.threads} threads</span>` : '', m.envMissing ? `<span class="badge warn" data-tip="Jig check: new env variables missing in ${esc(m.envMissing.join(', '))}">${icon('key')}env</span>` : ''].join('');
    const proj = many() && m.du_an ? `<span class="badge gl-proj">${esc(C.ten(m.du_an))}</span>` : '';
    const iid = m.url ? `<a class="gl-iid" href="${esc(m.url)}" target="_blank" rel="noopener" data-link title="Open in GitLab">!${m.iid}</a>` : `<span class="gl-iid">!${m.iid}</span>`;
    // data-id là khoá để tìm hàng và MR. data-k là nhãn cũ: không duy nhất, chỉ dùng trong test
    const old = (m.du_an ? m.du_an + '|' : '') + m.repo + ' !' + m.iid;
    return `<div class="row gl-row ${ui.sel.has(k) ? 'sel' : ''}" data-id="${esc(k)}" data-k="${esc(old)}" style="--i:${i}" tabindex="0">
        ${selectable(m) ? `<input type="checkbox" class="check" data-pick ${ui.sel.has(k) ? 'checked' : ''} aria-label="Select ${esc(label(m))}">` : '<span></span>'}
        <div class="gl-main"><div class="gl-line1"><span class="gl-repo">${esc(name(m))}</span>${iid}${proj}${flags}${stateBadge}</div>
          <div class="gl-title" title="${esc(m.title)}">${esc(m.title)}</div>
          <div class="gl-branch"><code>${esc(m.src)}</code>${icon('right')}<code>${esc(m.tgt)}</code></div></div>
        <div class="gl-author">${avatar(m.author)}<span title="${esc(person(m.author).name)}">${esc(person(m.author).name)}</span></div>
        <div>${pipeBadge(m)}</div>
        <div class="gl-appr ${ap}" data-appr><span class="gl-bars">${Array.from({ length: Math.max(m.need, m.by.length) }, (_, j) => `<i class="${j < m.by.length ? 'on' : ''}"></i>`).join('')}</span><span class="gl-num">${m.by.length}/${m.need}</span><span class="gl-stack">${m.by.slice(0, 3).map((h) => avatar(h, 18)).join('')}</span></div>
        <div class="faint gl-upd">${JIG.ago(m.upd)}</div>
        <div class="gl-acts">${mergeBtn}${closeBtn}</div>
      </div>`;
  }
  const oneProject = (ds) => { const s = [...new Set(ds.map((m) => m.du_an || ''))]; return s.length < 2 ? '' : 'Pick items from one project. You ticked ' + s.map(C.ten).join(', ') + '.'; };
  function bulk() {
    const bar = body.querySelector('[data-bulk]');
    const ds = drawn.filter((m) => ui.sel.has(key(m)));
    const cl = ds.filter((m) => m.state === 'opened'), mg = ds.filter(mergeable);
    const allBox = body.querySelector('[data-all]'), sel = drawn.filter(selectable);
    allBox.checked = sel.length > 0 && sel.slice(0, MAX).every((m) => ui.sel.has(key(m))); allBox.indeterminate = !allBox.checked && sel.some((m) => ui.sel.has(key(m))); allBox.disabled = !sel.length;
    if (!ds.length) { if (!bar.hidden) { bar.classList.add('out'); setTimeout(() => { bar.hidden = true; bar.classList.remove('out'); }, 180); } return; }
    bar.hidden = false;
    const why = oneProject(ds); // FR-136, L2: Merge và Close một Project mỗi lần
    bar.innerHTML = `<span class="gl-bulk-n">${ds.length}</span><span>selected</span><span class="faint">·</span><span class="faint">${why ? esc(why) : `${mg.length} ready to merge · ${cl.length} to close`}</span><div class="grow"></div>
        <button class="btn ghost sm" data-b="clear">Clear</button>
        <button class="btn primary sm" data-b="merge" ${mg.length && !why ? '' : 'disabled'}>${icon('merge')}Merge ${mg.length}</button>
        <button class="btn danger sm" data-b="close" ${cl.length && !why ? '' : 'disabled'}>${icon('close')}Close ${cl.length}</button>
        <span class="kbd">⌘↵</span>`;
    bar.querySelector('[data-b=clear]').onclick = () => { ui.sel.clear(); list(); };
    bar.querySelector('[data-b=merge]').onclick = () => mergeFlow(mg);
    bar.querySelector('[data-b=close]').onclick = () => closeMany(cl);
  }

  // Hành động
  const rowOf = (m) => body.querySelector(`[data-list] [data-id="${cssq(key(m))}"]`);
  const rowFromHtml = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content ? t.content.firstChild : t.firstChild; };
  // AC-787: cập nhật MR theo hàng cầu vừa đọc lại; giữ tên repo, thread, env vì lượt đọc trước khi ghi không đọc chúng. Commit khác thì bỏ tích.
  // vd m đang passed, r = { pipeline: 'failed', … } → m.pipe là 'failed', m.repo như cũ
  // Chỉ sửa MR trong DATA (tìm theo khoá); hộp và ngăn kéo giữ bản chụp riêng nên không đổi theo.
  const freshen = (k, r) => {
    const m = find(k); if (!m) return;
    const { repo, threads, env, envMissing } = m; Object.assign(m, toMr(r, m.du_an), { repo, threads, env, envMissing });
    if (ui.sel.has(k) && ui.sel.get(k) !== m.sha) ui.sel.delete(k);
  };
  // AC-787: x (bản chụp) đã merge hay đóng xong; tìm theo khoá vì bảng có thể đã đọc lại trong lúc chờ. vd (api !3, 'merged') → api !3 rời Open, đứng đầu Merged
  const settle = (x, st) => {
    const k = key(x), rest = (s) => (DATA[s]?.mrs || []).filter((z) => key(z) !== k);
    if (DATA.opened) DATA.opened.mrs = rest('opened');
    x.state = st; x.upd = 0; (DATA[st] ||= { mrs: [], parts: [] }).mrs = [x, ...rest(st)]; ui.sel.delete(k);
  };
  const replace = (m, row) => {
    const nr = rowFromHtml(rowHtml(m, 0)); nr.style.animation = 'none'; row.replaceWith(nr); return nr;
  };
  // Lệnh ghi đang chờ GitLab: show() không đọc rồi vẽ lại dưới chân nó (hàng, DATA giữ nguyên tới khi xong)
  const writing = async (ds, fn) => { STATE.writing++; ds.forEach((x) => STATE.busy.add(key(x))); try { return await fn(); } finally { STATE.writing--; ds.forEach((x) => STATE.busy.delete(key(x))); } };
  // GitLab không trả lời rõ (có thể đã làm): giữ câu kèm link MR ở khối ghi chú tới lần Refresh sau (1.22 moLink)
  const unsure = (x, m) => { if (x && x.kieu === 'khong_ro') { STATE.extra.push({ t: `${label(m)}: ${x.loi}`, url: x.url || m.url, lbl: label(m) }); drawNotes(); } };
  // Hỏi lúc mở hộp, và hỏi lại với ds ngay trước khi gửi: trong lúc hộp mở có thể đã mất câu trả lời, hay chính MR đó đang được gửi. vd locked([api !3 đang gửi]) → true, có toast
  const locked = (ds = []) => {
    const on = ds.filter((x) => STATE.busy.has(key(x)));
    const why = STATE.lost ? 'Jig has not read the last merge back from GitLab yet. Press Refresh first.' : on.length ? `${on.map((x) => `<b>${esc(label(x))}</b>`).join(', ')}: Jig is still waiting for GitLab. Nothing was sent again.` : '';
    if (why) JIG.toast(why, 'warn');
    return !!why;
  };
  async function mergeFlow(ds) {
    if (!ds.length || oneProject(ds) || locked()) return;
    ds = ds.slice(0, MAX).map((x) => ({ ...x })); // AC-787: bản chụp lúc mở hộp; chỉ gửi đúng cái hộp đã hiện
    const one = ds.length === 1, m = ds[0];
    const tgts = [...new Set(ds.map((x) => x.tgt))].sort().join(', ');
    // FR-188, D-04 (bỏ Mixed của Q-M7): một MR lấy squash, force_remove_source_branch của MR; nhiều MR lấy mặc định của prototype
    // (Squash tắt, Delete source branch bật) và một bộ công tắc áp cho mọi MR trong lô
    const sq = one ? m.squash : false, dl = one ? m.delSrc : true;
    // AC-790: hàng none có thể là không có pipeline hay không đọc được; hỏi chi tiết đúng các MR đó, trong lúc chờ hộp nói đang kiểm. Không khoá Merge.
    const unsureOf = (x) => !x.pipe && !x.pipeWhy, ask = ds.filter(unsureOf);
    const note = (x) => `<div data-pipe="${esc(key(x))}">${unsureOf(x) ? pipeNote(PIPE_ASK) : pipeNote(pipeSay(x), x.pipe === 'failed')}</div>`;
    const check = async (md) => {
      const k = await C.get(m.du_an, `/git/mr/pipeline?mr=${ask.map((x) => x.pid + ':' + x.iid).join(',')}`);
      for (const x of ask) {
        const r = (k?.mr || []).find((y) => y.pid === x.pid && y.iid === x.iid), n = r && !r.loi ? { pipe: r.pipeline || '', pipeWhy: pipeWhy(r) } : { pipe: '', pipeWhy: 'unread' };
        if (r && !r.loi) [x, find(key(x))].forEach((y) => y && y.sha === r.sha && unsureOf(y) && Object.assign(y, n)); // commit khác thì giữ nguyên: cầu so và từ chối
        const el = md.querySelector(`[data-pipe="${cssq(key(x))}"]`); if (el) el.innerHTML = pipeNote(pipeSay(n), n.pipe === 'failed');
      }
    };
    const v = await JIG.modal({
      title: one ? `Merge ${esc(label(m))}` : `Merge ${ds.length} merge requests`, width: 560,
      body: `${one ? `<p class="gl-mtitle">${esc(m.title)}</p><div class="gl-branch gl-branch-lg"><code>${esc(m.src)}</code>${icon('right')}<code>${esc(m.tgt)}</code></div>${note(m)}` : `<ol class="gl-ul">${ds.map((x) => `<li><b>${esc(label(x))}</b> <code>${esc(x.src)}</code> → <code>${esc(x.tgt)}</code>${note(x)}</li>`).join('')}</ol><p>Merged one at a time in this order. Jig stops at the first one that fails.</p>`}
          <div class="gl-opts">
            <label class="gl-opt"><input type="checkbox" class="switch" data-o="squash" ${sq ? 'checked' : ''}><span><b>Squash commits</b><small>One commit on ${esc(tgts)}</small></span></label>
            <label class="gl-opt"><input type="checkbox" class="switch" data-o="del" ${dl ? 'checked' : ''}><span><b>Delete source branch</b><small>After the merge succeeds</small></span></label>
          </div>
          <div class="field" style="margin-top:14px"><label>Type <code>${esc(tgts)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false" placeholder="${esc(tgts)}"></div>
          <p class="faint" style="margin:10px 0 0;font-size:var(--fs-xs)">Jig reads each merge request again before sending. A merge cannot be undone.</p>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: one ? 'Merge' : `Merge ${ds.length}`, kind: 'primary', value: 'go' }],
      // Nút Merge trả về lựa chọn squash/xoá nhánh qua done() (chạy trước handler chung của modal)
      onMount(md, done) {
        if (ask.length) check(md);
        const b = [...md.querySelectorAll('.modal-foot .btn')].pop(), g = md.querySelector('[data-gate]'); b.disabled = true;
        const opts = () => ({ squash: !!md.querySelector('[data-o=squash]').checked, del: !!md.querySelector('[data-o=del]').checked });
        g.oninput = () => { b.disabled = g.value.trim() !== tgts; STATE.typing = !!g.value.trim(); }; setTimeout(() => g.focus(), 50);
        g.onkeydown = (e) => { if (e.key === 'Enter' && !b.disabled) done(opts()); };
        b.addEventListener('click', () => { if (!b.disabled) done(opts()); });
      },
    });
    STATE.typing = false;
    if (!v || typeof v !== 'object') return;
    if (locked(ds)) return;
    const o = v;
    await writing(ds, () => mergeSend(ds, o, one, m, tgts));
    list();
  }
  // AC-787: lệnh Merge không có câu trả lời: không nói hỏng, không nói xong. Đọc lại GitLab rồi nói MR nào đã merge, MR nào còn mở.
  // vd ds [api !3, web !9], đọc lại thấy api !3 ở Merged → «Merged: api !3. Still open: web !9.»
  async function mergeLost(ds) {
    const names = (xs) => xs.map(label).join(', '), t = `Not clear whether these were merged: ${names(ds)}. `, note = { t: t + 'Jig lost the answer and is reading GitLab again.', lost: true };
    STATE.lost = { ma: ds[0].du_an }; STATE.extra.push(note); drawNotes();
    JIG.toast('Jig lost the answer. Reading GitLab again.', 'warn');
    if (!await readAll(true)) await STATE.fresh; // Refresh bấm giữa chừng thì lượt đó mới là lượt có kết quả
    if (STATE.lost) { note.t = t + 'Jig could not read GitLab. Press Refresh before you merge or close again.'; return; }
    const at = (s) => ds.filter((x) => (DATA[s]?.mrs || []).some((y) => key(y) === key(x))), open = at('opened'), merged = at('merged').filter((x) => !open.includes(x));
    merged.forEach((x) => ui.sel.delete(key(x)));
    const said = [['Merged', merged], ['Still open', open], ['Check on GitLab', ds.filter((x) => !open.includes(x) && !merged.includes(x))]].filter(([, xs]) => xs.length);
    STATE.extra.push({ t: 'Jig lost the answer, then read GitLab again. ' + said.map(([k, xs]) => `${k}: ${names(xs)}.`).join(' ') });
    recount();
  }
  async function mergeSend(ds, o, one, m, tgts) {
    for (const x of ds) { const row = rowOf(x); if (row) { row.classList.add('gl-busy'); const b = row.querySelector('[data-act=merge]'); if (b) b.innerHTML = '<span class="spin"></span>Merging'; } }
    const item = (x) => ({ pid: x.pid, iid: x.iid, sha: x.sha, squash: o.squash, xoa_nhanh: o.del, pipeline: x.pipe }); // D-04: một bộ công tắc cho cả lô; pipeline: chữ đang hiện, cầu so lúc gửi (AC-787)
    const r = one ? await C.post(m.du_an, '/mr/gop', { ...item(m), dich: tgts }) : await C.post(m.du_an, '/mr/gop-nhieu', { muc: ds.map((x) => ({ ...item(x), dich: x.tgt })), dich: tgts }); // dich của từng MR: nhánh hộp đã hiện (AC-787)
    if (!r || r.loi === LOST || !(r.loi || r.ok || r.kq)) return mergeLost(ds);
    const res = one ? [{ ...r, pid: m.pid, iid: m.iid }] : r.loi ? ds.map((x, i) => ({ ...r, pid: x.pid, iid: x.iid, bo: i > 0 })) : r.kq || []; // lỗi chung của lô: một toast
    const gone = [], say = [], unsent = [];
    for (const x of ds) {
      const row = rowOf(x), y = res.find((z) => z.pid === x.pid && z.iid === x.iid) || { loi: 'Not sent, because an earlier merge failed.', bo: true };
      if (!y.ok) {
        if (y.mr) freshen(key(x), y.mr);
        if (row) replace(find(key(x)) || x, row); // hàng hiện đúng cái mà bấm vào sẽ lấy
        if (y.bo) unsent.push(x); else { JIG.toast(`${esc(label(x))}: ${esc(y.loi || 'GitLab did not answer.')}`, 'err'); unsure(y, x); }
        continue;
      }
      const it = item(x);
      x.squash = !!it.squash; x.delSrc = !!it.xoa_nhanh; settle(x, 'merged');
      if (row) gone.push(row);
      say.push(() => JIG.toast(`Merged <b>${esc(label(x))}</b> into <code>${esc(x.tgt)}</code>${x.squash ? ' · squashed' : ''}${x.delSrc ? ' · source branch deleted' : ''}`, 'ok'));
    }
    await leaveAll(gone, 'merged'); // AC-455: mọi hàng đã merge trượt ra cùng lúc; mergeFlow list() một lần sau đó
    recount(); say.forEach((f) => f());
    const left = unsent.map((x) => `<b>${esc(label(x))}</b>`).join(', ');
    if (r.kq && left) JIG.toast(r.het_gio ? `Paused after 40 seconds. Not sent yet: ${left}. They stay selected, so you can merge again.` : `Not sent: ${left}.`, 'warn');
  }
  // Close một MR hay một lô (cùng một Project): một hộp danger cho cả lô, đóng lần lượt; MR đóng hỏng không chặn các MR sau
  async function closeMany(ds) {
    if (!ds.length || oneProject(ds) || locked()) return;
    ds = ds.slice(0, MAX).map((x) => ({ ...x })); // bản chụp như mergeFlow
    const one = ds.length === 1, m = ds[0];
    const ok = await JIG.confirm({ title: one ? `Close ${esc(label(m))}?` : `Close ${ds.length} merge requests?`, danger: true, confirm: one ? 'Close merge request' : `Close ${ds.length}`,
      body: (one ? `<p><b>${esc(m.title)}</b></p>` : `<ul class="gl-ul">${ds.map((x) => `<li><b>${esc(label(x))}</b> ${esc(x.title)}</li>`).join('')}</ul>`)
        + (one ? `<p>The merge request is closed on GitLab, not merged. The branch <code>${esc(m.src)}</code> stays. Anyone can reopen it on GitLab.</p>` : '<p>They are closed on GitLab, not merged. Source branches stay. Anyone can reopen them on GitLab.</p>') });
    if (!ok || locked(ds)) return;
    // Cầu không so commit khi Close, nên trang so: MR đổi trong lúc hộp mở hay lúc chờ các MR trước thì không đóng
    const changed = (x) => { const y = find(key(x)); return y && (y.sha !== x.sha || y.tgt !== x.tgt || y.state !== 'opened'); };
    const closed = await writing(ds, async () => {
      ds.forEach((x) => rowOf(x)?.classList.add('gl-busy'));
      const gone = [], done = [];
      for (const x of ds) {
        const r = changed(x) ? { loi: 'It changed while this box was open, so it was not closed. Review it again.' } : await C.post(x.du_an, '/git/mr/dong', { pid: x.pid, iid: x.iid });
        const row = rowOf(x);
        if (!r.ok) { if (row) row.classList.remove('gl-busy'); JIG.toast(`${esc(label(x))}: ${esc(r.loi || 'GitLab did not answer.')}`, 'err'); unsure(r, x); continue; }
        settle(x, 'closed');
        if (row) gone.push(row);
        done.push(x);
      }
      await leaveAll(gone, 'closed');
      return done;
    });
    recount(); list();
    if (closed.length) JIG.toast(closed.length === 1 ? `Closed <b>${esc(label(closed[0]))}</b>` : `Closed ${closed.length} merge requests`, 'info');
  }
  // Hàng rời danh sách: trượt phải + mờ + gập chiều cao. Nhiều hàng chạy cùng lúc (AC-455): đọc hết chiều cao trước rồi mới đổi class
  // (không xen đọc/ghi layout), một hẹn giờ 460 ms cho cả lô
  // Hàng đã vẽ lại bằng replace() (vd Merge lỗi) mang style animation:none, phải gỡ thì glLeave mới chạy
  function leaveAll(rows, kind = '') {
    if (!rows.length) return Promise.resolve();
    const hs = rows.map((row) => row.offsetHeight);
    rows.forEach((row, i) => { row.style.setProperty('--h', hs[i] + 'px'); row.style.animation = ''; row.classList.add('gl-leave'); if (kind) row.classList.add('gl-leave-' + kind); });
    return new Promise((r) => { setTimeout(() => { rows.forEach((row) => row.remove()); r(); }, 460); });
  }
  function leave(row, kind = '') { return leaveAll([row], kind); }
  const find = (k) => allMrs().find((m) => key(m) === k);
  const acts = (m) => ({ merge: () => mergeFlow([m]), close: () => closeMany([m]) });
  const look = (m) => { const x = { ...m }; openDrawer(x, acts(x)); }; // ngăn kéo giữ bản chụp: nút của nó mang đúng commit đang nhìn

  listEl.onclick = (e) => {
    const row = e.target.closest('[data-id]'); if (!row) return; const m = drawn.find((x) => key(x) === row.getAttribute('data-id')); if (!m) return;
    if (e.target.closest('[data-link]')) return; // M-G4: link mở MR trên GitLab
    if (e.target.closest('[data-pick]')) {
      const on = e.target.checked;
      if (on && ui.sel.size >= MAX) { e.target.checked = false; JIG.toast(`Tick between 1 and ${MAX} merge requests.`, 'warn'); return; }
      if (on) ui.sel.set(key(m), m.sha); else ui.sel.delete(key(m));
      row.classList.toggle('sel', on); bulk(); return;
    }
    const a = e.target.closest('[data-act]');
    if (a) { if (a.disabled) return; acts(m)[a.getAttribute('data-act')](); return; }
    if (e.target.closest('[data-tip]') && e.target.closest('.gl-acts')) return;
    look(m);
  };
  listEl.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('[data-id]')) e.target.click(); };
  body.querySelector('[data-all]').onchange = (e) => {
    const sel = drawn.filter(selectable);
    if (e.target.checked && oneProject(sel)) { e.target.checked = false; JIG.toast('Show one project to select all of its merge requests.', 'warn'); return; }
    if (e.target.checked && sel.length > MAX) JIG.toast(`Selected the first ${MAX}. Jig acts on at most ${MAX} merge requests at a time.`, 'info');
    ui.sel.clear(); if (e.target.checked) sel.slice(0, MAX).forEach((m) => ui.sel.set(key(m), m.sha));
    list();
  };
  // ⌘↵ merge các MR đã chọn merge được; ⌘A trong danh sách chọn hết (FR-121 của 1.22, Q-M4 không bỏ)
  const onKey = (e) => {
    if (!body.contains(listEl)) return W.removeEventListener('keydown', onKey);
    if (document.querySelector('.backdrop,.drawer-wrap')) return;
    if (e.metaKey && e.key === 'Enter') { const mg = drawn.filter((m) => ui.sel.has(key(m)) && mergeable(m)); if (mg.length) { e.preventDefault(); mergeFlow(mg); } }
    if (e.metaKey && !e.shiftKey && String(e.key).toLowerCase() === 'a') { const a = document.activeElement; if (a && a.closest && a.closest('[data-list]')) { e.preventDefault(); const box = body.querySelector('[data-all]'); box.checked = !box.checked; box.onchange({ target: box }); } }
  };
  if (STATE.onKey) W.removeEventListener('keydown', STATE.onKey);
  STATE.onKey = onKey; W.addEventListener('keydown', onKey);
  STATE.openOne = look;
  STATE.acts = acts; // AC-748: ngăn kéo còn mở qua lần vẽ lại lấy hành động của bảng mới (bảng cũ đã rời DOM)
  STATE.selectAll = () => { const box = body.querySelector('[data-all]'); if (!box || box.disabled) return; box.checked = true; box.onchange({ target: box }); box.focus?.(); };
  STATE.list = list;
  list();
}

// ── Ngăn kéo chi tiết MR ──
// AC-748 (P2): box giữ MR và hành động hiện hành; show() gọi STATE.dr.reload(hàng mới) để đọc lại ngăn kéo đang mở
function openDrawer(m, act) {
  const box = { m, act, seq: 0 };
  const open = m.state === 'opened', block = mergeBlock(m);
  const d = JIG.drawer({
    title: `${esc(name(m))} <span class="gl-iid">!${m.iid}</span>`, width: 720,
    sub: `<code>${esc(m.src)}</code> → <code>${esc(m.tgt)}</code> · opened by ${esc(person(m.author).name)} · updated ${JIG.ago(m.upd)}`,
    actions: (m.url ? `<a class="btn sm ghost" href="${esc(m.url)}" target="_blank" rel="noopener" data-d="open">${icon('external')}Open in GitLab</a>` : '')
      + (open ? `<span data-d="mergewrap" ${block ? `data-tip="${esc(block)}"` : ''}><button class="btn sm primary" data-d="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span><button class="btn sm danger" data-d="close">${icon('close')}Close</button>` : ''),
    onClose: () => { if (STATE.dr && STATE.dr.box === box) STATE.dr = null; },
  });
  const r = d.root;
  r.querySelector('[data-d=merge]')?.addEventListener('click', () => { d.close(); box.act.merge(); });
  r.querySelector('[data-d=close]')?.addEventListener('click', () => { d.close(); box.act.close(); });
  const head = () => {
    const m = box.m, open = m.state === 'opened', block = mergeBlock(m);
    return `<h3 class="gl-dtitle">${esc(m.title)}</h3>
      <div class="gl-dmeta">${pipeBadge(m)}<span class="badge ${m.by.length >= m.need ? 'ok' : ''}">${m.by.length} of ${m.need} approvals</span>${m.conflicts ? '<span class="badge err">Conflicts</span>' : ''}${m.threads ? `<span class="badge warn">${m.threads} unresolved threads</span>` : ''}${block && open ? `<span class="faint">· Merge blocked: ${esc(block)}</span>` : ''}</div>`;
  };
  // Lượt đọc sau thắng: kết quả của lượt cũ về muộn không vẽ đè
  const load = () => {
    const m = box.m, seq = ++box.seq;
    return C.get(m.du_an, `/git/mr/xem?pid=${encodeURIComponent(m.pid)}&iid=${encodeURIComponent(m.iid)}${m.pl > 0 ? `&pl=${encodeURIComponent(m.pl)}` : ''}`).then((k) => {
      if (seq !== box.seq) return;
      if (k.loi) { d.el.innerHTML = head() + `<div class="callout err gl-sec">${icon('alert')}<span>${esc(k.loi)}</span></div>`; return; }
      drawDetail(d, m, k, head);
    });
  };
  // nm: hàng của MR này trong bảng vừa đọc (không có thì giữ hàng cũ). MR không còn mở thì gỡ Merge, Close; còn mở thì cập nhật chặn Merge.
  // Không vẽ khung chờ: nội dung cũ đứng tới khi bản mới về
  const reload = (nm) => {
    nm = nm && { ...nm }; // bản chụp, như lúc mở
    const old = box.m, acts = (y) => { if (STATE.acts) box.act = STATE.acts(y); };
    if (nm) { box.m = nm; acts(nm.sha === old.sha ? nm : old); } // AC-787: commit mới chưa hiện thì Merge vẫn mang commit đang nhìn, cầu so và từ chối
    const x = box.m, meta = d.el.querySelector('.gl-dmeta');
    if (meta) { const t = document.createElement('template'); t.innerHTML = head(); const h = (t.content || t).querySelector('.gl-dmeta'); if (h) meta.replaceWith(h); }
    if (x.state !== 'opened') { r.querySelector('[data-d=mergewrap]')?.remove(); r.querySelector('[data-d=close]')?.remove(); } else {
      const w = r.querySelector('[data-d=mergewrap]'), b = r.querySelector('[data-d=merge]'), bl = mergeBlock(x);
      if (w) { if (bl) w.setAttribute('data-tip', bl); else w.removeAttribute('data-tip'); }
      if (b) b.disabled = !!bl;
    }
    return load().then(() => { if (nm && box.m === nm) acts(nm); });
  };
  STATE.dr = { box, key: key(m), reload };
  d.el.innerHTML = head() + '<div class="card card-pad gl-sec"><div class="gl-stages"><span class="skel" style="width:100%;height:14px"></span></div></div><div class="gl-sec"><span class="skel" style="width:60%"></span></div>';
  return load();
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

// FR-50 (1.22, L2): Review… của Waiting mở ngăn kéo của MR này qua shell (jigDenMuc gọi moMuc của trang). Trả lý do khi không làm được.
window.moMuc = async (x) => {
  if (ui.tab !== 'mr') document.querySelector('#gl-tabs [data-id=mr]')?.click();
  await readOpened(); // AC-345: không moi=1 (chỉ Refresh bỏ đệm); chỉ chờ bảng Open
  STATE.draw?.();
  const m = (DATA.opened?.mrs || []).find((y) => y.pid === x.pid && y.iid === x.iid && (!x.du_an || !y.du_an || y.du_an === x.du_an));
  if (!m) return `${x.repo} !${x.iid} is no longer open.`;
  STATE.openOne?.(m);
  return '';
};

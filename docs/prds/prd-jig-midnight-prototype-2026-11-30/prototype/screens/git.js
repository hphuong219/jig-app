// Màn GitLab: merge request của nhóm GitLab theo workspace (Approve / Unapprove / Merge / Close, chọn nhiều) + tạo tag.
// Dữ liệu giả; trạng thái giữ trong bộ nhớ theo workspace để đi màn khác rồi quay lại vẫn còn.
(() => {
  const { esc, icon, brand } = JIG;
  const ME = () => window.MOCK.me.handle;
  const person = h => window.MOCK.people.find(p => p.handle === h) || { name: h, handle: h, initials: h.slice(0, 2).toUpperCase() };
  const AV_C = ['var(--ws-1)', 'var(--ws-2)', 'var(--ws-3)', 'var(--ws-4)', 'var(--ws-5)'];
  // Avatar chữ cái; màu cố định theo handle
  const avatar = (h, size = 24) => { const p = person(h); const c = AV_C[[...p.handle].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_C.length]; return `<span class="gl-av" style="--c:${c};--sz:${size}px" data-tip="${esc(p.name)}">${esc(p.initials)}</span>`; };

  // ── Dữ liệu giả ──
  const F = (path, add, del) => ({ path, add, del });
  const SEED = {
    eduai: [
      { repo: 'ai-store', iid: 142, title: 'feat(ai-store): stream token usage to learning-insights', src: 'feature/AIS-311-token-usage', tgt: 'develop', author: 'congnt', by: ['thutt'], need: 2, pipe: 'success', upd: 18, files: [F('src/usage/usage.stream.ts', 142, 8), F('src/usage/usage.module.ts', 12, 2), F('test/usage.e2e-spec.ts', 88, 0)], desc: 'Publishes a TokenUsed event per completion so learning-insights can bill per class. Behind flag AI_USAGE_STREAM.', env: ['AI_USAGE_STREAM'] },
      { repo: 'bff-workshop', iid: 388, title: 'fix: log 4xx responses at warn level, not error', src: 'fix/log-level-4xx-20261127', tgt: 'develop', author: 'thutt', by: ['congnt', 'huypq'], need: 2, pipe: 'success', upd: 42, files: [F('src/common/http-logger.interceptor.ts', 21, 9), F('src/common/http-logger.spec.ts', 40, 3)], desc: 'Client errors were flooding the error channel. 4xx now logs at warn, 5xx stays error.' },
      { repo: 'classroom-session', iid: 97, title: 'chore: bump @nestjs/* to 10.4.15', src: 'chore/nest-10.4', tgt: 'develop', author: 'huypq', by: [], need: 2, pipe: 'failed', upd: 75, files: [F('package.json', 9, 9), F('package-lock.json', 812, 640)], desc: 'Routine upgrade. Unit tests fail on the session gateway mock — fixing in a follow-up commit.' },
      { repo: 'workshop-web', iid: 1204, title: 'feat: drag and drop on the lesson timeline', src: 'feature/WW-88-timeline-dnd', tgt: 'develop', author: 'khoalv', by: [], need: 1, pipe: 'running', upd: 6, files: [F('src/lesson/Timeline.tsx', 210, 44), F('src/lesson/useDragSort.ts', 96, 0), F('src/lesson/Timeline.test.tsx', 120, 12)], desc: 'Teachers can reorder blocks by dragging. Keyboard: Space to lift, arrows to move.' },
      { repo: 'identity-workspace', iid: 215, title: 'feat(seats): transfer a seat between organizations', src: 'feature/IW-140-seat-transfer', tgt: 'develop', author: 'congnt', by: ['huypq'], need: 2, pipe: 'success', conflicts: true, upd: 190, files: [F('src/seats/transfer.service.ts', 164, 12), F('prisma/migrations/2026112_transfer/migration.sql', 31, 0)], desc: 'New POST /seats/:id/transfer. Needs a rebase on develop after the org-seats split.' },
      { repo: 'eaw-payment', iid: 66, title: 'fix: idempotency key on webhook retries', src: 'fix/PAY-52-idempotency', tgt: 'develop', author: 'thutt', by: [], need: 2, pipe: 'success', upd: 25, files: [F('src/webhook/webhook.controller.ts', 34, 6), F('src/webhook/idempotency.guard.ts', 58, 0)], desc: 'Stops double charges when the gateway retries a webhook.', env: ['PAYMENT_WEBHOOK_SECRET'], envMissing: ['UAT', 'PREPROD'] },
      { repo: 'lesson-authoring', iid: 310, title: 'Draft: rich text editor v2', src: 'feature/LA-77-editor-v2', tgt: 'develop', author: 'huypq', by: [], need: 2, pipe: 'success', draft: true, upd: 300, files: [F('src/editor/Editor.tsx', 402, 180)], desc: 'Work in progress.' },
      { repo: 'platform-console', iid: 512, title: 'feat: tenant audit log viewer', src: 'feature/PC-31-audit-log', tgt: 'develop', author: 'khoalv', by: ['thutt'], need: 1, pipe: 'success', upd: 55, files: [F('src/audit/AuditLog.tsx', 188, 0), F('src/audit/api.ts', 40, 0)], desc: 'Read-only list of tenant actions with filters by actor and date.' },
      { repo: 'file-management', iid: 77, title: 'perf: multipart presigned upload for files over 50 MB', src: 'perf/FM-19-multipart', tgt: 'develop', author: 'congnt', by: ['khoalv', 'thutt'], need: 2, pipe: 'success', upd: 130, files: [F('src/upload/multipart.service.ts', 120, 30)], desc: 'Uploads big videos in 10 MB parts, resumable.' },
      { repo: 'master-workshop-web', iid: 431, title: 'fix: sticky header overlaps content at 1180 px', src: 'fix/MW-210-header', tgt: 'develop', author: 'thutt', by: [], need: 1, pipe: 'success', threads: 2, upd: 33, files: [F('src/layout/Header.module.css', 14, 6)], desc: 'Header height now comes from a CSS variable.' },
      { repo: 'eaw-notification', iid: 58, title: 'feat: weekly digest email template', src: 'feature/NT-12-digest', tgt: 'develop', author: 'huypq', by: [], need: 2, pipe: 'pending', upd: 3, files: [F('templates/digest.mjml', 160, 0), F('src/digest/digest.job.ts', 72, 0)], desc: 'Sends a Monday digest of class activity to teachers.' },
      { repo: 'bff-platform-console', iid: 120, title: 'feat: expose seat usage per tenant', src: 'feature/BPC-44-seat-usage', tgt: 'develop', author: 'khoalv', by: ['congnt', 'huypq', 'thutt'], need: 2, pipe: 'success', state: 'merged', upd: 600, files: [F('src/tenant/seat-usage.resolver.ts', 66, 0)] },
      { repo: 'learning-insights', iid: 203, title: 'fix: weekly chart timezone', src: 'fix/LI-90-tz', tgt: 'develop', author: 'thutt', by: ['khoalv', 'congnt'], need: 2, pipe: 'success', state: 'merged', upd: 1500, files: [F('src/chart/week.ts', 8, 4)] },
      { repo: 'organization-seats', iid: 41, title: 'spike: seat pooling', src: 'spike/pooling', tgt: 'develop', author: 'huypq', by: [], need: 2, pipe: 'failed', state: 'closed', upd: 2900, files: [F('src/pool.ts', 50, 0)] },
    ],
    cfm: [
      { repo: 'cfm-api', iid: 902, title: 'feat: ClassSee adapter spec 1.2 lower-case webhook', src: 'feature/V26-37-classsee', tgt: 'main', author: 'congnt', by: ['thutt'], need: 2, pipe: 'success', upd: 12, files: [F('src/classsee/adapter.ts', 98, 40)], desc: 'Accepts lower-case webhook event names as per ClassSee 1.2.', env: ['CLASSSEE_WEBHOOK_TOKEN'], envMissing: ['PROD'] },
      { repo: 'cfm-web', iid: 455, title: 'fix: timetable print layout', src: 'fix/CFM-301-print', tgt: 'main', author: 'thutt', by: ['congnt', 'khoalv'], need: 2, pipe: 'success', upd: 48, files: [F('src/print.css', 30, 12)], desc: 'A4 landscape now fits a full week.' },
      { repo: 'cfm-admin', iid: 88, title: 'feat: bulk import teachers from CSV', src: 'feature/CFM-280-import', tgt: 'main', author: 'huypq', by: [], need: 2, pipe: 'running', upd: 4, files: [F('src/import/csv.ts', 140, 0)], desc: 'Validates rows before writing; shows a preview.' },
      { repo: 'cfm-payment', iid: 31, title: 'chore: rotate gateway client', src: 'chore/rotate-client', tgt: 'main', author: 'khoalv', by: [], need: 2, pipe: 'failed', upd: 90, files: [F('src/gateway/client.ts', 22, 18)], desc: 'Moves to the v3 SDK.' },
      { repo: 'cfm-api', iid: 899, title: 'fix: N+1 on class roster', src: 'fix/roster-n1', tgt: 'main', author: 'congnt', by: ['khoalv', 'thutt'], need: 2, pipe: 'success', state: 'merged', upd: 800, files: [F('src/roster.repo.ts', 12, 30)] },
    ],
  };
  const STATE = {}; // ws.id → danh sách MR (bản sao có thể đổi)
  const mrs = ws => STATE[ws.id] ||= (SEED[ws.id] || []).map((m, i) => ({ state: 'opened', threads: 0, conflicts: false, draft: false, squash: i % 2 === 0, delSrc: true, ...m, by: [...m.by] }));

  // ── Luật ──
  const mine = m => m.author === ME();
  const approvedByMe = m => m.by.includes(ME());
  const canApprove = m => m.state === 'opened' && !m.draft && !mine(m);
  const needsMe = m => canApprove(m) && !approvedByMe(m);
  // Lý do khoá Merge, theo đúng thứ tự GitLab báo (Jig: GOP_NGAN)
  const mergeBlock = m => {
    if (m.draft) return 'Draft — mark as ready first';
    if (m.conflicts) return 'Has conflicts — rebase on ' + m.tgt;
    if (m.pipe === 'failed') return 'Pipeline failed';
    if (m.pipe === 'running' || m.pipe === 'pending') return 'Pipeline must pass (' + m.pipe + ')';
    if (m.by.length < m.need) return `Needs ${m.need - m.by.length} more approval${m.need - m.by.length > 1 ? 's' : ''}`;
    if (m.threads) return `${m.threads} unresolved thread${m.threads > 1 ? 's' : ''}`;
    return '';
  };
  const mergeable = m => m.state === 'opened' && !mergeBlock(m);
  const PIPE = { success: ['ok', 'passed'], failed: ['err', 'failed'], running: ['run', 'running'], pending: ['', 'pending'] };
  const pipeBadge = m => { const [k, l] = PIPE[m.pipe] || ['', 'none']; return `<span class="badge ${k} gl-pipe">${m.pipe === 'running' ? '<span class="spin"></span>' : `<span class="dot ${k}"></span>`}${l}</span>`; };

  const FILTERS = [
    { id: 'open', label: 'Open', f: m => m.state === 'opened' },
    { id: 'me', label: 'Needs my approval', f: needsMe },
    { id: 'mine', label: 'Mine', f: m => m.state === 'opened' && mine(m) },
    { id: 'merged', label: 'Merged', f: m => m.state === 'merged' },
    { id: 'closed', label: 'Closed', f: m => m.state === 'closed' },
  ];

  let ui = { tab: 'mr', filter: 'open', q: '', sel: new Set() };
  const key = m => m.repo + ' !' + m.iid;
  // Store dùng chung cho màn Waiting (cho.js): cùng mảng MR nên duyệt/merge ở đâu cũng đồng bộ
  JIG.gl = { mrs, key, person, avatar, pipeBadge, needsMe, mergeable, mergeBlock, approvedByMe, ME,
    approve: (ws, keys) => mrs(ws).forEach(m => { if (keys.includes(key(m)) && needsMe(m)) m.by.push(ME()); }),
    merge: (ws, keys) => mrs(ws).forEach(m => { if (keys.includes(key(m)) && mergeable(m)) { m.state = 'merged'; m.upd = 0; } }) };

  JIG.screen('git', {
    render(el, { ws }) {
      ui.sel = new Set();
      el.className = 'gl';
      el.innerHTML = JIG.pageHead({
        brandName: 'gitlab', title: 'GitLab',
        sub: `<span class="gl-group">${icon('folder')}<code>${esc(ws.gitlabGroup)}</code></span>`,
        actions: `<button class="btn ghost" data-act="open-gl">${icon('external')}Open in GitLab</button><button class="btn" data-act="refresh">${icon('refresh')}Refresh</button>`,
      }) + '<div data-tabs></div><div data-body></div>';
      const tabs = JIG.tabs([{ id: 'mr', label: 'Merge requests', icon: icon('merge') }, { id: 'tag', label: 'Tags', icon: icon('box') }], { active: ui.tab, onChange: id => { ui.tab = id; draw(); } });
      el.querySelector('[data-tabs]').append(tabs.el);
      const body = el.querySelector('[data-body]');
      el.querySelector('[data-act=open-gl]').onclick = () => JIG.toast(`Would open <code>gitlab.com/${esc(ws.gitlabGroup)}/-/merge_requests</code> in the browser`, 'info');
      el.querySelector('[data-act=refresh]').onclick = async e => {
        const b = e.currentTarget; b.disabled = true; b.querySelector('svg').classList.add('gl-rot');
        skeleton(body); await JIG.sleep(650); b.disabled = false; b.querySelector('svg').classList.remove('gl-rot'); draw(); JIG.toast('Merge requests read from GitLab just now');
      };
      const draw = () => ui.tab === 'mr' ? drawMr(body, ws) : drawTags(body, ws);
      skeleton(body); setTimeout(draw, 450);
    },
  });

  function skeleton(body) {
    body.innerHTML = `<div class="card gl-card">${Array.from({ length: 6 }, () => `<div class="row gl-row"><span class="skel" style="width:16px;height:16px"></span><div style="display:grid;gap:6px"><span class="skel" style="width:40%"></span><span class="skel" style="width:70%"></span></div><span class="skel" style="width:70px"></span><span class="skel" style="width:60px"></span><span class="skel" style="width:50px"></span><span class="skel" style="width:120px;height:26px"></span></div>`).join('')}</div>`;
  }

  // ── Danh sách MR ──
  function drawMr(body, ws) {
    const all = mrs(ws);
    const counts = Object.fromEntries(FILTERS.map(f => [f.id, all.filter(f.f).length]));
    body.innerHTML = `
      <div class="toolbar">
        <div class="seg gl-filter" role="tablist" aria-label="Filter merge requests"><span class="pill"></span>${FILTERS.map(f => `<button role="tab" data-f="${f.id}" aria-selected="${f.id === ui.filter}">${esc(f.label)}<span class="gl-count" data-count="${f.id}">${counts[f.id]}</span></button>`).join('')}</div>
        <div class="grow"></div>
        <label class="search">${icon('search')}<input class="input" placeholder="Search repo, title, author" value="${esc(ui.q)}" data-q aria-label="Search merge requests"></label>
      </div>
      <div class="card gl-card">
        <div class="row head gl-row"><input type="checkbox" class="check" data-all aria-label="Select all you can act on"><span>Merge request</span><span>Author</span><span>Pipeline</span><span>Approvals</span><span>Updated</span><span class="gl-r">Actions</span></div>
        <div class="list stagger" data-list></div>
      </div>
      <div class="gl-bulk" data-bulk hidden></div>`;
    // Thanh lọc phân đoạn: dùng lại .seg của ui.css, tự đẩy viên pill
    const seg = body.querySelector('.gl-filter');
    const movePill = () => { const on = seg.querySelector('[aria-selected=true]'); const p = seg.querySelector('.pill'); if (on) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
    requestAnimationFrame(movePill); new ResizeObserver(movePill).observe(seg);
    seg.onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; ui.filter = b.dataset.f; ui.sel.clear(); seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b)); movePill(); list(); };
    const q = body.querySelector('[data-q]'); q.oninput = () => { ui.q = q.value; list(); };
    const listEl = body.querySelector('[data-list]');
    const recount = () => FILTERS.forEach(f => { const c = body.querySelector(`[data-count=${f.id}]`); const n = all.filter(f.f).length; if (c.textContent != n) { c.textContent = n; c.classList.remove('gl-bump'); void c.offsetWidth; c.classList.add('gl-bump'); } });
    const visible = () => { const f = FILTERS.find(x => x.id === ui.filter).f; const v = ui.q.trim().toLowerCase(); return all.filter(f).filter(m => !v || [m.repo, m.title, m.src, m.tgt, person(m.author).name, '!' + m.iid].join(' ').toLowerCase().includes(v)); };
    const selectable = m => needsMe(m) || mergeable(m);

    function list() {
      const ds = visible().sort((a, b) => a.upd - b.upd);
      if (!ds.length) {
        const empty = { me: ['check', 'Nothing waits for your approval', 'You are all caught up.'], mine: ['user', 'You have no open merge requests', ''], merged: ['merge', 'No merged merge requests yet', ''], closed: ['close', 'No closed merge requests', ''] }[ui.filter] || ['merge', ui.q ? 'No merge request matches' : 'No open merge requests', ui.q ? 'Try another word.' : 'in ' + ws.gitlabGroup];
        listEl.innerHTML = `<div class="empty">${icon(empty[0])}<b>${esc(empty[1])}</b><span>${esc(empty[2])}</span>${ui.q ? '<button class="btn sm" data-clear>Clear search</button>' : ''}</div>`;
        const c = listEl.querySelector('[data-clear]'); if (c) c.onclick = () => { ui.q = ''; q.value = ''; list(); };
      } else listEl.innerHTML = ds.map((m, i) => rowHtml(m, i)).join('');
      bulk();
    }
    function rowHtml(m, i) {
      const block = mergeBlock(m), open = m.state === 'opened', k = key(m);
      const ap = m.by.length >= m.need ? 'ok' : '';
      const approveBtn = !open ? '' : m.draft ? '<span class="badge">Draft</span>' : mine(m) ? '<span class="badge info" data-tip="GitLab does not let you approve your own merge request">Yours</span>'
        : approvedByMe(m) ? `<button class="btn sm gl-approved" data-act="unapprove" data-tip="Click to remove your approval">${icon('check')}<span>Approved</span></button>`
          : `<button class="btn sm ok" data-act="approve">${icon('check')}Approve</button>`;
      const mergeBtn = !open ? '' : `<span ${block ? `data-tip="${esc(block)}"` : ''}><button class="btn sm primary" data-act="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span>`;
      const closeBtn = !open ? '' : `<button class="btn sm ghost icon gl-close" data-act="close" data-tip="Close merge request" aria-label="Close ${esc(k)}">${icon('close')}</button>`;
      const stateBadge = m.state === 'merged' ? '<span class="badge run">Merged</span>' : m.state === 'closed' ? '<span class="badge err">Closed</span>' : '';
      const flags = [m.draft ? '<span class="badge">Draft</span>' : '', m.conflicts ? `<span class="badge err">${icon('alert')}Conflicts</span>` : '', m.threads ? `<span class="badge warn">${m.threads} threads</span>` : '', m.envMissing ? `<span class="badge warn" data-tip="Jig check: new env variables missing in ${esc(m.envMissing.join(', '))}">${icon('key')}env</span>` : ''].join('');
      return `<div class="row gl-row ${ui.sel.has(k) ? 'sel' : ''}" data-k="${esc(k)}" style="--i:${i}" tabindex="0">
        ${selectable(m) ? `<input type="checkbox" class="check" data-pick ${ui.sel.has(k) ? 'checked' : ''} aria-label="Select ${esc(k)}">` : '<span></span>'}
        <div class="gl-main"><div class="gl-line1"><span class="gl-repo">${esc(m.repo)}</span><span class="gl-iid">!${m.iid}</span>${flags}${stateBadge}</div>
          <div class="gl-title" title="${esc(m.title)}">${esc(m.title)}</div>
          <div class="gl-branch"><code>${esc(m.src)}</code>${icon('right')}<code>${esc(m.tgt)}</code></div></div>
        <div class="gl-author">${avatar(m.author)}<span title="${esc(person(m.author).name)}">${esc(person(m.author).name)}</span></div>
        <div>${pipeBadge(m)}</div>
        <div class="gl-appr ${ap}" data-appr><span class="gl-bars">${Array.from({ length: Math.max(m.need, m.by.length) }, (_, j) => `<i class="${j < m.by.length ? 'on' : ''}"></i>`).join('')}</span><span class="gl-num">${m.by.length}/${m.need}</span><span class="gl-stack">${m.by.slice(0, 3).map(h => avatar(h, 18)).join('')}</span></div>
        <div class="faint gl-upd">${JIG.ago(m.upd)}</div>
        <div class="gl-acts">${approveBtn}${mergeBtn}${closeBtn}</div>
      </div>`;
    }
    function bulk() {
      const bar = body.querySelector('[data-bulk]');
      const ds = visible().filter(m => ui.sel.has(key(m)));
      const ap = ds.filter(needsMe), mg = ds.filter(mergeable);
      const allBox = body.querySelector('[data-all]'), sel = visible().filter(selectable);
      allBox.checked = sel.length > 0 && sel.every(m => ui.sel.has(key(m))); allBox.indeterminate = !allBox.checked && sel.some(m => ui.sel.has(key(m))); allBox.disabled = !sel.length;
      if (!ds.length) { if (!bar.hidden) { bar.classList.add('out'); setTimeout(() => { bar.hidden = true; bar.classList.remove('out'); }, 180); } return; }
      bar.hidden = false;
      bar.innerHTML = `<span class="gl-bulk-n">${ds.length}</span><span>selected</span><span class="faint">·</span><span class="faint">${ap.length} to approve · ${mg.length} ready to merge</span><div class="grow"></div>
        <button class="btn ghost sm" data-b="clear">Clear</button>
        <button class="btn ok sm" data-b="approve" ${ap.length ? '' : 'disabled'}>${icon('check')}Approve ${ap.length}</button>
        <button class="btn primary sm" data-b="merge" ${mg.length ? '' : 'disabled'}>${icon('merge')}Merge ${mg.length}</button>
        <span class="kbd">⌘↵</span>`;
      bar.querySelector('[data-b=clear]').onclick = () => { ui.sel.clear(); list(); };
      bar.querySelector('[data-b=approve]').onclick = () => approveMany(ap);
      bar.querySelector('[data-b=merge]').onclick = () => mergeFlow(mg);
    }

    // Hành động
    async function approve(m, row, on = true) {
      const b = row?.querySelector('[data-act=approve],[data-act=unapprove]');
      if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>' + (on ? 'Approving' : 'Removing'); }
      await JIG.sleep(550);
      if (on) { if (!approvedByMe(m)) m.by.push(ME()); } else m.by = m.by.filter(h => h !== ME());
      m.upd = 0;
      const leaves = ui.filter === 'me' && on;
      ui.sel.delete(key(m));
      if (row && leaves) await leave(row);
      if (row && !leaves) { const nr = rowFromHtml(rowHtml(m, 0)); nr.style.animation = 'none'; row.replaceWith(nr); nr.querySelector('[data-appr]').classList.add('gl-pop'); if (mergeable(m)) nr.querySelector('[data-act=merge]').parentElement.classList.add('gl-ready'); }
      recount(); if (leaves) list(); else bulk();
      JIG.toast(on ? `Approved <b>${esc(key(m))}</b> · ${m.by.length} of ${m.need}${mergeable(m) ? ' · ready to merge' : ''}. Approving does not merge.` : `Removed your approval from <b>${esc(key(m))}</b>`, on ? 'ok' : 'info');
    }
    async function approveMany(ds) {
      const ok = await JIG.confirm({ title: `Approve ${ds.length} merge request${ds.length > 1 ? 's' : ''}`, body: `<p>GitLab records the approval under your account. Approving does not merge.</p><ul class="gl-ul">${ds.map(m => `<li><b>${esc(key(m))}</b> ${esc(m.title)}</li>`).join('')}</ul>`, confirm: `Approve ${ds.length}` });
      if (!ok) return;
      for (const m of ds) { const row = listEl.querySelector(`[data-k="${CSS.escape(key(m))}"]`); await approve(m, row, true); }
    }
    async function mergeFlow(ds) {
      const one = ds.length === 1, m = ds[0];
      const tgts = [...new Set(ds.map(x => x.tgt))].sort().join(', ');
      const v = await JIG.modal({
        title: one ? `Merge ${esc(key(m))}` : `Merge ${ds.length} merge requests`, width: 560,
        body: `${one ? `<p class="gl-mtitle">${esc(m.title)}</p><div class="gl-branch gl-branch-lg"><code>${esc(m.src)}</code>${icon('right')}<code>${esc(m.tgt)}</code></div>` : `<ol class="gl-ul">${ds.map(x => `<li><b>${esc(key(x))}</b> <code>${esc(x.src)}</code> → <code>${esc(x.tgt)}</code></li>`).join('')}</ol><p>Merged one at a time in this order. Jig stops at the first one that fails.</p>`}
          <div class="gl-opts">
            <label class="gl-opt"><input type="checkbox" class="switch" data-o="squash" ${one && m.squash ? 'checked' : ''}><span><b>Squash commits</b><small>One commit on ${esc(tgts)}</small></span></label>
            <label class="gl-opt"><input type="checkbox" class="switch" data-o="del" ${one ? (m.delSrc ? 'checked' : '') : 'checked'}><span><b>Delete source branch</b><small>After the merge succeeds</small></span></label>
          </div>
          <div class="field" style="margin-top:14px"><label>Type <code>${esc(tgts)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false" placeholder="${esc(tgts)}"></div>
          <p class="faint" style="margin:10px 0 0;font-size:var(--fs-xs)">Jig reads each merge request again before sending. A merge cannot be undone.</p>`,
        actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: one ? 'Merge' : `Merge ${ds.length}`, kind: 'primary', value: 'go' }],
        // Nút Merge trả về lựa chọn squash/xoá nhánh qua done() (chạy trước handler chung của modal)
        onMount(md, done) {
          const b = md.querySelector('.modal-foot .btn:last-child'), g = md.querySelector('[data-gate]'); b.disabled = true;
          const opts = () => ({ squash: md.querySelector('[data-o=squash]').checked, del: md.querySelector('[data-o=del]').checked });
          g.oninput = () => { b.disabled = g.value.trim() !== tgts; }; setTimeout(() => g.focus(), 50);
          g.onkeydown = e => { if (e.key === 'Enter' && !b.disabled) done(opts()); };
          b.addEventListener('click', () => { if (!b.disabled) done(opts()); });
        },
      });
      if (!v || typeof v !== 'object') return;
      const o = v;
      for (const x of ds) {
        const row = listEl.querySelector(`[data-k="${CSS.escape(key(x))}"]`);
        if (row) { row.classList.add('gl-busy'); const b = row.querySelector('[data-act=merge]'); if (b) b.innerHTML = '<span class="spin"></span>Merging'; }
        await JIG.sleep(900);
        x.state = 'merged'; x.upd = 0; x.squash = o.squash; x.delSrc = o.del; ui.sel.delete(key(x));
        if (row) await leave(row, 'merged');
        recount();
        JIG.toast(`Merged <b>${esc(key(x))}</b> into <code>${esc(x.tgt)}</code>${o.squash ? ' · squashed' : ''}${o.del ? ' · source branch deleted' : ''}`, 'ok');
      }
      list();
    }
    async function closeMr(m, row) {
      const ok = await JIG.confirm({ title: `Close ${esc(key(m))}?`, danger: true, confirm: 'Close merge request', body: `<p><b>${esc(m.title)}</b></p><p>The merge request is closed on GitLab, not merged. The branch <code>${esc(m.src)}</code> stays. Anyone can reopen it on GitLab.</p>` });
      if (!ok) return;
      if (row) { row.classList.add('gl-busy'); await JIG.sleep(450); }
      m.state = 'closed'; m.upd = 0; ui.sel.delete(key(m));
      if (row) await leave(row, 'closed');
      recount(); list();
      JIG.toast(`Closed <b>${esc(key(m))}</b>`, 'info');
    }
    // Hàng rời danh sách: trượt phải + mờ + gập chiều cao
    function leave(row, kind = '') { return new Promise(r => { row.style.setProperty('--h', row.offsetHeight + 'px'); row.classList.add('gl-leave'); if (kind) row.classList.add('gl-leave-' + kind); setTimeout(() => { row.remove(); r(); }, 460); }); }
    const rowFromHtml = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
    const find = k => all.find(m => key(m) === k);

    listEl.onclick = e => {
      const row = e.target.closest('[data-k]'); if (!row) return; const m = find(row.dataset.k);
      if (e.target.closest('[data-pick]')) { e.target.checked ? ui.sel.add(key(m)) : ui.sel.delete(key(m)); row.classList.toggle('sel', e.target.checked); bulk(); return; }
      const a = e.target.closest('[data-act]');
      if (a) { if (a.disabled) return; ({ approve: () => approve(m, row, true), unapprove: () => approve(m, row, false), merge: () => mergeFlow([m]), close: () => closeMr(m, row) })[a.dataset.act](); return; }
      if (e.target.closest('[data-tip]') && e.target.closest('.gl-acts')) return;
      openDrawer(m, { approve: on => approve(m, listEl.querySelector(`[data-k="${CSS.escape(key(m))}"]`), on), merge: () => mergeFlow([m]), close: () => closeMr(m, listEl.querySelector(`[data-k="${CSS.escape(key(m))}"]`)) });
    };
    listEl.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('[data-k]')) e.target.click(); };
    body.querySelector('[data-all]').onchange = e => { visible().filter(selectable).forEach(m => e.target.checked ? ui.sel.add(key(m)) : ui.sel.delete(key(m))); list(); };
    // ⌘↵ duyệt các MR đã chọn (giữ phím tắt Jig 1.22)
    const onKey = e => { if (!document.body.contains(body)) return removeEventListener('keydown', onKey); if (e.metaKey && e.key === 'Enter' && !document.querySelector('.backdrop')) { const ap = visible().filter(m => ui.sel.has(key(m)) && needsMe(m)); if (ap.length) { e.preventDefault(); approveMany(ap); } } };
    addEventListener('keydown', onKey);
    list();
  }

  // ── Ngăn kéo chi tiết MR ──
  function openDrawer(m, act) {
    const open = m.state === 'opened', block = mergeBlock(m);
    const tot = m.files.reduce((a, f) => ({ add: a.add + f.add, del: a.del + f.del }), { add: 0, del: 0 });
    const d = JIG.drawer({
      title: `${esc(m.repo)} <span class="gl-iid">!${m.iid}</span>`, width: 720,
      sub: `<code>${esc(m.src)}</code> → <code>${esc(m.tgt)}</code> · opened by ${esc(person(m.author).name)} · updated ${JIG.ago(m.upd)}`,
      actions: open ? `${canApprove(m) ? `<button class="btn sm ${approvedByMe(m) ? 'gl-approved' : 'ok'}" data-d="approve">${icon('check')}${approvedByMe(m) ? 'Unapprove' : 'Approve'}</button>` : ''}<span ${block ? `data-tip="${esc(block)}"` : ''}><button class="btn sm primary" data-d="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span><button class="btn sm danger" data-d="close">${icon('close')}Close</button>` : '',
    });
    const stages = ['build', 'test', 'sonar', 'image'].map((s, i) => { const st = m.pipe === 'success' ? 'ok' : m.pipe === 'failed' ? (i === 1 ? 'err' : i < 1 ? 'ok' : '') : m.pipe === 'running' ? (i < 1 ? 'ok' : i === 1 ? 'run' : '') : ''; return `<div class="gl-stage ${st}"><span class="dot ${st}"></span>${s}</div>`; }).join('<span class="gl-stage-line"></span>');
    const maxL = Math.max(...m.files.map(f => f.add + f.del), 1);
    d.el.innerHTML = `
      <h3 class="gl-dtitle">${esc(m.title)}</h3>
      <div class="gl-dmeta">${pipeBadge(m)}<span class="badge ${m.by.length >= m.need ? 'ok' : ''}">${m.by.length} of ${m.need} approvals</span>${m.conflicts ? '<span class="badge err">Conflicts</span>' : ''}${m.threads ? `<span class="badge warn">${m.threads} unresolved threads</span>` : ''}${block && open ? `<span class="faint">· Merge blocked: ${esc(block)}</span>` : ''}</div>
      <div class="card card-pad gl-sec"><div class="gl-stages">${stages}</div></div>
      ${m.env ? `<div class="callout ${m.envMissing ? '' : 'info'} gl-sec">${icon('key')}<div><b>Jig check · new env variables</b><div>This merge request reads ${m.env.map(v => `<code>${esc(v)}</code>`).join(', ')} that ${esc(m.tgt)} does not.${m.envMissing ? ` Missing in <b>${esc(m.envMissing.join(', '))}</b> — add it in Secrets before deploying.` : ' Every environment has it.'}</div></div></div>` : ''}
      <div class="gl-sec"><div class="gl-h">Description</div><p class="muted" style="margin:0">${esc(m.desc || 'No description.')}</p></div>
      <div class="gl-sec"><div class="gl-h">Approved by</div>${m.by.length ? `<div class="gl-people">${m.by.map(h => `<span class="gl-person">${avatar(h, 22)}${esc(person(h).name)}</span>`).join('')}</div>` : '<span class="faint">Nobody yet</span>'}</div>
      <div class="gl-sec"><div class="gl-h">Changes <span class="faint">${m.files.length} files</span><span class="gl-add">+${tot.add}</span><span class="gl-del">−${tot.del}</span></div>
        <div class="card stagger">${m.files.map((f, i) => `<div class="row gl-file" style="--i:${i}"><code title="${esc(f.path)}">${esc(f.path)}</code><span class="gl-add">+${f.add}</span><span class="gl-del">−${f.del}</span><span class="gl-diffbar"><i class="a" style="width:${(f.add / maxL) * 100}%"></i><i class="d" style="width:${(f.del / maxL) * 100}%"></i></span></div>`).join('')}</div></div>`;
    const r = d.root;
    r.querySelector('[data-d=approve]')?.addEventListener('click', () => { d.close(); act.approve(!approvedByMe(m)); });
    r.querySelector('[data-d=merge]')?.addEventListener('click', () => { d.close(); act.merge(); });
    r.querySelector('[data-d=close]')?.addEventListener('click', () => { d.close(); act.close(); });
  }

  // ── Tags: giữ khả năng của Jig 1.22 (lập danh sách tag theo repo, gõ TAG để tạo) ──
  function drawTags(body, ws) {
    const repos = ws.id === 'eduai' ? window.MOCK.services.map(s => s.name) : ['cfm-api', 'cfm-web', 'cfm-admin', 'cfm-payment', 'cfm-classsee-adapter'];
    body.innerHTML = `<div class="gl-tags">
      <div class="card card-pad gl-tagform">
        <div class="field"><label>Version</label><input class="input" data-ver placeholder="auto" spellcheck="false"><small>Leave empty to compute per repo from the latest release tag.</small></div>
        <div class="gl-h" style="margin-top:16px">Repos <span class="faint" data-n></span><button class="btn ghost sm" data-allr style="margin-left:auto">Select all</button></div>
        <div class="gl-repos">${repos.map(r => `<label class="gl-repo-opt"><input type="checkbox" class="check" value="${esc(r)}"><span>${esc(r)}</span></label>`).join('')}</div>
        <small class="faint">Uses the commit of the latest SIT build.</small>
        <button class="btn primary" data-plan style="margin-top:14px;width:100%">${icon('box')}Build tag list</button>
      </div>
      <div class="card gl-tagout" data-out><div class="empty">${icon('box')}<b>The tag list appears here</b><span>Nothing is created on GitLab until you confirm.</span></div></div></div>`;
    const boxes = [...body.querySelectorAll('.gl-repos input')], n = body.querySelector('[data-n]');
    const cnt = () => n.textContent = boxes.filter(b => b.checked).length + ' of ' + boxes.length; cnt();
    boxes.forEach(b => b.onchange = cnt);
    body.querySelector('[data-allr]').onclick = () => { const all = boxes.every(b => b.checked); boxes.forEach(b => b.checked = !all); cnt(); };
    body.querySelector('[data-plan]').onclick = async e => {
      const pick = boxes.filter(b => b.checked).map(b => b.value), out = body.querySelector('[data-out]');
      if (!pick.length) { JIG.toast('Select at least one repo', 'warn'); return; }
      const btn = e.currentTarget; btn.disabled = true; out.innerHTML = `<div class="card-pad" style="display:grid;gap:10px">${pick.map(() => '<span class="skel" style="height:18px"></span>').join('')}</div>`;
      await JIG.sleep(700); btn.disabled = false;
      const ver = body.querySelector('[data-ver]').value.trim();
      const plan = pick.map(r => { const i = repos.indexOf(r); const t = window.MOCK.tag(i, 'SIT'); return { r, tag: ver || t.split('-')[0].replace(/\d+$/, d => +d + 1), sha: t.split('-')[1], warn: i % 6 === 4 ? 'SIT build is older than develop' : '' }; });
      out.innerHTML = `<div class="card-head"><h3>Tags to create</h3><span class="badge info">${plan.length}</span>${plan.some(p => p.warn) ? `<span class="badge warn">${plan.filter(p => p.warn).length} warnings</span>` : ''}</div>
        <div class="list stagger">${plan.map((p, i) => `<div class="row gl-tagrow" style="--i:${i}" data-r="${esc(p.r)}"><span>${esc(p.r)}</span><span class="tag">${esc(p.tag)}</span><code class="faint">${esc(p.sha)}</code><span class="${p.warn ? 'gl-warn' : 'faint'}">${p.warn ? icon('alert') + esc(p.warn) : '—'}</span></div>`).join('')}</div>
        <div class="card-pad gl-tagfoot"><span class="faint">Tags cannot be changed once created, and Jig does not delete tags.</span><button class="btn primary" data-go>Create ${plan.length} tags</button></div>`;
      out.querySelector('[data-go]').onclick = async () => {
        if (!await JIG.confirm({ title: `Create ${plan.length} tags on GitLab`, body: '<p>Tags cannot be changed or deleted from Jig.</p>', confirm: 'Create tags', typeToConfirm: 'TAG' })) return;
        for (const p of plan) { const row = out.querySelector(`[data-r="${CSS.escape(p.r)}"]`); row.lastElementChild.innerHTML = '<span class="spin"></span>'; await JIG.sleep(220); row.lastElementChild.innerHTML = `<span class="badge ok">${icon('check')}Created</span>`; row.classList.add('flash'); }
        out.querySelector('[data-go]').remove(); JIG.toast(`Created ${plan.length} tags`);
      };
    };
  }
})();

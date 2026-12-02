// Màn Waiting on me: đúng 2 tab — GitLab (MR cần tôi approve) và Jenkins (build chờ approve của MỘT env có Approval: UAT, PREPROD, PROD; đọc lại mỗi 30 s).
// Dữ liệu dùng chung với màn GitLab (JIG.gl, git.js) và Jenkins (JIG.jk, jenkins.js); hai file đó nạp SAU file này nên chỉ gọi lúc render/sự kiện.
(() => {
  const { esc, icon, brand } = JIG;
  const wsOf = id => window.MOCK.workspaces.find(w => w.id === id) || window.MOCK.workspaces[0];
  const glNeed = ws => JIG.gl ? JIG.gl.mrs(ws).filter(JIG.gl.needsMe) : [];

  // Số trên rail = MR cần tôi approve + build chờ approve (app.js đọc lúc dựng rail)
  JIG.waitingCount = id => { const ws = wsOf(id); return glNeed(ws).length + (JIG.jk ? shownAll(ws).length : 0); }; // Jenkins: theo lần đọc 30 s gần nhất, khớp số trên tab
  const updRail = () => {
    const a = document.querySelector('.rail-item[data-id=cho]'); if (!a) return;
    const n = JIG.waitingCount(JIG.workspace); let c = a.querySelector('.count');
    if (!n) return c && c.remove();
    if (!c) { c = document.createElement('span'); c.className = 'count'; a.append(c); }
    if (c.textContent !== String(n)) { c.textContent = n; c.classList.remove('ch-bump'); void c.offsetWidth; c.classList.add('ch-bump'); }
  };
  addEventListener('hashchange', () => setTimeout(updRail));
  addEventListener('click', () => setTimeout(updRail)); // duyệt/merge ở màn GitLab không phát sự kiện: đọc lại sau mỗi cú bấm (rẻ)


  // Chọn theo workspace. Build mới vào hàng chờ thì mặc định được tích.
  const SEL = {};
  const selOf = ws => SEL[ws.id] ||= { jk: new Set(), seen: new Set(), gl: new Set(), stay: new Set() };
  // Ảnh chụp lần đọc Jenkins gần nhất (30 s/lần): env → id build đang chờ. Danh sách chỉ đổi khi đọc lại.
  const SNAP = {};
  const take = ws => {
    const s = selOf(ws), m = {};
    JIG.jk.approvalEnvs(ws).forEach(e => { m[e] = JIG.jk.pending(ws, e).sort((a, b) => a.since - b.since).map(j => j.id); m[e].forEach(id => { if (!s.seen.has(id)) { s.seen.add(id); s.jk.add(id); } }); });
    return (SNAP[ws.id] = m);
  };
  // Build trong ảnh chụp mà vẫn còn chờ (tôi vừa duyệt thì rời ngay, không đợi lần đọc sau)
  const shown = (ws, env) => ((SNAP[ws.id] || take(ws))[env] || []).map(id => JIG.jk.byId(ws, id)).filter(j => j && j.status === 'waiting');
  const shownAll = ws => JIG.jk.approvalEnvs(ws).flatMap(e => shown(ws, e));

  const ago = m => JIG.ago(m);
  let cur = null;
  addEventListener('jig:jk', () => updRail());

  function render(host, { ws }) {
    take(ws);
    const st = selOf(ws), envs = JIG.jk.approvalEnvs(ws);
    const sub = JIG.sub();
    const tab = ['gitlab', 'jenkins'].includes(sub) ? sub : JIG.store.get('cho-tab', 'jenkins');
    host.className = 'ch';
    host.innerHTML = JIG.pageHead({
      iconName: 'hourglass', title: 'Waiting on me', sub: `Approvals in ${esc(ws.name)} that need you — act right here.`,
      actions: `<button class="btn" data-refresh>${icon('refresh')}Refresh</button>`,
    }) + '<div data-tabs></div><div data-body></div>';
    const body = host.querySelector('[data-body]');
    let env = JIG.store.get('cho-env-' + ws.id, null);
    if (!envs.includes(env)) env = envs.find(e => shown(ws, e).length) || envs[0];
    const C = cur = { el: host, ws, tab, fresh: new Set(), gone: new Map() };
    const tabs = JIG.tabs([{ id: 'gitlab', label: 'GitLab', icon: brand('gitlab', 16) }, { id: 'jenkins', label: 'Jenkins', icon: brand('jenkins', 16) }], {
      active: tab, onChange: id => { C.tab = id; JIG.store.set('cho-tab', id); history.replaceState(null, '', '#cho/' + id); draw(true); },
    });
    tabs.el.querySelectorAll('button').forEach(b => b.insertAdjacentHTML('beforeend', `<span class="ch-n" data-n="${b.dataset.id}"></span>`));
    host.querySelector('[data-tabs]').append(tabs.el);
    if (sub !== tab) history.replaceState(null, '', '#cho/' + tab);

    const bump = (s, n) => { if (s && s.textContent !== String(n)) { s.textContent = n; s.classList.toggle('zero', !n); s.classList.remove('ch-bump'); void s.offsetWidth; s.classList.add('ch-bump'); } };
    C.counts = () => {
      bump(host.querySelector('[data-n=gitlab]'), glNeed(ws).length);
      bump(host.querySelector('[data-n=jenkins]'), shownAll(ws).length);
      envs.forEach(e => bump(host.querySelector(`[data-envn="${e}"]`), shown(ws, e).length));
      updRail();
    };
    // Viền đỏ cả app khi đang làm việc với PROD ở tab Jenkins
    const prodFrame = () => document.body.classList.toggle('prod', C.tab === 'jenkins' ? env === 'PROD' : JIG.env === 'PROD');
    const draw = C.draw = anim => { C.tab === 'jenkins' ? drawJk(anim) : drawGl(anim); C.counts(); prodFrame(); };

    // Đọc lại build chờ duyệt mỗi 30 s (tạm dừng khi hộp xác nhận mở). Giữ lựa chọn; build mới tích sẵn; build người khác đã xử lý rời kèm ghi chú.
    async function refreshJk() {
      const before = shown(ws, env).map(j => j.id), others = window.MOCK.people.filter(p => p.handle !== window.MOCK.me.handle);
      // Mô phỏng: thỉnh thoảng một đồng nghiệp đã duyệt/từ chối một build đang hiện
      if (before.length >= 2 && Math.random() < .45) {
        const id = before[Math.floor(Math.random() * before.length)], who = others[Math.floor(Math.random() * others.length)], rej = Math.random() < .25;
        rej ? JIG.jk.reject(ws, [id], '', who) : JIG.jk.approve(ws, [id]);
        C.gone.set(id, `${rej ? 'Rejected' : 'Approved'} by ${who.name}`); st.jk.delete(id);
      }
      for (const [id] of C.gone) if (!before.includes(id)) C.gone.delete(id);
      const goneRows = [...C.gone].map(([id, txt]) => { const r = body.querySelector(`.ch-jrow[data-id="${id}"]`); if (r) { r.classList.add('ch-gone'); const c = r.querySelector('[data-c]'); c.checked = false; c.disabled = true; r.querySelector('.ch-act').innerHTML = `<span class="badge ${txt.startsWith('Rej') ? 'err' : 'ok'} ch-gnote">${esc(txt)}</span>`; } return r; }).filter(Boolean);
      const goneJobs = [...C.gone.keys()].map(id => JIG.jk.byId(ws, id));
      take(ws);
      const now = shown(ws, env).map(j => j.id);
      C.fresh = new Set(now.filter(id => !before.includes(id)));
      if (C.tab === 'jenkins' && goneRows.length) { await JIG.sleep(1500); await leave(goneRows); }
      C.gone.clear();
      if (!host.isConnected) return;
      if (C.tab === 'jenkins') drawList(false); C.counts(); prodFrame();
      goneJobs.forEach(j => JIG.toast(`${esc(j.svc)} <span class="mono">#${j.id}</span> was ${j.status === 'rejected' ? 'rejected' : 'approved'} by someone else`, 'info'));
      if (C.fresh.size) JIG.toast(`${C.fresh.size} new build${C.fresh.size > 1 ? 's' : ''} waiting on ${env} — selected for you`, 'warn');
    }
    const poll = JIG.jk.poller(host, 30, refreshJk);

    host.querySelector('[data-refresh]').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spin"></span>Reading…';
      await poll.now(); if (!host.isConnected) return;
      b.disabled = false; b.innerHTML = icon('refresh') + 'Refresh';
      if (C.tab === 'gitlab') drawGl(false);
      JIG.toast('Read GitLab and Jenkins just now');
    };
    const skel = () => `<div class="card">${Array.from({ length: 4 }, () => '<div class="row" style="grid-template-columns:20px 1fr 220px 120px 140px"><span class="skel" style="width:16px;height:16px"></span><div style="display:grid;gap:6px"><span class="skel" style="width:40%"></span><span class="skel" style="width:65%"></span></div><span class="skel"></span><span class="skel"></span><span class="skel"></span></div>').join('')}</div>`;

    // Hàng rời danh sách: thu chiều cao rồi vẽ lại
    const leave = rows => new Promise(r => { rows.forEach(x => { x.style.setProperty('--h', x.offsetHeight + 'px'); x.classList.add('ch-leave'); }); setTimeout(r, rows.length ? 420 : 0); });

    // ── Tab Jenkins: chọn một env có Approval (UAT, PREPROD, PROD) rồi làm việc với env đó ──
    function drawJk(anim) {
      body.innerHTML = `<div class="ch-jtop">
          <div class="seg ch-envseg" role="tablist" aria-label="Approval environment"><span class="pill"></span>${envs.map(e => { const n = shown(ws, e).length; return `<button role="tab" data-env="${e}" aria-selected="${e === env}"><span class="env-dot" style="--c:${JIG.ENV_C[e]}"></span>${e}<span class="ch-n ${n ? '' : 'zero'}" data-envn="${e}">${n}</span></button>`; }).join('')}</div>
          <span class="faint ch-hint">Only ${envs.join(', ')} have an Approval step</span><div class="grow"></div>${JIG.jk.liveChip('Jig reads builds awaiting approval every 30 s')}</div>
        <div data-jlist></div>`;
      const seg = body.querySelector('.ch-envseg');
      const movePill = () => { const on = seg.querySelector('[aria-selected=true]'), p = seg.querySelector('.pill'); if (on) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
      requestAnimationFrame(movePill);
      seg.onclick = e => {
        const b = e.target.closest('[data-env]'); if (!b || b.dataset.env === env) return;
        env = b.dataset.env; JIG.store.set('cho-env-' + ws.id, env);
        seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b)); movePill(); prodFrame(); drawList(true);
      };
      drawList(anim);
    }
    function drawList(anim) {
      const box = body.querySelector('[data-jlist]'); if (!box) return;
      const all = shown(ws, env), sel = all.filter(j => st.jk.has(j.id)), high = JIG.jk.HIGH.has(env);
      if (!all.length) {
        const other = envs.filter(e => e !== env && shown(ws, e).length);
        box.innerHTML = `<div class="card ch-jempty" style="--c:${JIG.ENV_C[env]}"><div class="empty"><span class="ch-okring">${icon('check')}</span><b>No builds waiting for approval on ${env}</b><span>Builds paused at Approval on ${env} show up here. Jig checks again every 30 s.</span>
          ${other.length ? `<div class="btn-group">${other.map(e => `<button class="btn sm" data-goenv="${e}"><span class="env-dot" style="--c:${JIG.ENV_C[e]}"></span>${shown(ws, e).length} waiting on ${e}${icon('right')}</button>`).join('')}</div>` : ''}</div></div>`;
        box.querySelectorAll('[data-goenv]').forEach(b => b.onclick = () => body.querySelector(`.ch-envseg [data-env="${b.dataset.goenv}"]`).click());
        return;
      }
      box.innerHTML = `<div class="ch-bar">
          <input type="checkbox" class="check" data-all aria-label="Select all builds on ${env}">
          <span><b>${sel.length}</b> of ${all.length} selected on <span class="ch-envtag" style="--c:${JIG.ENV_C[env]}">${env}</span></span>
          <span class="faint ch-hint">${high ? `${icon('lock')}type <code>${env}</code> and your code to approve` : 'approved builds continue to Helm Deploy'}</span>
          <div class="grow"></div>
          <button class="btn danger" data-rej ${sel.length ? '' : 'disabled'}>${icon('x')}Reject ${sel.length || ''}</button>
          <button class="btn ok" data-apv ${sel.length ? '' : 'disabled'}>${icon('check')}Approve ${sel.length || ''} on ${env}</button></div>
        <section class="card ch-env ${env === 'PROD' ? 'prod' : ''}" style="--c:${JIG.ENV_C[env]}">
          <div class="${anim ? 'stagger' : ''}">${all.map((j, i) => jkRow(j, i)).join('')}</div></section>`;
      const a = box.querySelector('[data-all]'); a.checked = sel.length === all.length; a.indeterminate = sel.length > 0 && sel.length < all.length;
      a.onchange = () => { all.forEach(j => a.checked ? st.jk.add(j.id) : st.jk.delete(j.id)); drawList(false); };
      box.querySelectorAll('[data-c]').forEach(c => c.onchange = () => { const id = +c.closest('[data-id]').dataset.id; c.checked ? st.jk.add(id) : st.jk.delete(id); drawList(false); });
      box.querySelector('[data-apv]').onclick = () => answer(sel, true);
      box.querySelector('[data-rej]').onclick = () => answer(sel, false);
      box.querySelectorAll('[data-act]').forEach(b => b.onclick = e => { e.preventDefault(); const j = all.find(x => x.id === +b.closest('[data-id]').dataset.id); b.dataset.act === 'log' ? JIG.jk.log(ws, j) : JIG.jk.open(ws, j); });
      C.fresh.clear();
    }
    const jkRow = (j, i) => `<label class="row ch-jrow ${st.jk.has(j.id) ? 'sel' : ''} ${C.fresh.has(j.id) ? 'ch-new' : ''}" style="--i:${i}" data-id="${j.id}">
        <input type="checkbox" class="check" data-c ${st.jk.has(j.id) ? 'checked' : ''} aria-label="Select ${esc(j.svc)} #${j.id}">
        <div class="ch-main"><div class="ch-title">${esc(j.svc)}${C.fresh.has(j.id) ? '<span class="badge warn ch-newb">new</span>' : ''}</div><div class="ch-meta"><span class="tag">${esc(j.tag)}</span><span class="ch-id mono">#${j.id}</span></div></div>
        <div class="ch-pipe">${JIG.jk.stepper(j)}<span class="ch-pnote">Paused at <b>Approval</b> · next: Helm Deploy</span></div>
        <span class="ch-who">${JIG.jk.avatar(j.by)}<span class="muted">${esc(j.by.name)}</span></span>
        <span class="ch-age ${(Date.now() - j.since) / 6e4 >= 60 ? 'warn' : ''}">${icon('clock')}${ago((Date.now() - j.since) / 6e4)}</span>
        <span class="ch-act"><button class="btn ghost icon sm" data-act="log" data-tip="Log" aria-label="Log">${icon('log')}</button><button class="btn ghost icon sm" data-act="open" data-tip="Open in Jenkins" aria-label="Open in Jenkins">${icon('external')}</button></span></label>`;

    async function answer(list, approve) {
      if (!list.length) return;
      const r = await JIG.jk.guard({
        title: `${approve ? 'Approve' : 'Reject'} ${list.length} build${list.length > 1 ? 's' : ''} on ${env}`,
        env, danger: !approve, reason: !approve, confirm: approve ? `Approve ${list.length}` : `Reject ${list.length}`,
        body: `<p>${approve ? 'These builds continue to <b>Helm Deploy</b> on' : 'These builds are aborted at Approval on'} <b>${env}</b>:</p><ul class="ch-ul">${list.map(j => `<li><b>${esc(j.svc)}</b> <span class="tag">${esc(j.tag)}</span> <span class="faint mono">#${j.id}</span></li>`).join('')}</ul>`,
      });
      if (!r) return;
      await leave(list.map(j => body.querySelector(`.ch-jrow[data-id="${j.id}"]`)).filter(Boolean));
      const ids = list.map(j => j.id); ids.forEach(id => st.jk.delete(id));
      approve ? JIG.jk.approve(ws, ids) : JIG.jk.reject(ws, ids, r.reason);
      drawList(false); C.counts();
      JIG.toast(approve ? `Approved ${ids.length} on ${env} — deploying with Helm. <a href="#jenkins">View in Jenkins</a>` : `Rejected ${ids.length} on ${env}`, approve ? 'ok' : 'warn');
    }


    // ── Tab GitLab: MR cần tôi approve (+ MR vừa approve trong phiên, để Merge ngay) ──
    function drawGl(anim) {
      const G = JIG.gl, list = G.mrs(ws).filter(m => m.state === 'opened' && (G.needsMe(m) || st.stay.has(G.key(m)))).sort((a, b) => b.upd - a.upd);
      if (!list.length) { body.innerHTML = empty('gitlab'); return; }
      const can = list.filter(G.needsMe), sel = can.filter(m => st.gl.has(G.key(m)));
      body.innerHTML = `<div class="ch-bar">
          <input type="checkbox" class="check" data-all aria-label="Select all to approve" ${can.length ? '' : 'disabled'}>
          <span>${can.length ? `<b>${sel.length}</b> of ${can.length} selected` : 'All approved — merge the ones that are ready'}</span><span class="faint ch-hint">approving does not merge · ${esc(ws.gitlabGroup)}</span>
          <div class="grow"></div><a class="btn ghost" href="#git">${brand('gitlab', 15)}Open GitLab screen</a>
          <button class="btn ok" data-apv ${sel.length ? '' : 'disabled'}>${icon('check')}Approve ${sel.length || ''} selected</button></div>
        <div class="card"><div class="row head ch-grow"><span></span><span>Merge request</span><span>Author</span><span>Pipeline</span><span>Approvals</span><span>Waiting</span><span class="ch-r">Actions</span></div>
          <div class="${anim ? 'stagger' : ''}">${list.map((m, i) => glRow(m, i)).join('')}</div></div>`;
      const a = body.querySelector('[data-all]'); a.checked = can.length && sel.length === can.length; a.indeterminate = sel.length > 0 && sel.length < can.length;
      a.onchange = () => { can.forEach(m => a.checked ? st.gl.add(G.key(m)) : st.gl.delete(G.key(m))); drawGl(false); };
      body.querySelectorAll('[data-c]').forEach(c => c.onchange = () => { const k = c.closest('[data-k]').dataset.k; c.checked ? st.gl.add(k) : st.gl.delete(k); drawGl(false); });
      body.querySelector('[data-apv]').onclick = async () => {
        const ok = await JIG.confirm({ title: `Approve ${sel.length} merge request${sel.length > 1 ? 's' : ''}`, confirm: `Approve ${sel.length}`, body: `<p>GitLab records the approval under your account. Approving does not merge.</p><ul class="ch-ul">${sel.map(m => `<li><b>${esc(G.key(m))}</b> ${esc(m.title)}</li>`).join('')}</ul>` });
        if (ok) glApprove(sel);
      };
      body.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        const m = list.find(x => G.key(x) === b.closest('[data-k]').dataset.k);
        if (b.dataset.act === 'approve') return glApprove([m]);
        const ok = await JIG.confirm({ title: `Merge ${esc(G.key(m))}`, confirm: 'Merge', body: `<p><b>${esc(m.title)}</b></p><p><code>${esc(m.src)}</code> → <code>${esc(m.tgt)}</code>. A merge cannot be undone.</p>` });
        if (!ok) return;
        await leave([b.closest('[data-k]')]); G.merge(ws, [G.key(m)]); st.stay.delete(G.key(m)); draw(false);
        JIG.toast(`Merged <b>${esc(G.key(m))}</b> into ${esc(m.tgt)}`);
      });
    }
    function glApprove(ms) {
      const G = JIG.gl, keys = ms.map(G.key);
      G.approve(ws, keys); keys.forEach(k => { st.gl.delete(k); st.stay.add(k); C.pop = keys; });
      draw(false); C.pop = null;
      const ready = ms.filter(G.mergeable).length;
      JIG.toast(`Approved ${keys.length} merge request${keys.length > 1 ? 's' : ''}${ready ? ` · ${ready} ready to merge` : ''}`);
    }
    const glRow = (m, i) => {
      const G = JIG.gl, k = G.key(m), need = G.needsMe(m), block = G.mergeBlock(m), done = m.by.length >= m.need;
      return `<label class="row ch-grow ${st.gl.has(k) ? 'sel' : ''} ${C.pop && C.pop.includes(k) ? 'flash' : ''}" style="--i:${i}" data-k="${esc(k)}">
        ${need ? `<input type="checkbox" class="check" data-c ${st.gl.has(k) ? 'checked' : ''} aria-label="Select ${esc(k)}">` : `<span class="ch-done" data-tip="You approved">${icon('check')}</span>`}
        <div class="ch-main"><div class="ch-title" title="${esc(m.title)}">${esc(m.title)}</div><div class="ch-meta"><span class="mono ch-iid">${esc(m.repo)} !${m.iid}</span><span class="mono faint">${esc(m.src)} → ${esc(m.tgt)}</span>${m.threads ? `<span class="ch-warn">${m.threads} thread${m.threads > 1 ? 's' : ''}</span>` : ''}${m.conflicts ? '<span class="ch-warn">conflicts</span>' : ''}</div></div>
        <span class="ch-who">${G.avatar(m.author, 24)}<span class="muted">${esc(G.person(m.author).name.split(' ')[0])}</span></span>
        <span>${G.pipeBadge(m)}</span>
        <span class="ch-appr ${done ? 'ok' : ''}"><b>${m.by.length}</b>/${m.need}<span class="ch-pips">${Array.from({ length: m.need }, (_, x) => `<i class="${x < m.by.length ? 'on' : ''}"></i>`).join('')}</span></span>
        <span class="ch-age ${m.upd >= 120 ? 'warn' : ''}">${icon('clock')}${ago(m.upd)}</span>
        <span class="ch-act">${need ? `<button class="btn sm ok" data-act="approve">${icon('check')}Approve</button>` : '<span class="badge ok">Approved</span>'}
          <span ${block ? `data-tip="${esc(block)}"` : 'data-tip="Ready to merge"'}><button class="btn sm primary" data-act="merge" ${block ? 'disabled' : ''}>${icon('merge')}Merge</button></span>
          <a class="btn ghost icon sm" href="#git" data-tip="Open in GitLab screen" aria-label="Open in GitLab screen">${icon('external')}</a></span></label>`;
    };

    const empty = t => `<div class="card"><div class="empty ch-empty">${brand(t, 36)}<b>Nothing waiting on you in ${t === 'gitlab' ? 'GitLab' : 'Jenkins'}</b><span>${t === 'gitlab' ? 'No merge request needs your approval.' : `No build is paused at Approval in ${ws.envs.join(', ')}.`}</span><a class="btn sm" href="#${t === 'gitlab' ? 'git' : 'jenkins'}">Open ${t === 'gitlab' ? 'GitLab' : 'Jenkins'}</a></div></div>`;

    body.innerHTML = skel();
    setTimeout(() => host.isConnected && draw(true), 420);
  }

  JIG.screen('cho', { render });
})();

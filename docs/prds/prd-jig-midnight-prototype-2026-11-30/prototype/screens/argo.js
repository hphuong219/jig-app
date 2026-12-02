// Màn Argo CD: chọn env → danh sách service của dự án (tag, health, sync, pod) + thao tác trên từng dòng:
// Reload secrets (xoá Secret do ExternalSecret sinh rồi restart từng pod), Delete ReplicaSet (restart pods), Links (svc nội bộ + HTTPRoute), Pod logs.
// Toàn bộ là dữ liệu giả; mọi thao tác mô phỏng bằng setTimeout.
(() => {
  const { esc, icon, brand } = JIG;

  // ── Dữ liệu giả riêng của màn ──
  // Workspace CFM chưa có danh sách repo ở data.js → tự khai ở đây
  const CFM_SERVICES = [
    ['cfm-api', 'boundaries'], ['cfm-booking', 'boundaries'], ['cfm-payment', 'boundaries'], ['cfm-notification', 'boundaries'],
    ['cfm-scheduler', 'boundaries'], ['cfm-web', 'experiences'], ['cfm-admin', 'experiences'],
  ].map(([name, group]) => ({ name, group }));
  const DOMAIN = { eduai: 'eduai.aehtechx.io', cfm: 'classforme.vn' };
  // Ca đặc biệt để demo đủ trạng thái (theo env)
  const FORCE = {
    SIT: { 'eaw-payment': 'Degraded', 'learning-insights': 'OutOfSync', 'file-management': 'Progressing', 'cfm-booking': 'Degraded', 'cfm-admin': 'OutOfSync' },
    PT: { 'eaw-conversation': 'OutOfSync', 'cfm-api': 'Progressing' },
    UAT: { 'lesson-authoring': 'Degraded', 'organization-seats': 'Missing', 'cfm-scheduler': 'OutOfSync' },
    PREPROD: { 'ai-store': 'OutOfSync' },
    PROD: {},
  };
  const NO_ROUTE = new Set(['eaw-notification', 'platform-operations', 'cfm-scheduler']); // chỉ nội bộ, không có HTTPRoute

  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const rid = (s, n) => (hash(s).toString(36) + hash(s + '~').toString(36)).slice(-n);

  function makeApps(ws, env) {
    const list = ws.id === 'cfm' ? CFM_SERVICES : window.MOCK.services;
    const ns = `${ws.smTag}-${env.toLowerCase()}`;
    const host = `${env === 'PROD' ? '' : env.toLowerCase() + '.'}${DOMAIN[ws.id] || 'example.io'}`;
    return list.map((s, i) => {
      const forced = (FORCE[env] || {})[s.name];
      const web = s.group === 'experiences';
      const replicas = s.name.startsWith('bff') ? 3 : web || i % 4 === 1 ? 1 : 2;
      const rs = rid(s.name + env + 'rs', 9);
      const health = forced === 'OutOfSync' ? 'Healthy' : forced || 'Healthy';
      const tag = window.MOCK.tag(i, env);
      const pods = Array.from({ length: health === 'Missing' ? 0 : replicas }, (_, k) => ({
        name: `${s.name}-${rs}-${rid(s.name + env + k, 5)}`,
        status: health === 'Degraded' && k === 0 ? 'CrashLoopBackOff' : health === 'Progressing' && k === replicas - 1 ? 'ContainerCreating' : 'Running',
        ready: !(health === 'Degraded' && k === 0) && !(health === 'Progressing' && k === replicas - 1),
        restarts: health === 'Degraded' && k === 0 ? 14 : (hash(s.name + k) % 3 === 0 ? 1 : 0),
        age: health === 'Progressing' && k === replicas - 1 ? 0.3 : 60 * (2 + hash(s.name + env) % 70),
        node: `ip-10-20-${hash(s.name + k) % 40}-${hash(s.name + env + k) % 250}.ec2.internal`,
      }));
      return {
        name: s.name, group: s.group, ns, tag,
        target: forced === 'OutOfSync' ? tag.replace(/^v(\d+)\.(\d+)\.(\d+)/, (_, a, b, c) => `v${a}.${b}.${+c + 1}`).replace(/-.*/, '-' + hash(s.name + 'git').toString(16).padStart(8, '0').slice(0, 7)) : tag,
        health, sync: health === 'Missing' ? 'OutOfSync' : forced === 'OutOfSync' ? 'OutOfSync' : 'Synced',
        replicas, pods, rs: `${s.name}-${rs}`,
        port: web ? 80 : 3000,
        route: NO_ROUTE.has(s.name) ? null : { name: s.name, host: web ? (s.name === 'workshop-web' || s.name === 'cfm-web' ? host : `${s.name.replace(/-web$/, '')}.${host}`) : `api.${host}`, path: web ? '/' : `/${s.name}/` },
        secret: `${s.name}-env`, es: `${s.name}-external-secret`, aws: `${ws.smTag}/${env.toLowerCase()}/${s.name}`,
        lastSync: 5 + hash(s.name + env + 'sync') % 4000, syncedBy: window.MOCK.people[hash(s.name + env) % window.MOCK.people.length].handle,
        busy: null,
      };
    });
  }

  // Trạng thái giữ theo workspace+env để đổi env qua lại không mất kết quả thao tác
  const cache = {};
  const appsOf = (ws, env) => (cache[ws.id + '/' + env] ||= makeApps(ws, env));

  const HEALTH = {
    Healthy: { dot: 'ok', badge: 'ok' }, Progressing: { dot: 'run', badge: 'run' }, Degraded: { dot: 'err', badge: 'err' },
    Missing: { dot: '', badge: '' }, Suspended: { dot: 'warn', badge: 'warn' },
  };
  const MORE = '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  const readyOf = a => a.pods.filter(p => p.ready).length;
  const attention = a => a.health !== 'Healthy' || a.sync !== 'Synced';

  // ── Popover nhỏ dùng cho menu ⋯ và Links (đề xuất đưa lên app.js: JIG.popover) ──
  let popEl = null;
  function closePop() { if (popEl) { popEl._anchor?.removeAttribute('data-pop'); popEl.remove(); popEl = null; removeEventListener('keydown', popKey, true); } }
  function popKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } }
  function popover(anchor, html, { width = 260, onClick } = {}) {
    closePop();
    const p = popEl = document.createElement('div'); p.className = 'ag-pop'; p.style.width = width + 'px'; p.innerHTML = html; p._anchor = anchor; anchor.setAttribute('data-pop', '');
    document.body.append(p);
    const r = anchor.getBoundingClientRect(), h = p.offsetHeight;
    const left = Math.max(8, Math.min(r.right - width, innerWidth - width - 8));
    const top = r.bottom + 6 + h > innerHeight - 8 ? r.top - h - 6 : r.bottom + 6;
    p.style.left = left + 'px'; p.style.top = top + 'px'; p.dataset.up = top < r.top;
    p.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { onClick && onClick(b.dataset.act, b); if (!b.dataset.keep) closePop(); } });
    setTimeout(() => addEventListener('pointerdown', function out(e) { if (!p.contains(e.target) && !anchor.contains(e.target)) { closePop(); } if (!popEl || popEl !== p) removeEventListener('pointerdown', out); }), 0);
    addEventListener('keydown', popKey, true);
    p.querySelector('button')?.focus({ preventScroll: true });
    return p;
  }

  JIG.screen('argo', {
    render(el, { ws }) {
      const envs = ws.envs;
      if (!envs.includes(JIG.env)) JIG.setEnv(envs[0]);
      const st = { q: '', health: '', group: '', open: new Set() };

      el.innerHTML = JIG.pageHead({
        brandName: 'argo', title: 'Argo CD',
        sub: `Apps of <b>${esc(ws.project)}</b> on each environment. Jig never prunes; every write asks first.`,
        actions: `<span class="ag-token" data-tip="Argo token for ${esc(MOCK.me.handle)} · expires in 6 days"><span class="dot ok"></span>Signed in</span>
          <button class="btn" data-a="refresh">${icon('refresh')}Refresh</button>`,
      }) + `
        <div class="ag-bar"><div data-env></div><span class="ag-read faint" data-read></span></div>
        <div class="ag-sum" data-sum></div>
        <div class="toolbar ag-tools">
          <label class="search"><span class="sr">Search services</span>${icon('search')}<input class="input" data-q placeholder="Search service or tag…  /" autocomplete="off" spellcheck="false"></label>
          <div class="seg ag-grp" data-grp role="group" aria-label="Group"><button data-g="" aria-pressed="true">All</button><button data-g="boundaries" aria-pressed="false">Backend</button><button data-g="experiences" aria-pressed="false">Web</button></div>
          <div class="grow"></div>
          <span class="faint ag-count" data-count></span>
        </div>
        <div class="card ag-card"><div class="row head ag-row"><span></span><span>Service</span><span>Tag</span><span>Health</span><span>Sync</span><span>Pods</span><span>Last sync</span><span class="ag-r">Actions</span></div><div class="list" data-list></div></div>
        <p class="faint ag-foot">${icon('info')} Sync applies what is in Git to the cluster. Reload secrets and Restart write to the cluster and cannot be undone.</p>`;

      const $ = s => el.querySelector(s);
      const list = $('[data-list]');
      const apps = () => appsOf(ws, JIG.env);

      $('[data-env]').append(JIG.envTabs({ envs, onChange: () => load() }));

      // ── Tóm tắt (bấm để lọc) ──
      function drawSum() {
        const a = apps(), n = k => a.filter(k).length;
        const items = [
          ['Healthy', 'ok', n(x => x.health === 'Healthy')], ['Progressing', 'run', n(x => x.health === 'Progressing')],
          ['Degraded', 'err', n(x => x.health === 'Degraded')], ['OutOfSync', 'warn', n(x => x.sync === 'OutOfSync')],
          ...(n(x => x.health === 'Missing') ? [['Missing', '', n(x => x.health === 'Missing')]] : []),
        ];
        $('[data-sum]').innerHTML = items.map(([k, c, v]) => `<button class="ag-stat ${c}" data-h="${k}" aria-pressed="${st.health === k}" ${v ? '' : 'data-zero'}><span class="dot ${c}"></span><b>${v}</b><span>${k}</span></button>`).join('')
          + `<button class="ag-stat all" data-h="" aria-pressed="${!st.health}"><b>${a.length}</b><span>All apps</span></button>`;
      }
      $('[data-sum]').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; st.health = st.health === b.dataset.h ? '' : b.dataset.h; drawSum(); draw(); });

      // ── Danh sách ──
      const visible = () => apps().filter(a =>
        (!st.group || a.group === st.group)
        && (!st.health || (st.health === 'OutOfSync' ? a.sync === 'OutOfSync' : a.health === st.health))
        && (!st.q || (a.name + ' ' + a.tag).toLowerCase().includes(st.q)));

      function rowHtml(a, i) {
        const H = HEALTH[a.health] || HEALTH.Missing, open = st.open.has(a.name), busy = !!a.busy;
        const syncing = a.busy?.kind === 'sync';
        const sync = syncing ? `<span class="badge run"><span class="spin"></span>Syncing</span>`
          : a.sync === 'Synced' ? `<span class="badge ok">${icon('check')}Synced</span>`
            : `<button class="badge warn ag-oos" data-a="why" data-tip="Git wants ${esc(a.target)}">${icon('alert')}OutOfSync</button>`;
        const q = st.q;
        const nm = q ? esc(a.name).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), m => `<mark>${m}</mark>`) : esc(a.name);
        return `<div class="ag-item ${open ? 'open' : ''} ${busy ? 'busy' : ''}" data-app="${esc(a.name)}" style="--i:${i}">
          <div class="row ag-row">
            <button class="btn ghost icon sm ag-exp" data-a="toggle" aria-expanded="${open}" aria-label="Show pods of ${esc(a.name)}">${icon('right')}</button>
            <div class="ag-name"><span class="ag-kind" data-tip="${a.group === 'experiences' ? 'Web experience' : 'Backend boundary'}">${a.group === 'experiences' ? icon('globe') : icon('box')}</span><div><b>${nm}</b><small class="faint mono">${esc(a.ns)}</small></div></div>
            <div><button class="tag ag-tag" data-a="copytag" data-tip="Copy tag">${esc(a.tag)}</button></div>
            <div class="ag-health h-${a.health}"><span class="dot ${H.dot}"></span><span>${a.health}</span>${a.health === 'Degraded' || a.health === 'Missing' ? `<button class="ag-why" data-a="why">Why?</button>` : ''}</div>
            <div>${sync}</div>
            <div class="ag-pods ${readyOf(a) < a.replicas ? 'short' : ''}" data-tip="${readyOf(a)} of ${a.replicas} pods Ready"><span class="mono">${readyOf(a)}/${a.replicas}</span><span class="ag-pip">${a.pods.map(p => `<i class="${p.ready ? 'on' : p.status === 'CrashLoopBackOff' ? 'bad' : 'wait'}"></i>`).join('')}</span></div>
            <div class="faint ag-ago" data-tip="by ${esc(a.syncedBy)}">${JIG.ago(a.lastSync)}</div>
            <div class="ag-acts">
              ${a.sync === 'OutOfSync' && !syncing ? `<button class="btn sm ag-sync" data-a="sync" ${busy ? 'disabled' : ''}>${icon('refresh')}Sync</button>` : ''}
              <button class="btn ghost icon sm" data-a="secret" data-tip="Reload secrets" aria-label="Reload secrets" ${busy || !a.pods.length ? 'disabled' : ''}>${icon('key')}</button>
              <button class="btn ghost icon sm" data-a="restart" data-tip="Restart pods (delete ReplicaSet)" aria-label="Restart pods" ${busy || !a.pods.length ? 'disabled' : ''}>${icon('replay')}</button>
              <button class="btn ghost icon sm" data-a="links" data-tip="Service links" aria-label="Service links">${icon('link')}</button>
              <button class="btn ghost icon sm" data-a="logs" data-tip="Pod logs" aria-label="Pod logs" ${a.pods.length ? '' : 'disabled'}>${icon('log')}</button>
              <button class="btn ghost icon sm" data-a="more" aria-label="More actions" aria-haspopup="menu">${MORE}</button>
            </div>
          </div>
          ${a.busy && a.busy.kind !== 'sync' ? progressHtml(a) : ''}
          ${open ? detailHtml(a) : ''}
        </div>`;
      }

      function progressHtml(a) {
        const b = a.busy, pct = Math.round(b.at / b.steps.length * 100);
        return `<div class="ag-prog ${b.done ? 'done' : ''} ${b.fail ? 'fail' : ''}" role="status">
          <div class="ag-prog-head"><b>${esc(b.title)}</b><span class="faint">${b.done ? 'Finished' : `Step ${Math.min(b.at + 1, b.steps.length)} of ${b.steps.length}`}</span><span class="grow"></span><span class="mono faint">${pct}%</span></div>
          <div class="ag-bar-track"><i style="width:${pct}%"></i></div>
          <ol class="ag-steps">${b.steps.map((s, k) => `<li class="${k < b.at ? 'ok' : k === b.at && !b.done ? 'run' : ''}"><span class="ag-step-ic">${k < b.at ? icon('check') : k === b.at && !b.done ? '<span class="spin"></span>' : ''}</span>${esc(s)}</li>`).join('')}</ol>
        </div>`;
      }

      function detailHtml(a) {
        const rows = a.pods.length ? a.pods.map(p => `<div class="row ag-pod">
            <span class="dot ${p.ready ? 'ok' : p.status === 'CrashLoopBackOff' ? 'err' : 'run'}"></span>
            <span class="mono ag-ell" title="${esc(p.name)}">${esc(p.name)}</span>
            <span class="${p.status === 'Running' ? 'muted' : p.status === 'CrashLoopBackOff' ? 'ag-bad' : 'ag-wait'}">${p.status}</span>
            <span class="mono faint" data-tip="Restarts">${icon('replay')}${p.restarts}</span>
            <span class="faint">${JIG.ago(p.age).replace(' ago', '')}</span>
            <span class="ag-r"><button class="btn ghost sm" data-a="podlog" data-pod="${esc(p.name)}">${icon('log')}Logs</button><button class="btn ghost sm" data-a="delpod" data-pod="${esc(p.name)}" ${a.busy ? 'disabled' : ''}>${icon('trash')}Delete</button></span>
          </div>`).join('') : `<div class="empty">${icon('pod')}No pods for this app right now.</div>`;
        return `<div class="ag-detail">
          <section class="ag-d-pods"><h4>Pods <span class="faint">· ReplicaSet <code>${esc(a.rs)}</code></span></h4><div class="list">${rows}</div></section>
          <section class="ag-d-res"><h4>Resources</h4>
            <dl>
              <dt>Deployment</dt><dd class="mono">${esc(a.name)}</dd>
              <dt>Secret</dt><dd class="mono">${esc(a.secret)}</dd>
              <dt>Made by</dt><dd class="mono" data-tip="ExternalSecret">${esc(a.es)}</dd>
              <dt>AWS secret</dt><dd class="mono ag-ell"><button class="ag-lnk" data-a="aws">${esc(a.aws)}</button></dd>
              <dt>Revision</dt><dd class="mono">${esc(a.tag)}</dd>
              <dt>Synced by</dt><dd>${esc(a.syncedBy)} · ${JIG.ago(a.lastSync)}</dd>
            </dl>
          </section>
        </div>`;
      }

      function draw() {
        const v = visible();
        $('[data-count]').textContent = v.length === apps().length ? `${v.length} apps` : `${v.length} of ${apps().length} apps`;
        list.classList.add('stagger');
        list.innerHTML = v.length ? v.map(rowHtml).join('')
          : `<div class="empty">${icon('search')}<div>${apps().length ? 'No app matches these filters.' : `No Argo apps on ${esc(JIG.env)}.`}</div>${apps().length ? '<button class="btn sm" data-a="clear">Clear filters</button>' : ''}</div>`;
        setTimeout(() => list.classList.remove('stagger'), 700);
      }
      // Vẽ lại một dòng (không chạy lại animation vào hàng)
      function redrawRow(a) {
        const old = list.querySelector(`[data-app="${CSS.escape(a.name)}"]`); if (!old) return;
        const t = document.createElement('div'); t.innerHTML = rowHtml(a, 0); const n = t.firstElementChild; n.style.animation = 'none';
        old.replaceWith(n); drawSum(); return n;
      }

      async function load(fresh) {
        closePop();
        const prod = JIG.env === 'PROD';
        $('[data-read]').innerHTML = `<span class="spin"></span>Reading Argo…`;
        list.innerHTML = Array.from({ length: 7 }, (_, i) => `<div class="row ag-row ag-skel"><span></span><div class="skel" style="width:${50 + (i * 37) % 40}%"></div><div class="skel" style="width:80%"></div><div class="skel" style="width:60%"></div><div class="skel" style="width:55%"></div><div class="skel" style="width:28px"></div><div class="skel" style="width:60%"></div><div class="skel" style="width:70%;margin-left:auto"></div></div>`).join('');
        $('[data-sum]').innerHTML = Array.from({ length: 5 }, () => '<div class="ag-stat skel"></div>').join('');
        if (fresh) delete cache[ws.id + '/' + JIG.env];
        await JIG.sleep(450 + Math.random() * 250);
        if (!el.isConnected) return;
        $('[data-read]').innerHTML = `${prod ? `<span class="badge err">${icon('shield')}PROD · every write needs the env name</span>` : ''}<span>Read ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>`;
        drawSum(); draw();
        apps().filter(a => a.health === 'Progressing' && !a.busy && !a._settling).forEach(settle);
      }

      // Progressing tự hoàn tất sau vài giây (mô phỏng rollout)
      function settle(a) {
        a._settling = true;
        setTimeout(() => {
          a._settling = false; if (a.health !== 'Progressing' || a.busy) return;
          a.pods.forEach(p => { p.ready = true; p.status = 'Running'; }); a.health = 'Healthy';
          if (el.isConnected && appsOf(ws, JIG.env) .includes(a)) { const n = redrawRow(a); n?.querySelector('.row').classList.add('flash'); }
        }, 7000);
      }

      // ── Chạy một chuỗi bước trên dòng ──
      async function runSteps(a, title, steps, onStep) {
        a.busy = { kind: 'job', title, steps, at: 0 };
        a.health = 'Progressing'; redrawRow(a);
        for (let k = 0; k < steps.length; k++) {
          a.busy.at = k; onStep && onStep(k, 'start'); redrawRow(a);
          await JIG.sleep(900 + Math.random() * 700);
          onStep && onStep(k, 'end');
        }
        a.busy.at = steps.length; a.busy.done = true; a.health = 'Healthy'; a.lastSync = 0.2;
        const n = redrawRow(a); n?.querySelector('.row').classList.add('flash');
        JIG.toast(`<b>${esc(a.name)}</b> · ${esc(title)} finished. ${a.replicas}/${a.replicas} pods Ready.`, 'ok');
        await JIG.sleep(2200);
        a.busy = null; redrawRow(a);
      }

      const podLabel = a => a.pods.length === 1 ? '1 pod' : `${a.pods.length} pods`;
      const onePodWarn = a => a.pods.length === 1 ? `<div class="callout err" style="margin-top:10px">${icon('alert')}<span>This app has one pod, so it is down until the new pod is Ready.</span></div>` : '';
      const prodWarn = () => JIG.env === 'PROD' ? `<div class="callout err" style="margin-top:10px">${icon('shield')}<span>This is <b>PROD</b>. Users see the restart.</span></div>` : '';

      async function reloadSecrets(a) {
        const ok = await JIG.confirm({
          title: `Reload secrets of ${esc(a.name)}?`, danger: true, confirm: 'Reload secrets & restart pods', typeToConfirm: JIG.env,
          body: `<p>Pods get the values that are on AWS now. Jig will:</p>
            <ol class="ag-plan">
              <li>Delete Secret <code>${esc(a.secret)}</code> (made by ExternalSecret <code>${esc(a.es)}</code>)</li>
              <li>Wait until ExternalSecret makes it again from <code>${esc(a.aws)}</code></li>
              <li><b>Restart ${podLabel(a)} one at a time</b>, waiting for each new pod to be Ready</li>
            </ol>${onePodWarn(a)}${prodWarn()}<p class="faint" style="margin:10px 0 0">Jig cannot undo this.</p>`,
        });
        if (!ok) return;
        const n = a.pods.length;
        const steps = ['Delete Secret', 'Wait for ExternalSecret', ...a.pods.map((_, k) => `Restart pod ${k + 1}/${n}`), 'Ready'];
        runSteps(a, 'Reload secrets', steps, (k, when) => {
          const p = a.pods[k - 2]; if (!p) return; // bước restart pod thứ k-2: xoá pod cũ, chờ pod mới Ready rồi mới sang pod kế
          if (when === 'start') { p.ready = false; p.status = 'Terminating'; }
          else { p.name = p.name.replace(/[^-]+$/, rid(p.name + Date.now(), 5)); p.age = 0.1; p.restarts = 0; p.ready = true; p.status = 'Running'; }
        });
      }

      async function restartPods(a) {
        const ok = await JIG.confirm({
          title: `Restart pods of ${esc(a.name)}?`, danger: true, confirm: 'Delete ReplicaSet', typeToConfirm: JIG.env,
          body: `<p>Jig deletes ReplicaSet <code>${esc(a.rs)}</code>. Its <b>${podLabel(a)} ${a.pods.length === 1 ? "stops" : "stop"} at once</b>; Deployment <code>${esc(a.name)}</code> makes a new ReplicaSet with the same tag <code>${esc(a.tag)}</code> and new pods.</p>
            <div class="callout" style="margin-top:10px">${icon('alert')}<span>The service is unavailable until the new pods are Ready (usually 20–60 s). To restart without downtime, open the row and delete pods one by one.</span></div>${prodWarn()}`,
        });
        if (!ok) return;
        const n = a.pods.length, newRs = `${a.name}-${rid(a.name + Date.now(), 9)}`;
        const steps = ['Delete ReplicaSet', 'New ReplicaSet created', ...a.pods.map((_, k) => `Pod ${k + 1}/${n} Ready`)];
        runSteps(a, 'Restart pods', steps, (k, when) => {
          if (k === 0 && when === 'start') a.pods.forEach(p => { p.ready = false; p.status = 'Terminating'; });
          if (k === 1 && when === 'end') { a.rs = newRs; a.pods.forEach((p, j) => { p.name = `${newRs}-${rid(newRs + j, 5)}`; p.status = 'ContainerCreating'; p.age = 0.1; p.restarts = 0; }); }
          if (k >= 2 && when === 'end') { const p = a.pods[k - 2]; p.ready = true; p.status = 'Running'; }
        });
      }

      async function deletePod(a, podName) {
        const ok = await JIG.confirm({
          title: 'Delete pod?', danger: true, confirm: 'Delete pod', typeToConfirm: JIG.env,
          body: `<p>Jig deletes pod <code>${esc(podName)}</code>. Kubernetes makes a new pod in its place.</p>${onePodWarn(a)}${prodWarn()}`,
        });
        if (!ok) return;
        const p = a.pods.find(x => x.name === podName); if (!p) return;
        runSteps(a, 'Delete a pod', ['Delete pod', 'Wait for new pod', 'Ready'], (k, when) => {
          if (k === 0) { p.ready = false; p.status = when === 'start' ? 'Terminating' : 'ContainerCreating'; if (when === 'end') { p.name = p.name.replace(/[^-]+$/, rid(p.name + Date.now(), 5)); p.age = 0.1; p.restarts = 0; } }
          if (k === 1 && when === 'end') { p.ready = true; p.status = 'Running'; }
        });
      }

      async function sync(a) {
        const ok = await JIG.confirm({
          title: `Sync ${esc(a.name)}?`, confirm: 'Sync', danger: JIG.env === 'PROD', typeToConfirm: JIG.env,
          body: `<p>Argo applies Git to <b>${esc(JIG.env)}</b>.</p><div class="ag-diff"><span class="tag">${esc(a.tag)}</span>${icon('right')}<span class="tag ag-new">${esc(a.target)}</span></div><p class="faint" style="margin:10px 0 0">Jig never prunes or deletes resources on Sync.</p>`,
        });
        if (!ok) return;
        a.busy = { kind: 'sync' }; a.health = 'Progressing'; redrawRow(a);
        await JIG.sleep(1600);
        a.tag = a.target; a.sync = 'Synced'; a.lastSync = 0.2; a.syncedBy = MOCK.me.handle;
        a.pods.forEach(p => { p.status = 'Running'; p.ready = true; p.age = 0.1; });
        if (a.health === 'Progressing') a.health = 'Healthy';
        a.busy = null; const n = redrawRow(a); n?.querySelector('.row').classList.add('flash');
        JIG.toast(`Argo sync finished. <b>${esc(a.name)}</b> runs <code>${esc(a.tag)}</code>.`, 'ok');
      }

      // ── Links: svc nội bộ + HTTPRoute ──
      function links(a, btn) {
        const svc = `http://${a.name}.${a.ns}.svc.cluster.local:${a.port}`;
        const pf = `kubectl -n ${a.ns} port-forward svc/${a.name} ${a.port === 80 ? 8080 : a.port}:${a.port}`;
        const ext = a.route ? `https://${a.route.host}${a.route.path}` : '';
        popover(btn, `<div class="ag-links">
            <div class="ag-lk"><div class="ag-lk-h">${brand('kubernetes', 14)}<b>Service</b><span class="faint">internal · ClusterIP</span></div>
              <div class="ag-lk-u mono">${esc(svc)}</div>
              <div class="ag-lk-a"><button class="btn sm" data-act="copy-svc">${icon('copy')}Copy</button><button class="btn ghost sm" data-act="copy-pf" data-tip="Open it from your Mac">${icon('terminal')}Copy port-forward</button></div></div>
            <div class="ag-lk"><div class="ag-lk-h">${icon('globe')}<b>HTTPRoute</b><span class="faint">external</span></div>
              ${a.route ? `<div class="ag-lk-u mono">${esc(ext)}</div><div class="ag-lk-a"><button class="btn sm" data-act="copy-ext">${icon('copy')}Copy</button><button class="btn ghost sm" data-act="open-ext">${icon('external')}Open</button></div>`
            : `<div class="faint ag-lk-none">No HTTPRoute. This service is reachable inside the cluster only.</div>`}</div>
          </div>`, {
          width: 420, onClick(act) {
            if (act === 'copy-svc') JIG.copy(svc, 'Copied service URL');
            if (act === 'copy-pf') JIG.copy(pf, 'Copied command');
            if (act === 'copy-ext') JIG.copy(ext, 'Copied URL');
            if (act === 'open-ext') JIG.toast(`Opened <code>${esc(ext)}</code> in your browser`, 'info');
          },
        });
      }

      function more(a, btn) {
        const busy = !!a.busy;
        popover(btn, `<div class="ag-menu" role="menu">
            <button role="menuitem" data-act="sync" ${a.sync === 'Synced' || busy ? 'disabled' : ''}>${icon('refresh')}Sync…<span class="faint">${a.sync === 'Synced' ? 'Synced' : ''}</span></button>
            <button role="menuitem" data-act="why">${icon('info')}Why?<span class="faint">health & events</span></button>
            <button role="menuitem" data-act="ask">${icon('sparkle')}Ask Claude</button>
            <hr>
            <button role="menuitem" data-act="secret" ${busy || !a.pods.length ? 'disabled' : ''}>${icon('key')}Reload secrets…</button>
            <button role="menuitem" data-act="restart" ${busy || !a.pods.length ? 'disabled' : ''}>${icon('replay')}Restart pods…<span class="faint">ReplicaSet</span></button>
            <button role="menuitem" data-act="logs" ${a.pods.length ? '' : 'disabled'}>${icon('log')}Pod logs</button>
            <hr>
            <button role="menuitem" data-act="argo">${brand('argo', 15)}Open in Argo${icon('external', 'ag-ext')}</button>
          </div>`, { width: 230, onClick: act => act === 'argo' ? JIG.toast(`Opened <b>${esc(a.name)}</b> in Argo CD`, 'info') : act === 'ask' ? ask(a) : act === 'more' ? null : doAct(act, a, btn) });
      }

      function ask(a, pod) {
        JIG.toast(`Question about <b>${esc(a.name)}</b>${pod ? ' · ' + esc(pod) : ''} copied. Claude Code opened in Terminal.`, 'info');
      }

      // ── Why? ──
      function why(a) {
        const crash = a.pods.find(p => p.status === 'CrashLoopBackOff');
        const ev = a.health === 'Degraded' ? [
          ['warn', '2 min ago', 'BackOff', `Back-off restarting failed container ${a.name} in pod ${crash?.name || ''}`],
          ['warn', '6 min ago', 'Unhealthy', 'Readiness probe failed: HTTP probe failed with statuscode: 503'],
          ['info', '41 min ago', 'Pulled', `Container image "…/${a.name}:${a.tag}" already present on machine`],
        ] : a.health === 'Missing' ? [['warn', '12 min ago', 'Missing', `Deployment ${a.name} does not exist in ${a.ns}`]] : [];
        const d = JIG.drawer({ title: `Why? · ${esc(a.name)}`, sub: `${esc(a.ns)} · read now. Nothing here changes the app.`, width: 640 });
        d.el.innerHTML = `<div class="ag-why-d">
          <div class="ag-why-sum"><div><span class="faint">Health</span><b class="h-${a.health}"><span class="dot ${(HEALTH[a.health] || {}).dot || ''}"></span>${a.health}</b></div><div><span class="faint">Sync</span><b>${a.sync}</b></div><div><span class="faint">Pods</span><b class="mono">${readyOf(a)}/${a.replicas}</b></div></div>
          ${a.sync === 'OutOfSync' ? `<h4>Out of sync</h4><div class="list card"><div class="row ag-res"><span class="badge warn">Deployment</span><span class="mono">${esc(a.name)}</span><span class="ag-diff"><span class="tag">${esc(a.tag)}</span>${icon('right')}<span class="tag ag-new">${esc(a.target)}</span></span></div></div>` : ''}
          ${crash ? `<h4>The cause is in the pod</h4><div class="callout err">${icon('alert')}<span>Pod <code>${esc(crash.name)}</code> is in <b>CrashLoopBackOff</b> (restarted ${crash.restarts} times). Last log line:<br><code>Error: connect ECONNREFUSED 10.20.4.18:5432 — database ${esc(a.name.replace(/-/g, '_'))} refused the connection</code></span></div>` : ''}
          <h4>Warning events · last hour</h4>
          ${ev.length ? `<div class="list card">${ev.map(([t, w, r, m]) => `<div class="row ag-ev"><span class="dot ${t === 'warn' ? 'warn' : ''}"></span><b>${r}</b><span class="muted">${esc(m)}</span><span class="faint">${w}</span></div>`).join('')}</div>` : `<div class="empty">${icon('check')}No warning events in the last hour.</div>`}
          <div class="ag-why-acts">
            <button class="btn primary" data-w="ask">${icon('sparkle')}Ask Claude</button>
            ${crash ? `<button class="btn" data-w="log">${icon('log')}Logs of ${esc(crash.name.slice(-5))}</button>` : ''}
            ${a.sync === 'OutOfSync' ? `<button class="btn" data-w="sync">${icon('refresh')}Sync…</button>` : ''}
            <span class="grow"></span><button class="btn ghost" data-w="argo">${icon('external')}Open in Argo</button>
          </div></div>`;
        d.el.addEventListener('click', e => {
          const w = e.target.closest('[data-w]')?.dataset.w; if (!w) return;
          if (w === 'ask') ask(a, crash?.name);
          if (w === 'log') { d.close(); logs(a, crash.name); }
          if (w === 'sync') { d.close(); sync(a); }
          if (w === 'argo') JIG.toast(`Opened <b>${esc(a.name)}</b> in Argo CD`, 'info');
        });
      }

      // ── Pod logs ──
      function logs(a, podName) {
        const pods = a.pods; let pod = pods.find(p => p.name === podName) || pods[0];
        const L = { st: { level: 'all', q: '', cur: 0, live: true, prev: false }, lines: [], seq: 0, timer: 0 };
        const containers = [a.name, 'istio-proxy'];
        const d = JIG.drawer({
          title: `${brand('kubernetes', 16)} Pod logs · ${esc(a.name)}`, sub: `${esc(a.ns)} · values that look like passwords or tokens are replaced with [hidden by Jig]`, width: 980,
        });
        d.root.classList.add('ag-log-drawer');
        d.el.innerHTML = `
          <div class="ag-lg-bar">
            <select class="select" data-l="pod" aria-label="Pod">${pods.map(p => `<option ${p === pod ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
            <select class="select" data-l="ctr" aria-label="Container">${containers.map(c => `<option>${esc(c)}</option>`).join('')}</select>
            <label class="ag-lg-prev" data-tip="Log of the container before its last restart"><input type="checkbox" class="switch" data-l="prev">Previous run</label>
            <span class="grow"></span>
            <button class="btn sm ag-live on" data-l="live" aria-pressed="true"><span class="ag-live-dot"></span><span data-live-t>Live</span></button>
            <button class="btn sm" data-l="dl">${icon('download')}Download</button>
            <button class="btn sm" data-l="ask">${icon('sparkle')}Ask Claude</button>
          </div>
          <div class="ag-lg-bar">
            <label class="search ag-lg-q"><span class="sr">Search log</span>${icon('search')}<input class="input" data-l="q" placeholder="Search log…" autocomplete="off" spellcheck="false"></label>
            <span class="ag-lg-hits faint" data-hits></span>
            <button class="btn ghost icon sm" data-l="up" aria-label="Previous match" data-tip="Previous · ⇧↵" disabled><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg></button>
            <button class="btn ghost icon sm" data-l="down" aria-label="Next match" data-tip="Next · ↵" disabled>${icon('chevron')}</button>
            <span class="grow"></span>
            <div class="seg ag-lv" data-l="lv" role="group" aria-label="Level">${[['all', 'All'], ['info', 'Info+'], ['warn', 'Warn+'], ['error', 'Error']].map(([k, t]) => `<button data-lv="${k}" aria-pressed="${k === 'all'}">${t}</button>`).join('')}</div>
          </div>
          <div class="ag-lg-box"><pre class="log ag-lg" data-log tabindex="0" aria-label="Log lines"></pre><button class="btn sm ag-jump" data-l="jump" hidden>${icon('chevron')}Jump to latest</button></div>
          <div class="ag-lg-foot faint"><span data-stat></span><span class="grow"></span><span>Showing the last 200 lines · <button class="ag-lnk" data-l="full">Show full</button></span></div>`;
        const q = s => d.el.querySelector(s), box = q('[data-log]');
        const LV = { debug: 0, info: 1, warn: 2, error: 3 }, MIN = { all: 0, info: 1, warn: 2, error: 3 };

        // Sinh dòng log giả theo app
        const bad = a.health === 'Degraded';
        const TPL = [
          ['info', () => `[HttpRequest] GET /api/v1/${a.name.split('-').pop()}/${100 + Math.floor(Math.random() * 900)} 200 ${3 + Math.floor(Math.random() * 60)}ms`],
          ['info', () => `[HttpRequest] POST /api/v1/${a.name.split('-').pop()} 201 ${20 + Math.floor(Math.random() * 120)}ms`],
          ['debug', () => `[Prisma] query took ${1 + Math.floor(Math.random() * 30)}ms SELECT "id","status" FROM "${a.name.replace(/-/g, '_')}" WHERE …`],
          ['info', () => `[Health] liveness ok · heap ${80 + Math.floor(Math.random() * 60)}MB`],
          ['warn', () => `[Cache] redis latency ${180 + Math.floor(Math.random() * 300)}ms over 150ms budget`],
          ['info', () => `[Auth] token verified sub=user_${Math.floor(Math.random() * 9000)} password=[hidden by Jig]`],
          ['error', () => bad ? `[Database] Error: connect ECONNREFUSED 10.20.4.18:5432` : `[HttpRequest] GET /api/v1/${a.name.split('-').pop()}/0 404 Not Found`],
        ];
        const ts = (back = 0) => new Date(Date.now() - back).toISOString().replace('T', ' ').slice(0, 23);
        const gen = () => {
          const r = Math.random(), t = bad && r < .22 ? TPL[6] : r < .03 ? TPL[6] : r < .1 ? TPL[4] : TPL[Math.floor(Math.random() * 6)];
          if (t === TPL[4] && Math.random() < .5) return { lv: 'info', ts: ts(), msg: TPL[0][1](), n: ++L.seq };
          return { lv: t[0], ts: ts(), msg: t[1](), n: ++L.seq };
        };
        const seed = () => {
          L.lines = []; L.seq = 0;
          const boot = [['info', `Starting ${a.name}@${a.tag} (node 20.18.1, NODE_ENV=${JIG.env.toLowerCase()})`], ['info', `[Config] loaded 23 keys from Secret ${a.secret}, DATABASE_URL=[hidden by Jig]`], ['info', '[NestFactory] Nest application successfully started'], ['info', `Listening on :${a.port}`]];
          boot.forEach(([lv, msg], k) => L.lines.push({ lv, ts: ts(170000 - k * 40), msg, n: ++L.seq }));
          for (let k = 0; k < 120; k++) L.lines.push({ ...gen(), ts: ts((120 - k) * 1350 + Math.floor(Math.random() * 900)) }); // trải ngược thời gian
          if (L.st.prev) L.lines.push({ lv: 'error', ts: ts(), msg: 'Process exited with code 1 (OOMKilled?)', n: ++L.seq });
        };

        const shown = () => L.lines.filter(l => LV[l.lv] >= MIN[L.st.level]);
        const rx = () => L.st.q ? new RegExp(L.st.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig') : null;
        function paint(keepScroll) {
          const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
          const r = rx(), v = shown(); let hits = 0;
          box.innerHTML = v.map(l => {
            let m = esc(l.msg); const hit = r && r.test(l.msg); r && (r.lastIndex = 0);
            if (hit) { m = m.replace(new RegExp(esc(L.st.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), x => `<mark>${x}</mark>`); hits++; }
            return `<span class="ag-ln lv-${l.lv} ${hit ? 'hit' : ''}" ${hit ? `data-hit="${hits - 1}"` : ''}><span class="l-ts">${l.ts.slice(11)}</span><span class="ag-lvl">${l.lv.toUpperCase()}</span><span class="ag-msg">${m}</span></span>`;
          }).join('') || `<span class="faint">${L.lines.length ? 'No line matches this level.' : 'The container has written no log yet.'}</span>`;
          L.hits = hits; if (L.st.cur >= hits) L.st.cur = Math.max(0, hits - 1);
          q('[data-hits]').innerHTML = L.st.q ? (hits ? `<b>${L.st.cur + 1}</b> of ${hits} lines` : `<span class="ag-bad">No line matches</span>`) : '';
          q('[data-l=up]').disabled = q('[data-l=down]').disabled = !hits;
          markCur(false);
          q('[data-stat]').textContent = `${v.length} lines${L.st.level !== 'all' ? ` at ${L.st.level}+` : ''} · ${pod.name}`;
          if (L.st.live && (atBottom || !keepScroll) && !L.st.q) box.scrollTop = box.scrollHeight;
        }
        function markCur(scroll = true) {
          box.querySelectorAll('.cur').forEach(x => x.classList.remove('cur'));
          const c = box.querySelector(`[data-hit="${L.st.cur}"]`); if (!c) return;
          c.classList.add('cur'); if (scroll) c.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
        const jumpTo = dir => { if (!L.hits) return; L.st.cur = (L.st.cur + dir + L.hits) % L.hits; q('[data-hits]').innerHTML = `<b>${L.st.cur + 1}</b> of ${L.hits} lines`; markCur(); };
        function tick() {
          if (!d.root.isConnected) { clearInterval(L.timer); return; }
          if (!L.st.live) return;
          const k = 1 + Math.floor(Math.random() * 3);
          for (let i = 0; i < k; i++) L.lines.push(gen());
          if (L.lines.length > 600) L.lines.splice(0, L.lines.length - 600);
          paint(true);
          box.querySelectorAll('.ag-ln:nth-last-child(-n+' + k + ')').forEach(x => x.classList.add('new'));
        }
        const setLive = on => {
          L.st.live = on; const b = q('[data-l=live]'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
          q('[data-live-t]').textContent = on ? 'Live' : 'Paused';
          if (on) { box.scrollTop = box.scrollHeight; q('[data-l=jump]').hidden = true; }
        };
        const reload = async () => {
          box.innerHTML = Array.from({ length: 10 }, (_, i) => `<div class="skel" style="width:${40 + (i * 23) % 55}%;margin:6px 0"></div>`).join('');
          await JIG.sleep(400); if (!d.root.isConnected) return; seed(); paint(false);
        };

        d.el.addEventListener('click', e => {
          const b = e.target.closest('[data-l],[data-lv]'); if (!b) return;
          if (b.dataset.lv) { L.st.level = b.dataset.lv; q('[data-l=lv]').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); L.st.cur = 0; paint(false); return; }
          const k = b.dataset.l;
          if (k === 'live') setLive(!L.st.live);
          if (k === 'jump') setLive(true);
          if (k === 'up') jumpTo(-1);
          if (k === 'down') jumpTo(1);
          if (k === 'dl') { b.disabled = true; b.innerHTML = '<span class="spin"></span>Downloading…'; setTimeout(() => { b.disabled = false; b.innerHTML = `${icon('download')}Download`; JIG.toast(`Saved to Downloads: <code>${esc(pod.name)}${L.st.prev ? '-previous' : ''}.log</code>`, 'ok'); }, 900); }
          if (k === 'ask') ask(a, pod.name);
          if (k === 'full') { e.preventDefault(); for (let i = 0; i < 300; i++) L.lines.unshift({ lv: 'info', ts: ts(175000 + i * 1300), msg: TPL[0][1](), n: 0 }); paint(false); b.closest('span').textContent = `Showing the whole run · ${L.lines.length} lines`; }
        });
        d.el.addEventListener('change', e => {
          const k = e.target.dataset.l;
          if (k === 'pod') { pod = pods.find(p => p.name === e.target.value) || pod; reload(); }
          if (k === 'ctr') reload();
          if (k === 'prev') { L.st.prev = e.target.checked; if (L.st.prev) setLive(false); reload(); }
        });
        const qi = q('[data-l=q]');
        qi.addEventListener('input', () => { L.st.q = qi.value.trim(); L.st.cur = 0; paint(true); if (L.hits) markCur(); });
        qi.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); jumpTo(e.shiftKey ? -1 : 1); } });
        // Cuộn lên khi đang Live → dừng theo dõi, hiện nút về cuối
        box.addEventListener('wheel', e => { if (e.deltaY < 0 && L.st.live) { L.st.live = false; setLive(false); q('[data-l=jump]').hidden = false; } }, { passive: true });
        reload(); L.timer = setInterval(tick, 900);
        setTimeout(() => qi.focus(), 350);
      }

      // ── Điều phối hành động ──
      function doAct(act, a, btn, extra) {
        if (act === 'toggle') { st.open.has(a.name) ? st.open.delete(a.name) : st.open.add(a.name); const n = redrawRow(a); if (st.open.has(a.name)) n.querySelector('.ag-detail')?.classList.add('in'); return; }
        if (act === 'secret') return reloadSecrets(a);
        if (act === 'restart') return restartPods(a);
        if (act === 'links') return links(a, btn);
        if (act === 'logs') return logs(a);
        if (act === 'podlog') return logs(a, extra);
        if (act === 'delpod') return deletePod(a, extra);
        if (act === 'more') return more(a, btn);
        if (act === 'why') return why(a);
        if (act === 'sync') return sync(a);
        if (act === 'copytag') return JIG.copy(a.tag, 'Copied tag');
        if (act === 'aws') return JIG.copy(a.aws, 'Copied AWS secret name');
      }
      list.addEventListener('click', e => {
        const b = e.target.closest('[data-a]');
        if (b?.dataset.a === 'clear') { st.q = ''; st.health = ''; st.group = ''; $('[data-q]').value = ''; $('[data-grp]').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', !x.dataset.g)); drawSum(); draw(); return; }
        const item = e.target.closest('[data-app]'); if (!item) return;
        const a = apps().find(x => x.name === item.dataset.app); if (!a) return;
        if (b) { e.stopPropagation(); return doAct(b.dataset.a, a, b, b.dataset.pod); }
        // Bấm vào vùng trống của dòng chính → mở/đóng chi tiết
        if (e.target.closest('.ag-row') && !e.target.closest('button,a,input')) doAct('toggle', a);
      });

      el.querySelector('[data-a=refresh]').onclick = () => load(false);
      const qi = $('[data-q]');
      qi.addEventListener('input', () => { st.q = qi.value.trim().toLowerCase(); draw(); });
      $('[data-grp]').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; st.group = b.dataset.g; $('[data-grp]').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
      const slash = e => { if (!el.isConnected) return removeEventListener('keydown', slash); if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.querySelector('.backdrop,.drawer-wrap')) { e.preventDefault(); qi.focus(); } };
      addEventListener('keydown', slash);

      load();
    },
  });
})();

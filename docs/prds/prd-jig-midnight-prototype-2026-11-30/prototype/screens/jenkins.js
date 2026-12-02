// Màn Jenkins: build theo env đang chọn, sort theo lần trigger mới nhất, stepper pipeline,
// hàng chờ duyệt (mặc định tích), Why failed?, Replay bỏ Security Scans, Retrigger Helm, so env, trigger theo kế hoạch.
(() => {
  const { esc, icon, brand } = JIG;

  // Pipeline chuẩn. dur = giây mô phỏng của step. Approval đứng trước Helm: duyệt xong job chạy tiếp tới Helm.
  const STEPS = [
    { k: 'checkout', n: 'Checkout', ic: () => brand('gitlab', 12), dur: 4 },
    { k: 'build', n: 'Build', ic: () => icon('box'), dur: 9 },
    { k: 'test', n: 'Unit Test', ic: () => icon('check'), dur: 7 },
    { k: 'sonar', n: 'SonarQube', ic: () => brand('sonarqube', 12), dur: 7 },
    { k: 'scan', n: 'Security Scans', ic: () => icon('shield'), dur: 6 },
    { k: 'push', n: 'Docker Push', ic: () => icon('download'), dur: 5 },
    { k: 'approval', n: 'Approval', ic: () => icon('user'), dur: 0 },
    { k: 'helm', n: 'Helm Deploy', ic: () => brand('helm', 12, { mono: true }), dur: 9 },
  ];
  const IX = Object.fromEntries(STEPS.map((s, i) => [s.k, i]));
  const HIGH = new Set(['PREPROD', 'PROD']);
  const APPR = new Set(['UAT', 'PREPROD', 'PROD']); // env có bước Approval; SIT/PT chạy thẳng tới Helm
  // CFM chưa có danh sách repo ở data.js: tạm đặt ở đây
  const CFM_SVC = ['cfm-gateway', 'cfm-booking', 'cfm-payment', 'cfm-notification', 'cfm-classroom', 'cfm-identity', 'cfm-web', 'cfm-admin-web']
    .map(name => ({ name, group: name.endsWith('web') ? 'experiences' : 'boundaries' }));

  // Lỗi mẫu theo step hỏng: tóm tắt nguyên nhân + vài dòng log trích
  const WHY = {
    lcov: { cause: 'sonarScan: expected a non-empty readable LCOV report', bullets: ['coverage/lcov.info is missing or empty — the test step wrote no coverage', 'SonarQube cannot compute the Quality Gate without coverage'],
      log: ['[sonar] Sensor JavaScript/TypeScript LCOV Coverage', '!ERROR: sonarScan: expected a non-empty readable LCOV report at coverage/lcov.info', 'ERROR: script returned exit code 1', 'Finished: FAILURE'] },
    sonar: { cause: 'SonarQube Quality Gate failed', bullets: ['Coverage on new code 61.4% (required ≥ 80%)', '2 new critical code smells in src/session/session.service.ts'],
      log: ['[sonar] ANALYSIS SUCCESSFUL, you can find the results at https://sonar.internal/dashboard?id={svc}', '[sonar] Waiting for Quality Gate…', '!ERROR: QUALITY GATE STATUS: FAILED — new_coverage 61.4 < 80', '!Quality Gate failed: ERROR', '!ERROR: new_critical_violations 2 > 0', 'ERROR: script returned exit code 1', 'Finished: FAILURE'] },
    helm: { cause: 'helm upgrade timed out: pods not ready', bullets: ['Deployment {svc} has 0/2 ready replicas after 300s', 'Pod {svc}-6c9f7d-x2kq8: ImagePullBackOff on {tag}'],
      log: ['+ helm upgrade --install {svc} charts/{svc} -n {ns} --set image.tag={tag} --wait --timeout 5m', 'Release "{svc}" has been upgraded. Waiting for resources…', '!Error: UPGRADE FAILED: timed out waiting for the condition', '!  Warning  Failed  kubelet  Failed to pull image "{svc}:{tag}": not found', 'ERROR: script returned exit code 1', 'Finished: FAILURE'] },
    test: { cause: '3 unit tests failed', bullets: ['SessionController › rejects expired token', 'SessionService › closes room after 30 min idle (+1 more)'],
      log: ['> jest --ci --coverage', ' PASS  src/room/room.service.spec.ts', '! FAIL  src/session/session.controller.spec.ts', '!  ● SessionController › rejects expired token — expected 401, received 200', 'Tests: 3 failed, 214 passed, 217 total', 'ERROR: script returned exit code 1'] },
    scan: { cause: 'Trivy found 2 HIGH vulnerabilities', bullets: ['CVE-2026-31337 in openssl 3.0.13 (fixed in 3.0.15)', 'CVE-2026-2290 in node:20-alpine base image'],
      log: ['+ trivy image --severity HIGH,CRITICAL {svc}:{tag}', '!Total: 2 (HIGH: 2, CRITICAL: 0)', '!│ openssl │ CVE-2026-31337 │ HIGH │ 3.0.13 │ 3.0.15 │', 'ERROR: script returned exit code 1'] },
    build: { cause: 'TypeScript compile error', bullets: ["src/app.module.ts:42 — Cannot find module '@eduai/contracts'"],
      log: ['> nest build', "!src/app.module.ts:42:24 - error TS2307: Cannot find module '@eduai/contracts'", 'Found 1 error.', 'ERROR: script returned exit code 2'] },
  };

  // ── Dữ liệu giả theo workspace + env, giữ trong bộ nhớ để đổi env qua lại vẫn liền mạch ──
  const DATA = {};
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const svcOf = ws => ws.id === 'eduai' ? window.MOCK.services : CFM_SVC;
  const mkSteps = env => STEPS.map(s => ({ st: s.k === 'approval' && !APPR.has(env) ? 'na' : 'todo' })); // na = env không có step này
  const PASS = ['skip', 'reuse', 'na'];

  function seedData(ws, env) {
    const key = ws.id + '/' + env; if (DATA[key]) return DATA[key];
    const r = rng(hash(key)), now = Date.now(), ppl = window.MOCK.people, svcs = svcOf(ws);
    const order = svcs.map((_, i) => i).sort(() => r() - .5);
    const big = svcs.length >= 12, pe = ws.envs[ws.envs.indexOf(env) - 1]; // ~60% service giữ tag của env trước
    // Kịch bản: [đang chạy, chờ duyệt, failed (sonar, helm, test…), rejected]
    const plan = [...Array(big ? 3 : 2).fill('run'), ...Array(big ? 3 : 2).fill('wait'), 'f:sonar', 'f:helm', 'f:sonar', ...(big ? ['f:test', 'rej'] : [])];
    const jobs = svcs.map((s, i) => {
      let kind = plan[order.indexOf(i)] || 'ok';
      if (!APPR.has(env) && (kind === 'wait' || kind === 'rej')) kind = 'ok';
      const j = { env, wsId: ws.id, id: 120 + Math.floor(r() * 880), svc: s.name, group: s.group, tag: pe && r() < .65 ? seedData(ws, pe).jobs[i].tag : window.MOCK.tag(i, env), by: ppl[Math.floor(r() * ppl.length)], steps: mkSteps(env), cur: 0, left: 0, el: 0, failAt: -1, note: '' };
      if (order.indexOf(i) % 3 === 0) j.by = ppl[0]; // khoảng 1/3 là của tôi
      const done = n => { for (let k = 0; k < n; k++) if (j.steps[k].st !== 'na') j.steps[k].st = 'done'; };
      if (kind === 'run') {
        const c = [1, 3, 5][order.indexOf(i)];
        done(c); j.cur = c; j.steps[c].st = 'run'; j.left = Math.ceil(STEPS[c].dur * (.4 + r() * .5)); j.el = 60 + Math.floor(r() * 200); j.status = 'running';
        if (c === 1) j.failAt = IX.sonar; // một build sẽ hỏng ở SonarQube trước mắt người xem
        j.at = now - j.el * 1000;
      } else if (kind === 'wait') {
        done(IX.approval); j.cur = IX.approval; j.steps[IX.approval].st = 'wait'; j.status = 'waiting'; j.el = 300 + Math.floor(r() * 240);
        j.since = now - (3 + r() * 40) * 60000; j.at = j.since - j.el * 1000;
      } else if (kind.startsWith('f:')) {
        const at = IX[kind.slice(2)]; done(at); if (kind === 'f:sonar' && r() < .5) j.newer = j.id + 1 + Math.floor(r() * 2); // job đã có build mới hơn (vd bị abort)
        j.steps[at].st = 'fail'; j.cur = at; j.status = 'failed'; j.el = 200 + Math.floor(r() * 400);
        j.at = now - (8 + r() * 150) * 60000;
      } else if (kind === 'rej') {
        done(IX.approval); j.steps[IX.approval].st = 'rej'; j.cur = IX.approval; j.status = 'rejected'; j.el = 420; j.note = ppl[2].name; j.at = now - (90 + r() * 200) * 60000;
      } else {
        done(STEPS.length); j.status = 'success'; j.el = 480 + Math.floor(r() * 300); j.at = now - (60 + r() * 4000) * 60000;
      }
      return j;
    });
    const d = { ws, env, jobs };
    return (DATA[key] = d);
  }

  // ── Mô phỏng: mỗi giây tiến step của mọi build đang chạy (mọi env đã tạo) ──
  let view = null;
  const emit = (j, ev) => dispatchEvent(new CustomEvent('jig:jk', { detail: { job: j, ev } }));
  function tick() {
    if (view && !view.el.isConnected) view = null;
    for (const d of Object.values(DATA)) for (const j of d.jobs) {
      if (j.status !== 'running') continue;
      j.el++; j.left--;
      if (view && view.d === d) view.tickRow(j);
      if (j.left > 0) continue;
      let ev = null;
      if (j.cur === j.failAt) { j.steps[j.cur].st = 'fail'; j.status = 'failed'; ev = 'failed'; }
      else {
        j.steps[j.cur].st = 'done';
        let n = j.cur + 1; while (n < STEPS.length && PASS.includes(j.steps[n].st)) n++;
        if (n >= STEPS.length) { j.status = 'success'; ev = 'success'; }
        else if (STEPS[n].k === 'approval') { j.cur = n; j.steps[n].st = 'wait'; j.status = 'waiting'; j.since = Date.now(); ev = 'waiting'; }
        else { j.cur = n; j.steps[n].st = 'run'; j.left = STEPS[n].dur; }
      }
      if (ev) emit(j, ev);
    }
  }

  // ── Helper nhỏ ──
  const isMe = p => p.handle === window.MOCK.me.handle;
  const pi = p => Math.max(0, window.MOCK.people.findIndex(x => x.handle === p.handle));
  const avatar = p => `<span class="jk-av" style="--c:var(--ws-${(pi(p) % 5) + 1})" data-tip="${esc(p.name)}">${esc(p.initials)}</span>`;
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const jkUrl = (d, j) => `https://jenkins.${d.ws.id}.internal/job/${d.env}/job/${j.svc}/${j.id}/`;
  const openJenkins = (d, j) => JIG.toast(`Opening <code>${esc(jkUrl(d, j))}</code>`, 'info');
  const fill = (s, d, j) => s.replace(/\{svc\}/g, j.svc).replace(/\{tag\}/g, j.tag).replace(/\{ns\}/g, `${d.ws.smTag}-${d.env.toLowerCase()}`);
  const failStep = j => STEPS[j.steps.findIndex(s => s.st === 'fail')] || STEPS[j.cur];
  // Replay bỏ Sonar (theo skill jenkins cmd_replay): chỉ build FAILED tại SonarQube. Pipeline Node: tắt stage cha
  // "Security Scans" (SonarQube + Trivy song song); static web: chỉ tắt "SonarQube".
  const isWeb = j => j.group === 'experiences';
  const canReplay = j => j.status === 'failed' && failStep(j).k === 'sonar';
  const skipNames = j => isWeb(j) ? ['SonarQube'] : ['Security Scans'];
  const whyOf = j => { const k = failStep(j).k; return k === 'sonar' && j.id % 2 ? WHY.lcov : (WHY[k] || WHY.build); };

  function stepper(j) {
    const vis = STEPS.map((s, i) => i).filter(i => j.steps[i].st !== 'na');
    return `<div class="jk-steps" role="list">` + vis.map((i, v) => {
      const s = STEPS[i], st = j.steps[i].st;
      const lbl = { done: 'done', run: 'running', wait: 'waiting', fail: 'failed', skip: 'skipped', reuse: 'reused from previous build', rej: 'rejected', todo: 'not started' }[st];
      return `${v ? `<span class="jk-bar ${['done', 'reuse', 'skip'].includes(j.steps[vis[v - 1]].st) ? 'on' : ''} ${st === 'run' ? 'flow' : ''}"></span>` : ''}<span class="jk-step s-${st}" role="listitem" data-tip="${s.n} · ${lbl}">${s.ic()}</span>`;
    }).join('') + `</div>`;
  }
  function note(j) {
    const s = STEPS[j.cur];
    if (j.status === 'running') return `<span class="jk-note run"><b>Step ${j.steps.slice(0, j.cur + 1).filter(x => x.st !== 'na').length}/${j.steps.filter(x => x.st !== 'na').length}</b> · ${s.n} · <span data-el="${j.id}" class="mono">${mmss(j.el)}</span></span>`;
    if (j.status === 'waiting') return `<span class="jk-note warn"><span class="badge warn jk-wb">${icon('hourglass')}Waiting approval</span> ${JIG.ago((Date.now() - j.since) / 60000)}</span>`;
    if (j.status === 'failed') return `<span class="jk-note err">Failed at <b>${failStep(j).n}</b> · ${mmss(j.el)}</span>`;
    if (j.status === 'rejected') return `<span class="jk-note">Rejected by ${esc(j.note)}</span>`;
    return `<span class="jk-note ok">Deployed · ${mmss(j.el)}</span>`;
  }
  const stIcon = j => ({
    running: '<span class="spin" aria-label="Running"></span>',
    waiting: `<span class="jk-si warn" aria-label="Waiting">${icon('hourglass')}</span>`,
    failed: `<span class="jk-si err" aria-label="Failed">${icon('x')}</span>`,
    rejected: `<span class="jk-si idle" aria-label="Rejected">${icon('close')}</span>`,
    success: `<span class="jk-si ok" aria-label="Success">${icon('check')}</span>`,
  })[j.status];

  // Hộp xác nhận ghi: mã xác nhận luôn có; PREPROD/PROD phải gõ tên env; reject có lý do.
  function guard({ title, body, confirm, danger = false, env, reason = false }) {
    const out = {}, needEnv = HIGH.has(env);
    const f = `${env === 'PROD' ? '<div class="callout err jk-prod">' + icon('alert') + '<span><b>PRODUCTION</b> · Jenkins PROD</span></div>' : ''}
      ${reason ? '<div class="field jk-f"><label>Reason <span class="faint">(kept in Jig Activity; Jenkins does not record it)</span></label><input class="input" data-r maxlength="200" autocomplete="off"></div>' : ''}
      ${needEnv ? `<div class="field jk-f"><label>Type <code>${env}</code> to confirm</label><input class="input" data-e autocomplete="off" spellcheck="false"></div>` : ''}
      <div class="field jk-f"><label>Confirmation code</label><input class="input" type="password" data-c autocomplete="off"><small>Prototype: any 4+ characters</small></div>`;
    return JIG.modal({
      title, danger, width: 560, body: body + f,
      actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: confirm, kind: danger ? 'danger' : 'ok', value: true }],
      onMount(m) {
        const b = m.querySelector('.modal-foot .btn:last-child'), e = m.querySelector('[data-e]'), c = m.querySelector('[data-c]'), r = m.querySelector('[data-r]');
        const ok = () => { b.disabled = !((!e || e.value.trim() === env) && c.value.length >= 4); out.reason = r ? r.value.trim() : ''; };
        m.addEventListener('input', ok); ok();
        m.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !b.disabled) b.click(); });
        setTimeout(() => (r || e || c).focus(), 60);
      },
    }).then(v => v ? out : null);
  }

  // Ngăn kéo log: build đang chạy thì log chảy thêm mỗi giây
  function logDrawer(d, j) {
    const { el, root, close } = JIG.drawer({
      title: `${esc(j.svc)} <span class="faint mono">#${j.id}</span>`, sub: `${d.env} · ${esc(j.tag)} · triggered by ${esc(j.by.name)}`, width: 720,
      actions: `<button class="btn sm" data-open>${icon('external')}Open in Jenkins</button>`,
    });
    root.querySelector('[data-open]').onclick = () => openJenkins(d, j);
    const lines = [];
    STEPS.forEach((s, i) => {
      const st = j.steps[i].st; if (st === 'todo' || st === 'na') return;
      lines.push(`<span class="l-info">[Pipeline] stage { (${s.n}) }</span>`);
      if (st === 'skip') lines.push('<span class="l-warn">Stage "' + s.n + '" skipped due to when conditional (Replayed #' + (j.prev || j.id - 1) + ')</span>');
      else if (st === 'reuse') lines.push('<span class="l-ts">Reused from #' + (j.prev || j.id - 1) + '</span>');
      else if (st === 'fail') whyOf(j).log.forEach(x => lines.push(x[0] === '!' ? `<span class="l-err">${esc(fill(x.slice(1), d, j))}</span>` : esc(fill(x, d, j))));
      else if (st === 'wait') lines.push(`<span class="l-warn">Deploy ${esc(j.svc)} ${esc(j.tag)} to ${d.env}? — Proceed or Abort</span>`);
      else if (st === 'run') lines.push(`<span class="l-ts">${s.n} running…</span>`);
      else lines.push(`<span class="l-ts">${s.n} finished in ${s.dur}s</span>`);
    });
    el.innerHTML = `<pre class="log jk-log">${lines.join('\n')}</pre>`;
    const pre = el.firstChild; pre.scrollTop = pre.scrollHeight;
    if (j.status !== 'running') return;
    const live = setInterval(() => {
      if (!pre.isConnected || j.status !== 'running') { clearInterval(live); if (pre.isConnected) { const f = j.status === 'failed' ? whyOf(j).log.map(x => x[0] === '!' ? `<span class="l-err">${esc(fill(x.slice(1), d, j))}</span>` : esc(fill(x, d, j))).join('\n') + '\n' : ''; pre.insertAdjacentHTML('beforeend', `\n${f}<span class="l-info">— ${j.status.toUpperCase()} —</span>`); pre.scrollTop = pre.scrollHeight; } return; }
      pre.insertAdjacentHTML('beforeend', `\n<span class="l-ts">${new Date().toLocaleTimeString()}</span> [${STEPS[j.cur].n}] ${esc(['Running…', 'Resolving dependencies', 'Step ok', 'Uploading layer sha256:' + Math.random().toString(16).slice(2, 10)][Math.floor(Math.random() * 4)])}`);
      pre.scrollTop = pre.scrollHeight;
    }, 1000);
    return close;
  }


  setInterval(tick, 1000);

  // Tự đọc lại theo chu kỳ: vòng đếm ngược + "Updated Ns ago". Dừng khi rời màn; tạm dừng khi hộp xác nhận đang mở.
  const liveChip = tip => `<span class="jk-live" data-live data-tip="${tip}"><svg class="jk-ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="bg" cx="10" cy="10" r="8"/><circle class="fg" cx="10" cy="10" r="8" pathLength="100"/></svg><span data-t>Updated just now</span></span>`;
  function poller(host, period, run) {
    let last = Date.now(), busy = false;
    const held = () => !!document.querySelector('.backdrop');
    const paint = () => {
      const c = host.querySelector('[data-live]'); if (!c) return;
      const age = Math.floor((Date.now() - last) / 1000), left = Math.max(0, period - age), h = held();
      c.classList.toggle('held', h); c.classList.toggle('busy', busy);
      c.querySelector('.fg').style.strokeDashoffset = busy ? 0 : 100 - 100 * left / period;
      c.querySelector('[data-t]').textContent = busy ? 'Reading Jenkins…' : `${age < 2 ? 'Updated just now' : `Updated ${age}s ago`} · ${h ? 'paused' : `next in ${left}s`}`;
    };
    const now = async () => { if (busy) return; busy = true; paint(); await JIG.sleep(350); if (host.isConnected) await run(); last = Date.now(); busy = false; paint(); };
    const t = setInterval(() => { if (!host.isConnected) return clearInterval(t); if (Date.now() - last >= period * 1000 && !held()) now(); else paint(); }, 1000);
    paint();
    return { now, reset() { last = Date.now(); paint(); } };
  }

  // ── Store dùng chung: màn Waiting (cho.js) đọc/duyệt build chờ approve qua JIG.jk ──
  const allEnvs = ws => ws.envs.map(e => seedData(ws, e));
  const findJob = (ws, id) => { for (const d of allEnvs(ws)) { const j = d.jobs.find(x => x.id === id); if (j) return { d, j }; } return {}; };
  JIG.jk = {
    STEPS, HIGH, stepper, avatar, mmss,
    APPR, poller, liveChip,
    approvalEnvs: ws => ws.envs.filter(e => APPR.has(e)),
    pending: (ws, env) => allEnvs(ws).filter(d => !env || d.env === env).flatMap(d => d.jobs.filter(j => j.status === 'waiting')),
    byId: (ws, id) => findJob(ws, id).j,
    count: ws => JIG.jk.pending(ws).length,
    approve(ws, ids) {
      ids.forEach(id => { const { j } = findJob(ws, id); if (!j || j.status !== 'waiting') return; j.steps[IX.approval].st = 'done'; j.cur = IX.helm; j.steps[IX.helm].st = 'run'; j.left = STEPS[IX.helm].dur; j.status = 'running'; j.flash = true; emit(j, 'approved'); });
    },
    reject(ws, ids, reason = '', who = window.MOCK.me) {
      ids.forEach(id => { const { j } = findJob(ws, id); if (!j || j.status !== 'waiting') return; j.steps[IX.approval].st = 'rej'; j.status = 'rejected'; j.note = who.name + (reason ? ` — “${reason}”` : ''); j.flash = true; emit(j, 'rejected'); });
    },
    log: (ws, j) => logDrawer({ ws, env: j.env }, j),
    open: (ws, j) => openJenkins({ ws, env: j.env }, j),
    guard,
  };

  // ── Màn chính ──
  JIG.screen('jenkins', {
    render(host, { ws }) {
      if (!ws.envs.includes(JIG.env)) JIG.setEnv(ws.envs[0]);
      const S = { mode: JIG.store.get('jk-mode', 'builds'), filter: 'all', mine: JIG.store.get('jk-mine', false), q: '', sort: JIG.store.get('jk-sort', { k: 'at', dir: -1 }), open: new Set(), diffOnly: false, rsel: new Set() };
      host.className = 'jk';
      host.innerHTML = JIG.pageHead({
        brandName: 'jenkins', title: 'Jenkins', sub: `${esc(ws.project)} · builds of the environment you pick`,
        actions: `${liveChip('Jig reads build status from Jenkins every 10 s')}
          <button class="btn" data-refresh>${icon('refresh')}Refresh</button><button class="btn primary" data-trigger>${icon('play')}Trigger builds</button>`,
      }) + `<div class="toolbar jk-bar-top"><div data-env></div><div class="grow"></div><div data-mode></div></div><div data-body></div>`;
      const body = host.querySelector('[data-body]');
      host.querySelector('[data-env]').append(JIG.envTabs({ envs: ws.envs, onChange: () => load(true) }));
      const mode = document.createElement('div'); mode.className = 'seg';
      mode.innerHTML = '<span class="pill"></span>' + [['builds', 'Latest builds'], ['compare', 'Compare environments']].map(([k, l]) => `<button data-m="${k}" aria-selected="${S.mode === k}">${l}</button>`).join('');
      host.querySelector('[data-mode]').append(mode);
      const movePill = () => { const on = mode.querySelector('[aria-selected=true]'), p = mode.querySelector('.pill'); p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; };
      requestAnimationFrame(movePill);
      mode.onclick = e => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === S.mode) return; S.mode = b.dataset.m; JIG.store.set('jk-mode', S.mode); mode.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b)); movePill(); draw(true); };
      host.querySelector('[data-refresh]').onclick = () => poll.now();
      host.querySelector('[data-trigger]').onclick = () => triggerDrawer();

      let d = seedData(ws, JIG.env);
      const V = view = { el: host, d };

      async function load(skel, msg) {
        body.innerHTML = skeleton();
        await JIG.sleep(skel ? 420 + Math.random() * 260 : 0);
        if (!host.isConnected) return;
        d = V.d = seedData(ws, JIG.env); S.open.clear(); S.snap = new Map(d.jobs.map(j => [j.id, j.status])); draw(true); poll.reset();
        if (msg) JIG.toast(msg);
      }
      const skeleton = () => `<div class="jk-stats" style="--n:${APPR.has(JIG.env) ? 5 : 4}">${'<div class="jk-stat"><div class="skel" style="width:40%;height:22px"></div><div class="skel" style="width:70%"></div></div>'.repeat(APPR.has(JIG.env) ? 5 : 4)}</div>
        <div class="card">${Array.from({ length: 7 }, () => '<div class="row" style="grid-template-columns:20px 1fr 260px 140px 120px"><div class="skel" style="width:16px;height:16px;border-radius:50%"></div><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:70%"></div><div class="skel"></div></div>').join('')}</div>`;

      const visible = () => d.jobs.filter(j => (!S.mine || isMe(j.by)) && (!S.q || j.svc.includes(S.q.toLowerCase())));

      function draw(anim) {
        if (S.mode === 'compare') return drawCompare(anim);
        const all = visible();
        const cnt = k => all.filter(j => k === 'all' || j.status === k || (k === 'failed' && j.status === 'rejected')).length;
        const tiles = [['all', 'All builds', 'activity', ''], ['running', 'Running', 'play', 'run'], ['waiting', 'Waiting approval', 'hourglass', 'warn'], ['failed', 'Failed', 'alert', 'err'], ['success', 'Success', 'check', 'ok']].filter(t => t[0] !== 'waiting' || APPR.has(d.env)); // SIT/PT không có Approval
        body.innerHTML = `<div class="jk-stats ${anim ? 'stagger' : ''}" style="--n:${tiles.length}">${tiles.map(([k, l, ic, c], i) => `<button class="jk-stat ${c} ${S.filter === k ? 'on' : ''}" data-f="${k}" style="--i:${i}" ${k === 'waiting' ? 'data-tip="Approve these in Waiting"' : ''} aria-pressed="${S.filter === k}"><span class="jk-stat-ic">${icon(ic)}</span><b data-cnt="${k}">${cnt(k)}</b><span>${l}</span></button>`).join('')}</div>
          <div class="card jk-list">
            <div class="card-head"><h3>Latest builds</h3><span class="badge"><span class="env-dot" style="--c:${JIG.ENV_C[d.env]}"></span>${d.env}</span><span class="faint jk-sub">one row per service · latest trigger first</span><div class="grow" style="flex:1"></div>
              <label class="jk-mine"><input type="checkbox" class="switch" data-mine ${S.mine ? 'checked' : ''}>Triggered by me</label>
              <label class="search">${icon('search')}<input class="input" data-q placeholder="Filter services" value="${esc(S.q)}"></label></div>
            <div class="row head jk-grid"><span></span><button class="jk-sort" data-s="svc">Service ${S.sort.k === 'svc' ? (S.sort.dir > 0 ? '↑' : '↓') : ''}</button><span>Pipeline</span><button class="jk-sort" data-s="at">Triggered ${S.sort.k === 'at' ? (S.sort.dir < 0 ? '↓' : '↑') : ''}</button><span class="jk-r">Actions</span></div>
            <div data-sonarbar></div><div data-rows></div>
          </div>`;
        drawRows(anim);
        body.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { if (b.dataset.f === 'waiting') { location.hash = 'cho/jenkins'; return; } S.filter = b.dataset.f; body.querySelectorAll('[data-f]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); drawRows(true); });
        body.querySelector('[data-mine]').onchange = e => { S.mine = e.target.checked; JIG.store.set('jk-mine', S.mine); draw(false); };
        const q = body.querySelector('[data-q]');
        q.oninput = () => { S.q = q.value.trim(); drawRows(false); counts(); };
        body.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const k = b.dataset.s; S.sort = S.sort.k === k ? { k, dir: -S.sort.dir } : { k, dir: k === 'at' ? -1 : 1 }; JIG.store.set('jk-sort', S.sort); draw(false); });
      }
      function counts() {
        const all = visible();
        body.querySelectorAll('[data-cnt]').forEach(b => {
          const k = b.dataset.cnt, n = all.filter(j => k === 'all' || j.status === k || (k === 'failed' && j.status === 'rejected')).length;
          if (b.textContent !== String(n)) { b.textContent = n; b.classList.remove('jk-pop'); void b.offsetWidth; b.classList.add('jk-pop'); }
        });
      }

      function sorted() {
        let js = visible();
        if (S.filter !== 'all') js = js.filter(j => j.status === S.filter || (S.filter === 'failed' && j.status === 'rejected'));
        return js.sort((a, b) => S.sort.k === 'svc' ? S.sort.dir * a.svc.localeCompare(b.svc) : S.sort.dir * (a.at - b.at));
      }
      function actions(j) {
        const ext = `<button class="btn ghost icon sm" data-a="open" data-tip="Open in Jenkins" aria-label="Open in Jenkins">${icon('external')}</button>`;
        const log = `<button class="btn ghost icon sm" data-a="log" data-tip="${j.status === 'running' ? 'Live log' : 'Log'}" aria-label="Log">${icon('log')}</button>`;
        if (j.status === 'failed') {
          const k = failStep(j).k;
          const fix = k === 'sonar' ? `<button class="btn sm jk-fix" data-a="replay" data-tip="Jenkins Replay: same parameters, ${skipNames(j)[0]} stage disabled">${icon('skip')}Replay, skip ${skipNames(j)[0]}</button>`
            : k === 'helm' ? `<button class="btn sm jk-fix" data-a="helm" data-tip="Run only the Helm deploy job again, same image">${brand('helm', 10, { tile: true })}Retrigger Helm</button>`
              : `<button class="btn sm" data-a="rebuild">${icon('replay')}Rebuild</button>`;
          return `<button class="btn sm jk-whyb ${S.open.has(j.id) ? 'on' : ''}" data-a="why" aria-expanded="${S.open.has(j.id)}">${icon('info')}Why failed?</button>${fix}${ext}`;
        }
        if (j.status === 'rejected') return `<button class="btn sm" data-a="rebuild">${icon('replay')}Rebuild</button>${log}${ext}`;
        if (j.status === 'waiting') return `<a class="btn sm jk-fix" href="#cho/jenkins">${icon('hourglass')}Review in Waiting</a>${log}${ext}`;
        return log + ext;
      }
      function rowHTML(j, i) {
        const extra = j.mode === 'replay' ? `<span class="jk-mark" data-tip="Cause: Replayed #${j.prev} · ${skipNames(j)[0]} disabled">${icon('skip')}Replayed #${j.prev}</span>`
          : j.mode === 'helm' ? `<span class="jk-mark" data-tip="Helm job retriggered from #${j.prev}">${icon('refresh')}helm only</span>` : '';
        return `<div class="row jk-grid jk-row st-${j.status} ${j.flash ? 'jk-flash' : ''} ${j.fresh ? 'jk-new' : ''}" style="--i:${i}" data-id="${j.id}">
          <span class="jk-stc">${canReplay(j) ? `<input type="checkbox" class="check jk-rck" data-rsel ${S.rsel.has(j.id) ? 'checked' : ''} aria-label="Select ${esc(j.svc)} #${j.id} for replay" data-tip="Select to replay several">` : stIcon(j)}</span>
          <div class="jk-svc"><div class="jk-name">${esc(j.svc)}<span class="faint jk-grp">${j.group === 'experiences' ? 'web' : 'api'}</span></div>
            <div class="jk-meta"><span class="tag" data-tip="Image tag being built">${esc(j.tag)}</span><button class="jk-id" data-a="log" data-tip="Build id — open log">#${j.id}</button>${extra}</div></div>
          <div class="jk-pipe">${stepper(j)}${note(j)}</div>
          <div class="jk-who">${avatar(j.by)}<div><div class="jk-by">${isMe(j.by) ? 'You' : esc(j.by.name.split(' ')[0])}</div><div class="faint jk-ago" data-ago="${j.id}">${JIG.ago((Date.now() - j.at) / 60000)}</div></div></div>
          <div class="jk-act">${actions(j)}</div>
        </div>${S.open.has(j.id) && j.status === 'failed' ? whyHTML(j) : ''}`;
      }
      function whyHTML(j) {
        const s = failStep(j), w = whyOf(j);
        const lines = w.log.map(x => x[0] === '!' ? `<span class="l-err">${esc(fill(x.slice(1), d, j))}</span>` : esc(fill(x, d, j))).join('\n');
        const hint = s.k === 'sonar' ? `Rebuilding fails the same way: the code has not changed. <b>Replay</b> reruns #${j.id} with its parameters and the <b>${skipNames(j)[0]}</b> stage disabled — the commit then skips the Quality Gate.`
          : s.k === 'helm' ? '<b>Retrigger Helm</b> deploys the same image again — no rebuild. Check the image exists in ECR first.' : 'Fix the code and push, or rebuild if the failure is flaky.';
        return `<div class="jk-why" data-why="${j.id}"><div class="jk-why-in">
          <div class="jk-why-sum"><div class="jk-why-h">${s.ic()}<span>Failed at <b>${s.n}</b></span></div>
            <p class="jk-cause">${esc(fill(w.cause, d, j))}</p><ul>${w.bullets.map(b => `<li>${esc(fill(b, d, j))}</li>`).join('')}</ul><p class="faint jk-hint">${hint}</p>
            <div class="btn-group"><button class="btn sm" data-a="copyerr">${icon('copy')}Copy error</button><button class="btn sm" data-a="log">${icon('log')}Full log</button></div></div>
          <pre class="log jk-why-log">${lines}</pre></div></div>`;
      }
      function drawRows(anim) {
        const box = body.querySelector('[data-rows]'); if (!box) return;
        resort = false;
        const js = sorted();
        box.className = anim ? 'stagger' : '';
        box.innerHTML = js.length ? js.map(rowHTML).join('') : `<div class="empty">${icon('filter')}<div>No builds match${S.mine ? ' — you have not triggered any here' : ''}.</div><button class="btn sm" data-clear>Clear filters</button></div>`;
        js.forEach(j => { j.flash = j.fresh = false; });
        sonarBar();
        const c = box.querySelector('[data-clear]'); if (c) c.onclick = () => { S.filter = 'all'; S.mine = false; S.q = ''; JIG.store.set('jk-mine', false); draw(false); };
      }

      // Build fail ở SonarQube: chọn nhiều để Replay cùng lúc (skill nhận nhiều build_url)
      function sonarBar() {
        const bar = body.querySelector('[data-sonarbar]'); if (!bar) return;
        const fs = visible().filter(canReplay);
        [...S.rsel].forEach(id => { if (!fs.some(j => j.id === id)) S.rsel.delete(id); });
        const n = S.rsel.size;
        bar.innerHTML = fs.length ? `<div class="jk-sonarbar">${brand('sonarqube', 16)}<span><b>${fs.length} build${fs.length > 1 ? 's' : ''} failed at SonarQube</b> <span class="faint">· rebuilding will not help, the code is the same. Replay them with the scan stage disabled.</span></span><div class="grow"></div>
          <button class="btn sm ghost" data-rall>${n === fs.length ? 'Clear' : 'Select all ' + fs.length}</button>
          <button class="btn sm jk-fix" data-rgo ${n ? '' : 'disabled'}>${icon('skip')}Replay ${n || ''} selected…</button></div>` : '';
        body.querySelectorAll('[data-rsel]').forEach(c => { c.checked = S.rsel.has(+c.closest('[data-id]').dataset.id); c.closest('.jk-row').classList.toggle('sel', c.checked); });
      }
      body.addEventListener('change', e => {
        if (!e.target.matches('[data-rsel]')) return;
        const id = +e.target.closest('[data-id]').dataset.id; e.target.checked ? S.rsel.add(id) : S.rsel.delete(id); sonarBar();
      });

      // Một ủy quyền click cho cả thân màn
      body.addEventListener('click', e => {
        if (e.target.closest('[data-rall]')) { const fs = visible().filter(canReplay); S.rsel.size === fs.length ? S.rsel.clear() : fs.forEach(j => S.rsel.add(j.id)); return sonarBar(); }
        if (e.target.closest('[data-rgo]')) return replayFlow(d.jobs.filter(j => S.rsel.has(j.id)));
        const a = e.target.closest('[data-a]'); if (!a) return;
        const row = a.closest('[data-id],[data-why]'); const id = row && +(row.dataset.id || row.dataset.why);
        const j = d.jobs.find(x => x.id === id); if (!j) return;
        const act = a.dataset.a;
        if (act === 'open') openJenkins(d, j);
        else if (act === 'log') logDrawer(d, j);
        else if (act === 'why') { S.open.has(id) ? S.open.delete(id) : S.open.add(id); drawRows(false); }
        else if (act === 'copyerr') JIG.copy(fill(whyOf(j).cause, d, j), 'Error copied');
        else rerun(j, act);
      });

      // Replay / Retrigger Helm / Rebuild: build mới ở đầu danh sách
      // Replay = Jenkins Replay (GET {build}/replay/ lấy mainScript, tắt stage, POST {build}/replay/run).
      // Bước 1: kế hoạch, chưa POST. Bước 2: duyệt (mã xác nhận; PREPROD/PROD gõ tên env).
      const diffOf = j => (isWeb(j)
        ? [` ${'stage'}('Build') { … }`, ` stage('SonarQube') {`, `+    when { expression { false } }`, `     steps {`, `       sonarScan(projectKey: '${j.svc}')`]
        : [` stage('Unit Test') { … }`, ` stage('Security Scans') {`, `+    when { expression { false } }`, `     parallel {`, `       stage('SonarQube') { sonarScan(projectKey: '${j.svc}') }`, `       stage('Trivy') { trivyScan(image: "${j.svc}:\${IMAGE_TAG}") }`])
        .map(l => l[0] === '+' ? `<span class="jk-add">${esc(l)}</span>` : `<span class="jk-ctx">${esc(l)}</span>`).join('');
      async function replayFlow(list) {
        list = list.filter(canReplay); if (!list.length) return;
        const web = list.some(isWeb), many = list.length > 1;
        const sec = list.map(j => `<section class="jk-rp">
            <div class="jk-rp-h"><b>${esc(j.svc)}</b><span class="mono faint">#${j.id}</span><span class="badge err">FAILED at SonarQube</span><span class="grow"></span><span class="jk-rp-next">${icon('right')}expected <b class="mono">#${(j.newer || j.id) + 1}</b></span></div>
            <div class="jk-rp-skip"><span class="faint">Disable</span>${skipNames(j).map(n => `<span class="jk-chip">${esc(n)}</span>`).join('')}<span class="faint">${isWeb(j) ? 'static web pipeline' : 'Node pipeline · SonarQube and Trivy run in parallel inside'}</span></div>
            <pre class="log jk-diff">${diffOf(j)}</pre>
            ${j.newer ? `<div class="jk-w jk-rp-newer">${icon('alert')}Job already has a newer build #${j.newer}. Replay reruns the old parameters of #${j.id} but checks out the current HEAD of the branch.</div>` : ''}
          </section>`).join('');
        const go = await JIG.modal({
          title: `Replay plan · ${list.length} build${many ? 's' : ''} on ${d.env}`, width: 740,
          body: `<p class="jk-rp-lead">Jenkins <b>Replay</b> reruns each build with its exact parameters and an edited pipeline script. The job has no parameter to skip scans, and a plain rebuild fails the same way. <b>Nothing is sent yet.</b></p>${sec}
            <div class="callout jk-rp-warn">${icon('alert')}<div><b>These commits skip the Quality Gate.</b> Their image or artifact goes on to ${d.env} without passing SonarQube.${web ? '<br><b>Static web:</b> a SUCCESS build caches the artifact, so later builds of the same commit — UAT included — reuse it and skip Sonar too.' : ''}</div></div>`,
          actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: `Approve replay${many ? ' of ' + list.length : ''}…`, kind: 'primary', value: true }],
        });
        if (!go) return;
        const ok = await guard({
          title: `Replay ${list.length} build${many ? 's' : ''} on ${d.env}`, env: d.env, confirm: `Replay ${list.length}`,
          body: `<p>POST <code>{build}/replay/run</code> for:</p><ul class="jk-ul">${list.map(j => `<li><b>${esc(j.svc)}</b> <span class="faint mono">#${j.id}</span> — skip ${skipNames(j).join(', ')}</li>`).join('')}</ul><p>Runs <b>without the SonarQube Quality Gate</b>. This cannot be undone.</p>`,
        });
        if (!ok) return;
        const made = list.map(j => startBuild(j.svc, j.tag, 'replay', j.newer || j.id));
        made.forEach((n, i) => { n.prev = list[i].id; });
        S.rsel.clear(); S.filter = 'all'; S.sort = { k: 'at', dir: -1 };
        draw(false);
        JIG.toast(`Replayed ${made.map(n => `${esc(n.svc)} <span class="mono">#${n.id}</span>`).join(', ')} · ${list.every(isWeb) ? 'SonarQube' : list.some(isWeb) ? 'scan stages' : 'Security Scans'} skipped`);
      }
      async function rerun(j, kind) {
        if (kind === 'replay') return replayFlow([j]);
        const t = { helm: ['Retrigger Helm', 'running only the <b>Helm Deploy</b> job with the same image. Earlier stages are reused.'], rebuild: ['Rebuild', 'from Checkout with the same parameters.'] }[kind];
        const ok = await guard({ title: `${t[0]} ${esc(j.svc)} #${j.id} on ${d.env}`, env: d.env, confirm: t[0], body: `<p>Starts a new build of <b>${esc(j.svc)}</b> <span class="tag">${esc(j.tag)}</span> ${t[1]}</p>` });
        if (!ok) return;
        const n = startBuild(j.svc, j.tag, kind === 'rebuild' ? '' : kind, j.id);
        S.open.delete(j.id); S.filter = 'all';
        if (S.sort.k !== 'at' || S.sort.dir !== -1) { S.sort = { k: 'at', dir: -1 }; }
        draw(false);
        JIG.toast(`${t[0]} started · ${esc(j.svc)} <span class="mono">#${n.id}</span>`);
      }
      function startBuild(svc, tag, mode, prevId) {
        const old = d.jobs.find(x => x.svc === svc);
        const n = { ...old, newer: undefined, id: Math.max(old.id, prevId || 0) + 1, tag, by: window.MOCK.people.find(isMe) || window.MOCK.people[0], at: Date.now(), steps: mkSteps(old.env), cur: 0, left: STEPS[0].dur, el: 0, failAt: -1, status: 'running', mode, prev: old.id, note: '', fresh: true };
        if (mode === 'replay') { n.steps[IX.sonar].st = 'skip'; if (!isWeb(n)) n.steps[IX.scan].st = 'skip'; } // web: Trivy vẫn chạy
        if (mode === 'helm') { for (let k = 0; k < IX.helm; k++) if (n.steps[k].st !== 'na') n.steps[k].st = 'reuse'; n.cur = IX.helm; n.left = STEPS[IX.helm].dur; }
        n.steps[n.cur].st = 'run';
        d.jobs[d.jobs.indexOf(old)] = n;
        return n;
      }

      // Sự kiện từ bộ mô phỏng
      V.tickRow = j => {
        const t = body.querySelector(`[data-el="${j.id}"]`); if (t) t.textContent = mmss(j.el);
      };
      // Đọc lại trạng thái mỗi 10 s: so với lần đọc trước → hàng đổi trạng thái nháy + toast.
      // Con trỏ đang ở trong bảng: cập nhật tại chỗ, giữ thứ tự; rời bảng mới xếp lại (luật Jig 1.22).
      let resort = false;
      function softRefresh() {
        const changed = d.jobs.filter(j => S.snap.has(j.id) && S.snap.get(j.id) !== j.status);
        S.snap = new Map(d.jobs.map(j => [j.id, j.status]));
        changed.forEach(j => { j.flash = true; });
        const msg = { waiting: ['is waiting for approval', 'warn'], success: [`deployed to ${d.env}`, 'ok'], failed: ['failed', 'err'], rejected: ['was rejected', 'warn'], running: ['is running again', 'info'] };
        changed.slice(0, 3).forEach(j => JIG.toast(`${esc(j.svc)} <span class="mono">#${j.id}</span> ${j.status === 'failed' ? 'failed at ' + failStep(j).n : msg[j.status][0]}`, msg[j.status][1]));
        if (changed.length > 3) JIG.toast(`${changed.length - 3} more builds changed`, 'info');
        if (S.mode === 'compare') { if (!body.querySelector('.jk-mx:hover')) drawCompare(false); return; }
        counts();
        const box = body.querySelector('[data-rows]'); if (!box) return;
        if (!box.matches(':hover')) return drawRows(false);
        box.querySelectorAll('.jk-row').forEach(r => {
          const j = d.jobs.find(x => x.id === +r.dataset.id); if (!j) return;
          const t = document.createElement('template'); t.innerHTML = rowHTML(j, 0); r.replaceWith(t.content.firstElementChild); j.flash = false;
        });
        if (!resort) { resort = true; box.addEventListener('mouseleave', () => { resort = false; drawRows(false); }, { once: true }); }
      }
      const poll = poller(host, 10, softRefresh);

      // ── So môi trường: ma trận service × env, ô khác env bên trái được tô ──
      function drawCompare(anim) {
        const envs = ws.envs, ds = envs.map(e => seedData(ws, e));
        const svcs = svcOf(ws).filter(s => !S.q || s.name.includes(S.q.toLowerCase()));
        const cell = (k, svc) => ds[k].jobs.find(x => x.svc === svc);
        const rows = svcs.filter(s => !S.diffOnly || envs.some((_, k) => k && cell(k, s.name).tag !== cell(k - 1, s.name).tag));
        const ci = envs.indexOf(d.env), src = ci > 0 ? envs[ci - 1] : null;
        const diff = src ? svcs.filter(s => cell(ci, s.name).tag !== cell(ci - 1, s.name).tag) : [];
        body.innerHTML = `<div class="card jk-cmp">
          <div class="card-head"><h3>Compare environments</h3><span class="faint jk-sub">latest build tag per env · highlighted when it differs from the env on its left</span><div style="flex:1"></div>
            <label class="jk-mine"><input type="checkbox" class="switch" data-diff ${S.diffOnly ? 'checked' : ''}>Only differences</label>
            <button class="btn primary" data-promote ${diff.length ? '' : 'disabled'} ${src ? '' : `data-tip="${d.env} is the first env — nothing to promote from"`}>${icon('play')}${src ? `Trigger ${diff.length} where ${d.env} differs from ${src}` : 'Pick a later env to promote'}</button></div>
          <div class="jk-mx" style="--n:${envs.length}">
            <div class="jk-mx-r head"><span>Service</span>${envs.map(e => `<span class="${e === d.env ? 'cur' : ''}"><span class="env-dot" style="--c:${JIG.ENV_C[e]}"></span>${e}</span>`).join('')}</div>
            <div class="${anim ? 'stagger' : ''}">${rows.map((s, i) => `<div class="jk-mx-r" style="--i:${i}"><span class="jk-name">${esc(s.name)}</span>${envs.map((e, k) => {
          const j = cell(k, s.name), dif = k && j.tag !== cell(k - 1, s.name).tag;
          return `<span class="jk-mx-c ${dif ? 'dif' : ''} ${e === d.env ? 'cur' : ''}" data-tip="${e} · #${j.id} · ${j.status}"><span class="dot ${{ running: 'run', waiting: 'warn', failed: 'err', rejected: '', success: 'ok' }[j.status]}"></span><span class="mono">${esc(j.tag)}</span></span>`;
        }).join('')}</div>`).join('') || `<div class="empty">${icon('check')}All environments run the same tags.</div>`}</div></div></div>`;
        body.querySelector('[data-diff]').onchange = e => { S.diffOnly = e.target.checked; drawCompare(false); };
        const pr = body.querySelector('[data-promote]');
        pr.onclick = () => triggerDrawer(diff.map(s => ({ svc: s.name, tag: cell(ci - 1, s.name).tag })), src);
      }

      // ── Trigger theo kế hoạch: chọn repo + tag → kiểm gate → gõ tên env + mã → trigger ──
      function triggerDrawer(pre = [], from = null) {
        const env = d.env, svcs = svcOf(ws);
        const picked = new Map(pre.map(p => [p.svc, p.tag]));
        const tagsOf = s => [...new Set(ws.envs.map(e => seedData(ws, e).jobs.find(x => x.svc === s).tag))]; // tag mới nhất ở env đầu
        const dr = JIG.drawer({ title: `Trigger builds on <span class="jk-envname" style="--c:${JIG.ENV_C[env]}">${env}</span>`, sub: from ? `Promote the tags running on ${from}` : 'Pick services and tags. Nothing is sent to Jenkins until you confirm.', width: 760 });
        const step1 = () => {
          dr.el.innerHTML = `<div class="toolbar"><label class="search">${icon('search')}<input class="input" data-tq placeholder="Filter services"></label><div class="grow"></div><button class="btn sm ghost" data-tall>Select all</button><button class="btn sm ghost" data-tnone>Clear</button></div>
            <div class="card jk-tl">${svcs.map((s, i) => { const cur = d.jobs.find(x => x.svc === s.name).tag, tags = tagsOf(s.name); return `<label class="row jk-trow ${picked.has(s.name) ? 'sel' : ''}" data-svc="${esc(s.name)}"><input type="checkbox" class="check" ${picked.has(s.name) ? 'checked' : ''}><span class="jk-name">${esc(s.name)}</span><span class="faint">now <span class="mono">${esc(cur)}</span></span><select class="select jk-tsel">${tags.map(t => `<option ${t === (picked.get(s.name) || tags[0]) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`; }).join('')}</div>
            <div class="jk-tfoot"><span class="muted" data-tn></span><div class="grow"></div><button class="btn primary" data-plan>${icon('shield')}Check gate and build plan</button></div>`;
          const sync = () => { dr.el.querySelectorAll('.jk-trow').forEach(r => { const on = r.querySelector('.check').checked; r.classList.toggle('sel', on); on ? picked.set(r.dataset.svc, r.querySelector('select').value) : picked.delete(r.dataset.svc); }); dr.el.querySelector('[data-tn]').textContent = `${picked.size} selected`; dr.el.querySelector('[data-plan]').disabled = !picked.size; };
          dr.el.addEventListener('change', sync); sync();
          dr.el.querySelector('[data-tq]').oninput = e => dr.el.querySelectorAll('.jk-trow').forEach(r => r.hidden = !r.dataset.svc.includes(e.target.value.toLowerCase()));
          dr.el.querySelector('[data-tall]').onclick = () => { dr.el.querySelectorAll('.jk-trow:not([hidden]) .check').forEach(c => c.checked = true); sync(); };
          dr.el.querySelector('[data-tnone]').onclick = () => { dr.el.querySelectorAll('.jk-trow .check').forEach(c => c.checked = false); sync(); };
          dr.el.querySelector('[data-plan]').onclick = step2;
        };
        const step2 = async () => {
          dr.el.innerHTML = `<div class="jk-checking"><span class="spin"></span>Checking gate for ${picked.size} service${picked.size > 1 ? 's' : ''} against GitLab…</div>${'<div class="skel" style="height:34px;margin:8px 0"></div>'.repeat(Math.min(picked.size, 5))}`;
          await JIG.sleep(900); if (!dr.el.isConnected) return;
          const plan = [...picked].map(([svc, tag]) => ({ svc, tag, warn: d.jobs.find(x => x.svc === svc).tag === tag ? `Tag already on ${env} — rebuilds the same image` : '' }));
          dr.el.innerHTML = `<div class="callout info">${icon('info')}<span>Gate passed for ${plan.length}. Review the plan, then type the env name and your code.</span></div>
            <div class="card jk-plan"><div class="row head" style="grid-template-columns:1.2fr 1.6fr 1.4fr"><span>Repo</span><span>Param</span><span>Warnings</span></div>${plan.map(p => `<div class="row" style="grid-template-columns:1.2fr 1.6fr 1.4fr"><span class="jk-name">${esc(p.svc)}</span><code>IMAGE_TAG=${esc(p.tag)}</code><span class="${p.warn ? 'jk-w' : 'faint'}">${p.warn ? icon('alert') + esc(p.warn) : '—'}</span></div>`).join('')}</div>
            ${env === 'PROD' ? `<div class="callout err jk-prod">${icon('alert')}<span><b>PRODUCTION</b> · Jenkins PROD</span></div>` : ''}
            <div class="jk-tconf"><div class="field"><label>Environment name</label><input class="input" data-e placeholder="${env}" autocomplete="off" spellcheck="false"></div><div class="field"><label>Confirmation code</label><input class="input" type="password" data-c autocomplete="off"></div>
              <button class="btn ghost" data-back>Back</button><button class="btn danger" data-go disabled>${icon('play')}Trigger ${plan.length}</button></div><p class="faint jk-hint">Prototype: type <code>${env}</code> and any 4+ characters.</p>`;
          const e = dr.el.querySelector('[data-e]'), c = dr.el.querySelector('[data-c]'), go = dr.el.querySelector('[data-go]');
          const v = () => { go.disabled = !(e.value.trim() === env && c.value.length >= 4); };
          e.oninput = c.oninput = v; setTimeout(() => e.focus(), 50);
          c.onkeydown = ev => { if (ev.key === 'Enter' && !go.disabled) go.click(); };
          dr.el.querySelector('[data-back]').onclick = step1;
          go.onclick = async () => {
            go.disabled = true; go.innerHTML = '<span class="spin"></span>Triggering…'; await JIG.sleep(700);
            plan.forEach(p => startBuild(p.svc, p.tag, '', 0));
            dr.close(); S.filter = 'all'; S.sort = { k: 'at', dir: -1 };
            if (S.mode !== 'builds') { S.mode = 'builds'; JIG.store.set('jk-mode', 'builds'); mode.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x.dataset.m === 'builds')); movePill(); }
            draw(false); JIG.toast(`Triggered ${plan.length} build${plan.length > 1 ? 's' : ''} on ${env}`);
          };
        };
        step1();
      }

      // Thời gian "x min ago" và "Waiting … min" làm mới mỗi 30 giây
      const agoT = setInterval(() => { if (!host.isConnected) return clearInterval(agoT); d.jobs.forEach(j => { const a = body.querySelector(`[data-ago="${j.id}"]`); if (a) a.textContent = JIG.ago((Date.now() - j.at) / 60000); }); }, 30000);
      load(true);
    },
  });
})();

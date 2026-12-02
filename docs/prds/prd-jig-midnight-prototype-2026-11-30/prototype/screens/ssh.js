// Màn SSH (tràn màn hình): hàng chọn host + Explorer bên trái, vùng chính là các tab terminal và tab tệp.
// Explorer giữ đủ tính năng của Jig 1.22 (shell.html: hangTep, veCay, menu-cay, st-vet, st-duong, st-q) và thêm:
// Jump into folder (đặt làm gốc, có Up/Back) và tự làm mới mỗi 10 giây giữ nguyên trạng thái.
(() => {
  const { esc, icon } = JIG;
  // Icon riêng của màn (nét, tô currentColor). Đề xuất đưa lên LINE của app.js.
  const P_ = {
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>', back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    jump: '<path d="M9 4v9a3 3 0 0 0 3 3h8"/><path d="m16 12 4 4-4 4"/>', more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>', upload: '<path d="M12 20V8M7 13l5-5 5 5M4 4h16"/>',
    hide: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.9 8.3 2 12 2 12s3.6 6 10 6a9.6 9.6 0 0 0 4.3-1"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', edit: '<path d="M4 6h10M4 12h16M4 18h12"/>',
  };
  const ic = n => P_[n] ? `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P_[n]}</svg>` : icon(n);
  const me = MOCK.me.handle, HOME = '/home/' + me;
  const REFRESH = 10;

  // ── Host: một danh sách, không chia env (chủ dự án chốt 30/11) ──
  const hostsOf = (ws, env) => {
    const p = ws.id === 'cfm' ? 'cfm' : 'eaw', n = env.toLowerCase(), base = { SIT: 21, PT: 31, UAT: 41, PREPROD: 51, PROD: 61 }[env];
    return [
      { id: `${p}-${n}-app-01`, ip: `10.20.${base}.11`, role: 'App · docker', st: 'ok' },
      { id: `${p}-${n}-app-02`, ip: `10.20.${base}.12`, role: 'App · docker', st: env === 'UAT' ? 'warn' : 'ok', note: env === 'UAT' ? 'Disk 86%' : '' },
      { id: `${p}-${n}-worker-01`, ip: `10.20.${base}.21`, role: 'Queue worker', st: 'ok' },
      { id: `${p}-${n}-bastion`, ip: `10.20.${base}.5`, role: 'Bastion', st: env === 'PT' ? 'err' : 'ok', note: env === 'PT' ? 'Unreachable' : '' },
    ].map(h => ({ ...h, env }));
  };

  // ── Hệ tệp giả mỗi host. Thư mục: {n, kids:[]}, tệp: {n, size, text, mtime, lock} ──
  const now = () => Date.now();
  const F = (n, text, extra = {}) => ({ n, text, size: text.length, mtime: now() - Math.random() * 864e5, ...extra });
  const D = (n, kids = []) => ({ n, kids });
  const logText = (svc, n = 14) => Array.from({ length: n }, (_, k) => {
    const ts = new Date(now() - (n - k) * 7e3).toISOString().replace('T', ' ').slice(0, 19), lv = k % 9 === 5 ? 'WARN ' : svc.includes('payment') && k % 9 === 7 ? 'ERROR' : 'INFO ';
    const msg = lv === 'WARN ' ? 'slow query 812ms on lesson_drafts' : lv === 'ERROR' ? 'VNPAY callback rejected: hash mismatch' : ['GET /health 200 3ms', 'POST /graphql 200 41ms', 'consumer: 12 messages acked', 'GET /v1/sessions/active 200 18ms'][k % 4];
    return `${ts} ${lv} ${svc}  ${msg}`;
  }).join('\n') + '\n';
  const makeFs = (ws, h) => {
    const svcs = ws.id === 'cfm' ? ['bff-portal', 'bff-marketplace', 'classsee-adapter', 'store-service'] : ['bff-workshop', 'classroom-session', 'eaw-payment', 'lesson-authoring'];
    return D('', [
      D('etc', [F('hostname', h.id + '\n'), F('os-release', 'NAME="Amazon Linux"\nVERSION="2023"\n')]),
      D('home', [D(me, [
        D('app', [
          D('config', [F('app.yaml', `# Cấu hình chung của ${svcs[0]}\nserver:\n  port: 8080\n  env: ${h.env.toLowerCase()}\nlog:\n  level: info   # 4xx ghi warn\nfeatures:\n  autosave: true\n  autosaveSeconds: 20\n`)]),
          D('logs', [...svcs.map(s => F(s + '.log', logText(s))), F(svcs[0] + '.log.1', logText(svcs[0], 6), { mtime: now() - 2 * 864e5 })]),
          D('public', [F('index.html', `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>${esc(ws.name)} status</title>\n</head>\n<body>\n  <h1>${esc(ws.name)} · ${h.env}</h1>\n  <p>All services are <strong>up</strong>.</p>\n  <ul>\n${svcs.map(s => `    <li>${s}</li>`).join('\n')}\n  </ul>\n</body>\n</html>\n`)]),
          F('.env', 'DATABASE_URL=postgres://…\n', { lock: true }),
          F('README.md', `# ${svcs[0]} on ${h.id}\n\nThis host runs the **${ws.name}** services in Docker.\n\n## Useful commands\n\n- \`docker compose ps\` — what is running\n- \`docker compose logs -f ${svcs[0]}\` — follow the log\n- \`./scripts/deploy.sh <tag>\` — deploy a tag\n\n> Logs rotate every night at 00:00.\n`),
          F('docker-compose.yml', `services:\n${svcs.map((s, i) => `  ${s}:\n    image: registry.corp.example/${s}:${MOCK.tag(i, h.env)}\n    restart: unless-stopped\n    env_file: .env\n    mem_limit: 512m`).join('\n')}\n`),
        ]),
        D('scripts', [F('deploy.sh', '#!/usr/bin/env bash\n# Triển khai một tag lên host này\nset -euo pipefail\nTAG="${1:?usage: deploy.sh <tag>}"\nexport TAG\necho "Deploying $TAG"\ndocker compose pull && docker compose up -d\n'), F('rollback.sh', '#!/usr/bin/env bash\nset -euo pipefail\nPREV=$(cat .last-tag)\n./scripts/deploy.sh "$PREV"\n')]),
        D('tmp'),
        D('.ssh', [F('authorized_keys', 'ssh-ed25519 AAAAC3Nz… ' + me + '@mac\n'), F('config', 'Host *\n  ServerAliveInterval 30\n')]),
        F('.bash_history', 'docker compose ps\ntail -f app/logs/' + svcs[0] + '.log\n'),
        F('notes.md', '# Notes\n\n- Check disk before deploy\n- Ping **Cong** after rollback\n'),
      ]), D('deploy', [F('README', 'Shared deploy user.\n')])]),
      D('var', [D('log', [F('syslog', 'Nov 30 10:31:02 kernel: Out of memory: Killed process 4121 (node)\n'), F('auth.log', 'Accepted publickey for ' + me + ' from 10.8.0.14\n')])]),
    ]);
  };
  const split = p => p.split('/').filter(Boolean);
  const join = (a, b) => (a.replace(/\/$/, '') + '/' + b).replace(/\/+/g, '/');
  const parent = p => p.replace(/\/[^/]+\/?$/, '') || '/';
  const base = p => split(p).pop() || '/';
  const tilde = p => p === HOME ? '~' : p.startsWith(HOME + '/') ? '~' + p.slice(HOME.length) : p;
  const sizeTxt = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  const isDir = n => !!n && Array.isArray(n.kids);
  const natural = (a, b) => (isDir(b) - isDir(a)) || a.n.localeCompare(b.n, 'en', { numeric: true });

  let el, ws, env, hosts, sessions = [], cur = -1, timer = 0, dragging = false;
  const HS = {}; // trạng thái Explorer theo host
  const X = () => { const s = sessions[cur]; return s && HS[s.host]; };
  const getNode = (x, p) => { let n = x.fs; for (const s of split(p)) { n = isDir(n) && n.kids.find(k => k.n === s); if (!n) return null; } return n; };
  const resolve = (from, p) => !p || p === '~' ? HOME : p.startsWith('~') ? HOME + p.slice(1) : p.startsWith('/') ? p : split(from + '/' + p).reduce((a, s) => s === '..' ? parent(a) : s === '.' ? a : join(a, s), '/');
  const hostState = h => HS[h.id] || (HS[h.id] = { fs: makeFs(ws, h), host: h.id, root: HOME, hist: [], open: new Set([HOME + '/app', HOME + '/app/logs']), loaded: new Set([HOME + '/app', HOME + '/app/logs']), sel: '', hidden: false, fresh: new Map(), grew: new Map(), edit: null, scroll: 0, age: 0, n: 0, queue: [] });
  const termTabs = h => sessions.filter(s => s.kind !== 'file' && s.host === h);

  function render(host, ctx) {
    el = host; ws = ctx.ws;
    env = ws.envs[0]; hosts = ws.envs.flatMap(e => hostsOf(ws, e));
    sessions = sessions.filter(s => s.ws === ws.id); cur = Math.min(cur, sessions.length - 1);
    const side = (JIG.store.get('look', {}).sideSide || 'left');
    JIG.fullView(true);
    const sw = JIG.store.get('sh-w', 300), hid = JIG.store.get('sh-hide', false);
    host.innerHTML = `<div class="sh-grid ${side === 'right' ? 'flip' : ''} ${hid ? 'hide' : ''}" style="--sh-w:${sw}px"><aside class="sh-side" aria-label="Host and files">
        <div class="sh-hp"><button class="sh-hp-btn" data-hp aria-haspopup="listbox" aria-expanded="false"><span class="dot" data-hpdot></span><span class="sh-hp-name mono" data-hpname>Choose a host</span><span class="sh-hp-n" data-hpn></span><span class="sh-hp-car">${icon('chevron')}</span></button>
          <div class="sh-hp-menu" data-hpmenu hidden><div class="sh-search"><input class="input" placeholder="Filter hosts" data-hq></div><div class="list" data-hosts></div><div class="sh-hp-foot"><span class="faint" data-hcount></span><button class="btn sm ghost" data-add-host>${icon('plus')}Add host</button></div></div></div>
        <div class="sh-ex" data-ex></div>
      <div class="sh-drag" data-drag title="Drag to resize · double-click to reset"></div></aside>
      <section class="sh-main"><div class="sh-tabs" data-tabs></div><div class="sh-body" data-body></div></section></div>`;
    host.querySelector('[data-add-host]').onclick = addHost;
    const grid = host.querySelector('.sh-grid'), drag = host.querySelector('[data-drag]');
    drag.onpointerdown = e => {
      e.preventDefault(); drag.setPointerCapture(e.pointerId); grid.classList.add('resizing');
      const x0 = e.clientX, w0 = grid.querySelector('.sh-side').offsetWidth, dir = grid.classList.contains('flip') ? -1 : 1;
      drag.onpointermove = m => { const w = Math.max(200, Math.min(520, w0 + (m.clientX - x0) * dir)); grid.style.setProperty('--sh-w', w + 'px'); };
      drag.onpointerup = () => { drag.onpointermove = null; grid.classList.remove('resizing'); JIG.store.set('sh-w', grid.querySelector('.sh-side').offsetWidth); };
    };
    drag.ondblclick = () => { grid.style.setProperty('--sh-w', '300px'); JIG.store.set('sh-w', 300); };
    const toggle = () => { const h = grid.classList.toggle('hide'); JIG.store.set('sh-hide', h); drawTabs(); };
    JIG._shToggle = toggle;
    // Phím tắt của màn: tự gỡ khi rời màn (router không dọn)
    const kb = e => {
      if (!host.isConnected) return removeEventListener('keydown', kb);
      if (document.querySelector('.backdrop')) return;
      const k = e.key.toLowerCase(), m = e.metaKey || e.ctrlKey;
      if (m && k === 'b') { e.preventDefault(); toggle(); }
      else if (m && !e.shiftKey && k === 'p' && X()) { e.preventDefault(); goToFile(); }
      else if (m && e.shiftKey && k === 'f' && X()) { e.preventDefault(); findIn(X().root); }
      else if (m && e.shiftKey && k === 'r' && X()) { e.preventDefault(); openGo(); }
      else if (m && k === 's' && sessions[cur]?.kind === 'file') { e.preventDefault(); saveFile(sessions[cur]); }
    };
    addEventListener('keydown', kb);
    host.querySelector('[data-hq]').oninput = () => drawHosts();
    const btn = host.querySelector('[data-hp]'), menu = host.querySelector('[data-hpmenu]');
    const shut = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = () => { const o = menu.hidden; menu.hidden = !o; btn.setAttribute('aria-expanded', String(o)); if (o) { drawHosts(); setTimeout(() => host.querySelector('[data-hq]').focus(), 20); } };
    const out = e => { if (!host.isConnected) return removeEventListener('pointerdown', out); if (!menu.hidden && !e.target.closest('.sh-hp')) shut(); if (!e.target.closest('.sh-menu')) closeMenu(); };
    const esc2 = e => { if (!host.isConnected) return removeEventListener('keydown', esc2); if (e.key === 'Escape' && !menu.hidden) shut(); };
    addEventListener('pointerdown', out); addEventListener('keydown', esc2);
    menu.addEventListener('click', e => { if (e.target.closest('[data-h]')) shut(); });
    // Đồng hồ làm mới: một interval cho cả màn, tự dừng khi rời màn
    clearInterval(timer); timer = setInterval(tick, 1000);
    drawHosts(); drawTabs(); drawMain(); drawEx();
  }

  // ── Host picker (team-lead dựng, giữ nguyên) ──
  async function drawHosts(load) {
    const box = el.querySelector('[data-hosts]');
    if (load) { box.innerHTML = Array.from({ length: 4 }, () => '<div class="sh-host"><span class="skel" style="width:10px;height:10px;border-radius:50%"></span><div style="flex:1"><div class="skel" style="width:70%"></div><div class="skel" style="width:45%;margin-top:6px"></div></div></div>').join(''); await JIG.sleep(450); }
    const q = (el.querySelector('[data-hq]').value || '').toLowerCase(), list = hosts.filter(h => h.id.includes(q) || h.ip.includes(q));
    el.querySelector('[data-hcount]').textContent = `${list.length} of ${hosts.length} hosts`;
    const ch = sessions[cur] && hosts.find(h => h.id === sessions[cur].host), nT = ch ? termTabs(ch.id).length : 0;
    el.querySelector('[data-hpname]').textContent = ch ? ch.id : 'Choose a host';
    el.querySelector('[data-hpdot]').className = 'dot ' + (ch ? ch.st : '');
    const hn = el.querySelector('[data-hpn]'); hn.textContent = ch ? String(nT) : `${hosts.length} hosts`; hn.classList.toggle('n', !!ch); hn.title = ch ? `${nT} terminal${nT > 1 ? 's' : ''} on this host` : '';
    box.className = 'list stagger';
    box.innerHTML = list.length ? list.map((h, i) => { const live = sessions.some(s => s.host === h.id); return `<button class="sh-host ${live ? 'live' : ''} ${sessions[cur]?.host === h.id ? 'on' : ''}" data-h="${h.id}" style="--i:${i}"><span class="dot ${h.st}"></span><span class="sh-host-t"><b class="mono">${esc(h.id)}</b><small>${h.ip} · ${h.role}${h.note ? ` · <span class="sh-note-${h.st}">${h.note}</span>` : ''}</small></span>${live ? '<span class="badge ok">Open</span>' : `<span class="sh-go">${icon('right')}</span>`}</button>`; }).join('') : `<div class="empty sh-small">${icon('search')}No host matches</div>`;
    box.querySelectorAll('[data-h]').forEach(b => b.onclick = () => connect(hosts.find(h => h.id === b.dataset.h)));
  }

  async function connect(h, cwd) {
    const ex = sessions.findIndex(s => s.host === h.id && s.kind !== 'file');
    if (ex >= 0 && !cwd) { cur = ex; refreshAll(); return; }
    if (h.st === 'err') { JIG.toast(`${esc(h.id)}: connection timed out after 10 s. Check VPN.`, 'err'); return; }
    if (h.env === 'PROD' && ex < 0 && !await JIG.confirm({ title: `Open a terminal on ${esc(h.id)}?`, danger: true, body: '<p>This is a <b>production</b> host. Everything you type is logged.</p>', confirm: 'Connect', typeToConfirm: 'PROD' })) return;
    hostState(h);
    const win = termTabs(h.id).length + 1, s = { ws: ws.id, host: h.id, env: h.env, lines: [], hist: [], hi: 0, cwd: cwd || HOME, busy: true, win };
    sessions.push(s); cur = sessions.length - 1; drawTabs(); drawHosts(); drawEx();
    if (ex >= 0) { s.lines.push(`<span class="faint">tmux: new window ${win}</span>`); s.busy = false; drawTabs(); drawMain(); return s; }
    s.lines.push(`<span class="faint">Connecting to ${esc(h.id)} (${h.ip}) via bastion…</span>`); drawMain();
    await JIG.sleep(500); s.lines.push('<span class="faint">Attached to tmux session <b>jig-' + me + '</b>, window ' + s.win + '</span>'); drawMain();
    await JIG.sleep(350);
    s.lines.push(`Last login: ${new Date(now() - 864e5).toDateString()} from 10.8.0.14`, `<span class="sh-motd">  ${esc(ws.name)} · ${h.env} · ${esc(h.role)} — be kind to this machine</span>`);
    s.busy = false; drawTabs(); drawMain(); drawEx();
    return s;
  }
  const refreshAll = () => { drawTabs(); drawMain(); drawHosts(); drawEx(); };

  // ── Thanh tab: terminal và tệp chung một hàng ──
  function drawTabs() {
    const box = el.querySelector('[data-tabs]');
    const hidden = el.querySelector('.sh-grid').classList.contains('hide');
    box.innerHTML = `<button class="btn sm ghost icon sh-side-btn" data-side data-tip="${hidden ? 'Show' : 'Hide'} Explorer ⌘B" aria-label="Toggle Explorer" aria-pressed="${!hidden}">${icon('folder')}</button>` + sessions.map((s, i) => s.kind === 'file'
      ? `<button class="sh-tab file ${i === cur ? 'on' : ''}" data-t="${i}" title="${esc(s.host + ':' + s.path)}">${ic('file')}<span>${esc(base(s.path))}</span>${s.text !== s.saved ? '<span class="sh-dirty" title="Unsaved changes"></span>' : ''}<span class="sh-x" data-x="${i}" role="button" aria-label="Close file">${icon('x')}</span></button>`
      : `<button class="sh-tab ${i === cur ? 'on' : ''}" data-t="${i}"><span class="env-dot" style="--c:${JIG.ENV_C[s.env]}"></span><span class="mono">${esc(s.host)}</span>${s.win > 1 ? `<span class="faint">:${s.win}</span>` : ''}${s.claude ? '<span class="sh-claude">✻</span>' : ''}${s.busy ? '<span class="spin"></span>' : ''}<span class="sh-x" data-x="${i}" role="button" aria-label="Close session">${icon('x')}</span></button>`).join('')
      + `<button class="sh-tab sh-new" data-new data-tip="New terminal on this host" ${cur < 0 ? 'disabled' : ''}>${icon('plus')}</button><span class="grow"></span>`
      + (sessions[cur] && sessions[cur].kind !== 'file' ? `<button class="btn sm ghost" data-claude>${icon('sparkle')}Ask Claude</button><button class="btn sm ghost icon" data-clear data-tip="Clear" aria-label="Clear">${icon('trash')}</button><button class="btn sm ghost" data-detach>Detach</button>` : '');
    box.querySelector('.sh-tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    box.querySelector('[data-side]').onclick = () => JIG._shToggle();
    box.querySelectorAll('[data-t]').forEach(b => b.onclick = e => { const x = e.target.closest('[data-x]'); if (x) return close(+x.dataset.x); cur = +b.dataset.t; refreshAll(); });
    box.querySelector('[data-new]').onclick = () => { const h = hosts.find(x => x.id === sessions[cur].host); connect(h, sessions[cur].cwd || parent(sessions[cur].path || HOME)); };
    box.querySelector('[data-clear]')?.addEventListener('click', () => { sessions[cur].lines = []; drawMain(); });
    box.querySelector('[data-detach]')?.addEventListener('click', () => { JIG.toast(`Detached. tmux keeps ${esc(sessions[cur].host)} running.`, 'info'); close(cur, true); });
    box.querySelector('[data-claude]')?.addEventListener('click', () => run('claude "why did the app restart?"'));
  }

  async function close(i, quiet) {
    const s = sessions[i];
    if (s.kind === 'file') { if (s.text !== s.saved && !await JIG.confirm({ title: `Discard changes to ${esc(base(s.path))}?`, body: '<p>Your edits are not saved on the host.</p>', confirm: 'Discard', danger: true })) return; }
    else if (!quiet && !await JIG.confirm({ title: `Close ${esc(s.host)}?`, body: '<p>Closing ends the tmux window. Use <b>Detach</b> to keep it running.</p>', confirm: 'Close window', danger: true })) return;
    sessions.splice(i, 1); cur = Math.min(cur, sessions.length - 1); refreshAll();
  }

  function drawMain() {
    const s = sessions[cur];
    if (s?.kind === 'file') return drawEditor(s);
    drawTerm();
  }

  // ── Terminal giả: lệnh đọc từ hệ tệp giả của host ──
  function drawTerm() {
    const t = el.querySelector('[data-body]'), s = sessions[cur], look = JIG.store.get('look', {});
    t.className = 'sh-body sh-term';
    t.style.fontFamily = `'${look.termFont || 'JetBrains Mono'}', var(--mono)`; t.style.fontSize = (look.termSize || 13) + 'px';
    if (!s) { t.innerHTML = `<div class="sh-empty"><div class="sh-empty-ico">${icon('terminal')}</div><b>No terminal open</b><span>Choose a host from the menu above Explorer to open a terminal.</span><span class="faint sh-small">Sessions run in tmux on the host, so closing Jig does not stop them.</span></div>`; return; }
    const prompt = `<span class="sh-p-user">${me}@${esc(s.host)}</span>:<span class="sh-p-cwd">${esc(tilde(s.cwd))}</span>$ `;
    t.innerHTML = `<div class="sh-out">${s.lines.map(l => `<div>${l}</div>`).join('')}${s.busy ? '' : `<div class="sh-line">${prompt}<span class="sh-in-wrap"><span class="sh-typed"></span><span class="sh-cursor"></span></span><input class="sh-in" aria-label="Terminal input" autocomplete="off" spellcheck="false"></div>`}</div>`;
    t.scrollTop = t.scrollHeight;
    const i = t.querySelector('.sh-in'); if (!i) return;
    const typed = t.querySelector('.sh-typed');
    i.oninput = () => typed.textContent = i.value;
    i.onkeydown = e => {
      if (e.key === 'Enter') { run(i.value); }
      if (e.key === 'ArrowUp' && s.hist.length) { e.preventDefault(); s.hi = Math.max(0, s.hi - 1); i.value = s.hist[s.hi] || ''; typed.textContent = i.value; }
      if (e.key === 'ArrowDown' && s.hist.length) { e.preventDefault(); s.hi = Math.min(s.hist.length, s.hi + 1); i.value = s.hist[s.hi] || ''; typed.textContent = i.value; }
      if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); s.lines = []; drawTerm(); }
    };
    t.onclick = () => i.focus();
    i.focus({ preventScroll: true });
  }

  const hlLogLine = l => esc(l).replace(/^(\S+ \S+)/, '<span class="l-ts">$1</span>').replace(/\b(INFO|WARN|ERROR)\b/, m => `<span class="${m === 'INFO' ? 'l-info' : m === 'WARN' ? 'l-warn' : 'l-err'}">${m}</span>`);

  async function run(cmd) {
    const s = sessions[cur]; if (!s || s.busy || s.kind === 'file') return;
    const x = HS[s.host];
    cmd = cmd.trim();
    s.lines.push(`<span class="sh-p-user">${me}@${esc(s.host)}</span>:<span class="sh-p-cwd">${esc(tilde(s.cwd))}</span>$ ${esc(cmd)}`);
    if (cmd) { s.hist.push(cmd); s.hi = s.hist.length; }
    const [c, ...a] = cmd.split(/\s+/), arg = a.filter(v => !v.startsWith('-')).pop() || '';
    const out = [];
    if (!c) { }
    else if (c === 'help') out.push('<span class="faint">Try: ls · cd app · pwd · tail app/logs/&lt;file&gt; · cat README.md · touch &lt;file&gt; · docker ps · uptime · df -h · claude · clear · exit</span>');
    else if (c === 'pwd') out.push(esc(s.cwd));
    else if (c === 'whoami') out.push(me);
    else if (c === 'clear') { s.lines = []; drawTerm(); return; }
    else if (c === 'cd') { const p = resolve(s.cwd, arg), n = getNode(x, p); if (isDir(n)) s.cwd = p; else out.push(`bash: cd: ${esc(arg)}: No such file or directory`); }
    else if (c === 'ls') { const n = getNode(x, resolve(s.cwd, arg)); out.push(isDir(n) ? n.kids.filter(k => a.includes('-a') || !k.n.startsWith('.')).sort(natural).map(k => isDir(k) ? `<span class="sh-d">${esc(k.n)}/</span>` : `<span class="sh-f">${esc(k.n)}</span>`).join('  ') : `ls: cannot access '${esc(arg)}': No such file or directory`); }
    else if (c === 'uptime') out.push(` ${new Date().toTimeString().slice(0, 8)} up 23 days,  4:12,  2 users,  load average: 0.42, 0.38, 0.35`);
    else if (c === 'df') out.push('Filesystem      Size  Used Avail Use% Mounted on', `/dev/nvme0n1p1   80G   ${s.host.includes('app-02') && s.env === 'UAT' ? '69G   11G  86%' : '31G   49G  39%'} /`);
    else if (c === 'docker' && a[0] === 'ps') { out.push('<b>CONTAINER ID   IMAGE                                   STATUS          NAMES</b>'); getNode(x, HOME + '/app/logs').kids.filter(k => /^[a-z-]+\.log$/.test(k.n)).slice(0, 4).map(k => k.n.replace('.log', '')).forEach((v, k) => out.push(`${(0xa1b2c3 + k * 4111).toString(16)}         ${(v + ':' + MOCK.tag(k, s.env)).padEnd(38)}  <span class="ok">Up ${2 + k} days</span>      ${v}`)); }
    else if (c === 'tail' || c === 'cat') {
      const p = resolve(s.cwd, arg), n = getNode(x, p);
      if (n?.lock) out.push('<span class="l-err">Jig hides .env on hosts. Use Secrets to read config.</span>');
      else if (n && !isDir(n)) { const ls = n.text.replace(/\n$/, '').split('\n'); (c === 'tail' ? ls.slice(-10) : ls).forEach(l => out.push(/\.log/.test(p) ? hlLogLine(l) : esc(l))); }
      else out.push(`${esc(c)}: ${esc(arg || 'missing file operand')}: ${isDir(n) ? 'Is a directory' : 'No such file or directory'}`);
    }
    else if (c === 'touch' && arg) { const p = resolve(s.cwd, arg), d = getNode(x, parent(p)); if (isDir(d) && !getNode(x, p)) { d.kids.push(F(base(p), '', { mtime: now() })); x.fresh.set(p, now()); } }
    else if (c === 'claude') {
      s.busy = true; drawTabs(); drawTerm();
      s.lines.push(`<span class="sh-claude">✻ Claude Code</span> <span class="faint">in ${esc(tilde(s.cwd))} · reading logs on this host…</span>`); drawTerm(); await JIG.sleep(900);
      s.lines.push('<span class="sh-claude">✻</span> The container restarted at 10:31 after the OOM killer stopped it (limit 512 MiB).', '<span class="sh-claude">✻</span> Memory grew after <code>lesson_drafts</code> autosave shipped. Suggest raising the limit to 768 MiB or paging the query.');
      s.busy = false; drawTabs(); drawTerm(); return;
    }
    else if (c === 'exit') { s.lines.push('<span class="faint">logout</span>'); drawTerm(); await JIG.sleep(300); return close(cur, true); }
    else if (['rm', 'reboot', 'shutdown', 'sudo'].includes(c)) out.push(`<span class="l-warn">Jig prototype: "${esc(c)}" is not simulated.</span>`);
    else out.push(`bash: ${esc(c)}: command not found`);
    s.lines.push(...out); drawTerm();
  }

  // Mở terminal mới ở thư mục, tuỳ chọn chạy claude ngay (Jig: moTermTai / moClaudeTai)
  async function termHere(p, claude) {
    const s0 = sessions[cur], h = hosts.find(x => x.id === s0.host);
    const s = await connect(h, p); if (!s) return;
    s.lines.push(`<span class="faint">cd ${esc(tilde(p))}</span>`);
    if (claude) { s.claude = true; drawTabs(); await run('claude'); } else drawMain();
  }

  // ── Explorer ──
  function drawEx() {
    const box = el.querySelector('[data-ex]'), x = X();
    if (!x) { box.innerHTML = `<div class="sh-ex-empty">${icon('folder')}<b>Explorer</b><span>Files of the host show here once a terminal is open.</span></div>`; return; }
    const segs = split(x.root), all = [{ n: '/', p: '/' }, ...segs.map((s, i) => ({ n: s, p: '/' + segs.slice(0, i + 1).join('/') }))];
    // Dưới thư mục nhà thì breadcrumb bắt đầu từ ~
    const crumbs = x.root === HOME || x.root.startsWith(HOME + '/') ? all.slice(all.findIndex(c => c.p === HOME)) : all;
    // Cắt ở giữa khi dài: giữ gốc và hai đoạn cuối (Jig: st-vet)
    const shown = crumbs.length > 4 ? [crumbs[0], { n: '…', p: crumbs[crumbs.length - 3].p, cut: crumbs.slice(1, -2).map(c => c.n).join('/') }, ...crumbs.slice(-2)] : crumbs;
    box.innerHTML = `<div class="sh-ex-h"><b>Explorer</b><span class="sh-count" data-count></span><span class="grow"></span>
        <button class="btn sm ghost" data-find aria-haspopup="menu" data-tip="Go to File ⌘P · Find in Folder ⌘⇧F">${icon('search')}Find</button>
        <button class="btn sm ghost icon" data-hidden aria-pressed="${x.hidden}" data-tip="${x.hidden ? 'Hide' : 'Show'} hidden files" aria-label="Show hidden files">${x.hidden ? icon('eye') : ic('hide')}</button>
        <button class="btn sm ghost icon" data-more aria-haspopup="menu" data-tip="More" aria-label="More actions">${ic('more')}</button></div>
      <div class="sh-path"><button class="btn sm ghost icon" data-back ${x.hist.length ? '' : 'disabled'} data-tip="Back" aria-label="Back">${ic('back')}</button><button class="btn sm ghost icon" data-upl ${x.root === '/' ? 'disabled' : ''} data-tip="Up one level" aria-label="Up one level">${ic('up')}</button>
        <nav class="sh-crumbs" data-crumbs aria-label="Folder path">${shown.map((c, i) => `${i > 0 && shown[0].p !== '/' || i > 1 ? '<span class="sh-sep">/</span>' : ''}<button class="sh-crumb ${i === shown.length - 1 ? 'on' : ''}" data-cr="${esc(c.p)}" ${c.cut ? `title="${esc(c.cut)}"` : `title="${esc(c.p)}"`}>${esc(c.p === HOME ? '~' : c.n)}</button>`).join('')}</nav>
        <button class="btn sm ghost icon" data-go data-tip="Go to Folder ⌘⇧R" aria-label="Go to folder">${ic('pencil')}</button></div>
      <div class="sh-goto" data-goto hidden><input class="input mono" data-gi role="combobox" aria-label="Go to folder" aria-autocomplete="list" spellcheck="false" autocomplete="off" placeholder="Path · Tab suggests folders"><div class="sh-sug" data-sug hidden role="listbox"></div><p class="sh-goerr" data-goerr hidden></p></div>
      <div class="sh-tree" data-tree role="tree" aria-label="Files on ${esc(x.host)}"></div>
      <div class="sh-q" data-q></div>
      <div class="sh-upd" data-upd><span class="sh-ring" data-ring></span><span data-updt>Updated just now</span><span class="grow"></span><button class="btn sm ghost icon" data-refresh data-tip="Refresh now" aria-label="Refresh now">${icon('refresh')}</button></div>
      <input type="file" multiple hidden data-file-in>`;
    box.querySelector('[data-find]').onclick = e => menu(e.currentTarget, [{ l: 'Go to File…', k: '⌘P', f: goToFile }, { l: 'Find in Folder…', k: '⌘⇧F', f: () => findIn(x.root) }]);
    box.querySelector('[data-hidden]').onclick = () => { x.hidden = !x.hidden; drawEx(); JIG.toast(x.hidden ? 'Showing hidden files' : 'Hiding hidden files', 'info'); };
    box.querySelector('[data-more]').onclick = e => menu(e.currentTarget, ctxItems(x.root, true));
    box.querySelector('[data-back]').onclick = () => { if (x.hist.length) setRoot(x.hist.pop(), true); };
    box.querySelector('[data-upl]').onclick = () => setRoot(parent(x.root));
    box.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => b.dataset.cr !== x.root && setRoot(b.dataset.cr));
    box.querySelector('[data-go]').onclick = openGo;
    box.querySelector('[data-refresh]').onclick = () => refresh(true);
    box.querySelector('[data-file-in]').onchange = e => { enqueue([...e.target.files].map(f => ({ name: f.name, size: f.size })), box.dataset.upTo || x.root); e.target.value = ''; };
    wireGo(box, x);
    drawTree(); drawQueue(); paintUpd();
  }

  function setRoot(p, fromBack) {
    const x = X(); if (!x || !isDir(getNode(x, p))) return JIG.toast('No such folder: ' + esc(p), 'err');
    if (!fromBack && p !== x.root) x.hist.push(x.root);
    x.root = p; x.open.add(p); x.loaded.add(p); x.sel = ''; x.scroll = 0; drawEx();
    el.querySelector('.sh-tree')?.classList.add('sh-rooted');
  }

  // Dòng hiển thị của cây: duyệt các thư mục đang mở
  function rows(x) {
    const out = [], vis = k => x.hidden || !k.n.startsWith('.');
    const walk = (dir, depth) => {
      const n = getNode(x, dir);
      if (x.edit && x.edit.kind !== 'rename' && x.edit.parent === dir) out.push({ input: true, depth });
      for (const k of n.kids.filter(vis).sort(natural)) {
        const p = join(dir, k.n);
        out.push({ p, node: k, depth, dir: isDir(k), input: x.edit?.kind === 'rename' && x.edit.path === p });
        if (isDir(k) && x.open.has(p)) {
          if (!x.loaded.has(p)) out.push({ note: 'Reading…', depth: depth + 1 });
          else if (!k.kids.filter(vis).length && !(x.edit && x.edit.parent === p)) out.push({ note: 'This folder is empty.', depth: depth + 1 });
          else walk(p, depth + 1);
        }
      }
    };
    walk(x.root, 0);
    return out;
  }

  function drawTree() {
    const x = X(), tree = el.querySelector('[data-tree]'); if (!x || !tree) return;
    const hadFocus = tree.contains(document.activeElement) && !document.activeElement.matches('input');
    const dirtyPaths = new Set(sessions.filter(s => s.kind === 'file' && s.host === x.host && s.text !== s.saved).map(s => s.path));
    const list = rows(x), t = now();
    tree.innerHTML = list.map(r => {
      const pad = `style="--d:${r.depth}"`;
      if (r.note) return `<p class="sh-note" ${pad}>${r.note === 'Reading…' ? '<span class="spin"></span>' : ''}${r.note}</p>`;
      if (r.input) { const e = x.edit; return `<div class="sh-inrow" ${pad}><span class="sh-car"></span>${e.kind === 'dir' || (e.kind === 'rename' && e.dir) ? icon('folder') : ic('file')}<input class="input mono sh-name" data-name value="${esc(e.value || '')}" aria-label="${e.kind === 'rename' ? 'New name' : e.kind === 'dir' ? 'Folder name' : 'File name'}" aria-invalid="${!!e.err}" spellcheck="false" autocomplete="off">${e.err ? `<p class="sh-inerr" role="alert">${esc(e.err)}</p>` : ''}</div>`; }
      const n = r.node, fresh = x.fresh.has(r.p) && t - x.fresh.get(r.p) < 6000, grew = x.grew.has(r.p) && t - x.grew.get(r.p) < 2500;
      const ico = r.dir ? icon('folder') : n.lock ? icon('lock') : /\.log(\.\d+)?$|syslog/.test(r.p) ? icon('log') : ic('file');
      const title = [n.n, r.dir ? `${n.kids.length} item${n.kids.length === 1 ? '' : 's'}` : sizeTxt(n.size), new Date(n.mtime || t).toLocaleString('en-GB')].join(' · ');
      return `<div class="sh-row ${r.dir ? 'dir' : ''} ${x.open.has(r.p) ? 'open' : ''} ${x.sel === r.p ? 'sel' : ''} ${fresh ? 'fresh' : ''} ${n.lock ? 'lock' : ''} ${n.n.startsWith('.') ? 'dotf' : ''} ${isOpenFile(x, r.p) ? 'shown' : ''}" role="treeitem" ${r.dir ? `aria-expanded="${x.open.has(r.p)}"` : ''} aria-selected="${x.sel === r.p}" tabindex="${x.sel === r.p ? 0 : -1}" data-p="${esc(r.p)}" ${pad} title="${esc(title)}">
        <span class="sh-car">${r.dir ? icon('right') : ''}</span>${ico}<span class="sh-nm">${esc(n.n)}</span>${dirtyPaths.has(r.p) ? '<span class="sh-dirty" title="Unsaved changes"></span>' : ''}${fresh ? '<span class="sh-newb">new</span>' : ''}
        ${r.dir ? '' : `<span class="sh-sz ${grew ? 'grew' : ''}">${sizeTxt(n.size)}</span>`}
        <span class="sh-acts">${r.dir ? `<button data-a="jump" data-tip="Jump into folder" aria-label="Jump into ${esc(n.n)}">${ic('jump')}</button><button data-a="term" data-tip="Open terminal here" aria-label="Open terminal in ${esc(n.n)}" class="mono">&gt;_</button><button data-a="claude" data-tip="Open Claude here" aria-label="Open Claude in ${esc(n.n)}" class="sh-cl">✻</button>` : ''}<button data-a="dl" data-tip="Download${r.dir ? ' as .tar.gz' : ''}" aria-label="Download ${esc(n.n)}">${icon('download')}</button></span></div>`;
    }).join('') || `<p class="sh-note">This folder is empty.</p>`;
    const cnt = list.filter(r => r.p).length; el.querySelector('[data-count]').textContent = `${cnt} item${cnt === 1 ? '' : 's'}`;
    tree.scrollTop = x.scroll;
    if (!tree.querySelector('[tabindex="0"]')) tree.querySelector('.sh-row')?.setAttribute('tabindex', '0');
    if (hadFocus) tree.querySelector('.sh-row.sel')?.focus({ preventScroll: true });
    wireTree(tree, x);
    const ni = tree.querySelector('[data-name]');
    if (ni) { ni.focus(); const dot = ni.value.lastIndexOf('.'); ni.setSelectionRange(0, dot > 0 && x.edit.kind !== 'dir' ? dot : ni.value.length); wireName(ni, x); }
  }
  const isOpenFile = (x, p) => sessions[cur]?.kind === 'file' && sessions[cur].host === x.host && sessions[cur].path === p;

  function wireTree(tree, x) {
    tree.onscroll = () => { x.scroll = tree.scrollTop; };
    tree.onclick = e => {
      const row = e.target.closest('.sh-row'); if (!row) return; const p = row.dataset.p, a = e.target.closest('[data-a]')?.dataset.a;
      select(p, row);
      if (a === 'jump') return setRoot(p);
      if (a === 'term') return termHere(p);
      if (a === 'claude') return termHere(p, true);
      if (a === 'dl') return download(p);
      activate(p);
    };
    tree.oncontextmenu = e => { e.preventDefault(); const row = e.target.closest('.sh-row'); if (row) select(row.dataset.p, row); menu({ x: e.clientX, y: e.clientY }, ctxItems(row ? row.dataset.p : x.root, !row)); };
    tree.onkeydown = e => {
      if (e.target.matches('input')) return;
      const rs = [...tree.querySelectorAll('.sh-row')], i = rs.findIndex(r => r.dataset.p === x.sel), r = rs[i];
      const go = j => { const n = rs[Math.max(0, Math.min(rs.length - 1, j))]; if (n) { select(n.dataset.p, n); n.focus(); n.scrollIntoView({ block: 'nearest' }); } };
      const m = e.metaKey || e.ctrlKey;
      if (e.key === 'ArrowDown') { e.preventDefault(); go(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); go(i - 1); }
      else if (e.key === 'Home') { e.preventDefault(); go(0); } else if (e.key === 'End') { e.preventDefault(); go(rs.length - 1); }
      else if (e.key === 'ArrowRight' && r?.classList.contains('dir')) { e.preventDefault(); if (!x.open.has(x.sel)) activate(x.sel); else go(i + 1); }
      else if (e.key === 'ArrowLeft' && r) { e.preventDefault(); if (r.classList.contains('dir') && x.open.has(x.sel)) activate(x.sel); else { const pp = parent(x.sel), pr = rs.findIndex(n => n.dataset.p === pp); if (pr >= 0) go(pr); } }
      else if (e.key === 'Enter' && r) { e.preventDefault(); activate(x.sel); }
      else if (e.key === 'F2' && r) { e.preventDefault(); startEdit('rename', x.sel); }
      else if (m && e.key === 'Backspace' && r) { e.preventDefault(); del(x.sel); }
      else if (m && e.altKey && e.code === 'KeyC' && r) { e.preventDefault(); JIG.copy(x.sel, 'Path copied'); }
    };
    // Kéo tệp từ Finder thả vào thư mục (Jig: st-q, hàng đợi upload)
    const target = ev => { const row = ev.target.closest('.sh-row'); return !row ? x.root : row.classList.contains('dir') ? row.dataset.p : parent(row.dataset.p); };
    const clear = () => { dragging = false; tree.classList.remove('drop'); tree.querySelectorAll('.dropto').forEach(n => n.classList.remove('dropto')); };
    tree.ondragover = e => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); dragging = true; tree.classList.add('drop'); const t = target(e); tree.querySelectorAll('.sh-row.dropto').forEach(n => n.classList.remove('dropto')); tree.querySelector(`.sh-row[data-p="${CSS.escape(t)}"]`)?.classList.add('dropto'); };
    tree.ondragleave = e => { if (!tree.contains(e.relatedTarget)) clear(); };
    tree.ondrop = e => { e.preventDefault(); const t = target(e); clear(); enqueue([...e.dataTransfer.files].map(f => ({ name: f.name, size: f.size })), t); };
  }

  function select(p, row) {
    const x = X(); x.sel = p;
    el.querySelectorAll('.sh-row').forEach(n => { const on = n.dataset.p === p; n.classList.toggle('sel', on); n.setAttribute('aria-selected', on); n.tabIndex = on ? 0 : -1; });
    if (row && document.activeElement !== row) row.focus({ preventScroll: true });
  }

  async function activate(p) {
    const x = X(), n = getNode(x, p); if (!n) return;
    if (!isDir(n)) return openFile(p);
    if (x.open.has(p)) { x.open.delete(p); drawTree(); return; }
    x.open.add(p);
    if (!x.loaded.has(p)) { drawTree(); await JIG.sleep(380); x.loaded.add(p); }
    drawTree();
  }

  // ── Menu nổi chung: nút Find, ⋯, chuột phải ──
  let menuEl = null;
  function closeMenu() { menuEl?.remove(); menuEl = null; }
  function menu(at, items) {
    closeMenu();
    const m = menuEl = document.createElement('div'); m.className = 'sh-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = items.map((it, i) => it.sep ? '<hr>' : `<button role="${it.check != null ? 'menuitemcheckbox' : 'menuitem'}" ${it.check != null ? `aria-checked="${it.check}"` : ''} data-i="${i}" class="${it.danger ? 'danger' : ''}" ${it.off ? 'disabled' : ''}><span class="sh-mi">${it.check ? icon('check') : ''}</span><span>${it.l}</span>${it.k ? `<kbd>${it.k}</kbd>` : ''}</button>`).join('');
    document.body.append(m);
    const btn = !!at.getBoundingClientRect, r = btn ? at.getBoundingClientRect() : { left: at.x, right: at.x, bottom: at.y };
    const w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    m.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.bottom + (btn ? 4 : 0))) + 'px';
    m.onclick = e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; closeMenu(); items[+b.dataset.i].f(); };
    m.onkeydown = e => { const bs = [...m.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); } if (e.key === 'Escape') { closeMenu(); } };
    m.querySelector('button:not(:disabled)')?.focus();
  }

  // Menu chuột phải như Jig (menu-cay). Đứng ở tệp thì thao tác thư mục áp vào thư mục chứa nó (Jig: dichCay)
  function ctxItems(p, isRoot) {
    const x = X(), n = getNode(x, p), dir = isDir(n) ? p : parent(p);
    return [
      { l: 'Go to File…', k: '⌘P', f: goToFile }, { l: 'Find in Folder…', k: '⌘⇧F', f: () => findIn(dir) },
      { sep: 1 },
      { l: 'New File', f: () => startEdit('file', dir) }, { l: 'New Folder', f: () => startEdit('dir', dir) },
      { l: 'Upload Files', f: () => { el.querySelector('[data-ex]').dataset.upTo = dir; el.querySelector('[data-file-in]').click(); } },
      { sep: 1 },
      { l: 'Open Terminal in Folder', f: () => termHere(dir) }, { l: 'Open Claude in Folder', f: () => termHere(dir, true) },
      { l: 'Set as Tree Root', off: dir === x.root, f: () => setRoot(dir) },
      ...(isRoot ? [{ sep: 1 }, { l: 'Show Hidden Files', check: x.hidden, f: () => { x.hidden = !x.hidden; drawEx(); } }, { l: 'Refresh now', f: () => refresh(true) }] : [
        { sep: 1 }, { l: 'Rename', k: 'F2', f: () => startEdit('rename', p) }, { l: 'Delete', k: '⌘⌫', danger: true, f: () => del(p) }, { l: 'Copy Path', k: '⌘⌥C', f: () => JIG.copy(p, 'Path copied') }, { l: 'Download', f: () => download(p) }]),
    ];
  }

  // ── Ô nhập tên tại chỗ: New File, New Folder, Rename ──
  function startEdit(kind, p) {
    const x = X(); const n = getNode(x, p);
    if (kind === 'rename') x.edit = { kind, path: p, parent: parent(p), value: n.n, dir: isDir(n) };
    else { x.edit = { kind, parent: p, value: '' }; x.open.add(p); x.loaded.add(p); }
    drawTree(); paintUpd();
  }
  function wireName(i, x) {
    const done = () => {
      const e = x.edit, v = i.value.trim(), d = getNode(x, e.parent);
      const err = !v ? 'Type a name.' : /[/\0]/.test(v) ? 'A name cannot contain /.' : v === '.' || v === '..' ? 'This name is reserved.' : d.kids.some(k => k.n === v && !(e.kind === 'rename' && k.n === base(e.path))) ? `${v} already exists here.` : '';
      if (err) { e.err = err; e.value = i.value; drawTree(); return; }
      const p = join(e.parent, v);
      if (e.kind === 'rename') { const n = getNode(x, e.path); if (n.n !== v) { n.n = v; sessions.forEach(s => { if (s.kind === 'file' && s.host === x.host && s.path === e.path) s.path = p; }); if (x.open.has(e.path)) { x.open.delete(e.path); x.open.add(p); } JIG.toast(`Renamed to ${esc(v)}`); } }
      else { d.kids.push(e.kind === 'dir' ? D(v) : F(v, '', { mtime: now() })); x.fresh.set(p, now()); if (e.kind === 'dir') x.loaded.add(p); }
      x.edit = null; x.sel = p; drawTree(); drawTabs(); paintUpd(); el.querySelector('.sh-row.sel')?.focus();
      if (e.kind === 'file') openFile(p);
    };
    i.onkeydown = e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); done(); } if (e.key === 'Escape') { e.preventDefault(); x.edit = null; drawTree(); paintUpd(); el.querySelector('.sh-row.sel')?.focus(); } };
    i.oninput = () => { x.edit.value = i.value; if (x.edit.err) { x.edit.err = ''; i.removeAttribute('aria-invalid'); i.parentElement.querySelector('.sh-inerr')?.remove(); } };
    i.onblur = () => setTimeout(() => { if (x.edit && document.activeElement !== i && i.isConnected && !document.querySelector('.backdrop')) { x.edit = null; drawTree(); paintUpd(); } }, 120);
  }

  async function del(p) {
    const x = X(), n = getNode(x, p), d = isDir(n);
    if (!await JIG.confirm({ title: `Delete ${esc(n.n)}?`, danger: true, body: `<p>This deletes <code>${esc(tilde(p))}</code>${d ? ` and the <b>${n.kids.length} item${n.kids.length === 1 ? '' : 's'}</b> in it` : ''} on <b>${esc(x.host)}</b>. It cannot be undone.</p>`, confirm: 'Delete' })) return;
    el.querySelector(`.sh-row[data-p="${CSS.escape(p)}"]`)?.classList.add('gone'); await JIG.sleep(380);
    const pd = getNode(x, parent(p)); pd.kids = pd.kids.filter(k => k !== n);
    const keep = sessions[cur];
    sessions = sessions.filter(s => !(s.kind === 'file' && s.host === x.host && (s.path === p || s.path.startsWith(p + '/'))));
    cur = Math.max(sessions.indexOf(keep), Math.min(cur, sessions.length - 1)); if (!sessions.length) cur = -1; x.sel = '';
    refreshAll(); JIG.toast(`Deleted ${esc(n.n)}`, 'info');
  }

  function download(p) {
    const x = X(), n = getNode(x, p);
    if (isDir(n)) { JIG.toast(`Packing ${esc(n.n)}.tar.gz…`, 'info'); setTimeout(() => JIG.toast(`${esc(n.n)}.tar.gz saved to Downloads`), 900); return; }
    if (n.lock) return JIG.toast('Jig does not download .env files. Use Secrets.', 'warn');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([n.text], { type: 'text/plain' })); a.download = n.n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    JIG.toast(`${esc(n.n)} saved to Downloads`);
  }

  // ── Go to Folder: Tab gợi ý thư mục, Enter đi tới (Jig: st-duong, st-goi) ──
  function openGo() {
    const x = X(); if (!x) return;
    if (el.querySelector('.sh-grid').classList.contains('hide')) JIG._shToggle();
    const g = el.querySelector('[data-goto]'), i = g.querySelector('[data-gi]');
    g.hidden = false; el.querySelector('.sh-path').hidden = true; i.value = tilde(x.root) + '/'; i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  }
  function wireGo(box, x) {
    const g = box.querySelector('[data-goto]'), i = g.querySelector('[data-gi]'), sug = g.querySelector('[data-sug]'), er = g.querySelector('[data-goerr]');
    let opts = [], k = -1;
    const shut = () => { g.hidden = true; sug.hidden = true; er.hidden = true; box.querySelector('.sh-path').hidden = false; };
    const suggest = () => {
      const v = i.value, dirPart = v.endsWith('/') ? v : v.replace(/[^/]*$/, ''), pre = v.slice(dirPart.length), d = getNode(x, resolve(x.root, dirPart || '.'));
      opts = isDir(d) ? d.kids.filter(c => isDir(c) && c.n.startsWith(pre) && (x.hidden || !c.n.startsWith('.') || pre.startsWith('.'))).sort(natural).map(c => dirPart + c.n + '/') : [];
      if (opts.length === 1) { i.value = opts[0]; sug.hidden = true; er.hidden = true; return; }
      k = -1; sug.hidden = !opts.length; sug.innerHTML = opts.map((o, j) => `<button role="option" data-o="${j}" class="mono">${icon('folder')}${esc(o)}</button>`).join('');
      er.hidden = !!opts.length; er.textContent = opts.length ? '' : 'No folder starts with that.';
    };
    sug.onmousedown = e => e.preventDefault();
    sug.onclick = e => { const b = e.target.closest('[data-o]'); if (b) { i.value = opts[+b.dataset.o]; i.focus(); suggest(); } };
    i.oninput = () => { sug.hidden = true; er.hidden = true; };
    i.onkeydown = e => {
      e.stopPropagation();
      const mark = () => sug.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === k));
      if (e.key === 'Tab') { e.preventDefault(); suggest(); }
      else if (e.key === 'ArrowDown' && !sug.hidden) { e.preventDefault(); k = (k + 1) % opts.length; mark(); }
      else if (e.key === 'ArrowUp' && !sug.hidden) { e.preventDefault(); k = (k - 1 + opts.length) % opts.length; mark(); }
      else if (e.key === 'Enter') {
        e.preventDefault(); if (k >= 0 && !sug.hidden) { i.value = opts[k]; suggest(); return; }
        const p = resolve(x.root, i.value.replace(/(.)\/$/, '$1'));
        if (isDir(getNode(x, p))) { shut(); setRoot(p); } else { er.hidden = false; er.textContent = `No such folder: ${i.value}`; }
      }
      else if (e.key === 'Escape') { e.preventDefault(); shut(); }
    };
    i.onblur = () => setTimeout(() => { if (!g.contains(document.activeElement) && !g.hidden) shut(); }, 150);
  }

  // ── Go to File (⌘P) và Find in Folder (⌘⇧F) ──
  const filesUnder = (x, p) => { const out = []; const w = d => getNode(x, d).kids.forEach(k => { const q = join(d, k.n); if (!x.hidden && k.n.startsWith('.')) return; isDir(k) ? w(q) : out.push(q); }); w(p); return out; };
  function goToFile() {
    const x = X(); if (!x) return;
    const all = filesUnder(x, x.root);
    JIG.modal({
      title: 'Go to File', width: 560, actions: [],
      body: `<input class="input mono" style="width:100%" placeholder="File name under ${esc(tilde(x.root))}" data-q><div class="sh-pick" data-l></div>`,
      onMount(m, done) {
        m.querySelector('.modal-foot').remove();
        const q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]'); let k = 0, hit = [];
        const draw = () => { const v = q.value.toLowerCase(); hit = all.filter(p => p.toLowerCase().includes(v)).slice(0, 40); k = Math.max(0, Math.min(k, hit.length - 1)); l.innerHTML = hit.map((p, j) => `<button class="${j === k ? 'on' : ''}" data-j="${j}">${ic('file')}<b>${esc(base(p))}</b><span class="faint mono">${esc(tilde(parent(p)))}</span></button>`).join('') || '<p class="faint">No file matches.</p>'; };
        l.onclick = e => { const b = e.target.closest('[data-j]'); if (b) { done(null); reveal(hit[+b.dataset.j]); } };
        q.oninput = () => { k = 0; draw(); };
        q.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); k = Math.min(hit.length - 1, k + 1); draw(); } if (e.key === 'ArrowUp') { e.preventDefault(); k = Math.max(0, k - 1); draw(); } if (e.key === 'Enter' && hit[k]) { done(null); reveal(hit[k]); } };
        draw(); setTimeout(() => q.focus(), 30);
      },
    });
  }
  function findIn(dir) {
    const x = X(); if (!x) return;
    JIG.modal({
      title: `Find in ${esc(tilde(dir))}`, width: 640, actions: [],
      body: `<input class="input mono" style="width:100%" placeholder="Text to find, e.g. ERROR" data-q><div class="sh-pick sh-hits" data-l><p class="faint">Type and press Enter. Jig runs grep on ${esc(x.host)}.</p></div>`,
      onMount(m, done) {
        m.querySelector('.modal-foot').remove();
        const q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]');
        q.onkeydown = async e => {
          if (e.key !== 'Enter' || !q.value.trim()) return;
          l.innerHTML = '<p class="faint"><span class="spin"></span> Searching…</p>'; await JIG.sleep(450);
          const v = q.value.trim().toLowerCase(), hits = [];
          filesUnder(x, dir).forEach(p => { const n = getNode(x, p); if (n.lock) return; n.text.split('\n').forEach((line, j) => { if (line.toLowerCase().includes(v) && hits.length < 60) hits.push({ p, j, line }); }); });
          const re = new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          const mark = s => { let o = '', last = 0; s.replace(re, (m0, at) => { o += esc(s.slice(last, at)) + `<mark>${esc(m0)}</mark>`; last = at + m0.length; }); return o + esc(s.slice(last)); };
          l.innerHTML = hits.length ? `<p class="faint">${hits.length} match${hits.length > 1 ? 'es' : ''}</p>` + hits.map((h, k) => `<button data-k="${k}"><span class="mono sh-hit-f">${esc(tilde(h.p))}:${h.j + 1}</span><span class="mono sh-hit-l">${mark(h.line.trim().slice(0, 140))}</span></button>`).join('') : '<p class="faint">No match.</p>';
          l.onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) { const h = hits[+b.dataset.k]; done(null); reveal(h.p, h.j); } };
        };
        setTimeout(() => q.focus(), 30);
      },
    });
  }
  // Mở mọi thư mục cha để thấy tệp trong cây, rồi mở tệp
  function reveal(p, line) {
    const x = X();
    if (x.root !== '/' && !p.startsWith(x.root + '/')) setRoot(parent(p));
    for (let d = parent(p); d.startsWith(x.root) && d !== x.root; d = parent(d)) { x.open.add(d); x.loaded.add(d); }
    x.sel = p; openFile(p, line);
  }

  // ── Tab tệp: xem có tô màu, Preview cho .md/.html, sửa, ⌘S lưu (Jig: tep.js, soan.js) ──
  async function openFile(p, line) {
    const x = X(), n = getNode(x, p);
    if (n.lock) { JIG.toast('Jig hides .env on hosts. Use Secrets to read config.', 'warn'); return; }
    let i = sessions.findIndex(s => s.kind === 'file' && s.host === x.host && s.path === p);
    if (i < 0) { sessions.push({ kind: 'file', ws: ws.id, host: x.host, env: sessions[cur].env, path: p, text: n.text, saved: n.text, at: n.mtime, mode: 'code', loading: true }); i = sessions.length - 1; }
    const s = sessions[i]; cur = i; s.line = line; drawTabs(); drawHosts(); drawTree();
    if (s.loading) { drawEditor(s); await JIG.sleep(260); s.loading = false; }
    if (sessions[cur] === s) drawEditor(s);
  }

  const LANG = {
    log: [['^\\S+ \\S+', 'l-ts'], ['\\bINFO\\b', 'l-info'], ['\\bWARN\\b', 'l-warn'], ['\\bERROR\\b', 'l-err']],
    yml: [['#.*', 'c-com'], ['^\\s*[\\w.-]+(?=:)', 'c-key'], ['"[^"\\n]*"|\'[^\'\\n]*\'', 'c-str'], ['\\b(?:true|false|null)\\b', 'c-kw'], ['(?<=:\\s+)\\d+[a-z]*\\b', 'c-num']],
    sh: [['#.*', 'c-com'], ['"[^"\\n]*"|\'[^\'\\n]*\'', 'c-str'], ['\\$\\{?[\\w?:@!]+\\}?|\\$\\(', 'c-var'], ['\\b(?:set|export|echo|if|then|fi|for|do|done|cat|exit)\\b', 'c-kw']],
    md: [['^#{1,6} .*', 'c-key'], ['\\*\\*[^*\\n]+\\*\\*', 'c-kw'], ['`[^`\\n]+`', 'c-str'], ['^\\s*[-*>] ', 'c-num']],
    html: [['<!--[\\s\\S]*?-->', 'c-com'], ['</?[\\w!-]+', 'c-key'], ['\\s[\\w-]+(?==)', 'c-var'], ['"[^"\\n]*"', 'c-str'], ['/?>', 'c-key']],
    json: [['"[^"\\n]*"(?=\\s*:)', 'c-key'], ['"[^"\\n]*"', 'c-str'], ['\\b(?:true|false|null)\\b', 'c-kw'], ['-?\\b\\d+(?:\\.\\d+)?\\b', 'c-num']],
  };
  const langOf = p => /\.log(\.\d+)?$|syslog|auth\.log/.test(p) ? 'log' : /\.ya?ml$/.test(p) ? 'yml' : /\.sh$|bash_history/.test(p) ? 'sh' : /\.md$/.test(p) ? 'md' : /\.html?$/.test(p) ? 'html' : /\.json$/.test(p) ? 'json' : '';
  // Tô màu một lượt: ghép mọi luật thành một RegExp, phần ngoài luật được escape (không chèn HTML lồng nhau)
  const hl = (text, lang) => {
    const rules = LANG[lang]; if (!rules) return esc(text);
    const re = new RegExp(rules.map(r => `(${r[0]})`).join('|'), 'gm'); let out = '', last = 0, m;
    while ((m = re.exec(text))) { if (!m[0]) { re.lastIndex++; continue; } const g = m.slice(1).findIndex(v => v !== undefined); out += esc(text.slice(last, m.index)) + `<span class="${rules[g][1]}">${esc(m[0])}</span>`; last = m.index + m[0].length; }
    return out + esc(text.slice(last));
  };
  const mdHtml = t => esc(t).split(/\n{2,}/).map(b => /^#{1,6} /.test(b) ? b.replace(/^(#{1,6}) (.*)$/m, (_, h, s) => `<h${h.length}>${s}</h${h.length}>`) : /^- /.test(b) ? `<ul>${b.split('\n').map(l => `<li>${l.replace(/^- /, '')}</li>`).join('')}</ul>` : /^&gt; /.test(b) ? `<blockquote>${b.replace(/^&gt; /, '')}</blockquote>` : `<p>${b}</p>`).join('').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');

  function drawEditor(s) {
    const b = el.querySelector('[data-body]'), x = HS[s.host], n = getNode(x, s.path), look = JIG.store.get('look', {});
    b.className = 'sh-body sh-file'; b.style.fontFamily = ''; b.style.fontSize = '';
    const lang = langOf(s.path), canPrev = lang === 'md' || lang === 'html', dirty = s.text !== s.saved, changed = n && n.mtime > s.at + 50;
    b.innerHTML = `<div class="sh-fh"><span class="mono sh-fp" title="${esc(s.host + ':' + s.path)}">${esc(tilde(parent(s.path)))}/<b>${esc(base(s.path))}</b></span><span class="faint sh-small">${sizeTxt(s.text.length)} · ${lang || 'text'}</span>
        <span class="grow"></span><span class="sh-fstate ${dirty ? 'dirty' : ''}" data-fstate>${dirty ? '<span class="sh-dirty"></span>Unsaved changes' : `${icon('check')}Saved on host`}</span>
        ${canPrev ? `<div class="sh-seg" role="tablist"><button role="tab" aria-selected="${s.mode === 'code'}" data-mode="code">${ic('edit')}Code</button><button role="tab" aria-selected="${s.mode === 'preview'}" data-mode="preview">${icon('eye')}Preview</button></div>` : ''}
        <button class="btn sm ghost icon" data-fdl data-tip="Download" aria-label="Download">${icon('download')}</button><button class="btn sm ${dirty ? 'primary' : ''}" data-save ${dirty ? '' : 'disabled'}>Save <kbd>⌘S</kbd></button></div>
      ${changed ? `<div class="callout info sh-chg">${icon('info')}<span>${esc(base(s.path))} changed on ${esc(s.host)} after you opened it.</span><button class="btn sm" data-reload>Reload from Host</button></div>` : ''}
      ${s.loading ? `<div class="sh-ed-load"><div class="skel" style="width:40%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:55%"></div></div>`
        : s.mode === 'preview' && canPrev ? (lang === 'md' ? `<article class="sh-md">${mdHtml(s.text)}</article>` : `<iframe class="sh-html" sandbox="" title="Preview of ${esc(base(s.path))}"></iframe>`)
        : `<div class="sh-ed" style="font-family:'${esc(look.termFont || 'JetBrains Mono')}',var(--mono);font-size:${look.termSize || 13}px"><pre class="sh-gut" aria-hidden="true"></pre><div class="sh-ed-in"><pre class="sh-ed-hl" aria-hidden="true"></pre><textarea class="sh-ed-ta" spellcheck="false" aria-label="Contents of ${esc(base(s.path))}"></textarea></div></div>`}`;
    b.querySelectorAll('[data-mode]').forEach(m => m.onclick = () => { s.mode = m.dataset.mode; drawEditor(s); });
    b.querySelector('[data-save]').onclick = () => saveFile(s);
    b.querySelector('[data-fdl]').onclick = () => download(s.path);
    b.querySelector('[data-reload]')?.addEventListener('click', async () => { if (s.text !== s.saved && !await JIG.confirm({ title: 'Reload and lose your edits?', body: '<p>The host copy replaces what you typed.</p>', confirm: 'Reload', danger: true })) return; s.text = s.saved = n.text; s.at = n.mtime; drawEditor(s); drawTabs(); drawTree(); });
    const fr = b.querySelector('.sh-html'); if (fr) fr.srcdoc = s.text;
    const ta = b.querySelector('.sh-ed-ta'); if (!ta) return;
    const pre = b.querySelector('.sh-ed-hl'), gut = b.querySelector('.sh-gut');
    const paint = () => { pre.innerHTML = hl(s.text, lang) + '\n'; gut.textContent = s.text.split('\n').map((_, i) => i + 1).join('\n'); };
    ta.value = s.text; paint();
    ta.oninput = () => {
      const was = s.text !== s.saved; s.text = ta.value; paint();
      const is = s.text !== s.saved;
      if (is !== was) { const st = b.querySelector('[data-fstate]'); st.className = 'sh-fstate' + (is ? ' dirty' : ''); st.innerHTML = is ? '<span class="sh-dirty"></span>Unsaved changes' : `${icon('check')}Saved on host`; const sv = b.querySelector('[data-save]'); sv.disabled = !is; sv.classList.toggle('primary', is); drawTabs(); drawTree(); }
    };
    ta.onscroll = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gut.scrollTop = ta.scrollTop; };
    ta.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.oninput(); } };
    if (s.line != null) { const ls = s.text.split('\n'), pos = ls.slice(0, s.line).join('\n').length + (s.line ? 1 : 0); ta.focus(); ta.setSelectionRange(pos, pos + (ls[s.line] || '').length); const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20; ta.scrollTop = Math.max(0, s.line * lh - 80); ta.onscroll(); s.line = null; }
  }

  async function saveFile(s) {
    if (s.text === s.saved) return;
    const x = HS[s.host], n = getNode(x, s.path);
    if (n.mtime > s.at + 50 && !await JIG.confirm({ title: `Overwrite ${esc(base(s.path))} on ${esc(s.host)}?`, danger: true, body: '<p>The file changed on the host after you opened it. Overwrite replaces those changes with yours.</p>', confirm: 'Overwrite' })) return;
    const b = el.querySelector('[data-save]'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>Saving…'; }
    await JIG.sleep(450);
    n.text = s.text; n.size = s.text.length; n.mtime = now(); s.saved = s.text; s.at = n.mtime; x.grew.set(s.path, now());
    if (sessions[cur] === s) { const ta = el.querySelector('.sh-ed-ta'), pos = ta && [ta.selectionStart, ta.scrollTop]; drawEditor(s); const t2 = el.querySelector('.sh-ed-ta'); if (t2 && pos) { t2.focus(); t2.setSelectionRange(pos[0], pos[0]); t2.scrollTop = pos[1]; t2.onscroll(); } }
    drawTabs(); drawTree();
    JIG.toast(`Saved ${esc(base(s.path))} on ${esc(s.host)}`);
  }

  // ── Hàng đợi upload ở chân Explorer: tiến độ %, Cancel, trùng tên → Overwrite/Skip ──
  function enqueue(files, dir) {
    const x = X(); if (!x || !files.length) return;
    files.forEach(f => { const ex = getNode(x, dir).kids.some(k => k.n === f.name); x.queue.push({ id: Math.random().toString(36).slice(2), name: f.name, size: f.size || 2048, dir, st: ex ? 'ask' : 'up', pct: 0 }); });
    drawQueue(); paintUpd(); pump();
  }
  let pumping = false;
  async function pump() {
    if (pumping) return; pumping = true;
    while (el.isConnected) {
      const x = X(), it = x?.queue.find(q => q.st === 'up'); if (!it) break;
      while (it.st === 'up' && it.pct < 100 && el.isConnected) { await JIG.sleep(120); it.pct = Math.min(100, it.pct + 9 + Math.random() * 14); drawQueue(); }
      if (it.st !== 'up') continue;
      const d = getNode(x, it.dir), old = d.kids.find(k => k.n === it.name), p = join(it.dir, it.name);
      if (old) { old.size = it.size; old.mtime = now(); x.grew.set(p, now()); } else d.kids.push(F(it.name, `(uploaded ${it.name}, ${sizeTxt(it.size)})\n`, { size: it.size, mtime: now() }));
      x.fresh.set(p, now()); x.open.add(it.dir); x.loaded.add(it.dir);
      it.st = 'done'; drawQueue(); drawTree();
      setTimeout(() => { x.queue = x.queue.filter(q => q !== it); drawQueue(); }, 1500);
    }
    pumping = false;
  }
  function drawQueue() {
    const x = X(), box = el.querySelector('[data-q]'); if (!x || !box) return;
    box.hidden = !x.queue.length;
    box.innerHTML = x.queue.length ? `<div class="sh-q-h">${ic('upload')}Uploading to ${esc(x.host)}</div>` + x.queue.map(q => `<div class="sh-qi ${q.st}" data-qi="${q.id}"><span class="mono sh-qn" title="${esc(join(q.dir, q.name))}">${esc(q.name)}${q.dir === x.root ? '' : ` <span class="faint">→ ${esc(base(q.dir))}</span>`}</span>
      ${q.st === 'ask' ? '<span class="sh-qt warn">already exists</span><button class="btn sm" data-qa="ow">Overwrite</button><button class="btn sm ghost" data-qa="skip">Skip</button>' : q.st === 'done' ? `<span class="sh-qt ok">${icon('check')}Done</span>` : `<span class="sh-qt">${Math.round(q.pct)}%</span><button class="btn sm ghost" data-qa="cancel">Cancel</button>`}
      ${q.st === 'up' ? `<i class="sh-qbar" style="width:${q.pct}%"></i>` : ''}</div>`).join('') : '';
    box.onclick = e => { const b = e.target.closest('[data-qa]'); if (!b) return; const q = x.queue.find(v => v.id === b.closest('[data-qi]').dataset.qi); if (!q) return; if (b.dataset.qa === 'ow') { q.st = 'up'; pump(); } else { x.queue = x.queue.filter(v => v !== q); if (b.dataset.qa === 'cancel') { q.st = 'cancel'; JIG.toast(`Upload of ${esc(q.name)} cancelled`, 'info'); } } drawQueue(); paintUpd(); };
  }

  // ── Tự làm mới mỗi 10 giây: đọc lại thư mục đang mở, giữ mở/gập, lựa chọn, cuộn, ô đang gõ ──
  const paused = x => document.hidden ? 'tab hidden' : dragging ? 'dropping files' : x.edit ? 'typing a name' : x.queue.some(q => q.st === 'ask') ? 'waiting for you' : '';
  function paintUpd() {
    const x = X(), u = el?.querySelector('[data-upd]'); if (!x || !u) return;
    const why = paused(x);
    u.classList.toggle('paused', !!why);
    u.querySelector('[data-updt]').textContent = why ? `Paused · ${why}` : x.age < 2 ? 'Updated just now' : `Updated ${x.age}s ago`;
    u.querySelector('[data-ring]').style.setProperty('--p', Math.min(100, x.age / REFRESH * 100));
    u.title = `Explorer reads the open folders every ${REFRESH} seconds`;
  }
  function tick() {
    if (!el || !el.isConnected) { clearInterval(timer); timer = 0; return; }
    const x = X(); if (!x) return;
    // Bỏ nhãn "new" đã quá hạn mà không vẽ lại cây
    const t = now();
    el.querySelectorAll('.sh-row.fresh').forEach(r => { if (t - (x.fresh.get(r.dataset.p) || 0) > 6000) { r.classList.remove('fresh'); r.querySelector('.sh-newb')?.remove(); } });
    if (!paused(x)) { x.age++; if (x.age >= REFRESH) refresh(); }
    paintUpd();
  }
  // Mô phỏng thay đổi trên host: lượt 1 thêm log ngày mới, lượt 2 log lớn lên, lượt 3 xoá log xoay vòng cũ
  async function refresh(manual) {
    const x = X(); if (!x) return;
    const btn = el.querySelector('[data-refresh]'); btn?.classList.add('spinning');
    x.age = 0; x.n++; paintUpd();
    const L = HOME + '/app/logs', logs = getNode(x, L); if (!logs) return;
    const main = (logs.kids.find(k => /^[a-z-]+\.log$/.test(k.n)) || { n: 'app.log' }).n.replace('.log', ''), step = x.n % 3, removed = [];
    if (step === 1) { const nm = `${main}-2026-11-30-${String(Math.ceil(x.n / 3)).padStart(2, '0')}.log`; logs.kids.push(F(nm, logText(main, 4), { mtime: now() })); x.fresh.set(join(L, nm), now()); }
    else if (step === 2) logs.kids.filter(k => /^[a-z-]+\.log$/.test(k.n)).slice(0, 2).forEach(k => { k.text += logText(k.n.replace('.log', ''), 2); k.size = k.text.length + Math.floor(Math.random() * 4000); k.mtime = now(); x.grew.set(join(L, k.n), now()); });
    else { const old = logs.kids.find(k => /\.log\.\d$/.test(k.n)) || logs.kids.find(k => k.n.includes('2026-11-30')); if (old) removed.push(join(L, old.n)); }
    // Tệp bị xoá: mờ dần rồi biến mất
    removed.forEach(p => el.querySelector(`.sh-row[data-p="${CSS.escape(p)}"]`)?.classList.add('gone'));
    if (removed.length) await JIG.sleep(600);
    removed.forEach(p => { logs.kids = logs.kids.filter(k => join(L, k.n) !== p); if (x.sel === p) x.sel = ''; });
    await JIG.sleep(manual ? 300 : 80);
    btn?.classList.remove('spinning');
    if (!el.isConnected || X() !== x || x.edit) return; // đang gõ tên: không vẽ lại, lượt sau sẽ cập nhật
    drawTree();
    if (sessions[cur]?.kind === 'file') drawEditorBanner();
    if (manual) JIG.toast('Explorer refreshed', 'ok');
  }
  // Tệp đang mở thay đổi trên host: hiện "Reload from Host" mà không mất con trỏ trong editor
  function drawEditorBanner() {
    const s = sessions[cur], n = getNode(HS[s.host], s.path);
    if (!n || n.mtime <= s.at + 50 || el.querySelector('.sh-chg') || s.loading) return;
    const ta = el.querySelector('.sh-ed-ta'), pos = ta ? [ta.selectionStart, ta.selectionEnd, ta.scrollTop, document.activeElement === ta] : null;
    drawEditor(s);
    const t2 = el.querySelector('.sh-ed-ta'); if (t2 && pos) { t2.setSelectionRange(pos[0], pos[1]); t2.scrollTop = pos[2]; t2.onscroll(); if (pos[3]) t2.focus(); }
  }
  document.addEventListener('visibilitychange', () => { if (el?.isConnected) paintUpd(); });

  async function addHost() {
    const v = await JIG.modal({ title: 'Add host', body: `<div class="field"><label>Host or IP</label><input class="input mono" data-ah placeholder="10.20.21.30"></div><div class="field" style="margin-top:12px"><label>Environment</label><select class="select">${ws.envs.map(e => `<option ${e === env ? 'selected' : ''}>${e}</option>`).join('')}</select></div><p class="faint" style="font-size:var(--fs-xs);margin:12px 0 0">Jig connects through the bastion of the environment with your SSH key.</p>`, actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Add host', kind: 'primary', value: 1 }], onMount: m => setTimeout(() => m.querySelector('[data-ah]').focus(), 40) });
    if (!v) return;
    hosts.push({ id: `${ws.id === 'cfm' ? 'cfm' : 'eaw'}-${env.toLowerCase()}-new-0${hosts.length + 1}`, ip: '10.20.99.' + (30 + hosts.length), role: 'Added by you', st: 'ok', env });
    drawHosts(); JIG.toast('Host added');
  }

  JIG.screen('ssh', { render });
})();

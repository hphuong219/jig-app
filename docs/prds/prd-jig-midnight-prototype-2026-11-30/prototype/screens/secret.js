// Màn Secrets (AWS Secrets Manager): chọn AWS profile (kèm AWS Account Name), đăng nhập SSO, danh sách SM của dự án
// trong workspace hiện tại (lọc theo tag project = ws.smTag), fetch về file, xem tên key, so env, ma trận cấu hình, đẩy lên AWS, tệp trên Mac.
// Dữ liệu giả; value không bao giờ in ra trang trừ khi bấm giữ "Hold to reveal".
(() => {
  const { esc, icon, brand } = JIG;
  const H = 60; // phút

  // ── Dữ liệu giả: profile trong ~/.aws/config theo workspace ──
  // status: 'ok' (còn left phút) | 'expired' | 'none'. Chỉ hiện tên profile (chủ dự án đặt tên profile trùng AWS Account Name); acct chỉ dùng dựng ARN.
  const PROFILES = {
    eduai: [
      { id: 'eduai-nonprod', acct: '412788901123', role: 'DevOpsEngineer', region: 'ap-southeast-1', envs: ['SIT', 'PT'], status: 'ok', left: 5 * H + 40 },
      { id: 'eduai-uat', acct: '558120004417', role: 'DevOpsEngineer', region: 'ap-southeast-1', envs: ['UAT'], status: 'expired' },
      { id: 'eduai-preprod', acct: '730015566210', role: 'ReadOnlySecrets', region: 'ap-southeast-1', envs: ['PREPROD'], status: 'none' },
      { id: 'aeh-shared-dev', acct: '190233847562', role: 'PowerUser', region: 'ap-southeast-1', envs: ['SIT'], status: 'ok', left: 75, shared: true },
    ],
    cfm: [
      { id: 'cfm-nonprod', acct: '301877645120', role: 'Developer', region: 'ap-southeast-1', envs: ['SIT', 'UAT'], status: 'ok', left: 2 * H + 10 },
      { id: 'cfm-preprod', acct: '301877649981', role: 'Developer', region: 'ap-southeast-1', envs: ['PREPROD'], status: 'none' },
      { id: 'cfm-prod', acct: '622019348870', role: 'ProdSecretsRead', region: 'ap-southeast-1', envs: ['PROD'], status: 'expired' },
      { id: 'aeh-shared-dev', acct: '190233847562', role: 'PowerUser', region: 'ap-southeast-1', envs: ['SIT'], status: 'ok', left: 75, shared: true },
    ],
  };
  const CFM_SVC = ['cfm-api', 'cfm-web', 'cfm-admin', 'cfm-payment', 'cfm-classsee-adapter', 'cfm-notification'];
  const services = ws => ws.id === 'eduai' ? window.MOCK.services.filter(s => s.group === 'boundaries').map(s => s.name) : CFM_SVC;
  const KEYS = ['DATABASE_URL', 'REDIS_URL', 'JWT_PUBLIC_KEY', 'JWT_ISSUER', 'LOG_LEVEL', 'SENTRY_DSN', 'S3_BUCKET', 'OPENAI_API_KEY', 'KAFKA_BROKERS', 'HTTP_TIMEOUT_MS', 'FEATURE_FLAGS', 'SMTP_PASSWORD', 'PAYMENT_WEBHOOK_SECRET', 'CORS_ORIGINS'];
  const kindOf = k => /URL|DSN|ORIGINS|BROKERS/.test(k) ? 'URL' : /MS$|PORT/.test(k) ? 'number' : /KEY|SECRET|PASSWORD/.test(k) ? 'secret' : /FLAGS/.test(k) ? 'JSON' : 'text';
  const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  // Secret trong một account: của dự án (tag project = smTag) + của workspace khác khi account dùng chung
  function secretsIn(p, ws) {
    const own = p.envs.flatMap(env => services(ws).filter((s, i) => !(p.shared && i % 3)).map(svc => mk(ws.smTag, env, svc, p)));
    const others = p.shared ? ['cfm', 'eduai', 'lms'].filter(t => t !== ws.smTag).flatMap(t => ['api', 'web', 'worker', 'auth'].map(s => mk(t, 'SIT', `${t}-${s}`, p))) : [];
    return { own, hidden: others.length };
  }
  function mk(tag, env, svc, p) {
    const h = hash(tag + env + svc), n = 5 + (h % 9);
    const keys = KEYS.filter((_, i) => (h >> i) & 1 || i < 3).slice(0, n);
    return { name: `${tag}/${env.toLowerCase()}/${svc}`, tag, env, svc, keys, upd: (h % 40) * 37 + 20, arn: `arn:aws:secretsmanager:${p.region}:${p.acct}:secret:${tag}/${env.toLowerCase()}/${svc}-${(h % 0xffffff).toString(36).slice(0, 6)}`, fetched: null };
  }
  const STATE = {}; // ws.id → { profiles (bản sao, giữ trạng thái đăng nhập), cache[profileId] }
  const st = ws => STATE[ws.id] ||= { profiles: (PROFILES[ws.id] || []).map(p => ({ ...p })), cache: {}, fetched: {} };
  const leftLabel = m => m >= H ? `${Math.floor(m / H)}h ${m % H}m left` : `${m}m left`;
  const sess = p => p.status === 'ok' ? ['ok', 'Signed in', leftLabel(p.left)] : p.status === 'expired' ? ['warn', 'Session expired', 'Sign in again'] : ['err', 'Not signed in', 'Sign in to read secrets'];
  const envDot = e => `<span class="env-dot" style="--c:${JIG.ENV_C[e]}"></span>`;
  const filePath = (ws, env) => `~/devops-tool/resources/${ws.project}/${env.toLowerCase()}/aws_secrets_${env.toLowerCase()}.json`;

  let ui = { tab: 'list', q: '', group: true, open: {} };

  JIG.screen('secret', {
    render(el, { ws }) {
      el.className = 'sm';
      el.innerHTML = JIG.pageHead({ brandName: 'amazonaws', title: 'Secrets', sub: `AWS Secrets Manager · project tag <code>project=${esc(ws.smTag)}</code>`, actions: `<button class="btn ghost" data-act="console">${icon('external')}AWS console</button>` }) + '<div data-tabs></div><div data-body></div>';
      el.querySelector('[data-act=console]').onclick = () => JIG.toast('Would open the Secrets Manager console for the selected account', 'info');
      const body = el.querySelector('[data-body]');
      const draw = () => ({ list: drawList, env: drawCompare, matrix: drawMatrix, push: drawPush, files: drawFiles })[ui.tab](body, ws);
      const tabs = JIG.tabs([
        { id: 'list', label: 'Secrets', icon: icon('key') }, { id: 'env', label: 'Compare envs', icon: icon('share') },
        { id: 'matrix', label: 'Config matrix', icon: icon('activity') }, { id: 'push', label: 'Push to AWS', icon: icon('download') }, { id: 'files', label: 'Files on Mac', icon: icon('folder') },
      ], { active: ui.tab, onChange: id => { ui.tab = id; draw(); } });
      el.querySelector('[data-tabs]').append(tabs.el);
      draw();
    },
  });

  // ══ Tab Secrets ══
  function drawList(body, ws) {
    const S = st(ws);
    let cur = S.profiles.find(p => p.id === JIG.store.get('sm-prof-' + ws.id)) || S.profiles.find(p => p.status === 'ok') || S.profiles[0];
    body.innerHTML = `<div class="card sm-prof" data-prof></div><div data-out></div>`;
    const profEl = body.querySelector('[data-prof]'), out = body.querySelector('[data-out]');

    function drawProf() {
      const [k, l1, l2] = sess(cur);
      profEl.innerHTML = `
        <button class="sm-pick" data-pick aria-haspopup="listbox" aria-expanded="false">
          <span class="sm-awstile">${brand('amazonaws', 22)}</span>
          <span class="sm-pick-txt"><span class="sm-pick-sub">AWS profile</span><span class="sm-pick-acct">${esc(cur.id)}</span></span>
          <span class="sm-chev">${icon('chevron')}</span>
        </button>
        <div class="sm-meta">
          <div><span class="faint">Environments</span><span class="sm-envs">${cur.envs.map(e => `<span class="sm-envchip">${envDot(e)}${e}</span>`).join('')}</span></div>
          <div><span class="faint">Role · Region</span><span class="mono">${esc(cur.role)} · ${esc(cur.region)}</span></div>
        </div>
        <div class="sm-sess sm-sess-${k}" data-sess>
          <span class="dot ${k}"></span><span class="sm-sess-txt"><b>${l1}</b><span>${l2}</span></span>
          ${cur.status === 'ok' ? `<button class="btn ghost sm icon" data-recheck data-tip="Check the session again">${icon('refresh')}</button>` : `<button class="btn primary" data-signin>${icon('signin')}Sign in</button>`}
        </div>`;
      profEl.querySelector('[data-pick]').onclick = e => openMenu(e.currentTarget);
      profEl.querySelector('[data-signin]')?.addEventListener('click', signIn);
      profEl.querySelector('[data-recheck]')?.addEventListener('click', async e => { const b = e.currentTarget; b.querySelector('svg').classList.add('sm-rot'); await JIG.sleep(600); b.querySelector('svg').classList.remove('sm-rot'); JIG.toast(`<b>${esc(cur.id)}</b> is signed in · ${leftLabel(cur.left)}`); });
    }

    // Danh sách profile: hộp thả xuống tự dựng (tên profile + env + trạng thái phiên)
    function openMenu(btn) {
      if (profEl.querySelector('.sm-menu')) return closeMenu();
      btn.setAttribute('aria-expanded', 'true');
      const m = document.createElement('div'); m.className = 'sm-menu'; m.setAttribute('role', 'listbox');
      m.innerHTML = `<div class="sm-menu-h">AWS profiles in <code>~/.aws/config</code> for ${esc(ws.name)}</div>` + S.profiles.map((p, i) => { const [k, l1, l2] = sess(p); return `<button role="option" class="sm-opt ${p.id === cur.id ? 'on' : ''}" data-id="${esc(p.id)}" style="--i:${i}" aria-selected="${p.id === cur.id}">
          <span class="dot ${k}"></span>
          <span class="sm-opt-main"><b>${esc(p.id)}</b>${p.shared ? '<span class="badge info sm-mini">shared</span>' : ''}</span>
          <span class="sm-opt-envs">${p.envs.map(e => `<span class="sm-envchip">${envDot(e)}${e}</span>`).join('')}</span>
          <span class="sm-opt-sess ${k}">${l1}<small>${p.status === 'ok' ? l2 : ''}</small></span>
          ${p.id === cur.id ? `<span class="sm-tick">${icon('check')}</span>` : '<span></span>'}
        </button>`; }).join('');
      profEl.append(m);
      const opts = [...m.querySelectorAll('.sm-opt')]; (opts.find(o => o.classList.contains('on')) || opts[0]).focus();
      m.onclick = e => { const o = e.target.closest('[data-id]'); if (!o) return; choose(o.dataset.id); };
      m.onkeydown = e => { const i = opts.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); opts[(i + 1) % opts.length].focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); opts[(i - 1 + opts.length) % opts.length].focus(); } if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); btn.focus(); } };
      setTimeout(() => addEventListener('mousedown', outside), 0);
    }
    const outside = e => { if (!e.target.closest('.sm-menu,[data-pick]')) closeMenu(); };
    function closeMenu() { const m = profEl.querySelector('.sm-menu'); removeEventListener('mousedown', outside); if (!m) return; m.classList.add('out'); profEl.querySelector('[data-pick]')?.setAttribute('aria-expanded', 'false'); setTimeout(() => m.remove(), 150); }
    function choose(id) {
      closeMenu(); if (id === cur.id) return;
      cur = S.profiles.find(p => p.id === id); JIG.store.set('sm-prof-' + ws.id, id);
      drawProf(); profEl.classList.remove('sm-swap'); void profEl.offsetWidth; profEl.classList.add('sm-swap');
      load();
    }

    // Đăng nhập SSO giả lập: mở trình duyệt → chờ duyệt mã thiết bị → xong
    let signing = null;
    async function signIn() {
      const p = cur, code = ['WXKD-PLQM', 'HRTV-ZMCA', 'QPLN-8FJS'][hash(p.id) % 3];
      const sessEl = profEl.querySelector('[data-sess]');
      const token = signing = {};
      sessEl.className = 'sm-sess sm-sess-run';
      sessEl.innerHTML = `<span class="spin"></span><span class="sm-sess-txt"><b>Opening browser…</b><span>aws sso login --profile ${esc(p.id)}</span></span><button class="btn ghost sm" data-cancel>Cancel</button>`;
      sessEl.querySelector('[data-cancel]').onclick = () => { signing = null; drawProf(); load(); JIG.toast('Sign-in cancelled', 'info'); };
      showSigning(p, code, 'open');
      await JIG.sleep(900); if (signing !== token) return;
      sessEl.querySelector('b').textContent = 'Waiting for approval in the browser';
      showSigning(p, code, 'wait');
      await JIG.sleep(2200); if (signing !== token) return;
      p.status = 'ok'; p.left = 8 * H; signing = null;
      // Các profile khác cùng phiên SSO của account này cũng được đăng nhập (giả định: cùng sso_session theo workspace)
      drawProf(); profEl.querySelector('[data-sess]').classList.add('sm-sess-done');
      JIG.toast(`Signed in to <b>${esc(p.id)}</b> · session valid for 8h`);
      load();
    }
    function showSigning(p, code, phase) {
      out.innerHTML = `<div class="card sm-signin">
        <div class="sm-signin-art">${brand('amazonaws', 40)}<span class="sm-signin-ring ${phase}"></span></div>
        <h3>${phase === 'open' ? 'Opening the AWS sign-in page…' : 'Approve the request in your browser'}</h3>
        <p class="muted">Check that the browser shows this code, then click <b>Allow</b>.</p>
        <div class="sm-code">${code.split('').map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
        <p class="faint" style="font-size:var(--fs-xs)">Profile <b>${esc(p.id)}</b> · role ${esc(p.role)}</p>
      </div>`;
    }

    async function load() {
      const p = cur;
      if (p.status !== 'ok') {
        const [k] = sess(p);
        out.innerHTML = `<div class="card sm-gate">
          <span class="sm-gate-ico ${k}">${icon('lock')}</span>
          <div><h3>${p.status === 'expired' ? `Your session for ${esc(p.id)} has expired` : `Sign in to ${esc(p.id)}`}</h3><p class="muted">Jig needs an AWS SSO session for <code>${esc(p.id)}</code> to list the secrets of ${p.envs.map(e => `<b>${e}</b>`).join(', ')}. It reads names only, never values.</p></div>
          <button class="btn primary" data-signin2>${icon('signin')}Sign in</button></div>`;
        out.querySelector('[data-signin2]').onclick = signIn;
        return;
      }
      out.innerHTML = `<div class="toolbar"><span class="skel" style="width:280px;height:34px"></span><div class="grow"></div><span class="skel" style="width:160px;height:22px"></span></div><div class="card">${Array.from({ length: 7 }, () => '<div class="row sm-row"><span class="skel" style="width:55%"></span><span class="skel" style="width:40px"></span><span class="skel" style="width:60px"></span><span class="skel" style="width:150px;height:26px"></span></div>').join('')}</div>`;
      if (!S.cache[p.id]) {
        await JIG.sleep(650); S.cache[p.id] = secretsIn(p, ws);
        // File đã fetch từ trước trên Mac; bản fetch cũ có thể thiếu key mới thêm trên AWS
        S.cache[p.id].own.forEach(x => { const h = hash(x.name); if (h % 3 === 0 && !S.fetched[x.name]) S.fetched[x.name] = { at: Date.now() - (2 * 24 * 60 + h % 600) * 60000, keys: (h >> 4) % 3 === 0 ? x.keys.slice(0, -2) : [...x.keys] }; });
      }
      else await JIG.sleep(250);
      if (p !== cur) return;
      drawSecrets();
    }

    function drawSecrets() {
      const { own, hidden } = S.cache[cur.id];
      out.innerHTML = `
        <div class="toolbar">
          <label class="search">${icon('search')}<input class="input" placeholder="Search secret or key name" data-q value="${esc(ui.q)}" aria-label="Search secrets"></label>
          <label class="sm-sw"><input type="checkbox" class="switch" data-group ${ui.group ? 'checked' : ''}>Group by env</label>
          <div class="grow"></div>
          <span class="sm-scope" data-tip="${hidden ? `${hidden} secrets of other workspaces in this account are hidden` : 'Every secret in this account belongs to this workspace'}">${icon('filter')}<b data-n>${own.length}</b>&nbsp;secrets of <code>${esc(ws.smTag)}</code>${hidden ? `<span class="faint">&nbsp;· ${hidden} of other workspaces hidden</span>` : ''}</span>
        </div>
        <div data-groups></div>`;
      const q = out.querySelector('[data-q]'), groups = out.querySelector('[data-groups]');
      q.oninput = () => { ui.q = q.value; list(); };
      out.querySelector('[data-group]').onchange = e => { ui.group = e.target.checked; list(); };
      function list() {
        const v = ui.q.trim().toLowerCase();
        const ds = own.filter(s => !v || s.name.includes(v) || s.keys.some(k => k.toLowerCase().includes(v)));
        out.querySelector('[data-n]').textContent = ds.length;
        if (!ds.length) { groups.innerHTML = `<div class="card"><div class="empty">${icon('search')}<b>No secret matches “${esc(ui.q)}”</b><span>Search looks at secret names and key names.</span><button class="btn sm" data-clear>Clear search</button></div></div>`; groups.querySelector('[data-clear]').onclick = () => { ui.q = ''; q.value = ''; list(); }; return; }
        const by = ui.group ? cur.envs.map(e => [e, ds.filter(s => s.env === e)]).filter(([, l]) => l.length) : [['', ds]];
        groups.innerHTML = by.map(([env, l]) => `<section class="card sm-group">
          ${env ? `<div class="sm-ghead">${envDot(env)}<b>${env}</b><span class="badge">${l.length}</span><span class="faint sm-gpath">${esc(filePath(ws, env))}</span><div class="grow"></div>
            <button class="btn sm" data-cmp="${env}">${icon('share')}Compare</button><button class="btn sm primary" data-fetchall="${env}">${icon('download')}Fetch ${env} to file</button></div>` : ''}
          <div class="row head sm-row"><span>Secret</span><span>Keys</span><span>Updated</span><span class="sm-r">Actions</span></div>
          <div class="list stagger">${l.map((s, i) => rowHtml(s, i, !env)).join('')}</div></section>`).join('');
      }
      function rowHtml(s, i, showEnv) {
        const f = S.fetched[s.name];
        return `<div class="row sm-row" data-n="${esc(s.name)}" style="--i:${i}">
          <div class="sm-name"><code><span class="faint">${esc(s.tag)}/${esc(s.env.toLowerCase())}/</span>${esc(s.svc)}</code>${showEnv ? `<span class="sm-envchip">${envDot(s.env)}${s.env}</span>` : ''}${f ? `<span class="badge ${f.keys.length < s.keys.length ? 'warn' : 'ok'} sm-fetched" data-tip="${f.keys.length < s.keys.length ? `Local file misses ${s.keys.length - f.keys.length} key(s) — fetch again` : 'Local file is up to date'}">${icon(f.keys.length < s.keys.length ? 'alert' : 'check')}fetched ${JIG.ago((Date.now() - f.at) / 60000)}</span>` : ''}</div>
          <button class="sm-keys" data-a="keys" data-tip="See key names">${icon('key')}${s.keys.length}</button>
          <span class="faint sm-upd">${JIG.ago(s.upd)}</span>
          <div class="sm-acts"><button class="btn ghost sm icon" data-a="arn" data-tip="Copy ARN" aria-label="Copy ARN of ${esc(s.name)}">${icon('copy')}</button><button class="btn ghost sm" data-a="keys">${icon('eye')}Keys</button><button class="btn sm" data-a="fetch">${icon('download')}Fetch</button></div>
          <span class="sm-prog"><i></i></span></div>`;
      }
      groups.onclick = async e => {
        const ca = e.target.closest('[data-cmp]'); if (ca) { ui.cmpFrom = ca.dataset.cmp; ui.tab = 'env'; body.closest('.sm').querySelector(`.tabs [data-id=env]`).click(); return; }
        const fa = e.target.closest('[data-fetchall]'); if (fa) return fetchFlow(cur.envs.includes(fa.dataset.fetchall) ? own.filter(s => s.env === fa.dataset.fetchall) : []);
        const row = e.target.closest('[data-n]'), a = e.target.closest('[data-a]'); if (!row || !a) return;
        const s = own.find(x => x.name === row.dataset.n);
        if (a.dataset.a === 'arn') JIG.copy(s.arn, 'ARN copied');
        if (a.dataset.a === 'keys') keysDrawer(s, cur, S.fetched[s.name], filePath(ws, s.env), () => fetchFlow([s]));
        if (a.dataset.a === 'fetch') fetchFlow([s]);
      };
      // Fetch về file: luôn gõ tên env để xác nhận; value đi thẳng vào file, không qua trang
      async function fetchFlow(ds) {
        if (!ds.length) return;
        const env = ds[0].env, one = ds.length === 1;
        const ok = await JIG.confirm({
          title: one ? `Fetch ${esc(ds[0].svc)} (${env}) to file` : `Fetch ${ds.length} ${env} secrets to file`, danger: env === 'PROD' || env === 'PREPROD', confirm: 'Fetch', typeToConfirm: env,
          body: `<p>Jig reads ${one ? `<b>${esc(ds[0].name)}</b>` : `<b>${ds.length}</b> secrets`} from <b>${esc(cur.id)}</b> and writes the values to</p><p><code class="sm-path">${esc(filePath(ws, env))}</code></p><p>The current file is kept as a <code>.backup-</code> copy. Values go straight to the file and are never shown on this page.</p>`,
        });
        if (!ok) return;
        for (const s of ds) {
          const row = groups.querySelector(`[data-n="${CSS.escape(s.name)}"]`);
          if (row) { row.classList.add('sm-busy'); row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
          await JIG.sleep(one ? 900 : 260);
          S.fetched[s.name] = { at: Date.now(), keys: [...s.keys] };
          if (row) { row.classList.remove('sm-busy'); const n = document.createElement('template'); n.innerHTML = rowHtml(s, 0, !ui.group).trim(); const nr = n.content.firstChild; nr.style.animation = 'none'; nr.classList.add('flash'); row.replaceWith(nr); }
        }
        JIG.toast(`Fetched ${one ? esc(ds[0].svc) : ds.length + ' secrets'} · ${env} → <code>aws_secrets_${env.toLowerCase()}.json</code>`);
      }
      list();
    }

    drawProf(); load();
  }

  // Ngăn kéo tên key. Value đọc lại từ FILE ĐÃ FETCH trên Mac (không gọi AWS): chưa fetch thì khoá; key chưa có trong file thì báo.
  function keysDrawer(s, p, f, path, onFetch) {
    const miss = f ? s.keys.filter(k => !f.keys.includes(k)) : [];
    const d = JIG.drawer({ title: `<code>${esc(s.name)}</code>`, sub: `profile ${esc(p.id)} · ${s.keys.length} keys on AWS · updated ${JIG.ago(s.upd)}`, width: 660, actions: `<button class="btn sm" data-arn>${icon('copy')}Copy ARN</button>` });
    const fake = k => ({ URL: `https://${s.svc}.${s.env.toLowerCase()}.internal:443`, number: '15000', secret: 'sk_' + hash(k + s.name).toString(36) + 'Q9x' + hash(s.name).toString(36), JSON: '{"newEditor":true}', text: k === 'LOG_LEVEL' ? 'info' : s.svc })[kindOf(k)];
    const src = f
      ? `<div class="callout ${miss.length ? '' : 'info'} sm-sec">${icon(miss.length ? 'alert' : 'folder')}<div class="sm-src"><div>Values from the local file · fetched ${JIG.ago((Date.now() - f.at) / 60000)}</div><code title="${esc(path)}">${esc(path)}</code><div class="sm-src-sub">${miss.length ? `${miss.length} key${miss.length > 1 ? 's are' : ' is'} on AWS but not in the local file. Fetch again to get ${miss.length > 1 ? 'them' : 'it'}.` : 'Press and hold <b>Hold to reveal</b> to see one value; it hides when you let go. Jig reads the local file, not AWS.'}</div></div>${miss.length ? `<button class="btn sm" data-refetch>${icon('download')}Fetch again</button>` : ''}</div>`
      : `<div class="callout sm-sec">${icon('lock')}<div class="sm-src"><div><b>Not fetched yet</b></div><div class="sm-src-sub">Values are read from the local file <code>${esc(path)}</code>. Fetch first to reveal them.</div></div><button class="btn sm primary" data-refetch>${icon('download')}Fetch</button></div>`;
    const hold = k => {
      const tip = !f ? 'Fetch first — values are read from the local file' : miss.includes(k) ? 'Not in local file — fetch again' : '';
      return `<span ${tip ? `data-tip="${tip}"` : ''}><button class="btn ghost sm sm-hold" data-hold aria-label="Hold to reveal ${k}" ${tip ? 'disabled' : ''}>${icon('eye')}<span>Hold to reveal</span></button></span>`;
    };
    d.el.innerHTML = `${src}
      <label class="search sm-kq">${icon('search')}<input class="input" placeholder="Filter keys" data-kq></label>
      <div class="card stagger" data-keys>${s.keys.map((k, i) => `<div class="row sm-krow" style="--i:${i}" data-k="${k}"><code class="sm-kname">${k}</code><span class="tag sm-kind">${kindOf(k)}</span>${f && miss.includes(k) ? '<span class="badge warn sm-notlocal">not in local file</span>' : `<span class="sm-val ${f ? '' : 'off'}" data-v>••••••••••••</span>`}
        ${hold(k)}<button class="btn ghost sm icon" data-ck data-tip="Copy key name">${icon('copy')}</button></div>`).join('')}</div>`;
    d.root.querySelector('[data-arn]').onclick = () => JIG.copy(s.arn, 'ARN copied');
    d.el.querySelector('[data-refetch]')?.addEventListener('click', () => { d.close(); onFetch(); });
    d.el.querySelector('[data-kq]').oninput = e => { const v = e.target.value.toUpperCase(); d.el.querySelectorAll('[data-k]').forEach(r => r.hidden = !r.dataset.k.includes(v)); };
    d.el.querySelectorAll('[data-k]').forEach(r => {
      const k = r.dataset.k, v = r.querySelector('[data-v]'), b = r.querySelector('[data-hold]');
      r.querySelector('[data-ck]').onclick = () => JIG.copy(k, 'Key name copied');
      if (b.disabled || !v) return;
      const show = e => { e.preventDefault(); v.textContent = fake(k); v.title = v.textContent; v.classList.add('on'); b.classList.add('on'); };
      const hide = () => { v.textContent = '••••••••••••'; v.title = ''; v.classList.remove('on'); b.classList.remove('on'); };
      b.addEventListener('pointerdown', show); ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(ev => b.addEventListener(ev, hide));
      b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') show(e); }); b.addEventListener('keyup', hide);
    });
  }

  // ══ Tab Compare envs: so trường giữa hai env, chỉ tên + loại value ══
  function drawCompare(body, ws) {
    const envs = ws.envs, a0 = ui.cmpFrom && envs.includes(ui.cmpFrom) ? ui.cmpFrom : envs[0], b0 = envs.find(e => e !== a0);
    body.innerHTML = `<div class="card card-pad sm-cmpbar">
        <label class="field"><span class="faint sm-lab">From</span><select class="select" data-a>${envs.map(e => `<option ${e === a0 ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        <button class="btn ghost icon sm-swapbtn" data-swap data-tip="Swap" aria-label="Swap environments">⇄</button>
        <label class="field"><span class="faint sm-lab">To</span><select class="select" data-b>${envs.map(e => `<option ${e === b0 ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
        <button class="btn primary" data-go>${icon('share')}Compare</button>
        <p class="faint sm-cmpnote">Compares the newest secret file of each environment on this Mac, field by field. Values are read only to compare and never shown: you see field names, the kind of value and what looks wrong.</p>
      </div><div data-res></div>`;
    const A = body.querySelector('[data-a]'), B = body.querySelector('[data-b]'), res = body.querySelector('[data-res]');
    body.querySelector('[data-swap]').onclick = () => { [A.value, B.value] = [B.value, A.value]; };
    body.querySelector('[data-go]').onclick = async () => {
      const a = A.value, b = B.value; if (a === b) { JIG.toast('Choose two different environments', 'warn'); return; }
      res.innerHTML = `<div class="card card-pad" style="display:grid;gap:10px;margin-top:16px">${'<span class="skel" style="height:20px"></span>'.repeat(6)}</div>`;
      await JIG.sleep(700);
      const rows = [];
      services(ws).slice(0, 9).forEach(svc => KEYS.slice(0, 10).forEach(k => {
        const h = hash(svc + k + a + b) % 23;
        const f = h === 0 ? ['err', `missing in ${b}`] : h === 1 ? ['warn', `only in ${b}`] : h === 2 ? ['err', `${b} value points to ${a}`] : h === 3 ? ['warn', 'kind differs'] : h < 9 ? ['ok', 'differs as expected'] : null;
        if (f) rows.push({ svc, k, f, ka: f[1].startsWith('only') ? '—' : kindOf(k), kb: f[1].startsWith('missing') ? '—' : f[1] === 'kind differs' ? 'text' : kindOf(k) });
      }));
      const cnt = t => rows.filter(r => r.f[0] === t).length;
      const draw = all => {
        const ds = rows.filter(r => all || r.f[0] !== 'ok');
        res.innerHTML = `<div class="sm-sum stagger"><div class="sm-stat err" style="--i:0"><b>${cnt('err')}</b><span>must fix</span></div><div class="sm-stat warn" style="--i:1"><b>${cnt('warn')}</b><span>review</span></div><div class="sm-stat ok" style="--i:2"><b>${cnt('ok')}</b><span>differ as expected</span></div><label class="sm-sw" style="margin-left:auto"><input type="checkbox" class="switch" data-all ${all ? 'checked' : ''}>Show expected differences</label></div>
          <div class="card"><div class="row head sm-crow"><span>Secret</span><span>Field</span><span>${a}</span><span>${b}</span><span>Finding</span></div><div class="list stagger">${ds.map((r, i) => `<div class="row sm-crow" style="--i:${Math.min(i, 20)}"><code>${esc(ws.smTag)}/…/${esc(r.svc)}</code><code>${r.k}</code><span class="tag">${r.ka}</span><span class="tag">${r.kb}</span><span class="badge ${r.f[0]}">${esc(r.f[1])}</span></div>`).join('')}</div></div>`;
        res.querySelector('[data-all]').onchange = e => draw(e.target.checked);
      };
      draw(false);
    };
    if (ui.cmpFrom) { ui.cmpFrom = null; body.querySelector('[data-go]').click(); }
  }

  // ══ Tab Config matrix: kết quả Compare with code mới nhất, service × env ══
  function drawMatrix(body, ws) {
    const envs = ws.envs, svcs = services(ws);
    const cell = (s, e) => { const h = hash(s + e) % 11; return h < 6 ? ['ok', icon('check'), 'OK'] : h < 7 ? ['err', icon('x'), 'missing'] : h < 8 ? ['err', icon('shield'), 'breaks a rule'] : h < 9 ? ['warn', icon('alert'), 'review'] : h < 10 ? ['run', icon('clock'), 'pushed, deploy to load'] : ['', '—', 'not compared yet']; };
    body.innerHTML = `<div class="toolbar"><span class="muted" style="font-size:var(--fs-sm)">Each cell is the latest <b>Compare with code</b> of that environment. Values are not shown.</span><div class="grow"></div><label class="sm-sw"><input type="checkbox" class="switch" data-err>Errors only</label><button class="btn" data-run>${icon('refresh')}Compare with code</button></div>
      <div class="sm-mx-wrap"><div class="card sm-mx" style="--n:${envs.length}"><div class="sm-mx-row sm-mx-head"><span>Service</span>${envs.map(e => `<span>${envDot(e)}${e}</span>`).join('')}</div><div class="stagger" data-rows></div></div>
      <div class="card card-pad sm-mx-det" data-det><div class="empty" style="padding:24px">${icon('info')}<span>Click a cell to see what is wrong and where to fix it.</span></div></div></div>`;
    const rowsEl = body.querySelector('[data-rows]'), det = body.querySelector('[data-det]');
    const draw = errOnly => { rowsEl.innerHTML = svcs.filter(s => !errOnly || envs.some(e => cell(s, e)[0] === 'err')).map((s, i) => `<div class="sm-mx-row" style="--i:${i}"><span class="sm-mx-svc">${esc(s)}</span>${envs.map(e => { const [k, g, l] = cell(s, e); return `<button class="sm-mx-c ${k}" data-s="${esc(s)}" data-e="${e}" data-tip="${esc(l)}">${g}</button>`; }).join('')}</div>`).join(''); };
    draw(false);
    body.querySelector('[data-err]').onchange = e => draw(e.target.checked);
    rowsEl.onclick = e => {
      const c = e.target.closest('[data-s]'); if (!c) return; rowsEl.querySelectorAll('.sm-mx-c.on').forEach(x => x.classList.remove('on')); c.classList.add('on');
      const [k, g, l] = cell(c.dataset.s, c.dataset.e), keys = KEYS.filter((_, i) => (hash(c.dataset.s + i) % 5) === 0).slice(0, 3);
      det.innerHTML = `<div class="sm-det-h">${envDot(c.dataset.e)}<b>${esc(c.dataset.s)}</b><span class="faint">${c.dataset.e}</span><span class="badge ${k}">${g} ${esc(l)}</span></div>
        ${k === 'ok' ? '<p class="muted">Every variable the code reads is set and passes its rules.</p>' : k === '' ? '<p class="muted">This environment has not been compared with code yet.</p>' : `<div class="list">${keys.map(x => `<div class="sm-det-i"><code>${x}</code><span class="muted">${k === 'err' ? 'read by code at <code>src/config.ts:' + (hash(x) % 90 + 10) + '</code>, not in the file' : k === 'warn' ? 'points to another environment' : 'pushed, the service must be redeployed'}</span></div>`).join('')}</div>
        <div class="sm-det-act"><button class="btn sm" data-fix>${icon('tool')}Fill in Secrets</button><button class="btn ghost sm" data-ign>Ignore with a reason</button></div>`}`;
      det.classList.remove('flash'); void det.offsetWidth; det.classList.add('flash');
      det.querySelector('[data-fix]')?.addEventListener('click', () => JIG.toast('Would open Fill secrets for ' + esc(c.dataset.s) + ' · ' + c.dataset.e, 'info'));
      det.querySelector('[data-ign]')?.addEventListener('click', () => JIG.toast('Would add an entry to .jig/ignore.json', 'info'));
    };
    body.querySelector('[data-run]').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spin"></span>Pulling code of ' + svcs.length + ' services…'; rowsEl.querySelectorAll('.sm-mx-c').forEach((c, i) => { c.style.animationDelay = (i % envs.length) * 60 + 'ms'; c.classList.add('sm-scan'); }); await JIG.sleep(1400); rowsEl.querySelectorAll('.sm-mx-c').forEach(c => c.classList.remove('sm-scan')); b.disabled = false; b.innerHTML = icon('refresh') + 'Compare with code'; JIG.toast('Compared code with the secret files of ' + envs.join(', ')); };
  }

  // ══ Tab Push to AWS: so file trên Mac với AWS rồi đẩy thay đổi ══
  function drawPush(body, ws) {
    let env = ws.envs.includes(JIG.env) ? JIG.env : ws.envs[0];
    body.innerHTML = `<div class="toolbar" data-bar></div><div data-res></div>`;
    const tabs = JIG.envTabs({ envs: ws.envs, onChange: e => { env = e; run(); } });
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.env === env));
    const bar = body.querySelector('[data-bar]'); bar.append(tabs);
    bar.insertAdjacentHTML('beforeend', '<div class="grow"></div><span class="faint" style="font-size:var(--fs-sm)">Only updates existing secrets. Never creates or deletes one.</span>');
    const res = body.querySelector('[data-res]');
    async function run() {
      const p = st(ws).profiles.find(x => x.envs.includes(env));
      res.innerHTML = `<div class="card">${'<div class="row"><span class="skel" style="width:60%"></span></div>'.repeat(5)}</div>`;
      await JIG.sleep(550);
      if (!p || p.status !== 'ok') { res.innerHTML = `<div class="card sm-gate"><span class="sm-gate-ico warn">${icon('lock')}</span><div><h3>${env} needs profile ${esc(p ? p.id : '?')}</h3><p class="muted">Sign in to <code>${esc(p ? p.id : '?')}</code> on the Secrets tab first.</p></div><button class="btn" data-go>${icon('key')}Go to Secrets</button></div>`; res.querySelector('[data-go]').onclick = () => document.querySelector('.sm .tabs [data-id=list]').click(); return; }
      const ch = services(ws).map(s => ({ s, h: hash(s + env) % 7 })).filter(x => x.h < 3).map(x => ({ name: `${ws.smTag}/${env.toLowerCase()}/${x.s}`, add: x.h === 0 ? 2 : 0, chg: 1 + (x.h % 2), del: x.h === 2 ? 1 : 0 }));
      if (!ch.length) { res.innerHTML = `<div class="card"><div class="empty">${icon('check')}<b>The file matches AWS</b><span>Nothing to push for ${env}.</span></div></div>`; return; }
      res.innerHTML = `<div class="card"><div class="card-head"><h3>Changes to write</h3><span class="badge info">${ch.length}</span><span class="faint" style="font-size:var(--fs-sm)">profile ${esc(p.id)}</span></div>
        <div class="row head sm-prow"><input type="checkbox" class="check" checked data-all aria-label="Select all"><span>Secret</span><span>Changes</span></div>
        <div class="list stagger">${ch.map((c, i) => `<label class="row sm-prow" style="--i:${i}" data-n="${esc(c.name)}"><input type="checkbox" class="check" checked><code>${esc(c.name)}</code><span class="sm-chg">${c.add ? `<span class="badge ok">+${c.add} added</span>` : ''}<span class="badge warn">~${c.chg} changed</span>${c.del ? `<span class="badge err">−${c.del} removed</span>` : ''}</span></label>`).join('')}</div>
        <div class="card-pad sm-pfoot"><span class="faint">Field names only; values are not shown.</span><button class="btn danger" data-push>${icon('download')}Push to AWS</button></div></div>`;
      const boxes = () => [...res.querySelectorAll('.list .check')];
      res.querySelector('[data-all]').onchange = e => boxes().forEach(b => b.checked = e.target.checked);
      res.querySelector('[data-push]').onclick = async () => {
        const pick = boxes().filter(b => b.checked).map(b => b.closest('[data-n]'));
        if (!pick.length) return JIG.toast('Select at least one secret', 'warn');
        if (!await JIG.confirm({ title: `Push ${pick.length} secrets to ${env}`, danger: true, confirm: 'Push to AWS', typeToConfirm: env, body: `<p>Writes the selected changes with profile <b>${esc(p.id)}</b>. Services load new values on their next deploy.</p>` })) return;
        for (const r of pick) { r.querySelector('.sm-chg').innerHTML = '<span class="spin"></span>'; await JIG.sleep(300); r.querySelector('.sm-chg').innerHTML = `<span class="badge ok">${icon('check')}pushed</span>`; r.classList.add('flash'); }
        JIG.toast(`Pushed ${pick.length} secrets to ${env} · deploy to load`);
      };
    }
    run();
  }

  // ══ Tab Files on Mac: file hiện tại + bản backup theo env ══
  function drawFiles(body, ws) {
    const S = st(ws);
    S.files ||= ws.envs.flatMap((e, i) => [{ env: e, name: `aws_secrets_${e.toLowerCase()}.json`, kind: 'current', min: 30 + i * 200, keys: 120 + i * 7 }, { env: e, name: `aws_secrets_${e.toLowerCase()}.backup-2026-11-2${7 - i}-0930.json`, kind: 'backup', min: 2600 + i * 900, keys: 118 + i * 7 }]);
    const draw = () => {
      body.innerHTML = `<div class="toolbar"><span class="muted" style="font-size:var(--fs-sm)">Each environment keeps one current file and one backup, newest first. Values are not shown.</span><div class="grow"></div><button class="btn" data-cmp disabled>${icon('share')}Compare selected</button></div>
        <div class="card"><div class="row head sm-frow"><span></span><span>Env</span><span>File</span><span>Kind</span><span>Time</span><span>Keys</span><span></span></div>
        <div class="list stagger">${S.files.map((f, i) => `<div class="row sm-frow" style="--i:${i}" data-i="${i}"><input type="checkbox" class="check" aria-label="Select ${esc(f.name)}"><span class="sm-envchip">${envDot(f.env)}${f.env}</span><code>${esc(f.name)}</code><span class="badge ${f.kind === 'current' ? 'info' : ''}">${f.kind}</span><span class="faint">${JIG.ago(f.min)}</span><span class="mono">${f.keys}</span>${f.kind === 'backup' ? `<button class="btn ghost sm icon" data-del data-tip="Delete backup" aria-label="Delete ${esc(f.name)}">${icon('trash')}</button>` : '<span></span>'}</div>`).join('')}</div></div><div data-res></div>`;
      const cmp = body.querySelector('[data-cmp]'), sel = () => [...body.querySelectorAll('.list .check')].filter(c => c.checked);
      body.querySelector('.list').onchange = () => { cmp.disabled = sel().length !== 2; cmp.dataset.tip = sel().length === 2 ? '' : 'Select exactly two files'; };
      cmp.onclick = async () => { const [a, b] = sel().map(c => S.files[+c.closest('[data-i]').dataset.i]); const r = body.querySelector('[data-res]'); r.innerHTML = '<div class="card card-pad" style="margin-top:16px"><span class="skel" style="height:60px;display:block"></span></div>'; await JIG.sleep(500); r.innerHTML = `<div class="card" style="margin-top:16px"><div class="card-head"><h3>Differences</h3><span class="faint" style="font-size:var(--fs-sm)">${esc(a.name)} → ${esc(b.name)}</span></div><div class="list stagger">${services(ws).slice(0, 4).map((s, i) => `<div class="row sm-drow" style="--i:${i}"><code>${esc(s)}</code><span class="badge ok">+${i % 2}</span><span class="badge err">−${(i + 1) % 2}</span><span class="badge warn">~${i + 1} changed value</span></div>`).join('')}</div></div>`; };
      body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const i = +b.closest('[data-i]').dataset.i, f = S.files[i]; if (!await JIG.confirm({ title: 'Delete backup file?', danger: true, confirm: 'Delete', body: `<p><code>${esc(f.name)}</code> is removed from this Mac. The current file of ${f.env} stays.</p>` })) return; const row = b.closest('[data-i]'); row.classList.add('sm-out'); await JIG.sleep(300); S.files.splice(i, 1); draw(); JIG.toast('Deleted ' + esc(f.name)); });
    };
    draw();
  }
})();

// Màn Setup: tab dọc bên trái, nhớ theo hash #setup/<tab>. Mọi ô nhập khai data-k="<tab>.<khoá>"; bản nháp so với bản đã lưu → dirty theo tab.
(() => {
  const { esc, icon, brand } = JIG;

  // ── Giao diện: áp dụng NGAY khi tải trang (mọi màn), không chỉ khi mở Setup ──
  const LOOK_DEF = { theme: 'midnight', size: 'md', railIcon: false, railSide: 'left', sideSide: 'left', motion: 'full', termFont: 'JetBrains Mono', termSize: 13 };
  const SCALE = { sm: .92, md: 1, lg: 1.1 };
  const FS = { xs: 11.5, sm: 12.5, md: 13.5, lg: 15, xl: 18, '2xl': 22 };
  const applyLook = l => {
    const r = document.documentElement, b = document.body;
    r.dataset.theme = l.theme;
    for (const [k, v] of Object.entries(FS)) r.style.setProperty('--fs-' + k, (v * SCALE[l.size]).toFixed(1) + 'px');
    if (!b) return;
    b.classList.toggle('st-rail-icon', !!l.railIcon);
    b.classList.toggle('st-rail-right', l.railSide === 'right');
    b.classList.toggle('st-calm', l.motion === 'calm');
  };
  const look = () => ({ ...LOOK_DEF, ...JIG.store.get('look', {}) });
  applyLook(look());
  addEventListener('DOMContentLoaded', () => applyLook(look()));

  // ── Dữ liệu giả ──
  const TOOLS = [
    { n: 'python3', ico: () => icon('box'), path: '/opt/homebrew/bin/python3', v: 'Python 3.12.7', for: 'Starting Jig', inst: 'brew install python' },
    { n: 'git', ico: () => brand('gitlab', 18, { mono: true }), path: '/usr/bin/git', v: 'git version 2.45.1', for: 'Tags, push, merge requests', inst: 'xcode-select --install' },
    { n: 'ssh', ico: () => icon('terminal'), path: '/usr/bin/ssh', v: 'OpenSSH_9.8p1', for: 'SSH', inst: 'Comes with macOS.' },
    { n: 'tmux', ico: () => icon('log'), path: '/opt/homebrew/bin/tmux', v: 'tmux 3.5a', for: 'SSH terminals that survive restarts', inst: 'brew install tmux' },
    { n: 'aws', ico: () => brand('amazonaws', 18), path: '', v: '', for: 'Fetch Secrets, AWS SSO', inst: 'brew install awscli' },
    { n: 'kubectl', ico: () => brand('kubernetes', 18), path: '/opt/homebrew/bin/kubectl', v: 'Client v1.31.2', for: 'Pod logs from Argo CD', inst: 'brew install kubectl' },
    { n: 'node', ico: () => icon('box'), path: '/opt/homebrew/bin/node', v: 'v22.11.0', for: 'Argo sign-in window', inst: 'brew install node' },
    { n: 'brew', ico: () => icon('download'), path: '/opt/homebrew/bin/brew', v: 'Homebrew 4.4.6', for: 'Installing the tools above', inst: 'Get it from brew.sh' },
    { n: 'claude', ico: () => icon('sparkle'), path: '', v: '', for: 'Ask Claude on a host (SSH)', inst: 'npm install -g @anthropic-ai/claude-code' },
    { n: 'ttyd', ico: () => icon('globe'), path: '', v: '', for: 'Only with CAU_TERM=ttyd', inst: 'brew install ttyd', optional: true },
  ];
  // Kết nối theo workspace: CFM có thêm Jenkins PROD
  const conns = ws => [
    { id: 'gitlab', name: 'GitLab', b: 'gitlab', url: 'https://gitlab.corp.example', who: '@' + MOCK.me.handle, tokenLabel: 'Personal access token', token: 'glpat-••••••••••••••Qx7c', scope: 'api, read_repository', exp: '2027-02-14', ok: true },
    // Jenkins, Argo CD: mỗi tổ chức có một bộ NON-PROD (SIT, UAT, …) và một bộ PROD; địa chỉ lấy từ General (chủ dự án chốt 30/11)
    { id: 'jenkins', name: 'Jenkins', b: 'jenkins', tokenLabel: 'API token', user: true, parts: {
      np: { who: MOCK.me.handle, token: '11a8••••••••••••••••4e02', ok: true },
      prod: { who: '', token: '', ok: null } } },
    { id: 'argo', name: 'Argo CD', b: 'argo', tokenLabel: 'argocd.token', parts: {
      np: { who: 'SSO · ' + MOCK.me.handle, token: 'eyJh••••••••••••••••••J9', exp: '2 h ago', ok: false, err: 'Token expired 2 h ago. Sign in again.' },
      prod: { who: '', token: '', ok: null } } },
    { id: 'aws', name: 'AWS', b: 'amazonaws', url: 'https://aeh.awsapps.com/start', who: 'SSO · AdministratorAccess', sso: true, ok: true, exp: 'Session ends 18:40' },
  ];

  // Tab: id, nhãn, icon, mô tả ngắn
  const TABS = [
    { id: 'general', label: 'General', ico: 'user', sub: 'Profile and organization' },
    { id: 'workspaces', label: 'Workspaces', ico: 'folder', sub: 'Projects and AWS envs' },
    { id: 'connections', label: 'Connections', ico: 'link', sub: 'GitLab, Jenkins, Argo, AWS' },
    { id: 'security', label: 'Security', ico: 'lock', sub: 'Code and production' },
    { id: 'appearance', label: 'Appearance', ico: 'palette', sub: 'Theme, size, layout' },
    { id: 'tools', label: 'Tools', ico: 'tool', sub: 'Programs on this Mac' },
    { id: 'sharing', label: 'Sharing', ico: 'share', sub: 'DevOps page' },
  ];

  // ── Trạng thái form: saved (đã lưu, nhớ qua localStorage) và draft (đang sửa) ──
  const SAVED_DEF = {
    'general.name': MOCK.me.name, 'general.org': 'AEH TechX',
    'general.gitlab': 'https://gitlab.corp.example', 'general.sso': 'https://aeh.awsapps.com/start',
    ...Object.fromEntries(MOCK.workspaces.flatMap(w => w.envs.map(e => [`workspaces.${w.id}.${e}`, `${w.smTag}-${e.toLowerCase()}`]))),
    'general.ep.jenkins.np': 'https://jenkins.corp.example', 'general.ep.jenkins.prod': 'https://jenkins-prod.corp.example',
    'general.ep.argo.np': 'https://argocd.corp.example', 'general.ep.argo.prod': '', 'general.ep.preprod': 'np',
    ...Object.fromEntries(['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'].map(t => ['tools.rail.' + t, true])),
    'security.idle': true, 'security.idleMin': '15', 'security.remember': '15',
    'sharing.on': false, 'sharing.p.eduai-workshop-adlc': true, 'sharing.p.classforme': false,
  };
  const S = { saved: { ...SAVED_DEF, ...JIG.store.get('setup', {}) }, draft: {} };
  // Công cụ trên rail chỉ do tab Tools quyết (bỏ vai, chủ dự án chốt 30/11): ẩn bằng class trên body, sống qua lần rail dựng lại
  const RAIL = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'];
  const applyRail = () => document.body && RAIL.forEach(t => document.body.classList.toggle('st-hide-' + t, S.saved['tools.rail.' + t] === false));
  applyRail(); addEventListener('DOMContentLoaded', applyRail);
  const val = k => k in S.draft ? S.draft[k] : S.saved[k];
  const dirtyKeys = tab => Object.keys(S.draft).filter(k => k.startsWith(tab + '.') && S.draft[k] !== S.saved[k]);

  let root = null, tab = 'general', W = null; // W = workspace hiện tại
  const toolState = TOOLS.map(t => ({ ...t }));
  let connState = null;

  // ── Khung ──
  function render(el, ctx) {
    root = el; W = ctx.ws; connState = conns(W);
    tab = TABS.some(t => t.id === JIG.sub()) ? JIG.sub() : (JIG.store.get('setup-tab', 'general'));
    el.innerHTML = JIG.pageHead({
      iconName: 'gear', title: 'Setup', sub: 'Everything Jig needs on this Mac. Tokens stay in the macOS Keychain.',
      actions: `<span class="st-health" data-health></span><button class="btn" data-checkall>${icon('refresh')}Check everything</button>`,
    }) + `<div class="st-wrap"><nav class="st-nav" role="tablist" aria-orientation="vertical" aria-label="Setup sections"><span class="st-nav-ink"></span>${TABS.map(t => `<button role="tab" data-tab="${t.id}" aria-selected="${t.id === tab}"><span class="st-nav-ico">${icon(t.ico)}</span><span class="st-nav-txt"><b>${t.label}</b><small>${t.sub}</small></span><span class="st-nav-badge" data-badge="${t.id}"></span></button>`).join('')}</nav><section class="st-body" role="tabpanel"></section></div>`;
    el.querySelector('.st-nav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
    el.querySelector('.st-nav').addEventListener('keydown', e => {
      const ids = TABS.map(t => t.id), i = ids.indexOf(tab), j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ids.length - 1 }[e.key];
      if (j == null) return; e.preventDefault(); go(ids[(j + ids.length) % ids.length]); el.querySelector(`[data-tab="${tab}"]`).focus();
    });
    el.querySelector('[data-checkall]').onclick = checkAll;
    new ResizeObserver(moveInk).observe(el.querySelector('.st-nav'));
    draw(); badges();
  }

  function go(id) {
    if (id === tab) return;
    tab = id; JIG.store.set('setup-tab', id);
    history.replaceState(null, '', '#setup/' + id);
    root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === id));
    draw();
  }
  // Bảng lệnh (⌘⇧P) mở #setup/appearance khi đang ở Setup: router không dựng lại, nên tự nghe
  addEventListener('hashchange', () => { if (root?.isConnected && location.hash.startsWith('#setup/')) go(JIG.sub()); });

  function moveInk() {
    const on = root?.querySelector('.st-nav [aria-selected=true]'), ink = root?.querySelector('.st-nav-ink');
    if (on && ink) { ink.style.top = on.offsetTop + 'px'; ink.style.height = on.offsetHeight + 'px'; }
  }

  function draw() {
    const body = root.querySelector('.st-body');
    body.innerHTML = `<div class="st-pane">${PANES[tab]()}</div>${saveBar()}`;
    wire(body); moveInk(); refreshDirty();
    body.scrollTop = 0;
  }

  const saveBar = () => `<div class="st-savebar" data-savebar hidden><span class="dot warn"></span><span data-dcount>Unsaved changes</span><span class="grow"></span><button class="btn ghost" data-revert>Revert</button><button class="btn primary" data-save>${icon('check')}Save changes</button></div>`;

  // Gắn sự kiện chung cho ô nhập data-k
  function wire(body) {
    body.querySelectorAll('[data-k]').forEach(i => {
      const k = i.dataset.k, v = val(k);
      if (i.type === 'checkbox') i.checked = !!v; else if (i.type === 'radio') i.checked = i.value === v; else i.value = v ?? '';
    });
    body.addEventListener('input', e => {
      const i = e.target.closest('[data-k]'); if (!i) return;
      S.draft[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value;
      refreshDirty(); i.closest('.st-field,label')?.classList.add('st-touched');
    });
    body.querySelector('[data-revert]').onclick = () => { dirtyKeys(tab).forEach(k => delete S.draft[k]); draw(); JIG.toast('Changes reverted', 'info'); };
    body.querySelector('[data-save]').onclick = save;
    (WIRE[tab] || (() => { }))(body);
  }

  function refreshDirty() {
    const n = dirtyKeys(tab).length, bar = root.querySelector('[data-savebar]');
    if (bar) { bar.hidden = !n; bar.querySelector('[data-dcount]').textContent = n === 1 ? '1 unsaved change' : `${n} unsaved changes`; }
    root.querySelectorAll('.st-body [data-k]').forEach(i => i.closest('.st-field,.st-railtool')?.classList.toggle('st-dirty', S.draft[i.dataset.k] !== undefined && S.draft[i.dataset.k] !== S.saved[i.dataset.k]));
    badges();
  }

  async function save() {
    const keys = dirtyKeys(tab), btn = root.querySelector('[data-save]');
    const badEp = keys.find(k => k.startsWith('general.ep.') && epErr(String(val(k)).trim()));
    if (badEp) { const i = root.querySelector(`[data-k="${badEp}"]`); i?.focus(); i?.closest('.st-ep-cell')?.classList.add('st-shake'); JIG.toast('Fix the address marked in red first.', 'err'); return; }
    // Đổi vai là đổi bộ công cụ trên rail: xác nhận
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Saving…';
    await JIG.sleep(650);
    keys.forEach(k => { S.saved[k] = S.draft[k]; delete S.draft[k]; });
    JIG.store.set('setup', Object.fromEntries(Object.entries(S.saved).filter(([k, v]) => SAVED_DEF[k] !== v)));
    applyRail();
    draw(); JIG.toast(`Saved ${keys.length} change${keys.length > 1 ? 's' : ''}`);
    root.querySelectorAll('.st-pane .card').forEach(c => c.classList.add('flash'));
  }

  // Đơn vị kết nối: GitLab, AWS là một; Jenkins, Argo CD là hai (NON-PROD, PROD). PROD chỉ tính khi workspace có PROD.
  const hasProd = () => W.envs.includes('PROD');
  const PART = { np: 'NON-PROD', prod: 'PROD' };
  const units = () => connState.flatMap(c => c.parts ? ['np', 'prod'].map(k => ({ c, k, t: c.parts[k], url: S.saved[`general.ep.${c.id}.${k}`], counted: k === 'np' || hasProd() })) : [{ c, t: c, url: c.url, counted: true }]);
  const unitOk = u => !!u.t.ok && !!u.url;
  // Lỗi của địa chỉ endpoint; rỗng là hợp lệ (Not set)
  const epErr = v => !v ? '' : /\s/.test(v) ? 'No spaces in an address.' : !/^https:\/\//.test(v) ? 'Use https:// at the start.' : !/^https:\/\/[^/\s]+\.[^/\s]+/.test(v) ? 'Add a host name, like https://jenkins.example.com' : '';
  const EPT = {}; // kết quả Test của từng ô endpoint

  // Huy hiệu trên tab: chấm dirty, số kết nối lỗi, công cụ thiếu
  function badges() {
    if (!root) return;
    const bad = { connections: units().filter(u => u.counted && !unitOk(u)).length, tools: toolState.filter(t => !t.path && !t.optional).length };
    TABS.forEach(t => {
      const b = root.querySelector(`[data-badge="${t.id}"]`); if (!b) return;
      const d = dirtyKeys(t.id).length;
      b.className = 'st-nav-badge' + (d ? ' dirty' : bad[t.id] ? ' warn' : '');
      b.textContent = d ? '' : bad[t.id] || '';
      b.title = d ? 'Unsaved changes' : bad[t.id] ? `${bad[t.id]} need attention` : '';
    });
    const us = units().filter(u => u.counted), total = us.length + toolState.filter(t => !t.optional).length, ready = us.filter(unitOk).length + toolState.filter(t => t.path && !t.optional).length;
    const h = root.querySelector('[data-health]');
    h.innerHTML = `<span class="st-ring" style="--p:${Math.round(ready / total * 100)}"></span><span><b>${ready}</b>/${total} ready</span>`;
  }

  async function checkAll() {
    const b = root.querySelector('[data-checkall]'); b.disabled = true; b.innerHTML = '<span class="spin"></span>Checking…';
    await JIG.sleep(1100);
    b.disabled = false; b.innerHTML = icon('refresh') + 'Check everything';
    const badC = units().filter(u => u.counted && !unitOk(u)).length, bad = badC + toolState.filter(t => !t.path && !t.optional).length;
    JIG.toast(bad ? `${bad} item${bad > 1 ? 's' : ''} need attention` : 'Everything is ready', bad ? 'warn' : 'ok');
    if (badC && tab !== 'connections') go('connections'); else draw();
  }

  // ── Khối dựng dùng chung ──
  const sec = (title, sub, inner, extra = '') => `<div class="card st-card stagger-child">${title ? `<div class="st-card-head"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</div>` : ''}<div class="st-card-body">${inner}</div></div>`;
  const field = (k, label, hint = '', attrs = '') => `<div class="st-field"><label for="f-${k}">${label}</label><input class="input" id="f-${k}" data-k="${k}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</div>`;
  const toggle = (k, label, hint = '') => `<label class="st-toggle st-field"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" class="switch" data-k="${k}"></label>`;
  const segRadio = (name, opts, cur) => `<div class="st-seg" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;

  // Bảng Jenkins & Argo CD: 2 hàng công cụ × 2 cột NON-PROD | PROD
  const EP = [['jenkins', 'Jenkins'], ['argo', 'Argo CD']];
  const epCell = (id, k, n) => { const key = `general.ep.${id}.${k}`; return `<div class="st-ep-cell st-field" data-ep="${key}" role="cell"><input class="input mono" data-k="${key}" aria-label="${n} ${PART[k]} address" placeholder="https://${id === 'argo' ? 'argocd' : 'jenkins'}.${k === 'np' ? 'nonprod' : 'prod'}.example.com" spellcheck="false" autocomplete="off"><div class="st-ep-act"><span class="st-ep-st" data-ep-st aria-live="polite"></span><span class="grow"></span><button class="btn sm ghost" data-ep-test>${icon('activity')}Test</button><button class="btn sm ghost icon" data-ep-open data-tip="Open in browser" aria-label="Open ${n} ${PART[k]}">${icon('external')}</button></div><small class="st-ep-err" data-ep-err role="alert" hidden></small></div>`; };
  const chip = e => `<span class="st-env" style="--c:${JIG.ENV_C[e]}">${e}</span>`;
  const epChips = () => {
    const pp = val('general.ep.preprod') === 'prod', np = W.envs.filter(e => e !== 'PROD' && !(pp && e === 'PREPROD')), pr = W.envs.filter(e => e === 'PROD' || (pp && e === 'PREPROD'));
    return `<div class="st-ep-use"><span class="st-ep-lab">NON-PROD address is used by</span>${np.map(chip).join('') || '<span class="faint">no env</span>'}</div><div class="st-ep-use"><span class="st-ep-lab">PROD address is used by</span>${pr.length ? pr.map(chip).join('') : `<span class="faint">No PROD env in ${esc(W.name)}. You can still fill it in for other workspaces.</span>`}</div>`;
  };
  const epTable = () => `<div class="st-ep"><div class="st-ep-h">${brand('jenkins', 16)}${brand('argo', 16)}<b>Jenkins &amp; Argo CD endpoints</b><span class="faint st-small">One address for NON-PROD envs, one for PROD.</span></div>
    <div class="st-ep-grid" role="table" aria-label="Jenkins and Argo CD endpoints"><div class="st-ep-row st-ep-head" role="row"><span role="columnheader"></span><span role="columnheader" class="st-ep-col">NON-PROD <small>SIT, PT, UAT…</small></span><span role="columnheader" class="st-ep-col prod">PROD ${hasProd() ? '' : `<small>No PROD env in this workspace</small>`}</span></div>
    ${EP.map(([id, n]) => `<div class="st-ep-row" role="row"><span class="st-ep-tool" role="rowheader">${brand(id, 20)}<b>${n}</b></span>${['np', 'prod'].map(k => epCell(id, k, n)).join('')}</div>`).join('')}</div>
    <div class="st-ep-note"><div data-ep-chips>${epChips()}</div>${W.envs.includes('PREPROD') ? `<label class="st-ep-pp st-field">PREPROD uses<select class="select" data-k="general.ep.preprod"><option value="np">NON-PROD</option><option value="prod">PROD</option></select></label>` : ''}</div></div>`;

  const PANES = {
    general: () => {
      return `<div class="st-stack stagger">` + sec('You', 'Shown in activity logs and on merge requests you approve.', `<div class="st-grid2">${field('general.name', 'Display name')}<div class="st-field"><label>GitLab handle</label><div class="st-ro"><code>@${MOCK.me.handle}</code><span class="badge ok">${icon('check')}from GitLab</span></div></div></div>`)
        + sec('Organization', 'Addresses every project of the organization uses. Workspaces may override them.',
          `${field('general.org', 'Organization name')}<div class="st-grid2">${field('general.gitlab', `${brand('gitlab', 14)} GitLab address`, '', 'spellcheck="false"')}${field('general.sso', `${brand('amazonaws', 14)} AWS SSO start URL`, '', 'spellcheck="false"')}</div>${epTable()}`,
          `<button class="btn sm" data-import>${icon('download')}Import from file…</button>`) + `</div>`;
    },

    workspaces: () => `<div class="st-stack stagger">` + sec('Workspaces', 'A workspace groups projects that share tools and secrets. Switch from the rail.',
      `<div class="list st-ws">${MOCK.workspaces.map((w, i) => `<div class="st-ws-row ${w.id === W.id ? 'on' : ''}" style="--i:${i}"><span class="st-ws-av" style="--ws:${w.color}">${esc(w.name[0])}</span><div class="grow"><b>${esc(w.name)}</b> ${w.id === W.id ? '<span class="badge info">Current</span>' : ''}<div class="faint mono st-small">${esc(w.gitlabGroup)}</div></div><div class="st-envs">${w.envs.map(e => `<span class="st-env" style="--c:${JIG.ENV_C[e]}">${e}</span>`).join('')}</div><button class="btn sm ghost" data-ws-edit="${w.id}">Edit</button></div>`).join('')}</div>`,
      `<button class="btn sm" data-ws-add>${icon('plus')}New workspace</button>`)
      + sec(`Projects in ${esc(W.name)}`, 'Each project is a GitLab group. Jig reads its repos, Jenkins jobs and Argo apps.',
        `<div class="st-proj"><div class="st-proj-main"><span class="brand-badge">${brand('gitlab', 22)}</span><div class="grow"><b>${esc(W.project)}</b><div class="faint st-small">${esc(W.gitlabGroup)} · ${W.id === 'eduai' ? MOCK.services.length : 9} repos · AWS tag <code>${esc(W.smTag)}</code></div></div><button class="btn sm" data-proj-rescan>${icon('refresh')}Rescan</button><button class="btn sm ghost icon" data-proj-del data-tip="Remove from workspace" aria-label="Remove">${icon('trash')}</button></div>
        <div class="st-add"><div class="st-field grow"><label for="st-gl">Add a project from a GitLab link</label><input class="input mono" id="st-gl" placeholder="https://gitlab.corp.example/group/project" spellcheck="false"></div><button class="btn" data-proj-find>${icon('search')}Find</button></div><div data-proj-res></div></div>`)
      + sec('AWS environment per env', `Which AWS profile Jig uses to read secrets of ${esc(W.name)}.`,
        `<div class="st-envmap">${W.envs.map(e => `<div class="st-field st-envmap-row"><label for="f-ws-${e}"><span class="st-env" style="--c:${JIG.ENV_C[e]}">${e}</span></label><select class="select mono" id="f-ws-${e}" data-k="workspaces.${W.id}.${e}">${MOCK.workspaces.flatMap(w => w.envs.map(x => `${w.smTag}-${x.toLowerCase()}`)).map(p => `<option>${p}</option>`).join('')}</select>${e === 'PROD' ? '<span class="badge err">Separate sign-in</span>' : '<span class="badge ok">Signed in</span>'}</div>`).join('')}</div>`) + `</div>`,

    connections: () => `<div class="st-conns stagger">${connState.map((c, i) => connCard(c, i)).join('')}</div>`,

    security: () => `<div class="st-stack stagger">` + sec('Confirmation code', 'You type this code to trigger, approve or reject builds, merge, tag, push, edit secrets and send write requests to production. Jig stores only a hash.',
      `<div class="st-code"><span class="st-code-ico">${icon('key')}</span><div class="grow"><b>Code is set</b><div class="faint st-small">Last changed 12 d ago · remembered for ${esc(val('security.remember'))} min after you type it</div></div><button class="btn" data-code-change>Change code</button><button class="btn ghost" data-code-forgot>Forgot code</button></div>
      <div class="st-field st-inline"><label for="f-security.remember">Remember the code for</label><select class="select" id="f-security.remember" data-k="security.remember"><option value="0">Ask every time</option><option value="5">5 min</option><option value="15">15 min</option><option value="60">1 hour</option></select></div>`)
      + sec(`${brand('amazonaws', 16)} Production`, W.envs.includes('PROD') ? 'Production uses a separate sign-in: the AWS SSO role for prod, Jenkins PROD and Argo PROD. Jig never reuses nonprod tokens for PROD.' : `${esc(W.name)} has no PROD environment. These settings apply to workspaces that do.`,
        `<div class="st-prod ${W.envs.includes('PROD') ? '' : 'off'}"><span class="dot ${W.envs.includes('PROD') ? 'idle' : ''}"></span><div class="grow"><b data-prod-state>Not signed in to PROD</b><div class="faint st-small" data-prod-sub>Reads still work. Writes ask for a PROD sign-in.</div></div><button class="btn danger" data-prod ${W.envs.includes('PROD') ? '' : 'disabled'}>${icon('signin')}Sign in to PROD…</button></div>
        ${toggle('security.idle', 'Return to the lowest env when idle on PROD', 'Leaves PROD and signs out after the time below without activity.')}
        <div class="st-field st-inline"><label for="f-security.idleMin">Idle time</label><select class="select" id="f-security.idleMin" data-k="security.idleMin"><option value="5">5 min</option><option value="15">15 min</option><option value="30">30 min</option></select></div>`) + `</div>`,

    appearance: () => {
      const l = look();
      const themes = [{ id: 'midnight', name: 'Midnight', sub: 'Deep navy, indigo glow', on: true }, { id: 'daylight', name: 'Daylight', sub: 'Light, high contrast', soon: true }, { id: 'terminal', name: 'Phosphor', sub: 'Green-on-black, mono first', soon: true }];
      return `<div class="st-stack stagger">` + sec('Theme', 'Every color comes from one theme file. New themes drop in without touching any screen.',
        `<div class="st-themes">${themes.map((t, i) => `<button class="st-theme st-th-${t.id} ${l.theme === t.id ? 'on' : ''}" data-theme-pick="${t.id}" ${t.soon ? 'aria-disabled="true"' : ''} style="--i:${i}"><span class="st-th-prev"><i class="r"></i><i class="h"></i><i class="c1"></i><i class="c2"></i><i class="b"></i></span><span class="st-th-name"><b>${t.name}</b>${t.soon ? '<span class="badge">Coming soon</span>' : l.theme === t.id ? `<span class="badge ok">${icon('check')}In use</span>` : ''}</span><small>${t.sub}</small></button>`).join('')}</div>`)
        + sec('Text and motion', 'Applies at once to the whole app.',
          `<div class="st-opt"><span><b>Text size</b><small>Scales every label and table.</small></span>${segRadio('size', [['sm', 'Small'], ['md', 'Default'], ['lg', 'Large']], l.size)}</div>
          <div class="st-opt"><span><b>Motion</b><small>Calm keeps state changes, drops decorative movement.</small></span>${segRadio('motion', [['full', 'Full'], ['calm', 'Calm']], l.motion)}</div>
          <div class="st-preview"><span class="badge run"><span class="dot run"></span>Running</span><span class="tag">v1.9.2-a0daa5e</span><span>The quick brown fox approves build #412.</span></div>`)
        + sec('Layout', 'Where the tool rail and side panels sit.',
          `<div class="st-opt"><span><b>Rail labels</b><small>Icon-only gives the screen more room.</small></span>${segRadio('railIcon', [['0', 'Icon and label'], ['1', 'Icon only']], l.railIcon ? '1' : '0')}</div>
          <div class="st-opt"><span><b>Rail side</b></span>${segRadio('railSide', [['left', 'Left'], ['right', 'Right']], l.railSide)}</div>
          <div class="st-opt"><span><b>Side panels</b><small>Lists in SSH and API.</small></span>${segRadio('sideSide', [['left', 'Left'], ['right', 'Right']], l.sideSide)}</div>`)
        + sec(`${icon('terminal')} Terminal`, 'Used by SSH terminals.',
          `<div class="st-grid2"><div class="st-field"><label for="st-tf">Font</label><select class="select" id="st-tf" data-look="termFont">${['JetBrains Mono', 'SF Mono', 'Menlo', 'Fira Code'].map(f => `<option ${f === l.termFont ? 'selected' : ''}>${f}</option>`).join('')}</select></div><div class="st-field"><label for="st-ts">Size</label><select class="select" id="st-ts" data-look="termSize">${[11, 12, 13, 14, 16].map(s => `<option ${s === l.termSize ? 'selected' : ''} value="${s}">${s} px</option>`).join('')}</select></div></div>
          <pre class="st-term" style="font-family:'${esc(l.termFont)}',var(--mono);font-size:${l.termSize}px"><span class="ok">khoalv@sit-app-01</span>:<span class="info">~/eduai</span>$ tail -f logs/bff-workshop.log<br><span class="faint">10:42:07</span> INFO  GET /health 200 3ms<span class="st-cur"></span></pre>`, `<button class="btn sm ghost" data-look-reset>Reset to default</button>`) + `</div>`;
    },

    tools: () => `<div class="st-stack stagger">` + sec('Tools on this Mac', 'Jig looks for these programs on start. Missing ones only turn off the feature that needs them.',
      `<div class="list st-tools"><div class="row head st-tool-row"><span></span><span>Program</span><span>Path</span><span>Used for</span><span></span></div>${toolState.map((t, i) => toolRow(t, i)).join('')}</div>`,
      `<button class="btn sm" data-tool-scan>${icon('refresh')}Scan again</button>`)
      + sec('Tools on the rail', 'Choose which tools show on the rail. Setup is always there.',
        `<div class="st-railtools">${[['cho', 'Waiting', icon('hourglass')], ['jenkins', 'Jenkins', brand('jenkins', 18)], ['git', 'GitLab', brand('gitlab', 18)], ['argo', 'Argo CD', brand('argo', 18)], ['secret', 'Secrets', brand('amazonaws', 18)], ['ssh', 'SSH', icon('terminal')], ['api', 'API', brand('postman', 18)]].map(([id, n, ic]) => `<label class="st-railtool">${ic}<span>${n}</span><input type="checkbox" class="switch" data-k="tools.rail.${id}" aria-label="Show ${n} on the rail"></label>`).join('')}</div>`) + `</div>`,

    sharing: () => `<div class="st-stack stagger">` + sec('Share with the DevOps page', 'This Mac has the factory-agent DevOps page. When sharing is on, Jig writes secret names, field names and counts of the ticked projects after each Fetch or Save.',
      `<div class="callout"><span>${icon('alert')}</span><span>That page has no sign-in: anyone on the network can read these <b>names</b>. Secret <b>values</b> are never shared.</span></div>
      ${toggle('sharing.on', 'Share secret names with the DevOps page', 'Writes to <code>~/factory-agent/devops/jig.json</code>')}
      <div class="st-share-list" data-share-list><div class="st-mini-h">Projects to share</div>${MOCK.workspaces.map(w => `<label class="st-share"><input type="checkbox" class="check" data-k="sharing.p.${w.project}"><span class="dot" style="background:${w.color}"></span><b>${esc(w.project)}</b><span class="faint">${esc(w.name)}</span></label>`).join('')}</div>
      <div class="st-share-last faint st-small">${icon('clock')} Last written: never</div>`) + `</div>`,
  };

  // Trạng thái hiển thị của một đơn vị
  const stOf = (t, url) => t.busy ? ['run', 'Testing…'] : !url ? ['', 'Not set'] : t.ok ? ['ok', 'Connected'] : t.ok === null ? ['', 'Not set up'] : ['err', 'Needs attention'];
  // Thẻ Jenkins / Argo CD: hai phần NON-PROD và PROD, địa chỉ lấy từ General
  function splitCard(c, i) {
    const all = ['np', 'prod'].map(k => ({ k, t: c.parts[k], url: S.saved[`general.ep.${c.id}.${k}`] })), worst = all.some(u => u.t.ok === false && u.url) ? 'err' : all.every(u => u.t.ok && u.url) ? 'ok' : 'idle';
    return `<div class="card st-conn st-split st-c-${worst}" data-conn="${c.id}" style="--i:${i}">
      <div class="st-conn-head"><span class="st-conn-logo">${brand(c.b, 26)}</span><div class="grow"><h3>${c.name}</h3><a class="st-small" href="#setup/general" data-edit-ep>${icon('link')}Edit endpoints in General</a></div></div>
      ${all.map(({ k, t, url }) => {
        const st = stOf(t, url), off = k === 'prod' && !hasProd();
        return `<section class="st-part ${k} ${off ? 'off' : ''}" data-u="${c.id}:${k}"><div class="st-part-h"><span class="st-part-tag ${k}">${PART[k]}</span><span class="st-part-envs">${off ? `<span class="faint st-small">Not used in ${esc(W.name)}</span>` : W.envs.filter(e => e !== 'PROD' && (e === 'PREPROD' && S.saved['general.ep.preprod'] === 'prod') === (k === 'prod')).map(chip).join('')}</span><span class="grow"></span><span class="badge ${st[0]}">${t.busy ? '<span class="spin"></span>' : `<span class="dot ${st[0]}"></span>`}${st[1]}</span></div>
          ${!url ? `<div class="st-part-empty"><span>${icon('info')}No ${PART[k]} address for ${c.name} yet.</span><button class="btn sm" data-goto-ep="${c.id}.${k}">Set in General ${icon('right')}</button></div>` : `
          <a class="st-small mono st-part-url" href="#" data-open title="${esc(url)}">${esc(url.replace('https://', ''))} ${icon('external')}</a>
          ${t.err && !t.ok && !t.busy ? `<div class="callout err st-small">${icon('alert')}<span>${t.err}</span></div>` : ''}
          ${t.who || t.exp ? `<dl class="st-conn-meta">${t.who ? `<dt>Signed in as</dt><dd>${esc(t.who)}</dd>` : ''}${t.exp ? `<dt>Expires</dt><dd>${esc(t.exp)}</dd>` : ''}</dl>` : ''}
          <div class="st-token"><label>${c.tokenLabel}${k === 'prod' ? ' (PROD, kept apart)' : ''}</label><div class="st-token-row"><input class="input mono" value="${esc(t.token)}" placeholder="Not set" readonly spellcheck="false" autocomplete="off" aria-label="${c.name} ${PART[k]} ${c.tokenLabel}"><button class="btn sm" data-token-edit>${t.token ? 'Replace' : 'Add token'}</button></div></div>
          <div class="st-part-foot"><button class="btn sm ${t.ok === false ? 'primary' : ''}" data-test ${t.token ? '' : 'disabled'}>${icon('activity')}Test connection</button>${t.token ? `<button class="btn sm ghost" data-forget>${icon('trash')}Forget</button>` : ''}<span class="grow"></span><span class="faint st-small">${t.last || (t.ok == null ? '' : 'Checked 4 min ago')}</span></div>`}
        </section>`;
      }).join('')}</div>`;
  }

  // Thẻ kết nối
  function connCard(c, i) {
    if (c.parts) return splitCard(c, i);
    const st = c.busy ? ['run', 'Testing…'] : c.ok ? ['ok', 'Connected'] : c.ok === null ? ['', 'Not set up'] : ['err', 'Needs attention'];
    return `<div class="card st-conn ${c.prod ? 'prod' : ''} st-c-${st[0] || 'idle'}" data-conn="${c.id}" data-u="${c.id}:" style="--i:${i}">
      <div class="st-conn-head"><span class="st-conn-logo">${brand(c.b, 26)}</span><div class="grow"><h3>${c.name}${c.prod ? ' <span class="badge err">PROD</span>' : ''}</h3><a class="st-small mono" href="#" data-open>${esc(c.url.replace('https://', ''))} ${icon('external')}</a></div><span class="badge ${st[0]}">${c.busy ? '<span class="spin"></span>' : `<span class="dot ${st[0]}"></span>`}${st[1]}</span></div>
      ${c.err && !c.ok && !c.busy ? `<div class="callout err st-small">${icon('alert')}<span>${c.err}</span></div>` : ''}
      <dl class="st-conn-meta">${c.who ? `<dt>Signed in as</dt><dd>${esc(c.who)}</dd>` : ''}${c.scope ? `<dt>Scopes</dt><dd class="mono">${c.scope}</dd>` : ''}${c.exp ? `<dt>${c.sso ? 'Session' : 'Expires'}</dt><dd>${esc(c.exp)}</dd>` : ''}${c.sso ? '<dt>Profiles</dt><dd>4 env profiles</dd>' : ''}</dl>
      ${c.sso ? '' : `<div class="st-token"><label>${c.tokenLabel}</label><div class="st-token-row"><input class="input mono" value="${esc(c.token)}" placeholder="Not set" readonly data-token spellcheck="false" autocomplete="off"><button class="btn sm" data-token-edit>${c.token ? 'Replace' : 'Add token'}</button></div></div>`}
      <div class="st-conn-foot">${c.sso ? `<button class="btn sm primary" data-sso>${icon('signin')}Sign in with SSO</button><button class="btn sm" data-test>${icon('activity')}Test connection</button><button class="btn sm ghost" data-profiles>Profiles…</button>` : `<button class="btn sm ${c.ok === false ? 'primary' : ''}" data-test ${c.token ? '' : 'disabled'}>${icon('activity')}Test connection</button>${c.token ? `<button class="btn sm ghost" data-forget>${icon('trash')}Forget</button>` : ''}`}<span class="grow"></span><span class="faint st-small" data-last>${c.last || (c.ok == null ? '' : 'Checked 4 min ago')}</span></div></div>`;
  }

  function toolRow(t, i) {
    const s = t.busy ? '<span class="spin"></span>' : t.path ? `<span class="badge ok">${icon('check')}Found</span>` : t.optional ? '<span class="badge">Not needed</span>' : `<span class="badge warn">${icon('alert')}Missing</span>`;
    return `<div class="row st-tool-row ${t.path ? '' : 'miss'}" style="--i:${i}" data-tool="${t.n}"><span class="st-tool-ico">${t.ico()}</span><span><b class="mono">${t.n}</b><div class="faint st-small">${t.v || '—'}</div></span><span class="mono st-small ${t.path ? 'muted' : 'faint'} st-path">${t.path || 'not found on PATH'}</span><span class="muted st-small">${t.for}</span><span class="st-tool-act">${s}${t.path ? `<button class="btn sm ghost icon" data-tool-path data-tip="Use another path" aria-label="Use another path">${icon('folder')}</button>` : `<button class="btn sm" data-tool-install>${icon('download')}Install</button><button class="btn sm ghost" data-tool-path>Set path…</button>`}</span></div>`;
  }

  // ── Sự kiện riêng từng tab ──
  const WIRE = {
    general(b) {
      const paint = cell => {
        const key = cell.dataset.ep, i = cell.querySelector('input'), v = i.value.trim(), e = epErr(v), r = EPT[key], st = cell.querySelector('[data-ep-st]'), er = cell.querySelector('[data-ep-err]');
        i.setAttribute('aria-invalid', !!e); er.hidden = !e; er.textContent = e;
        cell.querySelector('[data-ep-test]').disabled = !v || !!e; cell.querySelector('[data-ep-open]').disabled = !v || !!e;
        st.className = 'st-ep-st ' + (r?.busy ? 'run' : r ? (r.ok ? 'ok' : 'err') : '');
        st.innerHTML = r?.busy ? '<span class="spin"></span>Testing…' : r ? (r.ok ? `${icon('check')}Reachable · ${r.ms} ms` : `${icon('x')}${esc(r.msg)}`) : v ? '' : '<span class="faint">Not set</span>';
      };
      b.querySelectorAll('[data-ep]').forEach(cell => {
        const key = cell.dataset.ep, i = cell.querySelector('input');
        paint(cell);
        i.addEventListener('input', () => { delete EPT[key]; paint(cell); });
        cell.querySelector('[data-ep-test]').onclick = async () => {
          const v = i.value.trim(); EPT[key] = { busy: true, v }; paint(cell);
          await JIG.sleep(600 + Math.random() * 500);
          if (EPT[key]?.v !== v) return; // đã sửa trong lúc thử
          const bad = /example\.com|invalid|localhost/.test(v);
          EPT[key] = bad ? { ok: false, msg: 'Could not reach the host (DNS lookup failed).' } : { ok: true, ms: 80 + Math.floor(Math.random() * 120) };
          if (cell.isConnected) { paint(cell); cell.classList.add(bad ? 'st-shake' : 'st-pulse-ok'); setTimeout(() => cell.classList.remove('st-shake', 'st-pulse-ok'), 900); }
        };
        cell.querySelector('[data-ep-open]').onclick = () => JIG.toast(`Opens ${esc(i.value.trim())} in your browser`, 'info');
      });
      b.querySelector('[data-k="general.ep.preprod"]')?.addEventListener('input', () => { b.querySelector('[data-ep-chips]').innerHTML = epChips(); });
      b.querySelector('[data-import]').onclick = () => JIG.modal({ title: 'Import organization addresses', body: '<p>Pick a <code>jig-org.json</code> your DevOps team shared. Jig shows the changes before saving.</p><div class="st-drop">' + icon('download') + '<b>Drop jig-org.json here</b><small>or click to choose</small></div>', actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Use sample file', kind: 'primary', value: 1 }] }).then(v => {
        if (!v) return; S.draft['general.org'] = 'AEH TechX — Agentic Dev'; S.draft['general.ep.argo.prod'] = 'https://argocd-prod.corp.example'; draw(); JIG.toast('2 addresses changed. Review, then Save.', 'info');
      });
    },
    workspaces(b) {
      b.querySelector('[data-ws-add]').onclick = async () => {
        const v = await JIG.modal({ title: 'New workspace', body: `<div class="st-field"><label>Name</label><input class="input" data-nw placeholder="e.g. Payments"></div><p class="st-small faint" style="margin-top:10px">You can add projects to it afterwards.</p>`, actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Create', kind: 'primary', value: 1 }], onMount: m => setTimeout(() => m.querySelector('[data-nw]').focus(), 40) });
        if (v) JIG.toast('Workspace created (prototype: not kept)', 'info');
      };
      b.querySelectorAll('[data-ws-edit]').forEach(x => x.onclick = () => JIG.toast('Edit workspace opens here', 'info'));
      b.querySelector('[data-proj-rescan]').onclick = async e => { const x = e.currentTarget; x.disabled = true; x.innerHTML = '<span class="spin"></span>Rescanning…'; await JIG.sleep(900); x.disabled = false; x.innerHTML = icon('refresh') + 'Rescan'; JIG.toast('No new repos since yesterday'); };
      b.querySelector('[data-proj-del]').onclick = () => JIG.confirm({ title: `Remove ${esc(W.project)}?`, body: `<p>Jig forgets this project in <b>${esc(W.name)}</b>. Nothing changes in GitLab.</p>`, confirm: 'Remove', danger: true, typeToConfirm: W.project }).then(ok => ok && JIG.toast('Removed (prototype: restored on reload)', 'info'));
      const find = async () => {
        const i = b.querySelector('#st-gl'), out = b.querySelector('[data-proj-res]'), v = i.value.trim();
        if (!/^https?:\/\/[^/]+\/.+/.test(v)) { out.innerHTML = `<div class="callout err st-small">${icon('alert')}<span>Paste a GitLab group or project link, like https://gitlab.corp.example/group/project</span></div>`; i.focus(); return; }
        out.innerHTML = '<div class="st-found"><div class="skel" style="width:40%"></div><div class="skel" style="width:70%;margin-top:8px"></div></div>';
        await JIG.sleep(800);
        const name = v.split('/').filter(Boolean).pop();
        out.innerHTML = `<div class="st-found stagger"><div style="--i:0">${brand('gitlab', 18)}<b>${esc(name)}</b><span class="badge ok">${icon('check')}Found</span><span class="faint st-small">6 repos · 4 Jenkins jobs · 3 Argo apps</span></div><div style="--i:1" class="st-found-act"><button class="btn primary sm" data-proj-add>${icon('plus')}Add to ${esc(W.name)}</button></div></div>`;
        out.querySelector('[data-proj-add]').onclick = () => { out.innerHTML = ''; i.value = ''; JIG.toast(`${esc(name)} added to ${esc(W.name)}`); };
      };
      b.querySelector('[data-proj-find]').onclick = find;
      b.querySelector('#st-gl').onkeydown = e => { if (e.key === 'Enter') find(); };
    },
    connections(b) {
      const redraw = () => { b.querySelector('.st-conns').outerHTML = PANES.connections(); WIRE.connections(b); badges(); };
      const unit = el => { const [id, k] = el.dataset.u.split(':'), c = connState.find(x => x.id === id); return { c, k, t: k ? c.parts[k] : c, name: k ? `${c.name} ${PART[k]}` : c.name, url: k ? S.saved[`general.ep.${id}.${k}`] : c.url, sel: `[data-u="${el.dataset.u}"]` }; };
      b.querySelectorAll('[data-edit-ep]').forEach(a => a.onclick = e => { e.preventDefault(); go('general'); setTimeout(() => root.querySelector('.st-ep')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); });
      b.querySelectorAll('[data-goto-ep]').forEach(x => x.onclick = () => {
        go('general');
        setTimeout(() => { const i = root.querySelector(`[data-k="general.ep.${x.dataset.gotoEp}"]`); if (!i) return; i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus({ preventScroll: true }); i.closest('.st-ep-cell').classList.add('st-pulse-ok'); }, 80);
      });
      b.querySelectorAll('[data-u]').forEach(el => {
        const u = unit(el), c = u.c, t = u.t;
        el.querySelector('[data-open]')?.addEventListener('click', e => { e.preventDefault(); JIG.toast(`Opens ${esc(u.url)} in your browser`, 'info'); });
        const test = async () => {
          t.busy = true; redraw(); await JIG.sleep(900 + Math.random() * 500); t.busy = false;
          // Argo NON-PROD: lần thử đầu vẫn hết hạn, phải thay token; còn lại thành công
          if (c.id === 'argo' && u.k === 'np' && !t.renewed) { t.ok = false; t.last = 'Checked just now'; } else { t.ok = true; t.err = ''; t.last = 'Checked just now'; if (c.id === 'argo') t.exp = 'in 12 h'; if (!t.who) t.who = c.id === 'argo' ? 'SSO · ' + MOCK.me.handle : MOCK.me.handle; }
          redraw(); b.querySelector(u.sel)?.classList.add(t.ok ? 'st-pulse-ok' : 'st-shake');
          JIG.toast(t.ok ? `${u.name}: connected` : `${u.name}: ${t.err}`, t.ok ? 'ok' : 'err');
        };
        el.querySelector('[data-test]')?.addEventListener('click', test);
        el.querySelector('[data-token-edit]')?.addEventListener('click', async () => {
          const prod = u.k === 'prod' || c.prod;
          const v = await JIG.modal({
            title: `${brand(c.b, 20)} ${t.token ? 'Replace' : 'Add'} ${esc(u.name)} token`, width: 520, danger: prod,
            body: `${prod ? `<div class="callout err st-small" style="margin-bottom:12px">${icon('alert')}<span>This token is for <b>PROD</b> (${esc(u.url)}). Jig keeps it apart from NON-PROD tokens.</span></div>` : ''}${c.user ? `<div class="st-field"><label>User ID</label><input class="input" data-u value="${esc(MOCK.me.handle)}"></div>` : ''}<div class="st-field" style="margin-top:12px"><label>${c.tokenLabel}</label><div class="st-reveal"><input class="input mono" type="password" data-t placeholder="Paste token" autocomplete="off" spellcheck="false"><button class="btn icon ghost" data-eye aria-label="Show token">${icon('eye')}</button></div><small>${c.id === 'gitlab' ? 'Needs <code>api</code> scope. Create one in GitLab → Preferences → Access tokens.' : 'Saved to the macOS Keychain. Never written to disk.'}</small></div><div data-terr></div>`,
            actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save and test', kind: prod ? 'danger' : 'primary', value: 1 }],
            onMount(m) {
              const ti = m.querySelector('[data-t]'), ok = m.querySelector('.modal-foot .btn:last-child'); ok.disabled = true; setTimeout(() => ti.focus(), 40);
              ti.oninput = () => { ok.disabled = ti.value.trim().length < 12; m.querySelector('[data-terr]').innerHTML = ti.value && ti.value.trim().length < 12 ? `<p class="st-small" style="color:var(--err-ink);margin:6px 0 0">This does not look like a token. Check for missing characters.</p>` : ''; };
              m.querySelector('[data-eye]').onclick = () => { ti.type = ti.type === 'password' ? 'text' : 'password'; };
            },
          });
          if (!v) return;
          t.token = (c.id === 'gitlab' ? 'glpat-' : '') + '••••••••••••••' + Math.random().toString(36).slice(2, 6); t.ok = null; t.renewed = true; redraw(); test();
        });
        el.querySelector('[data-forget]')?.addEventListener('click', async () => {
          if (!await JIG.confirm({ title: `Forget ${esc(u.name)} token?`, body: `<p>Jig removes it from the Keychain. Screens that need ${esc(u.name)} stop working until you add a new one.</p>`, confirm: 'Forget token', danger: true })) return;
          t.token = ''; t.ok = null; t.err = ''; t.last = ''; redraw(); JIG.toast(`${esc(u.name)} token removed`, 'info');
        });
        el.querySelector('[data-sso]')?.addEventListener('click', async e => {
          const x = e.currentTarget; x.disabled = true; x.innerHTML = '<span class="spin"></span>Waiting for browser…';
          await JIG.sleep(1400); t.ok = true; t.exp = 'Session ends ' + new Date(Date.now() + 8 * 3600e3).toTimeString().slice(0, 5); t.last = 'Signed in just now'; redraw(); JIG.toast('AWS SSO: signed in');
        });
        el.querySelector('[data-profiles]')?.addEventListener('click', () => JIG.modal({ title: `${brand('amazonaws', 20)} AWS profiles`, width: 560, body: `<div class="list">${W.envs.map(e => `<div class="row" style="grid-template-columns:90px 1fr auto"><span class="st-env" style="--c:${JIG.ENV_C[e]}">${e}</span><code>${esc(W.smTag)}-${e.toLowerCase()}</code><span class="badge ${e === 'PROD' ? 'err' : 'ok'}">${e === 'PROD' ? 'Separate sign-in' : 'Ready'}</span></div>`).join('')}</div>` }));
      });
    },
    security(b) {
      b.querySelector('[data-code-change]').onclick = () => codeModal(false);
      b.querySelector('[data-code-forgot]').onclick = () => JIG.confirm({ title: 'Reset the confirmation code?', body: '<p>Jig opens a window outside this page to set a new code. Builds and merges ask for the new code afterwards.</p>', confirm: 'Reset code' }).then(ok => ok && codeModal(true));
      const p = b.querySelector('[data-prod]');
      p.onclick = async () => {
        if (p.dataset.on) { p.dataset.on = ''; b.querySelector('.st-prod').classList.remove('live'); b.querySelector('.st-prod .dot').className = 'dot'; b.querySelector('[data-prod-state]').textContent = 'Not signed in to PROD'; b.querySelector('[data-prod-sub]').textContent = 'Reads still work. Writes ask for a PROD sign-in.'; p.innerHTML = icon('signin') + 'Sign in to PROD…'; p.className = 'btn danger'; JIG.toast('Signed out of PROD', 'info'); return; }
        if (!await JIG.confirm({ title: 'Sign in to PROD', danger: true, body: '<p>Opens the AWS SSO prod role, Jenkins PROD and Argo PROD sign-in. Every write still asks for your code.</p>', confirm: 'Sign in to PROD', typeToConfirm: 'PROD' })) return;
        p.disabled = true; p.innerHTML = '<span class="spin"></span>Signing in…'; await JIG.sleep(1200); p.disabled = false;
        p.dataset.on = 1; b.querySelector('.st-prod').classList.add('live'); b.querySelector('.st-prod .dot').className = 'dot err';
        b.querySelector('[data-prod-state]').textContent = 'Signed in to PROD until ' + new Date(Date.now() + 3600e3).toTimeString().slice(0, 5);
        b.querySelector('[data-prod-sub]').textContent = 'Writes to production are on for this Mac.'; p.className = 'btn'; p.innerHTML = 'Sign out of PROD'; JIG.toast('Signed in to PROD', 'warn');
      };
    },
    appearance(b) {
      const set = (k, v) => { const l = { ...look(), [k]: v }; JIG.store.set('look', l); applyLook(l); };
      b.querySelectorAll('[data-theme-pick]').forEach(x => x.onclick = () => {
        if (x.getAttribute('aria-disabled')) { x.classList.remove('st-shake'); void x.offsetWidth; x.classList.add('st-shake'); JIG.toast(`${x.querySelector('b').textContent} is on the way. Themes are a single CSS file.`, 'info'); return; }
        set('theme', x.dataset.themePick); JIG.toast('Theme applied');
      });
      b.querySelectorAll('.st-seg input').forEach(r => r.onchange = () => {
        const v = r.name === 'railIcon' ? r.value === '1' : r.value; set(r.name, v);
        JIG.toast({ size: 'Text size changed', motion: 'Motion: ' + r.value, railIcon: v ? 'Rail: icon only' : 'Rail: icon and label', railSide: 'Rail moved ' + r.value, sideSide: 'Side panels: ' + r.value }[r.name], 'ok');
        moveInk();
      });
      b.querySelectorAll('[data-look]').forEach(s => s.onchange = () => { set(s.dataset.look, s.dataset.look === 'termSize' ? +s.value : s.value); draw(); });
      b.querySelector('[data-look-reset]').onclick = () => { JIG.store.set('look', {}); applyLook(look()); draw(); JIG.toast('Appearance reset'); };
    },
    tools(b) {
      const redraw = () => { const l = b.querySelector('.st-tools'); l.querySelectorAll('[data-tool]').forEach(r => { const t = toolState.find(x => x.n === r.dataset.tool); const n = document.createElement('div'); n.innerHTML = toolRow(t, 0); r.replaceWith(n.firstChild); }); bind(); badges(); };
      const bind = () => b.querySelectorAll('[data-tool]').forEach(r => {
        const t = toolState.find(x => x.n === r.dataset.tool);
        r.querySelector('[data-tool-install]')?.addEventListener('click', async () => {
          const v = await JIG.modal({ title: `Install ${t.n}`, body: `<p>Run this in Terminal, then press <b>Scan again</b>.</p><pre class="log st-cmd">${esc(t.inst)}</pre>`, actions: [{ label: 'Close', kind: 'ghost', value: null }, { label: `${icon('copy')}Copy command`, kind: 'primary', value: 1 }] });
          if (v) JIG.copy(t.inst, 'Command copied');
        });
        r.querySelector('[data-tool-path]')?.addEventListener('click', async () => {
          let p = ''; const v = await JIG.modal({ title: `Path to ${t.n}`, body: `<div class="st-field"><label>Full path</label><input class="input mono" data-p value="${esc(t.path || '/usr/local/bin/' + t.n)}" spellcheck="false"><small>Jig runs <code>${esc(t.n)} --version</code> to check it.</small></div>`, actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Check and use', kind: 'primary', value: 1 }], onMount: m => { const i = m.querySelector('[data-p]'); i.oninput = () => p = i.value; p = i.value; } });
          if (!v) return; t.busy = true; redraw(); await JIG.sleep(700); t.busy = false; t.path = p; t.v = t.v || `${t.n} 1.0.0`; redraw(); JIG.toast(`${esc(t.n)} found at <code>${esc(p)}</code>`);
        });
      });
      bind();
      b.querySelector('[data-tool-scan]').onclick = async e => {
        const x = e.currentTarget; x.disabled = true; x.innerHTML = '<span class="spin"></span>Scanning…';
        toolState.forEach(t => t.busy = true); redraw(); await JIG.sleep(1000);
        toolState.forEach(t => t.busy = false); // claude "vừa được cài": thấy ở lần quét này
        const c = toolState.find(t => t.n === 'claude'); if (!c.path && c.scanned) { c.path = '/Users/khoa/.npm-global/bin/claude'; c.v = '2.1.4 (Claude Code)'; } c.scanned = true;
        redraw(); x.disabled = false; x.innerHTML = icon('refresh') + 'Scan again';
        const miss = toolState.filter(t => !t.path && !t.optional).length; JIG.toast(miss ? `${miss} tool${miss > 1 ? 's' : ''} still missing` : 'All tools found', miss ? 'warn' : 'ok');
      };
    },
    sharing(b) {
      const sync = () => b.querySelector('[data-share-list]').classList.toggle('off', !val('sharing.on'));
      b.addEventListener('input', sync); sync();
    },
  };

  function codeModal(reset) {
    JIG.modal({
      title: reset ? 'Set a new confirmation code' : 'Change confirmation code', width: 460,
      body: `${reset ? '' : '<div class="st-field"><label>Current code</label><input class="input" type="password" data-c0 autocomplete="off"></div>'}<div class="st-field" style="margin-top:12px"><label>New code, 10 or more characters</label><input class="input" type="password" data-c1 autocomplete="off"><div class="st-meter"><i></i></div></div><div class="st-field" style="margin-top:12px"><label>Repeat</label><input class="input" type="password" data-c2 autocomplete="off"><small data-cmsg></small></div>`,
      actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Save code', kind: 'primary', value: 1 }],
      onMount(m) {
        const [c0, c1, c2] = ['[data-c0]', '[data-c1]', '[data-c2]'].map(s => m.querySelector(s)), ok = m.querySelector('.modal-foot .btn:last-child'), msg = m.querySelector('[data-cmsg]'), bar = m.querySelector('.st-meter i');
        const chk = () => {
          const a = c1.value, good = a.length >= 10 && a === c2.value && (!c0 || c0.value.length);
          bar.style.width = Math.min(100, a.length * 8) + '%'; bar.dataset.lv = a.length >= 14 ? 'ok' : a.length >= 10 ? 'warn' : 'err';
          msg.textContent = c2.value && a !== c2.value ? 'Codes do not match.' : a && a.length < 10 ? `${10 - a.length} more characters.` : '';
          ok.disabled = !good;
        };
        m.addEventListener('input', chk); chk(); setTimeout(() => (c0 || c1).focus(), 40);
      },
    }).then(v => v && JIG.toast('Confirmation code saved'));
  }

  JIG.screen('setup', { render });
})();

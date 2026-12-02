// Khung prototype Jig: rail, router theo hash, env dùng chung, helper UI. Mỗi màn đăng ký qua JIG.screen(...) trong screens/<tên>.js.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Icon nét (lucide-style), tô bằng currentColor
  const LINE = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    gear: '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    hourglass: '<path d="M6 2h12M6 22h12M7 2v4l5 6 5-6V2M7 22v-4l5-6 5 6v4"/>',
    terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    play: '<path d="m6 4 14 8-14 8z"/>',
    replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="m10 9 5 3-5 3z"/>',
    skip: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
    log: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    merge: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 8.5v7M8 7.5c4 1 7 2 8 3.5"/>',
    close: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/><path d="M12 21a2 2 0 0 1 0-4h2a3 3 0 0 0 3-3"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 8h1M14 8h1M9 12h1M14 12h1M9 16h6"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    signin: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    pod: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><circle cx="12" cy="12" r="3"/>',
  };
  const icon = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[n] || ''}</svg>`;
  // Logo chính chủ. tile=true: đặt trên nền sáng (logo quá tối như Helm)
  const brand = (n, size = 22, { mono = false, tile = false } = {}) => {
    const b = window.BRAND[n]; if (!b) return icon('box');
    // Jenkins: hình ông quản gia nét mảnh, trên nền tối gần như mất — dùng huy hiệu tròn nền sáng như logo gốc
    if (n === 'jenkins' && !mono && !tile) return `<span class="ico brand-disc" style="display:inline-grid;place-items:center;width:${size}px;height:${size}px;border-radius:50%;background:var(--brand-tile)"><svg width="${Math.round(size * .78)}" height="${Math.round(size * .78)}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${b.c}" d="${b.d}"/></svg></span>`;
    const svg = `<svg class="ico brand" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${mono ? 'currentColor' : b.c}" d="${b.d}"/></svg>`;
    return tile ? `<span style="display:inline-grid;place-items:center;width:${size + 8}px;height:${size + 8}px;border-radius:6px;background:var(--brand-tile)">${svg}</span>` : svg;
  };

  const ENVS = ['SIT', 'PT', 'UAT', 'PREPROD'];
  const ENV_C = { SIT: 'var(--env-sit)', PT: 'var(--env-pt)', UAT: 'var(--env-uat)', PREPROD: 'var(--env-preprod)', PROD: 'var(--env-prod)' };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('jigp-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('jigp-' + k, JSON.stringify(v)); } catch { } },
  };

  const NAV = [
    { id: 'cho', label: 'Waiting', ico: () => icon('hourglass'), key: '' },
    { id: 'jenkins', label: 'Jenkins', ico: () => brand('jenkins'), key: '⌘1' },
    { id: 'git', label: 'GitLab', ico: () => brand('gitlab'), key: '⌘4' },
    { id: 'argo', label: 'Argo CD', ico: () => brand('argo'), key: '⌘6' },
    { id: 'secret', label: 'Secrets', ico: () => brand('amazonaws'), key: '⌘2' },
    { id: 'ssh', label: 'SSH', ico: () => icon('terminal'), key: '⌘3' },
    { id: 'api', label: 'API', ico: () => brand('postman'), key: '⌘5' },
  ];

  const screens = {};
  const JIG = window.JIG = {
    $, esc, icon, brand, store, ENVS, ENV_C, screens,
    env: store.get('env', 'SIT'),
    workspace: store.get('ws', 'eduai'),
    screen(id, def) { screens[id] = def; },
    setEnv(e) { JIG.env = e; store.set('env', e); document.body.classList.toggle('prod', e === 'PROD'); dispatchEvent(new CustomEvent('jig:env', { detail: e })); },

    // Thanh chọn môi trường dùng chung (Jenkins, Argo…). Trả về phần tử .seg
    envTabs({ envs = ENVS, onChange } = {}) {
      const seg = document.createElement('div'); seg.className = 'seg'; seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Environment');
      seg.innerHTML = '<span class="pill"></span>' + envs.map(e => `<button role="tab" data-env="${e}" aria-selected="${e === JIG.env}"><span class="env-dot" style="--c:${ENV_C[e]}"></span>${e}</button>`).join('');
      const move = () => { const on = seg.querySelector('[aria-selected=true]') || seg.querySelector('button'); const p = seg.querySelector('.pill'); if (on) { p.style.left = on.offsetLeft + 'px'; p.style.width = on.offsetWidth + 'px'; } };
      seg.addEventListener('click', ev => { const b = ev.target.closest('button[data-env]'); if (!b) return; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-selected', x === b)); move(); JIG.setEnv(b.dataset.env); onChange && onChange(b.dataset.env); });
      requestAnimationFrame(move); new ResizeObserver(move).observe(seg);
      return seg;
    },

    // Tab gạch chân trượt. items: [{id,label,icon?}] → {el, select(id)}
    tabs(items, { active, onChange } = {}) {
      const el = document.createElement('div'); el.className = 'tabs'; el.setAttribute('role', 'tablist');
      el.innerHTML = items.map(t => `<button role="tab" data-id="${t.id}" aria-selected="${t.id === active}">${t.icon || ''}${esc(t.label)}</button>`).join('') + '<span class="ink"></span>';
      const move = () => { const on = el.querySelector('[aria-selected=true]'); const ink = el.querySelector('.ink'); if (on) { ink.style.left = on.offsetLeft + 'px'; ink.style.width = on.offsetWidth + 'px'; } };
      const select = id => { el.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.id === id)); move(); onChange && onChange(id); };
      el.addEventListener('click', ev => { const b = ev.target.closest('button[data-id]'); if (b) select(b.dataset.id); });
      requestAnimationFrame(move); new ResizeObserver(move).observe(el);
      return { el, select };
    },

    toast(msg, type = 'ok') {
      let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.append(box); }
      const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
      const ic = { ok: 'check', err: 'alert', warn: 'alert', info: 'info' }[type] || 'info';
      t.innerHTML = `<span style="color:var(--${type === 'ok' ? 'ok' : type})">${icon(ic)}</span><span>${msg}</span>`;
      box.append(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, 3200);
    },

    copy(text, label = 'Copied') { navigator.clipboard?.writeText(text).catch(() => { }); JIG.toast(`${esc(label)}: <code>${esc(text)}</code>`, 'ok'); },

    // Hộp thoại chung. body là HTML. actions: [{label, kind:'primary'|'danger'|..., value}] → Promise<value|null>
    modal({ title, body = '', actions = [{ label: 'Close', value: null }], danger = false, width, onMount }) {
      return new Promise(res => {
        const bd = document.createElement('div'); bd.className = 'backdrop';
        bd.innerHTML = `<div class="modal ${danger ? 'danger' : ''}" role="dialog" aria-modal="true" ${width ? `style="width:min(${width}px,94vw)"` : ''}><div class="modal-head"><h2>${title}</h2></div><div class="modal-body">${body}</div><div class="modal-foot">${actions.map((a, i) => `<button class="btn ${a.kind || ''}" data-i="${i}">${a.label}</button>`).join('')}</div></div>`;
        const done = v => { bd.classList.add('out'); setTimeout(() => bd.remove(), 200); removeEventListener('keydown', key); res(v); };
        const key = e => { if (e.key === 'Escape') done(null); };
        bd.addEventListener('click', e => { if (e.target === bd) done(null); const b = e.target.closest('[data-i]'); if (b && !b.disabled) done(actions[+b.dataset.i].value); });
        addEventListener('keydown', key); document.body.append(bd);
        onMount && onMount(bd.querySelector('.modal'), done);
        (bd.querySelector('.btn.primary,.btn.danger,.btn.ok') || bd.querySelector('.btn'))?.focus();
      });
    },

    // Xác nhận. typeToConfirm: chuỗi người dùng phải gõ đúng (vd tên env) mới bật nút.
    confirm({ title, body, confirm = 'Confirm', danger = false, typeToConfirm }) {
      const gate = typeToConfirm ? `<div class="field" style="margin-top:14px"><label>Type <code>${esc(typeToConfirm)}</code> to confirm</label><input class="input" data-gate autocomplete="off" spellcheck="false"></div>` : '';
      return JIG.modal({
        title, danger, body: body + gate,
        actions: [{ label: 'Cancel', kind: 'ghost', value: false }, { label: confirm, kind: danger ? 'danger' : 'primary', value: true }],
        onMount(m) {
          if (!typeToConfirm) return; const b = m.querySelector('.modal-foot .btn:last-child'), i = m.querySelector('[data-gate]'); b.disabled = true;
          i.addEventListener('input', () => { b.disabled = i.value.trim() !== typeToConfirm; }); setTimeout(() => i.focus(), 50);
          i.addEventListener('keydown', e => { if (e.key === 'Enter' && !b.disabled) b.click(); });
        },
      }).then(v => !!v);
    },

    // Ngăn kéo bên phải. Trả {el (body), close}
    drawer({ title, sub = '', width = 760, actions = '' }) {
      const w = document.createElement('div'); w.className = 'drawer-wrap';
      w.innerHTML = `<aside class="drawer" style="--w:${width}px" role="dialog" aria-modal="true"><div class="drawer-head"><div class="grow"><h2>${title}</h2>${sub ? `<div class="muted" style="font-size:var(--fs-sm)">${sub}</div>` : ''}</div>${actions}<button class="btn ghost icon" data-close aria-label="Close">${icon('x')}</button></div><div class="drawer-body"></div></aside>`;
      const close = () => { w.classList.add('out'); setTimeout(() => w.remove(), 200); removeEventListener('keydown', key); };
      const key = e => { if (e.key === 'Escape') close(); };
      w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-close]')) close(); });
      addEventListener('keydown', key); document.body.append(w);
      return { el: w.querySelector('.drawer-body'), root: w.querySelector('.drawer'), close };
    },

    ago(min) { if (min < 1) return 'just now'; if (min < 60) return Math.round(min) + ' min ago'; const h = min / 60; if (h < 24) return Math.round(h) + ' h ago'; return Math.round(h / 24) + ' d ago'; },
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    fullView(on = true) { $('#view').classList.toggle('full', on); document.body.classList.toggle('full-view', on); },
    pageHead({ brandName, iconName, title, sub = '', actions = '' }) {
      const b = brandName ? brand(brandName, 24) : icon(iconName || 'box');
      return `<div class="page-head"><div class="brand-badge">${b}</div><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
    },
  };

  function renderRail() {
    const ws = window.MOCK.workspaces.find(w => w.id === JIG.workspace) || window.MOCK.workspaces[0];
    $('#rail').innerHTML = `<button class="rail-ws" style="--ws:${ws.color}" data-tip="${esc(ws.name)} — switch workspace" id="ws-btn">${esc(ws.name[0])}</button>`
      + NAV.map(n => `<a class="rail-item" href="#${n.id}" data-id="${n.id}" data-tip="${n.label}${n.key ? ' ' + n.key : ''}">${n.ico()}<span>${n.label}</span>${n.id === 'cho' && JIG.waitingCount?.(ws.id) ? `<span class="count">${JIG.waitingCount(ws.id)}</span>` : ''}</a>`).join('')
      + `<div class="rail-sep"></div><a class="rail-item" href="#find" data-id="find" data-tip="Find any action ⌘⇧P">${icon('search')}<span>Find</span></a><a class="rail-item" href="#setup" data-id="setup" data-tip="Setup ⌘,">${icon('gear')}<span>Setup</span></a>`;
    $('#ws-btn').onclick = async () => {
      const id = await JIG.modal({ title: 'Switch workspace', body: '<p>Each workspace has its own projects, tools and secrets.</p>', actions: window.MOCK.workspaces.map(w => ({ label: `<span class="dot" style="background:${w.color}"></span>${esc(w.name)}`, kind: w.id === JIG.workspace ? 'primary' : '', value: w.id })) });
      if (id) { JIG.workspace = id; store.set('ws', id); renderRail(); route(); JIG.toast('Switched to ' + esc(window.MOCK.workspaces.find(w => w.id === id).name)); }
    };
  }

  function route() {
    let id = (location.hash || '#jenkins').slice(1).split('/')[0];
    if (id === 'find') { const last = store.get('last', 'jenkins'); history.replaceState(null, '', '#' + last); JIG._cur = last; openPalette(); if (!$('#view').children.length) { id = last; } else return; }
    if (!screens[id]) id = 'jenkins';
    store.set('last', id);
    document.querySelectorAll('.rail-item').forEach(a => a.classList.toggle('on', a.dataset.id === id));
    const ws = window.MOCK.workspaces.find(w => w.id === JIG.workspace) || window.MOCK.workspaces[0];
    $('#crumb').innerHTML = `<span class="dot" style="background:${ws.color}"></span><b>${esc(ws.name)}</b><span class="faint">/</span>${esc(ws.project)}<span class="faint">/</span><b>${esc((NAV.find(n => n.id === id) || { label: 'Setup' }).label)}</b>`;
    const view = $('#view'); view.innerHTML = ''; view.scrollTop = 0;
    // Màn có thể xin chế độ tràn màn hình (SSH): JIG.fullView(true) trong render
    view.className = 'view'; document.body.classList.remove('full-view');
    const host = document.createElement('div'); view.append(host);
    document.body.classList.toggle('prod', JIG.env === 'PROD');
    screens[id].render(host, { ws });
  }

  function openPalette() {
    const items = [...NAV.map(n => ({ l: 'Go to ' + n.label, h: '#' + n.id })), { l: 'Open Setup', h: '#setup' }, { l: 'Setup → Appearance', h: '#setup/appearance' }, { l: 'Setup → Tools', h: '#setup/tools' }];
    JIG.modal({
      title: 'Find any action', width: 560, actions: [],
      body: `<input class="input" style="width:100%" placeholder="Type a command…" data-q><div class="list" style="margin-top:10px" data-l></div>`,
      onMount(m, done) {
        m.querySelector('.modal-foot').remove();
        const q = m.querySelector('[data-q]'), l = m.querySelector('[data-l]');
        const draw = () => { const v = q.value.toLowerCase(); l.innerHTML = items.filter(i => i.l.toLowerCase().includes(v)).map(i => `<a class="row" style="grid-template-columns:1fr;border-radius:8px" href="${i.h}">${esc(i.l)}</a>`).join(''); };
        q.addEventListener('input', draw); l.addEventListener('click', () => done(null)); q.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = l.querySelector('a'); if (a) { location.hash = a.getAttribute('href'); done(null); } } });
        draw(); setTimeout(() => q.focus(), 30);
      },
    });
  }

  addEventListener('keydown', e => {
    if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'p') { e.preventDefault(); openPalette(); }
    if (e.metaKey && !e.shiftKey) { const m = { '1': 'jenkins', '2': 'secret', '3': 'ssh', '4': 'git', '5': 'api', '6': 'argo', ',': 'setup' }[e.key]; if (m) { e.preventDefault(); location.hash = m; } }
  });
  addEventListener('hashchange', () => { const base = location.hash.slice(1).split('/')[0]; if (base !== JIG._cur || base === 'find') { JIG._cur = base; route(); } });
  addEventListener('DOMContentLoaded', () => {
    const t = store.get('theme', 'midnight'); document.documentElement.dataset.theme = t;
    renderRail(); JIG._cur = location.hash.slice(1).split('/')[0]; route();
  });
  // Màn con dùng location.hash dạng #setup/tools; router chỉ dựng lại khi đổi màn gốc
  JIG.sub = () => location.hash.slice(1).split('/')[1] || '';
  const _route = route; JIG.rerender = () => _route();
})();

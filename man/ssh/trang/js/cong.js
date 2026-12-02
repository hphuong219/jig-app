// Ports (FR-67): tunnel đi nhờ kết nối chính của Phiên. Là một tab trong panel (bố cục editor: một tab trên hàng tệp), không còn bảng nổi trên terminal.
// Bảng cổng đang chuyển, rồi cổng đang nghe trên Host; Add port mở biểu mẫu ngay dưới bảng.
let PT = null;
const congChu = t =>
  t.kieu === 'L' ? 'Mac ' + t.mac + ' → ' + t.dich + ':' + t.xa : 'Host ' + t.xa + ' → ' + t.dich + ':' + t.mac;
const congDu = t =>
  t.kieu === 'L'
    ? 'localhost:' + t.mac + ' on this Mac reaches ' + t.dich + ':' + t.xa + ' from the Host'
    : 'Port ' + t.xa + ' on the Host reaches ' + t.dich + ':' + t.mac + ' from this Mac';
const congCot = t =>
  t.kieu === 'L'
    ? ['localhost:' + t.mac, t.dich + ':' + t.xa, 'Mac → Host']
    : [t.dich + ':' + t.mac, 'localhost:' + t.xa, 'Host → Mac'];
const congGoi = () => {
  const f = PT.querySelector('form'),
    k = f.kieu.value,
    m = f.mac.value || '…',
    x = f.xa.value || m,
    d = f.dich.value || 'localhost';
  PT.querySelector('[data-nhan-dich]').textContent = k === 'L' ? 'Target on Host' : 'Target on Mac';
  PT.querySelector('[data-goi]').textContent =
    k === 'L'
      ? 'localhost:' + m + ' on this Mac reaches ' + d + ':' + x + ' from the Host. Only this Mac can use it.'
      : 'Port ' + x + ' on the Host reaches ' + d + ':' + m + ' from this Mac. Only the Host itself can use it.';
};
const congBao = (s, nang) => {
  const b = PT.querySelector('[data-bao]');
  b.textContent = s || '';
  b.hidden = !s;
  b.classList.toggle('nang', !!nang);
};
const hangCong = (...o) => {
  const tr = el('tr');
  o.forEach((c, i) => {
    const td = el('td', null, i === o.length - 1 ? 'cot-nut' : i > 1 ? 'chu' : '');
    (Array.isArray(c) ? c : [c]).forEach(x => x != null && td.append(x));
    tr.append(td);
  });
  return tr;
};
const nutCong = (chu, lam, nhan) => {
  const b = el('button', chu, 'j-nut j-nut--phu');
  b.type = 'button';
  if (nhan) b.setAttribute('aria-label', nhan);
  b.onclick = lam;
  return b;
};
const congDs = r => {
  const u = PT.querySelector('.pt-ds'),
    ds = r.cong || [],
    h = PT.dataset.h;
  u.replaceChildren(
    ...ds.map(t => {
      const [m, x, hu] = congCot(t),
        ten = el('span', m, 'ten' + (t.dut ? ' dut' : ''));
      ten.title = congDu(t);
      const s = el('button', t.luu ? 'Yes' : 'No', 'j-nut j-nut--lang');
      s.type = 'button';
      s.title = t.luu
        ? 'Saved: opens every time this Host connects. Click to stop.'
        : 'Open every time this Host connects';
      s.setAttribute('aria-pressed', t.luu ? 'true' : 'false');
      s.setAttribute('aria-label', (t.luu ? 'Stop opening ' : 'Always open ') + congChu(t));
      s.onclick = async () => {
        const k = await gui('/ssh/cong/luu', { host: h, id: t.id, luu: !t.luu });
        congBao(k.loi, !!k.loi);
        if (!k.loi) congDs(k);
      };
      const nut = [];
      if (t.dut)
        nut.push(
          el('span', 'closed', 'dut'),
          nutCong('Reopen', async () => {
            const k = await gui('/ssh/cong/lai', { host: h, id: t.id });
            congBao(k.loi, !!k.loi);
            if (!k.loi) congDs(k);
            nap();
          }),
        );
      else if (t.kieu === 'L') {
        const a = el('a', 'Open in browser', 'j-nut j-nut--phu');
        a.href = 'http://localhost:' + t.mac + '/';
        a.target = '_blank';
        a.rel = 'noopener';
        nut.push(a);
      }
      const dung = nutCong(
        'Stop',
        async () => {
          const i = [...u.children].indexOf(dung.closest('tr'));
          const k = await gui('/ssh/cong/dong', { host: h, id: t.id });
          congBao(k.loi, !!k.loi);
          if (!k.loi) {
            congDs(k);
            boNghe(t);
            veSauDung(i);
            congNghe();
          }
          nap();
        },
        'Stop ' + congChu(t),
      );
      nut.push(dung);
      return hangCong(ten, x, hu, s, nut);
    }),
  );
  (r.luu || []).forEach(c => {
    const [m, x, hu] = congCot(c),
      ten = el('span', m, 'ten dut');
    ten.title = 'Saved, not open now. ' + congDu(c);
    u.append(
      hangCong(
        ten,
        x,
        hu,
        [el('span', 'Yes', 'dut'), el('span', ' · saved, not open', 'dut')],
        [
          nutCong('Open', async () => {
            const k = await gui('/ssh/cong', { host: h, kieu: c.kieu, mac: c.mac, xa: c.xa, dich: c.dich });
            congBao(k.loi, !!k.loi);
            if (!k.loi) congDs(k);
            nap();
          }),
          nutCong(
            'Forget',
            async () => {
              const k = await gui('/ssh/cong/luu', {
                host: h,
                spec: [c.kieu, c.mac, c.xa, c.dich].join(':'),
                luu: false,
              });
              congBao(k.loi, !!k.loi);
              if (!k.loi) congDs(k);
            },
            'Forget ' + congChu(c),
          ),
        ],
      ),
    );
  });
  if (!u.children.length) {
    const tr = el('tr'),
      td = el('td', 'No forwarded ports. Forward one from the list below, or add a port.', 'goi');
    td.colSpan = 5;
    tr.append(td);
    u.append(tr);
  }
};
// FR-119: dừng tunnel thì dòng «Mac 8080» của nó ở Listening đi ngay, không chờ lượt hỏi Host (congNghe chạy ngay sau đó để có danh sách thật).
const boNghe = t =>
  PT.querySelectorAll('.pt-nghe tr[data-mac]').forEach(tr => {
    if (tr.dataset.mac === String(t.mac) && tr.dataset.xa === String(t.xa)) tr.remove();
  });
// FR-119: hàng vừa dừng biến mất thì focus về hàng kế tiếp (hết hàng thì hàng trước, không còn hàng nào thì Add port…), không rơi về đầu trang.
const veSauDung = i => {
  const ds = [...PT.querySelectorAll('.pt-ds tr')].filter(tr => tr.querySelector('button'));
  const tr = ds[Math.min(Math.max(i, 0), ds.length - 1)];
  const n = tr && (tr.querySelector('.cot-nut button') || tr.querySelector('button'));
  (n || PT.querySelector('[data-them]')).focus();
};
const congNghe = async () => {
  if (!PT) return;
  const h = PT.dataset.h,
    u = PT.querySelector('.pt-nghe'),
    so = (PT.soNghe = (PT.soNghe || 0) + 1),
    dong = (t, lop) => {
      const tr = el('tr'),
        td = el('td', t, 'goi' + (lop ? ' ' + lop : ''));
      td.colSpan = 3;
      tr.append(td);
      return tr;
    };
  if (!u.children.length) u.append(dong('Looking for ports…'));
  let k;
  try {
    k = await lay('/ssh/cong/nghe?host=' + encodeURIComponent(h));
  } catch (e) {
    k = { loi: 'Could not reach Jig.' };
  }
  if (PT.dataset.h !== h || PT.soNghe !== so) return;
  const ds = k.nghe || [];
  u.replaceChildren(
    ...ds.map(x => {
      const ten = el('span', String(x.xa) + (x.dich !== 'localhost' ? ' on ' + x.dich : ''), 'ten');
      if (x.da) {
        const tr = hangCong(ten, x.ten || '', el('span', 'Mac ' + x.mac, 'pt-tt'));
        tr.dataset.mac = String(x.mac);
        tr.dataset.xa = String(x.xa);
        return tr;
      }
      const b = el('button', x.mac && x.mac !== x.xa ? 'Forward to Mac ' + x.mac : 'Forward', 'j-nut j-nut--phu');
      b.type = 'button';
      b.setAttribute('aria-label', 'Forward Host port ' + x.xa + ' to Mac port ' + x.mac);
      if (!x.mac) {
        b.disabled = true;
        b.title = 'No free port near ' + x.xa + ' on this Mac. Use Add port.';
      }
      b.onclick = async () => {
        b.disabled = true;
        const r = await gui('/ssh/cong', { host: h, kieu: 'L', mac: x.mac, xa: x.xa, dich: x.dich });
        congBao(
          r.loi || 'Forwarded. localhost:' + x.mac + ' on this Mac now reaches port ' + x.xa + ' on the Host.',
          !!r.loi,
        );
        if (!r.loi) {
          congDs(r);
          nap();
        }
        congNghe();
      };
      return hangCong(ten, x.ten || '', b);
    }),
  );
  if (k.loi) u.append(dong(k.loi, 'nang'));
  else if (!ds.length) u.append(dong('Nothing is listening on the Host that Jig can see.'));
};
const taoCong = () => {
  const p = el('div', null, 'pt-o');
  p.id = 'pt';
  p.setAttribute('role', 'region');
  p.setAttribute('aria-label', 'Ports');
  p.hidden = true;
  p.innerHTML =
    '<h3>Forwarded</h3><table class="j-bang pt-bang"><thead><tr><th>Mac</th><th>Host</th><th>Direction</th><th>Every time</th><th></th></tr></thead><tbody class="pt-ds"></tbody></table><p class="goi pt-bao" data-bao role="status" hidden></p><div class="pt-muc"><h3>Listening on the Host</h3><button type="button" class="j-nut j-nut--lang" data-nghe-moi title="Look again for listening ports">Look again</button></div><table class="j-bang pt-bang"><thead><tr><th>Port</th><th>Program</th><th></th></tr></thead><tbody class="pt-nghe" aria-label="Ports listening on the Host"></tbody></table><p class="pt-them"><button type="button" class="j-nut j-nut--phu" data-them aria-expanded="false">Add port…</button></p><form class="pt-f j-the" hidden><label class="pt-rong">Direction<select class="j-o" name="kieu"><option value="L">Local forward: this Mac to the Host</option><option value="R">Remote forward: the Host to this Mac</option></select></label><label>Port on this Mac<input class="j-o" name="mac" inputmode="numeric" autocomplete="off"></label><label>Port on Host<input class="j-o" name="xa" inputmode="numeric" autocomplete="off" placeholder="Same as Mac"></label><label><span data-nhan-dich></span><input class="j-o" name="dich" placeholder="localhost" autocomplete="off" spellcheck="false"></label><p class="goi pt-rong" data-goi></p><div class="pt-rong pt-gui"><label class="pt-luu"><input type="checkbox" name="tu"> Open every time this Host connects</label><span class="day"></span><button type="button" class="j-nut j-nut--phu" data-thoi>Cancel</button><button class="j-nut j-nut--chinh">Forward</button></div></form>';
  const f = p.querySelector('form'),
    them = p.querySelector('[data-them]');
  f.oninput = e => {
    if (e.target === f.xa) f.xa.dataset.tay = f.xa.value ? '1' : '';
    else if (e.target === f.mac && !f.xa.dataset.tay) f.xa.value = f.mac.value;
    congGoi();
  };
  p.querySelector('[data-nghe-moi]').onclick = () => congNghe();
  them.onclick = () => moFormCong(f.hidden);
  p.querySelector('[data-thoi]').onclick = () => moFormCong(false);
  f.onkeydown = e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      moFormCong(false);
    }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const nut = f.querySelector('.j-nut--chinh');
    nut.disabled = true;
    congBao('');
    try {
      let k = await gui('/ssh/cong', {
        host: PT.dataset.h,
        kieu: f.kieu.value,
        mac: f.mac.value.trim(),
        xa: (f.xa.value || f.mac.value).trim(),
        dich: f.dich.value.trim(),
      });
      if (k.loi) {
        if (k.goi_y && f.kieu.value === 'L') {
          if (!f.xa.value) f.xa.value = f.mac.value;
          f.xa.dataset.tay = '1';
          f.mac.value = k.goi_y;
          congGoi();
        }
        return congBao(k.loi, true);
      }
      const moi = (k.cong || []).slice(-1)[0];
      if (f.tu.checked && moi) {
        const s = await gui('/ssh/cong/luu', { host: PT.dataset.h, id: moi.id, luu: true });
        if (s.loi) congBao(s.loi, true);
        else k = s;
      }
      f.mac.value = f.xa.value = '';
      f.xa.dataset.tay = '';
      f.tu.checked = false;
      congGoi();
      congDs(k);
      nap();
      congNghe();
      f.mac.focus();
    } finally {
      nut.disabled = false;
    }
  };
  return p;
};
// Biểu mẫu Add port mở tại chỗ, mặc định Local forward, ô cổng Host theo ô cổng Mac cho tới khi người dùng tự gõ.
const moFormCong = v => {
  const f = PT.querySelector('form'),
    n = PT.querySelector('[data-them]');
  f.hidden = !v;
  n.setAttribute('aria-expanded', v);
  if (v) {
    f.kieu.value = 'L';
    congGoi();
    f.mac.focus();
    f.scrollIntoView({ block: 'nearest' });
  } else n.focus();
};
// Nạp lại bảng khi tab Ports vừa hiện ra hay đổi Host. Không nạp theo nhịp 4 s: danh sách cổng đang nghe là một lệnh ssh.
const napCong = async () => {
  const h = chon;
  PT.dataset.h = h;
  congBao('');
  PT.querySelector('.pt-nghe').textContent = '';
  congNghe();
  const k = await lay('/ssh/cong?host=' + encodeURIComponent(h) + '&kiem=1');
  if (PT.dataset.h !== h) return;
  congDs(k);
  if (k.bao) congBao(k.bao, true);
};
const dongCong = () => {
  const t = ft(chon);
  if (boCuc() === 'editor') {
    t.congTren = false;
    if (t.truoc === 'cong') t.truoc = 'term';
  } else t.o = 'term';
  ve();
  vaoNoi();
};
// Mở tab Ports: ở panel thì hiện panel và chọn Ports; ở bố cục editor thì thêm tab Ports lên hàng tệp, không bật lại panel. form=true là đi thẳng tới biểu mẫu Add port.
const moCong = form => {
  if (!PHIEN[chon]) return bao('Open a Host first.', true);
  const t = ft(chon);
  dongLenh(false);
  if (boCuc() === 'editor') {
    t.congTren = true;
    t.truoc = 'cong';
  } else {
    t.o = 'cong';
    PN_AN = false;
  }
  ve();
  if (form) moFormCong(true);
  else PT.querySelector('[data-them]').focus();
};

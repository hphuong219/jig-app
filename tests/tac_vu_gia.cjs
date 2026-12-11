// AC-470 (Q1-k, V9): cầu giả cho test DOM của màn bọc JIG.task. Không mạng, không trình duyệt.
//
//   const { cauGia } = require('./tac_vu_gia.cjs');
//   const cau = cauGia({ tre: 2000, tra: (g) => ({ ok: true }) });   // window.fetch = cau.fetch
//   … t.mock.timers.tick(2000) …
//   cau.goi      mọi lời gọi: { url, method, headers (khoá chữ thường), body (đã JSON.parse nếu được), task }
//   cau.cho()    các request đang treo
//
// tre:      ms trả lời (theo đồng hồ giả của node:test nếu đã bật mock setTimeout); số hay (g) => số
// tra:      object JSON hay (g) => object; mặc định { ok: true }
// khongTra: true (hay (g) => bool) thì request treo mãi như cầu chết; chỉ signal abort mới làm nó xong (reject AbortError như fetch thật)
// huyKq:    (id, g) => thêm khoá vào kết quả huỷ của request bị huỷ (vd { xong: 2, tong: 5 }), như lô ở cầu
// huyHong:  true thì POST /tac-vu/huy ném lỗi mạng (cầu chết)
// POST /tac-vu/huy {id}: request đang treo cùng X-Jig-Task trả { huy, kieu:'huy', loi:'Cancelled.', ...huyKq }; request tới sau mang id đó
// trả ngay { huy, kieu:'huy', loi:'Cancelled.', chua_gui:true } (bia mộ, như runner.HUY_TRUOC của cầu). Trả { huy:true, id, dung:n }.
'use strict';

const HUY = () => ({ huy: true, kieu: 'huy', loi: 'Cancelled.' });

function dauThuong(h) {
  const o = {};
  if (!h) return o;
  if (typeof h.forEach === 'function' && typeof h.has === 'function') h.forEach((v, k) => { o[String(k).toLowerCase()] = String(v); });
  else if (Array.isArray(h)) h.forEach(([k, v]) => { o[String(k).toLowerCase()] = String(v); });
  else Object.keys(h).forEach((k) => { o[k.toLowerCase()] = String(h[k]); });
  return o;
}

function loiHuy() {
  try { return new DOMException('The operation was aborted.', 'AbortError'); } catch { const e = new Error('The operation was aborted.'); e.name = 'AbortError'; return e; }
}

function cauGia({ tre = 0, tra = { ok: true }, khongTra = false, huyKq = null, huyHong = false } = {}) {
  const goi = [], treo = new Set(), bia = new Set();
  const goiHam = (f, g) => (typeof f === 'function' ? f(g) : f);
  const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });

  function fetch(url, o = {}) {
    const headers = dauThuong(o && o.headers);
    let body = o && o.body;
    try { body = typeof body === 'string' ? JSON.parse(body) : body; } catch { /* giữ chữ */ }
    const g = { url: String(url), method: String((o && o.method) || 'GET').toUpperCase(), headers, body, task: headers['x-jig-task'] || '' };
    goi.push(g);
    if (g.url === '/tac-vu/huy' && g.method === 'POST') {
      if (huyHong) return Promise.reject(new TypeError('Failed to fetch'));
      const id = body && body.id; bia.add(id); let dung = 0;
      for (const r of [...treo]) if (r.g.task === id) { dung++; treo.delete(r); r.xong(json({ ...HUY(), ...(huyKq ? huyKq(id, r.g) : {}) })); }
      return Promise.resolve(json({ huy: true, id, dung }));
    }
    if (g.task && bia.has(g.task)) return Promise.resolve(json({ ...HUY(), chua_gui: true }));
    const sig = o && o.signal;
    if (sig && sig.aborted) return Promise.reject(loiHuy());
    return new Promise((xong, hong) => {
      const r = { g, xong: (v) => { if (sig) sig.removeEventListener('abort', bo); xong(v); } };
      const bo = () => { if (!treo.has(r)) return; treo.delete(r); hong(loiHuy()); };
      if (sig) sig.addEventListener('abort', bo);
      treo.add(r);
      if (goiHam(khongTra, g)) return;
      setTimeout(() => { if (!treo.has(r)) return; treo.delete(r); r.xong(json(goiHam(tra, g))); }, Number(goiHam(tre, g)) || 0);
    });
  }
  return { fetch, goi, cho: () => [...treo].map((r) => r.g), huyDa: () => goi.filter((g) => g.url === '/tac-vu/huy').map((g) => g.body && g.body.id) };
}

module.exports = { cauGia, dauThuong, HUY };

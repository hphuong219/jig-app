// tests/proto/chay.cjs — chạy tests/proto/probe.js trên prototype và trên shell Jig ở 1440×900 và 1180×760, ghi JSON cho tests/proto/so.py.
// Gọi qua `make do-1-1 MAN=<màn> [TRANG_THAI=…]` (tests/proto/do_1_1.sh dựng cầu thử, server prototype, khoá Chrome). Không gọi trực tiếp trên .203
// ngoài khung giờ Phương cho phép; do_1_1.sh kiểm giờ, flock, timeout và dọn tiến trình.
// node tests/proto/chay.cjs <url prototype> <url app> <màn> <trạng thái> <thư mục ra>
// Trạng thái: '' mặc định (gọi _mac_dinh của màn nếu có: đặt dữ liệu mẫu của prototype cho bên app); khung: palette, ws, toast, rail; màn khác: hàm trong
// man/<màn>/tests/trang_thai.cjs (module.exports = { '<tên>': async (page, ben) => {} }),
// ben là 'proto' hay 'app'. Trạng thái không có hàm cho bên nào thì bên đó chỉ mở màn (ghi rõ ở JSON: "chua_dung": true).
const fs = require('node:fs');
const path = require('node:path');
const G = path.resolve(__dirname, '..', '..');
const PW = process.env.PLAYWRIGHT_DIR || path.join(process.env.HOME || '', '.npm-global/lib/node_modules/playwright');
// ENGINE=webkit (Mac, cùng engine WKWebView của Jig; PRD §8) hay chromium (mặc định, như make do-1-1 trên .203)
const ENGINE = process.env.ENGINE || 'chromium';
if (!['webkit', 'chromium'].includes(ENGINE)) { console.error('ENGINE=webkit|chromium'); process.exit(2); }
const BROWSER = require(PW)[ENGINE];
// ANH=<thư mục>: chụp mỗi bên sau khi probe; tên proto-vs-app_jig_<màn>-<trạng thái>-{proto,app}.png ở 1440×900, thêm -1180x760 ở cỡ nhỏ
const ANH = process.env.ANH || '';

const [, , PROTO, APP, MAN = 'khung', STATE = '', RA = '.'] = process.argv;
const SIZES = [[1440, 900], [1180, 760]];
const SRC = fs.readFileSync(path.join(__dirname, 'probe.js'), 'utf8');
const KHUNG = require('./khung.cjs');
const hookFile = path.join(G, 'man', MAN, 'tests', 'trang_thai.cjs');
const HOOKS = MAN === 'khung' ? KHUNG : fs.existsSync(hookFile) ? require(hookFile) : {};
const hash = (m) => (m === 'khung' ? 'jenkins' : m);

// APP_LA_PROTO=1 (tự kiểm của tests/proto/tu_kiem.sh): bên app là một bản chép prototype ở APP, mở và đặt trạng thái như bên proto
const APP_LA_PROTO = process.env.APP_LA_PROTO === '1';

async function open(page, ben) {
  const url = ben === 'proto' ? `${PROTO.replace(/\/$/, '')}/index.html#${hash(MAN)}` : APP_LA_PROTO ? `${APP.replace(/\/$/, '')}/index.html#${hash(MAN)}` : `${APP.replace(/\/$/, '')}/#${hash(MAN)}`;
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  if (ben === 'app' && !APP_LA_PROTO) {
    await page.waitForFunction(() => document.querySelectorAll('#rail svg').length > 0, null, { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => { const f = document.querySelector('section.man.dang iframe'); try { return !f || (f.contentDocument && f.contentDocument.readyState === 'complete'); } catch { return true; } }, null, { timeout: 20000 }).catch(() => {});
  }
  await page.waitForTimeout(900); // skeleton giả của prototype 420–680 ms, hàng vào lần lượt 320 ms
}

(async () => {
  const browser = await BROWSER.launch(ENGINE === 'chromium' ? { headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] } : { headless: true });
  const res = { _may: { engine: ENGINE, version: browser.version(), platform: process.platform } };
  if (ANH) fs.mkdirSync(ANH, { recursive: true });
  try {
    for (const [w, h] of SIZES) {
      for (const ben of ['proto', 'app']) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
        // Math.random có hạt cố định ở mọi trang của lần đo (prototype sinh log, người duyệt, độ trễ bằng Math.random): prototype so với chính nó
        // ra cùng dữ liệu, và trang prototype phụ mà hàm trạng thái mở trong ngữ cảnh app (đọc dữ liệu mẫu) ra đúng dữ liệu bên proto thấy
        await ctx.addInitScript(() => { let a = 0x2f6e2b1; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
        // Workspace thử của do_1_1.sh là workspace dùng lần trước (shell đọc jig-ws-cuoi lúc cửa sổ mới mở)
        if (ben === 'app' && !APP_LA_PROTO && process.env.JIG_WS_CUOI) await ctx.addInitScript((w) => { try { if (!sessionStorage.getItem('jig-ws-dang')) localStorage.setItem('jig-ws-cuoi', w); } catch { /* bỏ qua */ } }, process.env.JIG_WS_CUOI);
        // App Mac tiêm terminal_ime.js, phim.js vào mọi frame (app/main.swift, như tests/e2e_dung_host.cjs): ⌘⇧P, ⌘1… đi qua phim.js lên shell
        if (ben === 'app' && !APP_LA_PROTO) for (const f of ['terminal_ime.js', 'phim.js']) await ctx.addInitScript({ content: fs.readFileSync(path.join(G, 'app', f), 'utf8') });
        const page = await ctx.newPage();
        const errs = [];
        page.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 300)));
        try {
          await open(page, ben);
          let chua = false;
          // Trạng thái mặc định (STATE rỗng): hàm _mac_dinh của màn nếu có, để hai bên cùng dữ liệu mẫu của prototype (data.js, screens/<màn>.js)
          // thay vì dữ liệu mẫu ‖ cầu thử rỗng (D-27). Không có _mac_dinh thì chỉ mở màn như trước.
          const fn = STATE ? HOOKS[STATE] : HOOKS._mac_dinh;
          if (typeof fn === 'function') { await fn(page, APP_LA_PROTO ? 'proto' : ben); await page.waitForTimeout(500); } else if (STATE) chua = true;
          // probe.js là khai báo hàm cộng một dòng module.exports: dựng lại bằng new Function trong trang rồi gọi (chuỗi «(khai báo; gọi)» là lỗi cú pháp)
          const r = await page.evaluate(({ src, opts }) => new Function('opts', `${src}\nreturn probe(opts);`)(opts), { src: SRC.replace(/if \(typeof module[^\n]*\n?$/, ''), opts: { man: MAN, state: STATE } });
          r.loi_trang = errs; if (chua) r.chua_dung = true;
          if (ANH) {
            const f = path.join(ANH, `proto-vs-app_jig_${MAN}-${STATE || 'mac-dinh'}${w === 1440 ? '' : `-${w}x${h}`}-${ben}.png`);
            await page.screenshot({ path: f }).then(() => { r.anh = f; }, (e) => { r.anh_loi = String(e.message || e).slice(0, 200); });
          }
          res[`${ben}-${w}x${h}`] = r;
        } catch (e) {
          // hàm trạng thái hỏng: ghi kèm các frame đang có (URL) để agent màn biết hook tìm sai frame hay phần tử chưa có
          res[`${ben}-${w}x${h}`] = { loi: String(e.message || e).slice(0, 900), loi_trang: errs, frames: page.frames().map((f) => f.url()).slice(0, 20) };
        } finally {
          await ctx.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  fs.mkdirSync(RA, { recursive: true });
  const f = path.join(RA, `${MAN}${STATE ? '-' + STATE : ''}.json`);
  fs.writeFileSync(f, JSON.stringify(res, null, 1));
  console.log(f);
})().catch((e) => { console.error(e); process.exit(2); });

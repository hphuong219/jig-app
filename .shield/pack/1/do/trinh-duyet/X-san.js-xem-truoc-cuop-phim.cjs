// FR-15: script trong xem trước không với tới Jig. Tệp gọi focus() liên tục; người dùng đang gõ ở terminal thì phím phải vẫn tới terminal. Đo trên Chrome.
const { chay, ngu, xa, xaVao, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.X-cuop`;
const TEP = `<!doctype html><input id="o" style="position:fixed;left:-99px"><pre id="kq"></pre><script>const o=document.getElementById('o');let n='';addEventListener('keydown',e=>{n+=e.key;document.getElementById('kq').textContent=n});setInterval(()=>{window.focus();o.focus()},100)</script>`;
chay('X-san.js-xem-truoc-cuop-phim', async ({ mo, kiem, sauCung }) => {
  sauCung(() => xa('srv', `rm -rf ${DIR}`));
  xa('srv', `rm -rf ${DIR}; mkdir ${DIR}`); xaVao('srv', `cat > ${DIR}/cuop.html`, TEP);
  const x = await mo(); const f = await x.moHost('srv'); const { p, k } = x; await x.hienNav();
  await p.fill('#st-duong', `${nha('srv')}/${DIR}/cuop.html`); await p.press('#st-duong', 'Enter'); await k.locator('.trang.hien iframe.md.html').waitFor({ timeout: 8000 }); await ngu(500);
  await x.bam('Meta+KeyJ', 800);
  await k.locator('.cong button:visible', { hasText: /^Run JS$/ }).click(); await ngu(800);
  const hop = await k.locator('#khung>iframe.hien').boundingBox(); await p.mouse.click(hop.x + 200, hop.y + 60); await ngu(150);
  await p.keyboard.type('echo TOI-TERM\n'); await ngu(900);
  const lot = await k.frameLocator('.trang.hien iframe.md.html').locator('#kq').textContent({ timeout: 2000 }).catch(() => '');
  console.log('  tệp bắt được:', JSON.stringify(lot));
  kiem('tệp không bắt được phím đang gõ cho terminal', !lot.includes('T') && !lot.includes('e'), lot.slice(0, 40));
  kiem('phím vẫn tới terminal', (await x.man(f)).includes('\nTOI-TERM'));
}, { han: 60000 });

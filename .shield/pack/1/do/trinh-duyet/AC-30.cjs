// AC-30, FR-11: gõ thẳng vào ô đường dẫn bằng insertText rồi Enter, đúng thao tác dán. Cả Linux và sshd cục bộ.
const { chay, ngu, xa, nha, NS, post } = require('./_lib.cjs');
const DIR = `${NS}.AC-30`;
chay('AC-30', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('lnx', `rm -rf ${DIR}`); xa('srv', `rm -rf ${DIR}`); });
  for (const h of ['lnx', 'srv']) {
    xa(h, `rm -rf ${DIR}; mkdir -p "${DIR}/con/co dau cach"; printf 'a\\n' > ${DIR}/a.conf; printf 'b\\n' > ${DIR}/con/b.conf; printf 'c\\n' > "${DIR}/con/co dau cach/tệp c.txt"; ln -s con/b.conf ${DIR}/lien.conf; ln -s con ${DIR}/lien-tm; ln -s khong-co ${DIR}/gay; printf 'd\\n' > ${DIR}/-gach.conf`);
    const D = `${nha(h)}/${DIR}`; const x = await mo(); await x.moHost(h); const { p, k } = x; await x.hienNav();
    const dan = async (d) => { await p.locator('#st-duong').click(); await p.keyboard.press('Meta+KeyA'); await p.locator('#st-duong').fill(''); await p.keyboard.insertText(d); await p.keyboard.press('Enter'); await ngu(1500); };
    const dg = () => k.locator('.trang.hien .dg').textContent().catch(() => '');
    for (const [ten, vao, tep, tm] of [['tuyệt đối', `${D}/a.conf`, `${D}/a.conf`, D], ['đường dẫn ~', `~/${DIR}/con/b.conf`, `${D}/con/b.conf`, `${D}/con`], ['tương đối theo home', `${DIR}/a.conf`, `${D}/a.conf`, D], ['có dấu cách và chữ Việt', `${D}/con/co dau cach/tệp c.txt`, `${D}/con/co dau cach/tệp c.txt`, `${D}/con/co dau cach`], ['có khoảng trắng ở hai đầu', `  ${D}/con/b.conf  `, `${D}/con/b.conf`, `${D}/con`], ['symlink tới tệp', `${D}/lien.conf`, `${D}/lien.conf`, D], ['tên bắt đầu bằng gạch ngang', `${D}/-gach.conf`, `${D}/-gach.conf`, D]]) {
      await dan(vao); const a = await dg(), b = await x.duong();
      kiem(`${h}: dán tệp ${ten} mở đúng tệp, Cây tệp về thư mục chứa`, a === tep && b === tm, `${a} | ${b}`);
      kiem(`${h}: dán tệp ${ten} không có câu lỗi`, !/does not exist|not a directory/i.test(await p.locator('#st-ds').innerText()));
    }
    await k.locator('#tabs .tab-ten').first().click(); await ngu(300);
    await dan(`${D}/con`); kiem(`${h}: dán thư mục vẫn liệt kê`, await x.duong() === `${D}/con` && (await p.locator('#st-ds').innerText()).includes('b.conf'), await x.duong());
    await dan(`${D}/lien-tm`); kiem(`${h}: symlink tới thư mục vẫn liệt kê`, (await p.locator('#st-ds').innerText()).includes('b.conf'), await x.duong());
    await dan(`${D}/khong-co.conf`); kiem(`${h}: đường dẫn không có báo dễ đọc`, /does not exist/.test(await p.locator('#st-ds').innerText()), await p.locator('#st-ds').innerText());
    await dan(`${D}/gay`); kiem(`${h}: symlink gãy báo dễ đọc`, /does not exist/.test(await p.locator('#st-ds').innerText()), await p.locator('#st-ds').innerText());
    await x.c.close(); await post('/ssh/tat', { host: h }); await ngu(700);
  }
});

// FR-106: Bảng hoạt động. Chạy đúng mã của shell.html (đoạn FR-106 và khối #hd) trên DOM giả, /nhat-ky và /log là đồ giả.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { taoDom, suKien } = require('./dom_gia.cjs');
const shell = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
const MA = shell.slice(shell.indexOf('// ── FR-106'), shell.indexOf('// ── FR-104'));
const THAN = shell.slice(shell.indexOf('<aside class="hd"'), shell.indexOf('</aside>', shell.indexOf('<aside class="hd"')) + 8);
const ngat = () => new Promise((r) => setImmediate(r));
const pad = (n) => String(n).padStart(2, '0'), d = new Date(), HOM = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dong = (luc, thao_tac, k = {}) => ({ luc, du_an: 'cfm', thao_tac, ket_qua: 'ok', env: '', repo: '', doi_tuong: '', ref: '', gate: '', ghi_chu: '', ...k });

function mo(ds, { hong = false } = {}) {
  const doc = taoDom({ tuTao: false });
  doc.body.innerHTML = THAN;
  const S = { goi: [], den: [] };
  const fetch = async (u) => { S.goi.push(u); if (hong) throw new Error('mất cầu'); return { json: async () => (u.startsWith('/log') ? { log: 'Started by Phuong\nFinished: SUCCESS' } : { dong: ds, tong: ds.length }) }; };
  const ham = new Function('document', 'fetch', 'chuyen', MA + ';return {moHoatDong:window.moHoatDong,hdLoc,hdTen};');
  global.window = {};
  const r = ham(doc, fetch, (m) => S.den.push(m));
  const truoc = doc.createElement('button'); doc.body.append(truoc); truoc.focus();
  return { doc, S, truoc, ...r, $: (q) => doc.querySelector(q), chu: () => doc.querySelector('#hd-ds').textContent };
}

test('FR-106 chỉ có dòng hôm nay, mới trước, mỗi dòng có giờ, việc, env, kết quả', async () => {
  const t = mo([
    dong(HOM + ' 10:05:00', 'trigger', { env: 'sit', repo: 'cfm-api', doi_tuong: 'https://jk.vd/job/cfm-api/12/', ref: 'v1.2' }),
    dong(HOM + ' 09:00:00', 'push', { env: 'PROD', ket_qua: 'loi', doi_tuong: 'acc-1', ghi_chu: '2/3 pushed' }),
    dong('2020-01-01 09:00:00', 'fetch', { env: 'uat' }),
  ]);
  t.moHoatDong(); await ngat();
  assert.equal(t.$('#hd').hidden, false);
  assert.equal(t.doc.activeElement, t.$('#hd-o'));
  const r = t.$('#hd-ds').querySelectorAll('.hd-dong');
  assert.equal(r.length, 2);
  assert.match(r[0].textContent, /^10:05TriggersitDonecfm-api #12 · v1\.2$/);
  assert.match(r[1].textContent, /09:00Push secretsPRODFailed.*2\/3 pushed/);
  assert.ok(r[1].querySelector('.hd-env').classList.contains('prod'));
  assert.equal(t.$('#hd-dem').textContent, '2 actions');
  assert.deepEqual(t.S.goi, ['/nhat-ky']);
});

test('FR-106 lọc theo mục (!482), env, không phân biệt dấu; lọc không ra thì có nút xoá lọc', async () => {
  const t = mo([
    dong(HOM + ' 11:00:00', 'merge-mr', { repo: 'shop', doi_tuong: 'https://gl.vd/g/shop/-/merge_requests/482' }),
    dong(HOM + ' 10:00:00', 'fetch', { env: 'uat', doi_tuong: 'acc' }),
  ]);
  t.moHoatDong(); await ngat();
  const o = t.$('#hd-o');
  o.value = '!482'; o.oninput();
  assert.equal(t.$('#hd-ds').querySelectorAll('.hd-dong').length, 1);
  assert.match(t.chu(), /Merge MR.*shop !482Open in GitLab/);
  assert.equal(t.$('#hd-ds').querySelector('a').href, 'https://gl.vd/g/shop/-/merge_requests/482');
  assert.equal(t.$('#hd-dem').textContent, '1 of 2 actions');
  o.value = 'UAT'; o.oninput(); assert.match(t.chu(), /Fetch secrets/);
  o.value = 'không có'; o.oninput();
  assert.match(t.chu(), /No activity today matches “không có”\./);
  t.$('#hd-ds').querySelector('button').click();
  assert.equal(o.value, ''); assert.equal(t.$('#hd-ds').querySelectorAll('.hd-dong').length, 2);
});

test('FR-106 bấm dòng build là xem log của build đó; Esc lui về danh sách, Esc nữa thì đóng và trả focus', async () => {
  const t = mo([dong(HOM + ' 10:05:00', 'approve', { env: 'uat', repo: 'cfm-api', doi_tuong: 'https://jk.vd/job/cfm-api/12/' })]);
  t.moHoatDong(); await ngat();
  t.$('#hd-ds').querySelector('button.hd-dong').click(); await ngat();
  assert.deepEqual(t.S.goi, ['/nhat-ky', '/log?url=' + encodeURIComponent('https://jk.vd/job/cfm-api/12/')]);
  assert.equal(t.$('#hd-xem').hidden, false); assert.equal(t.$('#hd-ds').hidden, true);
  assert.equal(t.$('#hd-log').textContent, 'Started by Phuong\nFinished: SUCCESS');
  assert.equal(t.$('#hd-xem-mo').href, 'https://jk.vd/job/cfm-api/12/console');
  t.$('#hd').dispatchEvent(suKien('keydown', { key: 'Escape' }));
  assert.equal(t.$('#hd-xem').hidden, true); assert.equal(t.$('#hd').hidden, false);
  t.$('#hd').dispatchEvent(suKien('keydown', { key: 'Escape' }));
  assert.equal(t.$('#hd').hidden, true); assert.equal(t.doc.activeElement, t.truoc);
});

test('FR-106 dòng không có log (fetch, push) không phải nút', async () => {
  const t = mo([dong(HOM + ' 10:00:00', 'fetch', { env: 'uat', doi_tuong: 'acc', ghi_chu: '12 keys' })]);
  t.moHoatDong(); await ngat();
  assert.equal(t.$('#hd-ds').querySelectorAll('button.hd-dong').length, 0);
  assert.equal(t.$('#hd-ds').querySelectorAll('div.hd-dong').length, 1);
});

test('FR-106 hôm nay chưa có gì: câu hướng dẫn và nút mở Jenkins', async () => {
  const t = mo([dong('2020-01-01 09:00:00', 'fetch')]);
  t.moHoatDong(); await ngat();
  assert.match(t.chu(), /^Nothing yet today\. Writes \(push, approve, merge, trigger\) show up here with their result\./);
  t.$('#hd-ds').querySelector('button').click();
  assert.deepEqual(t.S.den, ['jenkins']); assert.equal(t.$('#hd').hidden, true);
});

test('FR-106 không đọc được nhật ký: nói rõ, có Retry', async () => {
  const t = mo([], { hong: true });
  t.moHoatDong(); await ngat();
  assert.match(t.chu(), /Could not read the activity log/);
  assert.equal(t.$('#hd-ds').querySelector('button').textContent, 'Retry');
});

test('FR-106 ⌘⇧A là lệnh Activity của Bảng lệnh, phím được app chuyển lên ở cả trang và menu', () => {
  assert.match(shell, /\['Activity', 'cmd\+shift\+a', \(\) => window\.moHoatDong\(\), true\]/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'phim.js'), 'utf8'), /'cmd\+shift\+a'/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'main.swift'), 'utf8'), /\("Activity", "A", \[\.command, \.shift\], "cmd\+shift\+a"\)/);
});

test('AC-371 dòng bị từ chối hiện «Refused» (nặng) kèm «as <danh tính>»; lọc được theo danh tính; dòng prod-sign-in cũ vẫn hiện', async () => {
  const t = mo([
    dong(HOM + ' 11:00:00', 'trigger', { env: 'PROD', repo: 'cfm-api', ket_qua: 'tu_choi', nguon: 'jenkins', danh_tinh: 'ops@jenkins' }),
    dong(HOM + ' 10:00:00', 'push', { env: 'uat', doi_tuong: 'acc' }),
    dong(HOM + ' 09:00:00', 'prod-sign-in', { env: 'PROD' }),
  ]);
  t.moHoatDong(); await ngat();
  const r = t.$('#hd-ds').querySelectorAll('.hd-dong');
  assert.equal(r.length, 3);
  assert.match(r[0].textContent, /TriggerPRODRefusedas ops@jenkins/);
  assert.ok(r[0].querySelector('.kq').classList.contains('nang'));
  assert.equal(r[0].querySelector('.hd-ai b').textContent, 'ops@jenkins');
  assert.equal(r[1].querySelector('.hd-ai'), null);
  assert.match(r[2].textContent, /PROD sign-in \(old\)/);
  const o = t.$('#hd-o');
  o.value = 'OPS@JENKINS'; o.oninput();
  assert.equal(t.$('#hd-ds').querySelectorAll('.hd-dong').length, 1);
  o.value = 'refused'; o.oninput();
  assert.equal(t.$('#hd-ds').querySelectorAll('.hd-dong').length, 1);
  assert.doesNotMatch(shell.slice(shell.indexOf('const HD_TT'), shell.indexOf('const HD_KQ')), /Sign in to PROD/);  // AC-368 gỡ nốt phần còn lại của shell
});

test('AC-486 dòng huỷ trước khi gửi hiện «Cancelled» trung tính (không nặng); dòng 131 là Unknown result (vừa); lọc được theo «cancelled»', async () => {
  const t = mo([
    dong(HOM + ' 11:00:00', 'trigger', { env: 'sit', repo: 'cfm-api', ket_qua: 'huy' }),
    dong(HOM + ' 10:00:00', 'push', { env: 'uat', doi_tuong: 'acc', ket_qua: 'khong_ro' }),
    dong(HOM + ' 09:00:00', 'fetch', { env: 'uat', doi_tuong: 'acc', ket_qua: 'loi' }),
  ]);
  t.moHoatDong(); await ngat();
  const r = t.$('#hd-ds').querySelectorAll('.hd-dong');
  assert.equal(r.length, 3);
  const kq = (i) => r[i].querySelector('.kq');
  assert.equal(kq(0).textContent, 'Cancelled');
  assert.ok(!kq(0).classList.contains('nang') && !kq(0).classList.contains('vua') && !kq(0).classList.contains('ok'));
  assert.ok(kq(0).classList.contains('j-hieu'));
  assert.equal(kq(1).textContent, 'Unknown result');
  assert.ok(kq(1).classList.contains('vua'));
  assert.ok(kq(2).classList.contains('nang'));
  const o = t.$('#hd-o');
  o.value = 'cancelled'; o.oninput();
  assert.equal(t.$('#hd-ds').querySelectorAll('.hd-dong').length, 1);
  assert.match(shell.slice(shell.indexOf('const HD_KQ'), shell.indexOf('const HD_KQ') + 200), /huy: 'Cancelled'/);
});

test('AC-389 dòng từ chối của năm màn (Jenkins, Waiting, Argo, Secrets, API) đều hiện «Refused» nặng kèm «as <danh tính>»; lọc «refused» ra đủ', async () => {
  const ds = [
    ['trigger', 'jenkins', 'ops@jenkins'], ['approve', 'jenkins', 'ops@jenkins'], ['argo-sync', 'argo', 'ops@argo'],
    ['fetch', 'aws', 'u@x (ProdRole)'], ['push', 'aws', 'u@x (ProdRole)'], ['api-call', 'keycloak', 'alice'],
  ];
  const t = mo([...ds.map(([tt, nguon, danh_tinh], i) => dong(`${HOM} 1${i}:00:00`, tt, { env: 'PROD', ket_qua: 'tu_choi', nguon, danh_tinh })).reverse(),
    dong(HOM + ' 08:00:00', 'push', { env: 'uat', doi_tuong: 'acc' })]);
  t.moHoatDong(); await ngat();
  const r = [...t.$('#hd-ds').querySelectorAll('.hd-dong')];
  assert.equal(r.length, 7);
  ds.slice().reverse().forEach(([tt, , ai], i) => {
    assert.equal(r[i].querySelector('.kq').textContent, 'Refused', tt);
    assert.ok(r[i].querySelector('.kq').classList.contains('nang'), tt);
    assert.equal(r[i].querySelector('.hd-ai b').textContent, ai, tt);
    assert.match(r[i].textContent, new RegExp('as ' + ai.replace(/[()]/g, '\\$&')), tt);
  });
  assert.equal(r[6].querySelector('.hd-ai'), null);
  const o = t.$('#hd-o');
  o.value = 'refused'; o.oninput();
  assert.equal(t.$('#hd-ds').querySelectorAll('.hd-dong').length, 6);
});

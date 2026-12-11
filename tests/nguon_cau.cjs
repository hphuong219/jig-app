// Mã nguồn của cầu cho các test trích hàm (ADR-2): vỏ devops_cau.py, mọi module Python của cau/, man/, nguon/, rồi trang (FR-215: man/<màn>/trang/, ui/).
// Phần Python gỡ \\ thành \ như trước khi tách (JS còn nằm trong chuỗi Python); trang ở cau/trang/ đã là mã thật nên giữ nguyên.
// CAU_PY (đường tới devops_cau.py, vd trong gói app) thì đọc gói cau/ cạnh nó.
const fs = require('node:fs');
const path = require('node:path');

const TRANG = ['ui/chung.js', 'ui/cong-cu.js', 'man/cho/trang/cho.html', 'man/cho/trang/cho.js', 'man/jenkins/trang/jenkins.html', 'ui/cong-cu.css', 'man/jenkins/trang/jenkins.js', 'man/git/trang/git.html',
  'man/git/trang/git.js', 'man/argo/trang/argo.html', 'man/argo/trang/argo.js', 'man/secret/trang/sm.html', 'man/secret/trang/sm.css', 'man/secret/trang/sm.js'];  // AC-392: Secrets 1.22 (secret.*) gỡ, nay là màn Midnight
const tepPy = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []).flatMap((e) => (e.isDirectory() ? (e.name === 'tests' ? [] : tepPy(path.join(d, e.name))) : e.name.endsWith('.py') ? [path.join(d, e.name)] : []));

function nguonCau() {
  const vo = process.env.CAU_PY || path.join(__dirname, '..', 'devops_cau.py');
  const goc = path.dirname(vo);
  const py = [vo, ...['cau', 'man', 'nguon'].flatMap((d) => tepPy(path.join(goc, d)).sort())].map((f) => fs.readFileSync(f, 'utf8')).join('');
  return py.replace(/\\\\/g, '\\') + TRANG.map((t) => path.join(goc, t)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('');
}
// JS màn SSH (FR-72, ADR-5): các module ở man/ssh/trang/js/ nối theo js/THU_TU, đúng chuỗi cầu chèn vào __SSH_JS__.
// SSH_JS (đường tới một tệp JS đã ghép, vd lấy từ gói app) thì đọc tệp đó.
function jsSsh() {
  if (process.env.SSH_JS) return fs.readFileSync(process.env.SSH_JS, 'utf8');
  const d = path.join(__dirname, '..', 'man', 'ssh', 'trang', 'js');
  return fs.readFileSync(path.join(d, 'THU_TU'), 'utf8').split('\n').map((t) => t.trim()).filter(Boolean).map((t) => fs.readFileSync(path.join(d, t), 'utf8')).join('');
}
// Khớp mã không phụ thuộc định dạng (Biome, FR-72): bỏ khoảng trắng, dấu ; và dấu phẩy cuối trước ) ] } ở cả hai bên.
// nenMa(s) trả [chuỗi gọn, vị trí gốc của từng ký tự]; coMa(nguon, doan) là nguon có đoạn mã đó; trichMa(nguon, dau, cuoi)
// cắt đoạn gốc (đã định dạng) từ đầu dau tới trước cuoi, như trich() cũ trên mã một dòng.
function nenMa(s) {
  const gon = []; const vt = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/\s/.test(c) || c === ';') continue;
    if (c === ',') { let j = i + 1; while (j < s.length && /\s/.test(s[j])) j++; if (')]}'.includes(s[j])) continue; }
    gon.push(c); vt.push(i);
  }
  return [gon.join(''), vt];
}
const coMa = (nguon, doan) => nenMa(nguon)[0].includes(nenMa(doan)[0]);
function trichMa(nguon, dau, cuoi) {
  const [g, vt] = nenMa(nguon); const a = g.indexOf(nenMa(dau)[0]);
  if (a < 0) throw new Error('trichMa: không thấy ' + dau);
  // cuoi chỉ là khoảng trắng hay dấu ; (vd '\n' tới hết dòng của shell.html chưa định dạng): tìm nguyên chữ trong bản gốc
  const kt = nenMa(cuoi)[0] ? vt[g.indexOf(nenMa(cuoi)[0], a + 1)] : nguon.indexOf(cuoi, vt[a] + 1);
  if (kt === undefined || kt < 0) throw new Error('trichMa: không thấy ' + JSON.stringify(cuoi));
  return nguon.slice(vt[a], kt);
}
// FR-215: bảng phạm vi (PROJECT_POST, MAC_POST, PROJECT_GET, PAGES) không còn viết tay ở cau/routes.py mà gom từ cau/core.py và man/<màn>/cau.
// Đọc đúng bảng cầu dùng bằng cách hỏi chính cau.routes (python3, HOME tạm, không mạng).
let _bang = null;
function bangDuong(ten) {
  if (!_bang) {
    const os = require('node:os'), cp = require('node:child_process');
    const nha = fs.mkdtempSync(path.join(os.tmpdir(), 'jig-bang-'));
    try {
      const ma = 'import json,sys\nsys.path.insert(0, sys.argv[1])\nfrom cau import routes\nprint(json.dumps({k: sorted(getattr(routes, k)) for k in ("PROJECT_POST", "MAC_POST", "PROJECT_GET", "PAGES")}))';
      _bang = JSON.parse(cp.execFileSync('python3', ['-c', ma, path.join(__dirname, '..')], { env: { ...process.env, HOME: nha, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' }));
    } finally { fs.rmSync(nha, { recursive: true, force: true }); }
  }
  return new Set(_bang[ten]);
}
module.exports = { nguonCau, jsSsh, nenMa, coMa, trichMa, bangDuong };

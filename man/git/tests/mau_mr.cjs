// Mẫu dữ liệu cho test trang và đo 1:1 của màn GitLab: MR mẫu của prototype (SEED trong prototype/screens/git.js, đọc thẳng từ bản đã đóng băng)
// đổi sang khuôn câu trả lời của cầu (/git/mr/ds, nguon/gitlab/gl_cmd.py mr-ds), để trang Jig vẽ cùng dữ liệu với prototype.
// Không phải dữ liệu giả trong trang: chỉ test (DOM giả) và tests/proto (chặn lời gọi cầu trong trình duyệt) dùng.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PROTO = path.join(__dirname, '../../../docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype');
const src = fs.readFileSync(path.join(PROTO, 'screens/git.js'), 'utf8');
const SEED = vm.runInNewContext(src.slice(src.indexOf('  const F = '), src.indexOf('  const STATE = {}')) + '\nSEED;');
const PEOPLE = { khoalv: 'Khoa Le Van', congnt: 'Cong Nguyen', thutt: 'Thu Tran', huypq: 'Huy Pham' };
const ME = 'khoalv';
const GROUP = { eduai: 'aehtechx/agentic-development/eduai/eduai-workshop-adlc', cfm: 'classforme' };
const BASE = 'https://gitlab.gia.invalid';

// Trạng thái merge GitLab sao cho luật của trang ra đúng lý do khoá của prototype (draft, conflict, pipeline, approval, thread)
const gop = (m) => (m.draft ? 'draft_status' : m.conflicts ? 'conflict' : ['failed', 'running', 'pending'].includes(m.pipe) ? 'ci_must_pass' : m.by.length < m.need ? 'not_approved' : m.threads ? 'discussions_not_resolved' : 'mergeable');
function row(m, i, now) {
  const state = m.state || 'opened';
  return {
    pid: 100 + i, repo: m.repo, iid: m.iid, tieu_de: m.title, url: `${BASE}/g/${m.repo}/-/merge_requests/${m.iid}`, sha: (0xabc000 + i).toString(16).padEnd(40, '0'),
    nguon: m.src, dich: m.tgt, tac_gia: PEOPLE[m.author], tac_gia_user: m.author, luc: new Date(now - m.upd * 60000).toISOString(), nhap: !!m.draft, xung_dot: !!m.conflicts,
    trang_thai: state, squash: i % 2 === 0, xoa_nhanh: true, thread: m.threads || 0,
    env: m.env ? { bien: m.env, thieu: m.envMissing || [], xong: false } : null,
    pipeline: m.pipe, nguoi_duyet: m.by.map((h) => PEOPLE[h]), nguoi_duyet_user: [...m.by], can: m.need, da_duyet: m.by.includes(ME), duoc: m.author !== ME && !m.by.includes(ME),
    gop: state === 'opened' ? gop({ threads: 0, ...m }) : 'not_open', quyen_gop: true,
    pipeline_id: m.iid === 388 ? null : m.iid * 10, // AC-695: id head pipeline; bff-workshop !388 không có id (null) để test nhánh không gửi pl
  };
}
/** Câu trả lời của GET /git/mr/ds?state=… cho workspace của prototype (eduai mặc định). */
function ds(state = 'opened', ws = 'eduai', now = Date.now()) {
  const all = (SEED[ws] || []).map((m, i) => row(m, i, now));
  return { mr: all.filter((m) => m.trang_thai === state), nhom: GROUP[ws], trang_thai: state, toi: { user: ME, ten: PEOPLE[ME] }, nhom_url: `${BASE}/groups/${GROUP[ws]}/-/merge_requests`, loi_repo: {}, khong_link: [], day: [], luc: '10:00:00' };
}
/** Câu trả lời của GET /git/mr/xem cho một MR mẫu: tệp, người duyệt, chặng build/test/sonar/image như prototype. */
function xem(iid, ws = 'eduai') {
  const i = (SEED[ws] || []).findIndex((m) => m.iid === Number(iid)); const m = SEED[ws][i]; if (!m) return { loi: 'This merge request is not in this project.' };
  const st = ['build', 'test', 'sonar', 'image'].map((s, j) => { const t = m.pipe === 'success' ? 'ok' : m.pipe === 'failed' ? (j === 1 ? 'err' : j < 1 ? 'ok' : '') : m.pipe === 'running' ? (j < 1 ? 'ok' : j === 1 ? 'run' : '') : ''; return { ten: s, tt: t, trang_thai: t, job: 1 }; });
  return { mr: row(m, i, Date.now()), mo_ta: m.desc || '', nguoi_duyet: m.by.map((h) => ({ ten: PEOPLE[h], user: h })), tep: m.files.map((f) => ({ duong: f.path, them: f.add, bot: f.del })), tep_cat: false, chang: st, pipeline_url: '', loi_phan: {} };
}
// Thứ tự repo của prototype (MOCK.services); cầu thật trả theo thứ tự chữ
const REPOS = ['ai-store', 'assignment-practice', 'bff-master-workshop', 'bff-platform-console', 'bff-workshop', 'classroom-session', 'eaw-conversation', 'eaw-notification', 'eaw-payment', 'file-management',
  'identity-workspace', 'learning-insights', 'lesson-authoring', 'organization-seats', 'platform-operations', 'master-workshop-web', 'platform-console', 'workshop-web'];
/** Kế hoạch tag như prototype (MOCK.tag ở SIT, tăng patch), khuôn câu trả lời của POST /tag/ke-hoach. */
function keHoach(dong, ver = '') {
  return { ma: 'ke-hoach-mau', dong: dong.map(({ repo }) => { const i = REPOS.indexOf(repo), b = 3; const t = `v1.${8 + (i % 5)}.${b + (i % 3)}-${(0x7a3f1 + i * 977).toString(16).slice(0, 7)}`;
    return { repo, ref: '', ten: ver || t.split('-')[0].replace(/\d+$/, (d) => +d + 1), sha: t.split('-')[1], canh_bao: [] }; }) };
}
module.exports = { SEED, PEOPLE, ME, GROUP, ds, xem, REPOS, keHoach };

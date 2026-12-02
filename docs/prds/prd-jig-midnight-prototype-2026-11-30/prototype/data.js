// Dữ liệu giả dùng chung. Dữ liệu riêng của từng màn đặt trong screens/<tên>.js.
window.MOCK = {
  workspaces: [
    { id: 'eduai', name: 'EduAI', color: 'var(--ws-1)', project: 'eduai-workshop-adlc', smTag: 'eduai', gitlabGroup: 'aehtechx/agentic-development/eduai/eduai-workshop-adlc', envs: ['SIT', 'PT', 'UAT', 'PREPROD'] },
    { id: 'cfm', name: 'CFM', color: 'var(--ws-2)', project: 'classforme', smTag: 'cfm', gitlabGroup: 'classforme', envs: ['SIT', 'UAT', 'PREPROD', 'PROD'] },
  ],
  // 18 repo thật của eduai-workshop-adlc (nhóm boundaries = backend, experiences = web)
  services: [
    ['ai-store', 'boundaries'], ['assignment-practice', 'boundaries'], ['bff-master-workshop', 'boundaries'], ['bff-platform-console', 'boundaries'],
    ['bff-workshop', 'boundaries'], ['classroom-session', 'boundaries'], ['eaw-conversation', 'boundaries'], ['eaw-notification', 'boundaries'],
    ['eaw-payment', 'boundaries'], ['file-management', 'boundaries'], ['identity-workspace', 'boundaries'], ['learning-insights', 'boundaries'],
    ['lesson-authoring', 'boundaries'], ['organization-seats', 'boundaries'], ['platform-operations', 'boundaries'],
    ['master-workshop-web', 'experiences'], ['platform-console', 'experiences'], ['workshop-web', 'experiences'],
  ].map(([name, group]) => ({ name, group })),
  me: { name: 'Khoa Le Van', handle: 'khoalv', initials: 'KL' },
  people: [
    { name: 'Khoa Le Van', handle: 'khoalv', initials: 'KL' }, { name: 'Cong Nguyen', handle: 'congnt', initials: 'CN' },
    { name: 'Thu Tran', handle: 'thutt', initials: 'TT' }, { name: 'Huy Pham', handle: 'huypq', initials: 'HP' },
  ],
  // Tag theo env: v<major>.<minor>.<patch>-<sha>
  tag(i, env) { const b = { SIT: 3, PT: 2, UAT: 1, PREPROD: 0, PROD: 0 }[env] ?? 0; return `v1.${8 + (i % 5)}.${b + (i % 3)}-${(0x7a3f1 + i * 977).toString(16).slice(0, 7)}`; },
};

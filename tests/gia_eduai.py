#!/usr/bin/env python3
"""gia_eduai.py <ROOT> [--skill <tệp>] [--khong-tep] — dựng thư mục gốc giả theo khuôn Project edu-ai trên máy Phương (cấu trúc đọc ngày 26/11, không có giá trị thật nào):
Project thứ hai mã có gạch (eduai-workshop-adlc), sm_tag khác mã (eduai), doi_chieu False, envs SIT PT UAT PREPROD, 18 repo hai nhóm;
resources/eduai/sit/aws_secrets_sit.json có 15 mục: 14 secret_value là dict, 1 là chuỗi thường; secret_key có '/', phần cuối trùng tên repo,
không có tiền tố aeh-; field tên HOA_SO_, giá trị chuỗi. Env khác không có thư mục. Mọi giá trị là chữ giả.
--skill: ghi thêm skill AWS SM giả (thay aws_sm.py qua CAU_AWS_PY): locate, match, fetch trả đúng 15 mục đó. --khong-tep: chưa có tệp SIT (để Fetch)."""
import json
import os
import sys
from pathlib import Path

GOC = Path(sys.argv[1])
MA, TAG = "eduai-workshop-adlc", "eduai"
BOUND = ["account-svc", "billing-svc", "catalog-svc", "content-svc", "course-svc", "enrol-svc", "grading-svc", "identity-svc", "notify-svc", "report-svc"]
EXP = ["admin-web", "learner-web", "mentor-web", "mobile-bff", "portal-web", "studio-web", "workshop-web", "landing-web"]
REPOS = {r: {"nhom": "boundaries", "jenkins": f"AEH/edu/{{env}}/eduai/boundaries/{r}", "gitlab": f"aehtechx/edu/eduai/boundaries/{r}"} for r in BOUND}
REPOS.update({r: {"nhom": "experiences", "jenkins": f"AEH/edu/{{env}}/eduai/experiences/{r}", "gitlab": f"aehtechx/edu/eduai/experiences/{r}"} for r in EXP})
P = {"ma": MA, "ten": "EduAI Workshop ADLC", "sm_tag": TAG, "envs": ["SIT", "PT", "UAT", "PREPROD"], "doi_chieu": False, "gitlab_nhom": "aehtechx/edu/eduai", "repos": REPOS}
MUC = [{"secret_key": f"edu/sit/{r}", "secret_value": {f"{r.upper().replace('-', '_')}_URL": f"https://{r}.gia.local", "DB_PASSWORD": "gia-mat-khau", "LOG_LEVEL": "INFO"}} for r in (BOUND + EXP)[:14]]
MUC.append({"secret_key": "edu/sit/landing-web", "secret_value": "chuoi-thuong-gia"})
GOC.mkdir(parents=True, exist_ok=True)
(GOC / "du-an.json").write_text(json.dumps({"dang": os.environ.get("GIA_DANG") or MA, "ds": [P], "ghi_de": {}}, indent=1), encoding="utf-8")
d = GOC / "resources" / TAG / "sit"
d.mkdir(parents=True, exist_ok=True)
if "--khong-tep" not in sys.argv:
    f = d / "aws_secrets_sit.json"
    f.write_text(json.dumps(MUC, indent=2), encoding="utf-8")
    f.chmod(0o600)
    print(f)
if "--skill" in sys.argv:
    k = Path(sys.argv[sys.argv.index("--skill") + 1])
    k.write_text(f"""import json, os, sys
MUC = {json.dumps(MUC)}
a = sys.argv[1:]; c = a[0] if a else ""
opt = lambda x: a[a.index(x) + 1] if x in a else ""
if c == "locate":
    print(f"RESULT=FOUND {{opt('--env')}}: gia-{{opt('--env')}}"); sys.exit(0)
if c == "match":
    env = opt("--env"); p = f"plans/{{opt('--project')}}/{{env}}/fetch_plan.json"; os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump({{"env": env, "profile": opt("--profile"), "account": "000000000000", "items": [{{"secret_key": m["secret_key"], "type": "json", "service": m["secret_key"].rsplit("/", 1)[-1], "match": ["leaf==service"], "has_value": True}} for m in MUC]}}, open(p, "w"))
    print("match (gia)"); sys.exit(0)
if c == "fetch":
    drop = set(opt("--exclude").split(",")) if opt("--exclude") else set()
    json.dump([m for m in MUC if m["secret_key"] not in drop], open(opt("--out"), "w")); print("fetch (gia)"); sys.exit(0)
print("JIG_LOI loi 0"); sys.exit(1)
""", encoding="utf-8")

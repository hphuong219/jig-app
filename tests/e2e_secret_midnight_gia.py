#!/usr/bin/env python3
"""e2e_secret_midnight_gia.py <THƯ MỤC> --kho <tệp aws_secrets_*.json> --env SIT [--profile P] [--phut N]
AWS giả cho e2e màn Secrets Midnight (tests/e2e_secret_midnight_wk.sh, tests/e2e_eduai_wk.sh): cầu thử trỏ vào đây qua AWS_CONFIG_FILE, CAU_AWS_SSO_CACHE,
CAU_AWS_BOTO_PY nên KHÔNG đọc ~/.aws của Mac và KHÔNG gọi AWS. Ghi:
  <THƯ MỤC>/config            — một profile SSO (mặc định thu-nonprod, sso-session «thu»), region ap-southeast-1
  <THƯ MỤC>/sso/cache/<sha1>  — token giả còn N phút (mặc định 300; 0 = không có cache, «Not signed in»)
  <THƯ MỤC>/kho.json          — secret của «account» giả: tên → {env, value}, lấy từ tệp khuôn của skill (--kho), env theo --env
  <THƯ MỤC>/boto_gia.py       — thay nguon/aws/sm_boto.py: list in tên, env, tên key (không value); get ghi value vào --out (quyền 600);
                                so (AC-699) giao cho skill giả ở --skill; probe (AC-516, E-S21): profile giả có cache còn hạn → ok, số secret theo env của kho
  <THƯ MỤC>/boto.log          — mỗi lời gọi một dòng (lệnh, tên secret), không value
Mọi value là chữ giả của tệp khuôn."""
import datetime
import hashlib
import json
import sys
from pathlib import Path

a = sys.argv[1:]
opt = lambda k, d="": a[a.index(k) + 1] if k in a else d
D = Path(a[0]); D.mkdir(parents=True, exist_ok=True)
P, ENV, PHUT = opt("--profile", "thu-nonprod"), opt("--env", "SIT").upper(), int(opt("--phut", "300"))
(D / "config").write_text(f"[profile {P}]\nsso_session = thu\nsso_account_id = 000000000000\nsso_role_name = DevOpsEngineer\nregion = ap-southeast-1\n\n"
                          "[sso-session thu]\nsso_start_url = https://thu.invalid/start\nsso_region = ap-southeast-1\n", encoding="utf-8")
c = D / "sso" / "cache"; c.mkdir(parents=True, exist_ok=True)
for f in c.glob("*.json"):
    f.unlink()
if PHUT:
    exp = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=PHUT)
    (c / (hashlib.sha1(b"thu").hexdigest() + ".json")).write_text(json.dumps({"expiresAt": exp.strftime("%Y-%m-%dT%H:%M:%SZ"), "accessToken": "gia"}), encoding="utf-8")
kho = {x["secret_key"]: {"env": ENV, "value": x["secret_value"]} for x in json.loads(Path(opt("--kho")).read_text(encoding="utf-8"))}
(D / "kho.json").write_text(json.dumps(kho, indent=1), encoding="utf-8")
(D / "boto_gia.py").write_text(f'''import json, os, sys, time
KHO = json.load(open({str(D / "kho.json")!r}))
a = sys.argv[1:]; c = a[0] if a else ""
opt = lambda k: a[a.index(k) + 1] if k in a else ""
open({str(D / "boto.log")!r}, "a").write(json.dumps([c, opt("--profile")] + [a[i + 1] for i, x in enumerate(a) if x == "--name"]) + "\\n")
if c == "list":
    envs = [e.upper() for e in opt("--envs").split(",") if e]
    own = [dict(name=n, env=x["env"], svc=n.rsplit("/", 1)[-1], arn="arn:aws:secretsmanager:ap-southeast-1:000000000000:secret:" + n + "-gia", changed=time.time() - 3600,
                keys=sorted(x["value"]) if isinstance(x["value"], dict) else None) for n, x in sorted(KHO.items()) if x["env"] in envs]
    print(json.dumps(dict(own=own, hidden=2)))
elif c == "get":
    names = [a[i + 1] for i, x in enumerate(a) if x == "--name"]
    out = [dict(secret_key=n, secret_value=KHO[n]["value"]) for n in names if n in KHO]
    with open(opt("--out"), "w") as f:
        json.dump(out, f)
    os.chmod(opt("--out"), 0o600)
    print(len(out))
elif c == "so":  # AC-699: dry-run Push — giao nhánh «so» cho skill giả ở --skill (nó ghi plans/upload_plan.json như nhánh upload cũ)
    import runpy
    i = a.index("--skill")
    sys.argv = [a[i + 1], "so", *a[1:i], *a[i + 2:]]
    runpy.run_path(sys.argv[0], run_name="__main__")
elif c == "probe":  # AC-516 (E-S21): dò env mọi profile một lần; profile giả còn phiên → ok kèm số secret theo env của kho, profile khác → sso
    envs = [e for e in opt("--envs").split(",") if e]
    profs = [a[i + 1] for i, x in enumerate(a) if x == "--profile"]
    ok = {P!r} if {bool(PHUT)!r} else ""
    print(json.dumps(dict(p={{q: dict(st="ok", arn="arn:aws:sts::000000000000:assumed-role/AWSReservedSSO_DevOpsEngineer_gia/e2e", account="000000000000",
                                     envs={{e: sum(1 for x in KHO.values() if x["env"].lower() == e) for e in envs}}) if q == ok else
                              dict(st="sso", arn="", account="", envs={{e: 0 for e in envs}}) for q in profs}})))
else:
    sys.exit(1)
''', encoding="utf-8")
print(D)

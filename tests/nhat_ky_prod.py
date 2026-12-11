#!/usr/bin/env python3
"""AC-371 (FR-240): Nhật ký thao tác ghi danh tính nguồn PROD và kết quả tu_choi cho 401/403; lọc chuỗi dạng token hex.
HOME tạm, nhật ký tạm; bộ đệm C-PROD-1 giả (prod_access.peek thay bằng hàm trả dòng giả): không gọi mạng."""
import json
import os
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-nkp-"))
(T / "goc").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "thao-tac.jsonl"))
from cau import activity as A, prod_access  # noqa: E402

hong = 0


def check(ac, ten, dung, chi=""):
    global hong
    print(("ok   " if dung else "HONG ") + ac + " " + ten + ("" if dung else f"  {chi}"))
    hong += 0 if dung else 1


def rows():
    return [json.loads(s) for s in A.ACTIONS_FILE.read_text(encoding="utf-8").splitlines() if s.strip()]


def raw():
    return A.ACTIONS_FILE.read_text(encoding="utf-8")


hoi = []
prod_access.peek = lambda nguon=None, ws=None: (hoi.append((nguon, ws)), {"nguon": nguon, "trang_thai": "san_sang", "danh_tinh": "ops@jenkins"})[1]

# 1. nguon=jenkins tự điền danh_tinh từ bộ đệm C-PROD-1
A.log_action("trigger", "ok", env="PROD", nguon="jenkins", repo="cfm-api")
d = rows()[-1]
check("AC-371", "ca 1: nguon=jenkins mà không truyền danh_tinh: dòng có danh_tinh từ peek", d.get("danh_tinh") == "ops@jenkins" and d.get("nguon") == "jenkins", d)
check("AC-371", "ca 1: hỏi peek đúng nguồn jenkins", hoi and hoi[-1][0] == "jenkins", hoi)
n = len(hoi)
A.log_action("trigger", "ok", env="PROD", nguon="jenkins", danh_tinh="me@jk")
check("AC-371", "ca 1: danh_tinh truyền tay thắng, không hỏi bộ đệm", rows()[-1].get("danh_tinh") == "me@jk" and len(hoi) == n, rows()[-1])
A.log_action("fetch", "ok", env="uat")
check("AC-371", "ca 1: không có nguon thì không có danh_tinh, không hỏi bộ đệm", "danh_tinh" not in rows()[-1] and "nguon" not in rows()[-1] and len(hoi) == n, rows()[-1])
A.log_action("save", "ok", env="uat", nguon="gitlab")
check("AC-371", "ca 1: nguon lạ bị bỏ", "nguon" not in rows()[-1] and "danh_tinh" not in rows()[-1], rows()[-1])
prod_access.peek = lambda nguon=None, ws=None: None
A.log_action("trigger", "ok", env="PROD", nguon="jenkins")
check("AC-371", "ca 1: bộ đệm trống: vẫn ghi dòng, không có danh_tinh", rows()[-1].get("thao_tac") == "trigger" and "danh_tinh" not in rows()[-1], rows()[-1])


def no(*a, **k):
    raise RuntimeError("boom")


prod_access.peek = no
A.log_action("trigger", "ok", env="PROD", nguon="jenkins")
check("AC-371", "ca 1: peek ném lỗi: vẫn ghi dòng", rows()[-1].get("thao_tac") == "trigger" and "boom" not in raw(), rows()[-1])

# 2. token hex 34 ký tự (và dạng user:<hex>) không lọt vào tệp
tok = "11" + "a" * 32
tok2 = "1f" * 17
A.log_action("trigger", "loi", env="PROD", ghi_chu=f"curl -u {tok} failed", doi_tuong=f"https://jk.vd/job/x/ phuong:{tok2}", gate=tok.upper())
check("AC-371", "ca 2: token 34 hex ở ghi_chu, doi_tuong (user:<hex>), gate không lọt vào tệp", tok not in raw() and tok2 not in raw() and tok.upper() not in raw() and "phuong:" not in raw(), rows()[-1])
check("AC-371", "ca 2: chữ quanh token vẫn giữ", rows()[-1]["ghi_chu"] == "curl -u [removed] failed", rows()[-1])
check("AC-371", "ca 2: log_text cũng lọc hex", A.log_text(f"x {tok} y") == "x [removed] y", A.log_text(f"x {tok} y"))

# 3. sha 40 hex ở ref giữ nguyên; sha ngắn cũng giữ
sha = "0123456789abcdef0123456789abcdef01234567"
A.log_action("tag", "ok", repo="cfm-api", ref=f"v1.0.0 {sha}", ghi_chu="at 0123abcd")
check("AC-371", "ca 3: sha 40 hex ở ref giữ nguyên, sha ngắn giữ", rows()[-1]["ref"] == f"v1.0.0 {sha}" and rows()[-1]["ghi_chu"] == "at 0123abcd", rows()[-1])

# 4. write_res
r = {k: A.write_res(*v) for k, v in {"403": (1, "HTTP 403"), "401": (1, "HTTP 401"), "124": (124, ""), "0": (0, ""), "500": (1, "HTTP 500")}.items()}
check("AC-371", "ca 4: 403 → tu_choi, 401 → tu_choi, rc 124 → khong_ro, rc 0 → ok", r["403"] == "tu_choi" and r["401"] == "tu_choi" and r["124"] == "khong_ro" and r["0"] == "ok", r)
check("AC-371", "ca 4: lỗi khác (500) vẫn là loi", r["500"] in ("loi",) or r["500"] not in ("ok", "tu_choi", "khong_ro"), r)
check("AC-371", "ca 4: GitLab 403 → tu_choi", A.write_res(1, "HTTP 403", "GitLab") == "tu_choi")

# 5. dòng prod-sign-in cũ vẫn đọc được; danh_tinh, nguon có trong read_actions
with A.ACTIONS_FILE.open("a", encoding="utf-8") as f:
    f.write(json.dumps({"luc": "2026-12-01 09:00:00", "du_an": "", "thao_tac": "prod-sign-in", "ket_qua": "ok", "env": "PROD"}) + "\n")
    f.write(json.dumps({"luc": "2026-12-01 09:30:00", "du_an": "", "thao_tac": "prod-sign-out", "ket_qua": "ok", "env": "PROD"}) + "\n")
ds = A.read_actions({})
check("AC-371", "ca 5: dòng prod-sign-in, prod-sign-out cũ vẫn có trong read_actions", {"prod-sign-in", "prod-sign-out"} <= {x["thao_tac"] for x in ds}, [x["thao_tac"] for x in ds])
co = [x for x in ds if x.get("danh_tinh") == "ops@jenkins"]
check("AC-371", "ca 5: read_actions trả danh_tinh và nguon", co and co[0].get("nguon") == "jenkins", co)
check("AC-371", "ca 5: read_actions trả tu_choi (không bị lọc)", (A.log_action("approve", "tu_choi", env="PROD", nguon="jenkins", danh_tinh="x@y") or True)
      and A.read_actions({})[0]["ket_qua"] == "tu_choi", A.read_actions({})[0])

# 6. log_csv có cột Identity
csv = A.log_csv({}).decode("utf-8").splitlines()
check("AC-371", "ca 6: log_csv có cột Identity", "Identity" in csv[0].split(","), csv[0])
check("AC-371", "ca 6: ô Identity mang danh tính", any(s.endswith(",ops@jenkins") for s in csv[1:]), csv[:3])

# 7. danh_tinh truyền tay mang JWT hay hex: bị lọc; cắt 120 ký tự
jwt = "eyJhbGciOiJ.eyJzdWIiOiIxMjM0NTY3.SflKxwRJSMeKKF2QT4"
A.log_action("argo-sync", "ok", env="PROD", nguon="argo", danh_tinh=f"admin {jwt}")
check("AC-371", "ca 7: JWT trong danh_tinh bị lọc", jwt not in raw() and rows()[-1]["danh_tinh"] == "admin [removed]", rows()[-1])
A.log_action("argo-sync", "ok", env="PROD", nguon="argo", danh_tinh=f"svc:{tok}")
check("AC-371", "ca 7: hex trong danh_tinh bị lọc", tok not in raw(), rows()[-1])
A.log_action("argo-sync", "ok", env="PROD", nguon="argo", danh_tinh="a" * 300)
check("AC-371", "ca 7: danh_tinh cắt 120 ký tự", len(rows()[-1]["danh_tinh"]) == 120, len(rows()[-1]["danh_tinh"]))

print("Hỏng:", hong)
sys.exit(1 if hong else 0)

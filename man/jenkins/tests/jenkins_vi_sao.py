#!/usr/bin/env python3
"""jenkins_vi_sao.py — FR-181, AC-274: Why failed? ngắn gọn. Phân loại sáu nguyên nhân (Sonar LCOV, Sonar Quality Gate, Helm, unit test, Trivy, lỗi build)
từ stage hỏng và đuôi log; dòng nguyên nhân, gạch đầu dòng, log trích có dòng lỗi đánh dấu; nút sửa theo stage; log không khớp loại nào thì dòng ERROR cuối.
Log mẫu theo khuôn log Jenkins thật (đã che tên, đường). Không mạng.

    python3 man/jenkins/tests/jenkins_vi_sao.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import moi_truong as M  # noqa: E402  (đường của gốc mã)

from man.jenkins.cau import vi_sao as V  # noqa: E402

check = M.check

LCOV = """[Pipeline] { (SonarQube)
[Pipeline] sonarScan
INFO: Sensor JavaScript/TypeScript LCOV Coverage [javascript]
ERROR: sonarScan: expected a non-empty readable LCOV report at coverage/lcov.info
[Pipeline] }
ERROR: script returned exit code 1
Finished: FAILURE""".splitlines()
QG = """[Pipeline] { (SonarQube)
INFO: ANALYSIS SUCCESSFUL, you can find the results at: https://sonar.example/dashboard?id=svc
[Pipeline] waitForQualityGate
Checking status of SonarQube task 'AYx' on server 'sonar'
SonarQube task 'AYx' status is 'SUCCESS'
SonarQube task 'AYx' completed. Quality gate is 'ERROR'
ERROR: QUALITY GATE STATUS: FAILED — new_coverage 61.4 < 80
Quality Gate failed: ERROR
ERROR: script returned exit code 1
Finished: FAILURE""".splitlines()
HELM = """+ helm upgrade --install order-svc charts/order-svc -n pay-uat --set image.tag=rc-1.2.0 --wait --timeout 5m
Release "order-svc" has been upgraded. Waiting for resources...
Error: UPGRADE FAILED: timed out waiting for the condition
  Warning  Failed  kubelet  Failed to pull image "registry/order-svc:rc-1.2.0": rpc error: ImagePullBackOff
ERROR: script returned exit code 1
Finished: FAILURE""".splitlines()
TEST = """> jest --ci --coverage
 PASS  src/room/room.service.spec.ts
 FAIL  src/session/session.controller.spec.ts
  ● SessionController › rejects expired token
Tests:       3 failed, 214 passed, 217 total
ERROR: script returned exit code 1
Finished: FAILURE""".splitlines()
TRIVY = """+ trivy image --severity HIGH,CRITICAL order-svc:abcdef01
Total: 2 (HIGH: 2, CRITICAL: 0)
│ openssl │ CVE-2026-31337 │ HIGH │ 3.0.13 │ 3.0.15 │
ERROR: script returned exit code 1
Finished: FAILURE""".splitlines()
TS = """> nest build
src/app.module.ts:42:24 - error TS2307: Cannot find module '@x/contracts' or its corresponding type declarations.
Found 1 error.
ERROR: script returned exit code 2
Finished: FAILURE""".splitlines()
OTHER = """+ ./deploy-check.sh
checking config
ERROR: config key FEATURE_X missing for env uat
ERROR: script returned exit code 3
Finished: FAILURE""".splitlines()

w = V.explain("SonarQube", LCOV)
check("AC-274", "Sonar LCOV: loại lcov, nguyên nhân đúng câu của prototype, nút Replay", w["loai"] == "lcov" and w["nguyen_nhan"] == "sonarScan: expected a non-empty readable LCOV report" and w["sua"] == "replay", w)
w = V.explain("Security Scans", QG)
check("AC-274", "Quality Gate trong stage cha Security Scans (pipeline Node): loại sonar, Replay; gạch đầu dòng có điều kiện hỏng",
      w["loai"] == "sonar" and w["nguyen_nhan"] == "SonarQube Quality Gate failed" and w["sua"] == "replay" and any("new_coverage 61.4 < 80" in b for b in w["gach"]), w)
w = V.explain("Helm Deploy", HELM)
check("AC-274", "Helm: timed out → «helm upgrade timed out: pods not ready», gạch có ImagePullBackOff, nút Retrigger Helm",
      w["loai"] == "helm" and w["nguyen_nhan"] == "helm upgrade timed out: pods not ready" and any("ImagePullBackOff" in b for b in w["gach"]) and w["sua"] == "helm", w)
w = V.explain("Unit Test", TEST)
check("AC-274", "unit test: «3 unit tests failed», nút Rebuild", w["loai"] == "test" and w["nguyen_nhan"] == "3 unit tests failed" and w["sua"] == "rebuild", w)
w = V.explain("Security Scans", TRIVY)
check("AC-274", "Trivy trong Security Scans: loại scan (không Replay), «Trivy found 2 HIGH vulnerabilities», Rebuild",
      w["loai"] == "scan" and w["nguyen_nhan"] == "Trivy found 2 HIGH vulnerabilities" and w["sua"] == "rebuild", w)
w = V.explain("Build", TS)
check("AC-274", "lỗi build TypeScript: «TypeScript compile error», gạch có dòng TS2307", w["loai"] == "build" and w["nguyen_nhan"] == "TypeScript compile error" and any("TS2307" in b for b in w["gach"]), w)
w = V.explain("Config Check", OTHER)
check("AC-274", "log không khớp loại nào: dòng nguyên nhân là dòng ERROR cuối có nghĩa (bỏ «script returned exit code»)",
      w["loai"] == "build" and w["nguyen_nhan"] == "config key FEATURE_X missing for env uat" and w["sua"] == "rebuild", w)
d = V.explain("SonarQube", QG)["dong"]
check("AC-274", "log trích ≤ 8 dòng, dòng lỗi đánh dấu, dòng thường không", 0 < len(d) <= 8 and any(x["loi"] for x in d) and any(not x["loi"] for x in d) and all(len(x["chu"]) <= 400 for x in d), d)
w = V.explain("Helm Deploy", [])
check("AC-274", "log rỗng (không đọc được): nguyên nhân rỗng, không đoán; vẫn theo stage (Retrigger Helm)", w["nguyen_nhan"] == "" and w["sua"] == "helm" and w["dong"] == [], w)
w = V.explain("Deploy to UAT", ["ERROR: Kubernetes API unreachable", "Finished: FAILURE"])
check("FR-181", "stage tên Deploy (không phải Helm Deploy) mà hỏng: nút Retrigger Helm chỉ khi tên có helm/deploy và loại helm",
      w["loai"] == "helm" and V.fix_of("helm", "Deploy to UAT") == "helm" and V.fix_of("build", "Deploy") == "rebuild", w)
w = V.explain("Build", LCOV)
check("FR-182", "log có câu LCOV nhưng stage hỏng là Build (không phải Sonar): không Replay (bỏ Sonar không giúp), Rebuild", w["loai"] != "lcov" and w["sua"] == "rebuild", w)
w = V.explain("", LCOV)
check("FR-181", "không biết stage hỏng (wfapi không đọc được): theo log, LCOV là lcov", w["loai"] == "lcov", w)
check("FR-181", "dòng dài bị cắt 400 ký tự", len(V.explain("Build", ["ERROR: " + "x" * 900])["dong"][0]["chu"]) == 400)
M.ket()

"""Why failed? ngắn gọn (FR-181, AC-274): đọc đuôi log của build hỏng và stage hỏng, ra một loại nguyên nhân, một dòng nguyên nhân, vài gạch đầu dòng,
vài dòng log trích (dòng lỗi đánh dấu). Không gọi mạng: log do nguon/jenkins/wf.details đọc.

Loại (khoá như prototype screens/jenkins.js WHY): lcov, sonar (Quality Gate), helm, test, scan (Trivy), build. Không khớp loại nào thì dòng nguyên nhân
là dòng ERROR cuối cùng (loại build). Nút sửa theo stage hỏng: SonarQube → Replay (bỏ Security Scans hay SonarQube), Helm Deploy → Retrigger Helm,
khác → Rebuild; loại lcov, sonar cho phép Replay (FR-182)."""

from __future__ import annotations

import re

LCOV = re.compile(r"sonarScan: expected a non-empty readable LCOV report", re.I)
QG = re.compile(r"Quality Gate failed|QUALITY GATE STATUS:\s*FAILED|Quality gate status:\s*ERROR", re.I)
HELM_LOG = re.compile(r"UPGRADE FAILED|timed out waiting for the condition|ImagePullBackOff|ErrImagePull|helm upgrade", re.I)
TESTS = re.compile(r"Tests?:\s+(\d+) failed", re.I)
TRIVY = re.compile(r"Total: (\d+) \(HIGH: (\d+), CRITICAL: (\d+)\)", re.I)
TS = re.compile(r"error TS\d+", re.I)
ERROR = re.compile(r"\bERROR\b|\berror:|\berror TS\d+|FAILED|FAILURE|Caused by|Exception|Traceback|fatal:|exit code [1-9]|returned exit code|npm ERR!|✕|●")
NOISE = re.compile(r"^\s*(\[Pipeline\]|Finished: |ERROR: script returned exit code)")
SONAR_STAGE = re.compile(r"sonar", re.I)
SCAN_STAGE = re.compile(r"security|scan|trivy", re.I)
HELM_STAGE = re.compile(r"helm|deploy", re.I)
TEST_STAGE = re.compile(r"test", re.I)
EXCERPT = 8
BULLETS = 3


def kind_of(stage: str, log: list[str]) -> str:
    """Loại nguyên nhân theo stage hỏng và log. Sonar chạy song song trong Security Scans (pipeline Node) nên stage đó phải xem log."""
    text = "\n".join(log)
    if SONAR_STAGE.search(stage) or (SCAN_STAGE.search(stage) and (LCOV.search(text) or QG.search(text))):
        return "lcov" if LCOV.search(text) else "sonar"
    if HELM_STAGE.search(stage):
        return "helm"
    if SCAN_STAGE.search(stage):
        return "scan"
    if TEST_STAGE.search(stage) or TESTS.search(text):
        return "test"
    if not stage.strip() and LCOV.search(text):  # chỉ khi không biết stage hỏng: stage khác Sonar thì Replay bỏ Sonar không giúp được (FR-182)
        return "lcov"
    if not stage.strip() and QG.search(text):
        return "sonar"
    return "build"


def fix_of(kind: str, stage: str) -> str:
    """Nút sửa trên hàng hỏng: replay (Sonar), helm (Helm Deploy), rebuild (khác). Theo stage hỏng như prototype actions()."""
    if kind in ("lcov", "sonar"):
        return "replay"
    if kind == "helm" and HELM_STAGE.search(stage):
        return "helm"
    return "rebuild"


def _last(pat: re.Pattern, log: list[str]) -> str:
    return next((ln for ln in reversed(log) if pat.search(ln)), "")


def _clean(s: str) -> str:
    s = re.sub(r"^\s*(\d{4}-\d\d-\d\d[T ][\d:.]+Z?\s+|\[\d\d:\d\d:\d\d\]\s+)", "", s)  # dấu giờ đầu dòng
    s = re.sub(r"^\s*[!+]\s*", "", s)
    return re.sub(r"^(ERROR|Error|error)\s*:\s*", "", s).strip()[:240]  # «ERROR: x» → «x»: dòng nguyên nhân là câu, như prototype


def explain(stage: str, log: list[str]) -> dict:
    """{"loai", "nguyen_nhan", "gach": [...], "dong": [{"chu", "loi"}], "sua"}. Log rỗng thì nguyên nhân rỗng (trang nói không đọc được log)."""
    log = [str(x) for x in log or []]
    kind = kind_of(stage or "", log)
    errs = [ln for ln in log if ERROR.search(ln) and not NOISE.search(ln)]
    cause = ""
    if kind == "lcov":
        cause = "sonarScan: expected a non-empty readable LCOV report"
    elif kind == "sonar":
        cause = "SonarQube Quality Gate failed"
    elif kind == "helm":
        cause = "helm upgrade timed out: pods not ready" if re.search(r"timed out", "\n".join(log), re.I) else _clean(_last(HELM_LOG, log) or (errs[-1] if errs else ""))
    elif kind == "test":
        m = None
        for ln in reversed(log):
            m = TESTS.search(ln)
            if m:
                break
        cause = f"{m.group(1)} unit test{'s' if m.group(1) != '1' else ''} failed" if m else _clean(errs[-1] if errs else "")
    elif kind == "scan":
        m = None
        for ln in reversed(log):
            m = TRIVY.search(ln)
            if m:
                break
        cause = f"Trivy found {m.group(2)} HIGH vulnerabilit{'ies' if m.group(2) != '1' else 'y'}" if m and m.group(2) != "0" else _clean(errs[-1] if errs else "")
    else:
        cause = "TypeScript compile error" if any(TS.search(ln) for ln in log) else _clean(errs[-1] if errs else "")
    seen, bullets = {cause}, []
    for ln in reversed(errs):  # vài dòng lỗi khác, mới nhất trước, bỏ trùng
        c = _clean(ln)
        if c and c not in seen and not c.lower().startswith(("finished:", "error: script returned")):
            seen.add(c)
            bullets.append(c)
        if len(bullets) >= BULLETS:
            break
    bullets.reverse()
    tail = log[-EXCERPT * 4:]
    idx = [i for i, ln in enumerate(tail) if ERROR.search(ln)]
    lo = max(0, (idx[0] if idx else len(tail)) - 2)
    lines = tail[lo:lo + EXCERPT] if idx else tail[-EXCERPT:]
    return {"loai": kind, "nguyen_nhan": cause, "gach": bullets, "dong": [{"chu": ln[:400], "loi": bool(ERROR.search(ln))} for ln in lines],
            "sua": fix_of(kind, stage or "")}

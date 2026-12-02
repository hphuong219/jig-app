#!/usr/bin/env python3
"""routes_bc.py — route thật trong code so với sổ hợp đồng BACKWARD-COMPATIBILITY-CHECKLIST §1a.

Sổ BC là surface đóng băng hướng ra ngoài. Vòng 4: sổ ghi `POST /webhook/sns/:channel_id`, code là
`/webhooks/sns/...` (D12); §1a dừng ở vòng 2 trong khi §3 tick "đã thêm 20 endpoint" (D14).

Đọc code: `X.GET("/path"` với prefix từ `X := e.Group("/prefix", ...)`; root field GraphQL từ schema.graphqls.
Đọc sổ: hàng trong §1a, token trong backtick: `METHOD /path`, `/path` kế thừa METHOD trước đó trong cùng hàng.

vd: sổ có `POST /webhook/sns/:channel_id`, code có `POST /webhooks/sns/:channel_id` → 2 vi phạm (sổ-thiếu-code, code-thiếu-sổ)
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import Finding, go_files, modules, read, rel, run  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import overview as ov  # noqa: E402

GROUP = re.compile(r"(\w+)\s*:=\s*(\w+)\.Group\(\s*\"([^\"]*)\"")
ROUTE = re.compile(r"\b(\w+)\.(GET|POST|PUT|PATCH|DELETE)\(\s*\"([^\"]+)\"")
BT = re.compile(r"`([^`]+)`")
METHOD_PATH = re.compile(r"^(GET|POST|PUT|PATCH|DELETE)\s+(/\S*)$")
PARAM = re.compile(r":\w+")


def norm(path: str) -> str:
    p = re.sub(r"/{2,}", "/", path)
    return PARAM.sub(":p", p.rstrip("/") or "/")


def code_routes(root: Path) -> dict[str, tuple[str, int]]:
    """Route trong mã, DÙNG LẠI bộ quét của `overview.py`.

    Trước đây hai bộ quét chạy song song và lệch nhau: `overview` nối được tiền tố `Group`, bản ở đây
    thì không, nên mỗi route khai gián tiếp (`h.dangKyNoiBo(e.Group("/internal", …))`) sinh HAI phát
    hiện sai — vừa «sổ khai mà code không có» cho `/internal/x`, vừa «code có mà sổ không khai» cho
    `/x`. Một nguồn sự thật cho «route trong mã» là điều kiện để con số này dùng được.
    """
    out: dict[str, tuple[str, int]] = {}
    for r in ov.scan_routes(root):
        f, _, ln = r["file"].rpartition(":")
        key = f"{r['method']} {norm(r['path'])}"
        out.setdefault(key, (f, int(ln) if ln.isdigit() else 1))
    return out


def graphql_roots(root: Path) -> dict[str, tuple[str, int]]:
    out: dict[str, tuple[str, int]] = {}
    for schema in root.glob("srcroot/**/schema.graphqls"):
        lines = read(schema).splitlines()
        block = None
        paren = 0  # đang trong danh sách tham số nhiều dòng của một field
        for i, l in enumerate(lines):
            m = re.match(r"^\s*type\s+(Query|Mutation)\s*\{", l)
            if m:
                block, paren = m.group(1), 0
                continue
            if block and l.strip() == "}":
                block = None
                continue
            if not block or l.strip().startswith("#"):
                continue
            if paren > 0:
                paren += l.count("(") - l.count(")")
                continue
            fm = re.match(r"^\s*(\w+)\s*[(:]", l)
            if fm:
                out.setdefault(f"GQL {block}.{fm.group(1)}", (rel(root, schema), i + 1))
            paren += l.count("(") - l.count(")")
    return out


def bc_routes(root: Path, bc_path: str) -> tuple[dict[str, tuple[str, int]], set[str], list[Finding]]:
    bc = root / bc_path
    routes: dict[str, tuple[str, int]] = {}
    gql: set[str] = set()
    notes: list[Finding] = []
    if not bc.exists():
        return routes, gql, [Finding(bc_path, 1, "không có sổ BC để đối chiếu")]
    lines = read(bc).splitlines()
    in_1a = False
    for i, l in enumerate(lines):
        if re.match(r"^###\s*1a\b", l):
            in_1a = True
            continue
        if in_1a and re.match(r"^###\s*1b\b", l):
            break
        if not in_1a or not l.startswith("|"):
            continue
        is_gql = "GraphQL" in l
        last_method = None
        for tok in BT.findall(l):
            tok = tok.strip()
            m = METHOD_PATH.match(tok)
            if m:
                last_method = m.group(1)
                routes.setdefault(f"{m.group(1)} {norm(m.group(2))}", (bc_path, i + 1))
            elif tok.startswith("/") and last_method:
                routes.setdefault(f"{last_method} {norm(tok)}", (bc_path, i + 1))
            elif "…" in tok or "..." in tok:
                notes.append(Finding(bc_path, i + 1, f"sổ ghi đường tắt `{tok}`, máy không phân giải được"))
            elif is_gql and re.fullmatch(r"\w+", tok):
                gql.add(tok)
    return routes, gql, notes


def check(root: Path, args) -> list[Finding]:
    code = code_routes(root)
    roots = graphql_roots(root)
    bc, bc_gql, notes = bc_routes(root, args.bc)
    out = list(notes)
    if not bc and not bc_gql:
        return out
    for key, (p, ln) in sorted(code.items()):
        if key not in bc and not key.endswith("/healthz") and not key.endswith("/graphql"):
            out.append(Finding(p, ln, f"code có `{key}` nhưng sổ BC §1a không khai"))
    for key, (p, ln) in sorted(bc.items()):
        if key not in code:
            out.append(Finding(p, ln, f"sổ BC khai `{key}` nhưng code không có route này"))
    for key, (p, ln) in sorted(roots.items()):
        name = key.split(".")[-1]
        if name not in bc_gql and name not in ("me",):
            out.append(Finding(p, ln, f"GraphQL root field `{name}` không có trong sổ BC §1a"))
    return out


def extra(ap):
    ap.add_argument("--bc", default="context/BACKWARD-COMPATIBILITY-CHECKLIST.md")


if __name__ == "__main__":
    run(check, {"id": "FIT-routes", "title": "route code so với sổ BC §1a",
                "fix": "§1a phải có dòng cho mọi route của vòng, và tên đường dẫn phải khớp code"}, extra)

"""Mã nguồn của cầu cho các kiểm đọc chữ (ADR-2): vỏ devops_cau.py, các module theo cau.MODULES (lõi cau/, màn man/<màn>/cau, nguồn nguon/) và trang.
FR-215: trang của bốn Công cụ và Secret ở man/<màn>/trang/, phần chung ở ui/ (chung.js, cong-cu.js, cong-cu.css); màn SSH ở man/ssh/trang/.

Trước khi tách, các kiểm này đọc một tệp devops_cau.py. Chuỗi ghép giữ đúng thứ tự của tệp đó: mã Python theo
cau.MODULES, trang ở chỗ module pages (chuỗi trang nằm trước Handler), rồi server (Handler) và main (khối __main__).
"""
import ast
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent
TRANG = ("ui/chung.js", "ui/cong-cu.js", "man/cho/trang/cho.html", "man/cho/trang/cho.js", "man/jenkins/trang/jenkins.html", "ui/cong-cu.css", "man/jenkins/trang/jenkins.js",
         "man/git/trang/git.html", "man/git/trang/git.js", "man/argo/trang/argo.html", "man/argo/trang/argo.js", "man/secret/trang/sm.html", "man/secret/trang/sm.css",
         "man/secret/trang/sm.js")  # thứ tự như cau/trang/ của 1.22; Secrets 1.22 (secret.*) gỡ ở AC-392, nay là màn Midnight sm.*


def modules(root: Path = GOC) -> list[str]:
    cay = ast.parse((root / "cau" / "__init__.py").read_text(encoding="utf-8"))
    return next(ast.literal_eval(n.value) for n in cay.body if isinstance(n, ast.Assign) and n.targets[0].id == "MODULES")


def bridge_files(root: Path = GOC) -> list[Path]:
    ra = [root / "devops_cau.py", root / "cau" / "__init__.py", root / "man" / "ssh" / "cau" / "__init__.py"]
    for m in modules(root):
        rel = m.replace(".", "/") if m.split(".", 1)[0] in ("man", "nguon") else "cau/" + m.replace(".", "/")
        ra.append(root / (rel + ".py") if (root / (rel + ".py")).is_file() else root / rel / "__init__.py")
        if m == "pages":
            ra += [root / t for t in TRANG]
    return [p for p in ra if p.is_file()]


def ssh_js(root: Path = GOC) -> str:
    """JS màn SSH (FR-72, ADR-5): các module ở man/ssh/trang/js/ nối theo js/THU_TU, đúng chuỗi cầu chèn vào __SSH_JS__."""
    d = root / "man" / "ssh" / "trang" / "js"
    return "".join((d / t.strip()).read_text(encoding="utf-8") for t in (d / "THU_TU").read_text(encoding="utf-8").splitlines() if t.strip())


def ssh_files(root: Path = GOC) -> list[str]:
    """Tệp của màn SSH, tương đối với root: man/ssh/trang/ssh.html, ssh.css và các module js/*.js theo THU_TU."""
    d = root / "man" / "ssh" / "trang" / "js"
    return ["man/ssh/trang/ssh.html", "man/ssh/trang/ssh.css", *(f"man/ssh/trang/js/{t.strip()}" for t in (d / "THU_TU").read_text(encoding="utf-8").splitlines() if t.strip())]


def bridge_source(root: Path = GOC) -> str:
    return "".join(p.read_text(encoding="utf-8") for p in bridge_files(root))


def nen_ma(s: str) -> str:
    """Mã gọn để so không phụ thuộc định dạng (Biome, FR-72): bỏ khoảng trắng, dấu ; và dấu phẩy cuối trước ) ] }."""
    import re
    return re.sub(r",(?=[)\]}])", "", re.sub(r"[\s;]+", "", s))


def co_ma(nguon: str, doan: str) -> bool:
    """nguon có đoạn mã doan, bỏ qua khác biệt định dạng (cùng quy tắc với coMa của nguon_cau.cjs)."""
    return nen_ma(doan) in nen_ma(nguon)

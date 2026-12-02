#!/usr/bin/env python3
"""quet_kha_nang.py — Compare with code làm được tới đâu cho một repo, chỉ từ vài tệp đọc được (đề xuất 26/11, docs/prds/prd-jig-compare-project-khac-2026-11-26).

Dùng lúc thêm Project: cùng lượt dò job Jenkins, mỗi repo đọc tệp dấu ngôn ngữ, tệp mẫu env và một ít tệp mã, rồi ra một mức:
  co_the        bộ đọc của Jig đọc được tên, bắt buộc, mặc định (Go theo khuôn ClassForMe, Node chạy ở server)
  mot_phan      chỉ đọc được tên biến, hay mã đọc chủ yếu bằng tên ráp lúc chạy (web build-time, Go ngoài khuôn ClassForMe)
  chua_ho_tro   ngôn ngữ Jig chưa có bộ đọc, hay không thấy chỗ nào mã đọc biến môi trường
  chua_danh_gia repo trống, không đọc được, hết giờ trước khi kịp thấy gì
Kèm bằng chứng (tệp:dòng hay lý do). Chỉ đọc, không chạy gì của repo, không lưu mã, không ghi gì ra đĩa.
Không bao giờ ghi value: tệp mẫu env chỉ lấy tên biến.

Nguồn là trừu tượng: `ThuMuc` đọc thư mục cục bộ (test, đo), bản GitLab (cây và tệp thô qua API) cắm vào sau với cùng hai hàm.

    python3 quet_kha_nang.py <thư mục repo> [...]      in bảng, mỗi repo một dòng
    python3 quet_kha_nang.py --json <thư mục repo> [...]
"""
from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path, PurePosixPath

PHIEN_BAN = 1
LUONG = 12  # repo quét song song; mỗi repo vẫn đọc tuần tự nên GitLab nhận nhiều nhất 12 yêu cầu cùng lúc
# Mỗi tệp đọc là một yêu cầu GitLab: 30 tệp, 768 KB mỗi repo; đủ 15 tên cố định thì thôi đọc mã (đã biết đủ để xếp mức).
GIOI_HAN = {"tep_liet_ke": 3000, "tep_doc": 30, "byte_tep": 64 * 1024, "byte_repo": 768 * 1024, "giay": 8.0, "du_ten": 15}
BO = {".git", "node_modules", "dist", "build", ".next", "coverage", "vendor", "testdata", "__pycache__", ".venv", "venv", "target"}
MA = {".go": "go", ".ts": "node", ".tsx": "node", ".js": "node", ".mjs": "node", ".cjs": "node", ".py": "python", ".java": "java", ".kt": "java",
      ".dart": "dart", ".rb": "ruby", ".php": "php", ".cs": "dotnet", ".rs": "rust"}
DAU = {"go.mod": "go", "package.json": "node", "pyproject.toml": "python", "requirements.txt": "python", "setup.py": "python", "pom.xml": "java",
       "build.gradle": "java", "build.gradle.kts": "java", "pubspec.yaml": "dart", "Gemfile": "ruby", "composer.json": "php", "Cargo.toml": "rust"}
KHUNG_NODE = ("@nestjs/core", "@nestjs/config", "express", "fastify", "koa", "next", "vite", "react-scripts", "expo", "react-native",
              "zod", "joi", "envalid", "convict", "env-var", "dotenv")
WEB_TRINH_DUYET = ("vite", "react-scripts", "expo", "react-native")  # chỉ biến build-time: không có tiến trình server đọc env lúc chạy
KHUNG_GO = ("github.com/spf13/viper", "github.com/kelseyhightower/envconfig", "github.com/caarlos0/env", "github.com/joho/godotenv")
TEN = r"[A-Z][A-Z0-9_]{2,}"
# Mẫu đọc env theo ngôn ngữ: (tên mẫu, regex, nhóm chứa tên biến hay None khi tên không phải chuỗi cố định)
MAU = {
    "go": [("os.Getenv", rf'\b(?:os\.)?(?:Getenv|LookupEnv)\(\s*"({TEN})"', 1),
           ("hàm đọc env tự viết", rf'\b\w*[Ee]nv\w*\(\s*(?:[\w.]+\s*,\s*)?"({TEN})"', 1),
           ("struct tag env", rf'`[^`]*\benv:"({TEN})', 1)],
    "node": [("process.env", rf"process\.env\.({TEN})\b", 1),
             ("process.env['X']", rf"""process\.env\[\s*['"]({TEN})['"]\s*\]""", 1),
             ("ConfigService.get", rf"""\.get(?:OrThrow)?(?:<[^>()]*>)?\(\s*['"]({TEN})['"]""", 1),
             ("import.meta.env", rf"import\.meta\.env\.({TEN})\b", 1),
             ("const {{…}} = process.env", r"\}\s*=\s*process\.env\b", None),
             ("tên ráp lúc chạy", r"""process\.env\[\s*[a-z]\w*\s*\]|\.get(?:OrThrow)?(?:<[^>()]*>)?\(\s*[a-z]\w*\s*[,)]""", None)],
    "python": [("os.environ", rf"""os\.(?:environ(?:\.get)?\(?\[?|getenv\()\s*['"]({TEN})['"]""", 1),
               ("pydantic BaseSettings", r"\bBaseSettings\b", None)],
}
MAU_ENV = re.compile(r"(^|/)(\.env(\.[\w-]+)?\.(example|sample|template|dist)|\.env\.(example|sample|template)|env\.example|values[\w.-]*\.ya?ml)$", re.I)
K8S = re.compile(r"(^|/)(k8s|kubernetes|deploy|deployment|manifests?|charts?|helm)/.+\.ya?ml$", re.I)
# Tệp đọc trước: tên gợi ý cấu hình, rồi thư mục hay chứa chỗ đọc env (lib/, infrastructure/…), rồi tệp nông
UU_TIEN = re.compile(r"(config|env|setting|main|app\.module|bootstrap|server|index)", re.I)
UU_TIEN_THU_MUC = re.compile(r"(^|/)(config|configs|env|settings|lib|libs|infra|infrastructure|core|bootstrap|cmd|internal|server|api|client)/", re.I)


class NguonLoi(Exception):
    """Nguồn không đọc được (mạng, quyền, hết hạn): repo đó ghi «chưa đánh giá được», không chặn việc thêm Project."""


class ThuMuc:
    """Nguồn là thư mục cục bộ. `gan` ghép thêm thư mục vào một đường trong repo: dựng lại repo tách của ClassForMe (service + shared/) từ bản monorepo."""

    def __init__(self, goc: Path, gan: dict | None = None):
        self.cac = [(PurePosixPath(""), Path(goc))] + [(PurePosixPath(k), Path(v)) for k, v in (gan or {}).items()]

    def liet_ke(self, toi_da: int) -> tuple[list[tuple[str, int]], bool]:
        ra = []
        for tien_to, goc in self.cac:
            if not goc.is_dir():
                raise NguonLoi(f"{goc} is not a folder")
            for f in sorted(goc.rglob("*")):
                rel = f.relative_to(goc)
                if any(p in BO for p in rel.parts) or not f.is_file():
                    continue
                ra.append((str(tien_to / rel.as_posix()) if str(tien_to) != "." else rel.as_posix(), f.stat().st_size))
                if len(ra) >= toi_da:
                    return ra, True
        return ra, False

    def doc(self, duong: str, toi_da: int) -> bytes:
        for tien_to, goc in reversed(self.cac):
            if str(tien_to) == "." or duong.startswith(str(tien_to) + "/"):
                rel = duong if str(tien_to) == "." else duong[len(str(tien_to)) + 1:]
                f = goc / rel
                if f.is_file():
                    with open(f, "rb") as h:
                        return h.read(toi_da)
        raise NguonLoi(f"cannot read {duong}")


class GitLab:
    """FR-141: nguồn là repo GitLab, chỉ đọc qua API bằng token sẵn có của người dùng (skill jenkins giữ token trong tiến trình).
    `api(đường)` trả JSON, `tho(đường)` trả bytes; cả hai ném lỗi có `.code` (HTTP) hay OSError. Nhánh mặc định của repo; repo chưa có commit là repo trống."""

    def __init__(self, api, tho, duong: str, enc):
        self.api, self.tho, self.enc = api, tho, enc
        self.id, self.ref = enc(duong), None

    def _goi(self, f, *a):
        try:
            return f(*a)
        except Exception as e:  # noqa: BLE001  lỗi mạng, quyền, hết hạn: repo đó «chưa đánh giá được»
            raise NguonLoi(f"GitLab {getattr(e, 'code', '') or type(e).__name__}") from None

    def liet_ke(self, toi_da: int) -> tuple[list[tuple[str, int]], bool]:
        p = self._goi(self.api, f"projects/{self.id}") or {}
        self.ref = p.get("default_branch")
        if not self.ref or p.get("empty_repo"):
            return [], False
        ra, trang = [], 1
        while True:
            ds = self._goi(self.api, f"projects/{self.id}/repository/tree?recursive=true&per_page=100&page={trang}&ref={self.enc(self.ref)}") or []
            for x in ds:
                if x.get("type") == "blob" and not any(c in BO for c in x["path"].split("/")):
                    ra.append((x["path"], 0))
                    if len(ra) >= toi_da:
                        return ra, True
            if len(ds) < 100:
                return ra, False
            trang += 1

    def doc(self, duong: str, toi_da: int) -> bytes:
        return self._goi(self.tho, f"projects/{self.id}/repository/files/{self.enc(duong)}/raw?ref={self.enc(self.ref or 'HEAD')}")[:toi_da]


def _ten_env(chu: str) -> list[str]:
    """Tên biến trong tệp mẫu env (KEY=…) hay manifest k8s/Helm (`- name: KEY`, `KEY: …` dưới env). Chỉ tên."""
    ten = re.findall(rf"^\s*(?:export\s+)?({TEN})\s*=", chu, re.M)
    ten += re.findall(rf"^\s*-\s*name:\s*['\"]?({TEN})['\"]?\s*$", chu, re.M)
    return list(dict.fromkeys(ten))


def _dong(chu: str, vi_tri: int) -> int:
    return chu.count("\n", 0, vi_tri) + 1


def quet(nguon, repo: str, gioi_han: dict | None = None, dong_ho=time.monotonic) -> dict:
    """Một repo → mức và bằng chứng. Không ném lỗi: lỗi của nguồn thành «chua_danh_gia»."""
    g = {**GIOI_HAN, **(gioi_han or {})}
    bat_dau, ra = dong_ho(), {"phien_ban": PHIEN_BAN, "repo": repo, "muc": "chua_danh_gia", "ngon_ngu": "", "khung": [], "khuon_goi_y": "",
                              "mau_env": {}, "mau_doc": {}, "bien_thay": 0, "bang_chung": [], "ly_do": "", "da_doc": {"tep": 0, "byte": 0, "cat": False}}
    try:
        tep, cat = nguon.liet_ke(g["tep_liet_ke"])
    except NguonLoi as e:
        return {**ra, "ly_do": f"Could not read the repo: {e}"}
    ra["da_doc"]["cat"] = cat
    du_byte = [g["byte_repo"]]

    def doc(duong: str) -> str | None:
        if ra["da_doc"]["tep"] >= g["tep_doc"] or du_byte[0] <= 0 or dong_ho() - bat_dau > g["giay"]:
            ra["da_doc"]["cat"] = True
            return None
        try:
            b = nguon.doc(duong, min(g["byte_tep"], du_byte[0]))
        except NguonLoi:
            return None
        ra["da_doc"]["tep"] += 1
        ra["da_doc"]["byte"] += len(b)
        du_byte[0] -= len(b)
        return b.decode("utf-8", "replace")

    ma = [(d, MA[PurePosixPath(d).suffix]) for d, _ in tep if PurePosixPath(d).suffix in MA and not re.search(r"(\.|_)(spec|test)\.|(^|/)(tests?|e2e|__tests__)/", d)]
    if not ma:
        return {**ra, "ly_do": "Empty repo: no source files" if len(tep) < 20 else "No source files Jig can read"}
    dem = {}
    for _, n in ma:
        dem[n] = dem.get(n, 0) + 1
    goc = {PurePosixPath(d).name: d for d, _ in sorted(tep, key=lambda x: x[0].count("/"))}
    nn = next((DAU[t] for t in DAU if t in goc and goc[t].count("/") == 0), "") or max(dem, key=dem.get)
    ra["ngon_ngu"] = nn

    # dấu khung và khuôn thư mục
    khung, module = [], ""
    if nn == "node" and "package.json" in goc and (s := doc(goc["package.json"])):
        try:
            k = json.loads(s)
            phu_thuoc = {**(k.get("dependencies") or {}), **(k.get("devDependencies") or {})}
        except ValueError:
            phu_thuoc = {}
        khung = [x for x in KHUNG_NODE if x in phu_thuoc]
    if nn == "go" and "go.mod" in goc and (s := doc(goc["go.mod"])):
        m = re.search(r"^module\s+(\S+)", s, re.M)
        module = m.group(1) if m else ""
        khung = [x for x in KHUNG_GO if x in s]
    ra["khung"] = khung
    co_shared = any(d.startswith(("shared/", "srcroot/shared/")) and d.endswith(".go") for d, _ in tep)

    # tệp mẫu env: tên biến, không value
    for d, _ in tep:
        if MAU_ENV.search(d) or (K8S.search(d) and len(ra["mau_env"]) < 6):
            s = doc(d)
            if s and (ten := _ten_env(s)):
                ra["mau_env"][d] = ten

    # mã: tệp có tên gợi ý cấu hình trước, rồi theo đường
    mau, thay, chung = MAU.get(nn, []), set(), []
    sap = sorted((d for d, n in ma if n == nn), key=lambda d: (0 if UU_TIEN.search(PurePosixPath(d).name) else 1 if UU_TIEN_THU_MUC.search(d) else 2, d.count("/"), d))
    for d in sap:
        s = doc(d)
        if s is None:
            if ra["da_doc"]["cat"]:
                break
            continue
        for ten_mau, rx, nhom in mau:
            for m in re.finditer(rx, s):
                ra["mau_doc"][ten_mau] = ra["mau_doc"].get(ten_mau, 0) + 1
                if nhom:
                    thay.add(m.group(nhom))
                if sum(1 for x in chung if x[0] == ten_mau) < 2:
                    chung.append((ten_mau, f"{d}:{_dong(s, m.start())}"))
        if len(thay) >= g["du_ten"] and (nn != "go" or not co_shared or module):
            break  # đủ bằng chứng để xếp mức
        if co_shared and nn == "go" and not module:
            m = re.search(r'"([\w.\-/]+)/shared(/|")', s)
            module = m.group(1) if m else module
    ra["bien_thay"] = len(thay)
    ra["bang_chung"] = [f"{n}: {w}" for n, w in chung][:8]
    for t, ds in list(ra["mau_env"].items())[:2]:
        ra["bang_chung"].append(f"{t}: {len(ds)} names")

    # mức
    ten_co_dinh = sum(v for k, v in ra["mau_doc"].items() if k not in ("tên ráp lúc chạy", "const {…} = process.env", "pydantic BaseSettings"))
    dong = ra["mau_doc"].get("tên ráp lúc chạy", 0)
    if nn == "go" and co_shared:
        ra.update(muc="co_the", khuon_goi_y="cfm", ly_do="Go with shared/ like ClassForMe: Jig reads names, required and defaults")
    elif nn == "go":
        ra.update(muc="mot_phan" if ten_co_dinh else "chua_ho_tro", khuon_goi_y="go",
                  ly_do="Go outside the ClassForMe layout: names only for now" if ten_co_dinh else "No place where the code reads environment variables")
    elif nn == "node" and any(x in khung for x in WEB_TRINH_DUYET) and "next" not in khung:
        ra.update(muc="mot_phan" if ten_co_dinh or ra["mau_env"] else "chua_ho_tro", khuon_goi_y="web",
                  ly_do="Browser app: build-time variables, names only")
    elif nn == "node":
        if not ten_co_dinh:
            ra.update(muc="chua_ho_tro", khuon_goi_y="node", ly_do="No place where the code reads environment variables")
        elif dong > 2 * ten_co_dinh and not ra["mau_env"]:
            ra.update(muc="mot_phan", khuon_goi_y="node", ly_do="Most reads use names built at run time and there is no .env.example")
        else:
            ra.update(muc="co_the", khuon_goi_y="node", ly_do="Node server code: Jig reads names, required and defaults"
                      + (" (names built at run time are listed apart)" if dong else ""))
    else:
        ra.update(muc="chua_ho_tro", khuon_goi_y=nn, ly_do=f"Jig has no reader for {nn} yet" + (f" ({ra['bien_thay']} names seen)" if ra["bien_thay"] else ""))
    if ra["muc"] != "co_the" and ra["da_doc"]["cat"] and not ten_co_dinh:
        ra.update(muc="chua_danh_gia", ly_do="Stopped at the read limit before finding how the code reads environment variables")
    return ra


def tong(ket_qua: list[dict]) -> dict:
    """Cả Project: số repo theo mức và cờ doi_chieu đề xuất (người dùng duyệt)."""
    dem = {m: sum(1 for k in ket_qua if k["muc"] == m) for m in ("co_the", "mot_phan", "chua_ho_tro", "chua_danh_gia")}
    return {"dem": dem, "doi_chieu_goi_y": dem["co_the"] > 0, "khuon_goi_y": sorted({k["khuon_goi_y"] for k in ket_qua if k["muc"] == "co_the"})}


def gon(k: dict) -> dict:
    """Phần lưu vào du-an.json và gửi trang: mức, khuôn gợi ý, lý do, vài bằng chứng. Không có mã, không có value."""
    return {"muc": k["muc"], "khuon": k["khuon_goi_y"], "ngon_ngu": k["ngon_ngu"], "khung": k["khung"][:6], "ly_do": k["ly_do"],
            "bang_chung": k["bang_chung"][:4], "so_khai": sum(len(v) for v in k["mau_env"].values()), "trong": k["ly_do"].startswith("Empty repo")}


def chay_gitlab(vao: dict) -> dict:
    """stdin của cầu: {"repos": {repo: đường GitLab}}. LUONG luồng; mỗi repo giới hạn như GIOI_HAN. Ra {"repos": {repo: gon()}, "tong": tong()}.
    Mỗi repo xong in một dòng `JIG_TIEN {"repo", "kq"}`: cầu đếm tiến độ, và giữ phần đã quét khi hết giờ."""
    from concurrent.futures import ThreadPoolExecutor

    import to_chuc
    from jig_cfg import SKILLS

    to_chuc.export_env()
    sys.path.insert(0, str(SKILLS / "jenkins/scripts"))
    import jenkins as J

    try:
        gl = J.GitLab()
    except BaseException as e:  # noqa: BLE001  skill thoát khi thiếu token: cả lượt «chưa đánh giá được», không chặn việc thêm Project
        return {"loi": f"GitLab token is missing ({type(e).__name__})"}
    goc = J.cfg_url("GITLAB_URL")
    api = gl.get
    tho = lambda d: J.http("GET", f"{goc}/api/v4/{d}", {"PRIVATE-TOKEN": gl._tok}, timeout=20)[2]  # noqa: E731

    def mot(x):
        repo, duong = x
        if not duong:
            return repo, {**quet(ThuMuc(Path("/khong-co")), repo), "ly_do": "No GitLab path for this repo"}
        k = quet(GitLab(api, tho, duong, J.enc), repo)
        print("JIG_TIEN " + json.dumps({"repo": repo, "kq": gon(k)}), flush=True)
        return repo, k

    with ThreadPoolExecutor(LUONG) as ex:
        ds = dict(ex.map(mot, sorted((vao.get("repos") or {}).items())))
    return {"repos": {r: gon(k) for r, k in ds.items()}, "tong": tong(list(ds.values()))}


def main(argv: list[str]) -> int:
    if argv[:1] == ["--gitlab"]:
        print(json.dumps(chay_gitlab(json.load(sys.stdin)), ensure_ascii=False))
        return 0
    js = "--json" in argv
    ds = [quet(ThuMuc(Path(p)), Path(p).name) for p in argv if p != "--json"]
    if js:
        print(json.dumps({"repos": ds, "tong": tong(ds)}, ensure_ascii=False, indent=1))
        return 0
    for k in ds:
        print(f"{k['repo']:24s} {k['muc']:13s} {k['ngon_ngu']:6s} {','.join(k['khung'])[:40]:40s} {k['bien_thay']:4d} · {k['ly_do']}")
    print(json.dumps(tong(ds), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

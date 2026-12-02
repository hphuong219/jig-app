#!/usr/bin/env python3
"""quet_kha_nang.py: bộ quét khả năng Compare with code lúc thêm Project (đề xuất 26/11). Repo mẫu tự dựng trong thư mục tạm, không mạng.

    python3 tests/quet_kha_nang.py
"""
import json
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import quet_kha_nang as Q  # noqa: E402

T = Path(tempfile.mkdtemp(prefix="jig-kn-"))
sai = 0


def check(ma: str, ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + f"{ma} {ten}" + (f"  ({json.dumps(them, ensure_ascii=False, default=str)[:400]})" if not ok else ""))
    sai += not ok


def repo(ten: str, tep: dict) -> Path:
    goc = T / ten
    for duong, chu in tep.items():
        f = goc / duong
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(chu, encoding="utf-8")
    return goc


def quet(ten: str, tep: dict, **k) -> dict:
    return Q.quet(Q.ThuMuc(repo(ten, tep)), ten, **k)


NEST = json.dumps({"dependencies": {"@nestjs/core": "11", "@nestjs/config": "4", "zod": "3"}})
try:
    # ── Go theo khuôn ClassForMe: shared/ của repo tách, module classforme.vn
    k = quet("cfm-go", {"go.mod": "module classforme.vn/conversation\n\ngo 1.26\n", "cmd/main.go": 'package main\nimport "classforme.vn/shared"\nfunc main() { _ = shared.MustEnv("DB_NAME") }\n',
                        "shared/env.go": 'package shared\nimport "os"\nfunc MustEnv(k string) string { return os.Getenv(k) }\nvar _ = os.Getenv("REDIS_HOST")\n'})
    check("FR-30", "Go có shared/ như ClassForMe: có thể, khuôn cfm, bằng chứng tệp:dòng", k["muc"] == "co_the" and k["khuon_goi_y"] == "cfm" and k["ngon_ngu"] == "go"
          and any(b.endswith("shared/env.go:4") for b in k["bang_chung"]), k)
    k = quet("go-thuong", {"go.mod": "module example.com/svc\n", "main.go": 'package main\nimport "os"\nfunc main() { _ = os.Getenv("PORT") }\n'})
    check("FR-30", "Go ngoài khuôn ClassForMe: một phần (chỉ tên)", k["muc"] == "mot_phan" and k["khuon_goi_y"] == "go" and k["bien_thay"] == 1, k)
    k = quet("go-khong-env", {"go.mod": "module example.com/x\n", "main.go": "package main\nfunc main() {}\n"})
    check("FR-30", "Go không đọc env: chưa hỗ trợ, nói lý do", k["muc"] == "chua_ho_tro" and "No place" in k["ly_do"], k)

    # ── Node server (NestJS): có thể; tệp mẫu env chỉ lấy tên, không bao giờ value
    k = quet("nest", {"package.json": NEST, ".env.example": "PORT=3000\nAPI_KEY=bi-mat-khong-duoc-lo\n# chu thich\nDB_HOST=\n",
                      "src/main.ts": "const c = app.get(ConfigService);\nawait app.listen(c.get<number>('PORT', 3008));\n",
                      "src/infra/x.ts": "const k = this.config.getOrThrow<string>('API_KEY');\nconst h = process.env.DB_HOST ?? 'localhost';\n"})
    js = json.dumps(k, ensure_ascii=False)
    check("FR-30", "NestJS: có thể, khuôn node, khung đọc từ package.json", k["muc"] == "co_the" and k["khuon_goi_y"] == "node" and k["khung"] == ["@nestjs/core", "@nestjs/config", "zod"], k)
    check("FR-30", ".env.example: chỉ tên biến, value không có trong kết quả", k["mau_env"] == {".env.example": ["PORT", "API_KEY", "DB_HOST"]} and "bi-mat" not in js and "3000" not in js, k["mau_env"])
    check("FR-30", "mẫu đọc env đếm theo kiểu, bằng chứng đúng dòng", k["mau_doc"].get("ConfigService.get") == 2 and k["mau_doc"].get("process.env") == 1
          and "ConfigService.get: src/main.ts:2" in k["bang_chung"] and "process.env: src/infra/x.ts:2" in k["bang_chung"], k)
    dong = "\n".join(f"const v{i} = process.env[name{i}];" for i in range(9)) + "\nconst a = process.env.ONLY_ONE;\n"
    k = quet("node-dong", {"package.json": json.dumps({"dependencies": {"express": "4"}}), "src/server.ts": dong})
    check("FR-30", "Node đọc chủ yếu bằng tên ráp lúc chạy, không có .env.example: một phần", k["muc"] == "mot_phan" and "built at run time" in k["ly_do"], k)
    k = quet("node-dong-mau", {"package.json": "{}", ".env.example": "ONLY_ONE=\n", "src/server.ts": dong})
    check("FR-30", "cũng thế mà có .env.example: có thể (hợp đồng bù phần tên ráp)", k["muc"] == "co_the", k)
    k = quet("node-khong", {"package.json": "{}", "src/a.ts": "export const x = 1;\n"})
    check("FR-30", "Node không đọc env: chưa hỗ trợ", k["muc"] == "chua_ho_tro", k)

    # ── web
    k = quet("vite", {"package.json": json.dumps({"devDependencies": {"vite": "7"}}), ".env.example": "VITE_API_URL=\n", "src/lib/api.ts": "const u = import.meta.env.VITE_API_URL;\n"})
    check("FR-30", "app trình duyệt (Vite): một phần, biến build-time chỉ có tên", k["muc"] == "mot_phan" and k["khuon_goi_y"] == "web", k)
    k = quet("next", {"package.json": json.dumps({"dependencies": {"next": "15", "vite": "x"}}), "src/config.ts": "export const u = process.env.API_URL || 'http://localhost';\n"})
    check("FR-30", "Next.js có server đọc env lúc chạy: có thể", k["muc"] == "co_the" and k["khuon_goi_y"] == "node", k)

    # ── ngôn ngữ khác, repo trống, lỗi nguồn
    k = quet("py", {"pyproject.toml": "[project]\nname='x'\n", "app/settings.py": "import os\nX = os.environ.get('DATABASE_URL')\n"})
    check("FR-30", "Python: chưa hỗ trợ, ghi số tên đã thấy", k["muc"] == "chua_ho_tro" and k["ngon_ngu"] == "python" and "1 names seen" in k["ly_do"], k)
    k = quet("java", {"pom.xml": "<project/>", "src/A.java": 'class A { String x = System.getenv("X"); }\n'})
    check("FR-30", "Java: chưa hỗ trợ", k["muc"] == "chua_ho_tro" and k["ngon_ngu"] == "java", k)
    k = quet("trong", {"README.md": "# payment\nbootstrap\n", "AGENTS.md": "x", ".gitignore": "node_modules\n"})
    check("FR-30", "repo trống: chưa đánh giá được, không chặn", k["muc"] == "chua_danh_gia" and k["ly_do"] == "Empty repo: no source files", k)
    k = Q.quet(Q.ThuMuc(T / "khong-co"), "khong-co")
    check("FR-30", "nguồn không đọc được: chưa đánh giá được, có lý do, không ném lỗi", k["muc"] == "chua_danh_gia" and k["ly_do"].startswith("Could not read the repo"), k)

    # ── bỏ qua thư mục, tệp test; tệp k8s/Helm
    k = quet("bo-qua", {"package.json": "{}", "node_modules/x/index.js": "process.env.A_NODE_MODULES", "src/a.spec.ts": "process.env.A_SPEC",
                        "test/a.ts": "process.env.A_TEST", "src/b.ts": "process.env.REAL_ONE"})
    check("FR-30", "không đọc node_modules, tệp spec, thư mục test", k["bien_thay"] == 1 and k["mau_doc"] == {"process.env": 1}, k)
    k = quet("k8s", {"go.mod": "module x\n", "main.go": 'package main\nimport "os"\nvar _ = os.Getenv("PORT")\n', "deploy/app.yaml": "env:\n  - name: PORT\n    value: '80'\n  - name: DB_PASS\n",
                     "chart/values-sit.yaml": "a: 1\n"})
    check("FR-30", "manifest k8s: tên trong env, không value", k["mau_env"] == {"deploy/app.yaml": ["PORT", "DB_PASS"]} and "'80'" not in json.dumps(k), k["mau_env"])

    # ── giới hạn: số tệp, byte, giờ; dừng sớm khi đủ tên
    nhieu = {"package.json": "{}", **{f"src/m{i:03d}.ts": f"const a = process.env.VAR_{i:03d};\n" + "x" * 200 for i in range(120)}}
    k = quet("nhieu", nhieu, gioi_han={"du_ten": 1000})
    check("FR-30", "đọc tối đa 30 tệp mỗi repo, ghi là đã cắt", k["da_doc"]["tep"] == 30 and k["da_doc"]["cat"] and k["bien_thay"] == 29, k["da_doc"])
    k = quet("nhieu", nhieu)
    check("FR-30", "đủ 15 tên cố định thì thôi đọc mã", k["da_doc"]["tep"] == 16 and k["bien_thay"] == 15 and not k["da_doc"]["cat"], k["da_doc"])
    k = quet("nhieu", nhieu, gioi_han={"byte_repo": 1500, "du_ten": 1000})
    check("FR-30", "không vượt số byte mỗi repo", k["da_doc"]["byte"] <= 1500, k["da_doc"])
    gio = iter(range(0, 1000, 5))
    k = quet("nhieu", nhieu, gioi_han={"giay": 8}, dong_ho=lambda: next(gio))
    check("FR-30", "hết giờ thì dừng, không treo", k["da_doc"]["cat"] and k["da_doc"]["tep"] <= 2, k["da_doc"])
    gio = iter(range(0, 1000, 50))
    k = quet("het-gio", {"package.json": "{}", "src/a.ts": "process.env.LATE_ONE"}, dong_ho=lambda: next(gio))
    check("FR-30", "hết giờ trước khi thấy gì: chưa đánh giá được, không xếp nhầm chưa hỗ trợ", k["muc"] == "chua_danh_gia" and "read limit" in k["ly_do"], k)
    k = quet("liet-ke", {"package.json": "{}", **{f"src/z{i}.ts": "" for i in range(30)}}, gioi_han={"tep_liet_ke": 10})
    check("FR-30", "liệt kê tối đa tep_liet_ke tệp", k["da_doc"]["cat"], k["da_doc"])

    # ── ghép thư mục: dựng repo tách của ClassForMe từ monorepo (service + srcroot/shared → shared/)
    mono = repo("mono", {"srcroot/boundaries/svc/go.mod": "module classforme.vn/svc\n", "srcroot/boundaries/svc/cmd/main.go": 'package main\nimport _ "classforme.vn/shared"\n',
                         "srcroot/shared/env.go": 'package shared\nimport "os"\nvar _ = os.Getenv("DB_NAME")\n'})
    k = Q.quet(Q.ThuMuc(mono / "srcroot/boundaries/svc", {"shared": mono / "srcroot/shared"}), "svc")
    check("FR-30", "ThuMuc ghép shared/ vào repo: như repo tách, đọc được tệp ghép", k["muc"] == "co_the" and "os.Getenv: shared/env.go:3" in k["bang_chung"], k)

    # ── cả Project
    ds = [{"muc": m, "khuon_goi_y": g} for m, g in (("co_the", "node"), ("mot_phan", "web"), ("chua_danh_gia", ""), ("co_the", "cfm"))]
    check("FR-30", "tổng: đếm theo mức, đề xuất bật Compare khi có repo «có thể»", Q.tong(ds) == {"dem": {"co_the": 2, "mot_phan": 1, "chua_ho_tro": 0, "chua_danh_gia": 1},
                                                                                              "doi_chieu_goi_y": True, "khuon_goi_y": ["cfm", "node"]})
    check("FR-30", "tổng: không repo nào «có thể» thì không đề xuất bật", Q.tong([{"muc": "mot_phan", "khuon_goi_y": "web"}])["doi_chieu_goi_y"] is False)
finally:
    shutil.rmtree(T, ignore_errors=True)
sys.exit(1 if sai else 0)

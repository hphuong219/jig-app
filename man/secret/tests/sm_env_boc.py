#!/usr/bin/env python3
"""sm_env_boc.py — FR-326: Compare with code nhận đủ key mã đang đọc, và cầu đánh dấu key mới.

AC-770: env đọc qua hàm bọc (`co.Co("X", false)` với co là shared.DocCo, closure `doc("X", …)`), đúng mặc định và kiểu cờ chặt; hàm Co không đọc env thì không tính.
AC-771: bí danh `const e = import.meta.env | process.env` ở web; `e` là thứ khác thì không tính.
AC-780: bảng tên env ở vòng lặp Go; ở web hàm bọc có mặc định, tham số env = process.env, tên chọn bằng ? :; key đọc nhiều cách giữ mức chặt hơn,
không chắc có giá trị lùi thì vẫn được nhắc.
AC-772 (phần cầu): lượt so sau ghi `moi_thay` cho key mới thiếu so với lượt trước (trang xếp lên đầu, nhãn new: sm_dien.test.cjs).

    python3 man/secret/tests/sm_env_boc.py

Repo mẫu dựng trong thư mục tạm, quét và so bằng đúng lõi jig_check.scan_sources, compare. Lượt so của cầu chạy thật, chỉ thay tiến trình doi_chieu_env.py
bằng tệp giả ghi kết quả cho sẵn. Không mạng, Keychain, GitLab, Jenkins. JIG_GOC: chạy cùng phép thử trên cây khác (falsifier).
"""
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

G = Path(os.environ.get("JIG_GOC") or Path(__file__).resolve().parents[3])
sys.path[:0] = [str(G), str(Path(__file__).resolve().parents[3] / "tests")]
import co_lap  # noqa: E402, F401

T = Path(tempfile.mkdtemp(prefix="jig-sm-boc-"))
os.environ.update(DEVOPS_TOOL_HOME=str(T / "goc"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  JIG_SECURITY_BIN=str(Path(__file__).resolve().parents[3] / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "k"))
(T / "goc").mkdir()
import jig_check as J  # noqa: E402
import kiem_env as K  # noqa: E402

sai = 0


def check(ma: str, ten: str, ok, them=None) -> None:
    global sai
    print(("ok   " if ok else "HONG ") + f"{ma} {ten}" + ("" if ok else "  " + json.dumps(them, ensure_ascii=False, default=str)[:700]), flush=True)
    sai += not ok


def so(ten: str, target: str, tep: dict, secret: dict) -> dict:
    """Dựng repo, quét, so với một tệp secret đúng khuôn aws-sm; trả kết quả của target."""
    goc = T / ten
    for duong, chu in tep.items():
        f = goc / "srcroot" / duong
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(chu, encoding="utf-8")
    p = T / f"{ten}.json"
    p.write_text(json.dumps([{"secret_key": f"cfm/sit/{target}", "secret_value": secret}]), encoding="utf-8")
    code, merge = J.scan_sources([(target, goc)])
    return J.compare("sit", K.read_env(str(p)), {}, code, merge)[0][target]


def co_ten(r: dict, nhom: str) -> set:
    return {str(x).split(" ")[0] for x in r[nhom]}


def moi_ten(r: dict) -> set:
    return {str(x).split(" ")[0] for v in r.values() if isinstance(v, list) for x in v}


ENV_GO = '''package shared

import (
	"fmt"
	"os"
)

func Getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

// DocCo gom lỗi của mọi cờ rồi báo một lần.
type DocCo struct {
	loi []error
}

func (d *DocCo) Co(ten string, macDinh bool) bool {
	v := os.Getenv(ten)
	switch v {
	case "":
		return macDinh
	case "true":
		return true
	case "false":
		return false
	}
	d.loi = append(d.loi, fmt.Errorf("%s: %q", ten, v))
	return macDinh
}
'''
MAIN_GO = '''package main

import (
	"os"
	"time"

	"classforme.vn/shared"
)

type bang struct{}

func (b *bang) Co(ten string, macDinh bool) bool { return macDinh }

func main() {
	co := &shared.DocCo{}
	bat := co.Co("ORD_DOI_SOAT_BAT", false)
	ghi := co.Co("ORD_DOI_SOAT_GHI", true)
	doc := func(ten string, macDinh time.Duration) time.Duration {
		d, err := time.ParseDuration(os.Getenv(ten))
		if err != nil {
			return macDinh
		}
		return d
	}
	han := doc("SHUTDOWN_GRACE", 10*time.Second)
	_, _, _ = bat, ghi, han
	truyen(co)
	khac := &bang{}
	khac.Co("COT_KHONG_DOC", false)
}

func truyen(c *shared.DocCo) { c.Co("ORD_DOI_SOAT_TRUYEN", false) }

func bao() {
	co := &bang{}
	co.Co("COT_TRUNG_TEN_BIEN", true)
	doc := func(ten string, n int) int { return n }
	doc("DOC_KHONG_DOC", 3)
}
'''
GO = {"shared/env.go": ENV_GO, "boundaries/order-fulfilment/cmd/server/main.go": MAIN_GO}
CO = {"ORD_DOI_SOAT_BAT", "ORD_DOI_SOAT_GHI", "ORD_DOI_SOAT_TRUYEN"}
KHONG = {"COT_KHONG_DOC", "COT_TRUNG_TEN_BIEN", "DOC_KHONG_DOC"}


def go(ten: str, secret: dict) -> dict:
    return so(ten, "order-fulfilment", GO, secret)


WEB = {
    "a.ts": "const e = import.meta.env;\nexport const u = e.VITE_A_URL;\nexport const v = e?.VITE_A_HOI;\n",
    "b.ts": "const e = process.env;\nexport const x = e.WEB_B, y = e['WEB_C'];\n",
    "c.ts": "const e = import.meta.env;\nexport function f(e: Row) { return e.LA_THAM_SO; }\nexport const g = rows.map((e) => e.LA_MUI_TEN);\n"
            "try { f(1); } catch (e) { log(e.LA_LOI); }\n{ const e = bang(); dung(e.LA_KHAI_DE); }\nexport const s = e.VITE_SAU_KHOI;\n",
    "d.ts": "const e = { LA_HANG: 1 };\nexport const h = e.LA_HANG;\n",
    "e.ts": "export function trong() { const e = import.meta.env; return e.VITE_TRONG; }\nexport function ngoai() { return e.LA_NGOAI_KHOI; }\n",
}
WEB_CO = {"VITE_A_URL", "VITE_A_HOI", "WEB_B", "WEB_C", "VITE_SAU_KHOI", "VITE_TRONG"}
WEB_KHONG = {"LA_THAM_SO", "LA_MUI_TEN", "LA_LOI", "LA_KHAI_DE", "LA_HANG", "LA_NGOAI_KHOI"}

BANG = """package %s
import "os"
func %s() error {
	for _, it := range []struct{ nhan, ten string }{%s} {
		v := os.Getenv(it.ten)
		if v == "" {
			%s
		}
		dung(v)
	}
	return nil
}
"""
CHINH = 'package main\nimport ("os"; "classforme.vn/shared/chuong")\nfunc main() { %s; _ = os.Getenv("APP_ENV") }\n'
GO_BANG = {"shared/chuong/chuong.go": BANG % ("chuong", "TuEnv", '{"NHAN_MOT", "BANG_MOT"}, {nhan: "NHAN_HAI", ten: "BANG_HAI"}', "continue"),
           "bff/bff-portal/main.go": CHINH % "chuong.TuEnv()", "boundaries/notification/main.go": CHINH % "chuong.Khac()"}
O = "boundaries/order-fulfilment/"
W = "web-experiences/marketplace-web/src/"
WEB_GIAN = {
    W + "env.ts": "const MD = 30\nfunction docSo(bien: string, macDinh: number): number {\n  const v = process.env[bien]?.trim()\n  return v ? Number(v) : macDinh\n}\nexport const a = () => docSo('BOC_MOT', MD)\n",
    W + "tam.ts": "export function bat(env: NodeJS.ProcessEnv = process.env) {\n  return env.THAM_SO_MOT?.trim() === '1'\n}\nexport function khac(env: Cfg) { return env.KHONG_DOC }\n",
    W + "ten.ts": "export function trang(loai: string) {\n  const ten = loai === 'KIEU_X' ? 'CHON_MOT' : 'CHON_HAI'\n  const v = process.env[ten]?.trim()\n  return v ? v : 'mac-dinh'\n}\nexport function loi(c: boolean) { const ma = c ? 'LOI_BA' : 'LOI_BON'; log(ma) }\n",
    W + "phai.ts": "function phai(k: string) {\n  const v = process.env[k]\n  if (!v) throw new Error(k)\n  return v\n}\nfunction doc(k: string, md: string) {\n  const v = process.env[k]\n  return v ? v : md\n}\nexport const p = phai('VUA_PHAI'), q = doc('VUA_PHAI', 'x')\n",
}

# Key web chỉ ở «Has a default» khi mọi chỗ đọc chắc chắn có giá trị lùi. Tên N_…: phải còn được nhắc; L_…: có giá trị lùi. ¤ là «;», mỗi mẫu chạy hai bản: có và không.
CHON = "export function f(l: string, thu: boolean) {\n  const ten = l === 'a' ? '%s' : 'PHU_%s'¤\n  const v = process.env[ten]¤\n%s\n}\n"
BOC = "function doc(k: string, md?: string) {\n  const v = process.env[k]¤\n  return v ? v : md¤\n}\nexport const a = doc('%s'%s)¤\n"
THAM = "export function f(env: NodeJS.ProcessEnv = process.env) {\n%s\n}\n"
LUI = {
    **{k: CHON % (k, k, than) for k, than in {
        "N_DUNG_TRUOC": "  if (!v) throw new Error(ten)¤\n  return thu ? v : 'x'¤", "N_LUI_UNDEFINED": "  return v ? v : undefined¤", "N_HOI_THU_KHAC": "  return thu ? v : 'x'¤",
        "N_HAM_DUOI": "  return dung(v)¤\n}\nexport function kia(v: string) {\n  return v ? v : 'z'¤", "N_LUI_GOI_HAM": "  return v ? v : bao(ten)¤", "N_LUI_TRONG": "  return v ? v : ''¤",
        "N_HOI_NGUOC": "  return v == null ? bao(ten) : 'x'¤", "N_NGOAI_HAM": "  dung(ten)¤\n}\nexport function kia() {\n  return v ?? 'x'¤",
        "N_CO_DIEU_KIEN": "  if (thu)\n    return v ?? 'x'¤\n  return v¤", "N_TRONG_KHOI": "  if (thu) {\n    return v ?? 'x'¤\n  }\n  return v¤", "N_NHANH_ELSE": "  if (thu) dung(1)¤\n  else return v ?? 'x'¤\n  return v¤",
        "L_HOI": "  return v ? v : 'x'¤", "L_THU_MAU": "  return MAU.test(v) ? v : 'x'¤", "L_TRONG_THI_TRA": "  if (!v) return 'x'¤\n  return v¤"}.items()},
    **{k: BOC % (k, md) for k, md in {"N_MD_UNDEFINED": ", undefined", "N_MD_NULL": ", null", "N_MD_THIEU": "", "L_MD": ", 'x'"}.items()},
    "N_HAI_CHO": BOC % ("N_HAI_CHO", ", 'x'") + "export const b = doc('N_HAI_CHO')¤\n", "N_HAI_CHO_NGUOC": BOC % ("N_HAI_CHO_NGUOC", "") + "export const b = doc('N_HAI_CHO_NGUOC', 'x')¤\n",
    "N_SO_ROI_DUNG": THAM % "  if (env.N_SO_ROI_DUNG === 'a') return 1¤\n  throw new Error('x')¤", "N_SO_ELSE": THAM % "  if (env.N_SO_ELSE === 'a') {\n    dung(1)¤\n  } else {\n    bao()¤\n  }",
    "N_SO_HOAC": THAM % "  return env.N_SO_HOAC === 'a' || bao()¤", "N_KHAC_THI_DUNG": THAM % "  if (env.N_KHAC_THI_DUNG !== 'a') throw new Error('x')¤", "N_KHAC_CHU": THAM % "  return env.N_KHAC_CHU !== 'a'¤",
    "L_SO": THAM % "  return env.L_SO === '1'¤", "L_SO_KHOI": THAM % "  if (env.L_SO_KHOI === '1') {\n    dung(1)¤\n  }",
}
# Bảng Go: chỉ tính là bỏ qua khi trống nếu lần đầu dùng value là `if v == "" { continue }`.
BO_QUA = {
    "N_COT_KHAC": '\t\tif it.nhan == "" {\n\t\t\tcontinue\n\t\t}\n\t\tv := os.Getenv(it.ten)\n\t\tif v == "" {\n\t\t\treturn loi\n\t\t}',
    "N_ENV_KHAC": '\t\tv := os.Getenv(it.ten)\n\t\tif os.Getenv("APP_ENV") == "" {\n\t\t\tcontinue\n\t\t}\n\t\tif v == "" {\n\t\t\treturn loi\n\t\t}',
    "N_DUNG_TRUOC": '\t\tv := os.Getenv(it.ten)\n\t\tphai(v)\n\t\tif v == "" {\n\t\t\tcontinue\n\t\t}', "N_GOM_THIEU": '\t\tv := os.Getenv(it.ten)\n\t\tif v == "" {\n\t\t\tthieu++\n\t\t\tcontinue\n\t\t}',
    "N_DOC_HAI_LAN": '\t\tif thieu(it.ten) {\n\t\t\treturn loi\n\t\t}\n\t\tv := os.Getenv(it.ten)\n\t\tif v == "" {\n\t\t\tcontinue\n\t\t}',
    "N_TRONG_KHOI": '\t\tv := os.Getenv(it.ten)\n\t\tif thu {\n\t\t\tif v == "" {\n\t\t\t\tcontinue\n\t\t\t}\n\t\t}\n\t\tphai(v)', "N_HOAC_IF": '\t\tv := os.Getenv(it.ten)\n\t\tif thu {\n\t\t\tdung(1)\n\t\t} else if v == "" {\n\t\t\tcontinue\n\t\t}',
    "L_BO_QUA": '\t\tv := strings.TrimSpace(os.Getenv(it.ten))\n\t\tif v == "" {\n\t\t\tcontinue\n\t\t}',
}

try:
    # ── AC-770
    r = go("vang", {"APP_ENV": "sit"})
    check("AC-770", "co.Co(\"X\", mặc định), X vắng: ở Has a default, đúng mặc định false và true, kể cả co là tham số",
          {"ORD_DOI_SOAT_BAT = false", "ORD_DOI_SOAT_GHI = true", "ORD_DOI_SOAT_TRUYEN = false"} <= set(r["mac_dinh"]), r["mac_dinh"])
    check("AC-770", "closure doc(\"SHUTDOWN_GRACE\", …) đưa tên vào os.Getenv: nhận, có mặc định", "SHUTDOWN_GRACE" in co_ten(r, "mac_dinh"), r["mac_dinh"])
    check("AC-770", "hàm Co, doc cùng tên mà không đọc env: không tính là env", not KHONG & moi_ten(r), r)
    r = go("co", {**{k: "false" for k in CO | KHONG}, "ORD_DOI_SOAT_GHI": "true", "SHUTDOWN_GRACE": "15s"})
    check("AC-770", "key có trong tệp: không «not read by code»; key mã không đọc thì có", co_ten(r, "thua") == KHONG, r["thua"])
    check("AC-770", "true, false, 15s là value đúng", not r["gia_tri_sai"], r["gia_tri_sai"])
    for v in ("1", "TRUE", "true "):
        r = go("sai", {"ORD_DOI_SOAT_BAT": v})
        check("AC-770", f"DocCo chỉ nhận đúng true/false: {v!r} báo Invalid value", co_ten(r, "gia_tri_sai") == {"ORD_DOI_SOAT_BAT"}, r["gia_tri_sai"])
    r = go("json", {"ORD_DOI_SOAT_BAT": True, "ORD_DOI_SOAT_GHI": False, "SHUTDOWN_GRACE": "mười giây"})
    check("AC-770", "boolean thật trong JSON của tệp secret không bị báo sai; thời lượng sai thì báo", co_ten(r, "gia_tri_sai") == {"SHUTDOWN_GRACE"}, r["gia_tri_sai"])
    check("AC-772", "kết quả so gửi cho trang không mang value trong secret, kể cả ở dòng Invalid value", "mười giây" not in json.dumps(r, ensure_ascii=False), r)

    # ── AC-771
    tep = {f"web-experiences/admin-console-web/src/{k}": v for k, v in WEB.items()}
    r = so("web", "admin-console-web", tep, {k: "x" for k in WEB_CO | WEB_KHONG})
    check("AC-771", "e.X, e?.X, e['X'] với e là import.meta.env hay process.env: không «not read by code»", not WEB_CO & co_ten(r, "thua"), r["thua"])
    check("AC-771", "e là tham số, lỗi của catch, biến khai đè, đối tượng khác, hay ngoài khối: không tính là env", WEB_KHONG <= co_ten(r, "thua"), r["thua"])
    r = so("web2", "admin-console-web", tep, {"APP": "x"})
    check("AC-771", "secret chưa có: ra đúng các key mã đọc qua bí danh", moi_ten(r) == WEB_CO | {"APP"}, r)

    # ── AC-780: bảng tên ở vòng lặp Go; ở web hàm bọc f(tên, mặc định), tham số env = process.env, tên chọn bằng ? :
    from man.secret.cau import matrix  # noqa: E402
    HAI = {"BANG_MOT", "BANG_HAI"}
    r = so("bang", "bff-portal", GO_BANG, {"APP_ENV": "sit"})
    check("AC-780", "Go, bảng tên ở vòng lặp, trống thì bỏ qua: ở Has a default; cột không đưa vào Getenv thì không tính", HAI <= co_ten(r, "mac_dinh") and not {"NHAN_MOT", "NHAN_HAI"} & moi_ten(r), r)
    for ten, v in (("vắng", {}), ("trống", dict.fromkeys(HAI, "")), ("có value", dict.fromkeys(HAI, "9s"))):
        r = so("bang", "notification", GO_BANG, {"APP_ENV": "sit", **v})
        check("AC-780", f"service chỉ nhập gói, value {ten}: key của bảng không vào Must fix hay Review", not any(co_ten(r, k) & HAI for k in matrix.MATRIX_FIX + matrix.MATRIX_REVIEW if k in r), r)
    r = so("bang", "file-asset", {**GO_BANG, "boundaries/file-asset/main.go": 'package main\nimport "os"\nfunc main() { _ = os.Getenv("APP_ENV") }\n'}, {"APP_ENV": "sit"})
    check("AC-780", "service không nhập gói: không có key nào của bảng", not HAI & moi_ten(r), r)
    # key đọc thẳng mà cũng có tên trong bảng: giữ nhóm của chỗ đọc thẳng, tệp đọc theo thứ tự nào cũng vậy (tám cặp tệp, tên đảo nhau)
    cap = {}
    for i in range(8):
        a, z = ("a", "z") if i % 2 else ("z", "a")
        cap[f"{O}{a}{i}.go"] = f'package main\nimport "os"\nfunc t{i}() string {{ return os.Getenv("DA_CO_{i}") }}\n'
        cap[f"{O}{z}{i}_bang.go"] = BANG % ("main", f"b{i}", f'{{"x", "DA_CO_{i}"}}', "continue")
    r = so("cap", "order-fulfilment", cap, {"APP_ENV": "sit"})
    check("AC-780", "key đọc thẳng và cũng ở bảng: vẫn ở «code has no default»", {f"DA_CO_{i}" for i in range(8)} <= co_ten(r, "khong_mac_dinh"), r["mac_dinh"])
    r = so("hai", "order-fulfilment", {O + "a.go": BANG % ("main", "A", '{"x", "HAI_BANG"}', "continue"), O + "z.go": BANG % ("main", "B", '{"x", "HAI_BANG"}', "return loi")}, {"APP_ENV": "sit"})
    check("AC-780", "key ở hai bảng, một bảng dừng khi trống: ở «code has no default»", co_ten(r, "khong_mac_dinh") >= {"HAI_BANG"}, r)
    dem = "".join(f"\nfunc F{i}(x int) int {{\n\tif x > {i} {{\n\t\treturn x\n\t}}\n\treturn {i}\n}}\n" for i in range(1500))
    r = so("sinh", "order-fulfilment", {O + "x.gen.go": '// Code generated by tool. DO NOT EDIT.\n\npackage gen\nimport ("errors"; "os")\n' + dem + 'func Doc() error {\n\tv := os.Getenv("CHI_O_TEP_SINH")\n\tif v == "" {\n\t\treturn errors.New("CHI_O_TEP_SINH is required")\n\t}\n\treturn nil\n}\n'}, {"APP_ENV": "sit"})
    check("AC-780", "key chỉ đọc trong tệp Go sinh tự động dài, dừng khi trống: ở Must fix", co_ten(r, "bat_buoc_thieu") == {"CHI_O_TEP_SINH"}, r)
    r = so("gian", "marketplace-web", WEB_GIAN, {"APP": "x"})
    check("AC-780", "web, hàm bọc có mặc định, tham số env, tên chọn bằng ? : có giá trị lùi: ở Has a default", {"BOC_MOT", "THAM_SO_MOT", "CHON_MOT", "CHON_HAI"} <= co_ten(r, "mac_dinh"), r)
    check("AC-780", "web, một chỗ đọc dừng khi thiếu, chỗ khác có mặc định: ở «code has no default»", "VUA_PHAI" in co_ten(r, "khong_mac_dinh"), r)
    check("AC-780", "web, mã lỗi chọn bằng ? :, nhãn so sánh, đối tượng khác tên env: không tính là env", not {"LOI_BA", "LOI_BON", "KIEU_X", "KHONG_DOC"} & moi_ten(r), r)
    for ten, dau in (("co", ";"), ("khong", "")):
        r = so("lui-" + ten, "marketplace-web", {f"{W}{k}.ts": m.replace("¤", dau) for k, m in LUI.items()}, {"APP": "x"})
        md, nhac = co_ten(r, "mac_dinh"), co_ten(r, "khong_mac_dinh")
        check("AC-780", f"web, {ten} dấu chấm phẩy: không chắc có giá trị lùi thì vẫn ở «code has no default»", {k for k in LUI if k[0] == "N"} <= nhac - md, sorted({k for k in LUI if k[0] == "N"} - (nhac - md)))
        check("AC-780", f"web, {ten} dấu chấm phẩy: có giá trị lùi thật thì ở Has a default", {k for k in LUI if k[0] == "L"} <= md, sorted({k for k in LUI if k[0] == "L"} - md))
    r = so("bo-qua", "order-fulfilment", {f"{O}{k.lower()}/a.go": 'package x\nimport ("os"; "strings")\nfunc F() error {\n\tfor _, it := range []struct{ nhan, ten string }{{"a", "%s"}} {\n%s\n\t}\n\treturn nil\n}\n' % (k, b) for k, b in BO_QUA.items()}, {"APP_ENV": "sit"})
    check("AC-780", "bảng Go: chỉ bỏ qua khi chính value đó trống mới ở Has a default", co_ten(r, "mac_dinh") & set(BO_QUA) == {"L_BO_QUA"} and {k for k in BO_QUA if k[0] == "N"} <= co_ten(r, "khong_mac_dinh"), (r["mac_dinh"], r["khong_mac_dinh"]))

    # ── AC-772, phần cầu
    import du_an  # noqa: E402
    from cau import config  # noqa: E402
    from man.secret.cau import sm  # noqa: E402
    gia = T / "gia_so.py"
    gia.write_text("import json,sys\nd=json.load(sys.stdin)\nopen(d['ra'],'w').write(open(%r).read())\n" % str(T / "ket-qua.json"), encoding="utf-8")
    sm.COMPARE_PY = str(gia)
    f = config.ROOT / "resources" / du_an.tag() / "sit" / "aws_secrets_sit.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("[]", encoding="utf-8")

    def luot(luc: str, **nhom) -> dict:
        """Một lượt so với main qua start_compare; trả kết quả trang sẽ đọc."""
        (T / "ket-qua.json").write_text(json.dumps({"env": "sit", "che_do": "main", "tep": f.name, "luc": luc, "nguon": {"order-fulfilment": {"ref": "main"}},
                                                    "dich": {"order-fulfilment": nhom}}), encoding="utf-8")
        with du_an.scope(du_an.code()):
            het = time.monotonic() + 20
            while not (b := sm.start_compare("sit", "main")).get("ok") and time.monotonic() < het:  # khoá của lượt trước nhả ngay sau khi kết quả đã ghi
                time.sleep(0.01)
            k: dict = {}
            while k.get("luc") != luc and not k.get("loi") and time.monotonic() < het:
                time.sleep(0.01)
                k = sm.view_compare("sit", "main").get("ket_qua") or {}
        return {"b": b, **k}

    def moi(k: dict) -> dict:
        return (k.get("moi_thay") or {}).get("order-fulfilment") or {}

    k = luot("2026-12-23 08:00", mac_dinh=["PORT = 8080"], bat_buoc_thieu=["DB_NAME"])
    check("AC-772", "lượt so đầu tiên: chưa có gì để so nên không key nào mang nhãn new", k.get("dich") and not moi(k), k)
    k = luot("2026-12-23 09:00", mac_dinh=["ORD_DOI_SOAT_BAT = false", "PORT = 8080"], bat_buoc_thieu=["DB_NAME"], thua=["CU"])
    check("AC-772", "lượt sau: chỉ key mới thiếu được ghi mốc của lượt này", moi(k) == {"ORD_DOI_SOAT_BAT": "2026-12-23 09:00"}, k)
    k = luot("2026-12-23 10:00", mac_dinh=["ORD_DOI_SOAT_BAT = false", "PORT = 8080"], bat_buoc_thieu=["DB_NAME", "ORD_MOI"])
    check("AC-772", "lượt sau nữa: key cũ giữ mốc lần đầu thấy, key mới lấy mốc mới", moi(k) == {"ORD_DOI_SOAT_BAT": "2026-12-23 09:00", "ORD_MOI": "2026-12-23 10:00"}, k)
finally:
    shutil.rmtree(T, ignore_errors=True)
print("sm_env_boc: " + ("XANH" if not sai else f"{sai} HONG"))
sys.exit(1 if sai else 0)

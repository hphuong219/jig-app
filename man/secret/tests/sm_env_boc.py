#!/usr/bin/env python3
"""sm_env_boc.py — FR-326: Compare with code nhận đủ key mã đang đọc, và cầu đánh dấu key mới.

AC-770: env đọc qua hàm bọc (`co.Co("X", false)` với co là shared.DocCo, closure `doc("X", …)`), đúng mặc định và kiểu cờ chặt; hàm Co không đọc env thì không tính.
AC-771: bí danh `const e = import.meta.env | process.env` ở web; `e` là thứ khác thì không tính.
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

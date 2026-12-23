#!/usr/bin/env python3
"""Test cho nao.py. Chạy: python3 .claude/nao/thu_nao.py
Mỗi ca dùng một repo tạm và hàng chờ tạm; không đụng não thật (trừ ca đọc não thật để soát khuôn)."""
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

DAY = Path(__file__).resolve().parent
sys.path.insert(0, str(DAY))
sys.dont_write_bytecode = True
import nao  # noqa: E402


def canh(id, tk, dung=0, sai=0, loai="nguyen-nhan", ngay=None):
    return {"id": id, "loai": loai, "tu": "t", "tu_khoa": tk, "den": id, "thu": "x", "dung": dung, "sai": sai,
            "lan_cuoi": ngay or dt.date.today().isoformat(), "nguon": "test", "du_doan": []}


class Nao(unittest.TestCase):
    def setUp(self):
        self.tam = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tam)
        (self.tam / ".claude/nao").mkdir(parents=True)
        self.sc = shutil.copy(DAY / "nao.py", self.tam / ".claude/nao/nao.py")
        for a in ("jig-svc-ssh", "jig-svc-qc"):
            d = self.tam / ".claude/agent-memory" / a
            d.mkdir(parents=True)
            (d / "goc-nhin.md").write_text(f"# Góc nhìn {a}\n", encoding="utf-8")
            (d / "mang.json").write_text(json.dumps({"phien_ban": 1, "agent": a, "canh": [
                canh("may-ngu", ["đỏ"], 2), canh("do-gia", ["đỏ"], 1), canh("cache", ["đỏ"], 0, 1),
                canh("la", ["đỏ"], 0, 0)]}), encoding="utf-8")
        self.env = {**os.environ, "JIG_NAO_CHO": str(self.tam / "cho")}

    def chay(self, *a, vao=None):
        return subprocess.run([sys.executable, str(self.sc), *a], input=vao, capture_output=True, text=True,
                              env=self.env, timeout=60)

    def mang(self, a="jig-svc-ssh"):
        return json.loads((self.tam / ".claude/agent-memory" / a / "mang.json").read_text(encoding="utf-8"))

    def tep_mang(self, a="jig-svc-ssh"):
        return (self.tam / ".claude/agent-memory" / a / "mang.json").read_bytes()

    def doan(self, ca="c1", c="may-ngu", tin="70", a="jig-svc-ssh"):
        return self.chay("du-doan", "--agent", a, "--ca", ca, "--canh", c, "--tin", tin)

    def cham(self, ca="c1", c="may-ngu", kq="dung", nguoi="jig-svc-qc", a="jig-svc-ssh"):
        return self.chay("ghi", "--agent", a, "--ca", ca, "--canh", c, "--ket-qua", kq,
                         "--nguoi-cham", nguoi, "--bang-chung", "lệnh → kết quả")

    def test_vong_du(self):
        truoc = self.tep_mang()
        self.assertEqual(self.doan().returncode, 0)
        self.assertEqual(self.tep_mang(), truoc, "đoán không được đổi repo (hash shield check)")
        r = self.cham()
        self.assertEqual(r.returncode, 0, r.stderr)
        c = self.mang()["canh"][0]
        self.assertEqual((c["dung"], c["sai"]), (3, 0))
        self.assertEqual([(d["ca"], d["tin"], d["ket_qua"], d["nguoi_cham"]) for d in c["du_doan"]],
                         [("c1", 70, "dung", "jig-svc-qc")])

    def test_khong_doan_truoc_thi_khong_cham(self):
        truoc = self.tep_mang()
        self.assertEqual(self.cham().returncode, 2)
        self.assertEqual(self.tep_mang(), truoc)

    def test_khong_sua_du_doan_khong_cham_hai_lan(self):
        self.doan()
        self.assertEqual(self.doan(tin="95").returncode, 2)
        self.cham()
        self.assertEqual(self.cham().returncode, 2)
        self.chay("don", "--agent", "jig-svc-ssh")
        self.doan()
        self.assertEqual(self.cham().returncode, 2, "dọn hàng chờ xong vẫn không chấm lại được")
        self.assertEqual(self.mang()["canh"][0]["dung"], 3)

    def test_khong_tu_cham(self):
        self.doan()
        self.assertEqual(self.cham(nguoi="jig-svc-ssh").returncode, 2)
        self.doan(a="jig-svc-qc")
        self.assertEqual(self.cham(nguoi="jig-svc-qc", a="jig-svc-qc").returncode, 2)
        self.assertEqual(self.cham(nguoi="nguoi-dung", a="jig-svc-qc").returncode, 0)

    def test_nao_rieng(self):
        truoc = self.tep_mang("jig-svc-qc")
        self.doan()
        self.cham()
        self.assertEqual(self.tep_mang("jig-svc-qc"), truoc)

    def test_loai_chi_trong_ca(self):
        r = self.chay("loai", "--agent", "jig-svc-ssh", "--ca", "c1", "--canh", "may-ngu", "--bang-chung", "pmset: không ngủ")
        self.assertEqual(r.returncode, 0, r.stderr)
        goi = lambda ca: self.chay("goi-y", "--agent", "jig-svc-ssh", "--ca", ca, "test đỏ").stdout
        self.assertNotIn("may-ngu (", goi("c1"))
        self.assertIn("[đã loại trong ca c1] may-ngu: pmset: không ngủ", goi("c1"))
        self.assertIn("may-ngu (", goi("c2"))
        self.assertEqual(self.mang()["canh"][0]["sai"], 0)

    def test_loai_can_bang_chung(self):
        r = self.chay("loai", "--agent", "jig-svc-ssh", "--ca", "c1", "--canh", "may-ngu", "--bang-chung", " ")
        self.assertEqual(r.returncode, 2)

    def test_y_moi_vao_mang_khi_da_cham(self):
        r = self.chay("du-doan", "--agent", "jig-svc-ssh", "--ca", "c9", "--moi", "Đồng hồ máy lệch", "--tin", "20",
                      "--tu", "phiên hết hạn sớm", "--thu", "sntp", "--tu-khoa", "hết hạn, đồng hồ")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(len(self.mang()["canh"]), 4)
        r = self.cham(ca="c9", c="dong-ho-may-lech", kq="sai")
        self.assertEqual(r.returncode, 0, r.stderr)
        c = self.mang()["canh"][-1]
        self.assertEqual((c["id"], c["dung"], c["sai"], c["tu_khoa"]), ("dong-ho-may-lech", 0, 1, ["hết hạn", "đồng hồ"]))
        self.assertIn("dong-ho-may-lech", self.chay("goi-y", "--agent", "jig-svc-ssh", "phiên hết hạn").stdout)

    def test_ghi_song_song_khong_mat(self):
        for i in range(12):
            self.doan(ca=f"s{i}")
        ps = [subprocess.Popen([sys.executable, str(self.sc), "ghi", "--agent", "jig-svc-ssh", "--ca", f"s{i}",
                                "--canh", "may-ngu", "--ket-qua", "dung", "--nguoi-cham", "e2e", "--bang-chung", "x"],
                               env=self.env, stdout=subprocess.DEVNULL) for i in range(12)]
        self.assertEqual([p.wait(60) for p in ps], [0] * 12)
        self.assertEqual(self.mang()["canh"][0]["dung"], 14)

    def test_xep_chua_cho_canh_it_thu(self):
        ds = nao.xep(self.mang(), "test đỏ", None, set(), 2, dt.date.today())
        self.assertEqual([(c["id"], y) for c, _, y in ds], [("may-ngu", False), ("do-gia", False), ("la", True)])

    def test_trong_so(self):
        nay = dt.date.today()
        self.assertEqual(nao.trong_so(canh("a", []), nay), 0.5)
        self.assertAlmostEqual(nao.trong_so(canh("a", [], 1), nay), 2 / 3)
        cu = (nay - dt.timedelta(days=nao.NUA_DOI)).isoformat()
        self.assertAlmostEqual(nao.trong_so(canh("a", [], 1, ngay=cu), nay), 0.5 + (2 / 3 - 0.5) / 2)

    def test_so_khop_dau(self):
        self.assertEqual(nao.so_khop("test đỏ", ["đỏ"]), 1)
        self.assertEqual(nao.so_khop("lỗi do ai", ["đỏ"]), 0)
        self.assertEqual(nao.so_khop("test do", ["đỏ"]), 1)
        self.assertEqual(nao.so_khop("planet lạ", ["lan"]), 0)

    def test_diem(self):
        self.doan(tin="90")
        self.cham(kq="sai")
        self.assertIn("1 dự đoán, trúng 0 (0%), tự tin trung bình 90%, Brier 0.81", self.chay("diem", "--agent", "jig-svc-ssh").stdout)

    def soat(self, *a):
        return self.chay("soat", "--agent", "jig-svc-ssh", *a)

    def goi(self, *a):
        return self.chay("goi-y", "--agent", "jig-svc-ssh", *a, "test đỏ").stdout

    def test_kiem_ke(self):
        ma = self.tam / "ma.js"
        goc = [f"dong {i}" for i in range(20)]
        ma.write_text("\n".join(goc), encoding="utf-8")
        r = self.soat("--canh", "may-ngu", "--bang-chung", "đọc ma.js", "--tep", "ma.js::dong 10")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertNotIn("CẦN SOÁT", self.goi())
        ma.write_text("\n".join(["them", "them"] + goc[:-1] + ["khac"]), encoding="utf-8")
        self.assertNotIn("CẦN SOÁT", self.goi(), "đổi ở xa hay dịch dòng không được báo")
        ma.write_text("\n".join(goc[:11] + ["chen"] + goc[11:]), encoding="utf-8")
        self.assertIn("CẦN SOÁT LẠI: ma.js đã đổi từ", self.goi())
        self.assertIn("1/4 cạnh cần soát lại", self.soat().stdout)
        self.assertEqual(self.soat("--canh", "may-ngu").returncode, 2, "xác nhận phải có bằng chứng")
        self.assertEqual(self.soat("--canh", "may-ngu", "--bang-chung", "đọc lại, còn đúng").returncode, 0)
        self.assertNotIn("CẦN SOÁT", self.goi())
        ma.unlink()
        self.assertIn("ma.js không còn đoạn đã soát", self.goi())
        self.assertEqual(self.soat("--canh", "may-ngu", "--bang-chung", "x").returncode, 2)

    def test_soat_neo_phai_duy_nhat_va_trong_repo(self):
        (self.tam / "ma.js").write_text("a\na\n", encoding="utf-8")
        for t in ("ma.js::a", "ma.js::khong co", "khong-co.js", "../../../../etc/hosts"):
            self.assertEqual(self.soat("--canh", "may-ngu", "--bang-chung", "x", "--tep", t).returncode, 2, t)

    def cat(self, c):
        return self.chay("cat", "--agent", "jig-svc-ssh", "--canh", c, "--ly-do", "đã vá")

    def kho(self):
        return json.loads((self.tam / ".claude/agent-memory/jig-svc-ssh/thu-vien.json").read_text(encoding="utf-8"))["canh"]

    def test_thu_vien_chi_tu_mo_khi_het(self):
        self.assertEqual(self.cat("may-ngu").returncode, 0)
        self.assertEqual(([c["id"] for c in self.kho()], len(self.mang()["canh"])), (["may-ngu"], 3))
        self.assertNotIn("may-ngu (", self.goi("--ca", "c1"))
        self.assertIn("Trong thư viện (đã cất", self.goi("--ca", "c1"))
        self.assertIn("  - may-ngu: t", self.goi("--ca", "c1"))
        for c in ("do-gia", "cache", "la"):
            self.chay("loai", "--agent", "jig-svc-ssh", "--ca", "c1", "--canh", c, "--bang-chung", "x")
        ra = self.goi("--ca", "c1")
        self.assertIn("[thư viện] may-ngu (", ra)
        self.assertIn("đã vá", ra)
        self.chay("loai", "--agent", "jig-svc-ssh", "--ca", "c1", "--canh", "may-ngu", "--bang-chung", "x")
        self.assertIn("Thư viện cũng không có", self.goi("--ca", "c1"))
        self.assertIn("1/1 mục", self.chay("thu-vien", "--agent", "jig-svc-ssh", "test đỏ").stdout)
        self.assertIn("0/1 mục", self.chay("thu-vien", "--agent", "jig-svc-ssh", "chuyện khác").stdout)

    def test_thu_vien_quay_lai_khi_dung(self):
        self.cat("may-ngu")
        self.doan(ca="a")
        self.assertEqual(self.cham(ca="a", kq="sai").returncode, 0)
        self.assertEqual((self.kho()[0]["sai"], len(self.mang()["canh"])), (1, 3))
        self.doan(ca="b")
        self.assertEqual(self.cham(ca="b", kq="dung").returncode, 0)
        c = self.mang()["canh"][-1]
        self.assertEqual((self.kho(), c["id"], c["dung"], c["sai"], "cat" in c), ([], "may-ngu", 3, 1, False))
        self.assertIn("2 dự đoán", self.chay("diem", "--agent", "jig-svc-ssh").stdout)

    def test_lay_ra(self):
        self.cat("may-ngu")
        ra = lambda bc: self.chay("lay-ra", "--agent", "jig-svc-ssh", "--canh", "may-ngu", "--bang-chung", bc).returncode
        self.assertEqual(ra(" "), 2)
        self.assertEqual(ra("còn gặp"), 0)
        c = self.mang()["canh"][-1]
        self.assertEqual((self.kho(), c["id"], c["dung"], "cat" in c), ([], "may-ngu", 2, False))
        self.assertEqual(ra("còn gặp"), 2)

    def test_muc_luc_va_mo(self):
        ra = self.chay("goi-y", "--agent", "jig-svc-ssh", "câu không trùng chữ nào").stdout
        for c in ("may-ngu", "do-gia", "cache", "la"):
            self.assertIn(f"  - {c}: t", ra)
        self.assertNotIn("[thư viện]", ra, "còn mục chưa xem thì chưa mở thư viện")
        ra = self.chay("goi-y", "--agent", "jig-svc-ssh", "--loai", "cach-lam", "câu không trùng").stdout
        self.assertNotIn("may-ngu", ra)
        self.cat("la")
        r = self.chay("mo", "--agent", "jig-svc-ssh", "--canh", "do-gia, la")
        self.assertIn("[0.67] do-gia", r.stdout)
        self.assertIn("[thư viện] la", r.stdout)
        self.assertEqual(self.chay("mo", "--agent", "jig-svc-ssh", "--canh", "khong-co").returncode, 2)

    def test_muc_luc_lon(self):
        ds = [canh(f"c{i}", []) for i in range(60)]
        ds[57]["tu"] = "terminal nuốt chữ khi gõ"
        ra = nao.muc_luc(ds, "gõ bị nuốt chữ")
        self.assertEqual((len(ra), ra[0]["id"]), (nao.TRAN_MUC_LUC, "c57"))

    def test_giao(self):
        truoc = self.tep_mang()
        r = self.chay("giao", "--agent", "jig-svc-ssh", "--ca", "c7", "--loai", "nguyen-nhan", "test đỏ")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("may-ngu (nguyen-nhan)", r.stdout)
        # Lệnh in ra phải chạy được thật khi điền chỗ trống
        dong = next(d.strip() for d in r.stdout.splitlines() if "--canh <id ở trên>" in d)
        argv = dong.replace("<id ở trên>", "may-ngu").replace("<1-99>", "60").split()[2:]
        self.assertEqual(self.chay(*argv).returncode, 0)
        self.assertIn("chờ chấm: ca c7, may-ngu, 60%", self.chay("don", "--agent", "jig-svc-ssh").stdout)
        self.assertEqual(self.tep_mang(), truoc)
        self.assertEqual(self.chay("giao", "--agent", "Explore", "--ca", "c7", "x").returncode, 2)

    def test_hook(self):
        r = self.chay("hook", "bat-dau", vao=json.dumps({"agent_type": "jig-svc-ssh"}))
        h = json.loads(r.stdout)["hookSpecificOutput"]
        self.assertEqual(h["hookEventName"], "SubagentStart")
        self.assertIn("Góc nhìn jig-svc-ssh", h["additionalContext"])
        for vao in ("", "{", "{}", '{"agent_type": "Explore"}', '{"agent_type": "../../x"}', "[]"):
            for luc in ("bat-dau", "ket-thuc"):
                r = self.chay("hook", luc, vao=vao)
                self.assertEqual((r.returncode, r.stdout), (0, ""), (vao, luc))
        truoc = self.tep_mang()
        r = self.chay("hook", "ket-thuc", vao=json.dumps({"agent_type": "jig-svc-ssh", "last_assistant_message": "x" * 9999}))
        self.assertEqual((r.returncode, r.stdout), (0, ""), "SubagentStop không được chặn agent")
        self.assertEqual(self.tep_mang(), truoc)
        tep = next((self.tam / "cho").glob("*/jig-svc-ssh.jsonl"))
        self.assertEqual(len(json.loads(tep.read_text())["chu"]), nao.TRAN_THO)
        self.assertEqual(tep.stat().st_mode & 0o777, 0o600)

    def bay_tam(self, dong):
        (self.tam / "ma.js").write_text("".join(f"dong {i}\n" for i in range(40)), encoding="utf-8")
        d = self.tam / ".claude/agent-memory/jig-svc-ssh"
        (d / "bay.md").write_text("# Bẫy\n" + dong + "\n", encoding="utf-8")
        return d / "bay.md"

    def bay(self, *a):
        return self.chay("bay", "--agent", "jig-svc-ssh", *a)

    def sua(self, phien="p1", tep="ma.js"):
        return self.chay("hook", "sua-tep", vao=json.dumps(
            {"session_id": phien, "tool_input": {"file_path": str(self.tam / tep)}}))

    def test_bay_soat_va_nhac(self):
        p = self.bay_tam("- ghi chú A ⟦bẫy | ma.js::dong 20⟧\n- ghi chú B, không gắn mã")
        self.assertIn("chưa ai soát", self.bay().stdout)
        self.assertEqual(self.bay("--chua", "chú A").returncode, 2, "phải có bằng chứng")
        self.assertEqual(self.bay("--chua", "ghi chú", "--bang-chung", "x").returncode, 2, "trùng hai dòng")
        self.assertEqual(self.bay("--chua", "chú B", "--bang-chung", "x").returncode, 2, "không có neo")
        self.assertEqual(self.bay("--chua", "chú A", "--bang-chung", "đọc rồi").returncode, 0)
        self.assertIn("0/2 ghi chú cần soát", self.bay().stdout)
        ma = self.tam / "ma.js"
        ma.write_text("chèn đầu tệp\n" + ma.read_text().replace("dong 35", "khác"), encoding="utf-8")
        self.assertIn("0/2 ghi chú cần soát", self.bay().stdout, "đổi chỗ khác hay dịch dòng thì không báo")
        self.assertEqual(self.sua().stdout, "")
        ma.write_text(ma.read_text().replace("dong 21", "khác"), encoding="utf-8")
        self.assertIn("1/2 ghi chú cần soát", self.bay().stdout)
        nhac = json.loads(self.sua().stdout)["hookSpecificOutput"]
        self.assertEqual(nhac["hookEventName"], "PostToolUse")
        self.assertIn("ghi chú A", nhac["additionalContext"])
        self.assertEqual(self.sua().stdout, "", "một phiên nhắc một lần")
        self.assertIn("ghi chú A", self.sua("p2").stdout)
        self.assertEqual(self.sua("p3", "tep-khac.js").stdout, "")
        self.assertIn("dòng 2: ghi chú A", self.chay("giao", "--agent", "jig-svc-ssh", "--ca", "c", "đỏ").stdout)
        self.assertEqual(self.bay("--chua", "chú A", "--bang-chung", "đọc lại").returncode, 0)
        p.write_text(p.read_text().replace("ghi chú A", "ghi chú A sửa"), encoding="utf-8")
        self.assertIn("vừa bị sửa", self.bay().stdout)

    def test_bay_neo_hong_trang_thai_la_so_dong(self):
        self.bay_tam("- một ⟦bẫy | ma.js::dong⟧\n- hai ⟦xong⟧\n- ba ở sh.js:393\n- 10:30 bốn")
        self.assertEqual(self.bay("--chua", "một", "--bang-chung", "x").returncode, 2, "neo trùng nhiều dòng")
        ra = self.bay().stdout
        self.assertIn("trạng thái lạ", ra)
        self.assertIn("ghi số dòng «sh.js:393»", ra)
        self.assertIn("3/4 ghi chú cần soát", ra)

    def test_hook_sua_tep_khong_lam_hong(self):
        for vao in ("", "{}", '{"tool_input":{"file_path":"/etc/hosts"}}', '{"tool_input":5}'):
            r = self.chay("hook", "sua-tep", vao=vao)
            self.assertEqual((r.returncode, r.stdout), (0, ""), vao)

    def test_bay_that_gan_dung(self):
        for p in sorted(nao.NHO.glob("*/bay.dau.json")):
            for b in nao.doc_bay(p.parent.name):
                self.assertIn(b["trang_thai"], ("", *nao.TRANG_THAI), b["chu"])  # "": agent vừa thêm, chưa phân loại
                self.assertTrue(b["soat"] or not b["tep"], b["chu"])

    def test_nao_that_dung_khuon(self):
        thay = 0
        for p in sorted(nao.NHO.glob("*/mang.json")):
            thay += 1
            m = json.loads(p.read_text(encoding="utf-8"))
            self.assertEqual(m["agent"], p.parent.name)
            ids = [c["id"] for c in m["canh"]]
            self.assertEqual(len(ids), len(set(ids)))
            for c in m["canh"]:
                self.assertIn(c["loai"], nao.LOAI)
                self.assertTrue(c["tu_khoa"] and c["thu"] and c["nguon"], c["id"])
                self.assertIsInstance(c["du_doan"], list)
                dt.date.fromisoformat(c["lan_cuoi"])
            self.assertFalse(set(ids) & {c["id"] for c in nao.doc_kho(p.parent.name)["canh"]}, "vừa ở mạng vừa ở thư viện")
            self.assertLessEqual(len(nao.loi_nap(p.parent.name)), nao.TRAN_NAP, p.parent.name)
        self.assertGreaterEqual(thay, 3)


if __name__ == "__main__":
    unittest.main()

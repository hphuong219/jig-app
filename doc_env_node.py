#!/usr/bin/env python3
"""doc_env_node.py — đọc mã một repo Node (JS, TS) để biết service nào đọc biến môi trường nào: bắt buộc hay không, mặc định, kiểu, ở đâu.

Bước đầu để Compare with code chạy cho project Node (edu-ai), như kiem_env.py làm cho Go. Chỉ đọc tệp: không chạy node, không cài gói,
không đọc .env thật (chỉ .env.example, .env.sample, .env.template). Không có parser JS: một bộ quét bỏ chú thích, nhận chuỗi, template,
regex, rồi khớp mẫu trên mã đã bỏ chú thích. Thứ không chắc thì ghi vào «khong_xac_dinh», không đoán.

Bắt được:
  · process.env.X, process.env['X'], process.env?.X, import.meta.env.X, Bun.env.X; bí danh `const e = process.env`; destructuring
    `const { A, B = 'x', C: c } = process.env`.
  · Mặc định `?? 'x'`, `|| 'x'`; kiểu Number(), parseInt, parseFloat, `+x`, `=== 'true'`; bắt buộc khi `if (!process.env.X) throw`, hay đọc vào
    biến rồi `if (!v) throw`, assert(...). TS `!` không tính là bắt buộc.
  · @nestjs/config: <config>.get('X', mặc định), getOrThrow('X'), ConfigService<…>.
  · Hàm của chính repo bọc việc đọc (required(config, 'X'), read('X')…): tìm hàm có tham số tên được dùng để đọc env, rồi mọi chỗ gọi nó
    với tên hằng. Bắt buộc khi trong hàm có kiểm thiếu rồi throw. Hàm kiểu positive(v, 2000) trả tham số thứ hai khi thiếu: là mặc định.
  · Schema: zod (z.object, .optional(), .default()), envalid (cleanEnv, default, devDefault), joi (.required(), .default()), convict (env, default),
    thư viện env-var (.required(), .default()).
Bỏ: node_modules, dist, build, coverage, .next, out, test, tests, __tests__, __mocks__, fixtures, e2e; tệp *.spec.*, *.test.*, *.stories.*, *.d.ts.
Mỗi service là thư mục có package.json gần nhất.

Dùng: python3 doc_env_node.py <repo> [--json ra.json] [--toi-da-tep N] [--toi-da-byte N]
Đầu ra JSON: {"repo", "so_tep", "cat", "dich": [{"ten", "thu_muc", "bien": [{"ten", "bat_buoc", "dieu_kien", "mac_dinh", "kieu", "vi_tri", "cach"}],
"khong_xac_dinh": [{"vi_tri", "ma"}], "khai": {"<tệp .env.example>": [tên]}}]}. vi_tri là "<đường tương đối>:<dòng>".
"""
from __future__ import annotations

import argparse
import bisect
import json
import os
import re
import sys
from pathlib import Path

TOI_DA_TEP, TOI_DA_BYTE, TOI_DA_TONG = 8000, 1_000_000, 80_000_000
BO_THU_MUC = {"node_modules", "dist", "build", "coverage", ".next", ".nuxt", "out", ".turbo", ".git", ".cache", "test", "tests", "__tests__", "__mocks__",
              "fixtures", "__fixtures__", "e2e", "cypress", "playwright", "storybook-static", "vendor", ".venv"}
DUOI = (".js", ".mjs", ".cjs", ".jsx", ".ts", ".mts", ".cts", ".tsx")
BO_TEP = re.compile(r"\.(spec|test|e2e-spec|stories|story)\.[cm]?[jt]sx?$|\.d\.[cm]?ts$")
KHAI = re.compile(r"^\.env(\.[\w-]+)*\.(example|sample|template|dist)$")  # không bao giờ đọc .env, .env.local, .env.production
CONG_CU = re.compile(r"(?:^|/)(?:(?:vite|vitest|playwright|jest|webpack|rollup|eslint|babel|tsup|next|nuxt|svelte|astro|prettier|stylelint|tailwind|postcss|commitlint|karma|cypress|nest-cli)(?:\.[\w-]+)?\.config\.[cm]?[jt]s$|scripts/|\.storybook/)")  # đọc lúc dựng, thử, không phải lúc chạy
TEN = re.compile(r"^[A-Z][A-Z0-9_]*$")  # tên biến hằng ở chỗ gọi hàm bọc, ở schema
TEN_TRUY = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
NGUON = r"(?:process\s*\.\s*env|import\s*\.\s*meta\s*\.\s*env|Bun\s*\.\s*env)"
CACH_NGUON = {"process": "process.env", "import": "import.meta.env", "Bun": "Bun.env"}


# ── Quét chữ: bỏ chú thích (giữ xuống dòng), đánh dấu ký tự nằm trong chuỗi ──
def quet(s: str) -> tuple[str, bytearray]:
    """(mã đã bỏ chú thích, mặt nạ): mat[i] = 1 khi ký tự i nằm trong nội dung chuỗi hay regex (kể cả dấu nháy), 0 khi là mã."""
    ra, mat, n, i = list(s), bytearray(len(s)), len(s), 0
    tpl = []  # độ sâu ngoặc nhọn của từng ${ đang mở trong template
    truoc = ""  # ký tự mã có nghĩa gần nhất, để phân biệt regex với phép chia
    def trang(a, b):
        for k in range(a, b):
            if ra[k] != "\n":
                ra[k] = " "
    while i < n:
        c = s[i]
        if tpl and c == "}" and tpl[-1] == 0:
            tpl.pop(); mat[i] = 1; i += 1; i = chuoi_tpl(s, i, mat, tpl); truoc = "`"; continue  # } đóng ${…} thuộc chuỗi
        if c == "/" and i + 1 < n and s[i + 1] == "/":
            j = s.find("\n", i); j = n if j < 0 else j; trang(i, j); i = j; continue
        if c == "/" and i + 1 < n and s[i + 1] == "*":
            j = s.find("*/", i + 2); j = n if j < 0 else j + 2; trang(i, j); i = j; continue
        if c in "'\"":
            j = i + 1
            while j < n and s[j] != c and s[j] != "\n":
                j += 2 if s[j] == "\\" else 1
            j = min(j + 1, n)
            for k in range(i, j):
                mat[k] = 1
            i = j; truoc = c; continue
        if c == "`":
            i = chuoi_tpl(s, i + 1, mat, tpl, i); truoc = "`"; continue
        if c == "/" and (truoc == "" or truoc in "(,=:[!&|?{};+-*%<>~^" or re.search(r"\b(return|typeof|case|in|of|delete|void|throw|new|yield|await)\s*$", s[max(0, i - 12):i])):
            j, lop = i + 1, False
            while j < n and s[j] != "\n":
                if s[j] == "\\":
                    j += 2; continue
                if s[j] == "[":
                    lop = True
                elif s[j] == "]":
                    lop = False
                elif s[j] == "/" and not lop:
                    break
                j += 1
            if j < n and s[j] == "/":
                for k in range(i, j + 1):
                    mat[k] = 1
                i = j + 1; truoc = "/r"; continue
        if tpl:
            if c == "{":
                tpl[-1] += 1
            elif c == "}":
                tpl[-1] -= 1
        if not c.isspace():
            truoc = c
        i += 1
    return "".join(ra), mat


def chuoi_tpl(s, i, mat, tpl, dau=None):
    """Từ sau dấu ` (hay sau } của ${…}) tới hết phần chữ: dừng ở ` (đóng) hay ${ (mở biểu thức, đẩy tpl)."""
    if dau is not None:
        mat[dau] = 1
    n = len(s)
    while i < n:
        if s[i] == "\\":
            mat[i] = 1
            if i + 1 < n:
                mat[i + 1] = 1
            i += 2; continue
        if s[i] == "`":
            mat[i] = 1; return i + 1
        if s[i] == "$" and i + 1 < n and s[i + 1] == "{":
            mat[i] = mat[i + 1] = 1; tpl.append(0); return i + 2
        mat[i] = 1; i += 1
    return n


class Khop:
    __slots__ = ("m",)

    def __init__(self, m):
        self.m = m

    def group(self, *a):
        return self.m.group(*a)

    def end(self):
        return self.m.end() - self.m.start()


class Tep:
    def __init__(self, duong: str, chu: str):
        self.duong, self.goc = duong, chu
        self.ma, self.mat = quet(chu)
        self.dong = [i for i, c in enumerate(chu) if c == "\n"]

    def vi_tri(self, i: int) -> str:
        return f"{self.duong}:{bisect.bisect_left(self.dong, i) + 1}"

    def la_ma(self, i: int) -> bool:
        return 0 <= i < len(self.mat) and not self.mat[i]

    def tim(self, mau, tu=0, den=None):
        """(khớp, vị trí đầu) cho mỗi chỗ khớp bắt đầu ở mã (không ở chuỗi). khớp.end() là độ dài khớp, nên đầu + end() là vị trí cuối."""
        for m in (mau if hasattr(mau, "finditer") else re.compile(mau)).finditer(self.ma[tu:den] if den is not None else self.ma[tu:]):
            if self.la_ma(m.start() + tu):
                yield Khop(m), m.start() + tu

    def bo_trang(self, i: int) -> int:
        while i < len(self.ma) and self.ma[i].isspace():
            i += 1
        return i

    def hang(self, i: int):
        """Giá trị hằng bắt đầu ở i (sau khoảng trắng): (chữ, kiểu, cuối) hay None. Chuỗi trả nội dung, số bỏ dấu _."""
        i = self.bo_trang(i)
        if i >= len(self.ma):
            return None
        c = self.ma[i]
        if c in "'\"`" and self.mat[i]:
            j = i + 1
            while j < len(self.ma) and self.mat[j] and not (self.ma[j] == c and self.goc[j - 1] != "\\"):
                j += 1
            noi = self.goc[i + 1:j]
            if c == "`" and "${" in noi:
                return None
            return noi, "chuoi", j + 1
        m = re.match(r"-?(?:0[xX][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)\b", self.ma[i:])
        if m:
            return m.group(0).replace("_", ""), "so", i + m.end()
        m = re.match(r"(true|false|null|undefined)\b", self.ma[i:])
        if m:
            return m.group(1), "bool" if m.group(1) in ("true", "false") else "rong", i + m.end()
        return None

    def dong_ngoac(self, i: int) -> int:
        """i ở ngay sau dấu mở ( [ {: trả vị trí dấu đóng tương ứng (bỏ qua chuỗi), hay len."""
        sau = 1
        while i < len(self.ma):
            if self.la_ma(i):
                c = self.ma[i]
                if c in "([{":
                    sau += 1
                elif c in ")]}":
                    sau -= 1
                    if sau == 0:
                        return i
            i += 1
        return len(self.ma)

    def tach(self, a: int, b: int):
        """Các đoạn cách nhau bằng dấu phẩy ở độ sâu 0 trong [a, b): [(đầu, cuối)]."""
        ra, sau, dau = [], 0, a
        for i in range(a, b):
            if not self.la_ma(i):
                continue
            c = self.ma[i]
            if c in "([{":
                sau += 1
            elif c in ")]}":
                sau -= 1
            elif c == "," and sau == 0:
                ra.append((dau, i)); dau = i + 1
        if self.ma[dau:b].strip():
            ra.append((dau, b))
        return ra

    def het_bieu_thuc(self, i: int) -> int:
        """Cuối biểu thức bắt đầu ở i: tới , ; ) ] } ở độ sâu 0, hay xuống dòng khi ngoặc đã đóng hết."""
        sau = 0
        while i < len(self.ma):
            if self.la_ma(i):
                c = self.ma[i]
                if c in "([{":
                    sau += 1
                elif c in ")]}":
                    if sau == 0:
                        return i
                    sau -= 1
                elif c in ",;" and sau == 0:
                    return i
                elif c == "\n" and sau == 0 and not re.match(r"\s*(\?\?|\|\||&&|\?|:|\.)", self.ma[i:]):
                    return i
            i += 1
        return i


class Bien:
    def __init__(self, ten):
        self.ten, self.bat_buoc, self.dieu_kien, self.mac_dinh, self.kieu, self.vi_tri, self.cach, self.chac = ten, False, None, [], None, [], [], True

    def them(self, vi_tri, cach, bat_buoc=False, mac_dinh=None, kieu=None, dieu_kien=None, chac=False):
        self.chac = self.chac and bool(chac)  # AC-780: mọi chỗ đọc đều chắc chắn có giá trị lùi khi trống; một chỗ không chắc là không
        if vi_tri not in self.vi_tri:
            self.vi_tri.append(vi_tri)
        if cach not in self.cach:
            self.cach.append(cach)
        if bat_buoc and (not self.bat_buoc or self.dieu_kien and not dieu_kien):
            self.bat_buoc, self.dieu_kien = True, dieu_kien
        if mac_dinh is not None and mac_dinh not in self.mac_dinh:
            self.mac_dinh.append(mac_dinh)
        if kieu and not self.kieu:
            self.kieu = kieu

    def ra(self):
        cc = all(CONG_CU.search(v.rsplit(":", 1)[0]) for v in self.vi_tri)
        return {"ten": self.ten, **({"chi_cong_cu": True} if cc else {}), **({"chac": True} if self.chac else {}), "bat_buoc": self.bat_buoc, "dieu_kien": self.dieu_kien, "mac_dinh": self.mac_dinh[0] if self.mac_dinh else None,
                **({"mac_dinh_khac": self.mac_dinh[1:]} if len(self.mac_dinh) > 1 else {}), "kieu": self.kieu, "vi_tri": self.vi_tri, "cach": self.cach}


# ── Ngữ cảnh quanh một chỗ đọc: mặc định, kiểu, bắt buộc ──
KIEU_TRUOC = [(re.compile(r"\b(?:Number|parseFloat)\s*\(\s*$"), "so"), (re.compile(r"\bparseInt\s*\(\s*$"), "so"), (re.compile(r"(?:^|[=(,:?\s])\+\s*$"), "so"),
              (re.compile(r"\bBoolean\s*\(\s*$"), "bool"), (re.compile(r"\bJSON\s*\.\s*parse\s*\(\s*$"), "json")]


def ngu_canh(t: Tep, s: int, e: int):
    """(mặc định, kiểu, bắt buộc, điều kiện) của chỗ đọc env trong [s, e)."""
    mac, kieu, bat, dk = None, None, False, None
    j = t.bo_trang(e)
    if t.ma.startswith("!", j) and not t.ma.startswith("!=", j):  # TS non-null: không phải bằng chứng bắt buộc
        j = t.bo_trang(j + 1)
    m = re.match(r"\s*(?:\?\.\s*)?(?:trim|toLowerCase|toUpperCase)\s*\(\s*\)", t.ma[j:])
    if m:
        j = t.bo_trang(j + m.end())
    if t.ma.startswith("??", j) or (t.ma.startswith("||", j) and not t.ma.startswith("||=", j)):
        h = t.hang(j + 2)
        if h and h[1] != "rong":
            mac, kieu = h[0], kieu or ("so" if h[1] == "so" else "bool" if h[1] == "bool" else None)
        elif re.match(r"\s*\(?\s*\(\s*\)\s*=>\s*\{\s*throw\b|\s*(?:throw\w*|fail\w*|missing\w*)\s*\(", t.ma[j + 2:]):
            bat = True
    m = re.match(r"\s*[!=]==?\s*(['\"])(true|false|1|0)\1", t.ma[j:])
    if m:
        kieu = "bool"
    if re.match(r"\s*(?:\?\.\s*)?split\s*\(", t.ma[j:]):
        kieu = "danh_sach"
    lui = t.ma[max(0, s - 40):s]
    for mau, k in KIEU_TRUOC:
        if mau.search(lui):
            kieu = kieu or k
    # if (!process.env.X) throw …  /  assert(process.env.X)
    if re.search(r"\bif\s*\(\s*!\s*$", lui):
        bat, dk = kiem_throw(t, s) or (bat, dk)
    if re.search(r"\b(?:assert(?:\.ok)?|invariant|assertDefined)\s*\(\s*$", lui):
        bat = True
    return mac, kieu, bat, dk


def kiem_throw(t: Tep, i: int):
    """i ở trong điều kiện của một if: (True, điều kiện phụ) nếu nhánh đúng của if có throw (hay process.exit)."""
    a = t.ma.rfind("(", 0, i)
    while a > 0 and not re.search(r"\bif\s*$", t.ma[max(0, a - 6):a]):
        a = t.ma.rfind("(", 0, a)
    if a <= 0:
        return None
    b = t.dong_ngoac(a + 1)
    dk = t.ma[a + 1:b]
    k = t.bo_trang(b + 1)
    than = t.ma[k + 1:t.dong_ngoac(k + 1)] if t.ma.startswith("{", k) else t.ma[k:t.het_bieu_thuc(k)]
    if not re.search(r"\bthrow\b|process\s*\.\s*exit\s*\(", than):
        return None
    phu = re.sub(r"\s+", " ", dk).strip()
    return True, (phu if re.search(r"&&|\|\|", phu) else None)


def gan_bien(t: Tep, s: int, e: int):
    """Chỗ đọc là vế phải của `const|let|var v = …` (không mặc định): tên v, để tìm `if (!v) throw` phía sau."""
    m = re.search(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=\s*$", t.ma[max(0, s - 120):s])
    if not m:
        return None
    j = t.bo_trang(e)
    return m.group(1) if t.ma[j:j + 1] in (";", "\n", "") or t.ma.startswith("?.", j) or re.match(r"\?\.?\s*(trim|toLowerCase)\b|\.trim\b", t.ma[j:]) or j >= len(t.ma) or t.ma[j] in ";\n" else None


def bat_buoc_sau(t: Tep, v: str, tu: int, xa=1200):
    """Sau chỗ gán v: có `if (!v …) throw` hay `if (v === undefined|null|'') throw` trong khoảng xa ký tự."""
    for m, i in t.tim(r"\bif\s*\(\s*(?:!\s*" + re.escape(v) + r"\b|" + re.escape(v) + r"\s*(?:===?\s*(?:undefined|null|''|\"\")|==\s*null))", tu, tu + xa):
        k = kiem_throw(t, i + m.end() - 1)
        if k:
            return k
    return None


class Doc:
    def __init__(self, goc: Path):
        self.goc, self.bien, self.dong_dong = goc, {}, []  # bien: thư mục service -> {tên: Bien}
        self.khong_xd = {}

    def ghi(self, dv, ten, t, i, cach, **k):
        self.bien.setdefault(dv, {}).setdefault(ten, Bien(ten)).them(t.vi_tri(i), cach, **k)

    def dong(self, dv, t, i, ma):
        self.khong_xd.setdefault(dv, []).append({"vi_tri": t.vi_tri(i), "ma": re.sub(r"\s+", " ", ma).strip()[:120]})


# ── AC-780: «trống thì chắc chắn có giá trị lùi». Chỉ nhận dạng đã liệt kê; dạng khác là không chắc, để người dùng được nhắc ──
XEN = re.compile(r"\s*(?:\?\.|\.)\s*(?:trim|toLowerCase|toUpperCase)\s*\(\s*\)")
DUNG = re.compile(r"\bthrow\b|process\s*\.\s*exit\b")


def ma_trong(t: Tep, a: int, b: int) -> str:
    """Mã trong [a, b), chữ trong chuỗi, regex thay bằng \\x01, giữ nguyên độ dài. vd: `v ? 'a:b' : 1` → `v ? ····· : 1`"""
    return "".join("\x01" if t.mat[i] else t.ma[i] for i in range(a, min(b, len(t.ma))))


def ham_chua(t: Tep, i: int, bao):
    """(tham số, đầu thân, cuối thân) của hàm có tên, trong cùng, chứa vị trí i; ngoài mọi hàm thì None."""
    nho = bao.setdefault("ham_tep", {})
    if id(t) not in nho:
        nho[id(t)] = cac_ham(t)
    return max(((ts, a, b) for _, ts, a, b in nho[id(t)] if a <= i < b), key=lambda x: x[1], default=None)


def gia_tri_that(t: Tep, i: int, e: int, md=None) -> bool:
    """[i, e) đúng là một giá trị: chuỗi khác trống, số, true/false, mẫu có chữ, hằng khai một lần cùng tệp, hay tham số md.
    vd: `'x'`, `30`, `MD` (const MD = 30) → True; `undefined`, `''`, `bao(k)`, `MD` nhập từ tệp khác → False"""
    i = t.bo_trang(i)
    chu, h = t.ma[i:e].strip(), t.hang(i)
    if md and chu == md:
        return True
    if h:
        return h[1] != "rong" and bool(h[0].strip()) and not t.ma[h[2]:e].strip()
    if re.fullmatch(r"`[^`]*`", chu):
        return bool(re.sub(r"\$\{[^{}]*\}", "", chu[1:-1]).strip())
    khai = [(k + m.end(), m.group(1)) for m, k in t.tim(r"\b(const|let|var)\s+" + re.escape(chu) + r"\s*(?::[^=;\n]+)?=(?!=)")] if TEN_TRUY.match(chu) else []
    if len(khai) != 1 or khai[0][1] != "const" or any(chu in ts for _, ts, a, b in cac_ham(t) if a <= i < b):
        return False
    h = t.hang(khai[0][0])
    return bool(h and h[1] != "rong" and h[0].strip() and re.match(r"[ \t]*(?:;|\n|$)", t.ma[h[2]:]))


def lui_chac(t: Tep, s: int, e: int, b: int, md=None) -> bool:
    """Chỗ đọc env [s, e) trong hàm hết ở b: trống thì chắc chắn dùng giá trị lùi (md: tên tham số mặc định của hàm bọc).
    Nhận `env ?? 'x'`; hay `const v = env` mà lần đầu dùng v là `if (!v) return 'x'`, `return v ?? 'x'`, `return v [&& …] ? … : 'x'`, `return R.test(v) ? … : 'x'`.
    vd: `const v = env[k]; return v ? v : 'x'` → True; `… if (!v) throw …`, `return thu ? v : 'x'`, `return v ? v : undefined` → False"""
    j = e
    while (m := XEN.match(t.ma, j)):
        j = m.end()
    m = re.match(r"\s*(?:\?\?|\|\|)(?!=)", t.ma[j:b])
    if m:
        return gia_tri_that(t, j + m.end(), min(t.het_bieu_thuc(j + m.end()), b), md)
    gan = re.search(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;]+)?=\s*$", t.ma[max(0, s - 120):s])
    if not gan or not re.match(r"[ \t]*(?:;|\n|$)", t.ma[j:]):
        return False
    v, k = gan.group(1), j
    sau = ma_trong(t, k, b)
    dau = re.search(r"(?<![\w$.])" + re.escape(v) + r"(?![\w$])", sau)
    if not dau:
        return False
    truoc, p = sau[:dau.start()], k + dau.end()
    cau = re.search(r"\bif\s*\(\s*!\s*$|\breturn\s*(?:(?:[\w$.]+|\x01+)\s*\.\s*test\s*\(\s*)?$", truoc)
    nen = truoc[:cau.start()].rstrip() if cau else ""
    if not cau or nen.count("{") != nen.count("}") or re.search(r"\b(?:else|do)$", nen):
        return False
    if nen.endswith(")"):  # câu nằm ngay sau `if (…)`: chỉ chạy có điều kiện
        n, i = 0, len(nen)
        while i and (n or i == len(nen)):
            i -= 1
            n += (nen[i] == ")") - (nen[i] == "(")
        if re.search(r"\b(?:if|for|while)\s*$", nen[:i]):
            return False
    if truoc[cau.start():].startswith("if"):
        m = re.match(r"\s*\)\s*\{?\s*return\b", t.ma[p:b])
        return bool(m) and gia_tri_that(t, p + m.end(), min(t.het_bieu_thuc(p + m.end()), b), md)
    het = min(t.het_bieu_thuc(t.bo_trang(k + cau.start() + 6)), b)  # sau chữ return
    m = re.match(r"\s*(?:\?\?|\|\|)(?!=)", t.ma[p:het])
    if m:
        return gia_tri_that(t, p + m.end(), het, md)
    bt, thu = ma_trong(t, p, het), cau.group(0).rstrip().endswith("(")
    hoi = re.search(r"\?(?![.?])", bt)
    if not hoi or not re.fullmatch(r"\s*\)\s*" if thu else r"\s*(?:&&(?:(?!\|\|)[\s\S])*)?", bt[:hoi.start()]):
        return False
    n = 0
    for m in re.finditer(r"\?(?![.?])|(?<!\?):", bt[hoi.end():]):
        n += 1 if m.group(0) == "?" else -1
        if n < 0:
            return gia_tri_that(t, p + hoi.end() + m.end(), het, md)
    return False


def so_chac(t: Tep, s: int, e: int, a: int, b: int) -> bool:
    """Chỗ đọc chỉ để so với chữ, trống thì coi như tắt: `return X === '1' [&& …]`, hay `if (X === '1' [&& …]) {…}` không có else và phần sau của hàm không dừng.
    vd: `return env.X === '1'` → True; `if (env.X === 's3') {…} else throw …`, `if (env.X !== '1') throw …` → False"""
    j = e
    while (m := XEN.match(t.ma, j)):
        j = m.end()
    m = re.match(r"\s*(===?|!==?)\s*", t.ma[j:b])
    h = t.hang(j + m.end()) if m else None
    if not h or not h[0].strip() or h[1] != "chuoi" or m.group(1)[0] == "!" and h[0] not in ("false", "0", "off", "no"):
        return False
    truoc = ma_trong(t, a, s)
    trong_if = re.search(r"\bif\s*\(\s*$", truoc)
    if not trong_if and truoc.strip() and not re.search(r"\breturn\s*$", truoc):
        return False
    het = t.dong_ngoac(s) if trong_if else t.het_bieu_thuc(s)
    if not re.fullmatch(r"\s*(?:&&(?:(?!\|\||\?(?![.?]))[\s\S])*)?", ma_trong(t, h[2], min(het, b))):
        return False
    if not trong_if:
        return True
    k = t.bo_trang(het + 1)
    het = t.dong_ngoac(k + 1) + 1 if t.ma.startswith("{", k) else t.het_bieu_thuc(k)
    sau = ma_trong(t, het, b)
    return m.group(1)[0] == "=" and not re.match(r"\s*;?\s*else\b", sau) and not DUNG.search(sau)


def ten_ba_ngoi(t: Tep, v: str, i: int) -> list:
    """Tên hằng mà biến v nhận qua `? :`, khai gần nhất trước i, trong khối còn mở và trong thân hàm có tham số trùng tên v (nếu có).
    vd: `const v = c ? 'A_X' : 'B_X'` rồi `process.env[v]` → ['A_X', 'B_X']; v là tham số hay không phải `? :` → []"""
    n = r"(?<![\w$.])" + re.escape(v) + r"(?![\w$])"
    che = t.tim(rf"(?:\([^()]*{n}[^()]*\)\s*(?::[^=;{{}}()]+)?|{n}\s*)(?:=>\s*)?\{{", 0, i)  # thân hàm có tham số tên v
    tu = max((k for m, k in che if t.dong_ngoac(k + m.end()) >= i and not re.search(r"\b(?:if|for|while|switch)\s*$", t.ma[max(0, k - 9):k])), default=0)
    dau = [k + m.end() for m, k in t.tim(r"\b(?:const|let|var)\s+" + re.escape(v) + r"\s*(?::[^=\n]+)?=(?![=>])", tu, i) if t.dong_ngoac(k) >= i]
    bt = t.ma[dau[-1]:t.het_bieu_thuc(dau[-1])] if dau else ""
    return [x[1] for x in re.findall(r"[?:]\s*(['\"])([A-Z][A-Z0-9_]*)\1", bt)] if "?" in bt else []


def doc_truc_tiep(d: Doc, dv, t: Tep, bao):
    """process.env.X, ['X'], ?.X, bí danh, destructuring; dynamic thì ghi không xác định. Tham số là đối tượng env (env: NodeJS.ProcessEnv,
    = process.env, hay chỗ gọi truyền process.env vào) đọc như process.env, chỉ trong thân hàm đó."""
    bi = {m.group(1) for m, _ in t.tim(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=;]+)?=\s*" + NGUON + r"\s*(?:as\b[^;\n]*)?[;\n]")}
    pv = bao.get("doi_tuong", {}).get(id(t), [])  # [(tên tham số, đầu thân, cuối thân)]
    ten_pv = {x[0] for x in pv}
    nguon = NGUON if not (bi | ten_pv) else r"(?:" + NGUON + r"|\b(?:" + "|".join(map(re.escape, sorted(bi | ten_pv))) + r")\b)"
    trong = lambda ten, i: ten in bi or any(x[0] == ten and x[1] <= i < x[2] for x in pv)
    for m, s in t.tim(nguon + r"\s*(\?\.\s*\[|\[|\?\.|\.)\s*"):
        if s > 0 and (t.ma[s - 1] in ".$" or t.ma[s - 1].isalnum() or t.ma[s - 1] == "_"):
            continue
        goc0 = re.match(r"[A-Za-z_$][\w$]*", m.group(0)).group(0)
        if goc0 not in ("process", "import", "Bun") and not trong(goc0, s):
            continue
        moc, k = m.group(1).replace(" ", ""), s + m.end()
        cach = CACH_NGUON.get(goc0, ("bi-danh:" if goc0 in bi else "tham-so:") + goc0)
        if "[" in moc:
            h = t.hang(k)
            b = t.dong_ngoac(k)
            bt = t.ma[k:b].strip()
            if h and h[1] == "chuoi" and TEN_TRUY.match(h[0]) and t.ma[t.bo_trang(h[2]):t.bo_trang(h[2]) + 1] == "]":
                ten, e = h[0], t.bo_trang(h[2]) + 1
            elif bt in bao.get("hang", {}):
                ten, e = bao["hang"][bt], b + 1
            else:
                if TEN_TRUY.match(bt) and re.search(r"(?:\(\s*(?:[\w$]+\s*(?::[^,)]*)?,\s*)*" + re.escape(bt) + r"\b[^)]*\)|\b" + re.escape(bt) + r")\s*=>\s*$", t.ma[max(0, s - 80):s]):
                    continue  # (n) => process.env[n]: hàm đọc truyền cho hàm bọc, tên nằm ở chỗ gọi
                chon = ten_ba_ngoi(t, bt, s) if TEN_TRUY.match(bt) else []
                if chon:
                    ham = ham_chua(t, s, bao)
                    for ten in chon:
                        d.ghi(dv, ten, t, s, "chon:" + bt, chac=ham and lui_chac(t, s, b + 1, ham[2]))
                    continue
                if not bao.get("ham_doc") or not any(p in t.ma[k:b] for p in bao["ham_doc"].get(id(t), ())):
                    d.dong(dv, t, s, t.goc[s:b + 1])
                continue
        else:
            mm = re.match(r"[A-Za-z_$][\w$]*", t.ma[k:])
            if not mm or not TEN.match(mm.group(0)):
                continue
            ten, e = mm.group(0), k + mm.end()
        mac, kieu, bat, dk = ngu_canh(t, s, e)
        ham = ham_chua(t, s, bao) if cach.startswith("tham-so:") else None
        chac = bool(mac) or bool(ham) and (lui_chac(t, s, e, ham[2]) or so_chac(t, s, e, ham[1], ham[2]))
        v = gan_bien(t, s, e) if not (bat or mac) else None
        if v:
            r = bat_buoc_sau(t, v, e)
            if r:
                bat, dk = r
        mac = mac if mac is not None else mac_dinh_ham(t, s, e, bao)
        d.ghi(dv, ten, t, s, cach, bat_buoc=bat, mac_dinh=mac, kieu=kieu, dieu_kien=dk, chac=chac)
    for m, s in t.tim(r"\b(?:const|let|var)\s*\{"):
        a = s + m.end()
        b = t.dong_ngoac(a)
        mm = re.match(r"\s*(?::\s*[^=]+)?=\s*(" + NGUON + r"|[A-Za-z_$][\w$]*\b(?!\s*[.(\[]))", t.ma[b + 1:])
        if not mm or not (re.match(NGUON, mm.group(1)) or trong(mm.group(1), s)):
            continue
        g1 = mm.group(1).split(".")[0].strip()
        cach = CACH_NGUON.get(g1, "tham-so:" + g1) + " (destructuring)"
        for x, y in t.tach(a, b):
            muc = t.ma[x:y].strip()
            if muc.startswith("..."):
                d.dong(dv, t, x, "..." + muc[3:] + " = env: phần còn lại của env, không biết tên")
                continue
            mt = re.match(r"([A-Za-z_$][\w$]*)\s*(?::\s*([A-Za-z_$][\w$]*))?\s*(?:=\s*)?", muc)
            if not mt:
                continue
            ten, bi_danh = mt.group(1), mt.group(2) or mt.group(1)
            mac = None
            if "=" in muc:
                h = t.hang(x + (len(t.ma[x:y]) - len(t.ma[x:y].lstrip())) + muc.index("=") + 1)
                mac = h[0] if h and h[1] != "rong" else None
            r = bat_buoc_sau(t, bi_danh, b) if mac is None else None
            d.ghi(dv, ten, t, x, cach, bat_buoc=bool(r), mac_dinh=mac, dieu_kien=r[1] if r else None)


def doc_danh_sach(d: Doc, dv, t: Tep, bao):
    """['A', 'B'].map((k) => config.get(k) | process.env[k] | hàm bọc(k)): mỗi tên trong mảng là một biến."""
    for m, s in t.tim(r"\]\s*\.\s*(?:map|forEach|filter|flatMap|some|every|reduce)\s*\(\s*(?:async\s*)?\(?\s*([A-Za-z_$][\w$]*)"):
        k, a0 = m.group(1), s + m.end()
        than = t.ma[a0:t.dong_ngoac(a0 - len(m.group(0)) + m.group(0).index("(") + 1)]
        ke = re.escape(k)
        mau = [NGUON + r"\s*(?:\?\.)?\s*\[\s*" + ke + r"\s*\]", r"\.\s*(?:get|getOrThrow)\s*(?:<[^>()]*>)?\s*\(\s*" + ke + r"\s*[,)]"]
        mau += [r"(?<![\w$.])" + re.escape(w) + r"\s*\((?:[^,()]*,){" + str(y[0]) + r"}\s*" + ke + r"\s*[,)]" for w, ys in bao["bao"].items() for y in thay(t, w, ys)]
        if not any(re.search(q, than) for q in mau):
            continue
        o = s  # mở ngoặc vuông tương ứng
        sau = 0
        while o > 0:
            o -= 1
            if t.la_ma(o) and t.ma[o] == "]":
                sau += 1
            elif t.la_ma(o) and t.ma[o] == "[":
                if sau == 0:
                    break
                sau -= 1
        bat = bool(re.search(r"getOrThrow", than))
        for x, y in t.tach(o + 1, s):
            h = t.hang(x)
            if h and h[1] == "chuoi" and TEN.match(h[0]):
                d.ghi(dv, h[0], t, t.bo_trang(x), "danh-sach", bat_buoc=bat)


def mac_dinh_ham(t: Tep, s: int, e: int, bao):
    """Chỗ đọc là tham số thứ i của một hàm trả tham số thứ j khi thiếu (positive(v, 2000)): hằng ở vị trí j là mặc định."""
    m = re.search(r"([A-Za-z_$][\w$]*)\s*\(\s*$", t.ma[max(0, s - 60):s])
    if not m or m.group(1) not in bao.get("du_phong", {}):
        return None
    a = s - (len(t.ma[max(0, s - 60):s]) - m.end())
    b = t.dong_ngoac(a)
    doi = t.tach(a, b)
    for i, j in bao["du_phong"][m.group(1)]:
        if i < len(doi) and j < len(doi) and doi[i][0] <= s < doi[i][1]:
            h = t.hang(doi[j][0])
            if h and h[1] != "rong":
                return h[0]
    return None


# ── Hàm của repo bọc việc đọc env ──
MAU_HAM = [
    r"\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^>(]*>)?\s*\(",
    r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:function\s*)?(?:<[^>(]*>)?\s*\(",
    r"(?m)^\s*(?:(?:public|private|protected|static|async|readonly|override)\s+)*([A-Za-z_$][\w$]*)\s*(?:<[^>(]*>)?\s*\((?=[^)]*\)\s*(?::[^{;]+)?\{)",
]
TU_KHOA = {"if", "for", "while", "switch", "catch", "return", "function", "constructor", "super", "new", "typeof", "await"}


def cac_ham(t: Tep):
    """(tên, [tham số], thân đầu, thân cuối) cho mỗi hàm khai trong tệp."""
    ra = []
    for mau in MAU_HAM:
        for m, s in t.tim(mau):
            ten = m.group(1)
            if ten in TU_KHOA:
                continue
            a = s + m.end()
            b = t.dong_ngoac(a)
            ts = []
            for x, y in t.tach(a, b):
                mt = re.match(r"\s*(?:public |private |protected |readonly )*\.{0,3}([A-Za-z_$][\w$]*)", t.ma[x:y])
                ts.append(mt.group(1) if mt else None)
            k = t.bo_trang(b + 1)
            mr = re.match(r"(?::\s*[^={;]*)?\s*(=>)?\s*", t.ma[k:])
            k = t.bo_trang(k + (mr.end() if mr else 0))
            if t.ma.startswith("{", k):
                ra.append((ten, ts, k + 1, t.dong_ngoac(k + 1)))
            elif mr and mr.group(1):
                ra.append((ten, ts, k, t.het_bieu_thuc(k)))
            else:
                continue
            KHAI_TS[(id(t), ra[-1][2])] = t.ma[a:b]
    return ra


DOC_THAN = [(re.compile(NGUON + r"\s*(?:\?\.)?\s*\[\s*([A-Za-z_$][\w$]*)\s*\]"), None), (re.compile(r"(?:(?:\bthis|[A-Za-z_$][\w$]*)\s*\.\s*)*([A-Za-z_$][\w$]*)\s*\.\s*(get|getOrThrow)\s*(?:<[^>()]*>)?\s*\(\s*([A-Za-z_$][\w$]*)\s*[,)]"), "get")]
NGUOI_CONFIG = re.compile(r"conf|cfg|^env$", re.I)  # Map.get(name), cache.get(name) không phải đọc env
GOI = re.compile(r"(?:(?<=\bthis\.)|(?<![\w$.]))([A-Za-z_$][\w$]*)\s*(?:<[^>()]*>)?\s*\(")  # hàm, hay phương thức gọi qua this.
TRA_VE = re.compile(r"(?:\?\?|\|\||:|\breturn)\s*([A-Za-z_$][\w$]*)\s*[;)}\n]")


def doc_ham_bao(tep: list[Tep]):
    """Hàm bọc: tên -> [(vị trí tham số tên, vị trí tham số mặc định hay None, bắt buộc, điều kiện)]; du_phong: tên -> [(i, j)].
    Một tham số p là tên biến khi thân hàm đọc env bằng nó: process.env[p], <x>.get(p) / getOrThrow(p), q(p) với q là tham số đọc
    (read, env, get…), hay gọi một hàm bọc đã biết với p ở đúng chỗ tên. Mỗi thân hàm quét một lần, biểu thức chính quy dựng sẵn."""
    bao, du_phong, ham_doc = {}, {}, {}
    danh = [(t, h) for t in tep for h in cac_ham(t)]
    truyen, truyen_doc = {}, {}  # tên hàm -> vị trí tham số mà có chỗ gọi truyền process.env (đối tượng) hay (n) => process.env[n] (hàm đọc)
    for t in tep:
        if not re.search(NGUON, t.ma):
            continue
        for m, s in t.tim(GOI):
            a = s + m.end()
            for vi, (x, y) in enumerate(t.tach(a, t.dong_ngoac(a))):
                chu = t.ma[x:y]
                if re.fullmatch(r"\s*" + NGUON + r"\s*(?:as\s+[\w.<>, ]+)?\s*", chu):
                    truyen.setdefault(m.group(1), set()).add(vi)
                elif "=>" in chu and re.search(NGUON + r"\s*(?:\?\.)?\s*\[", chu):
                    truyen_doc.setdefault(m.group(1), set()).add(vi)
    doc_tai = {}  # id tệp -> [(tham số đọc, đầu thân, cuối thân)]
    doc_cu = {}  # (id tệp, đầu thân) -> [(tham số, vị trí khớp, cuối khớp, bắt buộc)] từ đọc trực tiếp
    for t, (ten, ts, a, b) in danh:
        kt = khai_ts(t, a)  # tham số hàm đọc: tên có env, hay khai kiểu, mặc định có Env, ProcessEnv, ConfigService, process.env
        for vq, q in enumerate(ts):
            if q and (vq in truyen_doc.get(ten, ()) or re.search(r"env", q, re.I) or re.search(r"\b" + re.escape(q) + r"\s*\??\s*(?::\s*[^,]*?(?:\w*Env\w*|ConfigService)\b|(?::[^,=]*)?=\s*[^,]*?" + NGUON + ")", kt)):
                doc_tai.setdefault(id(t), []).append((q, a, b))  # gọi thẳng tham số đọc: read('DB_POOL_MAX') trong thân hàm
    for t, (ten, ts, a, b) in danh:
        than, ra = t.ma[a:b], []
        if not any(ts):
            continue
        for mau, loai in DOC_THAN:
            for x in mau.finditer(than):
                if t.la_ma(a + x.start()):
                    if loai and not NGUOI_CONFIG.search(x.group(1)):
                        continue
                    q = x.group(3) if loai else x.group(1)
                    ra.append((q, x.start(), x.end(), bool(loai) and x.group(2) == "getOrThrow"))
        doc_ts = {q for q, x0, x1 in doc_tai.get(id(t), []) if x0 <= a and b <= x1 and q not in ts or (x0, x1) == (a, b)}  # của mình, hay của hàm bao ngoài
        for x in GOI.finditer(than):
            if x.group(1) in doc_ts and t.la_ma(a + x.start()):
                k = a + x.end()
                mm = re.match(r"\s*([A-Za-z_$][\w$]*)\s*[,)]", t.ma[k:])
                if mm:
                    ra.append((mm.group(1), x.start(), x.end() + mm.end(), False))
        doc_cu[(id(t), a)] = ra
    for _ in range(4):  # hàm bọc gọi hàm bọc: lặp tới khi đứng yên
        moi = False
        for t, (ten, ts, a, b) in danh:
            than = t.ma[a:b]
            ra = list(doc_cu.get((id(t), a), []))
            if bao:
                for x in GOI.finditer(than):
                    w = x.group(1)
                    if w in bao and w != ten and t.la_ma(a + x.start()):
                        k = a + x.end()
                        doi = t.tach(k, t.dong_ngoac(k))
                        for y in thay(t, w, bao[w]):
                            if y[0] < len(doi):
                                q = t.ma[doi[y[0]][0]:doi[y[0]][1]].strip()
                                if TEN_TRUY.match(q):
                                    ra.append((q, x.start(), doi[y[0]][1] - a, y[2]))
            for vi, p in enumerate(ts):
                if not p or any(y[0] == vi and y[4] == t.duong for y in bao.get(ten, [])):
                    continue
                trung = next((r for r in ra if r[0] == p), None)
                if not trung:
                    continue
                _, x0, x1, bat = trung
                dk = None
                doan = re.escape(than[x0:x1].rstrip(",) "))
                gan = re.search(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=\s*[^;\n]*?" + doan, than)
                if not bat and gan:
                    ds_bien = [gan.group(1)]  # biến dẫn xuất: const raw = read(name); const value = String(raw); if (!value.trim()) throw
                    for g2 in re.finditer(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=\s*[^;\n]*\b" + re.escape(gan.group(1)) + r"\b", than[gan.end():]):
                        ds_bien.append(g2.group(1))
                    for v in ds_bien:
                        r = bat_buoc_sau(t, v, a + gan.end(), b - a - gan.end())
                        if r:
                            bat, dk = r
                            break
                if not bat:
                    ki = re.search(r"\bif\s*\(\s*!\s*" + doan, than)
                    r = kiem_throw(t, a + ki.end() - 1) if ki else None
                    if r:
                        bat, dk = r
                md = None
                tra = {m.group(1) for m in TRA_VE.finditer(than)}
                for vj, q in enumerate(ts):
                    if q and vj != vi and (q in tra or re.search(r"\.\s*get\s*(?:<[^>()]*>)?\s*\(\s*" + re.escape(p) + r"\s*,\s*" + re.escape(q) + r"\b", than)):
                        md = vj
                bao.setdefault(ten, []).append((vi, md, bat, dk, t.duong))
                ham_doc.setdefault(id(t), set()).add(p)
                moi = True
        if not moi:
            break
    for t, (ten, ts, a, b) in danh:  # hàm dự phòng: positive(value, fallback) trả fallback khi value thiếu
        than = t.ma[a:b]
        tra = {m.group(1) for m in TRA_VE.finditer(than)}
        dung = set(re.findall(r"[A-Za-z_$][\w$]*", than)) if tra & set(ts) else set()
        for vi, p in enumerate(ts):
            for vj, q in enumerate(ts):
                if p and q and vi != vj and q in tra and p in dung:
                    du_phong.setdefault(ten, []).append((vi, vj))
    # tham số là đối tượng env: kiểu ProcessEnv / ImportMetaEnv, mặc định = process.env, hay chỗ gọi nào đó truyền process.env vào đúng vị trí
    doi_tuong = {}
    for t, (ten, ts, a, b) in danh:
        for vi, p in enumerate(ts):
            if not p:
                continue
            kieu = re.search(r"\b" + re.escape(p) + r"\s*\??\s*:\s*(?:NodeJS\s*\.\s*)?(?:ProcessEnv|ImportMetaEnv)\b|\b" + re.escape(p) + r"\s*(?::[^=,)]*)?=\s*" + NGUON, khai_ts(t, a))
            if kieu or vi in truyen.get(ten, ()):
                doi_tuong.setdefault(id(t), []).append((p, a, b))
    hang, trung = {}, set()  # export const X_ENV = 'TEN': một tên một giá trị trong cả repo, trùng mà khác giá trị thì bỏ
    for t in tep:
        for m, s in t.tim(r"\b(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*(?::\s*string\s*)?=\s*"):
            h = t.hang(s + m.end())
            if h and h[1] == "chuoi" and TEN.match(h[0]) and "_" in h[0] and t.ma[t.bo_trang(h[2]):t.bo_trang(h[2]) + 1] in (";", "\n", "") :
                if hang.get(m.group(1), h[0]) != h[0]:
                    trung.add(m.group(1))
                hang[m.group(1)] = h[0]
    for x in trung:
        hang.pop(x, None)
    khai = {}  # (tệp, tên hàm) → mọi lần khai, để doc_goi_bao soát thân hàm bọc
    for t, (ten, ts, a, b) in danh:
        khai.setdefault((t.duong, ten), []).append((t, ts, a, b))
    return {"khai": khai, "bao": bao, "du_phong": du_phong, "ham_doc": ham_doc, "doi_tuong": doi_tuong, "doc_tai": doc_tai, "hang": hang}


KHAI_TS = {}  # (id tệp, đầu thân) -> chữ khai tham số, cac_ham ghi


THAY = {}


def thay(t: Tep, ten: str, ys: list) -> list:
    k = (id(t), ten, len(ys))
    if k not in THAY:
        THAY[k] = _thay(t, ten, ys)
    return THAY[k]


def _thay(t: Tep, ten: str, ys: list) -> list:
    """Hàm bọc nào mà lời gọi ten(...) trong tệp t thật sự gọi tới: khai ngay trong t, hay t import ten từ tệp khai (đường tương đối, hay
    đường bí danh có cùng tên tệp cuối). Nhiều tệp có hàm trùng tên (exact, get, run) nên không ghép theo tên trần."""
    o = [y for y in ys if y[4] == t.duong]
    if o:
        return o
    ra = []
    if not ys or ten not in t.goc[:t.goc.rfind("import") + 4000 if "import" in t.goc else 0] and "require" not in t.goc:
        return []
    for m in re.finditer(r"import\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*['\"]([^'\"]+)['\"]|(?:const|let|var)\s*\{([^}]*)\}\s*=\s*require\s*\(\s*['\"]([^'\"]+)['\"]", t.goc):
        ten_ds, duong = (m.group(1), m.group(2)) if m.group(2) else (m.group(3), m.group(4))
        if not re.search(r"(?:^|[,\s])" + re.escape(ten) + r"(?:\s+as\s+[\w$]+)?\s*(?:,|$)", ten_ds.strip()):
            continue
        goc = os.path.normpath(os.path.join(os.path.dirname(t.duong), duong)) if duong.startswith(".") else None
        for y in ys:
            khai = re.sub(r"\.[cm]?[jt]sx?$", "", y[4])
            if goc and (khai == goc or khai == goc + "/index") or not goc and khai.rsplit("/", 1)[-1] in (duong.rsplit("/", 1)[-1], "index"):
                ra.append(y)
    return ra


def khai_ts(t: Tep, a: int) -> str:
    return KHAI_TS.get((id(t), a), "")


def ten_hang(t: Tep, x: int, y: int, bao):
    """Tên biến ở đối số [x, y): chuỗi hằng, hay một hằng khai ở đâu đó trong repo (const LESSON_STREAM_ENV = 'REDIS_STREAM_X')."""
    h = t.hang(x)
    if h and h[1] == "chuoi" and h[2] <= y and not t.ma[h[2]:y].strip():
        return h[0]
    q = t.ma[x:y].strip()
    return bao.get("hang", {}).get(q) if TEN_TRUY.match(q) else None


def tham_lui(khai: list, vi: int):
    """Vị trí tham số mà hàm bọc chắc chắn trả khi env trống; không chắc thì None. vd: f(k, md) { const v = process.env[k]; return v ? Number(v) : md }, 0 → 1"""
    if len(khai) != 1:
        return None
    t, ts, a, b = khai[0]
    doc_o = [x for x in DOC_THAN[0][0].finditer(t.ma[a:b]) if t.la_ma(a + x.start()) and x.group(1) == ts[vi]]
    return next((j for j, q in enumerate(ts) if q and j != vi and len(doc_o) == 1 and lui_chac(t, a + doc_o[0].start(), a + doc_o[0].end(), b, q)), None)


def doc_goi_bao(d: Doc, dv, t: Tep, bao):
    for q, a, b in bao.get("doc_tai", {}).get(id(t), []):
        for m, s in t.tim(r"(?<![\w$.])" + re.escape(q) + r"\s*\(", a, b):
            h = t.hang(s + m.end())
            if h and h[1] == "chuoi" and TEN.match(h[0]) and t.ma[t.bo_trang(h[2]):t.bo_trang(h[2]) + 1] == ")":
                e = t.bo_trang(h[2]) + 1
                mac, kieu, bat, dk = ngu_canh(t, s, e)
                d.ghi(dv, h[0], t, s, "ham-doc:" + q, bat_buoc=bat, mac_dinh=mac if mac is not None else mac_dinh_ham(t, s, e, bao), kieu=kieu, dieu_kien=dk)
    if not bao["bao"]:
        return
    for m, s in t.tim(GOI):
        ten = m.group(1)
        ys = thay(t, ten, bao["bao"].get(ten) or [])
        if not ys or re.search(r"\bfunction\s*\*?\s*$|\b(?:const|let|var)\s*$", t.ma[max(0, s - 12):s]):
            continue
        a = s + m.end()
        b = t.dong_ngoac(a)
        doi = t.tach(a, b)
        for vi, md, bat, dk, duong in ys:
            if vi >= len(doi):
                continue
            ten_b = ten_hang(t, doi[vi][0], doi[vi][1], bao)
            h = (ten_b,) if ten_b else None
            if not h:
                x = t.goc[doi[vi][0]:doi[vi][1]].strip()
                if ("`" in x or "+" in x) and re.search(r"[A-Z][A-Z0-9]*_|_[A-Z][A-Z0-9]+", x):  # tên ráp từ mảnh viết hoa: `SVC_${x}_URL`
                    d.dong(dv, t, s, t.goc[s:b + 1])
                continue
            if not TEN.match(h[0]):
                continue
            mac = None
            if md is not None and md < len(doi):
                hm = t.hang(doi[md][0])
                mac = hm[0] if hm and hm[1] != "rong" else None
            m2, kieu, bat2, dk2 = ngu_canh(t, s, b + 1)
            mac = mac if mac is not None else m2 if m2 is not None else mac_dinh_ham(t, s, b + 1, bao)
            d.ghi(dv, h[0], t, s, "ham:" + ten, bat_buoc=bat or bat2, mac_dinh=mac, kieu=kieu, dieu_kien=dk if bat else dk2,
                  chac=bool(m2) or (j := tham_lui(bao["khai"].get((duong, ten), []), vi)) is not None and j < len(doi) and gia_tri_that(t, *doi[j]))
            break


def doc_nest(d: Doc, dv, t: Tep, bao):
    """<config>.get('X', mặc định), getOrThrow('X'): người nhận có tên kiểu config, hay tệp có ConfigService."""
    co_cs = bool(re.search(r"\bConfigService\b", t.ma))
    for m, s in t.tim(r"([A-Za-z_$][\w$]*)\s*(?:\?\.|\.)\s*(get|getOrThrow)\s*(?:<[^>()]*>)?\s*\("):
        nguoi = m.group(1)
        mc = re.search(r"(?:[A-Za-z_$][\w$]*\s*(?:\?\.|\.)\s*)+$", t.ma[max(0, s - 80):s])
        s0 = s - len(mc.group(0)) if mc else s  # đầu chuỗi this.config…: ngữ cảnh (Number(, const v =) nằm trước đó
        if not (re.search(r"conf|cfg|setting", nguoi, re.I) or co_cs and nguoi in ("this",)):
            continue
        if any(m.group(1) == w for w in bao["bao"]):
            continue
        a = s + m.end()
        b = t.dong_ngoac(a)
        doi = t.tach(a, b)
        if not doi:
            continue
        ten_b = ten_hang(t, doi[0][0], doi[0][1], bao)
        if not ten_b or not TEN.match(ten_b):
            continue
        h = (ten_b,)
        mac = None
        if len(doi) > 1:
            hm = t.hang(doi[1][0])
            mac = hm[0] if hm and hm[1] != "rong" else None
        m2, kieu, bat, dk = ngu_canh(t, s0, b + 1)
        mac = mac if mac is not None else m2 if m2 is not None else mac_dinh_ham(t, s0, b + 1, bao)
        if not bat and m.group(2) == "get" and not mac:
            v = gan_bien(t, s0, b + 1)
            r = bat_buoc_sau(t, v, b + 1) if v else None
            if r:
                bat, dk = r
        d.ghi(dv, h[0], t, s, "nest-config" + ("-getOrThrow" if m.group(2) == "getOrThrow" else ""), bat_buoc=bat or m.group(2) == "getOrThrow", mac_dinh=mac, kieu=kieu, dieu_kien=dk)


def chuoi_goi(t: Tep, i: int):
    """Chuỗi .ten(args) liên tiếp từ i: [(tên, đầu args, cuối args)] và vị trí cuối."""
    ra = []
    while True:
        m = re.match(r"\s*\.\s*([A-Za-z_$][\w$]*)\s*\(", t.ma[i:])
        if not m:
            return ra, i
        a = i + m.end()
        b = t.dong_ngoac(a)
        ra.append((m.group(1), a, b))
        i = b + 1


KIEU_LIB = {"asInt": "so", "asIntPositive": "so", "asFloat": "so", "asPortNumber": "so", "asBool": "bool", "asBoolStrict": "bool", "asJson": "json", "asArray": "danh_sach",
            "asEnum": "enum", "asUrlString": "url", "asUrlObject": "url"}


def doc_env_var(d: Doc, dv, t: Tep):
    """Thư viện env-var: env.get('X').required().default('x').asInt()."""
    mi = re.search(r"(?:import\s+(?:\*\s+as\s+)?([A-Za-z_$][\w$]*)\s+from|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\s*\()\s*['\"]env-var['\"]", t.goc)
    if not mi:
        return
    ten_lib = [x for x in (mi.group(1), mi.group(2)) if x] if mi else ["env"]
    for m, s in t.tim(r"\b(?:" + "|".join(map(re.escape, ten_lib)) + r")\s*\.\s*get\s*\("):
        a = s + m.end()
        b = t.dong_ngoac(a)
        h = t.hang(a)
        if not h or h[1] != "chuoi":
            d.dong(dv, t, s, t.goc[s:b + 1]); continue
        cg, _ = chuoi_goi(t, b + 1)
        bat, mac, kieu = False, None, None
        for ten, x, y in cg:
            if ten == "required":
                hh = t.hang(x)
                bat = not (hh and hh[0] == "false")
            elif ten == "default":
                hh = t.hang(x)
                mac = hh[0] if hh else None
            elif ten in KIEU_LIB:
                kieu = KIEU_LIB[ten]
            elif ten == "asString":
                kieu = "chuoi"
        d.ghi(dv, h[0], t, s, "env-var", bat_buoc=bat, mac_dinh=mac, kieu=kieu)


def muc_object(t: Tep, a: int, b: int):
    """Các mục KEY: giá trị (KEY viết hoa) của một object literal trong [a, b): [(tên, đầu giá trị, cuối giá trị, vị trí tên)]."""
    ra = []
    for x, y in t.tach(a, b):
        m = re.match(r"\s*(['\"]?)([A-Za-z_$][\w$]*)\1\s*:", t.ma[x:y] if not t.mat[t.bo_trang(x)] else t.goc[x:y])
        if m and TEN.match(m.group(2)):
            ra.append((m.group(2), x + m.end(), y, t.bo_trang(x)))
    return ra


KIEU_SCHEMA = [(r"\.(?:coerce\s*\.\s*)?number\s*\(|\bnum\s*\(|\bport\s*\(|Joi\s*\.\s*number\s*\(", "so"), (r"\.(?:coerce\s*\.\s*)?boolean\s*\(|\bbool\s*\(|Joi\s*\.\s*boolean\s*\(", "bool"),
               (r"\.enum\s*\(|\bchoices\s*:|\.valid\s*\(", "enum"), (r"\.url\s*\(|\burl\s*\(", "url"), (r"\bjson\s*\(", "json")]


def kieu_cua(chu: str):
    return next((k for mau, k in KIEU_SCHEMA if re.search(mau, chu)), None)


def doc_schema(d: Doc, dv, t: Tep):
    """zod, envalid, joi, convict: chỉ object có mục tên viết hoa, ở tệp có đụng tới env."""
    co_env = bool(re.search(NGUON + r"|validationSchema|validate\s*:|createEnv\s*\(", t.ma))
    # zod: z.object({...}) — bắt buộc trừ khi .optional() .nullish() .default() .catch()
    for m, s in t.tim(r"\bz\s*\.\s*object\s*\(\s*\{"):
        if not co_env:
            break
        a = s + m.end()
        for ten, x, y, k in muc_object(t, a, t.dong_ngoac(a)):
            chu = t.ma[x:y]
            mdf = re.search(r"\.\s*default\s*\(", chu)
            mac = None
            if mdf:
                h = t.hang(x + mdf.end())
                mac = h[0] if h else None
            tuy = bool(re.search(r"\.\s*(?:optional|nullish)\s*\(|\.\s*catch\s*\(", chu)) or bool(mdf)
            d.ghi(dv, ten, t, k, "zod", bat_buoc=not tuy, mac_dinh=mac, kieu=kieu_cua(chu))
    # envalid: cleanEnv(src, { X: str({ default }) })
    for m, s in t.tim(r"\bcleanEnv\s*\("):
        a = s + m.end()
        doi = t.tach(a, t.dong_ngoac(a))
        if len(doi) < 2 or not t.ma[t.bo_trang(doi[1][0])] == "{":
            continue
        o = t.bo_trang(doi[1][0]) + 1
        for ten, x, y, k in muc_object(t, o, t.dong_ngoac(o)):
            chu = t.ma[x:y]
            mdf, mdev = re.search(r"\bdefault\s*:", chu), re.search(r"\bdevDefault\s*:", chu)
            mac = t.hang(x + mdf.end())[0] if mdf and t.hang(x + mdf.end()) else None
            d.ghi(dv, ten, t, k, "envalid", bat_buoc=not mdf, mac_dinh=mac, kieu=kieu_cua(chu), dieu_kien="NODE_ENV=production (devDefault)" if mdev and not mdf else None)
    # joi: Joi.object({ X: Joi.string().required() })
    for m, s in t.tim(r"\bJoi\s*\.\s*object\s*\(\s*\{"):
        if not co_env:
            break
        a = s + m.end()
        for ten, x, y, k in muc_object(t, a, t.dong_ngoac(a)):
            chu = t.ma[x:y]
            mdf = re.search(r"\.\s*default\s*\(", chu)
            mac = t.hang(x + mdf.end())[0] if mdf and t.hang(x + mdf.end()) else None
            d.ghi(dv, ten, t, k, "joi", bat_buoc=bool(re.search(r"\.\s*required\s*\(", chu)), mac_dinh=mac, kieu=kieu_cua(chu))
    # convict: mọi object con có env: 'X'; default cùng cấp
    for m, s in t.tim(r"\bconvict\s*(?:<[^>()]*>)?\s*\(\s*\{"):
        a = s + m.end()
        b = t.dong_ngoac(a)
        for me, k in t.tim(r"\benv\s*:\s*", a, b):
            h = t.hang(k + me.end())
            if not h or h[1] != "chuoi" or not TEN.match(h[0]):
                continue
            o0 = t.ma.rfind("{", a, k)
            while o0 > a and t.dong_ngoac(o0 + 1) < k:
                o0 = t.ma.rfind("{", a, o0)
            khoi = t.ma[o0 + 1:t.dong_ngoac(o0 + 1)]
            mdf = re.search(r"\bdefault\s*:", khoi)
            hm = t.hang(o0 + 1 + mdf.end()) if mdf else None
            mac = hm[0] if hm and hm[1] != "rong" else None
            kf = re.search(r"\bformat\s*:\s*([^,\n}]+)", khoi)
            kieu = {"Number": "so", "Boolean": "bool", "'port'": "so", '"port"': "so", "'int'": "so", "'nat'": "so", "'url'": "url", "Array": "danh_sach"}.get(kf.group(1).strip()) if kf else None
            d.ghi(dv, h[0], t, k, "convict", bat_buoc=False, mac_dinh=mac, kieu=kieu)


def doc_khai(thu_muc: Path, goc: Path):
    """Tên biến ở .env.example, .env.sample, .env.template trong thư mục service (không đọc giá trị, không đọc .env thật)."""
    ra = {}
    for f in sorted(thu_muc.iterdir()) if thu_muc.is_dir() else []:
        if f.is_file() and KHAI.match(f.name) and f.stat().st_size < TOI_DA_BYTE:
            ten = [m.group(1) for m in re.finditer(r"(?m)^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=", f.read_text(encoding="utf-8", errors="replace"))]
            ra[str(f.relative_to(goc))] = list(dict.fromkeys(ten))
    return ra


def tim_tep(goc: Path, toi_da_tep: int, toi_da_byte: int):
    """(tệp mã theo service, các service, bị cắt). Service là thư mục có package.json gần nhất, ngoài các thư mục bỏ qua."""
    dv, tep, cat, tong = [], [], False, 0
    for th, con, ds in os.walk(goc):
        con[:] = sorted(c for c in con if c not in BO_THU_MUC and not c.startswith("."))
        p = Path(th)
        if "package.json" in ds:
            dv.append(p)
        for f in sorted(ds):
            if not f.endswith(DUOI) or BO_TEP.search(f):
                continue
            q = p / f
            try:
                c = q.stat().st_size
            except OSError:
                continue
            if c > toi_da_byte or len(tep) >= toi_da_tep or tong + c > TOI_DA_TONG:
                cat = True
                continue
            tong += c
            tep.append(q)
    if goc not in dv:
        dv.append(goc)
    return tep, sorted(set(dv), key=lambda x: len(x.parts), reverse=True), cat


def doc(goc, toi_da_tep: int = TOI_DA_TEP, toi_da_byte: int = TOI_DA_BYTE) -> dict:
    # Bộ đệm theo id(tệp) chỉ đúng trong một lượt: lượt trước đã giải phóng Tep thì id có thể được dùng lại cho tệp khác (lỗi tìm thấy khi đo
    # 18 repo edu-ai trong một tiến trình 27/11: kết quả đổi giữa hai lần chạy). Compare đọc nhiều repo trong một tiến trình, nên xoá ở đầu mỗi lượt.
    KHAI_TS.clear()
    THAY.clear()
    goc = Path(goc).resolve()
    duong, dvs, cat = tim_tep(goc, toi_da_tep, toi_da_byte)
    cua = lambda q: next(x for x in dvs if q == x or x in q.parents)
    teps = []
    for q in duong:
        try:
            teps.append((cua(q), Tep(str(q.relative_to(goc)), q.read_text(encoding="utf-8", errors="replace"))))
        except OSError:
            cat = True
    d = Doc(goc)
    theo_dv = {}
    for dv, t in teps:
        theo_dv.setdefault(dv, []).append(t)
    bao_chung = doc_ham_bao([t for _, t in teps])  # hàm bọc dùng chung giữa các service (gói nội bộ)
    for dv, t in teps:
        doc_truc_tiep(d, dv, t, bao_chung)
        doc_goi_bao(d, dv, t, bao_chung)
        doc_nest(d, dv, t, bao_chung)
        doc_danh_sach(d, dv, t, bao_chung)
        doc_env_var(d, dv, t)
        doc_schema(d, dv, t)
    ra = []
    for dv in sorted(set(theo_dv) | {x for x in dvs if doc_khai(x, goc)}, key=lambda x: str(x)):
        ten = dv.name if dv != goc else goc.name
        try:
            ten = json.loads((dv / "package.json").read_text(encoding="utf-8")).get("name") or ten
        except (OSError, ValueError):
            pass
        ra.append({"ten": ten, "thu_muc": str(dv.relative_to(goc)) or ".", "bien": [b.ra() for b in sorted(d.bien.get(dv, {}).values(), key=lambda b: b.ten)],
                   "khong_xac_dinh": d.khong_xd.get(dv, []), "khai": doc_khai(dv, goc)})
    return {"repo": str(goc), "so_tep": len(teps), "cat": cat, "dich": ra}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("repo")
    p.add_argument("--json", help="ghi kết quả vào tệp này")
    p.add_argument("--toi-da-tep", type=int, default=TOI_DA_TEP)
    p.add_argument("--toi-da-byte", type=int, default=TOI_DA_BYTE)
    a = p.parse_args(argv)
    if not Path(a.repo).is_dir():
        print(f"Không có thư mục {a.repo}", file=sys.stderr)
        return 2
    k = doc(a.repo, a.toi_da_tep, a.toi_da_byte)
    if a.json:
        Path(a.json).write_text(json.dumps(k, ensure_ascii=False, indent=1), encoding="utf-8")
    for x in k["dich"]:
        bb = sum(1 for b in x["bien"] if b["bat_buoc"])
        print(f"{x['thu_muc']}: {len(x['bien'])} biến, {bb} bắt buộc, {len(x['khong_xac_dinh'])} không xác định")
    if k["cat"]:
        print("Đã cắt bớt: quá giới hạn số tệp hay cỡ tệp.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

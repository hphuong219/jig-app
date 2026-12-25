#!/usr/bin/env python3
"""kiem_env.py — kiểm env của các service CFM đã ĐỦ chưa, đối chiếu thẳng với MÃ (không với khuôn viết tay).

Quét mã:
  · Go: mọi lời gọi hàm tên chứa env/getenv/lookup/basepath với tên biến hằng (như scripts/check_env_sit.py),
    cộng các gói `classforme.vn/shared/...` mà service import (bắc cầu) — DB, Redis, stream, log… —
    cả bảng {"TEN", "mặc định", …} trong shared; stream theo shared/redisstream/topology.go;
    cờ ditru (`ditru.CoLopHoc` → MIGRATE_LOPHOC_SANG_ORD); biến runtime Go (GOMAXPROCS · GOGC · GOMEMLIMIT).
    Hàm bọc đặt tên khác (`co.Co("X", false)` với co là shared.DocCo, closure `doc("X", …)`): nhận theo THÂN hàm có đưa
    tham số tên vào Getenv/LookupEnv, không theo tên hàm (AC-770). Tên trong bảng ghi ngay ở vòng lặp `for _, it := range []struct{…}{…}` (AC-780).
    Gọi qua MustEnv ⇒ BẮT BUỘC. Đọc mặc định rỗng rồi `if x == "" { return lỗi }` ⇒ BẮT BUỘC;
    `if <cờ ditru> && x == ""` / MustEnv · `.BatBuoc()` (REDIS_HOST) trong `if <cờ>` ⇒ BẮT BUỘC KHI CỜ BẬT:
    env nào đặt cờ = true mà thiếu biến ⇒ ❌.
    Đọc mặc định rỗng rồi `x, err := F(...)` + `if err != nil { dừng }` ⇒ BẮT BUỘC (vd IDN_OTP_HMAC_KEY).
  · Mặc định trong mã chỉ đúng ở local (localhost · 127.0.0.1 · `local.` · `local`) mà env không đặt ⇒ ❌.
  · Giá trị: kiểu suy từ mã (EnvBool · ParseDuration · Atoi · cờ ditru) + khuôn riêng (ORD_CODE_PREFIX,
    REDIS_SSLMODE, REDIS_HOST, DB_SSLMODE, NOTIFICATION_HUB_TRANSPORT, R2_DRIVER, IDN_OTP_HMAC_KEY ≥ 32 byte, GO*).
  · Kiểm chéo trong một env: cờ MIGRATE_*/ACN_*_DA_CHOT bằng nhau trên mọi target đọc · JENKINS_* STF = INT ·
    CFM_STREAM_*_EVENTS bằng nhau · Redis của stream chung một chỗ · INTERNAL_SERVICE_TOKEN bằng nhau (so băm) ·
    SVC_<X>_URL trỏ đúng service, đúng env.
  · Web: process.env.X · process.env["X"] · import.meta.env.X, và bí danh `const e = import.meta.env` rồi e.X (AC-771);
    hàm bọc `f("X", mặc định)`, tham số `env = process.env`, tên chọn bằng `? :`: đọc bằng doc_env_node.py (AC-780).
Đọc env: file JSON định dạng aws-sm (`[{secret_key, secret_value}]`) hoặc thư mục `<service>.env` (KEY=VALUE).

Dùng:
  python3 kiem_env.py --repo ~/classforme-viper --env preprod=aws_secrets_preprod.json \\
                      --env sit=aws_secrets_sit.json --env uat=aws_secrets_uat.json
  · env đầu tiên là env được kiểm; các env sau chỉ để tham chiếu (biến env khác có mà env này không có).
  · --tat-ca : kiểm lần lượt MỌI env (mỗi env lấy các env còn lại làm tham chiếu)
  · --service a,b : chỉ kiểm vài service · --json ra.json : ghi kết quả máy đọc
  · --nguon-ngoai DB_HOST,DB_USERNAME,... : biến cố ý cấp từ nguồn khác (ExternalSecret riêng…),
    vắng không tính lỗi (mặc định: DB_HOST, DB_USERNAME, DB_PASSWORD, REDIS_TOKEN, PROVISIONING_DOMAIN,
    PROVISIONING_TOKEN) — riêng biến thành bắt buộc vì cờ đang bật thì vẫn nhắc ⚠ kiểm nguồn ngoài
Không in value bí mật. Thoát 1 nếu có biến BẮT BUỘC thiếu/rỗng, hoặc thiếu so với env tham chiếu.
"""
import argparse
import json
import pathlib
import re
import subprocess
import sys

# Đích ↔ thư mục mã (đồng bộ với scripts/check_env_sit.py).
GO = {
    "integration-data-sync": "srcroot/boundaries/integration-data-sync",
    "identity-account": "srcroot/boundaries/identity-account",
    "storefront-catalog": "srcroot/boundaries/storefront-catalog",
    "file-asset": "srcroot/boundaries/file-asset",
    "conversation": "srcroot/boundaries/conversation",
    "notification": "srcroot/boundaries/notification",
    "order-fulfilment": "srcroot/boundaries/order-fulfilment",
    "governance-trust": "srcroot/boundaries/governance-trust",
    "bff-portal": "srcroot/bff/bff-portal",
    "bff-marketplace": "srcroot/bff/bff-marketplace",
}
WEB = {
    "admin-console-web": "srcroot/web-experiences/admin-console-web",
    "marketplace-web": "srcroot/web-experiences/marketplace-web",
}
# Tên leaf trên AWS SM khác tên thư mục.
LEAF = {"int-data-sync": "integration-data-sync"}
GO_RUNTIME = {"GOMAXPROCS", "GOGC", "GOMEMLIMIT"}  # runtime Go tự đọc, không qua lời gọi nào trong mã
CODE_EXCEPTIONS = {"KAFKA_BROKERS"}  # tên cũ, mã chỉ đọc để báo «đã đổi tên»
# PROVISIONING_DOMAIN/TOKEN: không nằm trong secret của service nào trên AWS SM (cấp ở chỗ khác như REDIS_TOKEN).
EXTERNAL_SOURCE = "DB_HOST,DB_USERNAME,DB_PASSWORD,REDIS_TOKEN,PROVISIONING_DOMAIN,PROVISIONING_TOKEN"
SECRET_RE = re.compile(r"(PASSWORD|TOKEN|SECRET|_KEY$|_KEY_ID$|PRIVATE|CREDENTIAL|CONNECTION_STRING|HMAC|DSN|^DATABASE_URL$)")
ENVIRONMENT = ("dev", "sit", "uat", "pt", "preprod", "prod")

GO_RE = re.compile(r'\b([A-Za-z_][A-Za-z0-9_.]*)\(\s*(?:[a-zA-Z_.]+\s*,\s*)?"([A-Z][A-Z0-9_]{2,})"')
# Bảng cấu hình trong shared (redisstream/config.go, redisconn/config.go) liệt kê tên rồi lặp Getenv —
# chỉ nhận đúng hai họ tên này, như check_env_sit.py; regex rộng hơn bắt nhầm enum (shared/acncontract).
TABLE_RE = re.compile(r'"((?:CFM_STREAM|REDIS)_[A-Z0-9_]+)"')
PLATFORM = {"HOSTNAME", "NEXT_RUNTIME"}  # nền tảng tự đặt (k8s · Next.js), không cấu hình
# shared/db.ConfigFromEnv đọc bốn biến này qua vòng lặp (không có lời gọi mang tên) và báo thiếu là lỗi.
REQUIRED_DB = {"DB_HOST", "DB_NAME", "DB_USERNAME", "DB_PASSWORD"}
IMPORT_RE = re.compile(r'"classforme\.vn/(?:[a-z0-9-]+/)?shared(/[a-z0-9_/]+)?"')  # monorepo, hoặc repo tách mang shared riêng
WEB_RE = re.compile(r'(?:process\.env\.([A-Z_][A-Z0-9_]*)|process\.env\[\s*["\']([A-Z_][A-Z0-9_]*)["\']\s*\]'
                    r'|import\.meta\.env\.([A-Z_][A-Z0-9_]*))')
WEB_DYN = re.compile(r"docCategory\('([A-Z_]+)'")
TRUTHY = {"true", "1", "yes", "on"}
BOOL_OK = {"1", "t", "true", "y", "yes", "on", "0", "f", "false", "n", "no", "off"}  # shared.EnvBool
DEF_RE = re.compile(r'\b([A-Za-z_][\w.]*)\(\s*(?:[\w.]+\s*,\s*)?"([A-Z][A-Z0-9_]{2,})"\s*,\s*"([^"]*)"')
# Mặc định ngoài dạng Getenv("X", "y"). TEN = tên biến.
NAME_RE = r'"([A-Z][A-Z0-9_]{2,})"'
DEFAULT_VALUE = [  # có giá trị cụ thể trong mã
    re.compile(r'\{\s*' + NAME_RE + r'\s*,\s*"([^"]+)"\s*,\s*&'),  # bảng {"CFM_STREAM_BATCH", "64", &cfg.Batch}
    re.compile(r'\b(?:[\w.]*[Ee]nv\w*|number)\(\s*' + NAME_RE + r'\s*,\s*(-?\d+|true|false)\b'),  # number("REDIS_PORT", 6379, …) · EnvBool("X", true)
    re.compile(r'\bdocThoiLuong\([^,]+,[^,]+,\s*' + NAME_RE + r'\s*,\s*"([^"]+)"'),
    re.compile(r'[Gg]etenv\(\s*' + NAME_RE + r'\s*,\s*[\w.]*[Gg]etenv\(\s*"[A-Z][A-Z0-9_]{2,}"\s*,\s*"([^"]+)"'),  # Getenv("PORT_X", Getenv("PORT", "8186"))
    re.compile(r'\bdocNhip\(\s*' + NAME_RE + r'\s*,.*?,\s*(\d+\s*\*\s*time\.\w+)\s*\)'),
]
SKIP = "skipped by code when unset"
IMPLICIT_DEFAULT = [  # không có giá trị cụ thể nhưng mã vẫn chạy khi không đặt
    (re.compile(r'[Gg]etenv\(\s*' + NAME_RE + r'\s*,\s*[A-Za-z_][\w.]*\s*\)'), "computed in code"),  # Getenv("X", service)
    (re.compile(r'\bif \w+ :?= [^;{\n]*Getenv\(\s*' + NAME_RE + r'\s*\)[^;{\n]*;\s*\w+ != ""'), SKIP),  # if v := Getenv("X"); v != ""
    (re.compile(r'Getenv\(\s*' + NAME_RE + r'\s*\)\s*\)?\s*(?:!=\s*""|[!=]=\s*"[^"]+")'), SKIP),  # Getenv("X") != "" · == "1"
    (re.compile(r'EqualFold\(\s*(?:[\w.]+\()?[\w.]*Getenv\(\s*' + NAME_RE + r'\s*\)\)?\s*,\s*"'), SKIP),
]
ASSIGN_RE = re.compile(r'\b(\w+)\s*:?=\s*[^\n]*Getenv\(\s*' + NAME_RE + r'\s*\)')  # raw := os.Getenv("X") rồi `if raw == ""`
WEB_MD = re.compile(r"""process\.env\.([A-Z_][A-Z0-9_]*)(?:\?\.\w+\(\))?\s*(?:\?\?|\|\|)\s*(?:(['"`])([^'"`]*)\2|([A-Za-z_][\w.]*|\d+))""")
WEB_SO = re.compile(r"""process\.env\.([A-Z_][A-Z0-9_]*)(?:\?\.\w+\(\))?\s*[!=]==?\s*['"`]""")  # process.env.X !== 'false'
LOCAL_RE = re.compile(r"(localhost|127\.0\.0\.1|^local(\.|$))", re.I)
DUR_RE = re.compile(r"0|(\d+(\.\d+)?(ns|us|µs|ms|s|m|h))+")
_IP = re.compile(r"^[0-9a-fA-F:.]+$")
# Khuôn riêng, mỗi dòng dẫn về chỗ mã kiểm.
VALUE = {
    "ORD_CODE_PREFIX": (lambda x: re.fullmatch(r"[A-Z0-9]{1,10}", x), "uppercase letters and digits, 1–10 characters (order-fulfilment/domain/don.go)"),
    "REDIS_SSLMODE": (lambda x: x in ("disable", "require"), "disable|require only (shared/redisconn)"),
    "REDIS_HOST": (lambda x: not re.search(r"[/@?#, \t]", x) and (":" not in x or _IP.match(x)), "hostname/IP, no port or URL (shared/redisconn)"),
    "DB_SSLMODE": (lambda x: x in ("disable", "allow", "prefer", "require", "verify-ca", "verify-full"), "sslmode Postgres"),
    "NOTIFICATION_HUB_TRANSPORT": (lambda x: x.lower() in ("http", "kafka"), "http|kafka (notification)"),
    "R2_DRIVER": (lambda x: x in ("s3",), "s3 (local = files on the pod disk, lost when the pod dies)"),
    "IDN_OTP_HMAC_KEY": (lambda x: len(x.encode()) >= 32, "≥ 32 bytes (identity-account/application/bam_otp.go)"),
    "GOGC": (lambda x: x == "off" or re.fullmatch(r"\d+", x), "integer or off"),
    "GOMEMLIMIT": (lambda x: re.fullmatch(r"\d+(B|KiB|MiB|GiB|TiB)?", x), "e.g. 400MiB"),
    "GOMAXPROCS": (lambda x: re.fullmatch(r"[1-9]\d*", x), "positive integer"),
}
# Nhánh theo GIÁ TRỊ env (không phải cờ ditru): (target, điều kiện, biến bắt buộc, mô tả).
SERVICES = [
    ("notification", lambda v: v.get("NOTIFICATION_HUB_TRANSPORT", "http").lower() == "kafka", ["REDIS_HOST"], "NOTIFICATION_HUB_TRANSPORT=kafka"),
    ("storefront-catalog", lambda v: v.get("STORE_PROVISION_ENABLED", "").lower() in TRUTHY, ["PROVISIONING_CNAME_TARGET"], "STORE_PROVISION_ENABLED=true"),
    ("storefront-catalog", lambda v: v.get("STORE_PROVISION_ENABLED", "").lower() in TRUTHY and v.get("MIGRATE_CAPPHAT_SANG_INT", "").lower() not in TRUTHY,
     ["PROVISIONING_DOMAIN", "PROVISIONING_TOKEN"], "STORE_PROVISION_ENABLED=true and MIGRATE_CAPPHAT_SANG_INT off"),
]
# Mặc định nằm trong mã Go (không qua Getenv có đối số mặc định) — shared/redisconn.
SHARED_DEFAULT = {"REDIS_PORT": "6379", "REDIS_DB": "0", "REDIS_SSLMODE": "disable"}
# Biến chỉ được dùng ở một nhánh: ngoài nhánh thì mặc định local không hại gì.
ONLY_WHEN = {"NOTIFICATION_HUB_URL": lambda v: v.get("NOTIFICATION_HUB_TRANSPORT", "http").lower() == "http"}
SVC_URL = {"STF": "storefront-catalog", "ORD": "order-fulfilment", "GOV": "governance-trust", "CNV": "conversation",
           "FIL": "file-asset", "IDN": "identity-account", "INT": "int", "NTF": "notification"}
# Thân khối dừng tiến trình / trả lỗi ⇒ điều kiện quanh nó là điều kiện bắt buộc.
USE_RE = re.compile(r"\b(return\b.*\b(err|errors\.New|fmt\.Errorf)|thoat\(|os\.Exit\(|\.Fatal|log\.Fatal|panic\()")
HIDDEN_VALUE = False  # True: kết quả chỉ có tên biến, không có value kể cả value không bí mật (trang web đặt cờ này)


def hidden(x):
    return "…" if x and HIDDEN_VALUE else x


def strip_comments(s):
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    return "\n".join(l for l in s.splitlines() if not l.lstrip().startswith(("//", "*")))


def skip(p):
    s = str(p)
    if any(x in s for x in ("/node_modules/", "/.next/", "/dist/", "/coverage/", "/testdata/", "/vendor/")):
        return True
    return p.name.endswith("_test.go") or ".test." in p.name or ".spec." in p.name


# ---- hàm bọc việc đọc env (AC-770) và bí danh của object env (AC-771): theo khối lệnh, không theo tên ----
OLD_FN = ("env", "basepath", "lookup")  # tên hàm mà GO_RE đã nhận; hàm bọc loại này không xét lại
PASS_NAME = re.compile(r"(?:etenv|ookupEnv|EnvBool|MustEnv)\(\s*[A-Za-z_]")  # có chỗ đưa một biến (không phải chuỗi) vào hàm đọc env
SHARED_IMPORT = re.compile(r'^\s*(?:import\s+)?(?:(\w+)\s+)?"classforme\.vn/(?:[a-z0-9-]+/)?shared(/[a-z0-9_/]+)?"', re.M)
GO_FUNC = re.compile(r"^func\s+(?:\(\s*(?:\w+\s+)?\*?(\w+)\s*\)\s*)?(\w+)\s*\(", re.M)
GO_TYPED = re.compile(r"\b(?:var\s+)?(\w+)\s*:?=\s*(?:&\s*)?(?:new\(\s*)?(?:(\w+)\.)?(\w+)\s*[{)]|\bvar\s+(\w+)\s+\*?(?:(\w+)\.)?(\w+)")
GO_TABLE = re.compile(r"\bfor\s+\w+\s*,\s*(\w+)\s*:=\s*range\s+\[\]struct\s*\{")
WEB_INDIRECT = re.compile(r"(?:process|import\.meta)\.env\s*(?:(?:\?\.)?\s*\[\s*[A-Za-z_$]|[,)])|\bProcessEnv\b")  # tên env không viết ngay sau cửa đọc
COMPUTED = object()  # có mặc định nhưng không đọc được giá trị từ mã
WEB_ALIAS = re.compile(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*(process\.env|import\.meta\.env)\b(?!\s*(?:\?\.|[.\[]))")


def _source(s):
    from doc_env_node import Tep  # bộ quét chuỗi/chú thích/ngoặc; chỉ nạp khi có hàm bọc hay bí danh. Đọc được cả Go
    return Tep("", s)


def _nearest(scopes, name, at):
    """Khai báo của `name` có hiệu lực ở vị trí `at`: khối trong cùng thắng. (có khai không, khai là gì)."""
    hit = [(a, what) for n, a, b, what in scopes if n == name and a <= at < b]
    return (True, max(hit, key=lambda h: h[0])[1]) if hit else (False, None)


def _go_func(t, i):
    """Hàm Go có danh sách tham số mở ngay trước i → ([(tên, kiểu)], kiểu trả, đầu thân, cuối thân); không có thân thì None."""
    close, params, kind = t.dong_ngoac(i), [], ""
    for a, b in reversed(t.tach(i, close)):  # `k, def string`: tên không kèm kiểu lấy kiểu của tên sau
        name_, _, own = t.ma[a:b].strip().partition(" ")
        kind = own.strip() or kind
        params.insert(0, (name_, kind))
    j = t.bo_trang(close + 1)
    end = t.dong_ngoac(j + 1) + 1 if t.ma[j:j + 1] == "(" else j
    brace = t.ma.find("{", end)
    if brace < 0 or "\n" in t.ma[end:brace]:
        return None
    return params, t.ma[close + 1:brace].strip(), brace + 1, t.dong_ngoac(brace + 1)


def _go_reader(t, fn):
    """Hàm đưa tham số tên của nó vào Getenv/LookupEnv → {names: vị trí tham số tên, default: vị trí mặc định, kind}; không phải thì None."""
    if not fn:
        return None
    params, result, a, b = fn
    body = t.ma[a:b]
    names = [i for i, (n, kind) in enumerate(params) if kind == "string"
             and re.search(rf"(?:(?:[Gg]etenv|[Ll]ookupEnv|EnvBool)\(\s*|MustEnv\(\s*[\w.]+\s*,\s*){re.escape(n)}\s*[,)]", body)]
    if not names:
        return None
    kind = ""
    if re.match(r"\(?\s*(?:\w+\s+)?bool\b", result):
        exact = re.search(r'case "true":', body) and re.search(r'case "false":', body)
        kind = "flag" if exact and not re.search(r"ToLower|EqualFold|TrimSpace|ParseBool", body) else "bool"
    elif "ParseDuration(" in body:
        kind = "duration"
    elif re.search(r"\b(?:Atoi|ParseInt)\(", body):
        kind = "int"
    return {"names": names, "default": names[-1] + 1 if names[-1] + 1 < len(params) else None, "kind": kind}


def _go_tables(live):
    """Tên env nằm trong bảng ghi ngay ở vòng lặp → [(biến, mã có bỏ qua khi trống không)]. Không trả kiểu: service có thể chỉ nhập gói mà không gọi hàm đọc.
    vd: `for _, it := range []struct{ten string; …}{{"A_B", &x}} { v := os.Getenv(it.ten); if v == "" { continue } … }` → [("A_B", True)]"""
    if not GO_TABLE.search(live) or not PASS_NAME.search(live):
        return []
    t, out = _source(live), []
    for m, at in t.tim(GO_TABLE):
        a = at + m.end()
        b = t.dong_ngoac(a)
        rows = t.bo_trang(b + 1) + 1
        end = t.dong_ngoac(rows)
        body = t.bo_trang(end + 1) + 1
        if t.ma[rows - 1:rows] != "{" or t.ma[body - 1:body] != "{":
            continue
        fields = [n for l in re.split(r"[;\n]", t.ma[a:b]) if (d := re.fullmatch(r"\s*(\w+(?:\s*,\s*\w+)*)\s+\S.*", l)) for n in re.split(r"\s*,\s*", d.group(1))]
        r = _go_reader(t, ([(f"{m.group(1)}.{n}", "string") for n in fields], "", body, t.dong_ngoac(body)))
        code = t.ma[body:t.dong_ngoac(body)]
        for x, y in t.tach(rows, end) if r else ():
            row = t.bo_trang(x) + 1
            cells = [t.ma[c:d].strip() for c, d in t.tach(row, t.dong_ngoac(row))]
            for i in r["names"]:
                own = [c.partition(":")[2].strip() for c in cells if re.match(rf"{fields[i]}\s*:", c)] or cells[i:i + 1]
                name_ = re.fullmatch(NAME_RE, own[0]) if own else None
                if name_:  # bỏ qua khi trống: đọc một lần vào v, và lần đầu dùng v là `if v == "" { continue }`
                    read = re.findall(rf"\b(\w+)\s*:?=\s*(?:strings\.TrimSpace\(\s*)?[\w.]*[Gg]etenv\(\s*{m.group(1)}\.{fields[i]}\s*\)([\s\S]*)", code)
                    v, rest = read[0] if len(read) == 1 and len(re.findall(rf"\({m.group(1)}\.{fields[i]}\s*\)", code)) == 1 else ("", "")
                    use = re.search(rf"\b{v}\b", rest) if v else None
                    first = use and rest[:use.start()].count("{") == rest[:use.start()].count("}") and re.search(r"(?:^|[)}\n;])\s*if\s+$", rest[:use.start()])
                    out.append((name_.group(1), bool(first and re.match(r'\s*==\s*""\s*\{\s*continue\s*;?\s*\}', rest[use.end():]))))
    return out


def _go_default(t, x):
    """Đối số mặc định → chuỗi như mã viết, hay COMPUTED. Hằng khai cùng tệp thì lấy giá trị của hằng."""
    simple = r'"[^"\n]*"|true\b|false\b|-?\d+\s*\*\s*time\.\w+|-?\d+(?![\w.])'
    if re.fullmatch(r"[A-Za-z_]\w*", x) and x not in ("true", "false"):
        found = set(re.findall(rf"(?m)^\s*(?:const\s+)?{x}\s*=\s*({simple})\s*$", t.ma))
        x = found.pop() if len(found) == 1 else ""
    return x.strip('"') if re.fullmatch(simple, x) else COMPUTED


def expand_aliases(s):
    """AC-771: `const e = import.meta.env` … `e.VITE_X` → `import.meta.env.VITE_X`, chỉ trong khối khai `e` và không bị khai đè."""
    if not WEB_ALIAS.search(s):
        return s
    t, scopes = _source(s), []
    for m in WEB_ALIAS.finditer(t.ma):
        if t.la_ma(m.start()):
            scopes.append((m.group(1), m.end(), t.dong_ngoac(m.end()), m.group(2)))
    for name_ in {x[0] for x in scopes}:
        n = re.escape(name_)
        for m in re.finditer(rf"\b(?:const|let|var)\s+(?:{n}(?![\w$])|[\[{{][^=;]*?(?<![\w$.]){n}(?![\w$])[^=;]*=)", t.ma):
            if t.la_ma(m.start()) and not WEB_ALIAS.match(t.ma, m.start()):
                scopes.append((name_, m.start(), t.dong_ngoac(m.end()), None))
        # tham số: `e => …`, `(a, e) => …`, `function f(e) {…}`, `catch (e) {…}`
        for m in re.finditer(rf"(?<![\w$.]){n}\s*=>|\([^()]*(?<![\w$.]){n}(?![\w$.])[^()]*\)\s*(?::[^=;{{}}()]+)?(=>|\{{)", t.ma):
            if not t.la_ma(m.start()) or re.search(r"\b(?:if|for|while|switch|with)\s*$", t.ma[max(0, m.start() - 12):m.start()]):
                continue
            j = m.end() if m.group(1) == "{" else t.bo_trang(m.end())
            if m.group(1) != "{" and t.ma[j:j + 1] == "{":
                j += 1
                end = t.dong_ngoac(j)
            else:
                end = t.dong_ngoac(j) if m.group(1) == "{" else t.het_bieu_thuc(j)
            scopes.append((name_, j, end, None))
    out, last = [], 0
    names = "|".join(re.escape(n) for n in sorted({x[0] for x in scopes}))
    for m in re.finditer(rf"(?<![\w$.])({names})\s*(?:(?:\?\.|\.)\s*([A-Z_][A-Z0-9_]*)(?![\w$])|(?:\?\.)?\s*\[\s*[\"']([A-Z_][A-Z0-9_]*)[\"']\s*\])", t.ma):
        src = _nearest(scopes, m.group(1), m.start())[1] if t.la_ma(m.start()) else None
        if src:
            out += [s[last:m.start()], f"{src}.{m.group(2) or m.group(3)}"]
            last = m.end()
    return "".join(out) + s[last:]


class Scan:
    def __init__(self, repo):
        self.repo = pathlib.Path(repo).expanduser()
        if not (self.repo / "srcroot").is_dir():
            sys.exit(f"❌ {self.repo} has no srcroot/ — point --repo at the classforme-viper root")
        self._shared = {}
        self._reader = {}  # thư mục gói Go -> {(kiểu nhận, tên hàm): cách đọc}
        self.condition = {}  # target -> biến MustEnv nằm trong nhánh if/else (bắt buộc có điều kiện)
        self.by_flag = {}  # target -> {MIGRATE_X: biến bắt buộc khi cờ bật}
        self.default = {}  # target -> {biến: mặc định trong mã}
        self.kind = {}  # target -> {biến: bool|flag|duration|int}; flag: chỉ đúng `true`/`false` (shared.DocCo)
        self.implicit = {}  # target -> {biến: lý do mã vẫn chạy khi không đặt}
        self.stream_tg = set()  # target import redisstream
        tick = self.repo / "srcroot/shared/demsan/demsan.go"
        m = re.search(r'func DocNhip\(\w+ string\)[^{]*\{[^}]*Getenv\(\w+,\s*"([^"]+)"', tick.read_text()) if tick.exists() else None
        self.tick = m.group(1) if m else ""
        ditru_file =self.repo / "srcroot/shared/ditru/co.go"
        self.has = dict(re.findall(r'\b(Co\w+)\s*=\s*"(MIGRATE_[A-Z_]+)"', ditru_file.read_text())) if ditru_file.exists() else {}
        topo = self.repo / "srcroot/shared/redisstream/topology.go"
        self.stream = {}
        if topo.exists():
            for block_item in re.split(r"\n\tcase ", topo.read_text())[1:]:
                for t in re.findall(r'"([a-z-]+)"', block_item.split(":")[0]):
                    self.stream[t] = {"CFM_STREAM_" + s for s in re.findall(r'stream\("([A-Z_]+)"', block_item)}

    def _file(self, directory, recurse=True):
        it = directory.rglob("*.go") if recurse else directory.glob("*.go")
        return [f for f in it if not skip(f)]

    @staticmethod
    def _in_service(lines, i):
        """Dòng i có nằm trong khối if/else/switch/case/for không (dò khối mở theo thụt lề)."""
        indent = len(lines[i]) - len(lines[i].lstrip("\t "))
        for j in range(i - 1, -1, -1):
            l = lines[j]
            if not l.strip():
                continue
            t = len(l) - len(l.lstrip("\t "))
            if t < indent:
                s = l.strip()
                if s.startswith(("if ", "} else", "else", "switch", "case ", "default:", "for ", "select")):
                    return True
                if s.startswith("func ") or t == 0:
                    return False
                indent = t
        return False

    @staticmethod
    def _body(lines, i):
        """Các dòng thân khối mở ở dòng i (thụt sâu hơn dòng i)."""
        indent = len(lines[i]) - len(lines[i].lstrip("\t "))
        out = []
        for j in range(i + 1, len(lines)):  # không chép đuôi danh sách: tệp sinh tự động dài hàng trăm nghìn dòng
            l = lines[j]
            if l.strip() and len(l) - len(l.lstrip("\t ")) <= indent:
                break
            out.append(l)
        return out

    @staticmethod
    def _block_report(lines, i):
        """Dòng mở các khối bao quanh dòng i, trong cùng hàm (gần nhất trước)."""
        indent = len(lines[i]) - len(lines[i].lstrip("\t "))
        out = []
        for j in range(i - 1, -1, -1):
            l = lines[j]
            if not l.strip():
                continue
            t = len(l) - len(l.lstrip("\t "))
            if t < indent:
                if l.strip().startswith("func ") or t == 0:
                    break
                out.append(l.strip())
                indent = t
        return out

    def _by_condition(self, live, imp):
        """(bắt buộc, có điều kiện, {MIGRATE_X: biến}) từ các khối `if` kiểm biến rỗng / gọi BatBuoc."""
        required_set, ctl, by_key = set(), set(), {}
        # trường/biến ← tên env (`c.STFURL = shared.Getenv("SVC_STF_URL", "")`, `GovURL: Getenv(...)`)
        field = {}
        for m in re.finditer(r'\b(\w+)\s*(?::=|=|:)\s*[\w.]*\(\s*(?:[\w.]+\s*,\s*)?"([A-Z][A-Z0-9_]{2,})"', live):
            field[m.group(1)] = m.group(2)
        # biến cục bộ ← cờ (`bat, err := ditru.DocCoVaGhiLog(ctx, log, ditru.CoKairo)`)
        has_var = {k: k for k in self.has}
        for m in re.finditer(r"\b(\w+)(?:\s*,\s*\w+)*\s*:?=[^\n]*\bditru\.(Co\w+)", live):
            has_var[m.group(1)] = m.group(2)
        lines = live.splitlines()

        def has_empty(cond_text):
            """Cờ trong điều kiện; `!cờ` ⇒ «!MIGRATE_X» (bắt buộc khi cờ TẮT)."""
            found = set()
            for extra_item, w in re.findall(r"(!?)\s*([\w.]+)", cond_text):
                c = has_var.get(w.split(".")[-1])
                if c in self.has:
                    found.add(extra_item + self.has[c])
            return found

        def nested_service(j):
            return any(b.startswith(("if ", "} else", "else", "switch", "case ", "for ", "select"))
                       for b in self._block_report(lines, j))

        def empty_vars(cond_text):
            found = set(re.findall(r'Getenv\(\s*"([A-Z][A-Z0-9_]{2,})"\s*\)\s*==\s*""', cond_text))
            found |= {field[f.split(".")[-1]] for f in re.findall(r'([\w.]+)\s*==\s*""', cond_text)
                   if f.split(".")[-1] in field}
            return found

        for i, line in enumerate(lines):
            s = line.strip()
            # `k, err := F(os.Getenv("X"))` + `if err != nil { dừng }` ⇒ X bắt buộc (mặc định rỗng)
            if re.search(r",\s*err\s*:?=", s) and i + 1 < len(lines) and lines[i + 1].strip().startswith("if err != nil") \
                    and any(USE_RE.search(l) for l in self._body(lines, i + 1)) and not nested_service(i):
                required_set |= set(re.findall(r'\bos\.Getenv\(\s*"([A-Z][A-Z0-9_]{2,})"\s*\)', s))
                required_set |= {n for fn, n, defaults in DEF_RE.findall(s) if defaults == "" and "env" in fn.lower()}
            if s.startswith("if ") and s.endswith("{") and ".BatBuoc()" not in s:
                cond = s[3:-1]
                body = self._body(lines, i)
                must = {n for l in body for fn, n in GO_RE.findall(l) if "must" in fn.lower()}
                # `x == ""` chỉ là bắt buộc khi thân khối dừng/trả lỗi (`if !cờ || x == "" { return nil }` là lối tắt)
                empty = empty_vars(cond) if "||" not in cond.replace("(", " ").split("&&")[0] and any(USE_RE.search(l) for l in body) else set()
                var = empty | must
                if not var:
                    continue
                flags = has_empty(cond)
                if flags and nested_service(i):
                    ctl |= var  # cờ lồng trong một nhánh khác (vd `if Provision.Enabled { if !cờ {…} }`)
                elif flags:
                    for c in flags:
                        by_key.setdefault(c, set()).update(var)
                elif empty and "&&" not in cond and "||" not in cond:
                    required_set |= empty
            if "/redisstream" in imp and re.search(r"\b\w+\.BatBuoc\(\)", s):
                report = self._block_report(lines, i)
                flags = set().union(*(has_empty(b) for b in report)) if report else set()
                if flags:
                    for c in flags:
                        by_key.setdefault(c, set()).add("REDIS_HOST")
                elif any(b.startswith(("if ", "} else", "else", "switch", "case ", "for ")) for b in report):
                    ctl.add("REDIS_HOST")
                else:
                    required_set.add("REDIS_HOST")
        return required_set, ctl, by_key

    def _readers(self, directory):
        """Hàm và phương thức bọc việc đọc env của một gói Go."""
        if directory not in self._reader:
            found = self._reader[directory] = {}
            for f in self._file(directory, recurse=False) if directory.is_dir() else []:
                s = f.read_text(errors="ignore")
                if not PASS_NAME.search(s):
                    continue
                t = _source(s)
                for m in GO_FUNC.finditer(t.ma):
                    r = None if any(k in m.group(2).lower() for k in OLD_FN) else _go_reader(t, _go_func(t, m.end()))
                    if r:
                        found[(m.group(1) or "", m.group(2))] = r
        return self._reader[directory]

    def _wrapped(self, f, live):
        """AC-770: [(biến, mặc định | None | COMPUTED, kiểu)] từ lời gọi hàm bọc. Hàm phải tra ra được khai báo: closure cùng khối, hàm cùng gói,
        hàm của gói shared, hay phương thức của biến mang kiểu có phương thức đọc env."""
        own, pkgs = self._readers(f.parent), {}
        for alias, path in SHARED_IMPORT.findall(live):
            pkgs[alias or path.split("/")[-1] or "shared"] = self._readers(self.repo / "srcroot/shared" / path.lstrip("/"))
        names = {n for r in (own, *pkgs.values()) for _, n in r}
        if PASS_NAME.search(live):
            names |= {n for n in re.findall(r"\b(\w+)\s*:?=\s*func\(", live) if not any(k in n.lower() for k in OLD_FN)}
        call = re.compile(r"(?<![\w.])(?:(\w+)\.)?(" + "|".join(sorted(names)) + r")\s*\(") if names else None
        if not call or not call.search(live):
            return []
        t, scopes = _source(live), []  # scopes: (tên, từ, tới, cách đọc của closure | (gói, kiểu) của biến | None)

        def typed(pkg, kind):
            r = pkgs.get(pkg, {}) if pkg else own
            return (r, kind) if any(k == kind for k, _ in r) else None

        def add(name_, at, what):
            line = t.ma[t.ma.rfind("\n", 0, at) + 1:at]
            if re.search(r"\b(?:if|for|switch)\s[^{]*$", line):  # khai trong đầu if/for/switch: chỉ sống tới hết khối đó
                brace = t.ma.find("{", at)
                end = t.dong_ngoac(brace + 1) if brace >= 0 else at
            else:
                end = t.dong_ngoac(at)
            scopes.append((name_, 0 if re.match(r"var\s", line + t.ma[at:at + 4]) else at, end, what))  # biến của gói dùng được cả trước chỗ khai

        for m, at in t.tim(GO_TYPED):  # trước vòng `:=` chung: cùng vị trí thì khai báo có kiểu thắng
            g = [m.group(k) for k in range(1, 7)]
            add(g[0] or g[3], at, typed(g[1] or g[4], g[2] or g[5]))
        for m, at in t.tim(r"([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*:="):
            for name_ in re.split(r"\s*,\s*", m.group(1)):
                add(name_, at, None)
        for m, at in [*t.tim(GO_FUNC), *t.tim(r"\bfunc\s*\(")]:  # tham số (và biến nhận) của hàm, closure
            fn = _go_func(t, at + m.end())
            for name_, kind in fn[0] if fn else ():
                pkg, _, k = kind.lstrip("*").rpartition(".")
                scopes.append((name_, fn[2], fn[3], typed(pkg, k)))
            left = re.search(r"\b(\w+)\s*:?=\s*$", t.ma[max(0, at - 80):at])
            if left:
                scopes.append((left.group(1), at, t.dong_ngoac(at), _go_reader(t, fn)))
        out = []
        for m, at in t.tim(call):
            who, fn_name = m.group(1), m.group(2)
            if who:
                declared, what = _nearest(scopes, who, at)
                r = what[0].get((what[1], fn_name)) if isinstance(what, tuple) else None if declared else pkgs.get(who, {}).get(("", fn_name))
            else:
                declared, what = _nearest(scopes, fn_name, at)
                r = what if isinstance(what, dict) else None if declared else own.get(("", fn_name))
            if not r:
                continue
            i = at + m.end()
            args = [t.ma[a:b].strip() for a, b in t.tach(i, t.dong_ngoac(i))]
            for j in r["names"]:
                name_ = re.fullmatch(NAME_RE, args[j]) if j < len(args) else None
                if name_:
                    d = r["default"]
                    out.append((name_.group(1), _go_default(t, args[d]) if d is not None and d < len(args) else None, r["kind"]))
        return out

    def _go(self, files, table=False):
        read, required, imp, correct_flag, condition = set(), set(), set(), set(), set()
        by_flag = {}
        extra_item = {"mac_dinh": {}, "kieu": {}, "ngam": {}, "bang": {}}
        for f in files:
            s = f.read_text(errors="ignore")
            imp |= {m or "" for m in IMPORT_RE.findall(s)}
            live = strip_comments(s)
            # tên env đặt trong const cùng tệp
            row = re.findall(r'\b(\w+)\s*=\s*"([A-Z][A-Z0-9_]{2,})"', "\n".join(re.findall(r"\bconst\s*\((.*?)\)", live, re.S)))
            row += re.findall(r'\bconst\s+(\w+)\s*=\s*"([A-Z][A-Z0-9_]{2,})"', live)
            for name_, vals in row:
                live = re.sub(r"\b" + re.escape(name_) + r"\b", '"' + vals + '"', live)
                # const envHost = "DB_HOST" … rồi lặp os.Getenv(k): hằng tên env*/bien* là tên biến env
                if re.match(r"(env|Env|bien|Bien)[A-Z_]", name_):
                    read.add(vals)
            lines = live.splitlines()
            for i, line in enumerate(lines):
                for fn, name in GO_RE.findall(line):
                    fn_lower = fn.lower()
                    if any(k in fn_lower for k in ("env", "basepath", "getenv", "lookup")):
                        read.add(name)
                        if "must" in fn_lower:
                            (condition if self._in_service(lines, i) else required).add(name)
            # lời gọi xuống dòng giữa chừng (`Getenv(\n "X")`)
            read |= {n for fn, n in GO_RE.findall(live) if any(k in fn.lower() for k in ("env", "basepath", "lookup"))}
            read |= set(re.findall(r'\bdocThoiLuong\([^,]+,[^,]+,\s*"([A-Z][A-Z0-9_]+)"', live))
            read |= set(re.findall(r'\bDocNhip\(\s*"([A-Z][A-Z0-9_]+)"', live))
            if table:
                read |= set(TABLE_RE.findall(live))
            correct_flag |= set(re.findall(r"\bditru\.(Co\w+)\b", live))
            for fn, name, defaults in DEF_RE.findall(live):
                if any(k in fn.lower() for k in ("env", "getenv")):
                    extra_item["mac_dinh"].setdefault(name, defaults)
            for r in DEFAULT_VALUE:
                for name, defaults in r.findall(live):
                    extra_item["mac_dinh"][name] = extra_item["mac_dinh"].get(name) or defaults  # Getenv("X", "") trước đó không tính
            if self.tick:
                for name in re.findall(r'\bDocNhip\(\s*' + NAME_RE, live):
                    extra_item["mac_dinh"][name] = extra_item["mac_dinh"].get(name) or self.tick
            for r, reason in IMPLICIT_DEFAULT:
                for name in r.findall(live):
                    extra_item["ngam"].setdefault(name, reason)
            for i, line in enumerate(lines):
                for var, name in ASSIGN_RE.findall(line):
                    for j in range(i + 1, min(i + 7, len(lines))):
                        if re.search(rf'\bif (?:len\()?{var}\)? *(==|!=) *(""|0)', lines[j]):
                            body = self._body(lines, j)  # `if ten == "" { ten, err = os.Hostname() … }` là mặc định, không phải bắt buộc
                            if "!=" in lines[j] or any(re.match(rf"\s*{var}\b[^=\n]*=", l) for l in body) or not any(USE_RE.search(l) for l in body):
                                extra_item["ngam"].setdefault(name, SKIP)
                            break
            call = r'[\w.]*\(\s*(?:[\w.]+\s*,\s*)?"([A-Z][A-Z0-9_]{2,})"'
            for n in re.findall(r'\bEnvBool\(\s*"([A-Z][A-Z0-9_]+)"', live):
                extra_item["kieu"].setdefault(n, "bool")
            for n in re.findall(r"ParseDuration\(\s*(?:strings\.TrimSpace\()?" + call, live) \
                    + re.findall(r'\bdocThoiLuong\([^,]+,[^,]+,\s*"([A-Z][A-Z0-9_]+)"', live) \
                    + re.findall(r'\bDocNhip\(\s*"([A-Z][A-Z0-9_]+)"', live):
                extra_item["kieu"][n] = "duration"
            for n in re.findall(r"Atoi\(\s*(?:strings\.TrimSpace\()?" + call, live):
                extra_item["kieu"][n] = "int"
            for name, defaults, kind in self._wrapped(f, live):
                fresh = name not in read  # key cách cũ đã nhận thì giữ nguyên kiểu như trước, trừ cờ chặt
                read.add(name)
                if defaults is COMPUTED:
                    extra_item["ngam"].setdefault(name, "computed in code")
                elif defaults is not None:
                    extra_item["mac_dinh"][name] = extra_item["mac_dinh"].get(name) or defaults
                if kind == "flag" or kind and fresh and name not in extra_item["kieu"]:
                    extra_item["kieu"][name] = kind
            extra_item["bang"].update(dict.fromkeys(_go_tables(live)))  # xét ở go(), sau khi đọc hết: kết quả không theo thứ tự tệp
            if not table:
                b2, d2, t2 = self._by_condition(live, {m or "" for m in IMPORT_RE.findall(s)})
                required |= b2
                condition |= d2
                for c, x in t2.items():
                    by_flag.setdefault(c, set()).update(x)
        by_var = set().union(*by_flag.values()) if by_flag else set()
        return read, required - condition - by_var, imp, correct_flag, condition - required - by_var, by_flag, extra_item

    def shared(self, pkg):
        """Biến của gói shared + các gói shared nó import (bắc cầu)."""
        if pkg in self._shared:
            return self._shared[pkg]
        self._shared[pkg] = (set(), set(), {"mac_dinh": {}, "kieu": {}, "ngam": {}, "bang": {}})  # chặn vòng
        d = self.repo / "srcroot/shared" / pkg.lstrip("/")
        if not d.is_dir():
            return self._shared[pkg]
        read, required_set, imp, _, _, _, extra_item = self._go(self._file(d, recurse=False), table=True)
        for p in imp - {pkg}:
            d2, b2, p2 = self.shared(p)
            read |= d2
            required_set |= b2
            for k in extra_item:
                extra_item[k] = {**p2[k], **extra_item[k]}
        self._shared[pkg] = (read, required_set, extra_item)
        return self._shared[pkg]

    def go(self, target):
        read, required_set, imp, correct_flag, ctl, by_key, extra_item = self._go(self._file(self.repo / GO[target]))
        self.condition[target] = ctl
        self.by_flag[target] = by_key
        for p in imp:
            d2, b2, p2 = self.shared(p)
            read |= d2
            required_set |= b2
            for k in extra_item:
                extra_item[k] = {**p2[k], **extra_item[k]}
        extra_item["kieu"].update({self.has[c]: "bool" for c in correct_flag if c in self.has})
        self.default[target], self.kind[target], self.implicit[target] = extra_item["mac_dinh"], extra_item["kieu"], extra_item["ngam"]
        if "/redisstream" in imp:
            self.stream_tg.add(target)
        if "/db" in imp:
            read |= REQUIRED_DB
            required_set |= REQUIRED_DB
        if "/redisstream" in imp:
            # ForService ráp tên CFM_STREAM_<SUFFIX> lúc chạy ⇒ lấy từ topology.go
            read |= self.stream.get(target, set())
        read |= {self.has[c] for c in correct_flag if c in self.has}
        read |= GO_RUNTIME
        in_table = extra_item.pop("bang")  # AC-780: chỉ thêm key chưa cách nào khác nhận; key đọc thẳng giữ nguyên nhóm, kể cả «chưa có mặc định»
        for name in {n for n, _ in in_table} - read:
            read.add(name)
            if (name, False) not in in_table:
                extra_item["ngam"].setdefault(name, SKIP)
        # Tiền tố ráp động ("CFM_STREAM_" + suffix) không phải tên biến.
        read = {b for b in read if not b.endswith("_")}
        return read - CODE_EXCEPTIONS - PLATFORM, required_set - CODE_EXCEPTIONS

    def web(self, target):
        found, defaults, implicit, indirect = set(), {}, {}, False
        for f in (self.repo / WEB[target]).rglob("*"):
            if not f.is_file() or f.suffix not in {".ts", ".tsx", ".js", ".mjs", ".cjs"} or skip(f):
                continue
            s = expand_aliases(strip_comments(f.read_text(errors="ignore")))
            indirect = indirect or bool(WEB_INDIRECT.search(s))
            for m in WEB_RE.finditer(s):
                found.add(next(g for g in m.groups() if g))
            found |= set(WEB_DYN.findall(s))
            for name_, _, chain, other_name in WEB_MD.findall(s):
                if chain:
                    defaults.setdefault(name_, chain)
                elif other_name and other_name not in ("null", "undefined") and not other_name.startswith("process"):
                    implicit.setdefault(name_, "computed in code")
            for name_ in WEB_SO.findall(s):
                implicit.setdefault(name_, SKIP)
        from doc_env_node import doc  # hàm bọc, tham số `env = process.env`, tên chọn bằng `? :`: bộ đọc Node đã hiểu
        for b in (b for x in (doc(self.repo / WEB[target])["dich"] if indirect else ()) for b in x["bien"]):
            if b["ten"] in found or b["ten"] == "NODE_ENV" or b.get("chi_cong_cu") or not any(c.startswith(("ham:", "tham-so:", "chon:")) for c in b["cach"]):
                continue
            found.add(b["ten"])
            if b["bat_buoc"] or not b.get("chac"):
                continue  # chỉ ghi Has default khi mọi chỗ đọc chắc chắn có giá trị lùi; còn lại để ở Review
            if b["mac_dinh"]:
                defaults.setdefault(b["ten"], b["mac_dinh"])
            else:
                implicit.setdefault(b["ten"], SKIP if b["kieu"] == "bool" else "computed in code")
        self.default[target], self.implicit[target] = defaults, implicit
        return found - PLATFORM, set()

    def all_items(self):
        out = {}
        for t in GO:
            out[t] = self.go(t)
        for t in WEB:
            out[t] = self.web(t)
        return out


def target_name(key):
    leaf = key.rstrip("/").split("/")[-1]
    leaf = re.sub(r"^aeh-[a-z]+-", "", leaf)
    leaf = re.sub(r"^(dev|sit|uat|pt|preprod|prod)-", "", leaf)
    leaf = re.sub(r"\.env(\.[a-z]+)?$", "", leaf)
    return LEAF.get(leaf, leaf)


def read_env(source):
    p = pathlib.Path(source).expanduser()
    out = {}
    if p.is_dir():
        for f in sorted(p.glob("*.env*")):
            v = {}
            for line in f.read_text(errors="ignore").splitlines():
                m = re.match(r"^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)$", line)
                if m:
                    v[m.group(1)] = re.split(r"\s+#", m.group(2), 1)[0].strip().strip("'\"")
            out[target_name(f.name)] = v
        return out
    for it in json.load(open(p)):
        v = it.get("secret_value")
        try:
            v = json.loads(v) if isinstance(v, str) else v
        except Exception:
            v = None
        if isinstance(v, dict):
            out[target_name(it["secret_key"])] = {k: ("" if x is None else str(x).lower() if isinstance(x, bool) else str(x)) for k, x in v.items()}
    return out


def check(env_name, env, reference, code, selected, external_source, q):
    condition, by_flag = q.condition, q.by_flag
    cfm = getattr(q, "khuon", "cfm") == "cfm"  # FR-143: luật giá trị, mặc định chung, nhánh theo value chỉ của khuôn ClassForMe
    result, error = {}, 0
    print(f"\n{'═' * 100}\n CHECK ENV '{env_name}'   (reference: {', '.join(reference) or 'none'})\n{'═' * 100}")
    absent_key = [t for t in code if (not selected or t in selected) and t not in env]
    for t in absent_key:
        print(f"\n■ {t}: ❌ NOT in the env source (no key or file found)")
        error += 1
    for t in sorted(env):
        if t not in code or (selected and t not in selected):
            continue
        read, required_set = code[t]
        v = env[t]
        has = {k for k, x in v.items() if str(x).strip()}
        empty = {k for k in v if k not in has}
        on_flags, off_flags = {}, {}
        for c, items in (by_flag.get(t) or {}).items():
            enabled_now = str(v.get(c.lstrip("!"), "")).strip().lower() in TRUTHY
            label = c.lstrip("!") + ("=false" if c.startswith("!") else "=true")
            for b in items:
                (on_flags if enabled_now != c.startswith("!") else off_flags).setdefault(b, []).append(label)
        for topics, cond_fn, items, description in SERVICES if cfm else ():
            if topics == t and cond_fn({k: str(x).strip() for k, x in v.items()}):
                for b in items:
                    on_flags.setdefault(b, []).append(description)
        required_set = set(required_set) | set(on_flags)
        r = {
            "bat_buoc_thieu": sorted(b for b in required_set if b not in has and b not in external_source),
            "thieu_so_tham_chieu": [], "bi_mat_rong": [], "co_dieu_kien": [], "mac_dinh": [], "khong_mac_dinh": [], "nguon_ngoai": [],
            "thua": sorted(k for k in v if k not in read), "nham_moi_truong": [],
            # bắt buộc vì cờ bật nhưng cấp từ nguồn ngoài ⇒ không kiểm được ở đây, phải soi manifest
            "ngoai_bat_buoc": sorted(f"{b} (because {','.join(on_flags[b])})" for b in on_flags if b not in has and b in external_source),
            "mac_dinh_local": [], "gia_tri_sai": [],
        }
        defaults, kind, implicit = q.default.get(t, {}), q.kind.get(t, {}), q.implicit.get(t, {})
        for k in sorted(has | {k for k in empty if kind.get(k) == "flag" and str(v[k])}):  # cờ chặt: chỉ dấu cách cũng là giá trị sai
            x = str(v[k]).strip()
            reason = None
            if kind.get(k) == "flag" and str(v[k]) not in ("true", "false"):
                reason = "only true or false is accepted (lowercase, no spaces)"
            elif kind.get(k) == "bool" and x.lower() not in BOOL_OK:
                reason = "not a bool (true/false, 1/0, yes/no, on/off)"
            elif kind.get(k) == "duration" and not DUR_RE.fullmatch(x):
                reason = "not a Go duration (e.g. 1s, 500ms, 10m)"
            elif kind.get(k) == "int" and not re.fullmatch(r"-?\d+", x):
                reason = "not an integer"
            elif cfm and k in VALUE and not VALUE[k][0](x):
                reason = VALUE[k][1]
            if reason:
                r["gia_tri_sai"].append(f"{k}{'' if SECRET_RE.search(k) or HIDDEN_VALUE else ' = ' + x} — {reason}"
                                        + (f" (currently {len(x.encode())} bytes)" if k == "IDN_OTP_HMAC_KEY" else ""))
        g = {k: str(x).strip() for k, x in v.items()}
        if cfm and g.get("R2_AUTO_CREATE_BUCKET", "").lower() in TRUTHY and g.get("APP_ENV", "").lower() in ("sit", "production"):
            r["gia_tri_sai"].append(f"R2_AUTO_CREATE_BUCKET=true is FORBIDDEN when APP_ENV={g['APP_ENV']} (file-asset fails to start)")
        if cfm and g.get("R2_PUBLIC_BUCKET") and g.get("R2_PUBLIC_BUCKET") == g.get("R2_BUCKET"):
            r["gia_tri_sai"].append("R2_PUBLIC_BUCKET equals R2_BUCKET (file-asset fails to start)")
        for b in sorted(read - has):
            if b in r["bat_buoc_thieu"]:
                continue
            if b in external_source:
                r["nguon_ngoai"].append(b)
            elif b in off_flags:
                r["co_dieu_kien"].append(f"{b} (when {','.join(off_flags[b])})")
            elif b in condition.get(t, set()):
                r["co_dieu_kien"].append(b)
            elif b in empty and SECRET_RE.search(b):
                r["bi_mat_rong"].append(b)
            elif b in defaults and LOCAL_RE.search(defaults[b]) and (not cfm or ONLY_WHEN.get(b, lambda g: True)({k: str(x).strip() for k, x in v.items()})):
                r["mac_dinh_local"].append(f"{b} (default '{defaults[b]}')")
            elif defaults.get(b) or cfm and b in SHARED_DEFAULT:
                r["mac_dinh"].append(f"{b} = {'…' if SECRET_RE.search(b) else defaults.get(b) or SHARED_DEFAULT[b]}")
            elif cfm and b in GO_RUNTIME:
                r["mac_dinh"].append(f"{b} (chosen by the Go runtime)")
            elif b in implicit:
                r["mac_dinh"].append(f"{b} ({implicit[b]})")
            elif any(b in (reference[e].get(t) or {}) and str(reference[e][t][b]).strip() for e in reference):
                r["thieu_so_tham_chieu"].append(b + " (" + ",".join(e for e in reference if str((reference[e].get(t) or {}).get(b, "")).strip()) + ")")
            else:
                r["khong_mac_dinh"].append(b)
        other = [e for e in ENVIRONMENT if e != env_name and not env_name.startswith(e)]
        for k in sorted(has):
            if SECRET_RE.search(k):
                continue
            x = str(v[k]).lower()
            x = re.sub(r"^(https?://[^/:]+?)\.[a-z]+(?=[:/]|$)", r"\1", x)  # bỏ đuôi tên miền (`r2.dev` không phải env dev)
            for e in other:
                if re.search(rf"(?<![a-z]){e}(?:[.\-:]|$)", x) and not re.search(rf"(?<![a-z]){re.escape(env_name)}[.\-:]", x):
                    r["nham_moi_truong"].append(k if HIDDEN_VALUE else f"{k} = {v[k]}")
                    break
        r["bat_buoc_thieu"] = [b + (f" (because {','.join(on_flags[b])})" if b in on_flags else "") for b in r["bat_buoc_thieu"]]
        r.update(so_ma=len(read), so_env=len(has), so_rong=len(empty))
        result[t] = r
        heavy = any(r[k] for k in ("bat_buoc_thieu", "thieu_so_tham_chieu", "bi_mat_rong", "nham_moi_truong",
                                  "ngoai_bat_buoc", "mac_dinh_local", "gia_tri_sai"))
        error += bool(r["bat_buoc_thieu"] or r["thieu_so_tham_chieu"] or r["mac_dinh_local"] or r["gia_tri_sai"])
        print(f"\n■ {t}: code reads {len(read)} · env has {len(has)} (empty {len(empty)})  {'⚠' if heavy else '✓'}")
        for label, k in (("❌ REQUIRED, MISSING (pod will not start)", "bat_buoc_thieu"),
                        ("❌ INVALID VALUE", "gia_tri_sai"),
                        ("❌ NOT SET — code default only works locally", "mac_dinh_local"),
                        ("❌ MISSING — reference env has it", "thieu_so_tham_chieu"),
                        ("⚠ REQUIRED (flag on) but supplied externally — check manifest/ExternalSecret", "ngoai_bat_buoc"),
                        ("⚠ EMPTY SECRET", "bi_mat_rong"),
                        ("⚠ VALUE POINTS TO ANOTHER ENVIRONMENT", "nham_moi_truong"),
                        ("⚠ conditionally required (flag off or other branch)", "co_dieu_kien"),
                        ("· supplied externally (not checked)", "nguon_ngoai"),
                        ("⚠ not set, code has no default", "khong_mac_dinh"),
                        ("· has a default in code", "mac_dinh"),
                        ("· extra (Jig does not see the code reading it)", "thua")):
            if r[k]:
                long = k in ("nham_moi_truong", "gia_tri_sai")
                sep = "\n        " if long else ", "
                print(f"   {label} ({len(r[k])}): " + ("\n        " if long else "") + sep.join(r[k]))
    cross = check_cross(env_name, env, code, selected, q) if cfm else []  # kiểm chéo của Project khác khai theo Project, chưa có ở 1.21
    if cross:
        print(f"\n■ CROSS-SERVICE CHECKS '{env_name}'")
        for x in cross:
            print("   " + x)
    result["_kiem_cheo"] = cross
    result["_vang_key"] = absent_key
    return result, error + sum(x.startswith("❌") for x in cross)


def check_cross(env_name, env, code, selected, q):
    """Những thứ phải KHỚP giữa các service trong cùng một env. Không in value bí mật."""
    import hashlib
    found = []

    def vals(t, b):  # giá trị hiệu lực: env đặt, không thì mặc định trong mã
        x = str((env.get(t) or {}).get(b, "")).strip()
        return x if x else q.default.get(t, {}).get(b, "") or SHARED_DEFAULT.get(b, "")

    read_vars = lambda b: [t for t in sorted(env) if t in code and b in code[t][0] and (not selected or t in selected)]

    def group(d, hash_of=False):
        hash_of = hash_of or (HIDDEN_VALUE and not set(d.values()) <= {"true", "false"})
        g = {}
        for t, x in d.items():
            g.setdefault(hashlib.sha256(x.encode()).hexdigest()[:8] if hash_of else (x or "∅"), []).append(t)
        return " | ".join(f"{k}: {', '.join(v)}" for k, v in g.items())

    # ① cờ di trú + cờ «đã chốt» với ACN: mọi target đọc phải cùng giá trị
    has = set(q.has.values()) | {b for t in code for b in code[t][0] if re.fullmatch(r"ACN_\w+_DA_CHOT", b)}
    for b in sorted(has):
        d = {t: ("true" if vals(t, b).lower() in TRUTHY else "false") for t in read_vars(b)}
        if len(set(d.values())) > 1:
            found.append(f"❌ {b} differs across the targets that read it — {group(d)}")
    # ② thân Jenkins INT phải bằng đúng STF (lệch ⇒ PROVISION_CONFIG_MISMATCH)
    if "storefront-catalog" in env and "integration-data-sync" in env:
        for b in ("JENKINS_ENVIRONMENT", "JENKINS_BASE_DOMAIN", "PROVISIONING_CNAME_TARGET", "JENKINS_PROXIED"):
            a, c = vals("storefront-catalog", b), vals("integration-data-sync", b)
            if a != c:
                found.append(f"❌ {b}: STF '{hidden(a) or '∅'}' ≠ INT '{hidden(c) or '∅'}' (INT rejects ProvisionRequested)")
    # ③ tên stream: bên phát và bên nghe phải cùng tên
    for b in sorted({b for t in code for b in code[t][0] if re.fullmatch(r"CFM_STREAM_[A-Z_]+_EVENTS", b)}):
        d = {t: vals(t, b) for t in read_vars(b)}
        if len(set(d.values())) > 1:
            found.append(f"❌ {b} differs — {group(d)}")
        for t, x in d.items():
            if x and not x.startswith(env_name + "."):
                found.append(f"⚠ {b} in {t} = '{hidden(x)}' lacks the prefix '{env_name}.'")
    # ④ Redis của stream: mọi target dùng stream phải cùng một Redis
    topics = [t for t in sorted(q.stream_tg) if t in env and (not selected or t in selected)]
    for b in ("REDIS_HOST", "REDIS_PORT", "REDIS_DB"):
        d = {t: vals(t, b) for t in topics}
        if len(set(d.values())) > 1:
            found.append(f"⚠ {b} differs across the stream services (different Redis ⇒ events are not shared) — {group(d)}")
    # ⑤ token nội bộ: bên gọi gửi, bên nhận so ⇒ phải bằng nhau (so băm)
    d = {t: vals(t, "INTERNAL_SERVICE_TOKEN") for t in read_vars("INTERNAL_SERVICE_TOKEN") if vals(t, "INTERNAL_SERVICE_TOKEN")}
    if len(set(d.values())) > 1:
        found.append(f"❌ INTERNAL_SERVICE_TOKEN differs (grouped by hash) — {group(d, hash_of=True)}")
    # ⑥ SVC_<X>_URL trỏ đúng service, đúng env
    for t in sorted(env):
        if t not in code or (selected and t not in selected):
            continue
        for b, x in sorted((env[t] or {}).items()):
            m = re.fullmatch(r"SVC_([A-Z]+)_URL", b)
            x = str(x).strip()
            if not m or not x or m.group(1) not in SVC_URL:
                continue
            if SVC_URL[m.group(1)] not in x:
                found.append(f"❌ {t}: {b} = {hidden(x)} does not point to {SVC_URL[m.group(1)]}")
            elif not re.search(rf"(?<![a-z]){env_name}[.\-]", x) and "localhost" not in x:
                found.append(f"⚠ {t}: {b} = {hidden(x)} does not contain the env name '{env_name}'")
    return found


def main():
    ap = argparse.ArgumentParser(description="Check that CFM service envs are complete, against the code.")
    ap.add_argument("--repo", required=True, help="classforme-viper root (with srcroot/)")
    ap.add_argument("--env", action="append", required=True, metavar="NAME=SOURCE",
                    help="aws_secrets_<env>.json file or <service>.env directory; repeatable")
    ap.add_argument("--tat-ca", action="store_true", help="check every env, not only the first")
    ap.add_argument("--service", default="", help="check only these services (comma-separated)")
    ap.add_argument("--nguon-ngoai", default=EXTERNAL_SOURCE, help="variables supplied elsewhere, absence is not an error")
    ap.add_argument("--json", help="write results to a JSON file")
    a = ap.parse_args()

    q = Scan(a.repo)
    try:
        sha = subprocess.run(["git", "-C", str(q.repo), "rev-parse", "--short", "HEAD"],
                             capture_output=True, text=True).stdout.strip()
    except Exception:
        sha = ""
    code = q.all_items()
    print(f"Code: {q.repo}{' @ ' + sha if sha else ''} · {len(code)} service · "
          + " · ".join(f"{t} {len(d)}" for t, (d, _) in code.items()))
    envs = {}
    for x in a.env:
        name_, _, source = x.partition("=")
        if not source:
            sys.exit(f"--env must be NAME=SOURCE: {x}")
        envs[name_] = read_env(source)
    selected = {s for s in a.service.split(",") if s}
    outside = {s for s in a.nguon_ngoai.split(",") if s}
    check_list = list(envs) if a.tat_ca else list(envs)[:1]
    total, error = {}, 0
    for e in check_list:
        r, l = check(e, envs[e], {k: v for k, v in envs.items() if k != e}, code, selected, outside, q)
        total[e] = r
        error += l
    print(f"\n{'─' * 100}\nResult: {'COMPLETE' if not error else f'INCOMPLETE — services with missing variables: {error}'}"
          " (❌ = must fix · ⚠ = review · · = info)")
    if a.json:
        json.dump(total, open(a.json, "w"), ensure_ascii=False, indent=2)
        print("wrote:", a.json)
    sys.exit(1 if error else 0)


if __name__ == "__main__":
    main()

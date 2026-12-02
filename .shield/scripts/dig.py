#!/usr/bin/env python3
"""dig.py — khảo cổ đơn vị cho brownfield: đào từ chính mã, không cần PRD hay ARCHITECTURE.

    python3 .shield/scripts/dig.py --root . --round 0 [--incidents incidents.toml] [--json]

Đào bốn mỏ, mỗi mỏ ra đơn vị có lệnh tạo biên lai THẬT chứ không phải "TODO":
  1. Schema: UNIQUE, CHECK, TRIGGER trong migration SQL → đơn vị AD, probe kiểm ràng buộc có thật trong DB sống.
  2. Route và event → đơn vị C, probe gọi endpoint thật.
  3. Test cũ → đơn vị AC, receipt_cmd là chạy đúng file test đó (biên lai ĐO của lens machine).
  4. Sự cố cũ (--incidents) → kho tái phát replay/ và phép đo "Shield bắt lại được N/M", số quyết định có nên vào brownfield này không.

Ghi: pack/<vòng>/units.dig.toml · pack/<vòng>/DIG.md · .shield/dig/probes/*.sh · .shield/replay/dig-incidents.toml
Không ghi đè units.toml. Dùng lại scanner của overview.py, không chép.
"""
from __future__ import annotations

import argparse
import json
import re
import shlex
import subprocess
import sys
import tomllib
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))
import overview as ov  # noqa: E402

PROBE_HEADER = "#!/usr/bin/env bash\n# Sinh bởi shield dig. Exit 0 = GIỮ, 1 = BÁC, khác = không tái hiện được.\nset -u\n"
PROBE_HEADER_DUA = ("#!/usr/bin/env bash\n"
                    "# Sinh bởi shield dig — LỚP 2, GHI DỮ LIỆU. Chỉ chạy trên DB dùng một lần (SHIELD_DSN_DUA).\n"
                    "# Exit 0 = GIỮ, 1 = BÁC, khác = không tái hiện được.\nset -u\n")


def slug(s: str) -> str:
    """Rút chuỗi về id hợp lệ. vd: '/webhooks/sns/:channel_id' → 'webhooks.sns.channel_id'"""
    s = re.sub(r"[:{}]", "", s)
    s = re.sub(r"[^A-Za-z0-9_-]+", ".", s).strip(".")
    return s[:60] or "x"


def boundary_of(path: str) -> str:
    """Tên boundary/bff/app từ đường dẫn, để id không trùng khi hai service có cùng bảng hay route.
    vd: srcroot/boundaries/storefront-catalog/migrations/x.sql → storefront-catalog
    """
    m = re.search(r"(?:boundaries|bff|web-experiences|mobile-experiences)/([\w-]+)/", path)
    return m.group(1) if m else (path.split("/")[0] if "/" in path else "root")


# Thiếu cấu hình KHÁC với bất biến bị vi phạm: `${SHIELD_DSN:?}` làm bash thoát mã 1, mà mã 1 là BÁC.
THIEU_DSN = ('if [ -z "${SHIELD_DSN:-}" ]; then echo "CHƯA CẤU HÌNH: thiếu SHIELD_DSN — khai ở .shield/env"; exit 3; fi')

PORT_CALL = re.compile(r'Getenv\("PORT_[A-Z_]+"\s*,\s*(?:shared\.)?Getenv\("PORT"\s*,\s*"(\d+)"\)')
SCHEMA_CALL = re.compile(r'SchemaFromEnv\(\s*"[A-Z_]+"\s*,\s*"([a-z0-9_]+)"')


def schemas_of(root: Path) -> dict[str, str]:
    """boundary → schema Postgres, ĐỌC TỪ MÃ: `SchemaFromEnv("DB_SCHEMA_INT", "integration_data_sync")`.

    Không đoán bằng cách đổi `-` thành `_`: mỗi boundary tự khai schema mặc định của nó ở
    `cmd/server/main.go`, và một DB gom cả năm boundary thì `\\d+ inbox_messages` không có schema
    sẽ trượt hoặc trỏ nhầm bảng cùng tên của boundary khác.
    """
    out: dict[str, str] = {}
    for p in sorted(root.glob("srcroot/boundaries/*/cmd/server/main.go")):
        m = SCHEMA_CALL.search(p.read_text(encoding="utf-8", errors="replace"))
        if m:
            out[p.parents[2].name] = m.group(1)
    return out


def toml_str(s: str) -> str:
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"') + '"'


# ---------- 1. schema → AD ----------

def sh_quote(v: str) -> str:
    """Trích dẫn chuỗi cho bash: bọc nháy đơn, thoát nháy đơn bên trong."""
    return "'" + str(v).replace("'", "'\\''") + "'"


def sql_lit(v: str) -> str:
    """Chuỗi hằng SQL, nhân đôi dấu nháy đơn."""
    return "'" + str(v).replace("'", "''") + "'"


COT = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
TEN_COT = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
KHONG_PHAI_COT = {"NOT", "ANY", "ALL", "AND", "OR", "IN", "IS", "NULL", "CHECK", "CAST", "TRUE", "FALSE"}


def probe_schema(kind: str, table: str, detail: str) -> str:
    """Script kiểm ràng buộc có thật trong DB sống, HỎI THẲNG CATALOG (pg_index/pg_constraint/pg_trigger).

    Không đọc `\\d+`: với `-At` psql cắt luôn phần chỉ mục và ràng buộc, nên bản cũ grep "unique"
    trên đầu ra rỗng và BÁC nhầm mọi đơn vị AD. Đo trên cfm_203 ngày 2026-09-09:
    `integration_data_sync.inbox_messages` có UNIQUE(event_id) thật (chính là primary key)
    mà probe cũ vẫn kêu BÁC.

    `table` là tên đã gắn schema khi biết schema. Lớp 1 chỉ ĐỌC catalog, không chạm dữ liệu.
    vd: kind=unique, table=integration_data_sync.inbox_messages, detail=event_id
    """
    needle = detail.split(" [")[0].split("]")[0]
    if kind == "unique" and not all(TEN_COT.fullmatch(c.strip()) for c in needle.split(",") if c.strip()):
        # Index biểu thức hoặc index một phần: `ON pricing_models ((TRUE)) WHERE is_default`,
        # `lower(domain)`, `COALESCE(parent_id, 0)`. Bộ tách cột của dig không đọc được, mà đoán bừa
        # thì hoặc BÁC oan hoặc GIỮ oan — cả hai đều tệ hơn nói "chưa rõ". Probe in ra index thật
        # để người soi, exit 3 = không tái hiện được = CHUA_RO.
        liet_ke = ("SELECT indexdef FROM pg_indexes WHERE schemaname || '.' || tablename = "
                   f"{sql_lit(table)}")
        return PROBE_HEADER + "\n".join([
            THIEU_DSN,
            f'echo "CHƯA RÕ: {table} khai UNIQUE trên biểu thức ({needle}), máy chưa so được — soi tay các index dưới đây:"',
            'psql "$SHIELD_DSN" -Atc ' + sh_quote(liet_ke) + ' 2>&1 || true',
            "exit 3",
            "",
        ])
    if kind == "unique":
        cot = sorted(c.strip() for c in needle.split(",") if c.strip())
        mang = "ARRAY[" + ", ".join(sql_lit(c) for c in cot) + "]::name[]"
        sql = ("SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid "
               f"WHERE c.oid = {sql_lit(table)}::regclass AND i.indisunique AND "
               "(SELECT array_agg(a.attname ORDER BY a.attname) FROM unnest(i.indkey) k "
               f"JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k) = {mang}")
        mo_ta = "UNIQUE trên (" + ", ".join(cot) + ")"
    elif kind == "trigger":
        sql = (f"SELECT count(*) FROM pg_trigger WHERE tgrelid = {sql_lit(table)}::regclass "
               f"AND NOT tgisinternal AND tgname = {sql_lit(needle)}")
        mo_ta = f"trigger {needle}"
    else:
        # Postgres CHUẨN HOÁ biểu thức: `status IN ('a','b')` in ra thành
        # `CHECK ((status = ANY (ARRAY['a'::text, 'b'::text])))`. Khớp nguyên văn mẩu migration
        # là BÁC nhầm mọi CHECK dạng IN — đo trên cfm_203 ngày 2026-09-09: 43/43 BÁC đều thế.
        # Nên chỉ hỏi: bảng có CHECK nào nhắc tới CỘT đó không.
        cot = next((t for t in COT.findall(needle) if t.upper() not in KHONG_PHAI_COT), "")
        dieu_kien = f"AND pg_get_constraintdef(oid) ILIKE {sql_lit('%' + cot + '%')}" if cot else ""
        sql = (f"SELECT count(*) FROM pg_constraint WHERE conrelid = {sql_lit(table)}::regclass "
               f"AND contype = 'c' {dieu_kien}").strip()
        mo_ta = f"CHECK nhắc tới cột {cot}" if cot else "CHECK nào đó"
    than = [
        THIEU_DSN,
        "# Lớp 1 — chỉ ĐỌC catalog, không chạm dữ liệu: ràng buộc migration khai có thật trong DB sống?",
        'n="$(psql "$SHIELD_DSN" -Atc ' + sh_quote(sql) + ' 2>&1)" || { echo "$n"; exit 3; }',
        'case "$n" in *[!0-9]*) echo "không đọc được catalog: $n"; exit 3 ;; "") echo "catalog rỗng"; exit 3 ;; esac',
        'if [ "$n" -ge 1 ]; then',
        f'  echo "GIỮ: {table} có {mo_ta}"',
        "  # Lớp 2 (điền tay để lên bậc ĐO thật) — GHI vào DB, chỉ chạy trên DB dùng một lần:",
        '  #   psql "$SHIELD_DSN" -c "INSERT ..." & psql "$SHIELD_DSN" -c "INSERT ..." & wait',
        f'  #   n=$(psql "$SHIELD_DSN" -Atc "SELECT count(*) FROM {table} WHERE ...") ; [ "$n" = 1 ] || exit 1',
        "  exit 0",
        "fi",
        f'echo "BÁC: {table} KHÔNG có {mo_ta} trong DB sống, dù migration khai"',
        "exit 1",
        "",
    ]
    return PROBE_HEADER + "\n".join(than)


def probe_dua(table: str, cols: list[str], bong: str) -> str:
    """LỚP 2 — phép ĐUA: hai lượt ghi cùng khoá vào bảng bóng, còn đúng một dòng thì UNIQUE thật sự giữ.

    Lớp 1 chỉ hỏi catalog "ràng buộc có tồn tại"; lớp 2 hỏi "nó có CHẶN không". Khác nhau: một index
    unique bị `NOT VALID`, bị drop trong migration sau, hay bảng bị thay bằng view thì lớp 1 vẫn xanh.

    GHI dữ liệu, nên hai chốt chặn: đòi `SHIELD_DSN_DUA` riêng, và TỪ CHỐI khi nó trùng `SHIELD_DSN` của
    lớp 1. Ghi vào **bảng bóng** `LIKE <bảng> INCLUDING ALL` (mang theo index và CHECK, không mang
    khoá ngoại), tạo rồi xoá trong cùng lượt chạy — không đụng dữ liệu thật của bảng gốc.

    Câu INSERT dựng tại chỗ từ `information_schema.columns`: cột khoá lấy hằng cố định theo kiểu,
    cột NOT NULL còn lại lấy giá trị độn. Không đoán trước lược đồ ở lúc sinh probe.
    """
    sch, ten = (table.split(".", 1) + [""])[:2] if "." in table else ("public", table)
    mang = "ARRAY[" + ", ".join(sql_lit(c) for c in cols) + "]"
    # `chk` — giá trị mà CHECK của chính cột ấy CHO PHÉP.
    #
    # Vì sao cần: giá trị độn cố định `'shield-dua'` bị mọi CHECK dạng bảng giá trị chặn thẳng, cả hai
    # lượt ghi đều hỏng, phép đua không chạy và probe trả 3. Đo 2026-09-10 trên cụm CFM: 25 trong 68
    # probe lớp 2 tắc đúng vì thế — `kairo_webhook_events_event_type_check` từ chối `'shield-dua'`, nên
    # bất biến UNIQUE của bảng ấy không bao giờ được ĐO, chỉ mãi "chưa rõ".
    #
    # Cách lấy: đọc `pg_get_constraintdef` của các CHECK có nhắc tên cột, rồi lấy hằng chuỗi ĐẦU TIÊN
    # đứng sau tên cột. Postgres in `IN (...)` thành `col = ANY (ARRAY['a'::text, 'b'::text])`, nên
    # một phép so khớp là đủ cho cả `IN`, `= ANY` lẫn `col = 'x'`. CHECK không chứa hằng chuỗi (kiểu
    # `length(x) > 3`) trả NULL và rơi về giá trị độn cũ — không lùi so với trước.
    chk = (
        "(SELECT (regexp_match(pg_get_constraintdef(pc.oid), c.column_name || $re$[^']*'([^']+)'$re$))[1] "
        "FROM pg_constraint pc WHERE pc.conrelid = format('%I.%I', " + sql_lit(sch) + ", " + sql_lit(bong) + ")::regclass "
        "AND pc.contype = 'c' AND pg_get_constraintdef(pc.oid) ~ ('\\m' || c.column_name || '\\M') "
        "ORDER BY pc.oid LIMIT 1)"
    )
    dung_cau = (
        "SELECT format('INSERT INTO %I.%I (%s) VALUES (%s)', " + sql_lit(sch) + ", " + sql_lit(bong) + ", "
        "string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position), "
        "string_agg(val, ', ' ORDER BY ordinal_position)) FROM ("
        "SELECT column_name, ordinal_position, CASE WHEN column_name = ANY (" + mang + ") THEN "
        "CASE data_type WHEN 'uuid' THEN quote_literal('11111111-1111-1111-1111-111111111111')||'::uuid' "
        "WHEN 'boolean' THEN 'true' WHEN 'jsonb' THEN quote_literal('{\"shield\":\"dua\"}')||'::jsonb' "
        "ELSE CASE WHEN data_type IN ('bigint','integer','smallint','numeric','double precision','real') "
        "THEN '424242' ELSE quote_literal(COALESCE(chk, 'shield-dua-khoa')) END END "
        "WHEN data_type = 'uuid' THEN 'gen_random_uuid()' "
        "WHEN data_type IN ('text','character varying','character') THEN quote_literal(COALESCE(chk, 'shield-dua')) "
        "WHEN data_type LIKE 'timestamp%' OR data_type LIKE 'date%' THEN 'now()' "
        "WHEN data_type IN ('bigint','integer','smallint','numeric','double precision','real') THEN '1' "
        "WHEN data_type = 'boolean' THEN 'false' "
        "WHEN data_type IN ('jsonb','json') THEN quote_literal('{}')||'::'||data_type "
        "WHEN data_type = 'ARRAY' THEN 'ARRAY[]::text[]' ELSE 'NULL' END AS val "
        "FROM (SELECT c.column_name, c.ordinal_position, c.data_type, " + chk + " AS chk "
        "FROM information_schema.columns c WHERE c.table_schema = " + sql_lit(sch) + " AND c.table_name = " + sql_lit(bong) + " "
        "AND c.is_identity = 'NO' AND c.is_generated = 'NEVER' "
        "AND ((c.is_nullable = 'NO' AND c.column_default IS NULL) OR c.column_name = ANY (" + mang + "))) c) t"
    )
    day_du = f"{sch}.{bong}"
    than = [
        'if [ -z "${SHIELD_DSN_DUA:-}" ]; then echo "CHƯA CẤU HÌNH: thiếu SHIELD_DSN_DUA (DB dùng một lần)"; exit 3; fi',
        'if [ "$SHIELD_DSN_DUA" = "${SHIELD_DSN:-}" ]; then',
        '  echo "TỪ CHỐI: SHIELD_DSN_DUA trùng SHIELD_DSN — lớp 2 GHI dữ liệu, phải là DB dùng một lần"; exit 3',
        "fi",
        f'psql "$SHIELD_DSN_DUA" -v ON_ERROR_STOP=1 -Atq -c "SET client_min_messages TO WARNING" -c "DROP TABLE IF EXISTS {day_du}" '
        f'-c "CREATE TABLE {day_du} (LIKE {table} INCLUDING ALL)" >/dev/null || '
        f'{{ echo "không dựng được bảng bóng {day_du}"; exit 3; }}',
        'cau="$(psql "$SHIELD_DSN_DUA" -Atc ' + sh_quote(dung_cau) + ')" || { echo "không dựng được câu INSERT"; exit 3; }',
        '[ -n "$cau" ] || { echo "câu INSERT rỗng — bảng không có cột nào dựng được"; exit 3; }',
        '# Hai lượt ghi ĐỒNG THỜI cùng khoá.',
        'psql "$SHIELD_DSN_DUA" -Atq -c "$cau" >/dev/null 2>&1 &',
        'psql "$SHIELD_DSN_DUA" -Atq -c "$cau" >/dev/null 2>&1 &',
        "wait",
        f'n="$(psql "$SHIELD_DSN_DUA" -Atc "SELECT count(*) FROM {day_du}")" || {{ echo "không đếm được"; exit 3; }}',
        f'psql "$SHIELD_DSN_DUA" -Atq -c "DROP TABLE IF EXISTS {day_du}" >/dev/null 2>&1',
        'case "$n" in ""|*[!0-9]*) echo "không đếm được: $n"; exit 3 ;; esac',
        'if [ "$n" = 1 ]; then',
        f'  echo "GIỮ: đua hai lượt ghi cùng khoá ({", ".join(cols)}) vào bản sao {table}, còn đúng 1 dòng"',
        "  exit 0",
        "fi",
        # 0 dòng = CẢ HAI lượt ghi hỏng, thường vì `LIKE … INCLUDING ALL` không chép khoá ngoại
        # nên hàng giả không có cha, hoặc vì một CHECK mà giá trị giả không thoả. Phép đua chưa
        # từng chạy ⇒ chưa biết UNIQUE có chặn hay không. Đọc 0 thành BÁC là kết tội một bất
        # biến bằng chính việc không đo được nó — vòng 7 ghi 14 lời buộc tội kiểu đó.
        'if [ "$n" = 0 ]; then',
        f'  echo "CHƯA RÕ: cả hai lượt ghi vào bản sao {table} đều hỏng nên phép đua không chạy —"',
        '  echo "  thường do LIKE … INCLUDING ALL không chép khoá ngoại, hoặc CHECK từ chối giá trị giả."',
        '  echo "  Chạy tay một lượt INSERT dưới đây để xem lỗi thật:"',
        '  echo "  $cau"',
        "  exit 3",
        "fi",
        f'echo "BÁC: đua hai lượt ghi cùng khoá ({", ".join(cols)}) còn $n dòng — UNIQUE của {table} KHÔNG chặn"',
        "exit 1",
        "",
    ]
    return PROBE_HEADER_DUA + "\n".join(than)


def units_from_schema(tables: list[dict], probes: dict[str, str], schemas: dict[str, str] | None = None) -> list[dict]:
    """Mỗi UNIQUE, CHECK, TRIGGER thành một AD kèm probe. vd: inbox_messages.event_id UNIQUE → AD-inbox_messages.uq.event_id"""
    units: list[dict] = []
    seen: set[str] = set()
    schemas = schemas or {}
    for t in tables:
        b_tho = t.get("boundary") or boundary_of(t["migration"])
        sch = schemas.get(b_tho, "")
        name = f"{sch}.{t['name']}" if sch else t["name"]
        b = slug(b_tho)
        for uq in t.get("uniques", []):
            cols = uq.split(" [")[0]
            uid = f"AD-{b}.{slug(t['name'])}.uq.{slug(cols)}"
            if uid in seen:
                continue
            seen.add(uid)
            pid = uid.replace("AD-", "")
            probes[pid] = probe_schema("unique", name, cols)
            cot_thuong = [c.strip() for c in cols.split(",") if TEN_COT.fullmatch(c.strip())]
            if sch and len(cot_thuong) == len([c for c in cols.split(",") if c.strip()]):
                # `slug` đổi mọi ký tự lạ thành DẤU CHẤM, nên khoá nhiều cột ra
                # `shield_dua_x_a.b` và tên đầy đủ thành `schema.shield_dua_x_a.b` — Postgres đọc là
                # tên ba đoạn: "improper relation name (too many dotted names)". Đo vòng 7: 34/74
                # probe lớp 2 chết vì đúng chỗ này. Tên bảng chỉ được có chữ, số, gạch dưới.
                bong = re.sub(r"[^A-Za-z0-9_]", "_", "shield_dua_" + t["name"] + "_" + cols)[:55]
                probes[pid + ".l2"] = probe_dua(name, cot_thuong, bong)
            # Cùng lý do như CHECK: scope là migration chạm ràng buộc lần cuối.
            nguon_uq = next((t["uq_src"][j] for j, c in enumerate(t.get("uniques", []))
                             if c == uq and j < len(t.get("uq_src") or [])), t["migration"])
            units.append({"id": uid, "type": "AD", "title": f"{name}: duy nhất theo ({cols})",
                          "scope": [nguon_uq], "receipt_cmd": f"bash .shield/dig/probes/{pid}.sh",
                          "falsifier": f"SELECT {cols}, count(*) FROM {name} GROUP BY {cols} HAVING count(*) > 1",
                          "needs": ["state"], "touches": ["trigger-table"] if t.get("triggers") else [], "source": f"schema {t['migration']}"})
        for i, ck in enumerate(t.get("checks", []), 1):
            # Đặt tên theo CỘT bị ràng buộc, không theo thứ tự xuất hiện. Đánh số thứ tự làm mã
            # đơn vị đổi nghĩa mỗi lần schema thêm/bớt một CHECK: đo trên classforme vòng 7, sau
            # khi bộ trích biết đọc `ALTER TABLE`, chín mã đổi bất biến mà không ai hay —
            # `teacher_page_reviews.ck.1` từ CHECK `kind` thành CHECK `status`. Mã đơn vị phải
            # trỏ mãi vào một mệnh đề, nếu không thì biên lai của vòng trước nói về thứ khác.
            # Ưu tiên TÊN ràng buộc trong DDL (`ck_pricing_default_enabled`) — nó là thứ ổn
            # định nhất và bộ trích đã bắt được. Không có tên thì lấy cột đầu tiên, KHÔNG phân
            # biệt hoa thường: biểu thức mở đầu bằng từ khoá viết hoa (`NOT is_default OR …`)
            # trước đây rơi về số thứ tự, tức vẫn mang đúng cái tật đang đi vá.
            ten_dd = (t.get("ck_ten") or [None] * len(t["checks"]))[i - 1] if i - 1 < len(t.get("ck_ten") or []) else None
            # Tên Postgres TỰ ĐẶT (`<bảng>_<cột>_check`) rút về đúng tên cột: ràng buộc viết
            # thẳng ở dòng cột không có tên, ràng buộc ấy sau khi `ALTER` lại có tên tự sinh —
            # cùng MỘT bất biến mà hai mã thì biên lai vòng trước mất chỗ bám.
            if ten_dd:
                goc = re.sub(r"^" + re.escape(t["name"]) + r"_", "", ten_dd)
                if goc.endswith("_check"):
                    ten_dd = goc[: -len("_check")]
            cot = re.search(r"\b([a-z_][a-z0-9_]*)\b", ck, re.I) if not ten_dd else None
            ten_ck = slug(ten_dd) if ten_dd else (slug(cot.group(1).lower()) if cot else str(i))
            uid = f"AD-{b}.{slug(t['name'])}.ck.{ten_ck}"
            if uid in seen:                       # hai CHECK cùng tên gợi ý
                uid = f"{uid}.{i}"
            if uid in seen:
                continue
            seen.add(uid)
            pid = uid.replace("AD-", "")
            probes[pid] = probe_schema("check", name, ck.split("(")[0].strip()[:30] or "CHECK")
            # Scope là migration chạm ràng buộc LẦN CUỐI, không phải migration dựng bảng. Lấy
            # nhầm thì `title` tả schema sau `ALTER` còn `scope` trỏ tệp cũ — đo được 7/44 đơn vị
            # lệch, nặng nhất `teacher_page_reviews.ck.kind` trỏ về tệp còn khai giá trị đã bỏ.
            # `scope_hash` tính trên tệp ấy, tức hiệu lực biên lai cũng khoá nhầm chỗ.
            nguon = (t.get("ck_src") or [])[i - 1] if i - 1 < len(t.get("ck_src") or []) else t["migration"]
            units.append({"id": uid, "type": "AD", "title": f"{name}: CHECK {ck[:60]}",
                          "scope": [nguon], "receipt_cmd": f"bash .shield/dig/probes/{pid}.sh",
                          "falsifier": f"SELECT count(*) FROM {name} WHERE NOT ({ck})",
                          "needs": ["state"], "touches": [], "source": f"schema {t['migration']}"})
        for trg in t.get("triggers", []):
            uid = f"AD-{b}.{slug(t['name'])}.trg.{slug(trg)}"
            if uid in seen:
                continue
            seen.add(uid)
            pid = uid.replace("AD-", "")
            probes[pid] = probe_schema("trigger", name, trg)
            units.append({"id": uid, "type": "AD", "title": f"{name}: trigger {trg} (append-only hoặc bảo vệ khác)",
                          "scope": [t["migration"]], "receipt_cmd": f"bash .shield/dig/probes/{pid}.sh",
                          "falsifier": f"UPDATE {name} SET ... WHERE ... -- phải bị trigger {trg} từ chối",
                          "needs": ["state"], "touches": ["trigger-table"], "source": f"schema {t['migration']}"})
    return units


# ---------- 2. route, event → C ----------

def probe_route(method: str, path: str, base: str = "") -> str:
    """curl endpoint thật; 404 hoặc 000 là BÁC (route khai mà không sống). vd: GET /healthz → 200 → GIỮ

    `base` là URL mặc định của ĐÚNG boundary sở hữu route, đọc từ cổng mặc định trong
    `cmd/server/main.go`. Một `SHIELD_BASE_URL` chung cho cả bảy service là sai: bảy cổng khác nhau,
    và route của storefront gọi vào cổng của bff sẽ ra 404 = BÁC oan.
    `SHIELD_BASE_URL` đặt tay vẫn thắng, để trỏ sang môi trường khác.

    `/internal/*` đòi header `X-Internal-Token`; không có token thì 401 — vẫn tính là route SỐNG,
    nhưng probe nói rõ là chưa qua được cổng quyền.
    """
    mac_dinh = f'"${{SHIELD_BASE_URL:-{base}}}"' if base else '"${SHIELD_BASE_URL:?đặt SHIELD_BASE_URL=http://localhost:8080}"'
    noi_bo = path.startswith("/internal")
    than = [
        f"url={mac_dinh}",
        'tok="${SHIELD_INTERNAL_TOKEN:-}"',
        "# Tham số đường dẫn (:id, {id}) giữ nguyên: probe hỏi route CÓ ĐĂNG KÝ không, không hỏi",
        "# bản ghi có tồn tại không. Phép phân biệt hai thứ đó nằm ở nhánh 404 bên dưới.",
    ]
    if noi_bo:
        than.append('set -- -H "X-Internal-Token: $tok"')
    else:
        than.append("set --")
    than += [
        'tmp="$(mktemp)"; trap \'rm -f "$tmp"\' EXIT',
        f'code="$(curl -sS -o "$tmp" -w \'%{{http_code}}\' -X {method} "$@" "$url{path}" 2>/dev/null || echo 000)"',
        '# curl vẫn in "000" khi hỏng rồi `|| echo 000` in thêm ⇒ "000000", trượt hết mọi nhánh',
        '# và rơi vào `*)` = GIỮ. Một service chết mà probe báo GIỮ là dối trá tệ hơn báo oan.',
        'code="${code: -3}"',
        'case "$code" in',
        f'  000) echo "CHƯA RÕ: {method} {path} không nối được $url — service không chạy là lỗi môi trường, không phải hợp đồng gãy"; exit 3 ;;',
        "  404)",
        '    noidung="$(tr -d " \\n\\r" < "$tmp")"',
        '    if [ "$noidung" = "{\\"message\\":\\"NotFound\\"}" ] || [ -z "$noidung" ]; then',
        f'      echo "BÁC: {method} {path} — router trả 404 mặc định, route không đăng ký"; exit 1',
        "    fi",
        f'    echo "GIỮ (route sống; handler trả 404 nghiệp vụ): {method} {path} — $(head -c 120 "$tmp")"; exit 0 ;;',
        f'  401|403) echo "GIỮ (route sống, chưa qua cổng quyền — đặt SHIELD_INTERNAL_TOKEN): {method} {path} trả $code"; exit 0 ;;',
        f'  *) echo "GIỮ: {method} {path} trả $code"; exit 0 ;;',
        "esac",
        "",
    ]
    return PROBE_HEADER + "\n".join(than)


def probe_graphql(field: str, base: str = "") -> str:
    """Root field GraphQL có sống không — hai bước, và KHÔNG kết tội khi máy không đọc được.

    Bước 1 `{ __typename }`: endpoint có trả lời không. Bước 2 introspection `__type(name:"Query")`.
    `401 UNAUTHENTICATED` ở bước 1 là **CHƯA RÕ**, không phải BÁC: endpoint sống và đang từ chối
    đúng như nó phải làm, chỉ là máy chưa có token Keycloak để đi tiếp. Đo trên cụm 2026-09-09:
    `POST :8183/graphql {__typename}` → 401 `{"errors":[{"extensions":{"code":"UNAUTHENTICATED"}…`,
    và bản trước đọc thành "không trả lời được cả truy vấn tối thiểu" ⇒ BÁC oan cả hai BFF.
    Đo trên cụm CFM 2026-09-09: introspection **tắt có chủ ý** (`GRAPHQL_INTROSPECTION=false`), nên
    một probe chỉ biết grep `Query` sẽ BÁC toàn bộ ~40 root field trong khi endpoint vẫn 200. Tắt
    introspection là quyết định vận hành, không phải hợp đồng gãy ⇒ exit 3 (CHUA_RO), không phải 1.
    """
    goc = f'"${{SHIELD_BASE_URL:-{base}}}"' if base else '"${SHIELD_BASE_URL:?đặt SHIELD_BASE_URL=http://localhost:8183}"'
    than = [
        f"url={goc}",
        'q() { curl -sS --max-time 10 -X POST "$url/graphql" -H \'content-type: application/json\' -d "$1" 2>&1; }',
        "# Bước 1 — endpoint có sống không.",
        'song="$(q \'{"query":"{ __typename }"}\')" || { echo "không gọi được $url/graphql"; exit 3; }',
        'case "$song" in',
        '  *__typename*|*\"data\"*) : ;;',
        '  *UNAUTHENTICATED*|*Unauthorized*|*"Chưa đăng nhập"*)',
        f'    echo "CHƯA RÕ: {field} — endpoint sống nhưng đòi đăng nhập (UNAUTHENTICATED). Máy chưa có token Keycloak, không soi được schema."; exit 3 ;;',
        "  *)",
        f'    echo "BÁC: {field} — $url/graphql không trả lời được cả truy vấn tối thiểu: $(printf %.120s "$song")"; exit 1 ;;',
        "esac",
        "# Bước 2 — introspection để soi root field.",
        'noidung="$(q \'{"query":"{ __type(name: \\"Query\\") { fields { name } } }"}\')"',
        'case "$noidung" in',
        f'  *\\"{field}\\"*) echo "GIỮ: root field {field} có trong schema đang chạy"; exit 0 ;;',
        '  *fields*)',
        f'    echo "BÁC: introspection trả lời nhưng KHÔNG có root field {field}"; exit 1 ;;',
        "  *)",
        f'    echo "CHƯA RÕ: {field} — introspection đang tắt (GRAPHQL_INTROSPECTION), máy không soi được schema."',
        '    echo "  endpoint vẫn sống. Bật introspection ở môi trường kiểm, hoặc thay bằng truy vấn thật của root field."',
        "    exit 3 ;;",
        "esac",
        "",
    ]
    return PROBE_HEADER + "\n".join(than)


def ports_of(root: Path) -> dict[str, str]:
    """boundary → cổng mặc định, ĐỌC TỪ MÃ: `Getenv("PORT_INT", Getenv("PORT", "8181"))`.

    Cùng lý do như `schemas_of`: cụm bảy service, mỗi cái một cổng; đoán hay dùng chung một
    base URL là BÁC oan hàng loạt.
    """
    out: dict[str, str] = {}
    for p in sorted(root.glob("srcroot/*/*/cmd/server/main.go")):
        m = PORT_CALL.search(p.read_text(encoding="utf-8", errors="replace"))
        if m:
            out[p.parents[2].name] = m.group(1)
    return out


def units_from_routes(routes: list[dict], graphql: list[dict], events: dict, probes: dict[str, str],
                      ports: dict[str, str] | None = None) -> list[dict]:
    units: list[dict] = []
    seen: set[str] = set()
    for r in routes:
        uid = f"C-{slug(boundary_of(r['file']))}.{r['method'].lower()}.{slug(r['path'])}"
        if uid in seen:
            continue
        seen.add(uid)
        pid = uid[2:]
        cong = (ports or {}).get(boundary_of(r["file"]), "")
        probes[pid] = probe_route(r["method"], r["path"], f"http://localhost:{cong}" if cong else "")
        ext = bool(re.search(r"webhook|internal|callback|public", r["path"], re.I))
        units.append({"id": uid, "type": "C", "title": f"{r['method']} {r['path']}", "scope": [r["file"].split(":")[0]],
                      "receipt_cmd": f"bash .shield/dig/probes/{pid}.sh", "needs": [], "touches": ["external"] if ext else [],
                      "source": f"route {r['file']}"})
    for g in graphql or []:
        name = g.get("name") or g.get("field") or ""
        if not name:
            continue
        uid = f"C-gql.{slug(boundary_of(str(g.get('file', ''))))}.{slug(name)}"
        if uid in seen:
            continue
        seen.add(uid)
        # Cùng lý do như route HTTP: hai BFF, hai cổng. `$SHIELD_BASE_URL` trần là gọi nhầm cổng
        # rồi kết luận root field không tồn tại.
        cong = (ports or {}).get(boundary_of(str(g.get("file", ""))), "")
        pid = uid[2:]
        probes[pid] = probe_graphql(name, f"http://localhost:{cong}" if cong else "")
        units.append({"id": uid, "type": "C", "title": f"GraphQL {g.get('root', 'Query')}.{name}", "scope": [str(g.get('file', '')).split(':')[0]],
                      "receipt_cmd": f"bash .shield/dig/probes/{pid}.sh",
                      "needs": [], "touches": [], "source": "graphql schema"})
    for e in events.get("events", []):
        uid = f"C-event.{slug(e['value'])}"
        if uid in seen:
            continue
        seen.add(uid)
        title = f"event {e['value']}" + ("" if e.get("has_consumer") else " · KHÔNG CÓ CONSUMER")
        units.append({"id": uid, "type": "C", "title": title, "scope": [d.split(":")[0] for d in e.get("defined_at", [])][:3],
                      "receipt_cmd": f"grep -rq 'case \"{e['value']}\"\\|{'|'.join(e.get('names') or ['__none__'])}' --include='*.go' . && exit 0 || exit 1",
                      "needs": [], "touches": ["external"], "source": "event const"})
    return units


# ---------- 3. test cũ → AC ----------

TEST_PATTERNS = ((".go", re.compile(r"_test\.go$"), "go"), (".ts", re.compile(r"\.(spec|test)\.tsx?$"), "ts"),
                 (".tsx", re.compile(r"\.(spec|test)\.tsx?$"), "ts"), (".java", re.compile(r"Test\.java$"), "java"),
                 (".py", re.compile(r"(^test_.*|.*_test)\.py$"), "py"))


def units_from_tests(root: Path) -> list[dict]:
    """Mỗi file test là một AC với receipt_cmd chạy đúng file đó. Test đang xanh = khẳng định ĐO của lens machine.
    vd: boundaries/x/domain/pricing_test.go → AC-test.boundaries.x.domain.pricing, receipt_cmd go test ./boundaries/x/domain -run . -count=1
    """
    units: list[dict] = []
    seen: set[str] = set()
    for f in ov.walk_files(root, (".go", ".ts", ".tsx", ".java", ".py")):
        rp = ov.rel(root, f)
        lang = next((l for suf, rx, l in TEST_PATTERNS if f.suffix == suf and rx.search(f.name)), None)
        if not lang:
            continue
        pkg_dir = str(Path(rp).parent)
        base = re.sub(r"(_test|\.spec|\.test|Test)$", "", f.stem)
        uid = f"AC-test.{slug(pkg_dir)}.{slug(base)}"
        if uid in seen:
            continue
        seen.add(uid)
        if lang == "go":
            mod = next((m for m in ov.scan_modules(root) if pkg_dir.startswith(m["path"])), None)
            cmd = f"cd {mod['path']} && go test ./{Path(pkg_dir).relative_to(mod['path']).as_posix() or '.'} -run . -count=1" if mod else f"go test ./{pkg_dir} -count=1"
        elif lang == "ts":
            # `npx --no-install` tra `node_modules` theo THƯ MỤC CHẠY. Chạy từ gốc kho thì gói
            # nằm ở `srcroot/web-experiences/<app>/node_modules` không ai thấy, và lệnh thoát
            # khác 0 vì «không tìm được vitest» — đúng dạng lỗi môi trường đội lốt test đỏ.
            # Nhánh Go ngay trên đã `cd` vào module; nhánh TS phải làm y vậy.
            goi = next((d for d in [f.parent, *f.parents]
                        if (d / "package.json").is_file() and root in d.parents or d == root), None)
            # Next.js đặt tên thư mục có ngoặc đơn (`app/(trang-chu)/…`); shell đọc `(` là cú
            # pháp nên lệnh chết với "Syntax error: \"(\" unexpected" — mã thoát khác 0, và
            # `tests_old` đọc thành test ĐỎ. Trích dẫn mọi đường dẫn.
            if goi is not None and goi != root:
                trong = shlex.quote(Path(rp).relative_to(ov.rel(root, goi)).as_posix())
                cmd = (f"cd {shlex.quote(ov.rel(root, goi))} && npx --no-install vitest run {trong} "
                       f"2>/dev/null || npx --no-install jest {trong}")
            else:
                q = shlex.quote(rp)
                cmd = f"npx --no-install vitest run {q} 2>/dev/null || npx --no-install jest {q}"
        elif lang == "java":
            cmd = f"./gradlew test --tests '*{base}*' 2>/dev/null || mvn -q test -Dtest='{base}'"
        else:
            cmd = f"python3 -m pytest {rp} -q"
        text = f.read_text(errors="ignore")
        fake = bool(re.search(r"\bfake|\bmock|\bstub", text, re.I))
        units.append({"id": uid, "type": "AC", "title": f"test {rp}" + (" · có fake/mock, chỉ là nguồn thứ hai" if fake else ""),
                      "scope": [pkg_dir + "/**"], "receipt_cmd": cmd, "needs": ["machine"], "touches": [], "source": f"test {rp}"})
    return units


# Test chấm theo mã đơn vị (Jig, 19/11/2026): `node --test` với tên test bắt đầu bằng mã, `check("AC-n", …)` của
# script Python, `kiem('AC-n', …)` của kịch bản e2e. Tên tệp không theo khuôn `*_test.*` nên TEST_PATTERNS
# không thấy gì, dig đào ra 0 đơn vị và gate không đo được bề rộng. Mã nằm trong chuỗi, đứng đầu chuỗi
# và theo sau là dấu cách hoặc dấu đóng chuỗi: `'AC-12 '`, `"AC-12"`. Nhắc trong chú thích (`// AC-12: …`) không tính.
MA_TRONG_TEST = re.compile(r"""["'`]((?:AC|AD)-\d+)(?=[\s"'`])""")
DUOI_TEST_MA = (".cjs", ".mjs", ".js", ".py", ".sh")


def units_from_unit_mentions(root: Path) -> list[dict]:
    """Mỗi mã AC-n/AD-n mà test trong `tests/` chấm là một đơn vị của mỏ, id đúng bằng mã đó.
    vd: tests/phim.test.cjs có test('AC-20 …') → AC-20, receipt_cmd node --test --test-name-pattern='^AC-20 ' tests/phim.test.cjs
    """
    tdir = root / "tests"
    if not tdir.is_dir():
        return []
    tep: dict[str, list[str]] = {}
    for f in sorted(tdir.rglob("*")):
        if not f.is_file() or f.suffix not in DUOI_TEST_MA or "node_modules" in f.parts:
            continue
        try:
            text = f.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for ma in sorted(set(MA_TRONG_TEST.findall(text))):
            tep.setdefault(ma, []).append(ov.rel(root, f))
    units: list[dict] = []
    for ma in sorted(tep, key=lambda m: (m[:2], int(m[3:]))):
        files = tep[ma]
        f0 = next((f for f in files if f.endswith((".test.cjs", ".test.mjs", ".test.js"))), None) \
            or next((f for f in files if f.endswith(".py")), files[0])
        if f0.endswith((".cjs", ".mjs", ".js")):
            cmd = f"node --test --test-name-pattern={shlex.quote('^' + ma + ' ')} {shlex.quote(f0)}"
        elif f0.endswith(".py"):
            cmd = f"python3 {shlex.quote(f0)} {ma}"
        else:
            cmd = f"bash {shlex.quote(f0)}"
        units.append({"id": ma, "type": ma[:2], "title": f"test chấm {ma}: " + ", ".join(files[:4]) + (" …" if len(files) > 4 else ""),
                      "scope": files, "receipt_cmd": cmd, "needs": ["machine"], "touches": [], "source": f"test {f0}"})
    return units


# ---------- 4. sự cố cũ → kho tái phát + phép đo bắt lại ----------

def detector_for(root: Path, pattern: str) -> Path | None:
    for base in (root / ".shield" / "catalog", HERE.parent / "catalog"):
        p = base / f"P-{pattern}" / "detect.py"
        if p.is_file():
            return p
    return None


def replay_incidents(root: Path, incidents_file: Path) -> dict:
    """Với mỗi sự cố {id, title, commit, path, pattern?}: lấy file tại commit, chạy bộ dò nếu có, ghi replay.
    vd: 2 sự cố có pattern IB-1, detect đỏ cả hai → caught 2/2
    """
    data = tomllib.loads(incidents_file.read_text(encoding="utf-8"))
    rows, expects = [], []
    for inc in data.get("incident", []):
        commit, path, pattern = inc.get("commit"), inc.get("path"), inc.get("pattern")
        r = subprocess.run(["git", "-C", str(root), "show", f"{commit}:{path}"], capture_output=True, text=True)
        if r.returncode != 0:
            rows.append({**inc, "status": "không lấy được file từ git", "caught": None})
            continue
        status, caught = "chưa có bộ dò", None
        if pattern:
            det = detector_for(root, pattern)
            if det is None:
                status = f"chưa có detect.py cho P-{pattern}"
            else:
                tmp = root / ".shield" / "dig" / "incidents" / f"{inc.get('id')}{Path(path).suffix}"
                tmp.parent.mkdir(parents=True, exist_ok=True)
                tmp.write_text(r.stdout, encoding="utf-8")
                d = subprocess.run([sys.executable, str(det), str(root), "--stdin-file", str(tmp)], capture_output=True, text=True)
                caught = d.returncode == 1
                status = "bắt lại được" if caught else "bộ dò KHÔNG cắn"
                expects.append({"pattern": pattern, "snapshot": commit, "path": path, "sample": ov.rel(root, tmp), "red": True, "incident": inc.get("id")})
        rows.append({**inc, "status": status, "caught": caught})
    if expects:
        out = root / ".shield" / "replay" / "dig-incidents.toml"
        out.parent.mkdir(parents=True, exist_ok=True)
        lines = ["# Kho tái phát nạp từ sự cố cũ bởi shield dig. Gate phép 4 chạy detect.py trên sample và đòi đỏ.", ""]
        for e in expects:
            lines.append("[[expect]]")
            for k in ("pattern", "snapshot", "path", "sample", "incident"):
                lines.append(f"{k} = {toml_str(e[k])}")
            lines.append("red = true\n")
        out.write_text("\n".join(lines), encoding="utf-8")
    n_pat = sum(1 for r in rows if r.get("pattern"))
    n_caught = sum(1 for r in rows if r.get("caught"))
    return {"rows": rows, "with_pattern": n_pat, "caught": n_caught, "total": len(rows)}


# ---------- ghi ----------

def units_from_bmv(root: Path) -> list[dict]:
    """Đào CHÍNH `.shield/` thành đơn vị `L`: mỗi lăng kính trong `lenses.toml` một đơn vị.

    Vì sao: thì M của Shield đang được nới tuỳ hứng — 2026-09-11 thêm 6 lăng kính + 5 cơ chế trong một
    ngày, không cái nào có biên lai. §6 pattern nói mọi thành phần là đơn vị `L`; chừng nào việc ấy
    còn là kỷ luật ai đó phải nhớ thì nó không xảy ra. Đào bằng máy thì thêm lăng kính là *sinh ra*
    `L` như tác dụng phụ, và luật ngủ (3 vòng kích hoạt, 0 BÁC) có con số để chạy.
    vd: lenses.toml có `edge` → L-lens.edge, receipt_cmd = l-lens.py --lens edge --round $SHIELD_ROUND
    """
    p = root / ".shield" / "lenses.toml"
    if not p.is_file():
        return []
    try:
        import tomllib
        lenses = tomllib.load(p.open("rb")).get("lens", [])
    except Exception:
        return []
    out = []
    for l in lenses:
        lid = str(l.get("id", "")).strip()
        if not lid or lid in ("human",):
            continue
        out.append({
            "id": f"L-lens.{lid}", "type": "L",
            "title": f"lăng kính {lid} ({l.get('agent', '?')}) có ích: kích hoạt thì phát được BÁC",
            "scope": [".shield/lenses.toml"],
            "receipt_cmd": f"python3 .shield/scripts/l-lens.py --root . --lens {lid} --round $SHIELD_ROUND",
            "falsifier": f"lăng kính {lid} kích hoạt 3 vòng liên tiếp mà không phát BÁC nào",
            "needs": [], "touches": [],
            "source": f"shield dig --shield: lenses.toml [{lid}] mode={l.get('mode', '?')} runner={l.get('runner', 'agent')}",
        })
    return out


def dump_unit(u: dict) -> str:
    """Một khối `[[unit]]` — dùng chung cho `units.dig.toml` và cho `--promote`, để hai đường ghi
    không trôi khỏi nhau."""
    lines = ["[[unit]]",
             f"id = {toml_str(u['id'])}",
             f"type = {toml_str(u['type'])}",
             f"round_born = {u.get('round_born', 0)}",
             f"title = {toml_str(u['title'][:140])}",
             "scope = [" + ", ".join(toml_str(s) for s in u.get("scope", [])) + "]",
             f"receipt_cmd = {toml_str(u['receipt_cmd'])}"]
    if u.get("falsifier"):
        lines.append(f"falsifier = {toml_str(u['falsifier'])}")
    lines.append("needs = [" + ", ".join(toml_str(s) for s in u.get("needs", [])) + "]")
    lines.append("touches = [" + ", ".join(toml_str(s) for s in u.get("touches", [])) + "]")
    if u.get("source"):
        lines.append(f"# nguồn: {u['source']}")
    return "\n".join(lines)


def write_units(units: list[dict], out: Path) -> None:
    lines = ["# units.dig.toml — khảo cổ từ mã bởi shield dig. Chọn id rồi `shield dig --round N --promote <file id>`",
             "# để chép sang units.toml; probe cần SHIELD_DSN (lớp 1) / SHIELD_DSN_DUA (lớp 2) / SHIELD_BASE_URL.", ""]
    for u in units:
        lines.append(dump_unit(u) + "\n")
    out.write_text("\n".join(lines), encoding="utf-8")


def render_md(units: list[dict], inc: dict | None, round_no: int) -> str:
    by = {}
    for u in units:
        by[u["type"]] = by.get(u["type"], 0) + 1
    md = [f"# DIG — khảo cổ đơn vị · vòng {round_no}", "",
          "| Loại | Số đơn vị | Từ đâu | Biên lai chạy được ngay? |", "|---|---:|---|---|",
          f"| AD | {by.get('AD', 0)} | UNIQUE, CHECK, TRIGGER trong migration | lớp 1 có (cần SHIELD_DSN); lớp 2 đua điền tay |",
          f"| C | {by.get('C', 0)} | route, GraphQL, event | curl có (cần SHIELD_BASE_URL); tham số đường dẫn điền tay |",
          f"| AC | {by.get('AC', 0)} | file test cũ | có, chạy đúng file test; test có fake chỉ là nguồn thứ hai |", ""]
    if inc:
        md += ["## Sự cố cũ: Shield bắt lại được bao nhiêu", "",
               f"**{inc['caught']} / {inc['with_pattern']}** sự cố có gắn pattern bị bộ dò hiện có cắn lại; {inc['total'] - inc['with_pattern']} sự cố chưa gắn pattern.",
               "Dưới một phần ba thì đừng vào brownfield này với catalog hiện tại: viết bộ dò từ chính các sự cố này trước.", "",
               "| id | tiêu đề | pattern | kết quả |", "|---|---|---|---|"]
        for r in inc["rows"]:
            md.append(f"| {r.get('id')} | {str(r.get('title', ''))[:60]} | {r.get('pattern') or ''} | {r['status']} |")
        md.append("")
    md += ["## Bước kế", "", "1. Rà `units.dig.toml`, bỏ đơn vị vô nghĩa, chép phần giữ sang `units.toml`.",
           "2. Đặt `SHIELD_DSN`, `SHIELD_BASE_URL`, chạy `shield next` để thấy biên lai thiếu.",
           "3. Sự cố chưa có bộ dò → mỗi cái một mục catalog ứng viên với mẫu dương là file đã lưu ở `.shield/dig/incidents/`."]
    return "\n".join(md) + "\n"


def doc_danh_sach(p: Path) -> list[str]:
    """Danh sách id cần đưa vào vòng: mỗi dòng một id, bỏ dòng trống và dòng `#`.

    Nhận cả dòng dán thẳng từ `units.dig.toml` (`id = "AD-…"`) để khỏi phải cắt tay.
    """
    ra: list[str] = []
    for dong in p.read_text(encoding="utf-8").splitlines():
        d = dong.split("#", 1)[0].strip()
        if not d:
            continue
        m = re.match(r'^id\s*=\s*"([^"]+)"$', d)
        ra.append(m.group(1) if m else d)
    return ra


def promote(root: Path, rnd: int, ids: list[str]) -> dict:
    """Chép đơn vị đã chọn từ `pack/<vòng>/units.dig.toml` sang `.shield/units.toml`.

    `dig` đào ra hàng trăm đơn vị; chép tay từng cái là chỗ vòng brownfield tắc lại. Nhưng chép TẤT
    cũng sai — gate sẽ đòi biên lai cho 692 thứ chưa ai đọc. Nên: người chọn id, máy chép.

    KHÔNG ghi đè đơn vị đã có (kể cả khi nội dung khác): `units.toml` là thứ người sửa tay, và một
    lượt `dig` sau không được phép nuốt lời người đã viết. Trùng id thì báo là bỏ qua.
    """
    dig_path = root / ".shield" / "pack" / str(rnd) / "units.dig.toml"
    if not dig_path.is_file():
        raise FileNotFoundError(f"chưa có {dig_path} — chạy `shield dig --round {rnd}` trước")
    nguon = {u["id"]: u for u in tomllib.loads(dig_path.read_text(encoding="utf-8")).get("unit", [])}
    dich = root / ".shield" / "units.toml"
    hien = tomllib.loads(dich.read_text(encoding="utf-8")).get("unit", []) if dich.is_file() else []
    da_co = {u["id"] for u in hien}

    them, trung, khong_thay = [], [], []
    for i in dict.fromkeys(ids):
        if i in da_co:
            trung.append(i)
        elif i in nguon:
            them.append(nguon[i])
        else:
            khong_thay.append(i)
    if them:
        with dich.open("a", encoding="utf-8") as fh:
            if dich.stat().st_size:
                fh.write("\n")
            fh.write(f"# Đưa vào từ pack/{rnd}/units.dig.toml — `shield dig --round {rnd} --promote`\n\n")
            fh.write("\n\n".join(dump_unit(u) for u in them) + "\n")
    return {"them": [u["id"] for u in them], "trung": trung, "khong_thay": khong_thay,
            "tong_units": len(hien) + len(them)}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".")
    ap.add_argument("--round", type=int, default=0)
    ap.add_argument("--incidents", help="file TOML [[incident]] id, title, commit, path, pattern")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--shield", "--bmv", dest="shield", action="store_true", help="đào cả .shield/ (lăng kính) thành đơn vị L")
    ap.add_argument("--promote", metavar="FILE",
                    help="file danh sách id (mỗi dòng một id) để chép từ units.dig.toml sang .shield/units.toml")
    a = ap.parse_args(argv)
    root = Path(a.root).resolve()
    if not root.is_dir():
        print(f"[ERR] root không tồn tại: {root}", file=sys.stderr)
        return 3
    if a.promote:
        try:
            kq = promote(root, a.round, doc_danh_sach(Path(a.promote)))
        except (FileNotFoundError, OSError) as e:
            print(f"[ERR] {e}", file=sys.stderr)
            return 3
        if a.json:
            print(json.dumps(kq, ensure_ascii=False))
        else:
            print(f"OK — thêm {len(kq['them'])} đơn vị vào .shield/units.toml (tổng {kq['tong_units']})"
                  + (f"; bỏ qua {len(kq['trung'])} đã có" if kq["trung"] else "")
                  + (f"; KHÔNG THẤY {len(kq['khong_thay'])}: " + ", ".join(kq["khong_thay"][:5]) if kq["khong_thay"] else ""))
        return 1 if kq["khong_thay"] else 0

    probes: dict[str, str] = {}
    tables = ov.scan_tables(root)
    units = units_from_schema(tables, probes, schemas_of(root))
    units += units_from_routes(ov.scan_routes(root), ov.scan_graphql(root), ov.scan_events(root), probes, ports_of(root))
    units += units_from_tests(root)
    da_co = {u["id"] for u in units}
    units += [u for u in units_from_unit_mentions(root) if u["id"] not in da_co]
    if a.shield:
        units += units_from_bmv(root)
    for u in units:
        u["round_born"] = a.round
    pdir = root / ".shield" / "dig" / "probes"
    pdir.mkdir(parents=True, exist_ok=True)
    for pid, body in probes.items():
        (pdir / f"{pid}.sh").write_text(body, encoding="utf-8")
    inc = replay_incidents(root, Path(a.incidents)) if a.incidents else None
    out_dir = root / ".shield" / "pack" / str(a.round)
    out_dir.mkdir(parents=True, exist_ok=True)
    write_units(units, out_dir / "units.dig.toml")
    (out_dir / "DIG.md").write_text(render_md(units, inc, a.round), encoding="utf-8")
    summary = {"units": len(units), "by_type": {t: sum(1 for u in units if u["type"] == t) for t in ("AD", "C", "AC", "L")},
               "probes": len(probes), "incidents": inc and {k: inc[k] for k in ("total", "with_pattern", "caught")}}
    if a.json:
        print(json.dumps(summary, ensure_ascii=False))
    else:
        print(f"OK — đào {summary['units']} đơn vị ({summary['by_type']}), {len(probes)} probe → {out_dir.relative_to(root)}/units.dig.toml, DIG.md"
              + (f"; sự cố bắt lại {inc['caught']}/{inc['with_pattern']}" if inc else ""))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

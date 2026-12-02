#!/usr/bin/env python3
"""doc_env_node.py: đọc biến môi trường của repo Node. Mỗi mẫu một repo nhỏ tự dựng trong thư mục tạm, kể cả các ca bẫy
(chuỗi trong chú thích, trong chuỗi, trong regex, tên chỉ ở test, tên ráp động). Không chạy node. Chọn ca: doc_env_node.py <từ khoá>."""
import json
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import doc_env_node as N  # noqa: E402

chon = sys.argv[1:]
hong = 0
TAM = Path(tempfile.mkdtemp(prefix="doc-env-node-"))


def check(ma, ten, dung, them=""):
    global hong
    if chon and not any(c in ten or c == ma for c in chon):
        return
    print(("ok   " if dung else "HONG ") + ma + " " + ten + ("" if dung else f"  ({str(them)[:400]})"))
    hong += not dung


def repo(ten, tep: dict, pkg=True):
    g = TAM / ten
    for duong, chu in tep.items():
        f = g / duong
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(chu, encoding="utf-8")
    if pkg and "package.json" not in tep:
        (g / "package.json").write_text(json.dumps({"name": ten}), encoding="utf-8")
    return g


def bien(ten, tep, **k):
    """{tên: biến} của service gốc."""
    r = N.doc(repo(ten, tep), **k)
    d = next(x for x in r["dich"] if x["thu_muc"] == ".")
    return {b["ten"]: b for b in d["bien"]}, d, r


def co(b, ten, **mong):
    x = b.get(ten)
    return bool(x) and all(x.get(k) == v for k, v in mong.items())


try:
    # ── process.env trực tiếp ──
    b, d, _ = bien("truc-tiep", {"src/a.ts": """
const port = Number(process.env.PORT ?? 3000);
const host = process.env['DB_HOST'] || 'localhost';
const sec = process.env?.API_KEY;
const flag = process.env.FEATURE_X === 'true';
const n = parseInt(process.env.POOL_MAX, 10);
const list = process.env.ORIGINS?.split(',');
const v = import.meta.env.VITE_API_URL;
const nn = process.env.TOKEN!;
"""})
    check("FR-92", "process.env.X ?? số: mặc định 3000, kiểu số, vị trí đúng dòng", co(b, "PORT", mac_dinh="3000", kieu="so", bat_buoc=False, vi_tri=["src/a.ts:2"]), b.get("PORT"))
    check("FR-92", "process.env['X'] || chuỗi: mặc định localhost", co(b, "DB_HOST", mac_dinh="localhost"), b.get("DB_HOST"))
    check("FR-92", "process.env?.X đọc được, không mặc định", co(b, "API_KEY", mac_dinh=None, bat_buoc=False), b.get("API_KEY"))
    check("FR-92", "=== 'true' là kiểu bool; parseInt là số; .split là danh sách", co(b, "FEATURE_X", kieu="bool") and co(b, "POOL_MAX", kieu="so") and co(b, "ORIGINS", kieu="danh_sach"), [b.get(x) for x in ("FEATURE_X", "POOL_MAX", "ORIGINS")])
    check("FR-92", "import.meta.env.X ghi đúng cách đọc", co(b, "VITE_API_URL", cach=["import.meta.env"]), b.get("VITE_API_URL"))
    check("FR-92", "TS non-null ! không tính là bắt buộc", co(b, "TOKEN", bat_buoc=False), b.get("TOKEN"))

    # ── bắt buộc ──
    b, d, _ = bien("bat-buoc", {"src/a.js": """
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET missing');
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('no db');
  process.exit(1);
}
const ok = process.env.SOFT;
if (!ok) console.warn('soft');
if (!process.env.ONLY_PROD && process.env.NODE_ENV === 'production') throw new Error('x');
assert(process.env.REQUIRED_BY_ASSERT);
const q = process.env.QUEUE ?? (() => { throw new Error('QUEUE'); })();
"""})
    check("FR-92", "if (!process.env.X) throw: bắt buộc", co(b, "JWT_SECRET", bat_buoc=True, dieu_kien=None), b.get("JWT_SECRET"))
    check("FR-92", "đọc vào biến rồi if (!v) process.exit: bắt buộc", co(b, "DATABASE_URL", bat_buoc=True), b.get("DATABASE_URL"))
    check("FR-92", "if (!v) chỉ cảnh báo: không bắt buộc", co(b, "SOFT", bat_buoc=False), b.get("SOFT"))
    check("FR-92", "bắt buộc có điều kiện: ghi điều kiện", co(b, "ONLY_PROD", bat_buoc=True) and "production" in (b["ONLY_PROD"]["dieu_kien"] or ""), b.get("ONLY_PROD"))
    check("FR-92", "assert(process.env.X) và ?? (() => { throw })(): bắt buộc", co(b, "REQUIRED_BY_ASSERT", bat_buoc=True) and co(b, "QUEUE", bat_buoc=True), [b.get("REQUIRED_BY_ASSERT"), b.get("QUEUE")])

    # ── destructuring, bí danh ──
    b, d, _ = bien("destructuring", {"src/a.ts": """
const { REDIS_HOST, REDIS_PORT = '6379', LOG_LEVEL: level = "info" } = process.env;
const { SMTP_URL } = process.env;
if (!SMTP_URL) throw new Error('SMTP_URL');
const { ...rest } = process.env;
const env = process.env;
const a = env.ALIAS_VAR ?? 'x';
"""})
    check("FR-92", "destructuring: tên, mặc định, đổi tên kèm mặc định", co(b, "REDIS_HOST", mac_dinh=None) and co(b, "REDIS_PORT", mac_dinh="6379") and co(b, "LOG_LEVEL", mac_dinh="info"), [b.get(x) for x in ("REDIS_HOST", "REDIS_PORT", "LOG_LEVEL")])
    check("FR-92", "destructuring rồi if (!X) throw: bắt buộc", co(b, "SMTP_URL", bat_buoc=True), b.get("SMTP_URL"))
    check("FR-92", "...rest = process.env: không xác định, không đoán tên", any("..." in x["ma"] for x in d["khong_xac_dinh"]), d["khong_xac_dinh"])
    check("FR-92", "bí danh const env = process.env: env.X đọc được, mặc định", co(b, "ALIAS_VAR", mac_dinh="x", cach=["bi-danh:env"]), b.get("ALIAS_VAR"))

    # ── bẫy ──
    b, d, r = bien("bay", {
        "src/a.ts": """
// process.env.IN_LINE_COMMENT
/* process.env.IN_BLOCK_COMMENT
   process.env.IN_BLOCK_2 */
const s = 'process.env.IN_STRING';
const t = `text process.env.IN_TEMPLATE_TEXT ${process.env.IN_TEMPLATE_EXPR}`;
const re = /process.env.IN_REGEX'/; const after = process.env.AFTER_REGEX;
const half = a / b / c; const real = process.env.AFTER_DIVISION;
const name = 'X'; const dyn = process.env[name];
const tpl = process.env[`${prefix}_URL`];
process.env.hasOwnProperty('FOO');
const x = foo.process.env.NOT_ENV;
""",
        "src/a.spec.ts": "const z = process.env.ONLY_IN_SPEC;",
        "test/helper.ts": "const z = process.env.ONLY_IN_TEST_DIR;",
        "src/__fixtures__/f.ts": "const z = process.env.ONLY_IN_FIXTURE;",
        "node_modules/lib/index.js": "process.env.IN_NODE_MODULES",
        "dist/main.js": "process.env.IN_DIST",
        "src/types.d.ts": "declare const x: typeof process.env.IN_DTS;",
        ".env": "LEAKED_SECRET=sk-live-do-not-read\n",
        ".env.local": "LOCAL_ONLY=secret\n",
        ".env.example": "# comment\nEXAMPLE_A=\nexport EXAMPLE_B=changeme\n",
    })
    sai = [x for x in ("IN_LINE_COMMENT", "IN_BLOCK_COMMENT", "IN_BLOCK_2", "IN_STRING", "IN_TEMPLATE_TEXT", "IN_REGEX", "ONLY_IN_SPEC", "ONLY_IN_TEST_DIR", "ONLY_IN_FIXTURE", "IN_NODE_MODULES", "IN_DIST", "IN_DTS", "NOT_ENV", "FOO") if x in b]
    check("FR-92", "chú thích, chuỗi, chữ trong template, regex, test, fixtures, node_modules, dist, .d.ts không tính", not sai, sai)
    check("FR-92", "biểu thức trong template, sau regex, sau phép chia: có", all(x in b for x in ("IN_TEMPLATE_EXPR", "AFTER_REGEX", "AFTER_DIVISION")), sorted(b))
    check("FR-92", "tên ráp động process.env[name], [`${p}_URL`]: không xác định, có vị trí", len(d["khong_xac_dinh"]) == 2 and d["khong_xac_dinh"][0]["vi_tri"] == "src/a.ts:9", d["khong_xac_dinh"])
    chu = json.dumps(r)
    check("FR-92", ".env và .env.local không được đọc; .env.example chỉ lấy tên", "LEAKED_SECRET" not in chu and "sk-live" not in chu and "LOCAL_ONLY" not in chu and d["khai"] == {".env.example": ["EXAMPLE_A", "EXAMPLE_B"]} and "changeme" not in chu, d["khai"])

    # ── NestJS ──
    b, d, _ = bien("nest", {"src/app.service.ts": """
import { ConfigService } from '@nestjs/config';
export class S {
  constructor(private readonly config: ConfigService<Env, true>, private configService: ConfigService) {}
  a() { return Number(this.config.get('TIMEOUT_MS', 5_000)); }
  b() { return this.configService.getOrThrow<string>('KEYCLOAK_URL'); }
  c() { return this.config.get<string>('PLAIN') ?? 'dflt'; }
  d() { const v = this.config.get<string>('NEEDED'); if (!v) throw new Error('x'); return v; }
  e() { return this.cache.get('CACHE_KEY_NOT_ENV'); }
}
"""})
    check("FR-92", "Nest get('X', 5_000): mặc định 5000, kiểu số", co(b, "TIMEOUT_MS", mac_dinh="5000", kieu="so", bat_buoc=False), b.get("TIMEOUT_MS"))
    check("FR-92", "Nest getOrThrow<…>('X'): bắt buộc", co(b, "KEYCLOAK_URL", bat_buoc=True, cach=["nest-config-getOrThrow"]), b.get("KEYCLOAK_URL"))
    check("FR-92", "Nest get() ?? 'x' là mặc định; get rồi if (!v) throw là bắt buộc", co(b, "PLAIN", mac_dinh="dflt") and co(b, "NEEDED", bat_buoc=True), [b.get("PLAIN"), b.get("NEEDED")])
    check("FR-92", "get của đối tượng khác (cache) không phải env", "CACHE_KEY_NOT_ENV" not in b, sorted(b))

    # ── hàm của repo bọc việc đọc (như edu-ai) ──
    b, d, _ = bien("ham-boc", {
        "src/config/env.ts": """
import { ConfigService } from '@nestjs/config';
export function required(config: ConfigService, name: string): string {
  const value = config.get<string>(name)?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}
export function optionalEnum<T extends string>(config: ConfigService, name: string, values: readonly T[]): T | undefined {
  const value = config.get<string>(name)?.trim();
  if (!value) return undefined;
  if (!values.includes(value as T)) throw new Error(`${name} invalid`);
  return value as T;
}
export const readInt = (read: (n: string) => string | undefined, name: string, fallback: number) => Number(read(name) ?? fallback);
export function mustEnv(name: string) { const v = process.env[name]; if (v === undefined) throw new Error(name); return v; }
export function strictRequired(config: ConfigService, name: string) { return required(config, name); }
type EnvironmentReader = (name: string) => string | undefined;
function needDb(read: EnvironmentReader, name: string) { const raw = read(name); const value = raw === undefined ? '' : String(raw); if (!value.trim()) throw new Error(name); return value; }
export function dbEnv(read: EnvironmentReader = (n) => process.env[n]) { needDb(read, 'DB_HOST'); return Number(read('DB_POOL_MAX') ?? 3); }
const positive = (value: unknown, fallback: number) => { const n = Number(value); return n > 0 ? n : fallback; };
""",
        "src/main.ts": """
import { required, optionalEnum, readInt, mustEnv, strictRequired } from './config/env';
required(config, 'VERIFICATION_CODE_HMAC_KEY');
optionalEnum(config, 'PROVIDER_MODE', ['a', 'b']);
readInt((n) => process.env[n], 'DB_PORT', 5432);
mustEnv('ADMIN_TOKEN');
strictRequired(config, 'DEEP_REQUIRED');
required(config, `${prefix}_URL`);
positive(this.config.get('POLL_MS'), 2_000);
t('BUTTON_LABEL');
""",
    })
    check("FR-92", "hàm bọc required(config, 'X') có kiểm thiếu rồi throw: bắt buộc, cách ghi tên hàm", co(b, "VERIFICATION_CODE_HMAC_KEY", bat_buoc=True, cach=["ham:required"]), b.get("VERIFICATION_CODE_HMAC_KEY"))
    check("FR-92", "optionalEnum: throw chỉ khi giá trị sai, thiếu thì không: không bắt buộc", co(b, "PROVIDER_MODE", bat_buoc=False), b.get("PROVIDER_MODE"))
    check("FR-92", "hàm nhận hàm đọc read(name) và fallback: mặc định 5432", co(b, "DB_PORT", mac_dinh="5432"), b.get("DB_PORT"))
    check("FR-92", "process.env[name] trong hàm bọc: chỗ gọi mustEnv('X') bắt buộc; bản thân process.env[name] không là không xác định", co(b, "ADMIN_TOKEN", bat_buoc=True) and not any("[name]" in x["ma"] for x in d["khong_xac_dinh"]), [b.get("ADMIN_TOKEN"), d["khong_xac_dinh"]])
    check("FR-92", "thân hàm gọi thẳng tham số đọc: read('X') ?? 3 có mặc định", co(b, "DB_POOL_MAX", mac_dinh="3", cach=["ham-doc:read"]), b.get("DB_POOL_MAX"))
    check("FR-92", "kiểm thiếu ở biến dẫn xuất (const raw = read(name); const value = String(raw); if (!value.trim()) throw): bắt buộc", co(b, "DB_HOST", bat_buoc=True), b.get("DB_HOST"))
    check("FR-92", "hàm bọc gọi hàm bọc: bắt buộc truyền qua", co(b, "DEEP_REQUIRED", bat_buoc=True), b.get("DEEP_REQUIRED"))
    check("FR-92", "hàm bọc với tên ráp động: không xác định", any("_URL" in x["ma"] for x in d["khong_xac_dinh"]), d["khong_xac_dinh"])
    check("FR-92", "hàm dự phòng positive(get('X'), 2_000): mặc định 2000", co(b, "POLL_MS", mac_dinh="2000"), b.get("POLL_MS"))
    check("FR-92", "hàm không đọc env (t('KEY')) không tính", "BUTTON_LABEL" not in b, sorted(b))

    # ── đối tượng env truyền vào hàm, danh sách tên, phương thức bọc, tệp công cụ ──
    b, d, _ = bien("doi-tuong", {
        "src/port.ts": """
export function listenPort(env: NodeJS.ProcessEnv): number { return Number(env.PORT || '3004'); }
export const hosts = (cfg = process.env) => cfg.ALLOWED_HOSTS?.split(',');
export function initGa(env: GaEnv) { if (env.VITE_GA_ENABLED !== 'true') return; const { VITE_GA_ID } = env; }
export function notEnv(env: { NAME_IN_OTHER_OBJECT: string }) { return env.NAME_IN_OTHER_OBJECT; }
const other = { OUTSIDE_SCOPE: 1 }; const env = other; env.OUTSIDE_SCOPE;
""",
        "src/main.ts": "initGa(import.meta.env);\nnotEnv(settings);\n",
        "src/streams.ts": """
export function streamsOf(config: ConfigService): string[] {
  return ['REDIS_STREAM_A', 'REDIS_STREAM_B'].map((key) => config.get<string>(key)?.trim() ?? '').filter(Boolean);
}
const labels = ['NOT_ENV_LABEL'].map((k) => t(k));
""",
        "src/gw.ts": """
export class Gw {
  private required(name: string): string { const v = this.config.get<string>(name); if (!v) throw new Error(name); return v; }
  call() { return fetch(this.required('SVC_AIS_URL')); }
}
""",
        "vite.config.ts": "export default { server: { port: Number(process.env.WEB_PORT ?? 5173) } };",
        "scripts/seed.ts": "process.env.SEED_ONLY;",
    })
    check("FR-92", "tham số kiểu NodeJS.ProcessEnv: env.X đọc được, mặc định, chỉ trong thân hàm", co(b, "PORT", mac_dinh="3004", cach=["tham-so:env"]) and "OUTSIDE_SCOPE" not in b, [b.get("PORT"), sorted(b)])
    check("FR-92", "tham số mặc định = process.env: đọc được", co(b, "ALLOWED_HOSTS", kieu="danh_sach"), b.get("ALLOWED_HOSTS"))
    check("FR-92", "hàm được gọi với import.meta.env: tham số của nó là đối tượng env, cả destructuring", co(b, "VITE_GA_ENABLED", kieu="bool") and "VITE_GA_ID" in b, [b.get("VITE_GA_ENABLED"), sorted(b)])
    check("FR-92", "tham số tên env mà không ai truyền env vào: không tính", "NAME_IN_OTHER_OBJECT" not in b, sorted(b))
    check("FR-92", "['A', 'B'].map((k) => config.get(k)): mỗi tên một biến; .map((k) => t(k)) không tính", co(b, "REDIS_STREAM_A", cach=["danh-sach"]) and "REDIS_STREAM_B" in b and "NOT_ENV_LABEL" not in b, sorted(b))
    check("FR-92", "phương thức bọc gọi qua this.required('X'): bắt buộc", co(b, "SVC_AIS_URL", bat_buoc=True), b.get("SVC_AIS_URL"))
    check("FR-92", "chỉ đọc trong vite.config, scripts/: đánh dấu chi_cong_cu; đọc lúc chạy thì không", co(b, "WEB_PORT", chi_cong_cu=True) and co(b, "SEED_ONLY", chi_cong_cu=True) and "chi_cong_cu" not in b["PORT"], [b.get("WEB_PORT"), b.get("SEED_ONLY")])

    # ── hàm lồng dùng hàm đọc của hàm ngoài; tên biến là hằng khai ở tệp khác ──
    b, d, _ = bien("long-hang", {
        "src/zoom.ts": """
export function zoomGateway(env: (name: string) => string | undefined) {
  const mode = env('ZOOM_MODE') ?? 'simulated';
  const required = (name: string): string => { const value = env(name)?.trim(); if (!value) throw new Error(name); return value; };
  return { api: required('ZOOM_API_BASE_URL') };
}
""",
        "src/streams.ts": "export const LESSON_STREAM_ENV = 'REDIS_STREAM_LESSON';\nexport const LABEL = 'Not an env';\nexport const TWICE = 'ENV_ONE';\n",
        "src/other.ts": "const TWICE = 'ENV_TWO';\n",
        "src/pub.ts": """
import { LESSON_STREAM_ENV, LABEL } from './streams';
export class P { constructor(private config: ConfigService) {} a() { return this.config.get<string>(LESSON_STREAM_ENV); } b() { return process.env[TWICE]; } c() { return this.config.get(LABEL); } }
""",
    })
    check("FR-92", "hàm lồng gọi hàm đọc của hàm ngoài: required('X') bắt buộc; gọi thẳng env('X') ?? mặc định", co(b, "ZOOM_API_BASE_URL", bat_buoc=True) and co(b, "ZOOM_MODE", mac_dinh="simulated"), [b.get("ZOOM_API_BASE_URL"), b.get("ZOOM_MODE")])
    check("FR-92", "get(HẰNG) với export const HẰNG = 'TEN': đọc TEN; hằng hai giá trị khác nhau, hằng không phải tên: không đoán", co(b, "REDIS_STREAM_LESSON", cach=["nest-config"]) and "ENV_ONE" not in b and "ENV_TWO" not in b and not any(x["ten"].startswith("Not") for x in b.values()), [sorted(b), d["khong_xac_dinh"]])

    # ── hàm trùng tên ở hai tệp: chỉ tệp khai hay tệp import nó mới gọi tới hàm bọc ──
    b, d, _ = bien("trung-ten", {
        "src/config/env.ts": "export function exact(name: string) { const v = process.env[name]; if (!v) throw new Error(name); return v; }\n",
        "src/use.ts": "import { exact } from './config/env';\nexport const host = exact('REAL_HOST');\n",
        "src/quota.ts": "function exact(value: string, re: RegExp) { if (!re.test(value)) throw new Error('x'); return value; }\nexport const tz = exact('ASIA_TZ', /^[A-Z_]+$/);\n",
        "src/other.ts": "import { exact } from './quota-lib';\nexport const y = exact('NOT_FROM_ENV', /x/);\n",
        "src/store.ts": "export class Store { private records = new Map<string, number>(); find(id: string) { return this.records.get(id); } a() { return this.find('NOT_ENV_RECORD'); } }\n",
    })
    check("FR-92", "hàm bọc trùng tên ở tệp khác: lời gọi exact() của tệp không import nó không thành biến; Map.get(id) không phải đọc env", co(b, "REAL_HOST", bat_buoc=True) and "ASIA_TZ" not in b and "NOT_FROM_ENV" not in b and "NOT_ENV_RECORD" not in b, sorted(b))

    # ── schema ──
    b, d, _ = bien("zod", {"src/env.ts": """
import { z } from 'zod';
const schema = z.object({
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().default(8080),
  DEBUG: z.coerce.boolean().optional(),
  MODE: z.enum(['a', 'b']).default('a'),
  nested: z.string(),
});
export const env = schema.parse(process.env);
"""})
    check("FR-92", "zod: không optional/default là bắt buộc; default có mặc định và kiểu; optional không bắt buộc; khoá thường bỏ qua",
          co(b, "DATABASE_URL", bat_buoc=True, kieu="url") and co(b, "PORT", bat_buoc=False, mac_dinh="8080", kieu="so") and co(b, "DEBUG", bat_buoc=False, kieu="bool") and co(b, "MODE", mac_dinh="a", kieu="enum") and "nested" not in b, b)
    b, d, _ = bien("zod-khong-env", {"src/form.ts": "import { z } from 'zod';\nexport const f = z.object({ EMAIL_FIELD: z.string() });\n"})
    check("FR-92", "zod của form (tệp không đụng env): không tính", not b, sorted(b))
    b, d, _ = bien("envalid", {"src/env.js": """
const { cleanEnv, str, num, bool, port } = require('envalid');
const env = cleanEnv(process.env, {
  API_KEY: str(),
  RETRIES: num({ default: 3 }),
  VERBOSE: bool({ default: false }),
  PORT: port({ devDefault: 3000 }),
});
"""})
    check("FR-92", "envalid: không default là bắt buộc, default có mặc định, devDefault bắt buộc ở production",
          co(b, "API_KEY", bat_buoc=True) and co(b, "RETRIES", bat_buoc=False, mac_dinh="3", kieu="so") and co(b, "VERBOSE", mac_dinh="false", kieu="bool") and co(b, "PORT", bat_buoc=True, kieu="so") and "production" in (b["PORT"]["dieu_kien"] or ""), b)
    b, d, _ = bien("joi", {"src/app.module.ts": """
ConfigModule.forRoot({ validationSchema: Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production').default('development'),
  DB_PASSWORD: Joi.string().required(),
  CACHE_TTL: Joi.number(),
}) });
"""})
    check("FR-92", "joi: .required() bắt buộc, .default() mặc định, còn lại không bắt buộc", co(b, "DB_PASSWORD", bat_buoc=True) and co(b, "NODE_ENV", mac_dinh="development", kieu="enum") and co(b, "CACHE_TTL", bat_buoc=False, kieu="so"), b)
    b, d, _ = bien("convict", {"src/config.js": """
const convict = require('convict');
const config = convict({
  db: { host: { doc: 'DB host', format: String, default: 'localhost', env: 'DB_HOST' }, port: { format: 'port', default: 5432, env: 'DB_PORT' } },
  secret: { format: String, default: null, env: 'APP_SECRET' },
});
"""})
    check("FR-92", "convict: env lồng trong object, default cùng cấp, format port là số", co(b, "DB_HOST", mac_dinh="localhost") and co(b, "DB_PORT", mac_dinh="5432", kieu="so") and co(b, "APP_SECRET", mac_dinh=None), b)
    b, d, _ = bien("env-var", {"src/c.ts": """
import env from 'env-var';
const a = env.get('ENV_VAR_REQ').required().asString();
const b = env.get('ENV_VAR_DEF').default('8080').asPortNumber();
const c = env.get('ENV_VAR_OPT').required(false).asBool();
"""})
    check("FR-92", "env-var: .required() bắt buộc, .default() mặc định, kiểu theo as…; required(false) không bắt buộc",
          co(b, "ENV_VAR_REQ", bat_buoc=True, kieu="chuoi") and co(b, "ENV_VAR_DEF", mac_dinh="8080", kieu="so") and co(b, "ENV_VAR_OPT", bat_buoc=False, kieu="bool"), b)

    # ── nhiều service, giới hạn ──
    g = repo("monorepo", {"package.json": '{"name": "root", "private": true}', "apps/api/package.json": '{"name": "@x/api"}', "apps/api/src/a.ts": "process.env.API_ONLY;",
                          "apps/web/package.json": '{"name": "@x/web"}', "apps/web/src/a.ts": "import.meta.env.VITE_WEB;", "apps/web/.env.example": "VITE_WEB=\n", "tools/s.js": "process.env.ROOT_TOOL;"})
    r = N.doc(g)
    m = {x["thu_muc"]: (x["ten"], [b["ten"] for b in x["bien"]], x["khai"]) for x in r["dich"]}
    check("FR-92", "mỗi package.json một service, tệp thuộc package gần nhất, tên theo package.json", m == {".": ("root", ["ROOT_TOOL"], {}), "apps/api": ("@x/api", ["API_ONLY"], {}), "apps/web": ("@x/web", ["VITE_WEB"], {"apps/web/.env.example": ["VITE_WEB"]})}, m)
    g = repo("gioi-han", {**{f"src/f{i}.ts": f"process.env.V{i};" for i in range(5)}, "src/big.ts": "process.env.BIG;" + " " * 3000})
    r = N.doc(g, toi_da_tep=3, toi_da_byte=2000)
    check("FR-92", "quá số tệp hay cỡ tệp thì cắt và nói", r["cat"] and r["so_tep"] == 3 and "BIG" not in json.dumps(r), [r["cat"], r["so_tep"]])
    check("FR-92", "CLI: thư mục không có thì mã 2", N.main([str(TAM / "khong-co")]) == 2)
finally:
    shutil.rmtree(TAM, ignore_errors=True)
sys.exit(1 if hong else 0)

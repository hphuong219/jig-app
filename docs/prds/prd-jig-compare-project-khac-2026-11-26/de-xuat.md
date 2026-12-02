---
title: "Jig: Compare with code cho Project khác ClassForMe — nghiên cứu và đề xuất"
status: đề xuất; việc sau 1.20 (Phương 26/11), làm dần ở jig-ws-c, không gộp vào 1.20
created: 2026-11-26
updated: 2026-11-26
---

# Compare with code cho Project khác ClassForMe

> **Đọc nhanh.**
> **Yêu cầu, Phương 26/11:** «tìm cách cho các project khác cũng có thể compare env với code». Hỏi thêm: «Khi kéo project về qua GitLab, có cách nào quét luôn để đánh giá Compare with code có thể hiện không».
> **Hiện trạng:** lõi so viết riêng cho mã của ClassForMe: Go với `shared/`, 12 repo cố định, luật giá trị và kiểm chéo viết cứng. Node chỉ có «tên biến» (`process.env.X`, `import.meta.env.X`). Project thêm vào có `doi_chieu=False`, và cầu chặn.
> **Project thật cần ngay:** EduAI (`eduai-workshop-adlc`): 18 repo, 17 repo Node (14 NestJS ở `boundaries`, 3 web Vite ở `experiences`); `eaw-payment` chưa có mã. Mọi repo có mã đều có `.env.example`.
> **Đề nghị:** ba phần, làm dần:
> 1. **Bộ quét khả năng** lúc thêm Project: `quet_kha_nang.py`, C làm, đã có (mục 4).
> 2. **Bộ đọc env Node** cho server (bắt buộc, mặc định, vị trí): `doc_env_node.py`, A làm (mục 5).
> 3. **Khuôn mã theo Project**: nối hai bộ trên vào lõi so hiện có qua một khuôn đầu ra chung (mục 6, 7).
>
> ClassForMe giữ đường cũ, không đổi hành vi.
> **Ước công (mục 9):** quét khả năng còn 1,5 ngày để nối vào Setup; bộ đọc Node 4–5 ngày; khuôn và nối lõi 3–4 ngày. Chưa tính e2e.

## 1. Quyết định đang chặn
- `docs/prds/prd-cfm-devops-console-2026-11-06/prd.md:250` (FR-30): «Compare with code chỉ có ở ClassForMe.»
- `docs/prds/prd-jig-project-may-khac-2026-11-06/prd.md:147` (mục Không làm): «Compare with code vẫn chỉ có ở ClassForMe.»
- Mã: `cau/project.py:151` ghi `doi_chieu: False` cho mọi Project thêm. `cau/sm.py:765` (`start_compare`) từ chối khi Project không có `doi_chieu`. `cau/matrix.py:222` chỉ cho Ignore with reason ở Project có Compare with code.

Làm việc này là mở lại hai quyết định trên. PRD cần ghi lại khi Phương chọn.

## 2. Giả định riêng của ClassForMe trong lõi so
Cột cuối: thứ phải thành cấu hình theo Project, hay giữ làm luật riêng của khuôn `cfm`.

| Tệp:dòng | Giả định | Phải thành |
|---|---|---|
| `du_an.py:31-35` | `CFM_GROUP`: 12 repo, nhóm `boundaries`/`experiences`, đường GitLab `aehtechx/…/classforme-viper/<nhóm>/<repo>` | đã có `repos[r].gitlab` theo Project; bỏ dùng `CFM_GROUP` ở lõi so |
| `cau/sm.py:678`, `cau/sm.py:683` | `compare_ref` chỉ lấy repo nằm trong `CFM_GROUP` («kiem_env.py chỉ biết cấu trúc mã của 12 repo này») | repo nào có khuôn thì lấy |
| `cau/sm.py:684` | commit cần so lấy từ bảng Jenkins (`rc`, rồi `sha`, rồi `main`) theo `ENV_JENKINS` | đã theo Project; giữ |
| `cau/sm.py:701` | kết quả so của CFM ở thư mục cũ, Project khác ở `doi-chieu/<mã>/` | đã theo Project (FR-133); giữ |
| `cau/sm.py:765` | `start_compare` chặn Project không có `doi_chieu` | chặn Project chưa có khuôn đã duyệt |
| `cau/project.py:151` | Project thêm luôn `doi_chieu: False` | `doi_chieu` theo khuôn người dùng duyệt lúc thêm |
| `cau/matrix.py:197` | `byte_rules` lấy luật «≥ n bytes» từ `kiem_env.VALUE` cho **mọi** Project (Fill chặn value ngắn) | luật giá trị theo khuôn |
| `cau/matrix.py:222` | Ignore with reason chỉ ở Project có Compare with code | giữ, tự mở khi có khuôn |
| `doi_chieu_env.py:35` | `GITLAB_GROUP` viết cứng nhóm `classforme-viper` | lấy `repos[r].gitlab` của Project |
| `doi_chieu_env.py:36` | chỉ kéo tệp `.go .ts .tsx .js .mjs .cjs` | thêm tệp hợp đồng (`.env.example`, manifest) theo khuôn |
| `doi_chieu_env.py:49`, `jig_check.py:99-103` | đặt mã vào khuôn `srcroot/`: `shared/` của repo Go về `srcroot/shared`; repo lạ thì `KeyError` | chỉ ở khuôn `cfm` |
| `doi_chieu_env.py:65` | đường GitLab `GITLAB_GROUP/SERVICES[repo]/repo` | `repos[r].gitlab` |
| `kiem_env.py:41-57` | `GO`, `WEB`: đúng 12 đích và thư mục `srcroot/…` | danh sách repo của Project |
| `kiem_env.py:58` | `LEAF`: `int-data-sync` → `integration-data-sync` | bí danh tên secret theo khuôn |
| `kiem_env.py:59-60` | `GO_RUNTIME`, `CODE_EXCEPTIONS` (`KAFKA_BROKERS`) | khuôn `cfm`; `GO_RUNTIME` dùng chung cho khuôn Go |
| `kiem_env.py:62` | `EXTERNAL_SOURCE`: biến cấp ngoài tệp secret (DB_*, REDIS_TOKEN, PROVISIONING_*) | theo Project (EduAI có sẵn danh sách `injectedEnvironment`) |
| `kiem_env.py:63`, `kiem_env.py:64` | `SECRET_RE` (biến nào là bí mật), `ENVIRONMENT` (tên env để bắt value trỏ nhầm env) | dùng chung được; cho Project thêm tên env |
| `kiem_env.py:66`, `kiem_env.py:76` | Go: hàm đọc env nhận theo tên chứa env/getenv/lookup/basepath; hàm Việt `docThoiLuong`, `DocNhip`, `docCategory`, `thoat` | khuôn `cfm`; khuôn Go chung chỉ giữ Getenv, LookupEnv |
| `kiem_env.py:69` | `TABLE_RE`: bảng tên `CFM_STREAM_*`, `REDIS_*` trong shared | khuôn `cfm` |
| `kiem_env.py:72`, `kiem_env.py:393` | `REQUIRED_DB`: shared/db đọc 4 biến DB qua vòng lặp | khuôn `cfm` |
| `kiem_env.py:73` | `IMPORT_RE`: gói `classforme.vn/shared/...` | khuôn Go chung: module path đọc từ `go.mod` |
| `kiem_env.py:74` | Web: `process.env.X`, `process.env["X"]`, `import.meta.env.X` | dùng chung; thêm mẫu NestJS (mục 3) |
| `kiem_env.py:78`, `kiem_env.py:103-114` | luật giá trị viết cứng: `EnvBool`, `ORD_CODE_PREFIX`, `REDIS_SSLMODE` chỉ `disable\|require`, `R2_DRIVER`, `IDN_OTP_HMAC_KEY ≥ 32 byte`… | luật theo Project, đọc từ tệp (mục 4.3). Để chung là sai: EduAI cũng có `REDIS_SSLMODE` nhưng luật có thể khác |
| `kiem_env.py:116-125` | nhánh theo value (`NOTIFICATION_HUB_TRANSPORT`, `STORE_PROVISION_ENABLED`), `SHARED_DEFAULT`, `ONLY_WHEN` | khuôn `cfm` |
| `kiem_env.py:126`, `kiem_env.py:636` | `SVC_URL`: mã 3 chữ → service (STF, ORD…) | theo Project (EduAI có `code` 3 chữ trong manifest: AIS, WKW…) |
| `kiem_env.py:153` | `Scan` thoát nếu không có `srcroot/` | khuôn `cfm` |
| `kiem_env.py:161-166` | đọc `srcroot/shared/demsan`, `ditru/co.go` (cờ `MIGRATE_*`), `redisstream/topology.go` | khuôn `cfm` |
| `kiem_env.py:432-436` | tên secret → đích: bỏ `aeh-<x>-`, bỏ tiền tố env, bỏ `.env` | dùng chung được; khớp EduAI (`sit/saas/agentic-development/ai-store` → `ai-store`, `sit/aeh-nonprod-workshop-web` → `workshop-web`) |
| `kiem_env.py:440-460` | đọc tệp aws-sm `[{secret_key, secret_value}]` hay thư mục `<service>.env` | dùng chung |
| `kiem_env.py:583-640` | kiểm chéo: cờ `MIGRATE_*`/`ACN_*_DA_CHOT`, `JENKINS_*` STF = INT, `CFM_STREAM_*_EVENTS`, `INTERNAL_SERVICE_TOKEN` (so băm), `SVC_<X>_URL` | khuôn `cfm`; EduAI có kiểm chéo riêng (stream `REDIS_STREAM_*` bên phát = bên nghe), khai theo Project |
| `jig_check.py:9`, `jig_check.py:249` | tệp secret mặc định `resources/classforme/<env>/aws_secrets_<env>.json` | `resources/<sm_tag>/…` |
| `jig_check.py:171`, `jig_check.py:375` | `jig check` nhận gốc `classforme-viper` hay repo tách của một service CFM | theo khuôn của Project (`--du-an`) |
| `jig_mr.py:142` | biến mới của MR = quét HEAD và nhánh đích bằng `C.Source` (khuôn CFM) | theo khuôn |

**Đã chung, không phải đổi:** `kiem_env.check()` chỉ cần đầu vào `code = {đích: (biến đọc, biến bắt buộc)}` và một đối tượng `q` có `default`, `kind`, `implicit`, `condition`, `by_flag`, `stream_tg`, `has` (`kiem_env.py:463-497`, `jig_check.py:106-126`). Khuôn mới chỉ phải dựng đúng hai thứ này. Mọi tầng sau nó dùng lại được: các nhóm kết quả, Fill secrets (`cau/sm.py:519-554`), ma trận (`cau/matrix.py:30-70`), Ignore with reason (`jig_check.py:128`), `jig check`.

## 3. Mã EduAI đọc env thế nào
Nguồn: bản clone nông nhánh main 26/11 ở `~/projects/phuonglh/factory-agent/_shield-trial/eduai-workshop-adlc/<repo>`. Chỉ đọc: không chạy npm hay node, không gọi GitLab. GitLab: `aehtechx/agentic-development/eduai/eduai-workshop-adlc/{boundaries|experiences}/<repo>`.

| Mẫu (trong `src/`, bỏ test) | Số chỗ | Số repo |
|---|---|---|
| `ConfigService.get('X'[, mặc định])` của `@nestjs/config` | 502 | 16 |
| `getOrThrow('X')` (bắt buộc rõ ràng) | 39 | 7 |
| `process.env.X` | 303 | 17 |
| `process.env.X ?? …`, `\|\| …` (mặc định) | 82 | 17 |
| Hàm đọc truyền vào `(name) => env[name]`, rồi `read('X')` | 79 | 10 |
| Tên ráp lúc chạy: `get(name)`, `process.env[name]`, `'PREFIX_' + x` | 929 | 17 |
| `import.meta.env.VITE_*` (web, build-time) | 37 | 3 |
| zod (`z.object`) có trong repo | 29 | 6 |
| joi, envalid, convict, env-var; `process.env['X']`; `const {…} = process.env`; TS `!` | 0 | 0 |

**Kiểm lúc khởi động:** `ConfigModule.forRoot({ validate })` gọi các hàm `resolve…`, thiếu biến thì ném lỗi. Ví dụ `ai-store/src/app.module.ts:16-22`, `ai-store/src/infrastructure/quota/daily-quota-environment.ts:16-41`; tệp này ráp tên `'AI_DAILY_QUOTA_' + group + '_LIMIT'`.

**Hợp đồng:** `.env.example` ở 17/17 repo có mã; web có thêm `.env.production.example`. Không có Helm hay k8s trong repo app. Manifest theo env (`deployment/<env>/<repo>.json`) nằm ở repo VIPER riêng, không trong 18 repo này.

**Đo nhanh độ phủ bằng mẫu đơn giản, lấy `.env.example` làm chuẩn:** 596 tên được khai.
- Bắt theo mẫu trực tiếp (`get('X')`, `getOrThrow('X')`, `process.env.X`, `read('X')`, `import.meta.env.X`) thấy 360 (60 %).
- Thêm mọi hằng chuỗi CHỮ HOA trong tệp có đọc env thì thấy 553 (93 %).
- Mã còn đọc 210 tên không có trong `.env.example`.

Tên field trong tệp secret SIT chỉ có ở Mac nên chưa đối chiếu; đo đủ nằm ở mục 5.3.

## 4. Bộ quét khả năng lúc thêm Project (`quet_kha_nang.py`, đã có)
**Chỗ cắm:** cùng lượt *Find* ở Setup › Project. `cau/project.py` `searched()` chạy `tim-du-an` dò job Jenkins, app Argo; sau đó bộ quét chạy cho mỗi repo tìm được. Chỉ đọc, bằng token GitLab sẵn có của người dùng, ở nhánh mặc định. Mã chưa nối vào `cau/project.py` hay giao diện.

**Nguồn là trừu tượng**, hai hàm `liet_ke(toi_da)` và `doc(duong, toi_da)`:
- `ThuMuc` đọc thư mục cục bộ, dùng cho test và đo; ghép được `shared/` để dựng lại repo tách của ClassForMe từ monorepo.
- Bản GitLab cắm sau: cây đệ quy (100 mục mỗi trang) và tệp thô qua API. Lỗi mạng hay thiếu quyền ném `NguonLoi`; repo đó thành «chưa đánh giá được», không chặn việc thêm Project.

**Đọc gì:**
1. Tệp dấu ngôn ngữ ở gốc: `go.mod`, `package.json`, `pyproject.toml`, `requirements.txt`, `pom.xml`, `pubspec.yaml`, `Cargo.toml`… Từ đó lấy khung (`@nestjs/core`, `@nestjs/config`, `next`, `vite`, `express`, zod, joi, envalid, convict, env-var, dotenv; Go: viper, envconfig, caarlos0/env).
2. Tệp mẫu env: `.env.example`, `.env.*.example`, `env.example`, `values*.yaml`, YAML trong `k8s/`, `deploy/`, `charts/`. **Chỉ lấy tên**, không bao giờ value.
3. Tệp mã, theo thứ tự: tên gợi ý cấu hình (`config`, `env`, `main`, `app.module`…), rồi thư mục hay chứa chỗ đọc env (`lib/`, `infrastructure/`, `cmd/`…), rồi tệp nông. Bỏ `node_modules`, `dist`, tệp test.
4. Khuôn thư mục: Go có `shared/` (hay `srcroot/shared/`) như ClassForMe.

**Giới hạn, chỉnh được:**
- liệt kê tối đa 3 000 tệp;
- đọc tối đa 30 tệp, mỗi tệp 64 KB, tổng 768 KB mỗi repo;
- 8 giây mỗi repo;
- đủ 15 tên cố định thì thôi đọc mã.

Không tải cả repo, không lưu mã. Ước trên GitLab: khoảng 35 yêu cầu mỗi repo. 18 repo chạy 4 luồng song song dự kiến dưới 30 giây; con số này cần đo trên GitLab thật.

**Mức, mỗi repo một mức kèm bằng chứng tệp:dòng:**

| Mức | Khi |
|---|---|
| `co_the` | Go có `shared/` như ClassForMe (khuôn `cfm`, bộ đọc hiện có); hay Node chạy ở server (NestJS, Express, Next.js…) có chỗ đọc env bằng tên cố định (khuôn `node`, bộ đọc của A) |
| `mot_phan` | app trình duyệt (Vite, CRA, Expo): biến build-time, chỉ có tên; Go ngoài khuôn ClassForMe; Node đọc chủ yếu bằng tên ráp lúc chạy mà không có `.env.example` |
| `chua_ho_tro` | ngôn ngữ Jig chưa có bộ đọc (Python, Java, Dart…, có ghi số tên đã thấy); hay không thấy chỗ nào đọc env |
| `chua_danh_gia` | repo trống, nguồn không đọc được, hay chạm giới hạn trước khi thấy gì |

Cả Project: đếm repo theo mức. Cờ `doi_chieu` được **đề xuất** bật khi có ít nhất một repo «có thể»; người dùng duyệt ở bảng như cột Jenkins. Bảng có thêm cột *Code check*, mỗi ô ghi mức và bằng chứng, ví dụ `NestJS · src/main.ts:43 · .env.example 51 names`.

**Đo độ đúng, so với nhãn đặt tay, chạy lại được bằng `python3 quet_kha_nang.py <thư mục repo>…`:**
- **EduAI: đúng 18/18.** 14 «có thể», 3 web «một phần», `eaw-payment` «chưa đánh giá được: repo trống». 0,3 giây trên đĩa.
- **ClassForMe** (dựng lại 12 repo tách từ `~/deployment/cfm/classforme-viper`, chỉ đọc): 10 Go và `marketplace-web` (Next.js) «có thể». `admin-console-web` là app Vite chỉ có `import.meta.env`, ra «một phần». Đó cũng là đúng mức Compare của ClassForMe hôm nay đọc được (chỉ tên), nên tôi coi nhãn đúng là «một phần»: đúng 12/12. Cả Project vẫn được đề xuất bật Compare. 2,5 giây trên đĩa HDD.
- Mẫu đo còn ít, cần thêm repo Python, Java và Go ngoài ClassForMe khi có Project thật.

**Test:** `tests/quet_kha_nang.py`, 26 phép thử trên repo mẫu tự dựng. Lỗi cố ý: 14/14 bị bắt, gồm lộ value từ `.env.example`, bỏ giới hạn tệp, byte, giờ, xếp repo trống thành «chưa hỗ trợ», ném lỗi nguồn. `make check` chưa chạy tệp này: phải thêm một dòng vào `Makefile` (tệp của phần khác).

## 5. Bộ đọc env Node cho server (`doc_env_node.py`, A làm)
### 5.1 Mẫu phải bắt
- `process.env.X`, `process.env['X']`, `const { A, B = 'x' } = process.env`, TS `process.env.X!`.
- Mặc định: `process.env.X ?? 'y'`, `|| 'y'`, `Number(process.env.X ?? 8080)`.
- `@nestjs/config`: `ConfigService.get('X', mặc định)`, `get<T>('X')`, `getOrThrow('X')`; `registerAs('ns', () => ({ … process.env.X … }))`.
- Hàm đọc truyền vào: `(name) => process.env[name]` rồi `read('X')`. Nhận theo tên tham số đã gán `process.env[name]`, không theo tên hàm.
- Schema: zod (`z.object({ X: z.string() })` parse `process.env`; `.optional()`, `.default()`), joi, envalid (`cleanEnv`, `str({ default })`), convict, env-var (`get('X').required()`), dotenv và `.env.example` làm mẫu.

### 5.2 Suy bắt buộc và mặc định
- **Bắt buộc:**
  - `getOrThrow`;
  - đọc rồi `if (!x) throw`, `process.exit`, hay `assert`;
  - schema không `optional` / `default`, `.required()`;
  - `!` của TS chỉ ở mức «đoán».
- **Có điều kiện:** thiếu chỉ ném lỗi trong một nhánh (`if (mode === 'x')`) thì `"khi:…"`.
- **Mặc định:** tham số thứ hai của `get`, vế phải của `??` / `||`, `.default()` của schema. Mặc định là `localhost`, `127.0.0.1`… thì báo như nhóm «mặc định local» của ClassForMe.
- **Giới hạn:** tên ráp lúc chạy (`'AI_DAILY_QUOTA_' + group + '_LIMIT'`, `get(name)` trong vòng lặp) chỉ ghi tiền tố vào `dong`, không đoán tên. Kiểm trong `validate` của ConfigModule nằm ở hàm khác, chỉ theo được trong cùng tệp. Mã sinh hay `eval` thì không theo.

### 5.3 Đo độ đúng
- **Chuẩn tạm:** `.env.example` của từng repo. Đếm tên đọc được (đúng, sót, thừa) và tỉ lệ «bắt buộc / mặc định» đúng trên mẫu chấm tay khoảng 30 biến mỗi repo, 3 repo.
- **Chuẩn thật:** field của tệp secret SIT, chỉ có ở Mac. Chạy trên Mac, chỉ in tên và số đếm, không đọc value.
- **Ngưỡng đề nghị:** phủ ≥ 90 % tên trong `.env.example`; bắt buộc sai ≤ 2 trên 30.

## 6. Khuôn đầu ra chung (bộ đọc nào cũng ra đúng khuôn này)
Một repo một bản JSON:
```json
{"phien_ban": 1, "repo": "ai-store", "ngon_ngu": "node", "khung": ["@nestjs/core", "@nestjs/config", "zod"],
 "bien": {"AI_FACTORY_API_KEY": {"bat_buoc": true, "mac_dinh": null, "mac_dinh_ngam": null, "kieu": null,
                                 "cho": ["src/infrastructure/factory/rest-ai-factory.ts:718"], "cach": "ConfigService.get", "tin_cay": "chac"}},
 "dong": [{"tien_to": "AI_DAILY_QUOTA_", "cho": "src/infrastructure/quota/daily-quota-environment.ts:41", "mau": "'AI_DAILY_QUOTA_' + group + '_LIMIT'"}],
 "mau_env": {".env.example": ["PORT", "DB_HOST"]},
 "loi": []}
```
- `bat_buoc`: `true`, `false` hay `"khi:<điều kiện ngắn>"`.
- `mac_dinh`: chuỗi viết trong mã, hay `null`. Biến có tên bí mật (khớp `kiem_env.SECRET_RE`) thì ghi `"…"`.
- `mac_dinh_ngam`: `"computed in code"`, `"skipped by code when unset"` hay `null`.
- `kieu`: `bool`, `int`, `duration`, `url`, `enum:a|b` hay `null`.
- `cho`: đường tương đối trong repo, dòng đếm từ 1.
- `tin_cay`: `chac` hay `doan`.
- **Không bao giờ có value của tệp secret.**
- Bộ quét khả năng dùng chung các trường `phien_ban`, `repo`, `ngon_ngu`, `khung`, `mau_env`, và thêm `muc`, `khuon_goi_y`, `mau_doc`, `bien_thay`, `bang_chung`, `ly_do`, `da_doc`.

**Nối vào lõi so:** bộ chuyển (C làm, trong `khuon_env.py`) dựng đúng đầu vào của `kiem_env.check()`:
- `code[repo] = (set(bien), {b | bat_buoc là true})`;
- `merge.default`, `kind`, `implicit` theo `mac_dinh`, `kieu`, `mac_dinh_ngam`;
- `merge.condition` lấy biến có `bat_buoc` dạng `"khi:…"`.

Từ đó Fill secrets, ma trận Overview, Ignore with reason, `jig check` dùng lại nguyên. Biến khai trong `.env.example` mà bộ đọc không thấy thì thành ⚠ «declared, not found in code»; ngược lại thì ⚠ «read in code, not in .env.example».

## 7. Khuôn mã theo Project (`du-an.json`)
```json
"doi_chieu": true,
"khuon": {"kieu": "node", "repos": {"ai-store": {"khuon": "node"}, "workshop-web": {"khuon": "web", "bo_qua": true}, "eaw-payment": {"bo_qua": true}},
          "hop_dong": [".env.example"], "nguon_ngoai": ["DB_HOST", "DB_PORT", "DB_USERNAME", "DB_PASSWORD", "REDIS_HOST", "REDIS_PORT", "REDIS_USERNAME", "REDIS_TOKEN"],
          "luat": ".jig/luat-env.json", "quet": {"luc": "2026-11-26 10:00", "phien_ban": 1}}
```
- **Ai ghi:** bộ quét khả năng ghi `khuon`, `repos`, `quet` khi người dùng duyệt bảng; sửa lại được ở Setup › Project. ClassForMe là `{"kieu": "cfm"}` viết sẵn trong mã, đường so như hôm nay (SM-WC1). Project không có `khuon` thì `doi_chieu` vẫn `False`.
- **Repo bỏ qua** (`bo_qua`, như web build-time hay repo trống): ghi «not compared», không tính lỗi.
- **Luật giá trị** (`kiem_env.py:103`, «≥ n bytes» của Fill ở `cau/matrix.py:197`) và **kiểm chéo:** đọc từ tệp luật của Project, cùng chỗ với luật bỏ qua của FR-98. Khuôn `cfm` giữ bảng trong mã.
- **Lõi:** `doi_chieu_env.py` kéo tệp theo `repos[r].gitlab`, bỏ `GITLAB_GROUP` và `CFM_GROUP`, rồi chọn bộ đọc theo khuôn của repo.

## 8. Câu cần Phương trả lời
1. **Web Vite:** có secret AWS. So ở mức «chỉ tên» (một phần), hay bỏ qua vì là build-time?
2. **Mức chặn:** biến bắt buộc thiếu theo bộ đọc Node có là ❌ như ClassForMe (chặn duyệt khi có ma trận Secrets), hay chỉ ⚠ tới khi đo đủ độ đúng (mục 5.3)?
3. **Nguồn ngoài:** biến nền tảng tự cấp (DB_*, REDIS_*) lấy từ manifest ở repo VIPER (cần đọc thêm repo đó), hay khai tay trong khuôn?
4. **PREPROD:** không có hợp đồng riêng. So như các env khác, chỉ với mã và `.env.example`?
5. **CI:** `jig check` và bình luận MR (FR-97, FR-99) cho EduAI ngay, hay chỉ trong app?
6. **PRD:** mở lại hai câu «Compare with code chỉ có ở ClassForMe» (mục 1) ở PRD mới hay sửa hai PRD cũ?

## 9. Ước công
| Phần | Ai | Ngày |
|---|---|---|
| Bộ quét khả năng: bản GitLab của nguồn, chạy song song trong `searched()`, cột *Code check* và đề xuất `doi_chieu` ở Setup, test | C | 1,5 |
| Bộ đọc env Node: mẫu, bắt buộc, mặc định, vị trí; đo độ đúng | A | 4–5 |
| Khuôn trong `du-an.json`, bộ chuyển vào `kiem_env.check`, bỏ `CFM_GROUP` / `GITLAB_GROUP`, luật theo tệp, nhãn mới ở Fill và ma trận, `jig check --du-an` | C | 3–4 |
| E2e trên Mac với EduAI | phiên chính | 1 |

## 10. Không làm
- Không chạy mã, không build, không cài gói của Project: Jig chỉ đọc tệp.
- Không đoán tên ráp lúc chạy; chỉ ghi tiền tố.
- Không kéo cả repo khi quét khả năng.
- Không đổi kết quả hay luật của ClassForMe.

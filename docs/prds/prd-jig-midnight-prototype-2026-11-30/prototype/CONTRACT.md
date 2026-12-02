# Hợp đồng chung cho prototype Jig (Midnight)

Mục tiêu: prototype HTML **tương tác** (mock data, không backend) của bản Jig tuỳ biến, để chủ dự án review và chốt trước khi implement logic thật.
Prototype phải đẹp, mượt, có animation tinh tế, và **mọi nút đều làm được gì đó** (mô phỏng bằng setTimeout/trạng thái giả).

## Đường dẫn
- Thư mục làm việc (staging, trên server này): `P=/tmp/claude-1002/-home-lab-acn-ttn-projects-khoalv-aiworkshop-viper/0860c66b-e86b-407f-8411-5968591cb3c5/scratchpad/proto`
- Nguồn sự thật nằm trên Mac của chủ dự án: `/Users/khoa/Data/Personal/jig-dev-tool/prototype/`. Sau MỖI lần sửa, đồng bộ đúng file của bạn:
  `rsync -a -e 'ssh -p 2224 -o BatchMode=yes' $P/screens/<tên>.* khoa@127.0.0.1:/Users/khoa/Data/Personal/jig-dev-tool/prototype/screens/`
- Xem trên trình duyệt: `http://127.0.0.1:8765/index.html#<tên>` (server chạy trên Mac, đã tunnel về đây). Reload sau khi rsync.
- Mã nguồn Jig 1.22 hiện tại (để biết khả năng có sẵn, tên nhãn, endpoint): `/tmp/claude-1002/-home-lab-acn-ttn-projects-khoalv-aiworkshop-viper/0860c66b-e86b-407f-8411-5968591cb3c5/scratchpad/jig/app/Resources/cau/` — `cau/trang/<màn>.{html,js,css}`, `cau/<module>.py`, `cai_dat.html`, `shell.html`, `skills/`. Chỉ đọc.

## Nền đã có (ĐỌC trước khi viết, KHÔNG sửa)
- `theme/midnight.css` — token màu duy nhất. **Không viết mã màu thô (#hex, rgb()) trong file của bạn**; chỉ `var(--…)`. Cần màu mới → dùng token gần nhất và ghi đề xuất token vào báo cáo.
  Được phép `color-mix(in srgb, var(--x) 30%, transparent)`.
- `ui.css` — component: `.btn(.primary|.danger|.ok|.ghost|.sm|.icon)`, `.badge(.ok|.warn|.err|.info|.run)`, `.tag`, `.dot(.ok|.warn|.err|.run)`, `.seg`, `.tabs`, `.card`, `.card-head`, `.row`(grid, tự đặt grid-template-columns), `.row.head`, `.stagger>*`(đặt `style="--i:n"`), `.flash`, `.input`, `.select`, `.search`, `.field`, `.check`, `.switch`, `.callout(.err|.info)`, `.log`, `.skel`, `.spin`, `.empty`, `[data-tip]`, `.toolbar`, `.page-head`, `.kbd`.
- `app.js` — `window.JIG`: `JIG.screen(id,{render(el,ctx)})`, `JIG.icon(name)`, `JIG.brand(name,size,{mono,tile})` (jenkins, gitlab, argo, amazonaws, postman, kubernetes, helm(tile:true), sonarqube, gnubash), `JIG.envTabs({envs,onChange})`, `JIG.env`, sự kiện `jig:env`, `JIG.tabs(items,{active,onChange})`, `JIG.modal`, `JIG.confirm({title,body,confirm,danger,typeToConfirm})`, `JIG.drawer({title,sub,width,actions})→{el,close}`, `JIG.toast(msg,type)`, `JIG.copy(text,label)`, `JIG.ago(min)`, `JIG.sleep`, `JIG.pageHead({brandName|iconName,title,sub,actions})`, `JIG.sub()` (đoạn sau `/` trong hash), `JIG.store`.
- `data.js` — `MOCK.workspaces` (EduAI, CFM; mỗi cái có project, smTag, envs), `MOCK.services` (18 repo thật), `MOCK.people`, `MOCK.me`, `MOCK.tag(i,env)`.

## Bạn được sở hữu
Chỉ `screens/<tên>.js` và `screens/<tên>.css` của màn được giao. Mock data riêng của màn đặt trong file JS đó. Selector CSS phải có tiền tố riêng của màn (ví dụ `.jk-…`) để không đè màn khác.
Cần helper dùng chung mới → tự viết trong file của mình, ghi đề xuất đưa lên `app.js` vào báo cáo.

## Quy ước
- Nhãn giao diện **tiếng Anh** như Jig hiện tại; comment code tiếng Việt có dấu.
- Đọc workspace hiện tại qua `ctx.ws` (render nhận `(el, ctx)`); dữ liệu phải theo workspace (đổi workspace ở rail → màn dựng lại).
- Màn có env: dùng `JIG.envTabs()`; PROD (workspace CFM) tự viền đỏ cả app.
- Thao tác ghi/nguy hiểm: luôn qua `JIG.confirm`, nguy hiểm cao (restart, xoá, PROD) dùng `typeToConfirm` = tên env.
- Animation: chuyển trạng thái (running→success), hàng vào lần lượt (`.stagger`), skeleton khi “đang tải” 400–700ms lúc đổi env. Tôn trọng prefers-reduced-motion (ui.css đã lo).
- Phải dùng được ở cửa sổ 1180×760 lẫn 1440×900; không cuộn ngang trang.

## Dùng thử (bắt buộc trước khi báo xong)
Dùng đúng công cụ trình duyệt được giao trong prompt (nạp schema bằng ToolSearch `select:<tool>,...`). Đi hết mọi luồng, bấm mọi nút, chụp màn hình ở 1440×900 và 1180×760, xem console không lỗi.
Tự soi như một designer khó tính: căn lề, nhịp khoảng cách, độ tương phản chữ, trạng thái hover/focus, chữ bị cắt, trạng thái rỗng/lỗi. Sửa tới khi tự hào. `node --check` file JS trước khi rsync.

## Báo cáo cuối (ngắn, có cấu trúc)
1. Đã dựng gì — đối chiếu từng yêu cầu của chủ dự án (✅/⚠️).
2. Quyết định thiết kế / giả định đáng để chủ dự án biết.
3. Đề xuất đưa lên nền chung (token, helper).
4. Ánh xạ sang Jig thật để implement sau: khả năng nào đã có ở Jig 1.22 (file/endpoint), khả năng nào cần viết mới.
5. Đường dẫn ảnh chụp cuối.

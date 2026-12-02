# Bảng đối chiếu prototype ‖ app, Workspace 1.20 (W20-8)

W20-8. Đo bằng `tests/e2e_doi_chieu_wk.sh` trên Mac (WKWebView của macOS, cửa sổ 1280×800 ngoài màn hình, cỡ 100 %; riêng R4 đo app ở 90, 100, 110, 125 %). Prototype là `prototype.html` cùng thư mục, công tắc 1.20, thanh điều khiển prototype ẩn đi khi đo. App là bản chép của nhánh `jig-ws-h` chạy trên cầu thử, dữ liệu giả giống prototype: ClassForMe, Pay Core, Tooling (order-svc trùng tên), năm việc chờ, ba workspace CFM, CFM and Pay, Old team (không Project).

Hai bên đo bằng cùng một bộ lái, cùng một hàm: `getComputedStyle` và `getBoundingClientRect` của phần tử đã render, theme sáng rồi theme tối (Appearance của WebKit, tức `prefers-color-scheme`). Hover là rê chuột thật (sự kiện mouseMoved của AppKit), focus là focus bằng mã sau hai lần bấm Tab, nên `:focus-visible` áp như dùng bàn phím. Không đọc mã nguồn để đoán số đo; luật xếp mức ở `tests/e2e_doi_chieu_luat.json`, ghép bằng `tests/e2e_doi_chieu_ghep.py ghep`.

Cách so: chữ, cỡ chữ, độ đậm, phông, màu chữ chỉ so ở phần tử tự mang chữ; rộng, cao, vị trí lệch quá 1 px (cao 0,6 px) mới tính; viền trong suốt coi như không có viền; aria của app nhiều hơn prototype không tính. «Cách trái, trên, phải» là khoảng tới khung chứa ghi trong kịch bản. Kết luận «cố ý lệch» chỉ khi có câu trích ở `prd.md` hay `hop-dong.md`; không có câu trích thì là LỆCH, kể cả khi app đúng hơn.
Lượt đo: 26/11/2026 trên Mac (macOS 15.7.3), nền `7b51a8c` (nhánh `jig-ws-h`, đã gộp `jig-fr123` `241c1fc`). Số đo và ảnh không commit: `/tmp/claude-1005/-home-lab-cfm-projects-phuonglh-factory-agent/945cb7b7-4f72-4ef4-b002-7303d6604496/scratchpad/doi-chieu/l2/` ở .203 (`so/` 556 tệp JSON, `anh/` 368 ảnh, `p.log`, `a.log`); màn Y5 đo lại riêng sau khi sửa cách hỏi khung SSH. Theme: cả 556 tệp ghi `matchMedia('(prefers-color-scheme: dark)')` đúng theme định đo, 368 ảnh có độ sáng đúng theme.

## 0. Ngưỡng, chốt trước khi có số đo bên app

- Ngưỡng và cách xếp mức chốt lúc 26/11 trước khi có số đo bên app của lượt đủ (lượt thử 25/11 chỉ có 6 màn). Ngưỡng so trong `so_sanh` của `tests/e2e_doi_chieu_ghep.py` viết trước cả lượt thử; sau lượt thử chỉ thêm hai điều: viền trong suốt coi như không viền, aria của app nhiều hơn prototype thì không tính.
- Khác về số: rộng, cách trái, cách phải lệch quá 1 px; cao lệch quá 0,6 px. Màu, viền, bo góc, đệm, bóng, vòng focus, độ mờ, con trỏ, chữ: khác là khác, không có ngưỡng.
- Mức 1: phần tử trái một câu của `prd.md` hay `hop-dong.md` (trích câu đó ở cột nguồn), hoặc làm người dùng hiểu sai Project hay workspace mình đang ghi vào.
- Mức 2: nhìn là thấy: có ở một bên mà không có ở bên kia, chữ khác, chỗ đặt khác (lệch vị trí hay cỡ quá 4 px), kiểu khác (hộp nổi hay trong trang), màu chữ hay nền khác.
- Mức 3: khác nhỏ: lệch 1 đến 4 px, cỡ chữ lệch tới 1 px, độ đậm, viền 1 px, đệm không làm đổi chỗ chữ, bóng, con trỏ, vòng focus.
- Mức 4: app có thêm nội dung vì màn 1.17 vốn có mà prototype vẽ rút gọn (cột, câu, nút, thẻ). Vẫn là LỆCH vì không có câu nào trong PRD, hợp đồng nói giữ; Phương quyết.
- «Cố ý lệch» chỉ khi có nguồn có trước: một câu ở `hop-dong.md` hay `prd.md` (ghi mục và dòng) hoặc câu trả lời của Phương có trích dẫn. Không có nguồn thì là LỆCH, kể cả khi app đúng hơn hay trông vô hại.
- Thêm sau khi đã thấy số đo lượt đủ (26/11), nên ghi riêng và liệt kê mọi lần áp ở mục 5b: (1) phần tử rỗng 0×0 (ô số việc chờ không có số) coi như không có; (2) loại «khác do cách đo» cho khác biệt đến từ dữ liệu giả hay chữ ghi cứng của prototype, mỗi luật nêu lý do. Các luật xếp nhóm (C-, D-, L-) viết sau khi có số đo; mức của nhóm L- tính máy theo ngưỡng ở trên, trừ mức 1 (có câu PRD, hợp đồng bị trái) và mức 4 (nội dung 1.17).

## 1. Số

| | Số |
|---|---|
| Màn và trạng thái | 105 |
| Phần tử và trạng thái đo (mỗi dòng ở mục 6, hai theme) | 859 |
| khớp | 263 |
| LỆCH | 423 |
| cố ý lệch | 37 |
| khác do cách đo | 2 |
| prototype không vẽ | 98 |
| cùng không có | 36 |
| Phần tử LỆCH mức 1 | 2 |
| Phần tử LỆCH mức 2 | 209 |
| Phần tử LỆCH mức 3 | 92 |
| Phần tử LỆCH mức 4 | 120 |
| Nguyên nhân LỆCH mức 1 | 1 |
| Nguyên nhân LỆCH mức 2 | 23 |
| Nguyên nhân LỆCH mức 3 | 4 |
| Nguyên nhân LỆCH mức 4 | 6 |

## 2. LỆCH, xếp theo mức người dùng thấy

| Mã | Mức | Khác gì | Ví dụ đo được (prototype → app) | Phần tử | Nguồn quyết định | Đề xuất |
|---|---|---|---|---|---|---|
| L-01 | 1 | API có hai hàng trên nội dung (nhãn workspace và hàng Requests, Settings) ở màn gộp | H Số hàng phía trên nội dung: giá trị 1 → 2 | 2 | trái prd.md FR-131 dòng 59 «Màn không có hàng mục (Waiting, Argo, API) giữ một hàng» và hop-dong.md §9 dòng 74 «Connections và Activity như màn một Project» | Ở màn gộp, đưa nhãn workspace vào hàng Requests, Settings như Jenkins, Git, Secrets (nav.ws-cum), bỏ hàng #du-an-tabs |
| L-03 | 2 | Dòng Project trong hộp: thiếu env (· UAT), chữ 12,5 px màu muted thay vì 14 px màu ink | X1 Dòng Project: cao 17 → 18; chữ Project: ClassForMe · UAT → Project: ClassForMe | 8 | không có | Thêm env vào dòng Project khi hộp có env; nhãn Project dùng cỡ thân và màu ink như prototype |
| L-05 | 2 | Màu chấm theo thứ tự Project (Tooling thành nâu ws-3), prototype là màu riêng của từng Project (Tooling tím ws-4) | J6 Màu chấm của từng Project: giá trị ClassForMe rgb(36, 87, 214) │ Pay Core rgb(26, 115, 70) │ Tooling rgb(109, 63, 196) → ClassForMe rgb(36, 87, 214) │ Pay Core rgb(26, 115, 70) │ Tooling rgb(138, 83, 0) | 1 | không có | Cho Project một màu cố định (lưu ở du-an.json), hoặc ghi vào PRD rằng màu theo thứ tự |
| L-06 | 2 | Waiting không có chấm màu cạnh tên Project | W1 Chấm màu Project: có mặt có → không có | 2 | không có | Thêm nhanDa (chấm và tên) ở dòng Waiting như prototype |
| L-07 | 2 | Tiêu đề thẻ đậm 700, cao 21 (prototype 600, cao 19) | W1 Tiêu đề: cách phải 1089.6 → 1087.7; đậm 600 → 700; cao 19 → 21; rộng 101.4 → 103.3 | 4 | không có | Đặt h2 font-weight 600, line-height 1.3 ở ui/trang.css và cai_dat.html |
| L-12 | 2 | Nhãn trong dòng Waiting: Build 12,5 px, env phông thường (prototype mono), tên Project 700 | W1 Nhãn Build: cỡ chữ 12px → 12.5px; cao 18 → 19; rộng 49.1 → 50.6 | 6 | không có | Theo prototype: Build 12 px, env mono 12 px đệm 6 px, tên Project 600 |
| L-13 | 2 | Thứ tự dòng Waiting theo thời gian chờ, prototype theo Project | W3 Thứ tự các dòng: giá trị Build ClassForMe │ MR ClassForMe │ Build Pay Core │ MR Pay Core → Build Pay Core │ Build ClassForMe │ MR Pay Core │ MR ClassForMe | 3 | không có | Phương chọn thứ tự; nếu theo Project thì xếp theo du_an rồi thời gian |
| L-14 | 2 | Activity có thêm phím ⌘⇧A, cao 28 (prototype 32); Connections lùi trái 28 px vì Activity rộng hơn | H Connections (ép trạng thái Connected): cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | 36 | không có | Phương chọn có giữ phím trong nút không; nút cao --cao-nut |
| L-15 | 2 | Hàng trên và thanh bên tô nền --bg (prototype trong suốt trên cùng màu nền), thanh bên không đệm 6 px trên dưới | R1 Thanh bên: nền — → #F4F5F7 (tối — → #16191D); đệm 6px 0px 6px 0px → 0px | 28 | không có | Không cần sửa màu (cùng màu với nền trang nên mắt không thấy); xếp theo ngưỡng đã chốt nên vẫn ghi |
| L-17 | 2 | Menu workspace: mục workspace cao 49 (prototype 44), lệnh cao 49 (prototype 32), cả menu cao hơn 71 px, mục đang dùng có vòng focus | M1 Menu: cao 291 → 362 | 20 | không có | Lệnh (Open in new window, New workspace…, Manage workspaces…) cao --cao-nut; mục workspace 44 px ở 100 % (giữ ≥ 44 điểm thật ở 90 % bằng min-height theo zoom nếu cần) |
| L-18 | 2 | Câu báo nhỏ (baoNho) cách đáy 16 px, rộng 360 (prototype toast cách đáy 60, rộng 380) | M3 Câu báo: cao 54 → 56; rộng 380 → 360 | 2 | không có | Một kiểu báo nổi chung; hoặc ghi rằng baoNho của 1.17 là chuẩn |
| L-20 | 2 | Thanh lọc Project nằm ngoài thẻ (Jenkins: trên ô số, trên thẻ 100 px; Argo: cùng hàng với All, Needs attention) | J1 Thanh lọc Project: cách phải 963.4 → 976.4; cách trái 13 → 0; cách trên 49 → -100 | 3 | không có | Đặt thanh lọc trong thẻ, dưới tiêu đề, như prototype |
| L-21 | 2 | Approve selected nằm trên bảng, bên phải, và ẩn khi chưa tick (prototype: dưới bảng, bên trái, luôn hiện, khoá) | J1 Approve selected: có mặt có → không có | 13 | không có | Phương chọn chỗ; nếu theo prototype thì luôn hiện, khoá khi chưa tick |
| L-22 | 2 | «Pick items from one project» ở hàng riêng, rộng cả thẻ (prototype: cạnh nút, cách 8 px) | J3 Câu Pick items from one project: cách phải 632.6 → 13; cách trái 185.5 → 13; cách trên 182.5 → 75; cao 17 → 18; rộng 386 → 1178 | 4 | không có | Đặt câu ngay sau nút, cùng hàng |
| L-23 | 2 | Ô tick lệch xuống theo hàng cao; aria-label thiếu tag hay tiêu đề MR | J1 Ô tick của hàng: cách trên 7.5 → 14.5; aria-label Select order-svc #806 · v1.3.0 in ClassForMe → Select order-svc #806 in ClassForMe | 5 | không có | aria-label kèm tag (build) hay tiêu đề (MR) như prototype |
| L-24 | 2 | Thanh chọn Project: Trigger, Tags nằm trong màn (không đệm, lùi 12 px), API, Secrets đệm 6 px thay 8 px; chữ cao 18 | T1 Thanh chọn Project: cách phải 0 → 12; cách trái 0 → 12; cách trên 39 → 47; cao 40 → 32; đệm 8px 12px 0px 12px → 0px; rộng 1228 → 1204 | 39 | không có | Một kiểu thanh chọn cho cả bốn màn: đệm 8 px 12 px 0, đặt ngay dưới hàng mục |
| L-27 | 2 | Nút Sync… nhỏ (cao 24, chữ 12,5) và nút của app đã Synced chỉ hiện khi rê | A1 Sync…: cỡ chữ 14px → 12.5px; cao 32 → 24; đệm 0px 12px 0px 12px → 0px 6px 0px 6px; rộng 70.5 → 54.2 | 4 | không có | Theo prototype: nút cao --cao-nut; hoặc ghi rằng kiểu gọn của 1.17 là chuẩn |
| L-28 | 2 | Setup rộng tối đa 680 (thẻ 656, prototype 1204); hàng cao 70 vì thêm dòng Công cụ; nút cách 6 px | U1 Thẻ: cao 273 → 396; rộng 1204 → 656 | 18 | không có | Phương chọn bề rộng Setup; dòng Công cụ là thêm của app (L-34) |
| L-29 | 2 | Form workspace: nhãn 12,5 px trong cột 120 (prototype 14 px, cột 150), ô màu không đệm, câu còn thiếu ở hàng riêng dưới nút, rộng theo thẻ 656 | U5 Tiêu đề form: đậm 600 → 700; cao 19 → 21; rộng 1178 → 630 | 47 | không có | Nhãn cỡ thân, cột 150; câu còn thiếu cùng hàng sau Cancel |
| L-31 | 2 | Bảng repo của Add a project… có đầu cột Repo, Jenkins và env của từng repo | U15 Bảng, đầu cột: giá trị  →  │ Repo │ Jenkins | 2 | không có | Phương chọn |
| L-32 | 2 | Câu báo «saved», «is in Jig» nằm trong trang, ở lại (prototype: toast nổi góc phải dưới, tự mất sau 5,2 s) | U17 Câu báo đã thêm: bo góc 8px → 0px; bóng #16202A/16% 0px 6px 20px 0px → none (tối #000000/50% 0px 6px 20px 0px → none); cỡ chữ 14px → 12.5px; cao 54 → 18; màu chữ #FFFFFF → #5A6470 (tối #1E2227 → #A3ACB7); nền #1B1F24 → — (tối #E6E9ED → —); đệm 8px 12px 8px 12px → 0px; rộng 380 → 470.2 | 4 | không có | Dùng báo nổi như prototype, hoặc ghi vào hop-dong |
| L-34 | 2 | Hàng workspace ở Setup có thêm dòng Công cụ (All tools, danh sách Công cụ) | U1 Các hàng: giá trị ∗ All projects ClassForMe, Pay Core, Tooling Use Built in │ CF CFM ClassForMe in use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core Use Edit Delete │ OT Old team Use Edit Delete → ∗ All projects ClassForMe, Pay Core, Tooling All tools Use Built in │ | 6 | không có | Phương chọn; prototype không ghi Công cụ ở danh sách. Ở U19 hàng All projects có thêm Project New là do U17 đã thêm nó vào cầu thử, không phải lệch |
| L-35 | 2 | Waiting rỗng: câu dài hơn (nguồn đọc lúc nào, Dock), có nút Check again, không viền nét đứt | W5 Khung rỗng: bo góc 8px → 0px; cách trên 49 → 75; cỡ chữ 14px → 12.5px; cao 53 → 32; đệm 16px → 0px; chữ Nothing is waiting on you in CFM. → Nothing is waiting on you in CFM. Jenkins and GitLab were read at 10:07. New items show up here and on the Dock icon. Check again; viền 1px dashed #C9CED4 → 0 (tối 1px dashed #434B54 → 0) | 2 | không có | Phương chọn câu; viền nét đứt j-rong như prototype |
| L-36 | 2 | Màn SSH không có câu «SSH is outside workspaces…» của prototype | Y6 Câu SSH is outside workspaces: có mặt có → không có | 1 | không có | Phương chọn có cần câu này ở SSH không |
| L-04 | 3 | Chấm màu Project có viền 1 px line-strong; theme tối không có vòng sáng 1,5 px của prototype | J1 Chấm màu Project: bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | 7 | không có | Bỏ viền, thêm box-shadow 0 0 0 1.5px var(--muted) ở theme tối như prototype |
| L-09 | 3 | Dòng đếm cỡ 12 px (prototype 12,5 px) | W1 Dòng đếm: cỡ chữ 12.5px → 12px | 13 | không có | Dùng --co-phu cho .dem |
| L-11 | 3 | Dòng Waiting đệm trái 4 px (prototype 8 px) | W2 Dòng ngoài: đệm 2px 4px 2px 8px → 2px 4px 2px 4px | 1 | không có | Đệm trái var(--k-4) |
| L-16 | 3 | Ô và mục trên thanh bên lệch 1–3 px (ô cao 52, mục đệm 4 px 0, số chờ lùi 2 px, vòng focus offset −2 px) | R1 Ô workspace: cách trên 6 → 8; cao 53 → 52 | 23 | không có | Không cần sửa trừ khi Phương muốn khớp từng px |
| L-02 | 4 | Hộp xác nhận nằm trong trang (j-hoi), không nổi giữa cửa sổ; nội dung là hộp đòi mã của 1.17, con trỏ vào ô mã | X1 Hộp: bo góc 12px → 8px; bóng #16202A/28% 0px 10px 32px 0px → none (tối #000000/60% 0px 10px 32px 0px → none); cao 195 → 174.3; đệm 16px → 8px 12px 8px 12px; rộng 520 → 1169 | 35 | không có (nội dung 1.17, prototype vẽ rút gọn) | Phương chọn: giữ hộp trong trang của 1.17 (đòi mã, Touch ID) hay làm hộp nổi như prototype. Nếu giữ, ghi vào hop-dong để lần sau là cố ý |
| L-08 | 4 | Dòng đếm cạnh tiêu đề dài hơn (yours to approve, nguồn đọc lúc nào, chu kỳ, tổng healthy…) như 1.17 | W1 Dòng đếm: chữ 2 waiting · ClassForMe · read at 09:00 → 2 waiting, 2 yours to approve · ClassForMe · Jenkins read 10:00 · GitLab read 10:00 · every 5 min | 13 | không có (nội dung 1.17, prototype vẽ rút gọn) | Phương chọn: giữ chữ 1.17 hay rút như prototype |
| L-10 | 4 | Dòng Waiting có thêm started by, gate passed, by Lan, chữ MR lặp ở ô env; thẻ có câu giới thiệu của 1.17 | W1 Thẻ: cao 176 → 202 | 15 | không có (nội dung 1.17, prototype vẽ rút gọn) | Phương chọn. Riêng chữ MR lặp ở ô env của dòng MR nên bỏ (ô env trống với MR như prototype) |
| L-19 | 4 | Bảng Jenkins, Git là bảng 1.17: thêm cột Tag, By, Gate, Title, Author, Pipeline, Approvals, nút Approve, Reject, Merge trong hàng, thẻ Latest builds, ô số; hàng cao 41–45 | J1 Thẻ: cách trên 47 → 147; cao 216 → 190 | 30 | không có (nội dung 1.17, prototype vẽ rút gọn) | Phương chọn: giữ bảng 1.17 (thêm cột Project) hay rút như prototype |
| L-25 | 4 | Nội dung màn Trigger, Tags, API, Secrets là màn 1.17; prototype chỉ vẽ thẻ chỗ giữ | T1 Thẻ đầu: cao 75 → 278.1; rộng 1204 → 543.6 | 32 | không có (nội dung 1.17, prototype vẽ rút gọn) | Không cần sửa: prototype không vẽ nội dung các màn này |
| L-26 | 4 | Bảng Argo của 1.17: ô có Healthy, tag, thẻ Argo CD nonprod ở trên; hàng cao 33; nhãn Project phông mono | A1 Thẻ: cách trên 46 → 104; cao 285 → 305 | 8 | không có (nội dung 1.17, prototype vẽ rút gọn) | Phương chọn |

## 3. Cố ý lệch, có câu trích

| Mã | Khác gì | Câu trích | Phần tử |
|---|---|---|---|
| C-01 | Find có trên thanh bên, prototype không vẽ | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» | 7 |
| C-02 | Dấu running ở từng mục menu | hop-dong.md §8 dòng 67: «Khung vẽ dấu *running* ở ô workspace và từng mục menu» | 2 |
| C-03 | Dòng đầu hộp xác nhận là «Project: …», không có tiêu đề «Approve in …» ở trên | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 | 12 |
| C-04 | Workspace không Project: con trỏ thường, không chọn được | prd.md FR-129 dòng 45: «workspace hết Project vẫn còn, ghi *No projects*, không chọn được tới khi thêm Project.» | 4 |
| C-05 | Overview của Secrets không có thanh env | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» | 6 |
| C-06 | Thanh env có thêm PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» | 6 |
| C-07 | Secrets còn Compare environments và Secret files | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 166: Overview «không thay các tab đang có: Fetch, Compare with code, Compare environments, Fill secrets, Push to AWS, Secret files» | 3 |
| C-08 | Review… ở Waiting chuyển sang hộp duyệt của Jenkins | ../prd-jig-viec-cho-release-2026-11-06/prd.md FR-50 dòng 67: «Jig chuyển sang B và mở đúng hộp duyệt của mục đó; danh sách không có nút duyệt» | 1 |
| C-09 | App mở cửa sổ thật, không có câu báo giả của prototype | prd.md FR-137 dòng 94: «mở cửa sổ ở workspace đó, độc lập với cửa sổ kia» | 1 |
| C-10 | aria-label của ô nêu việc đang chạy | hop-dong.md §8 dòng 67 (dấu running) và prd.md FR-130 dòng 56: «tên đọc được bằng trình đọc màn hình» | 1 |

## 4. Prototype không vẽ: app có gì, PRD đòi gì

| Màn | App đo được | PRD đòi | Đạt? |
|---|---|---|---|
| R4 Ô và menu ở 90–125 %, trái và phải, gọn và đủ (16 trạng thái) | ô 44,1×46,8 điểm thật ở 90 % (nhỏ nhất), 49×52 ở 100 %; thanh phải thì menu mở sang trái, cách ô 6 px, nằm trong cửa sổ; Icons only thì tên ẩn, đọc bằng aria-label | prd.md FR-130 dòng 56: «ô workspace vẫn bấm được ≥ 44 px, tên đọc được bằng trình đọc màn hình» | đạt |
| E1–E3 Một Project đọc lỗi (Jenkins, Git, Argo) | câu lỗi bắt đầu bằng «Pay Core: …»; hàng của ClassForMe còn; tổng «? waiting», «? open», «? healthy» | prd.md FR-135 dòng 87 | đạt |
| E4, E5 Rỗng ở màn gộp | «Nothing is waiting for your approval in ClassForMe, Pay Core.», «No open merge requests in ClassForMe, Pay Core.», nút Check again | không có câu | – |
| E6 Đang đọc lại | Refresh khoá, mờ 0,45 | không có câu | – |
| W6, W7 Waiting đọc lỗi | trong workspace: hộp lỗi và «Could not read everything…», số trên thanh «?»; ngoài workspace: «Other workspaces: Tooling could not be read», số của CFM vẫn 2 | prd.md FR-131 dòng 62; hop-dong.md §3 dòng 32 | đạt |
| Y4 Bảng lệnh | «Switch workspace to All projects», «Switch workspace to CFM and Pay», «New workspace…» (Old team không có vì không Project) | prd.md FR-130 dòng 53 | đạt |
| U20 Đủ 20 workspace | New workspace khoá, «Jig keeps up to 20 workspaces. Delete one first.» | prd.md FR-129 dòng 41 «Tối đa 20 workspace» | đạt |
| Y3 PROD | thanh env đỏ, «You are working on PRODUCTION», viền 3 px quanh cửa sổ | prd.md FR-137 dòng 94, hop-dong.md §10 dòng 81 | đạt ở cửa sổ chính; viền ở cửa sổ phụ chưa đo (mục 5) |
| Y5 Cửa sổ riêng | xem mục 6, màn Y5 | hop-dong.md §10 dòng 77, 79; prd.md FR-137 dòng 94, 96 | xem mục 6 |

## 5. Chưa đo được, đo có điều kiện

- Mở cửa sổ thật bằng app: bộ lái chỉ có một WKWebView, nên Y5 đo cửa sổ phụ bằng cách nạp `/?cua=phu&ws=<mã>` trong bộ lái, không qua `cuaSoWs` của `app/main.swift`. Tối đa 4 cửa sổ, ⌘W, đưa cửa sổ ra trước, số Dock, báo Mac theo cửa sổ: thuộc `tests/e2e_cua_so_ws_mac.sh`, không ở bảng này.
- Viền PROD ở cửa sổ phụ và hai cửa sổ khác PROD cùng lúc: chưa đo.
- Trình đọc màn hình: chỉ đo `aria-label`, `role`, `aria-*` trên DOM, không chạy VoiceOver.
- Hover và focus chỉ đo ở các phần tử liệt kê trong `MAN` của `tests/e2e_doi_chieu_ghep.py` (62 trạng thái); phần tử khác chỉ đo trạng thái tĩnh.
- Trạng thái đang tải lúc mở trang lần đầu: chỉ đo lúc bấm Refresh (E6); prototype không có trạng thái đang tải.
- Prototype không vẽ: R4, E1–E6, W6, W7, Y4, U20 (mục 4). Khi đó chỉ chấm app theo câu PRD.
- Điều kiện đo: kho thử không có token GitLab, Jenkins, AWS nên trang nào của app cũng có dải «Finish setup first» (#thieu) ở đầu; máy đã Setup không có dải này nên lúc đo ẩn nó bằng CSS. Nút Connections ở app được ép về «Connected», lớp ok, vì kho thử không nối được gì và prototype vẽ trạng thái Connected; chỉ kiểu của nút được so, không so trạng thái kết nối.

## 5b. Khác không tính vào mức

Ba loại, mọi lần áp đều ghi ở đây để kiểm lại. Hai luật thêm sau lượt thử 6 màn (25/11): aria app nhiều hơn, viền trong suốt. Một luật thêm sau khi đã thấy số đo lượt đủ (26/11): phần tử rỗng 0×0 coi như không có. Và khác do cách đo (dữ liệu giả, đồng hồ, thanh điều khiển của prototype), mỗi luật nêu lý do.

**D-01 Số phút chờ**: 1 lần. Lý do: dữ liệu giả tính giờ chờ từ lúc khởi động cầu thử; prototype ghi cứng 2 h 5 min

- W1 · Đã chờ bao lâu: chữ waiting 2 h 5 min → waiting 2 h 7 min

**D-02 Viền PROD chừa 45 px đáy, z-index 40**: 2 lần. Lý do: prototype chừa chỗ cho thanh điều khiển của chính nó (cao 45 px), app không có thanh này

- Y3 · Viền PROD: cao 749 → 794
- Y3 · Viền PROD, phủ tới đâu: giá trị 0px 0px 45px 0px 40 → 0px 0px 0px 0px 100

**D-03 «2 linked» so với «1 linked»**: 1 lần. Lý do: prototype ghi cứng «2 linked» trong khi bảng của nó chỉ có một hàng link matches; app đếm từ dữ liệu

- U15 · Câu trạng thái: chữ Found 3 repos, 2 linked to a Jenkins job by repo URL. Check each row. → Found 3 repos, 1 linked to a Jenkins job by repo URL. Check each row.

**aria app nhiều hơn**: 6 lần (mỗi lần một phần tử, một thuộc tính; theme ghi kèm).

| Màn | Phần tử | Thuộc tính | Prototype | App | Theme |
|---|---|---|---|---|---|
| R1 | Ô workspace | aria | haspopup=menu | haspopup=menu expanded=false | sang, toi |
| R1 | Ô workspace [hover] | aria | haspopup=menu | haspopup=menu expanded=false | sang, toi |
| R1 | Ô workspace [focus] | aria | haspopup=menu | haspopup=menu expanded=false | sang, toi |
| R2 | Ô workspace | aria | haspopup=menu | haspopup=menu expanded=false | sang, toi |
| R3 | Ô workspace | aria | haspopup=menu | haspopup=menu expanded=false | sang, toi |
| Y1 | Ô workspace | aria | haspopup=menu | haspopup=menu expanded=false | sang, toi |

**viền trong suốt**: 10 lần (mỗi lần một phần tử, một thuộc tính; theme ghi kèm).

| Màn | Phần tử | Thuộc tính | Prototype | App | Theme |
|---|---|---|---|---|---|
| R1 | Ô màu hai chữ cái | viền | 0 | 1px solid — | sang, toi |
| R2 | Ô màu hai chữ cái | viền | 0 | 1px solid — | sang, toi |
| M1 | Menu, ô màu CFM | viền | 0 | 1px solid — | sang, toi |
| M1 | Menu, ô màu CFM and Pay | viền | 0 | 1px solid — | sang, toi |
| M1 | Menu, ô màu Old team | viền | 0 | 1px solid — | sang, toi |
| U1 | Ô màu CFM | viền | 0 | 1px solid — | sang, toi |
| U5 | Màu đang chọn | viền | 0 | 1px solid — | sang, toi |
| U5 | Màu khác | viền | 0 | 1px solid — | sang, toi |
| U5 | Màu khác [hover] | viền | 0 | 1px solid — | sang, toi |
| U5 | Màu khác [focus] | viền | 0 | 1px solid — | sang, toi |

**phần tử 0×0**: 4 lần (mỗi lần một phần tử, một thuộc tính; theme ghi kèm).

| Màn | Phần tử | Thuộc tính | Prototype | App | Theme |
|---|---|---|---|---|---|
| T4 | Dòng phụ cạnh tiêu đề | có mặt |  | 0×0 coi như không có | app sang, app toi |
| S | Dòng phụ cạnh tiêu đề | có mặt |  | 0×0 coi như không có | app sang, app toi |
| S | Dòng phụ cạnh tiêu đề | có mặt |  | 0×0 coi như không có | app sang, app toi |
| W5 | Số việc chờ trên thanh | có mặt |  | 0×0 coi như không có | app sang, app toi |

## 6. Từng phần tử

Màu ghi sáng ¦ tối; một màu là hai theme như nhau. Ảnh: `<số màn>-p-sang.png`, `-p-toi`, `-a-sang`, `-a-toi` (p prototype, a app). Trạng thái rê chuột, focus ghi trong ngoặc vuông ở tên phần tử, kèm `[hover]`, `[focus-visible]` là trang tự báo đang ở trạng thái đó.

### 000 · R1 Thanh bên, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh bên | 52×800 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 6px 0px 6px 0px | 52×800 · nền #F4F5F7 ¦ #16191D · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D); đệm 6px 0px 6px 0px → 0px | không có |
| Ô workspace | «CF CFM» · 48×53 · bo 8px · đệm 4px 0px 4px 0px | «CF CFM» · 49×52 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 6 → 8; cao 53 → 52 | không có |
| Ô màu hai chữ cái | «CF» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #2457D6 · bo 6px | «CF» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #2457D6 · viền 1px solid — · bo 6px | khớp | không cần |
| Tên workspace dưới ô | «CFM» · 26×15 · 12px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | «CFM» · 26×14 · 12px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-16 cao 15 → 14 | không có |
| Thứ tự Công cụ | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ Setup» | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ Find │ Setup» | cố ý lệch: C-01 giá trị Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ Setup → Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ Find │ Setup | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |
| Công cụ đang mở | «Waiting 2» · 48×44 · nền #E4EBFC ¦ #24365E · bo 8px · đệm 2px 6px 3px 6px | «Waiting 2» · 48×44 · nền #E4EBFC ¦ #24365E · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 69 → 66; đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Vạch trái Công cụ đang mở | 3×28 · nền #2457D6 ¦ #6D96F2 · bo 2px | 3×28 · nền #2457D6 ¦ #6D96F2 · bo 2px | khớp | không cần |
| Công cụ không mở | «Jenkins» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Jenkins» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Biểu tượng Công cụ | 20×20 | 20×20 | khớp | không cần |
| Số việc chờ trên Waiting | «2» · 16×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | «2» · 16×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | **LỆCH** 3: L-16 cách phải 0 → 2; cách trái 32 → 30; cách trên 0 → 2 | không có |
| Setup ở cuối thanh | «Setup» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Setup» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Find trên thanh | không vẽ | «Find ⌘⇧P» · 48×58 · bo 8px · đệm 4px 0px 4px 0px | cố ý lệch: C-01 | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |
| Ô workspace [hover] | «CF CFM» · 48×53 · bo 8px · đệm 4px 0px 4px 0px | «CF CFM» · 49×52 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 6 → 8; cao 53 → 52 | không có |
| Công cụ không mở [hover] | «Jenkins» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Jenkins» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Ô workspace [focus] | «CF CFM» · 48×53 · bo 8px · đệm 4px 0px 4px 0px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «CF CFM» · 49×52 · bo 8px · đệm 4px 0px 4px 0px · focus 2px solid #2457D6 -2px ¦ 2px solid #6D96F2 -2px · [focus focus-visible] | **LỆCH** 3: L-16 cách trên 6 → 8; cao 53 → 52; vòng focus 2px solid #2457D6 -1px → 2px solid #2457D6 -2px (tối 2px solid #6D96F2 -1px → 2px solid #6D96F2 -2px) | không có |

### 001 · R2 Thanh bên, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh bên | 52×800 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 6px 0px 6px 0px | 52×800 · nền #F4F5F7 ¦ #16191D · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D); đệm 6px 0px 6px 0px → 0px | không có |
| Ô workspace | «CP CFM and Pay» · 48×53 · bo 8px · đệm 4px 0px 4px 0px | «CP CFM and Pay» · 49×52 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 6 → 8; cao 53 → 52 | không có |
| Ô màu hai chữ cái | «CP» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #0E6B7A · bo 6px | «CP» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #0E6B7A · viền 1px solid — · bo 6px | khớp | không cần |
| Tên workspace dưới ô | «CFM and Pay» · 46×15 · 12px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | «CFM and Pay» · 49×14 · 12px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-16 cao 15 → 14; rộng 46 → 49 | không có |
| Thứ tự Công cụ | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Setup» | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Find │ Setup» | cố ý lệch: C-01 giá trị Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Setup → Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Find │ Setup | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |
| Công cụ đang mở | «Waiting 4» · 48×44 · nền #E4EBFC ¦ #24365E · bo 8px · đệm 2px 6px 3px 6px | «Waiting 4» · 48×44 · nền #E4EBFC ¦ #24365E · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 69 → 66; đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Vạch trái Công cụ đang mở | 3×28 · nền #2457D6 ¦ #6D96F2 · bo 2px | 3×28 · nền #2457D6 ¦ #6D96F2 · bo 2px | khớp | không cần |
| Công cụ không mở | «Jenkins» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Jenkins» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Biểu tượng Công cụ | 20×20 | 20×20 | khớp | không cần |
| Số việc chờ trên Waiting | «4» · 16.1×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | «4» · 16.1×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | **LỆCH** 3: L-16 cách phải 0 → 2; cách trái 31.9 → 29.9; cách trên 0 → 2 | không có |
| Setup ở cuối thanh | «Setup» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Setup» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Find trên thanh | không vẽ | «Find ⌘⇧P» · 48×58 · bo 8px · đệm 4px 0px 4px 0px | cố ý lệch: C-01 | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |

### 002 · R3 Thanh bên, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh bên | 52×800 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 6px 0px 6px 0px | 52×800 · nền #F4F5F7 ¦ #16191D · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D); đệm 6px 0px 6px 0px → 0px | không có |
| Ô workspace | «∗ All projects» · 48×53 · bo 8px · đệm 4px 0px 4px 0px | «∗ All projects» · 49×52 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 6 → 8; cao 53 → 52 | không có |
| Ô màu hai chữ cái | «∗» · 28×28 · 12px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #EEF0F3 ¦ #2A3036 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px | «∗» · 28×28 · 12px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #EEF0F3 ¦ #2A3036 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px | khớp | không cần |
| Tên workspace dưới ô | «All projects» · 46×15 · 12px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | «All projects» · 49×14 · 12px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-16 cao 15 → 14; rộng 46 → 49 | không có |
| Thứ tự Công cụ | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Setup» | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Find │ Setup» | cố ý lệch: C-01 giá trị Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Setup → Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Find │ Setup | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |
| Công cụ đang mở | «Waiting 5» · 48×44 · nền #E4EBFC ¦ #24365E · bo 8px · đệm 2px 6px 3px 6px | «Waiting 5» · 48×44 · nền #E4EBFC ¦ #24365E · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cách trên 69 → 66; đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Vạch trái Công cụ đang mở | 3×28 · nền #2457D6 ¦ #6D96F2 · bo 2px | 3×28 · nền #2457D6 ¦ #6D96F2 · bo 2px | khớp | không cần |
| Công cụ không mở | «Jenkins» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Jenkins» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Biểu tượng Công cụ | 20×20 | 20×20 | khớp | không cần |
| Số việc chờ trên Waiting | «5» · 16×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | «5» · 16×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | **LỆCH** 3: L-16 cách phải 0 → 2; cách trái 32 → 30; cách trên 0 → 2 | không có |
| Setup ở cuối thanh | «Setup» · 48×44 · bo 8px · đệm 2px 6px 3px 6px | «Setup» · 48×44 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 đệm 2px 6px 3px 6px → 4px 0px 4px 0px | không có |
| Find trên thanh | không vẽ | «Find ⌘⇧P» · 48×58 · bo 8px · đệm 4px 0px 4px 0px | cố ý lệch: C-01 | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |

### 003 · M1 Menu, đang ở CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Menu | 340×291 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 4px | 340×362 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 4px | **LỆCH** 2: L-17 cao 291 → 362 | không có |
| Menu, thứ tự và chữ | «All projects · ClassForMe, Pay Core, Tooling · 5 waiting │ CFM · ClassForMe · 2 waiting │ CFM and Pay · ClassForMe, Pay Core · 4 waiting │ Old team · No projects │ Open in new window │ New workspace… │ Manage workspaces…» | «All projects · ClassForMe, Pay Core, Tooling · 5 waiting │ CFM · ClassForMe · 2 waiting │ CFM and Pay · ClassForMe, Pay Core · 4 waiting │ Old team · No projects │ Open in new window │ New workspace… │ Manage workspaces…» | khớp | không cần |
| Menu, mục All projects | «∗ All projects ClassForMe, Pay Core, Tooling 5 waiting» · 330×44 · bo 4px · đệm 0px 8px 0px 8px | «∗ All projects ClassForMe, Pay Core, Tooling 5 waiting» · 330×49 · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cao 44 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, mục CFM | «CF CFM ClassForMe 2 waiting» · 330×44 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 0px 8px 0px 8px | «CF CFM ClassForMe 2 waiting» · 330×49 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 49 → 54; cao 44 → 49; vòng focus 0 → 2px solid #2457D6 -2px (tối 0 → 2px solid #6D96F2 -2px); đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, mục CFM and Pay | «CP CFM and Pay ClassForMe, Pay Core 4 waiting» · 330×44 · bo 4px · đệm 0px 8px 0px 8px | «CP CFM and Pay ClassForMe, Pay Core 4 waiting» · 330×49 · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 93 → 103; cao 44 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, mục không Project | «OT Old team No projects» · 330×44 · bo 4px · đệm 0px 8px 0px 8px | «OT Old team No projects» · 330×49 · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: C-04 con trỏ pointer → default · L-17 cách trên 137 → 152; cao 44 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | prd.md FR-129 dòng 45: «workspace hết Project vẫn còn, ghi *No projects*, không chọn được tới khi thêm Project.» · không có |
| Menu, ô ∗ All projects | «∗» · 28×28 · 12px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #EEF0F3 ¦ #2A3036 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px | «∗» · 28×28 · 12px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #EEF0F3 ¦ #2A3036 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px | khớp | không cần |
| Menu, ô màu CFM | «CF» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #2457D6 · bo 6px | «CF» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #2457D6 · viền 1px solid — · bo 6px | **LỆCH** 3: L-17 cách trên 8 → 10.5 | không có |
| Menu, ô màu CFM and Pay | «CP» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #0E6B7A · bo 6px | «CP» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #0E6B7A · viền 1px solid — · bo 6px | khớp | không cần |
| Menu, ô màu Old team | «OT» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #6D3FC4 · bo 6px | «OT» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #6D3FC4 · viền 1px solid — · bo 6px | cố ý lệch: C-04 con trỏ pointer → default | prd.md FR-129 dòng 45: «workspace hết Project vẫn còn, ghi *No projects*, không chọn được tới khi thêm Project.» |
| Menu, tên workspace | «CFM and Pay» · 84.7×17 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | «CFM and Pay» · 208.7×18 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-17 cách phải 201.3 → 77.3; cách trên 5 → 7.5; cao 17 → 18; rộng 84.7 → 208.7 | không có |
| Menu, tên Project | «ClassForMe, Pay Core» · 128.5×16 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «ClassForMe, Pay Core» · 208.7×16 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-17 cách phải 157.5 → 77.3; cách trên 23 → 25.5; rộng 128.5 → 208.7 | không có |
| Menu, số việc chờ | «4 waiting» · 53.3×16 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «4 waiting» · 53.3×16 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-17 cách trên 14 → 16.5 | không có |
| Menu, đường kẻ | 330×1 · viền 1px solid #E1E4E8 / 0 / 0 / 0 ¦ 1px solid #2E343B / 0 / 0 / 0 | 330×1 · viền 1px solid #E1E4E8 / 0 / 0 / 0 ¦ 1px solid #2E343B / 0 / 0 / 0 | **LỆCH** 2: L-17 cách trên 185 → 205 | không có |
| Menu, Open in new window | «Open in new window» · 330×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 0px 8px 0px 8px | «Open in new window» · 330×49 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 190 → 210; cao 32 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, New workspace… | «New workspace…» · 330×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 0px 8px 0px 8px | «New workspace…» · 330×49 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 222 → 259; cao 32 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, Manage workspaces… | «Manage workspaces…» · 330×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 0px 8px 0px 8px | «Manage workspaces…» · 330×49 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 254 → 308; cao 32 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Ô workspace khi menu mở | «CF CFM» · 48×53 · nền #ECEEF1 ¦ #2A3036 · bo 8px · đệm 4px 0px 4px 0px | «CF CFM» · 49×52 · nền #ECEEF1 ¦ #2A3036 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: L-16 cao 53 → 52 | không có |
| Con trỏ lúc mở | «CF CFM ClassForMe 2 waiting» | «CF CFM ClassForMe 2 waiting» | khớp | không cần |
| Menu, mục CFM and Pay [hover] | «CP CFM and Pay ClassForMe, Pay Core 4 waiting» · 330×44 · bo 4px · đệm 0px 8px 0px 8px | «CP CFM and Pay ClassForMe, Pay Core 4 waiting» · 330×49 · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 93 → 103; cao 44 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, New workspace… [hover] | «New workspace…» · 330×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 0px 8px 0px 8px | «New workspace…» · 330×49 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 222 → 259; cao 32 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, mục CFM [focus] | «CF CFM ClassForMe 2 waiting» · 330×44 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 0px 8px 0px 8px · [focus focus-visible] | «CF CFM ClassForMe 2 waiting» · 330×49 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 4px 8px 4px 8px · focus 2px solid #2457D6 -2px ¦ 2px solid #6D96F2 -2px · [focus focus-visible] | **LỆCH** 2: L-17 cách trên 49 → 54; cao 44 → 49; vòng focus 0 → 2px solid #2457D6 -2px (tối 0 → 2px solid #6D96F2 -2px); đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, Manage workspaces… [focus] | «Manage workspaces…» · 330×32 · 14px/400 system-ui · chữ #1E4BBF ¦ #8DADF5 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 0px 8px 0px 8px · [focus focus-visible] | «Manage workspaces…» · 330×49 · 14px/400 system-ui · chữ #1E4BBF ¦ #8DADF5 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 4px 8px 4px 8px · focus 2px solid #2457D6 -2px ¦ 2px solid #6D96F2 -2px · [focus focus-visible] | **LỆCH** 2: L-17 cách trên 254 → 308; cao 32 → 49; vòng focus 0 → 2px solid #2457D6 -2px (tối 0 → 2px solid #6D96F2 -2px); đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |

### 004 · M2 Menu, đang ở All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Menu | 340×291 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 4px | 340×362 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 4px | **LỆCH** 2: L-17 cao 291 → 362 | không có |
| Menu, thứ tự và chữ | «All projects · ClassForMe, Pay Core, Tooling · 5 waiting │ CFM · ClassForMe · 2 waiting │ CFM and Pay · ClassForMe, Pay Core · 4 waiting │ Old team · No projects │ Open in new window │ New workspace… │ Manage workspaces…» | «All projects · ClassForMe, Pay Core, Tooling · 5 waiting │ CFM · ClassForMe · 2 waiting │ CFM and Pay · ClassForMe, Pay Core · 4 waiting │ Old team · No projects │ Open in new window │ New workspace… │ Manage workspaces…» | khớp | không cần |
| Menu, mục All projects | «∗ All projects ClassForMe, Pay Core, Tooling 5 waiting» · 330×44 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 0px 8px 0px 8px | «∗ All projects ClassForMe, Pay Core, Tooling 5 waiting» · 330×49 · nền #E6ECFB ¦ #22314F · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cao 44 → 49; vòng focus 0 → 2px solid #2457D6 -2px (tối 0 → 2px solid #6D96F2 -2px); đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |
| Menu, mục CFM | «CF CFM ClassForMe 2 waiting» · 330×44 · bo 4px · đệm 0px 8px 0px 8px | «CF CFM ClassForMe 2 waiting» · 330×49 · bo 4px · đệm 4px 8px 4px 8px | **LỆCH** 2: L-17 cách trên 49 → 54; cao 44 → 49; đệm 0px 8px 0px 8px → 4px 8px 4px 8px | không có |

### 005 · M3 Workspace không Project: bấm trong menu

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu báo | «Old team has no projects. Add one in Setup › Workspaces.» · 380×54 · 14px/400 system-ui · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · bo 8px · đệm 8px 12px 8px 12px | «Old team has no projects. Add one in Setup › Workspaces.» · 360×56 · 14px/400 system-ui · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 2: L-18 cao 54 → 56; rộng 380 → 360 | không có |
| Vẫn ở workspace cũ | «Workspace CFM» | «Workspace CFM» | khớp | không cần |
| Câu báo, cách đáy cửa sổ | «60» | «16» | **LỆCH** 2: L-18 giá trị 60 → 16 | không có |

### 006 · H cho, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «CFM · ClassForMe» · 137.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «CFM · ClassForMe» · 137.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 007 · H cho, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «CFM and Pay» · 99×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «CFM and Pay» · 99×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 008 · H cho, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «All projects» · 106.7×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «All projects» · 106.7×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 009 · H jenkins, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Status │ Trigger │ History» | «Status │ Trigger │ History» | khớp | không cần |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Status» · 66.6×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Status» · 66.6×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |
| Mục không chọn [hover] | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn [focus] | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | khớp | không cần |
| Connections (ép trạng thái Connected) [hover] | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity [hover] | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |

### 010 · H jenkins, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Status │ Trigger │ History» | «Status │ Trigger │ History» | khớp | không cần |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Status» · 66.6×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Status» · 66.6×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 011 · H jenkins, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Status │ Trigger │ History» | «Status │ Trigger │ History» | khớp | không cần |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Status» · 66.6×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Status» · 66.6×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Trigger» · 71.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 012 · H git, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Merge requests │ Tags» | «Merge requests │ Tags» | khớp | không cần |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Merge requests» · 127.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Merge requests» · 127.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Tags» · 55.1×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Tags» · 55.1×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 013 · H git, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Merge requests │ Tags» | «Merge requests │ Tags» | khớp | không cần |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Merge requests» · 127.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Merge requests» · 127.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Tags» · 55.1×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Tags» · 55.1×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 014 · H git, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Merge requests │ Tags» | «Merge requests │ Tags» | khớp | không cần |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Merge requests» · 127.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Merge requests» · 127.4×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Tags» · 55.1×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Tags» · 55.1×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 015 · H argo, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «CFM · ClassForMe» · 137.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «CFM · ClassForMe» · 137.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 016 · H argo, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «CFM and Pay» · 99×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «CFM and Pay» · 99×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 017 · H argo, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «All projects» · 106.7×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «All projects» · 106.7×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 018 · H secret, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Overview │ Fetch │ Compare with code │ Fill secrets │ Push to AWS» | «Overview │ Fetch │ Compare with code │ Compare environments │ Fill secrets │ Push to AWS │ Secret files» | cố ý lệch: C-07 giá trị Overview │ Fetch │ Compare with code │ Fill secrets │ Push to AWS → Overview │ Fetch │ Compare with code │ Compare environments │ Fill secrets │ Push to AWS │ Secret files | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 166: Overview «không thay các tab đang có: Fetch, Compare with code, Compare environments, Fill secrets, Push to AWS, Secret files» |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Overview» · 85.7×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Overview» · 85.7×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Fetch» · 61.2×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Fetch» · 61.2×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 019 · H secret, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Overview │ Fetch │ Compare with code │ Fill secrets │ Push to AWS» | «Overview │ Fetch │ Compare with code │ Compare environments │ Fill secrets │ Push to AWS │ Secret files» | cố ý lệch: C-07 giá trị Overview │ Fetch │ Compare with code │ Fill secrets │ Push to AWS → Overview │ Fetch │ Compare with code │ Compare environments │ Fill secrets │ Push to AWS │ Secret files | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 166: Overview «không thay các tab đang có: Fetch, Compare with code, Compare environments, Fill secrets, Push to AWS, Secret files» |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Overview» · 85.7×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Overview» · 85.7×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Fetch» · 61.2×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Fetch» · 61.2×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 020 · H secret, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «1» | khớp | không cần |
| Hàng trên | 1228×39 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×39 · nền #F4F5F7 ¦ #16191D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | **LỆCH** 2: L-15 nền — → #F4F5F7 (tối — → #16191D) | không có |
| Hàng trên, các mục | «Overview │ Fetch │ Compare with code │ Fill secrets │ Push to AWS» | «Overview │ Fetch │ Compare with code │ Compare environments │ Fill secrets │ Push to AWS │ Secret files» | cố ý lệch: C-07 giá trị Overview │ Fetch │ Compare with code │ Fill secrets │ Push to AWS → Overview │ Fetch │ Compare with code │ Compare environments │ Fill secrets │ Push to AWS │ Secret files | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 166: Overview «không thay các tab đang có: Fetch, Compare with code, Compare environments, Fill secrets, Push to AWS, Secret files» |
| Nhãn workspace, Project | không có | không có | cùng không có |  |
| Mục đang chọn | «Overview» · 85.7×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | «Overview» · 85.7×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · đệm 0px 12px 0px 12px | khớp | không cần |
| Mục không chọn | «Fetch» · 61.2×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Fetch» · 61.2×38 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 3 → 5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 021 · H api, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «2» | **LỆCH** 1: L-01 giá trị 1 → 2 | trái prd.md FR-131 dòng 59 «Màn không có hàng mục (Waiting, Argo, API) giữ một hàng» và hop-dong.md §9 dòng 74 «Connections và Activity như màn một Project» |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «CFM and Pay» · 99×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «CFM and Pay» · 99×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 022 · H api, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Số hàng phía trên nội dung | «1» | «2» | **LỆCH** 1: L-01 giá trị 1 → 2 | trái prd.md FR-131 dòng 59 «Màn không có hàng mục (Waiting, Argo, API) giữ một hàng» và hop-dong.md §9 dòng 74 «Connections và Activity như màn một Project» |
| Hàng trên | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | 1228×38 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 | khớp | không cần |
| Hàng trên, các mục | «» | «» | khớp | không cần |
| Nhãn workspace, Project | «All projects» · 106.7×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | «All projects» · 106.7×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 · đệm 0px 6px 0px 8px | khớp | không cần |
| Mục đang chọn | không có | không có | cùng không có |  |
| Mục không chọn | không có | không có | cùng không có |  |
| Connections (ép trạng thái Connected) | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | «Connected» · 96.1×28 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 999px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-14 cách phải 91.7 → 120; cách trái 1040.1 → 1011.9 | không có |
| Activity | «Activity» · 75.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Activity ⌘⇧A» · 104×28 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-14 cách trên 2.5 → 4.5; cao 32 → 28; chữ Activity → Activity ⌘⇧A | không có |
| Khoảng cách Connections tới Activity | «8» | «8» | khớp | không cần |

### 023 · W1 Waiting, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thẻ | 1204×176 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×202 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-10 cao 176 → 202 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề | «Waiting on me» · 101.4×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Waiting on me» · 103.3×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-07 cách phải 1089.6 → 1087.7; đậm 600 → 700; cao 19 → 21; rộng 101.4 → 103.3 | không có |
| Dòng đếm | «2 waiting · ClassForMe · read at 09:00» · 293.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «2 waiting, 2 yours to approve · ClassForMe · Jenkins read 10:00 · GitLab read 10:00 · every 5 min» · 719.5×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ 2 waiting · ClassForMe · read at 09:00 → 2 waiting, 2 yours to approve · ClassForMe · Jenkins read 10:00 · GitLab read 10:00 · every 5 min · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Refresh | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Câu giới thiệu | không vẽ | «Builds and merge requests you can approve now, in CFM. Open one to go to its approve box, which still asks for…» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-10 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số dòng | «2» | «2» | khớp | không cần |
| Thứ tự trong dòng | «Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ waiting 2 h 5 min │ Review…» | «Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ started by an │ waiting 2 h 7 min │ gate passed │ Review…» | **LỆCH** 4: L-10 giá trị Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ waiting 2 h 5 min │ Review… → Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ started by an │ waiting 2 h 7 min │ gate passed │ Review… | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Thứ tự các dòng | «Build ClassForMe │ MR ClassForMe» | «Build ClassForMe │ MR ClassForMe» | khớp | không cần |
| Dòng build | 1178×38 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 2px 4px 2px 8px | 1178×38 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 2px 4px 2px 4px | **LỆCH** 4: L-10 cách trên 49 → 75; đệm 2px 4px 2px 8px → 2px 4px 2px 4px | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nhãn Build | «Build» · 49.1×18 · 12px/400 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #EEF0F3 ¦ #2A3036 · bo 999px · đệm 1px 6px 1px 6px | «Build» · 50.6×19 · 12.5px/400 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #EEF0F3 ¦ #2A3036 · bo 999px · đệm 1px 6px 1px 6px | **LỆCH** 3: L-12 cỡ chữ 12px → 12.5px; cao 18 → 19; rộng 49.1 → 50.6 | không có |
| Tên Project | «ClassForMe» · 92.5×19 · 14px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «ClassForMe» · 81.2×20 · 14px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-12 đậm 600 → 700; cao 19 → 20; rộng 92.5 → 81.2 | không có |
| Chấm màu Project | 8×8 · nền #2457D6 · bo 50% | không có | **LỆCH** 2: L-06 có mặt có → không có | không có |
| Nhãn env | «UAT» · 34.3×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | «UAT» · 31.4×19 · 12px/400 system-ui · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 4px 1px 4px | **LỆCH** 3: L-12 phông ui-monospace → system-ui; cao 18 → 19; đệm 1px 6px 1px 6px → 1px 4px 1px 4px; rộng 34.3 → 31.4 | không có |
| Tên việc | «order-svc #806 · v1.3.0» · 149.9×19 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | «order-svc #806 · v1.3.0» · 617.7×20 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-12 cao 19 → 20; rộng 149.9 → 617.7 | không có |
| Đã chờ bao lâu | «waiting 2 h 5 min» · 99.4×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «waiting 2 h 7 min» · 98.8×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: D-01 chữ waiting 2 h 5 min → waiting 2 h 7 min · L-12 cao 17 → 18 | không có |
| Review… | «Review…» · 83.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Review…» · 83.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Khoảng cách hai dòng | «2» | «2» | khớp | không cần |
| Dòng MR, thứ tự | «MR │ ClassForMe │ order-svc !41 Fix login redirect │ updated 30 min ago │ Review…» | «MR │ ClassForMe │ MR │ order-svc !41 Fix login redirect │ by Lan │ updated 32 min ago │ Review…» | **LỆCH** 4: L-10 giá trị MR │ ClassForMe │ order-svc !41 Fix login redirect │ updated 30 min ago │ Review… → MR │ ClassForMe │ MR │ order-svc !41 Fix login redirect │ by Lan │ updated 32 min ago │ Review… | không có (nội dung 1.17, prototype vẽ rút gọn) |
| N more in other workspaces | «▸ 3 more in other workspaces» · 219.1×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «▸ 3 more in other workspaces» · 221.5×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-10 cách phải 971.9 → 969.5; cách trên 135 → 161; rộng 219.1 → 221.5 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| N more, khoảng cách tới dòng cuối | «8» | «8» | khớp | không cần |
| Dòng build [hover] | 1178×38 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 2px 4px 2px 8px | 1178×38 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 2px 4px 2px 4px | **LỆCH** 4: L-10 cách trên 49 → 75; đệm 2px 4px 2px 8px → 2px 4px 2px 4px | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Review… [hover] | «Review…» · 83.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Review…» · 83.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Review… [focus] | «Review…» · 83.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Review…» · 83.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | khớp | không cần |
| Refresh [hover] | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| N more in other workspaces [hover] | «▸ 3 more in other workspaces» · 219.1×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «▸ 3 more in other workspaces» · 221.5×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-10 cách phải 971.9 → 969.5; cách trên 135 → 161; rộng 219.1 → 221.5 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| N more in other workspaces [focus] | «▸ 3 more in other workspaces» · 219.1×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «▸ 3 more in other workspaces» · 221.5×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 4: L-10 cách phải 971.9 → 969.5; cách trên 135 → 161; rộng 219.1 → 221.5 | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 024 · W2 Waiting, CFM, mở phần ngoài

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| N more, đang mở | «▾ 3 more in other workspaces» · 219.1×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «▾ 3 more in other workspaces» · 221.5×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-10 rộng 219.1 → 221.5 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số dòng ngoài | «3» | «3» | khớp | không cần |
| Dòng ngoài, thứ tự | «Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ waiting 5 h 0 min │ Open in CFM and Pay» | «Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ started by an │ waiting 5 h 2 min │ Open in CFM and Pay» | **LỆCH** 4: L-10 giá trị Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ waiting 5 h 0 min │ Open in CFM and Pay → Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ started by an │ waiting 5 h 2 min │ Open in CFM and Pay | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng ngoài | 1178×38 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 2px 4px 2px 8px | 1178×38 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 2px 4px 2px 4px | **LỆCH** 3: L-11 đệm 2px 4px 2px 8px → 2px 4px 2px 4px | không có |
| Open in … | «Open in CFM and Pay» · 166.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Open in CFM and Pay» · 166.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Open in …, đích của từng dòng | «Open in CFM and Pay │ Open in CFM and Pay │ Open in All projects» | «Open in CFM and Pay │ Open in CFM and Pay │ Open in All projects» | khớp | không cần |
| Open in … [hover] | «Open in CFM and Pay» · 166.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Open in CFM and Pay» · 166.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 025 · W3 Waiting, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thẻ | 1204×256 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×282 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-10 cao 256 → 282 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng đếm | «4 waiting · 2 projects · read at 09:00» · 293.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «4 waiting, 4 yours to approve · 2 projects · Jenkins read 10:00 · GitLab read 10:00 · every 5 min» · 719.5×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ 4 waiting · 2 projects · read at 09:00 → 4 waiting, 4 yours to approve · 2 projects · Jenkins read 10:00 · GitLab read 10:00 · every 5 min · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Số dòng | «4» | «4» | khớp | không cần |
| Thứ tự trong dòng | «Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ waiting 2 h 5 min │ Review…» | «Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ started by an │ waiting 5 h 2 min │ gate passed │ Review…» | **LỆCH** 4: L-10 giá trị Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ waiting 2 h 5 min │ Review… → Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ started by an │ waiting 5 h 2 min │ gate passed │ Review… | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Thứ tự các dòng | «Build ClassForMe │ MR ClassForMe │ Build Pay Core │ MR Pay Core» | «Build Pay Core │ Build ClassForMe │ MR Pay Core │ MR ClassForMe» | **LỆCH** 2: L-13 giá trị Build ClassForMe │ MR ClassForMe │ Build Pay Core │ MR Pay Core → Build Pay Core │ Build ClassForMe │ MR Pay Core │ MR ClassForMe | không có |
| Tên Project | «ClassForMe» · 92.5×19 · 14px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Pay Core» · 61.4×20 · 14px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-12 đậm 600 → 700; cao 19 → 20 · L-13 chữ ClassForMe → Pay Core | không có |
| Chấm màu Project | 8×8 · nền #2457D6 · bo 50% | không có | **LỆCH** 2: L-06 có mặt có → không có | không có |
| N more in other workspaces | «▸ 1 more in other workspaces» · 216.9×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «▸ 1 more in other workspaces» · 219.2×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-10 rộng 216.9 → 219.2 | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 026 · W4 Waiting, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm | «5 waiting · 3 projects · read at 09:00» · 293.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «5 waiting, 5 yours to approve · 3 projects · Jenkins read 10:00 · GitLab read 10:00 · every 5 min» · 719.5×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ 5 waiting · 3 projects · read at 09:00 → 5 waiting, 5 yours to approve · 3 projects · Jenkins read 10:00 · GitLab read 10:00 · every 5 min · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Số dòng | «5» | «5» | khớp | không cần |
| Thứ tự trong dòng | «Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ waiting 2 h 5 min │ Review…» | «Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ started by an │ waiting 5 h 2 min │ gate passed │ Review…» | **LỆCH** 4: L-10 giá trị Build │ ClassForMe │ UAT │ order-svc #806 · v1.3.0 │ waiting 2 h 5 min │ Review… → Build │ Pay Core │ UAT │ order-svc #12 · v2.0.1 │ started by an │ waiting 5 h 2 min │ gate passed │ Review… | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Thứ tự các dòng | «Build ClassForMe │ MR ClassForMe │ Build Pay Core │ MR Pay Core │ Build Tooling» | «Build Pay Core │ Build ClassForMe │ Build Tooling │ MR Pay Core │ MR ClassForMe» | **LỆCH** 2: L-13 giá trị Build ClassForMe │ MR ClassForMe │ Build Pay Core │ MR Pay Core │ Build Tooling → Build Pay Core │ Build ClassForMe │ Build Tooling │ MR Pay Core │ MR ClassForMe | không có |
| Không có dòng N more | «false» | «false» | khớp | không cần |

### 027 · J1 Jenkins Status gộp, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thẻ | 1204×216 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×190 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-19 cách trên 47 → 147; cao 216 → 190 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề | «Builds awaiting approval» · 173.7×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Builds awaiting approval» · 178×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-07 đậm 600 → 700; cao 19 → 21; rộng 173.7 → 178 | không có |
| Dòng đếm, tên Project | «ClassForMe, Pay Core» · 154.5×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «2 waiting · ClassForMe, Pay Core · at 10:01:54» · 341.2×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe, Pay Core → 2 waiting · ClassForMe, Pay Core · at 10:01:54 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Refresh | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc Project | 227.6×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 227.6×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 2: L-20 cách phải 963.4 → 976.4; cách trái 13 → 0; cách trên 49 → -100 | không có |
| Thanh lọc, các mục | «All │ ClassForMe │ Pay Core» | «All │ ClassForMe │ Pay Core» | khớp | không cần |
| Thanh lọc, mục chọn | «All» · 41.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «All» · 41.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc, mục khác | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Cột của bảng | «☐ │ Project │ Repo │ Env │ Build │ Waiting» | «☐ │ Project │ Repo │ Env │ Tag │ By │ Gate │ ☐» | **LỆCH** 4: L-19 giá trị ☐ │ Project │ Repo │ Env │ Build │ Waiting → ☐ │ Project │ Repo │ Env │ Tag │ By │ Gate │ ☐ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Đầu cột Project | «Project» · 298.5×24.5 · 12px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | «Project» · 233.2×24.5 · 12px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 rộng 298.5 → 233.2 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số hàng | «2» | «2» | khớp | không cần |
| Tên Project của các hàng | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Hàng đầu | 1178×27 | 1178×41 | **LỆCH** 4: L-19 cao 27 → 41 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô Project của hàng | 298.5×27 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | 233.2×41 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 cao 27 → 41; rộng 298.5 → 233.2 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nhãn Project | «ClassForMe» · 85×17 · 12.5px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 84×18 | **LỆCH** 4: L-19 cách phải 205.5 → 141.2; cách trên 5.3 → 11.5; cao 17 → 18 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Chấm màu Project | 8×8 · nền #2457D6 · bo 50% | 8×8 · nền #2457D6 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Màu chấm của từng Project | «ClassForMe #2457D6 │ Pay Core #1A7346» | «ClassForMe #2457D6 │ Pay Core #1A7346» | khớp | không cần |
| Hàng đầu, ô Env | 148.6×27 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | «UAT» · 93.8×41 · 12.5px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 cao 27 → 41; rộng 148.6 → 93.8 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hàng đầu, nhãn env trong ô | «UAT» · 34.3×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | không có | **LỆCH** 4: L-19 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hàng đầu, ô Repo | «order-svc» · 214.4×27 · 12.5px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | 250.8×41 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 cao 27 → 41; chữ order-svc → order-svc #806 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hàng đầu, nút trong hàng | «» | «Approve │ Reject» | **LỆCH** 4: L-19 giá trị  → Approve │ Reject | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Thẻ trên trang | «Builds awaiting approval» | «Builds awaiting approval │ Latest builds» | **LỆCH** 4: L-19 giá trị Builds awaiting approval → Builds awaiting approval │ Latest builds | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô số ở đầu màn | không có | 1204×52 | **LỆCH** 4: L-19 có mặt không có → có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô tick của hàng | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | **LỆCH** 2: L-23 cách trên 7.5 → 14.5; aria-label Select order-svc #806 · v1.3.0 in ClassForMe → Select order-svc #806 in ClassForMe | không có |
| Approve selected | «Approve selected» · 141.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | không có | **LỆCH** 2: L-21 có mặt có → không có | không có |
| Approve selected, nằm ở | «dưới bảng, trái» | «ẩn» | **LỆCH** 2: L-21 giá trị dưới bảng, trái → ẩn | không có |
| Câu Pick items from one project | không có | không có | cùng không có |  |
| Câu Pick, nằm ở | «không có» | «không có» | khớp | không cần |
| Hàng đầu [hover] | 1178×27 | 1178×41 | **LỆCH** 4: L-19 cao 27 → 41 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Thanh lọc, mục khác [hover] | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc, mục khác [focus] | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | khớp | không cần |

### 028 · J2 Jenkins, tick một Project

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô tick của hàng | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | **LỆCH** 2: L-23 cách trên 7.5 → 14.5; aria-label Select order-svc #806 · v1.3.0 in ClassForMe → Select order-svc #806 in ClassForMe | không có |
| Approve selected | «Approve selected (1)» · 162.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Approve selected (1)» · 162.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-21 cách phải 1028.5 → 98; cách trái 13 → 943.5; cách trên 175 → 9 | không có |
| Approve selected, nằm ở | «dưới bảng, trái» | «trên bảng, phải» | **LỆCH** 2: L-21 giá trị dưới bảng, trái → trên bảng, phải | không có |
| Câu Pick items from one project | không có | không có | cùng không có |  |
| Câu Pick, nằm ở | «không có» | «không có» | khớp | không cần |
| Approve selected [hover] | «Approve selected (1)» · 162.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Approve selected (1)» · 162.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-21 cách phải 1028.5 → 98; cách trái 13 → 943.5; cách trên 175 → 9 | không có |
| Approve selected [focus] | «Approve selected (1)» · 162.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Approve selected (1)» · 162.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 2: L-21 cách phải 1028.5 → 98; cách trái 13 → 943.5; cách trên 175 → 9 | không có |

### 029 · J3 Jenkins, tick hai Project

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô tick của hàng | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | **LỆCH** 2: L-23 cách trên 7.5 → 14.5; aria-label Select order-svc #806 · v1.3.0 in ClassForMe → Select order-svc #806 in ClassForMe | không có |
| Approve selected | «Approve selected (2)» · 164.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Approve selected (2)» · 164.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | **LỆCH** 2: L-21 cách phải 1026.5 → 98; cách trên 175 → 9 | không có |
| Approve selected, nằm ở | «dưới bảng, trái» | «trên bảng, phải» | **LỆCH** 2: L-21 giá trị dưới bảng, trái → trên bảng, phải | không có |
| Câu Pick items from one project | «Pick items from one project. You ticked ClassForMe and Pay Core.» · 386×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Pick items from one project. You ticked ClassForMe and Pay Core.» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-22 cách phải 632.6 → 13; cách trái 185.5 → 13; cách trên 182.5 → 75; cao 17 → 18; rộng 386 → 1178 | không có |
| Câu Pick, nằm ở | «cạnh nút, cách 8 px» | «khác hàng với nút, dưới 34 px» | **LỆCH** 2: L-22 giá trị cạnh nút, cách 8 px → khác hàng với nút, dưới 34 px | không có |
| Approve selected [hover] | «Approve selected (2)» · 164.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Approve selected (2)» · 164.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | **LỆCH** 2: L-21 cách phải 1026.5 → 98; cách trên 175 → 9 | không có |

### 030 · J4 Jenkins, lọc Pay Core

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm, tên Project | «Pay Core» · 61.8×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «1 waiting · Pay Core · at 10:02:02» · 252.2×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ Pay Core → 1 waiting · Pay Core · at 10:02:02 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Thanh lọc, mục chọn | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · đệm 0px 12px 0px 12px | khớp | không cần |
| Số hàng | «1» | «1» | khớp | không cần |
| Tên Project của các hàng | «Pay Core» | «Pay Core» | khớp | không cần |

### 031 · J5 Jenkins Status, CFM (một Project)

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm, tên Project | «ClassForMe» · 77.3×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «at 10:02:25» · 81.6×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe → at 10:02:25 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Thanh lọc Project | không có | không có | cùng không có |  |
| Cột của bảng | «☐ │ Repo │ Env │ Build │ Waiting» | «☐ │ Repo │ Env │ Tag │ By │ Gate │ ☐» | **LỆCH** 4: L-19 giá trị ☐ │ Repo │ Env │ Build │ Waiting → ☐ │ Repo │ Env │ Tag │ By │ Gate │ ☐ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số hàng | «1» | «1» | khớp | không cần |
| Hàng đầu | 1178×26.5 | 1178×40.5 | **LỆCH** 4: L-19 cao 26.5 → 40.5 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hàng đầu, nút trong hàng | «» | «Approve │ Reject» | **LỆCH** 4: L-19 giá trị  → Approve │ Reject | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Thẻ trên trang | «Builds awaiting approval» | «Builds awaiting approval │ Latest builds» | **LỆCH** 4: L-19 giá trị Builds awaiting approval → Builds awaiting approval │ Latest builds | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô số ở đầu màn | không có | 1204×52 | **LỆCH** 4: L-19 có mặt không có → có | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 032 · J6 Jenkins Status, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm, tên Project | «ClassForMe, Pay Core, Tooling» · 224.1×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «3 waiting · ClassForMe, Pay Core, Tooling · at 10:02:25» · 408×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe, Pay Core, Tooling → 3 waiting · ClassForMe, Pay Core, Tooling · at 10:02:25 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Thanh lọc Project | 300.5×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 300.5×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 2: L-20 cách phải 890.5 → 903.5; cách trái 13 → 0; cách trên 49 → -100 | không có |
| Thanh lọc, các mục | «All │ ClassForMe │ Pay Core │ Tooling» | «All │ ClassForMe │ Pay Core │ Tooling» | khớp | không cần |
| Cột của bảng | «☐ │ Project │ Repo │ Env │ Build │ Waiting» | «☐ │ Project │ Repo │ Env │ Tag │ By │ Gate │ ☐» | **LỆCH** 4: L-19 giá trị ☐ │ Project │ Repo │ Env │ Build │ Waiting → ☐ │ Project │ Repo │ Env │ Tag │ By │ Gate │ ☐ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số hàng | «3» | «3» | khớp | không cần |
| Tên Project của các hàng | «ClassForMe │ Pay Core │ Tooling» | «ClassForMe │ Pay Core │ Tooling» | khớp | không cần |
| Màu chấm của từng Project | «ClassForMe #2457D6 │ Pay Core #1A7346 │ Tooling #6D3FC4» | «ClassForMe #2457D6 │ Pay Core #1A7346 │ Tooling #8A5300» | **LỆCH** 2: L-05 giá trị ClassForMe rgb(36, 87, 214) │ Pay Core rgb(26, 115, 70) │ Tooling rgb(109, 63, 196) → ClassForMe rgb(36, 87, 214) │ Pay Core rgb(26, 115, 70) │ Tooling rgb(138, 83, 0) | không có |

### 033 · X1 Hộp Approve build (Jenkins)

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Hộp | 520×195 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 12px · đệm 16px | 1169×174.3 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-02 bo góc 12px → 8px; bóng #16202A/28% 0px 10px 32px 0px → none (tối #000000/60% 0px 10px 32px 0px → none); cao 195 → 174.3; đệm 16px → 8px 12px 8px 12px; rộng 520 → 1169 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, kiểu | «hộp nổi giữa cửa sổ, nền mờ #000000/40%» | «trong trang, ngay trong thẻ» | **LỆCH** 4: L-02 giá trị hộp nổi giữa cửa sổ, nền mờ rgba(0, 0, 0, 0.4) → trong trang, ngay trong thẻ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, tiêu đề | «Approve in ClassForMe» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | cố ý lệch: C-03 có mặt có → không có | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng đầu của hộp | «Approve in ClassForMe» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Project: ClassForMe» · 1143×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | cố ý lệch: C-03 cỡ chữ 15px → 12.5px; đậm 600 → 400; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); chữ Approve in ClassForMe → Project: ClassForMe | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng Project | «Project: ClassForMe · UAT» · 486×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project: ClassForMe» · 1143×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: C-03 cách trên 71 → 9 · L-03 cao 17 → 18; chữ Project: ClassForMe · UAT → Project: ClassForMe | hop-dong.md §9 dòng 72 · không có |
| Nhãn Project trong hộp | «ClassForMe» · 486×19 · 14px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 84×18 | **LỆCH** 2: L-03 cỡ chữ 14px → 12.5px; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); rộng 486 → 84 | không có |
| Chấm Project trong hộp | 8×8 · nền #2457D6 · bo 50% | 8×8 · nền #2457D6 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Các dòng của hộp | «Approve in ClassForMe │ ClassForMe │ Project: ClassForMe · UAT │ order-svc #806 · v1.3.0 │ Your code or Touch ID is asked next. │ Cancel Continue» | «Project: ClassForMe │ Approve 1 build. Each is checked again like a single approval. Jenkins cannot undo this. order-svc #806 · v1.3.0 · UAT · started by an 1 commit │ Confirmation code Approve 1 build on UAT Cancel │ » | **LỆCH** 4: L-02 giá trị Approve in ClassForMe │ ClassForMe │ Project: ClassForMe · UAT │ order-svc #806 · v1.3.0 │ Your code or Touch ID is asked next. │ Cancel Continue → Project: ClassForMe │ Approve 1 build. Each is checked again like a single approval. Jenkins cannot undo | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Các nút | «Cancel │ Continue» | «Approve 1 build on UAT │ Cancel» | **LỆCH** 4: L-02 giá trị Cancel │ Continue → Approve 1 build on UAT │ Cancel | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút chính | «Continue» · 85.6×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Approve 1 build on UAT» · 178.9×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 chữ Continue → Approve 1 build on UAT | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 vòng focus 2px solid #2457D6 -1px → 0 (tối 2px solid #6D96F2 -1px → 0) | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Con trỏ lúc mở | «Cancel» | «ô Confirmation code» | **LỆCH** 4: L-02 giá trị Cancel → ô Confirmation code | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút chính [hover] | «Continue» · 85.6×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Approve 1 build on UAT» · 178.9×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 chữ Continue → Approve 1 build on UAT | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút Cancel [hover] | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 034 · X2 Hộp Approve build từ Waiting, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Hộp | 520×195 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 12px · đệm 16px | 1169×260.3 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-02 bo góc 12px → 8px; bóng #16202A/28% 0px 10px 32px 0px → none (tối #000000/60% 0px 10px 32px 0px → none); cao 195 → 260.3; đệm 16px → 8px 12px 8px 12px; rộng 520 → 1169 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, kiểu | «hộp nổi giữa cửa sổ, nền mờ #000000/40%» | «trong trang, ngay trong thẻ» | **LỆCH** 4: L-02 giá trị hộp nổi giữa cửa sổ, nền mờ rgba(0, 0, 0, 0.4) → trong trang, ngay trong thẻ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, tiêu đề | «Approve in ClassForMe» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | cố ý lệch: C-03 có mặt có → không có | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng đầu của hộp | «Approve in ClassForMe» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Project: ClassForMe» · 1143×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | cố ý lệch: C-03 cỡ chữ 15px → 12.5px; đậm 600 → 400; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); chữ Approve in ClassForMe → Project: ClassForMe | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng Project | «Project: ClassForMe · UAT» · 486×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project: ClassForMe» · 1143×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: C-03 cách trên 71 → 9 · L-03 cao 17 → 18; chữ Project: ClassForMe · UAT → Project: ClassForMe | hop-dong.md §9 dòng 72 · không có |
| Nhãn Project trong hộp | «ClassForMe» · 486×19 · 14px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 84×18 | **LỆCH** 2: L-03 cỡ chữ 14px → 12.5px; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); rộng 486 → 84 | không có |
| Chấm Project trong hộp | 8×8 · nền #2457D6 · bo 50% | 8×8 · nền #2457D6 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Các dòng của hộp | «Approve in ClassForMe │ ClassForMe │ Project: ClassForMe · UAT │ order-svc #806 · v1.3.0 │ Your code or Touch ID is asked next. │ Cancel Continue» | «Project: ClassForMe │ Approve order-svc #806 on UAT, started by an. Jenkins cannot undo this. │ UAT build tag v1.2.0 (#6) → v1.3.0: 1 commit abcdef12 Fix login redirect — Lan Tag from the last successful Jenkins build on» | **LỆCH** 4: L-02 giá trị Approve in ClassForMe │ ClassForMe │ Project: ClassForMe · UAT │ order-svc #806 · v1.3.0 │ Your code or Touch ID is asked next. │ Cancel Continue → Project: ClassForMe │ Approve order-svc #806 on UAT, started by an. Jenkins cannot undo this. │ UAT buil | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Các nút | «Cancel │ Continue» | «Approve 1 build on UAT │ Cancel» | **LỆCH** 4: L-02 giá trị Cancel │ Continue → Approve 1 build on UAT │ Cancel | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút chính | «Continue» · 85.6×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Approve 1 build on UAT» · 178.9×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 chữ Continue → Approve 1 build on UAT | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 vòng focus 2px solid #2457D6 -1px → 0 (tối 2px solid #6D96F2 -1px → 0) | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Con trỏ lúc mở | «Cancel» | «ô Confirmation code» | **LỆCH** 4: L-02 giá trị Cancel → ô Confirmation code | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Bấm Review… đi đâu | «ở lại Waiting, mở hộp» | «sang jenkins, mở hộp ở đó» | cố ý lệch: C-08 giá trị ở lại Waiting, mở hộp → sang jenkins, mở hộp ở đó | ../prd-jig-viec-cho-release-2026-11-06/prd.md FR-50 dòng 67: «Jig chuyển sang B và mở đúng hộp duyệt của mục đó; danh sách không có nút duyệt» |

### 035 · T1 Trigger, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1204×32 | **LỆCH** 2: L-24 cách phải 0 → 12; cách trái 0 → 12; cách trên 39 → 47; cao 40 → 32; đệm 8px 12px 0px 12px → 0px; rộng 1228 → 1204 | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-24 cách phải 1174.5 → 1162.5; cách trái 12 → 0; cách trên 15.5 → 7; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 2: L-24 cách phải 980.6 → 968.6; cách trái 61.5 → 49.5; cách trên 8 → 0 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «8» | «8» | khớp | không cần |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 543.6×278.1 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 278.1; rộng 1204 → 543.6 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Trigger a build» · 103.1×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe» · 77.3×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «0 / 3» · 37.1×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cỡ chữ 12.5px → 12px; chữ ClassForMe → 0 / 3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «One project at a time. Repos: order-svc, bff-portal, file-asset. Environments: SIT, PT, UAT, PREPROD.» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Builds HEAD main. No gate, no approve step. Takes no ref.» · 517.6×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 18; chữ One project at a time. Repos: order-svc, bff-portal, file-asset. Environments: SIT, PT, UAT, PREPROD. → Builds HEAD main. No gate, no approve step. Takes no ref. | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút Project khác [hover] | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác [focus] | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | khớp | không cần |

### 036 · T2 Trigger, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | không có | không có | cùng không có |  |

### 037 · T3 Tags, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1204×32 | **LỆCH** 2: L-24 cách phải 0 → 12; cách trái 0 → 12; cách trên 39 → 47; cao 40 → 32; đệm 8px 12px 0px 12px → 0px; rộng 1228 → 1204 | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-24 cách phải 1174.5 → 1162.5; cách trái 12 → 0; cách trên 15.5 → 7; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 2: L-24 cách phải 980.6 → 968.6; cách trái 61.5 → 49.5; cách trên 8 → 0 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «8» | «8» | khớp | không cần |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 543.6×308 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 308; rộng 1204 → 543.6 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Create tags» · 83.1×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe» · 77.3×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «0 / 3» · 37.1×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cỡ chữ 12.5px → 12px; chữ ClassForMe → 0 / 3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «One project at a time. Repos: order-svc, bff-portal, file-asset.» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Leave empty to compute it per repo. If a release tag exists, the next version is used, for example v1.0.1.» · 517.6×36 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 36; chữ One project at a time. Repos: order-svc, bff-portal, file-asset. → Leave empty to compute it per repo. If a release tag exists, the next version is used, for example v1.0.1. | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 038 · T4 API, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1228×38 · đệm 6px 12px 0px 12px | **LỆCH** 2: L-24 cách trên 38 → 76; cao 40 → 38; đệm 8px 12px 0px 12px → 6px 12px 0px 12px | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cách trên 15.5 → 13; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 3: L-24 cách trên 8 → 6 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «8» | «0» | **LỆCH** 2: L-24 giá trị 8 → 0 | không có |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 543.6×156 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 156; rộng 1204 → 543.6 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «API» · 24.4×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Requests» · 68.5×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 4: L-25 đậm 600 → 700; cao 19 → 21; chữ API → Requests | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe» · 77.3×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «Requests of ClassForMe.» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «No requests yet. Import a Postman collection, or write one on the right and click Save. Import…» · 517.6×50 | **LỆCH** 4: L-25 cao 17 → 50; chữ Requests of ClassForMe. → No requests yet. Import a Postman collection, or write one on the right and click Save. Import… | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 039 · S Overview, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1228×38 · đệm 6px 12px 0px 12px | **LỆCH** 3: L-24 cao 40 → 38; đệm 8px 12px 0px 12px → 6px 12px 0px 12px | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cách trên 15.5 → 13; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 3: L-24 cách trên 8 → 6 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «0» | «8» | **LỆCH** 2: L-24 giá trị 0 → 8 | không có |
| Thanh env | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | không có | cố ý lệch: C-05 có mặt có → không có | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» |
| Chữ Environment | «Environment» · 73.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | không có | cố ý lệch: C-05 có mặt có → không có | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» |
| Env, các nút | «SIT │ PT │ UAT │ PREPROD» | «SIT │ PT │ UAT │ PREPROD │ PROD» | cố ý lệch: C-05 giá trị SIT │ PT │ UAT │ PREPROD → SIT │ PT │ UAT │ PREPROD │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» |
| Env đang chọn | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | không có | cố ý lệch: C-05 có mặt có → không có | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» |
| Env khác | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | không có | cố ý lệch: C-05 có mặt có → không có | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» |
| Thứ tự các hàng | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | «hàng mục │ thanh chọn Project │ nội dung» | cố ý lệch: C-05 giá trị hàng mục │ thanh chọn Project │ thanh env │ nội dung → hàng mục │ thanh chọn Project │ nội dung | ../prd-jig-de-xuat-2026-11-20/prd.md dòng 154 (thanh env ở Fetch, Compare with code, Fill secrets, Push to AWS và API) và dòng 384: «thanh env … ẩn ở Overview» |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×124 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 124 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Overview» · 67.1×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Config matrix» · 99.3×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 4: L-25 đậm 600 → 700; cao 19 → 21; chữ Overview → Config matrix | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe · SIT» · 123.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to Cl…» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Each cell is the latest Compare with code of that environment, by service. Click a cell to see what is wrong a…» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 18; chữ Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to ClassForMe. → Each cell is the latest Compare with code of that environment, by service. Click a cell to see what is wrong and where to fix it. Valu | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 040 · S Fetch, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1228×38 · đệm 6px 12px 0px 12px | **LỆCH** 3: L-24 cao 40 → 38; đệm 8px 12px 0px 12px → 6px 12px 0px 12px | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cách trên 15.5 → 13; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 3: L-24 cách trên 8 → 6 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «0» | «0» | khớp | không cần |
| Thanh env | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | khớp | không cần |
| Chữ Environment | «Environment» · 73.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Environment» · 73.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Env, các nút | «SIT │ PT │ UAT │ PREPROD» | «SIT │ PT │ UAT │ PREPROD │ PROD» | cố ý lệch: C-06 giá trị SIT │ PT │ UAT │ PREPROD → SIT │ PT │ UAT │ PREPROD │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» |
| Env đang chọn | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Env khác | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Thứ tự các hàng | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | khớp | không cần |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×50 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 50 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Fetch» · 40.3×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe · SIT» · 123.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to Cl…» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Finds signed-in profiles with secrets for this environment. Reads names only, not values.» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 18; chữ Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to ClassForMe. → Finds signed-in profiles with secrets for this environment. Reads names only, not values. | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Env khác [hover] | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Env khác [focus] | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | khớp | không cần |

### 041 · S Compare with code, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1228×38 · đệm 6px 12px 0px 12px | **LỆCH** 3: L-24 cao 40 → 38; đệm 8px 12px 0px 12px → 6px 12px 0px 12px | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cách trên 15.5 → 13; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 3: L-24 cách trên 8 → 6 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «0» | «0» | khớp | không cần |
| Thanh env | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | khớp | không cần |
| Chữ Environment | «Environment» · 73.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Environment» · 73.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Env, các nút | «SIT │ PT │ UAT │ PREPROD» | «SIT │ PT │ UAT │ PREPROD │ PROD» | cố ý lệch: C-06 giá trị SIT │ PT │ UAT │ PREPROD → SIT │ PT │ UAT │ PREPROD │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» |
| Env đang chọn | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Env khác | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Thứ tự các hàng | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | khớp | không cần |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×116 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 116 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Compare with code» · 138.8×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe · SIT» · 123.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to Cl…» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Pulls the code of the 12 services from GitLab, finds every env variable it reads, and compares them with the s…» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 18; chữ Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to ClassForMe. → Pulls the code of the 12 services from GitLab, finds every env variable it reads, and compares them with the secret file. Runs after e | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 042 · S Fill secrets, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1228×38 · đệm 6px 12px 0px 12px | **LỆCH** 3: L-24 cao 40 → 38; đệm 8px 12px 0px 12px → 6px 12px 0px 12px | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cách trên 15.5 → 13; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 3: L-24 cách trên 8 → 6 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «0» | «0» | khớp | không cần |
| Thanh env | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | khớp | không cần |
| Chữ Environment | «Environment» · 73.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Environment» · 73.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Env, các nút | «SIT │ PT │ UAT │ PREPROD» | «SIT │ PT │ UAT │ PREPROD │ PROD» | cố ý lệch: C-06 giá trị SIT │ PT │ UAT │ PREPROD → SIT │ PT │ UAT │ PREPROD │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» |
| Env đang chọn | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Env khác | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Thứ tự các hàng | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | khớp | không cần |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×94 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 94 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Fill secrets» · 77.4×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe · SIT» · 123.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «aws_secrets_sit.json · fields: 0» · 237.4×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cỡ chữ 12.5px → 12px; chữ ClassForMe · SIT → aws_secrets_sit.json · fields: 0 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to Cl…» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Each box shows the current value in the file on the Mac. Secret fields are masked, click Show to see them. Edi…» · 1178×36 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 36; chữ Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to ClassForMe. → Each box shows the current value in the file on the Mac. Secret fields are masked, click Show to see them. Edit and save: only changed | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 043 · S Push to AWS, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | 1228×40 · đệm 8px 12px 0px 12px | 1228×38 · đệm 6px 12px 0px 12px | **LỆCH** 3: L-24 cao 40 → 38; đệm 8px 12px 0px 12px → 6px 12px 0px 12px | không có |
| Chữ Project | «Project» · 41.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project» · 41.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cách trên 15.5 → 13; cao 17 → 18 | không có |
| Nhóm nút | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 185.9×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 3: L-24 cách trên 8 → 6 | không có |
| Nút Project đang chọn | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Nút Project khác | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · đệm 0px 12px 0px 12px | khớp | không cần |
| Các Project | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu Writes go to one project at a time. | «Writes go to one project at a time.» · 198.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Writes go to one project at a time.» · 198.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Khoảng cách thanh chọn tới khối dưới | «0» | «0» | khớp | không cần |
| Thanh env | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | khớp | không cần |
| Chữ Environment | «Environment» · 73.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Environment» · 73.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Env, các nút | «SIT │ PT │ UAT │ PREPROD» | «SIT │ PT │ UAT │ PREPROD │ PROD» | cố ý lệch: C-06 giá trị SIT │ PT │ UAT │ PREPROD → SIT │ PT │ UAT │ PREPROD │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» |
| Env đang chọn | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Env khác | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Thứ tự các hàng | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | «hàng mục │ thanh chọn Project │ thanh env │ nội dung» | khớp | không cần |
| Thẻ đầu | 1204×75 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×84 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-25 cao 75 → 84 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề màn | «Push to AWS» · 91.7×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Dòng phụ cạnh tiêu đề | «ClassForMe · SIT» · 123.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | không có | **LỆCH** 4: L-25 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu trong thẻ | «Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to Cl…» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Compares the current file on the Mac with AWS and writes nothing. Push only updates existing secrets: it does …» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-25 cao 17 → 18; chữ Secrets never mix projects. Variable names repeat across projects, so fetch, fill and push always belong to ClassForMe. → Compares the current file on the Mac with AWS and writes nothing. Push only updates existing secrets: it does not create or delete any | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 044 · S Fetch, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thanh chọn Project | không có | không có | cùng không có |  |
| Thanh env | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | 1228×39 · nền #FAFAFB ¦ #22272D · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 6px 12px 6px 12px | khớp | không cần |
| Chữ Environment | «Environment» · 73.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Environment» · 73.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-24 cao 17 → 18 | không có |
| Env, các nút | «SIT │ PT │ UAT │ PREPROD» | «SIT │ PT │ UAT │ PREPROD │ PROD» | cố ý lệch: C-06 giá trị SIT │ PT │ UAT │ PREPROD → SIT │ PT │ UAT │ PREPROD │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» |
| Env đang chọn | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | «SIT» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Env khác | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | «PT» · 33.5×26 · 12.5px/500 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |
| Thứ tự các hàng | «hàng mục │ thanh env │ nội dung» | «hàng mục │ thanh env │ nội dung» | khớp | không cần |

### 045 · S Fetch, Pay Core

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Nút Project đang chọn | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · đệm 0px 12px 0px 12px | «Pay Core» · 83×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · đệm 0px 12px 0px 12px | khớp | không cần |
| Env, các nút | «DEV │ SIT │ UAT» | «DEV │ SIT │ UAT │ PROD» | cố ý lệch: C-06 giá trị DEV │ SIT │ UAT → DEV │ SIT │ UAT │ PROD | ../prd-jig-de-xuat-2026-11-20/prd.md FR-101 dòng 154: thanh env dùng chung, «PROD: thanh đỏ…» |
| Env đang chọn | «DEV» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | «DEV» · 41.2×26 · 12.5px/500 ui-monospace · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · viền 1px solid #1B1F24 ¦ 1px solid #E6E9ED · bo 6px · đệm 0px 8px 0px 8px | khớp | không cần |

### 046 · G1 Git Merge requests gộp, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thẻ | 1204×216 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×212 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-19 cao 216 → 212 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề | «Open merge requests» · 154.6×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Open merge requests» · 157.8×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-07 đậm 600 → 700; cao 19 → 21; rộng 154.6 → 157.8 | không có |
| Dòng đếm, tên Project | «ClassForMe, Pay Core» · 154.5×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «2 open · ClassForMe, Pay Core · at 10:03:19» · 319×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe, Pay Core → 2 open · ClassForMe, Pay Core · at 10:03:19 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Refresh | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc Project | 227.6×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 227.6×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | khớp | không cần |
| Thanh lọc, các mục | «All │ ClassForMe │ Pay Core» | «All │ ClassForMe │ Pay Core» | khớp | không cần |
| Thanh lọc, mục chọn | «All» · 41.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «All» · 41.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc, mục khác | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Cột của bảng | «☐ │ Project │ Merge request │ Updated» | «☐ │ Project │ Repo │ Title │ Author │ Pipeline │ Approvals │ ☐» | **LỆCH** 4: L-19 giá trị ☐ │ Project │ Merge request │ Updated → ☐ │ Project │ Repo │ Title │ Author │ Pipeline │ Approvals │ ☐ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Đầu cột Project | «Project» · 269.3×24.5 · 12px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | «Project» · 184.3×24.5 · 12px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 rộng 269.3 → 184.3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số hàng | «2» | «2» | khớp | không cần |
| Tên Project của các hàng | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Hàng đầu | 1178×27 | 1178×45 | **LỆCH** 4: L-19 cao 27 → 45 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô Project của hàng | 269.3×27 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | 184.3×45 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 cao 27 → 45; rộng 269.3 → 184.3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nhãn Project | «ClassForMe» · 85×17 · 12.5px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 84×18 | **LỆCH** 4: L-19 cách phải 176.3 → 92.3; cách trên 5.3 → 13.5; cao 17 → 18 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Chấm màu Project | 8×8 · nền #2457D6 · bo 50% | 8×8 · nền #2457D6 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Màu chấm của từng Project | «ClassForMe #2457D6 │ Pay Core #1A7346» | «ClassForMe #2457D6 │ Pay Core #1A7346» | khớp | không cần |
| Hàng đầu, ô Merge request | «order-svc !41 Fix login redirect» · 518.7×27 · 12.5px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | 172.3×45 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-19 cao 27 → 45; chữ order-svc !41 Fix login redirect → order-svc !41 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hàng đầu, thời gian | «updated 30 min ago» · 356×27 · 12.5px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | không có | **LỆCH** 4: L-19 có mặt có → không có | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hàng đầu, nút trong hàng | «» | «Merge │ Approve» | **LỆCH** 4: L-19 giá trị  → Merge │ Approve | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô tick của hàng | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | **LỆCH** 2: L-23 cách trên 7.5 → 16.5; aria-label Select order-svc !41 Fix login redirect in ClassForMe → Select order-svc !41 in ClassForMe | không có |
| Approve selected | «Approve selected» · 141.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | không có | **LỆCH** 2: L-21 có mặt có → không có | không có |
| Approve selected, nằm ở | «dưới bảng, trái» | «ẩn» | **LỆCH** 2: L-21 giá trị dưới bảng, trái → ẩn | không có |
| Câu Pick items from one project | không có | không có | cùng không có |  |
| Câu Pick, nằm ở | «không có» | «không có» | khớp | không cần |
| Hàng đầu [hover] | 1178×27 | 1178×45 | **LỆCH** 4: L-19 cao 27 → 45 | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 047 · G2 Git, tick hai Project

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô tick của hàng | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | **LỆCH** 2: L-23 cách trên 7.5 → 16.5; aria-label Select order-svc !41 Fix login redirect in ClassForMe → Select order-svc !41 in ClassForMe | không có |
| Approve selected | «Approve selected (2)» · 164.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Approve selected (2)» · 164.5×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | **LỆCH** 2: L-21 cách phải 1026.5 → 98; cách trên 175 → 9 | không có |
| Approve selected, nằm ở | «dưới bảng, trái» | «trên bảng, phải» | **LỆCH** 2: L-21 giá trị dưới bảng, trái → trên bảng, phải | không có |
| Câu Pick items from one project | «Pick items from one project. You ticked ClassForMe and Pay Core.» · 386×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Pick items from one project. You ticked ClassForMe and Pay Core.» · 1178×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-22 cách phải 632.6 → 13; cách trái 185.5 → 13; cách trên 182.5 → 89; cao 17 → 18; rộng 386 → 1178 | không có |
| Câu Pick, nằm ở | «cạnh nút, cách 8 px» | «khác hàng với nút, dưới 48 px» | **LỆCH** 2: L-22 giá trị cạnh nút, cách 8 px → khác hàng với nút, dưới 48 px | không có |

### 048 · G3 Git Merge requests, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm, tên Project | «ClassForMe» · 77.3×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «aeh/classforme at 10:03:19» · 192.9×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe → aeh/classforme at 10:03:19 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Thanh lọc Project | không có | không có | cùng không có |  |
| Cột của bảng | «☐ │ Merge request │ Updated» | «☐ │ Repo │ Title │ Author │ Pipeline │ Approvals │ ☐» | **LỆCH** 4: L-19 giá trị ☐ │ Merge request │ Updated → ☐ │ Repo │ Title │ Author │ Pipeline │ Approvals │ ☐ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số hàng | «1» | «1» | khớp | không cần |

### 049 · X3 Hộp Approve MR (Git)

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Hộp | 520×195 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 12px · đệm 16px | 1178×130 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-02 bo góc 12px → 8px; bóng #16202A/28% 0px 10px 32px 0px → none (tối #000000/60% 0px 10px 32px 0px → none); cao 195 → 130; đệm 16px → 8px 12px 8px 12px; rộng 520 → 1178 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, kiểu | «hộp nổi giữa cửa sổ, nền mờ #000000/40%» | «trong trang, ngay trong thẻ» | **LỆCH** 4: L-02 giá trị hộp nổi giữa cửa sổ, nền mờ rgba(0, 0, 0, 0.4) → trong trang, ngay trong thẻ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, tiêu đề | «Approve in Pay Core» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | cố ý lệch: C-03 có mặt có → không có | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng đầu của hộp | «Approve in Pay Core» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Project: Pay Core» · 1152×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | cố ý lệch: C-03 cỡ chữ 15px → 12.5px; đậm 600 → 400; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); chữ Approve in Pay Core → Project: Pay Core | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng Project | «Project: Pay Core» · 486×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project: Pay Core» · 1152×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: C-03 cách phải 17 → 13; cách trái 17 → 13; cách trên 71 → 9 · L-03 cao 17 → 18; rộng 486 → 1152 | hop-dong.md §9 dòng 72 · không có |
| Nhãn Project trong hộp | «Pay Core» · 486×19 · 14px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 66.5×18 | **LỆCH** 2: L-03 cỡ chữ 14px → 12.5px; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); rộng 486 → 66.5 | không có |
| Chấm Project trong hộp | 8×8 · nền #1A7346 · bo 50% | 8×8 · nền #1A7346 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Các dòng của hộp | «Approve in Pay Core │ Pay Core │ Project: Pay Core │ ledger !7 Round to cents │ Your code or Touch ID is asked next. │ Cancel Continue» | «Project: Pay Core │ Approve ledger !7, commit a1a1a1a1: Round to cents. GitLab records this under your account. Approving does not merge. │ Confirmation code Approve 1 MR Cancel │ » | **LỆCH** 4: L-02 giá trị Approve in Pay Core │ Pay Core │ Project: Pay Core │ ledger !7 Round to cents │ Your code or Touch ID is asked next. │ Cancel Continue → Project: Pay Core │ Approve ledger !7, commit a1a1a1a1: Round to cents. GitLab records this under your account. App | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Các nút | «Cancel │ Continue» | «Approve 1 MR │ Cancel» | **LỆCH** 4: L-02 giá trị Cancel │ Continue → Approve 1 MR │ Cancel | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút chính | «Continue» · 85.6×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Approve 1 MR» · 116.6×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 chữ Continue → Approve 1 MR | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 vòng focus 2px solid #2457D6 -1px → 0 (tối 2px solid #6D96F2 -1px → 0) | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Con trỏ lúc mở | «Cancel» | «ô Confirmation code» | **LỆCH** 4: L-02 giá trị Cancel → ô Confirmation code | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 050 · A1 Argo gộp, CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thẻ | 1204×285 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 1204×305 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-26 cách trên 46 → 104; cao 285 → 305 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Tiêu đề | «Argo apps» · 73.3×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Argo apps» · 74.8×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-07 đậm 600 → 700; cao 19 → 21; rộng 73.3 → 74.8 | không có |
| Dòng đếm, tên Project | «ClassForMe, Pay Core» · 154.5×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «18 healthy, 0 degraded, 2 out of sync · ClassForMe, Pay Core · at 10:03:44» · 548.9×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe, Pay Core → 18 healthy, 0 degraded, 2 out of sync · ClassForMe, Pay Core · at 10:03:44 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Refresh | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc Project | 227.6×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | 227.6×32 · nền #FFFFFF ¦ #1E2227 · bo 6px | **LỆCH** 2: L-20 cách phải 963.4 → 784.3; cách trái 13 → 192.1 | không có |
| Thanh lọc, các mục | «All │ ClassForMe │ Pay Core» | «All │ ClassForMe │ Pay Core» | khớp | không cần |
| Thanh lọc, mục chọn | «All» · 41.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «All» · 41.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Thanh lọc, mục khác | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | «ClassForMe» · 102.8×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 1px solid #E1E4E8 / 0 / 0 ¦ 0 / 1px solid #2E343B / 0 / 0 · đệm 0px 12px 0px 12px | khớp | không cần |
| Cột của bảng | «Project │ Repo │ DEV │ SIT │ PT │ UAT │ PREPROD» | «Project │ Repo │ DEV │ SIT │ PT │ UAT │ PREPROD» | khớp | không cần |
| Đầu cột Project | «Project» · 179.7×24.5 · 12px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | «Project» · 109.3×24.5 · 12px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-26 rộng 179.7 → 109.3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Số hàng | «5» | «5» | khớp | không cần |
| Tên Project của các hàng | «ClassForMe │ ClassForMe │ ClassForMe │ Pay Core │ Pay Core» | «ClassForMe │ ClassForMe │ ClassForMe │ Pay Core │ Pay Core» | khớp | không cần |
| Hàng đầu | 1178×41 | 1178×33 | **LỆCH** 4: L-26 cao 41 → 33 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Ô Project của hàng | 179.7×41 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | 109.3×33 · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-26 cao 41 → 33; rộng 179.7 → 109.3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nhãn Project | «ClassForMe» · 85×17 · 12.5px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 89.3×15 | **LỆCH** 4: L-26 cách phải 86.7 → 12; cách trên 12.3 → 9.3; phông system-ui → ui-monospace; cao 17 → 15; rộng 85 → 89.3 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Chấm màu Project | 8×8 · nền #2457D6 · bo 50% | 8×8 · nền #2457D6 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Màu chấm của từng Project | «ClassForMe #2457D6 │ ClassForMe #2457D6 │ ClassForMe #2457D6 │ Pay Core #1A7346 │ Pay Core #1A7346» | «ClassForMe #2457D6 │ ClassForMe #2457D6 │ ClassForMe #2457D6 │ Pay Core #1A7346 │ Pay Core #1A7346» | khớp | không cần |
| Ô Healthy | «Healthy» · 63.9×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | «Healthy» · 63.9×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Ô OutOfSync | «OutOfSync» · 78.8×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | «OutOfSync» · 78.8×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Ô UAT OutOfSync, nội dung | «OutOfSync │ Sync…» | «Healthy │ OutOfSync │ v1.3.0 │ Sync…» | **LỆCH** 4: L-26 giá trị OutOfSync │ Sync… → Healthy │ OutOfSync │ v1.3.0 │ Sync… | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Sync… | «Sync…» · 70.5×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Sync…» · 54.2×24 · 12.5px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 6px 0px 6px | **LỆCH** 2: L-27 cỡ chữ 14px → 12.5px; cao 32 → 24; đệm 0px 12px 0px 12px → 0px 6px 0px 6px; rộng 70.5 → 54.2 | không có |
| Sync… của app đã Synced | không có | «Sync…» · 54.2×24 · 12.5px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 6px 0px 6px · mờ 0 | **LỆCH** 2: L-27 có mặt không có → có | không có |
| Ô env Project không có | «—» · 142.3×41 · 12.5px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | «—» · 181.6×33 · 12.5px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · viền 0 / 0 / 1px solid #E1E4E8 / 0 ¦ 0 / 0 / 1px solid #2E343B / 0 · đệm 4px 8px 4px 8px | **LỆCH** 4: L-26 cao 41 → 33; rộng 142.3 → 181.6 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu khi rê vào ô đó | «ClassForMe has no DEV» | «ClassForMe has no DEV» | khớp | không cần |
| Thẻ trên trang | «Argo apps» | «Argo CD nonprod │ Argo apps» | **LỆCH** 4: L-26 giá trị Argo apps → Argo CD nonprod │ Argo apps | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Sync… [hover] | «Sync…» · 70.5×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Sync…» · 54.2×24 · 12.5px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 6px 0px 6px | **LỆCH** 2: L-27 cỡ chữ 14px → 12.5px; cao 32 → 24; đệm 0px 12px 0px 12px → 0px 6px 0px 6px; rộng 70.5 → 54.2 | không có |
| Sync… [focus] | «Sync…» · 70.5×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Sync…» · 54.2×24 · 12.5px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 6px 0px 6px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 2: L-27 cỡ chữ 14px → 12.5px; cao 32 → 24; đệm 0px 12px 0px 12px → 0px 6px 0px 6px; rộng 70.5 → 54.2 | không có |

### 051 · A2 Argo, CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm, tên Project | «ClassForMe» · 77.3×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «12 healthy, 0 degraded, 1 out of sync, at 10:03:44» · 370.9×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe → 12 healthy, 0 degraded, 1 out of sync, at 10:03:44 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Thanh lọc Project | không có | không có | cùng không có |  |
| Cột của bảng | «Repo │ SIT │ PT │ UAT │ PREPROD» | «Repo │ SIT │ PT │ UAT │ PREPROD» | khớp | không cần |
| Số hàng | «3» | «3» | khớp | không cần |
| Ô Healthy | «Healthy» · 63.9×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | «Healthy» · 63.9×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Ô OutOfSync | «OutOfSync» · 78.8×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | «OutOfSync» · 78.8×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |

### 052 · A3 Argo, All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng đếm, tên Project | «ClassForMe, Pay Core, Tooling» · 224.1×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «20 healthy, 0 degraded, 3 out of sync · ClassForMe, Pay Core, Tooling · at 10:03:44» · 615.7×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ ClassForMe, Pay Core, Tooling → 20 healthy, 0 degraded, 3 out of sync · ClassForMe, Pay Core, Tooling · at 10:03:44 · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Thanh lọc, các mục | «All │ ClassForMe │ Pay Core │ Tooling» | «All │ ClassForMe │ Pay Core │ Tooling» | khớp | không cần |
| Cột của bảng | «Project │ Repo │ DEV │ SIT │ PT │ UAT │ PREPROD» | «Project │ Repo │ DEV │ SIT │ PT │ UAT │ PREPROD» | khớp | không cần |
| Số hàng | «6» | «6» | khớp | không cần |
| Tên Project của các hàng | «ClassForMe │ ClassForMe │ ClassForMe │ Pay Core │ Pay Core │ Tooling» | «ClassForMe │ ClassForMe │ ClassForMe │ Pay Core │ Pay Core │ Tooling» | khớp | không cần |

### 053 · X4 Hộp Sync (Argo)

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Hộp | 520×170 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 12px · đệm 16px | 1178×222.1 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-02 bo góc 12px → 8px; bóng #16202A/28% 0px 10px 32px 0px → none (tối #000000/60% 0px 10px 32px 0px → none); cao 170 → 222.1; đệm 16px → 8px 12px 8px 12px; rộng 520 → 1178 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, kiểu | «hộp nổi giữa cửa sổ, nền mờ #000000/40%» | «trong trang, ngay trong thẻ» | **LỆCH** 4: L-02 giá trị hộp nổi giữa cửa sổ, nền mờ rgba(0, 0, 0, 0.4) → trong trang, ngay trong thẻ | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, tiêu đề | «Sync order-svc on UAT» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | không có | cố ý lệch: C-03 có mặt có → không có | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng đầu của hộp | «Sync order-svc on UAT» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Project: ClassForMe» · 1152×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | cố ý lệch: C-03 cỡ chữ 15px → 12.5px; đậm 600 → 400; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); chữ Sync order-svc on UAT → Project: ClassForMe | hop-dong.md §9 dòng 72: «Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.»; prd.md FR-136 dòng 90 |
| Dòng Project | «Project: ClassForMe · UAT» · 486×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Project: ClassForMe» · 1152×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: C-03 cách trên 71 → 9 · L-03 cao 17 → 18; chữ Project: ClassForMe · UAT → Project: ClassForMe | hop-dong.md §9 dòng 72 · không có |
| Nhãn Project trong hộp | «ClassForMe» · 486×19 · 14px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | 84×18 | **LỆCH** 2: L-03 cỡ chữ 14px → 12.5px; cao 19 → 18; màu chữ #1B1F24 → #5A6470 (tối #E6E9ED → #A3ACB7); rộng 486 → 84 | không có |
| Chấm Project trong hộp | 8×8 · nền #2457D6 · bo 50% | 8×8 · nền #2457D6 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 50% | **LỆCH** 3: L-04 bóng #A3ACB7 0px 0px 0px 1.5px → none; viền 0 → 1px solid #C9CED4 (tối 0 → 1px solid #434B54) | không có |
| Các dòng của hộp | «Sync order-svc on UAT │ ClassForMe │ Project: ClassForMe · UAT │ Type the environment and confirm with your code next. │ Cancel Continue» | «Project: ClassForMe │ Sync uat-order-svc on UAT: 1 resource differs from Git. Jig cannot undo a sync. │ Git revision aaaaaaaa (main): Bump order-svc — Lan │ Deployment/order-svc in uat │ Type UAT to confirm Confirmation » | **LỆCH** 4: L-02 giá trị Sync order-svc on UAT │ ClassForMe │ Project: ClassForMe · UAT │ Type the environment and confirm with your code next. │ Cancel Continue → Project: ClassForMe │ Sync uat-order-svc on UAT: 1 resource differs from Git. Jig cannot undo a sync. │ Git revis | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Các nút | «Cancel │ Continue» | «Sync 1 app on UAT │ Cancel» | **LỆCH** 4: L-02 giá trị Cancel │ Continue → Sync 1 app on UAT │ Cancel | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút chính | «Continue» · 85.6×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Sync 1 app on UAT» · 148.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | **LỆCH** 4: L-02 khoá 0 → 1; độ mờ 1 → 0.45; chữ Continue → Sync 1 app on UAT; con trỏ pointer → not-allowed | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Nút Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 4: L-02 vòng focus 2px solid #2457D6 -1px → 0 (tối 2px solid #6D96F2 -1px → 0) | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Con trỏ lúc mở | «Cancel» | «ô Type UAT to confirm» | **LỆCH** 4: L-02 giá trị Cancel → ô Type UAT to confirm | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 054 · U1 Danh sách, đang ở CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Thẻ | 1204×273 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 656×396 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 2: L-28 cao 273 → 396; rộng 1204 → 656 | không có |
| Tiêu đề Workspaces | «Workspaces» · 87.9×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Workspaces» · 89.8×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-28 cách phải 1103.1 → 553.2; đậm 600 → 700; cao 19 → 21; rộng 87.9 → 89.8 | không có |
| New workspace | «New workspace» · 130.4×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «New workspace» · 130.4×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-28 cách trái 1060.6 → 512.6; vòng focus 0 → 2px solid #2457D6 -1px (tối 0 → 2px solid #6D96F2 -1px) | không có |
| Câu giải thích | «A workspace shows only the projects and tools you pick. It does not change your permissions. SSH and connectio…» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «A workspace shows only the projects and tools you pick. It does not change your permissions. SSH and connectio…» · 470.2×36 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-28 cao 17 → 36; rộng 1178 → 470.2 | không có |
| Các hàng | «∗ All projects ClassForMe, Pay Core, Tooling Use Built in │ CF CFM ClassForMe in use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core Use Edit Delete │ OT Old team Use Edit Delete» | «∗ All projects ClassForMe, Pay Core, Tooling All tools Use Built in │ CF CFM ClassForMe Waiting, Jenkins, Git, Argo, Secrets, SSH in use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core All tools Use Edit Delete │ OT Ol» | **LỆCH** 2: L-34 giá trị ∗ All projects ClassForMe, Pay Core, Tooling Use Built in │ CF CFM ClassForMe in use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core Use Edit Delete │ OT Old team Use Edit Delete → ∗ All projects ClassForMe, Pay Core, Tooling All tools Use Built in │ | không có |
| Hàng All projects | 1178×46 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | 630×70 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-28 cao 46 → 70; rộng 1178 → 630 | không có |
| Hàng All projects, các phần | «∗ │ All projects ClassForMe, Pay Core, Tooling │ Use │ Built in» | «∗ │ All projects │ ClassForMe, Pay Core, Tooling │ All tools │ Use │ Built in» | **LỆCH** 2: L-34 giá trị ∗ │ All projects ClassForMe, Pay Core, Tooling │ Use │ Built in → ∗ │ All projects │ ClassForMe, Pay Core, Tooling │ All tools │ Use │ Built in | không có |
| Hàng CFM | 1178×46 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | 630×70 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-28 cách trên 122 → 165; cao 46 → 70; rộng 1178 → 630 | không có |
| Ô màu CFM | «CF» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #2457D6 · bo 6px | «CF» · 28×28 · 12px/700 system-ui · chữ #FFFFFF · nền #2457D6 · viền 1px solid — · bo 6px | **LỆCH** 2: L-28 cách phải 1141 → 593; cách trên 9 → 21 | không có |
| Tên workspace | «CFM» · 31×17 · 14px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | «CFM» · 379.1×20 · 14px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-28 cao 17 → 20; rộng 31 → 379.1 | không có |
| Tên Project của workspace | «ClassForMe» · 72.4×15 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «ClassForMe» · 379.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-28 cao 15 → 18; rộng 72.4 → 379.1 | không có |
| Công cụ của workspace | không vẽ | «Waiting, Jenkins, Git, Argo, Secrets, SSH» · 379.1×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | prototype không vẽ |  |
| Nhãn in use | «in use» · 56.5×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | «in use» · 56.5×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Use | «Use» · 51.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Use» · 51.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Edit | «Edit» · 51.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Edit» · 51.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-28 cách phải 85.8 → 83.8; cách trên 7 → 19 | không có |
| Delete | «Delete» · 68.8×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «Delete» · 68.8×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Built in | «Built in» · 39.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Built in» · 39.9×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-28 cao 17 → 18 | không có |
| Khoảng cách các nút | «8» | «6» | **LỆCH** 2: L-28 giá trị 8 → 6 | không có |
| Khoảng cách hai hàng | «2» | «2» | khớp | không cần |
| Hàng không Project, chữ | «trống» | «No projects» | cố ý lệch: C-04 giá trị trống → No projects | prd.md FR-129 dòng 45 |
| Hàng không Project, nút Use | «Use» · 51.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Use» · 51.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | cố ý lệch: C-04 khoá 0 → 1; độ mờ 1 → 0.45; con trỏ pointer → not-allowed | prd.md FR-129 dòng 45 |
| Hàng CFM [hover] | 1178×46 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | 630×70 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-28 cách trên 122 → 165; cao 46 → 70; rộng 1178 → 630 | không có |
| New workspace [hover] | «New workspace» · 130.4×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «New workspace» · 130.4×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-28 cách trái 1060.6 → 512.6 | không có |
| Use [hover] | «Use» · 51.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Use» · 51.7×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Edit [hover] | «Edit» · 51.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Edit» · 51.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-28 cách phải 85.8 → 83.8; cách trên 7 → 19 | không có |
| Edit [focus] | «Edit» · 51.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Edit» · 51.6×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 2: L-28 cách phải 85.8 → 83.8; cách trên 7 → 19 | không có |
| Delete [hover] | «Delete» · 68.8×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «Delete» · 68.8×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 055 · U2 Danh sách, đang ở All projects

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Các hàng | «∗ All projects ClassForMe, Pay Core, Tooling in use Built in │ CF CFM ClassForMe Use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core Use Edit Delete │ OT Old team Use Edit Delete» | «∗ All projects ClassForMe, Pay Core, Tooling All tools in use Built in │ CF CFM ClassForMe Waiting, Jenkins, Git, Argo, Secrets, SSH Use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core All tools Use Edit Delete │ OT Ol» | **LỆCH** 2: L-34 giá trị ∗ All projects ClassForMe, Pay Core, Tooling in use Built in │ CF CFM ClassForMe Use Edit Delete │ CP CFM and Pay ClassForMe, Pay Core Use Edit Delete │ OT Old team Use Edit Delete → ∗ All projects ClassForMe, Pay Core, Tooling All tools in use Built i | không có |
| Hàng All projects | 1178×42 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | 630×70 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-28 cao 42 → 70; rộng 1178 → 630 | không có |
| Hàng All projects, các phần | «∗ │ All projects ClassForMe, Pay Core, Tooling │ in use │ Built in» | «∗ │ All projects │ ClassForMe, Pay Core, Tooling │ All tools │ in use │ Built in» | **LỆCH** 2: L-34 giá trị ∗ │ All projects ClassForMe, Pay Core, Tooling │ in use │ Built in → ∗ │ All projects │ ClassForMe, Pay Core, Tooling │ All tools │ in use │ Built in | không có |
| Hàng CFM | 1178×46 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | 630×70 · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-28 cách trên 118 → 165; cao 46 → 70; rộng 1178 → 630 | không có |

### 056 · U3 Hỏi xoá workspace đang dùng

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Hộp | 520×118 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 12px · đệm 16px | 630×104 · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 4: L-02 bo góc 12px → 8px; bóng #16202A/28% 0px 10px 32px 0px → none (tối #000000/60% 0px 10px 32px 0px → none); cao 118 → 104; đệm 16px → 8px 12px 8px 12px; rộng 520 → 630 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Hộp, kiểu | «hộp nổi giữa cửa sổ, nền mờ» | «trong trang, ngay dưới hàng» | **LỆCH** 4: L-02 giá trị hộp nổi giữa cửa sổ, nền mờ → trong trang, ngay dưới hàng | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu hỏi | «Delete workspace CFM?» · 486×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Delete workspace CFM?» · 604×20 · 14px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 4: L-02 cỡ chữ 15px → 14px; đậm 600 → 700; cao 19 → 20; rộng 486 → 604 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Câu giải thích | «Projects, secrets and builds are not deleted. Jig goes back to All projects.» · 486×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Projects, secrets and builds are not deleted. Jig goes back to All projects.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-02 cao 17 → 18; rộng 486 → 470.2 | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Các nút | «Cancel │ Delete workspace» | «Cancel │ Delete workspace» | khớp | không cần |
| Delete workspace | «Delete workspace» · 143.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #1A0A08 · nền #B42318 ¦ #F2766B · viền 1px solid #B42318 ¦ 1px solid #F2766B · bo 6px · đệm 0px 12px 0px 12px | «Delete workspace» · 143.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #1A0A08 · nền #B42318 ¦ #F2766B · viền 1px solid #B42318 ¦ 1px solid #F2766B · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Vị trí hai nút | «phải» | «trái» | **LỆCH** 4: L-02 giá trị phải → trái | không có (nội dung 1.17, prototype vẽ rút gọn) |
| Con trỏ lúc mở | «Cancel» | «Cancel» | khớp | không cần |
| Delete workspace [hover] | «Delete workspace» · 143.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #1A0A08 · nền #B42318 ¦ #F2766B · viền 1px solid #B42318 ¦ 1px solid #F2766B · bo 6px · đệm 0px 12px 0px 12px | «Delete workspace» · 143.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #1A0A08 · nền #B42318 ¦ #F2766B · viền 1px solid #B42318 ¦ 1px solid #F2766B · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 057 · U4 Hỏi xoá workspace không dùng

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu giải thích | «Projects, secrets and builds are not deleted.» · 486×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Projects, secrets and builds are not deleted.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 4: L-02 cao 17 → 18; rộng 486 → 470.2 | không có (nội dung 1.17, prototype vẽ rút gọn) |

### 058 · U5 Form tạo mới

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Tiêu đề form | «New workspace» · 1178×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «New workspace» · 630×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-29 đậm 600 → 700; cao 19 → 21; rộng 1178 → 630 | không có |
| Lưới nhãn và ô | 1178×178 | 630×188 | **LỆCH** 2: L-29 cao 178 → 188; rộng 1178 → 630 | không có |
| Nhãn Name | «Name» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «Name» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cách phải 1041 → 523; cách trên 36 → 38; cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Nhãn Color | «Color» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «Color» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cách phải 1041 → 523; cách trên 76 → 78; cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Nhãn Projects | «Projects» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «Projects» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cách phải 1041 → 523; cách trên 112 → 114; cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Nhãn Tools to show | «Tools to show» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «Tools to show» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cách phải 1041 → 523; cách trên 186 → 198; cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Ô tên | «⟨e.g. CFM⟩» · 1016×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | «⟨e.g. CFM⟩» · 498×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-29 cách trái 175 → 145; cách trên 36 → 38; rộng 1016 → 498 | không có |
| Màu, số ô và tên | «Blue │ Green │ Brown │ Violet │ Teal │ Pink │ Gray» | «Blue │ Green │ Brown │ Violet │ Teal │ Pink │ Gray» | khớp | không cần |
| Màu đang chọn | 28×28 · nền #1A7346 · bo 6px · đệm 2px 6px 3px 6px | 28×28 · nền #1A7346 · viền 1px solid — · bo 6px | **LỆCH** 3: L-29 đệm 2px 6px 3px 6px → 0px | không có |
| Màu khác | 28×28 · nền #2457D6 · bo 6px · đệm 2px 6px 3px 6px | 28×28 · nền #2457D6 · viền 1px solid — · bo 6px | **LỆCH** 3: L-29 đệm 2px 6px 3px 6px → 0px | không có |
| Màu, khoảng cách | 1016×28 | 498×28 | **LỆCH** 2: L-29 rộng 1016 → 498 | không có |
| Màu, bảy mã màu | «#2457D6 │ #1A7346 │ #8A5300 │ #6D3FC4 │ #0E6B7A │ #A8326B │ #56606B» | «#2457D6 │ #1A7346 │ #8A5300 │ #6D3FC4 │ #0E6B7A │ #A8326B │ #56606B» | khớp | không cần |
| Tick Project, các mục | «ClassForMe │ Pay Core │ Tooling» | «ClassForMe │ Pay Core │ Tooling» | khớp | không cần |
| Tick Project, một mục | «ClassForMe» · 98.2×28 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | «ClassForMe» · 94.2×28 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 3: L-29 rộng 98.2 → 94.2 | không có |
| Tick Project, ô tick | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | **LỆCH** 3: L-29 cách phải 84.2 → 82.2; cách trái 2 → 0 | không có |
| Khối tick Project | 1016×28 | 498×28 | **LỆCH** 2: L-29 rộng 1016 → 498 | không có |
| Add a project… | «Add a project…» · 114×32 · 14px/500 system-ui · chữ #1E4BBF ¦ #8DADF5 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 0px | «Add a project…» · 114×32 · 14px/500 system-ui · chữ #1E4BBF ¦ #8DADF5 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 0px | **LỆCH** 2: L-29 cách phải 902 → 384; cách trên 34 → 36 | không có |
| Tick Công cụ, các mục | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API» | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API» | khớp | không cần |
| Tick Công cụ, đã tick | «7» | «7» | khớp | không cần |
| Create | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | **LỆCH** 2: L-29 cách phải 1121 → 573; cách trên 222 → 234 | không có |
| Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Câu còn thiếu | «Name the workspace.» · 126.6×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Name the workspace.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cách phải 907 → 172.8; cách trái 170.4 → 13; cách trên 229.5 → 274; cao 17 → 18; rộng 126.6 → 470.2 | không có |
| Câu còn thiếu, nằm ở | «cùng hàng, sau Cancel» | «hàng riêng, dưới nút» | **LỆCH** 2: L-29 giá trị cùng hàng, sau Cancel → hàng riêng, dưới nút | không có |
| Con trỏ lúc mở | «ten» | «ten» | khớp | không cần |
| Ô tên [hover] | «⟨e.g. CFM⟩» · 1016×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #7D8590 ¦ 1px solid #6B7480 · bo 6px · đệm 0px 8px 0px 8px | «⟨e.g. CFM⟩» · 498×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #7D8590 ¦ 1px solid #6B7480 · bo 6px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-29 cách trái 175 → 145; cách trên 36 → 38; rộng 1016 → 498 | không có |
| Ô tên [focus] | «⟨e.g. CFM⟩» · 1016×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «⟨e.g. CFM⟩» · 498×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 2: L-29 cách trái 175 → 145; cách trên 36 → 38; rộng 1016 → 498 | không có |
| Màu khác [hover] | 28×28 · nền #2457D6 · bo 6px · đệm 2px 6px 3px 6px | 28×28 · nền #2457D6 · viền 1px solid — · bo 6px | **LỆCH** 3: L-29 đệm 2px 6px 3px 6px → 0px | không có |
| Màu khác [focus] | 28×28 · nền #2457D6 · bo 6px · đệm 2px 6px 3px 6px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | 28×28 · nền #2457D6 · viền 1px solid — · bo 6px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 3: L-29 đệm 2px 6px 3px 6px → 0px | không có |
| Add a project… [hover] | «Add a project…» · 114×32 · 14px/500 system-ui · chữ #1E4BBF ¦ #8DADF5 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 0px | «Add a project…» · 114×32 · 14px/500 system-ui · chữ #1E4BBF ¦ #8DADF5 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 0px | **LỆCH** 2: L-29 cách phải 902 → 384; cách trên 34 → 36 | không có |
| Add a project… [focus] | «Add a project…» · 114×32 · 14px/500 system-ui · chữ #1E4BBF ¦ #8DADF5 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 0px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «Add a project…» · 114×32 · 14px/500 system-ui · chữ #1E4BBF ¦ #8DADF5 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 0px · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 2: L-29 cách phải 902 → 384; cách trên 34 → 36 | không có |
| Tick Project, ô tick [focus] | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | «☐» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF · focus 2px solid #2457D6 -1px ¦ 2px solid #6D96F2 -1px · [focus focus-visible] | **LỆCH** 3: L-29 cách phải 84.2 → 82.2; cách trái 2 → 0 | không có |

### 059 · U6 Form, trùng tên

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu dưới form | «Another workspace has this name.» · 201.4×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Another workspace has this name.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 201.4 → 470.2 | không có |
| Nút lưu | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | khớp | không cần |

### 060 · U7 Form, thiếu Project

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu dưới form | «Pick at least one project.» · 144.6×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Pick at least one project.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 144.6 → 470.2 | không có |
| Nút lưu | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | khớp | không cần |

### 061 · U8 Form, thiếu Công cụ

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu dưới form | «Pick at least one tool.» · 125.6×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Pick at least one tool.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 125.6 → 470.2 | không có |
| Nút lưu | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | khớp | không cần |

### 062 · U9 Form đủ, một Project

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu dưới form | «Only Tooling shows, without a project row.» · 246.3×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Only Tooling shows, without a project row.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 246.3 → 470.2 | không có |
| Nút lưu | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 063 · U10 Form đủ, hai Project

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu dưới form | «Lists of 2 projects show together. Approve, sync and push stay one project at a time.» · 495×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Lists of 2 projects show together. Approve, sync and push stay one project at a time.» · 470.2×36 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 36; rộng 495 → 470.2 | không có |
| Nút lưu | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 064 · U11 Form sửa CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Tiêu đề form | «Edit workspace» · 1178×19 · 15px/600 system-ui · chữ #1B1F24 ¦ #E6E9ED | «Edit workspace» · 630×21 · 15px/700 system-ui · chữ #1B1F24 ¦ #E6E9ED | **LỆCH** 2: L-29 đậm 600 → 700; cao 19 → 21; rộng 1178 → 630 | không có |
| Ô tên | «CFM and Pay» · 1016×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | «CFM and Pay» · 498×32 · 14px/400 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-29 rộng 1016 → 498 | không có |
| Màu đang chọn | «Teal» | «Teal» | khớp | không cần |
| Project đã tick | «ClassForMe │ Pay Core» | «ClassForMe │ Pay Core» | khớp | không cần |
| Câu dưới form | «Lists of 2 projects show together. Approve, sync and push stay one project at a time.» · 495×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Lists of 2 projects show together. Approve, sync and push stay one project at a time.» · 470.2×36 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 36; rộng 495 → 470.2 | không có |
| Nút lưu | «Save» · 57.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Save» · 57.8×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 065 · U12 Add a project…, vừa mở

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Khối | 1016×83 · nền #FAFAFB ¦ #22272D · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | 498×84 · nền #FAFAFB ¦ #22272D · viền 1px solid #E1E4E8 ¦ 1px solid #2E343B · bo 8px · đệm 8px 12px 8px 12px | **LỆCH** 2: L-29 cách trên 34 → 44; cao 83 → 84; rộng 1016 → 498 | không có |
| Ô link | «⟨https://gitlab…/group/repo⟩» · 848.3×32 · 12.5px/400 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | «⟨https://gitlab…/group/repo⟩» · 330.3×32 · 12.5px/400 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-29 rộng 848.3 → 330.3 | không có |
| Câu trạng thái | «Paste a link to a GitLab repo or group.» · 990×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Paste a link to a GitLab repo or group.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 990 → 470.2 | không có |
| Find | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Cancel | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | «Cancel» · 71.4×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Con trỏ | «GitLab link» | «GitLab link» | khớp | không cần |

### 066 · U13 Add a project…, link sai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu trạng thái | «Paste a link from your GitLab, for a repo or a group.» · 990×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Paste a link from your GitLab, for a repo or a group.» · 470.2×30 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #FCF1DE ¦ #3A2D14 · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-29 bo góc 0px → 6px; cao 17 → 30; nền — → #FCF1DE (tối — → #3A2D14); đệm 0px → 6px 8px 6px 8px; rộng 990 → 470.2 | không có |
| Find | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 067 · U14 Add a project…, đang tìm

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu trạng thái | «Looking through GitLab, Jenkins and Argo. This can take a minute.» · 990×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Looking through GitLab, Jenkins and Argo. This can take a minute.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 990 → 470.2 | không có |
| Find | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | khớp | không cần |

### 068 · U15 Add a project…, tìm ra

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu trạng thái | «Found 3 repos, 2 linked to a Jenkins job by repo URL. Check each row.» · 990×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Found 3 repos, 1 linked to a Jenkins job by repo URL. Check each row.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: D-03 chữ Found 3 repos, 2 linked to a Jenkins job by repo URL. Check each row. → Found 3 repos, 1 linked to a Jenkins job by repo URL. Check each row. · L-29 cao 17 → 18 | không có |
| Find | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | «Find» · 54.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Bảng repo | 990×80 | 472×141 | **LỆCH** 2: L-29 cao 80 → 141; rộng 990 → 472 | không có |
| Bảng, đầu cột | «» | « │ Repo │ Jenkins» | **LỆCH** 2: L-31 giá trị  →  │ Repo │ Jenkins | không có |
| Bảng, các hàng | «new-api link matches │ new-web name only │ new-docs not found» | «new-api link matches SIT UAT │ new-web name only SIT UAT │ new-docs not found» | **LỆCH** 2: L-31 giá trị new-api link matches │ new-web name only │ new-docs not found → new-api link matches SIT UAT │ new-web name only SIT UAT │ new-docs not found | không có |
| Repo được tick sẵn | «☑ │ ☑ │ ☐ khoá» | «☑ │ ☑ │ ☐ khoá» | khớp | không cần |
| Nhãn link khớp | «link matches» · 101×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | «link matches» · 101×18 · 12px/400 ui-monospace · chữ #1A7346 ¦ #5CC28A · nền #E3F3EA ¦ #173226 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Nhãn chỉ khớp tên | «name only» · 78.8×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | «name only» · 78.8×18 · 12px/400 ui-monospace · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Nhãn không thấy | «not found» · 78.8×18 · 12px/400 ui-monospace · chữ #B42318 ¦ #F2766B · nền #FCE9E7 ¦ #3D1E1B · bo 999px · đệm 1px 6px 1px 6px | «not found» · 78.8×18 · 12px/400 ui-monospace · chữ #B42318 ¦ #F2766B · nền #FCE9E7 ¦ #3D1E1B · bo 999px · đệm 1px 6px 1px 6px | khớp | không cần |
| Nhãn Name | «Name» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «Name» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Ô Name | «https://gitlab.invalid/aeh/new» · 848.3×32 · 12.5px/400 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | «https://gitlab.invalid/aeh/new» · 330.3×32 · 12.5px/400 ui-monospace · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 8px 0px 8px | **LỆCH** 2: L-29 rộng 848.3 → 330.3 | không có |
| Nhãn ID | «ID» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «ID» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Ô ID | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | khớp | không cần |
| Nhãn AWS project tag | «AWS project tag» · 150×25 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | «AWS project tag» · 120×24 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · đệm 6px 0px 0px 0px | **LỆCH** 2: L-29 cỡ chữ 14px → 12.5px; cao 25 → 24; rộng 150 → 120 | không có |
| Ô AWS project tag | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | «☑» · 12×12 · 11px/400 system-ui · chữ #000000 ¦ #FFFFFF | khớp | không cần |
| Lưới ô | 990×112 | 472×112 | **LỆCH** 2: L-29 rộng 990 → 472 | không có |
| Add project | «Add project» · 102.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Add project» · 102.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |
| Câu cạnh Add project | «The project you are using now does not change. Count AWS keys later in Setup › Project.» · 520.1×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «The project you are using now does not change. Count AWS keys later in Setup › Project.» · 470.2×36 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 36; rộng 520.1 → 470.2 | không có |

### 069 · U16 Add a project…, bỏ tick hết repo

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu cạnh Add project | «Tick at least one repo that has a Jenkins job.» · 260.5×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Tick at least one repo that has a Jenkins job.» · 260.5×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-29 cao 17 → 18 | không có |
| Add project | «Add project» · 102.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | «Add project» · 102.7×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | khớp | không cần |

### 070 · Y3 PROD, viền cửa sổ

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Viền PROD | 1274×749 · viền 3px solid #B42318 ¦ 3px solid #F2766B · mờ  | 1274×794 · viền 3px solid #B42318 ¦ 3px solid #F2766B · mờ  | khác do cách đo: D-02 cao 749 → 794 | không có |
| Viền PROD, phủ tới đâu | «0px 0px 45px 0px 40» | «0px 0px 0px 0px 100» | khác do cách đo: D-02 giá trị 0px 0px 45px 0px 40 → 0px 0px 0px 0px 100 | không có |
| Thanh env PROD | không vẽ | 1228×39 · nền #B42318 ¦ #F2766B · viền 0 / 0 / 1px solid #B42318 / 0 ¦ 0 / 0 / 1px solid #F2766B / 0 · đệm 6px 12px 6px 12px | prototype không vẽ |  |
| Câu PROD | không vẽ | «You are working on PRODUCTION» · 204.4×18 · 12.5px/600 system-ui · chữ #FFFFFF ¦ #1A0A08 | prototype không vẽ |  |

### 071 · Y4 Bảng lệnh

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Lệnh workspace | không vẽ | «Switch workspace to All projects │ Switch workspace to CFM and Pay │ New workspace…» | prototype không vẽ |  |

### 072 · Y6 SSH ngoài workspace

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu SSH is outside workspaces | «SSH is outside workspaces: the same Hosts and terminals show in every workspace.» · 1178×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | không có | **LỆCH** 2: L-36 có mặt có → không có | không có |
| Hàng Project ở SSH | không có | không có | cùng không có |  |

### 073 · Y1 Dấu running, ở CFM

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dấu running trên ô | 10×10 · nền #8A5300 ¦ #E7B45A · viền 2px solid #F4F5F7 ¦ 2px solid #16191D · bo 50% | 10×10 · nền #8A5300 ¦ #E7B45A · viền 2px solid #F4F5F7 ¦ 2px solid #16191D · bo 50% | khớp | không cần |
| Ô workspace | «CF CFM» · 48×53 · bo 8px · đệm 4px 0px 4px 0px | «CF CFM» · 49×52 · bo 8px · đệm 4px 0px 4px 0px | **LỆCH** 3: C-10 aria-label Workspace CFM → Workspace CFM, running: Compare with code in ClassForMe · L-16 cao 53 → 52 | hop-dong.md §8 dòng 67 (dấu running) và prd.md FR-130 dòng 56: «tên đọc được bằng trình đọc màn hình» · không có |

### 074 · Y2 Dấu running, sang CFM and Pay, menu mở

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dấu running trên ô | 10×10 · nền #8A5300 ¦ #E7B45A · viền 2px solid #F4F5F7 ¦ 2px solid #16191D · bo 50% | 10×10 · nền #8A5300 ¦ #E7B45A · viền 2px solid #F4F5F7 ¦ 2px solid #16191D · bo 50% | khớp | không cần |
| Dấu running trong menu | không vẽ | «running» · 44.4×16 · 12.5px/400 system-ui · chữ #8A5300 ¦ #E7B45A | cố ý lệch: C-02 | hop-dong.md §8 dòng 67: «Khung vẽ dấu *running* ở ô workspace và từng mục menu» |
| Dấu running trong menu, từng mục | không vẽ | «All projects: running │ CFM: running │ CFM and Pay: running │ Old team: —» | cố ý lệch: C-02 | hop-dong.md §8 dòng 67: «Khung vẽ dấu *running* ở ô workspace và từng mục menu» |
| Đổi được ngay khi có job | «Workspace CFM and Pay» | «Workspace CFM and Pay» | khớp | không cần |

### 075 · R4 Ô và menu 90 % chu-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «44.1×46.8 (px CSS 48.99305725097656×51.99652862548828)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 51.99652862548828, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «44.1» | prototype không vẽ |  |

### 076 · R4 Ô và menu 90 % icon-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «44.1×44.1 (px CSS 48.99305725097656×48.99305725097656)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 50.000003814697266, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «44.1» | prototype không vẽ |  |

### 077 · R4 Ô và menu 90 % chu-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «44.1×46.8 (px CSS 48.99305725097656×51.99652862548828)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 1370.2257080078125, rộng 51.99652862548828, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «44.1» | prototype không vẽ |  |

### 078 · R4 Ô và menu 90 % icon-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «44.1×44.1 (px CSS 48.99305725097656×48.99305725097656)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 1372.2222900390625, rộng 50.000003814697266, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «44.1» | prototype không vẽ |  |

### 079 · R4 Ô và menu 100 % chu-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «49×52 (px CSS 49×52)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 52, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «49» | prototype không vẽ |  |

### 080 · R4 Ô và menu 100 % icon-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «49×49 (px CSS 49×49)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 50, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «49» | prototype không vẽ |  |

### 081 · R4 Ô và menu 100 % chu-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «49×52 (px CSS 49×52)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 1228, rộng 52, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «49» | prototype không vẽ |  |

### 082 · R4 Ô và menu 100 % icon-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «49×49 (px CSS 49×49)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 1230, rộng 50, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «49» | prototype không vẽ |  |

### 083 · R4 Ô và menu 110 % chu-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «53.9×57.2 (px CSS 48.99147415161133×51.9886360168457)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 51.9886360168457, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «53.9» | prototype không vẽ |  |

### 084 · R4 Ô và menu 110 % icon-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «53.9×53.9 (px CSS 48.99147415161133×48.99147415161133)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 50, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «53.9» | prototype không vẽ |  |

### 085 · R4 Ô và menu 110 % chu-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «53.9×57.2 (px CSS 48.99147415161133×51.9886360168457)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 1111.647705078125, rộng 51.9886360168457, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «53.9» | prototype không vẽ |  |

### 086 · R4 Ô và menu 110 % icon-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «53.9×53.9 (px CSS 48.99147415161133×48.99147415161133)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 1113.6363525390625, rộng 50, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «53.9» | prototype không vẽ |  |

### 087 · R4 Ô và menu 125 % chu-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «61.3×65.5 (px CSS 49×52.400001525878906)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 52, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «61.3» | prototype không vẽ |  |

### 088 · R4 Ô và menu 125 % icon-trai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «61.3×61.3 (px CSS 49×49)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 0, rộng 50, bên trái» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên phải ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «61.3» | prototype không vẽ |  |

### 089 · R4 Ô và menu 125 % chu-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «61.3×65.5 (px CSS 49×52.400001525878906)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «CFM and Pay, 49 px, cắt …» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 972, rộng 52, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «61.3» | prototype không vẽ |  |

### 090 · R4 Ô và menu 125 % icon-phai

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace, điểm thật | không vẽ | «61.3×61.3 (px CSS 49×49)» | prototype không vẽ |  |
| Tên dưới ô | không vẽ | «ẩn, đọc được bằng aria-label «Workspace CFM and Pay»» | prototype không vẽ |  |
| Thanh bên | không vẽ | «x 974, rộng 50, bên phải» | **LỆCH** 2: L-15 | không có |
| Menu, vị trí | không vẽ | «bên trái ô, cách 6 px; đỉnh lệch ô 0 px; trong cửa sổ true» | prototype không vẽ |  |
| Menu, mục thấp nhất (điểm thật) | không vẽ | «61.3» | prototype không vẽ |  |

### 091 · E1 Jenkins, Pay Core đọc lỗi

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu lỗi nêu tên Project | không vẽ | «Pay Core: Could not read builds awaiting approval, so this list may be incomplete. Cannot reach Jenkins. Check your VPN or network. Last successful read at 10:05:52. » | prototype không vẽ |  |
| Khung lỗi | không vẽ | 1178×30 · nền #FCE9E7 ¦ #3D1E1B · bo 6px · đệm 6px 8px 6px 8px | prototype không vẽ |  |
| Số hàng còn lại | không vẽ | «1» | prototype không vẽ |  |
| Tổng | không vẽ | «? waiting · ClassForMe, Pay Core · at 10:06:54 │ ClassForMe, Pay Core · at 10:05:52» | prototype không vẽ |  |

### 092 · E2 Git, Pay Core đọc lỗi

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu lỗi nêu tên Project | không vẽ | «Pay Core: Could not read merge requests. Cannot reach GitLab. Check your VPN or network. Last successful read at 10:05:52.» | prototype không vẽ |  |
| Khung lỗi | không vẽ | «Pay Core: Could not read merge requests. Cannot reach GitLab. Check your VPN or network. Last successful read …» · 1178×30 · 12.5px/400 system-ui · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 6px · đệm 6px 8px 6px 8px | prototype không vẽ |  |
| Số hàng còn lại | không vẽ | «1» | prototype không vẽ |  |
| Tổng | không vẽ | «? open · ClassForMe, Pay Core · at 10:06:59» | prototype không vẽ |  |

### 093 · E3 Argo, Pay Core đọc lỗi

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu lỗi nêu tên Project | không vẽ | «Pay Core: Argo cannot be reached. Last successful read at 10:05:52.» | prototype không vẽ |  |
| Khung lỗi | không vẽ | «Pay Core: Argo cannot be reached. Last successful read at 10:05:52.» · 1178×30 · 12.5px/400 system-ui · chữ #8A5300 ¦ #E7B45A · nền #FCF1DE ¦ #3A2D14 · bo 6px · đệm 6px 8px 6px 8px | prototype không vẽ |  |
| Số hàng còn lại | không vẽ | «3» | prototype không vẽ |  |
| Tổng | không vẽ | «? healthy, ? degraded, ? out of sync · ClassForMe, Pay Core · at 10:07:03» | prototype không vẽ |  |

### 094 · E4 Jenkins rỗng (hai Project)

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Khung rỗng | không vẽ | «Nothing is waiting for your approval in ClassForMe, Pay Core. Check again» · 1178×32 | prototype không vẽ |  |
| Nút trong khung rỗng | không vẽ | «Check again» · 107.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | prototype không vẽ |  |
| Dòng đếm | không vẽ | «0 waiting · ClassForMe, Pay Core · at 10:07:07» · 341.2×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | prototype không vẽ |  |

### 095 · E5 Git rỗng (hai Project)

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Khung rỗng | không vẽ | «No open merge requests in ClassForMe, Pay Core. Check again» · 1178×32 | prototype không vẽ |  |
| Dòng đếm | không vẽ | «0 open · ClassForMe, Pay Core · at 10:07:12» · 319×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | prototype không vẽ |  |

### 096 · E6 Jenkins đang đọc lại

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Refresh lúc đang đọc | không vẽ | «Refresh» · 77×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | prototype không vẽ |  |
| Dòng đếm lúc đang đọc | không vẽ | «0 waiting · ClassForMe, Pay Core · at 10:07:07» · 341.2×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | prototype không vẽ |  |

### 097 · W5 Waiting rỗng

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Khung rỗng | «Nothing is waiting on you in CFM.» · 1178×53 · 14px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px dashed #C9CED4 ¦ 1px dashed #434B54 · bo 8px · đệm 16px | «Nothing is waiting on you in CFM. Jenkins and GitLab were read at 10:07. New items show up here and on the Doc…» · 1178×32 | **LỆCH** 2: L-35 bo góc 8px → 0px; cách trên 49 → 75; cỡ chữ 14px → 12.5px; cao 53 → 32; đệm 16px → 0px; chữ Nothing is waiting on you in CFM. → Nothing is waiting on you in CFM. Jenkins and GitLab were read at 10:07. New items show up here and on the Dock icon. Check again; viền 1px dashed #C9CED4 → 0 (tối 1px dashed #434B54 → 0) | không có |
| Nút trong khung rỗng | không có | «Check again» · 107.3×32 · 14px/500 system-ui · chữ #1B1F24 ¦ #E6E9ED · nền #FFFFFF ¦ #1E2227 · viền 1px solid #C9CED4 ¦ 1px solid #434B54 · bo 6px · đệm 0px 12px 0px 12px | **LỆCH** 2: L-35 có mặt không có → có | không có |
| Dòng đếm | «0 waiting · ClassForMe · read at 09:00» · 293.6×15 · 12.5px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | «0 waiting, 0 yours to approve · ClassForMe · Jenkins read 10:07 · GitLab read 10:07 · every 5 min» · 719.5×15 · 12px/400 ui-monospace · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 3: L-08 chữ 0 waiting · ClassForMe · read at 09:00 → 0 waiting, 0 yours to approve · ClassForMe · Jenkins read 10:07 · GitLab read 10:07 · every 5 min · L-09 cỡ chữ 12.5px → 12px | không có (nội dung 1.17, prototype vẽ rút gọn) · không có |
| Số việc chờ trên thanh | không có | không có | cùng không có |  |

### 098 · W6 Waiting, Project trong workspace đọc lỗi

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Khung lỗi | không vẽ | 1178×48 · nền #FCE9E7 ¦ #3D1E1B · bo 6px · đệm 6px 8px 6px 8px | prototype không vẽ |  |
| Khung rỗng khi lỗi | không vẽ | «Could not read everything, so there may be items you cannot see. Retry» · 1178×32 | prototype không vẽ |  |
| Số trên thanh | không vẽ | «?» · 16×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | prototype không vẽ |  |

### 099 · W7 Waiting, Project ngoài workspace đọc lỗi

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Dòng ngoài workspace | không vẽ | «▸ Other workspaces: Tooling could not be read» · 333.4×32 · 14px/500 system-ui · chữ #5A6470 ¦ #A3ACB7 · viền 1px solid — · bo 6px · đệm 0px 12px 0px 12px | prototype không vẽ |  |
| Số trên thanh của workspace | không vẽ | «2» · 16×16 · 12px/600 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · bo 8px · đệm 0px 4px 0px 4px | prototype không vẽ |  |

### 100 · Y5 Cửa sổ riêng của CFM and Pay

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu báo khi mở | «A second window opens on CFM and Pay. It keeps its own tool, project and environment.» · 380×54 · 14px/400 system-ui · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · bo 8px · đệm 8px 12px 8px 12px | không có | cố ý lệch: C-09 có mặt có → không có | prd.md FR-137 dòng 94: «mở cửa sổ ở workspace đó, độc lập với cửa sổ kia» |
| Tên cửa sổ | không vẽ | «Jig · CFM and Pay» | prototype không vẽ |  |
| Ô workspace trong cửa sổ riêng | không vẽ | «CP CFM and Pay» · 49×52 · bo 8px · đệm 4px 0px 4px 0px | prototype không vẽ |  |
| Thứ tự Công cụ | không vẽ | «Waiting │ Jenkins │ Git │ Argo │ Secrets │ SSH │ API │ Find │ Setup» | cố ý lệch: C-01 | hop-dong.md §3 dòng 31 và prd.md FR-131 dòng 63: «Setup và Find luôn có.» |
| Hàng trên, các mục | không vẽ | «Status │ Trigger │ History» | prototype không vẽ |  |
| Khung SSH không nạp | không vẽ | «không có địa chỉ, trang about:blank» | prototype không vẽ |  |

### 101 · U17 Add a project…, đã thêm

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu báo đã thêm | «New is in Jig and ticked here. It stays in Jig even if you cancel this workspace.» · 380×54 · 14px/400 system-ui · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · bo 8px · đệm 8px 12px 8px 12px | «New is in Jig and ticked here. It stays in Jig even if you cancel this workspace.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-32 bo góc 8px → 0px; bóng #16202A/16% 0px 6px 20px 0px → none (tối #000000/50% 0px 6px 20px 0px → none); cỡ chữ 14px → 12.5px; cao 54 → 18; màu chữ #FFFFFF → #5A6470 (tối #1E2227 → #A3ACB7); nền #1B1F24 → — (tối #E6E9ED → —); đệm 8px 12px 8px 12px → 0px; rộng 380 → 470.2 | không có |
| Câu báo, nằm ở | «báo nổi góc phải dưới, tự mất sau 5,2 s» | «trong form, dưới Add a project…, ở lại» | **LỆCH** 2: L-32 giá trị báo nổi góc phải dưới, tự mất sau 5,2 s → trong form, dưới Add a project…, ở lại | không có |
| Project trong form | «☐ ClassForMe │ ☐ Pay Core │ ☐ Tooling │ ☑ New» | «☐ ClassForMe │ ☐ Pay Core │ ☐ Tooling │ ☑ New» | khớp | không cần |
| Tên đã gõ còn nguyên | «Team» | «Team» | khớp | không cần |
| Câu dưới form | «Only New shows, without a project row.» · 229.9×17 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | «Only New shows, without a project row.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | **LỆCH** 2: L-29 cao 17 → 18; rộng 229.9 → 470.2 | không có |
| Nút lưu | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | «Create» · 70×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px | khớp | không cần |

### 102 · U18 Tạo xong

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Câu báo | «Team saved.» · 104.5×35 · 14px/400 system-ui · chữ #FFFFFF ¦ #1E2227 · nền #1B1F24 ¦ #E6E9ED · bo 8px · đệm 8px 12px 8px 12px | «Team saved.» · 470.2×30 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 · nền #E3F3EA ¦ #173226 · bo 6px · đệm 6px 8px 6px 8px | **LỆCH** 2: L-32 bo góc 8px → 6px; bóng #16202A/16% 0px 6px 20px 0px → none (tối #000000/50% 0px 6px 20px 0px → none); cỡ chữ 14px → 12.5px; cao 35 → 30; màu chữ #FFFFFF → #5A6470 (tối #1E2227 → #A3ACB7); nền #1B1F24 → #E3F3EA (tối #E6E9ED → #173226); đệm 8px 12px 8px 12px → 6px 8px 6px 8px; rộng 104.5 → 470.2 | không có |
| Câu báo, nằm ở | «báo nổi góc phải dưới, tự mất sau 5,2 s» | «trong thẻ Workspaces, ở lại» | **LỆCH** 2: L-32 giá trị báo nổi góc phải dưới, tự mất sau 5,2 s → trong thẻ Workspaces, ở lại | không có |
| Hàng mới | «TE Team Tooling Use Edit Delete » | «TE Team Tooling All tools Use Edit Delete » | **LỆCH** 2: L-34 giá trị TE Team Tooling Use Edit Delete  → TE Team Tooling All tools Use Edit Delete  | không có |

### 103 · U20 Tệp workspace hỏng, đủ 20 workspace

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| New workspace khi đủ 20 | không vẽ | «New workspace» · 130.4×32 · 14px/500 system-ui · chữ #FFFFFF ¦ #0E1420 · nền #2457D6 ¦ #6D96F2 · viền 1px solid #2457D6 ¦ 1px solid #6D96F2 · bo 6px · đệm 0px 12px 0px 12px · khoá · mờ 0.45 | prototype không vẽ |  |
| Câu khi đủ 20 | không vẽ | «Jig keeps up to 20 workspaces. Delete one first.» · 470.2×18 · 12.5px/400 system-ui · chữ #5A6470 ¦ #A3ACB7 | prototype không vẽ |  |

### 104 · U19 Xoá hết workspace

| Phần tử | Prototype | App | Kết luận | Nguồn quyết định |
|---|---|---|---|---|
| Ô workspace trên thanh | không có | không có | cùng không có |  |
| Các hàng | «∗ All projects ClassForMe, Pay Core, Tooling in use Built in» | «∗ All projects ClassForMe, Pay Core, Tooling, New All tools in use Built in» | **LỆCH** 2: L-34 giá trị ∗ All projects ClassForMe, Pay Core, Tooling in use Built in → ∗ All projects ClassForMe, Pay Core, Tooling, New All tools in use Built in | không có |

## 7. Sau sửa 26/11 (W20-10)
Phương chốt: sửa L-01 và 10 lệch mức 2 nặng nhất; bốn lệch mức 4 (L-02, L-19, L-26, L-08) giữ như 1.17; còn lại nợ 1.21. Đo lại bằng `tests/e2e_doi_chieu_wk.sh` trên Mac, cùng bộ đo cho nền `a16914b` và bản sửa.

| L | LỆCH trước → sau | Commit | Còn lại |
|---|---|---|---|
| L-01 | 2 → 0 | `8aaba22` | — |
| L-17 | 20 → 1 | `8aaba22` | chữ cao 17 → 18 (line-height 1.45 của cả app, prototype 1.4): nợ 1.21 |
| L-24 | 39 → 23 | `8aaba22` | 21 dòng chữ cao 17 → 18; 2 dòng khoảng cách theo C-05/C-06 |
| L-20 | 3 → 0 | `6b9cd89` | — |
| L-21 | 13 → 8 | `6b9cd89` | chỉ «cách trên», do nội dung 1.17 phía trên bảng (L-19, L-23, giữ) |
| L-22 | 4 → 2 | `6b9cd89` | như L-21 |
| L-03 | 8 → 8 | `6b9cd89` | chữ, cỡ, màu, cao đã khớp; chỉ còn bề rộng do hộp trong trang (L-02, giữ) và C-03 |
| L-05 | khớp | `9c99ab2` | màu lưu theo Project (`du-an.json` khoá `mau`; 1.17 bỏ qua khoá lạ) |
| L-06 | khớp | `9c99ab2` | viền chấm là L-04 mức 3: nợ 1.21 |
| L-18, L-32 | khớp | `9c99ab2` | — |

Nhóm mới do L-01: L-00 «chưa xếp» 6 phần tử (Requests │ Settings của API, nội dung 1.17 prototype không vẽ, kiểu L-25), L-15 thêm 2. Chưa xếp vào `e2e_doi_chieu_luat.json`: nợ 1.21.
Chưa đo: cửa sổ app thật, viền PROD ở cửa sổ phụ, VoiceOver, lúc tải lần đầu.

## 8. Sau sửa 1.21

Lượt đo 27/11 trên Mac bằng `tests/e2e_doi_chieu_wk.sh`, cùng bộ đo cho hai bên. Trước: nền `1e04259` (prototype và app), chấm theo luật của `1e04259`. Sau: nhánh `jig-ws-ui` (app; số đo prototype của lượt cùng ngày, prototype không đổi), chấm theo luật `2681eae`. Số đo không commit: `~/projects/phuonglh/jig-phien-1.20/w121/ui/ra/` ở .203 (`base`, `src3`; mỗi lượt 556 tệp JSON).

| | Trước | Sau |
|---|---|---|
| Phần tử và trạng thái đo | 859 | 859 |
| khớp | 312 | 395 |
| LỆCH | 377 | 198 |
| cố ý lệch | 38 | 116 |
| khác do cách đo | 2 | 4 |
| prototype không vẽ | 98 | 114 |
| cùng không có | 32 | 32 |
| LỆCH mức 2 | 173 | 54 |
| LỆCH mức 3 | 84 | 5 |
| LỆCH mức 4 | 120 | 139 |

Mức 4 tăng 19 dòng vì 6 dòng L-00 và 2 dòng L-15 (hàng trên của API gộp) nay xếp vào L-25, và 11 dòng có lệch mức 2, 3 đã sửa, nay chỉ còn phần L-08, L-02.

**Chữ cao 17 → 18 (L-17, L-24).** Trước khi đổi `body` 1.45 → 1.4 (prototype dùng 1.4), đã đo mọi phần tử thấy được ở 18 màn của CFM và CFM and Pay, có cả các màn 1.17 prototype không vẽ: Status, Trigger, History, Merge requests, Tags, Argo, bảy mục Secrets, Requests, Settings của API, Setup, SSH. Kết quả: mỗi dòng chữ một hàng thấp đi 1 px (12,5 px: 18 → 17; 14 px: 20 → 19), không phần tử nào bị cắt, bề rộng không đổi. Trang dài thì ngắn lại: Setup 4 779 → 4 666 px, Requests của API ở CFM 3 231 → 3 118 px. Màn dài 800 px vẫn 800.

| L | Mức | LỆCH trước → sau | Commit | Còn lại |
|---|---|---|---|---|
| L-00 | – | 6 → 0 | `2681eae` | 6 dòng Requests │ Settings của API gộp xếp vào L-25; L-15 chỉ áp R1–R3 (R4 prototype không vẽ, 16 dòng thành «prototype không vẽ») |
| L-03 | 2 | 8 → 8 | — | không sửa: chữ, cỡ, màu, cao đã khớp, chỉ còn bề rộng do hộp trong trang (L-02, giữ) |
| L-04 | 3 | 7 → 0 | `bd3caf5` | — |
| L-06 | 2 | 2 → 0 | `bd3caf5` | — |
| L-07 | 2 | 4 → 0 | `c7f512a` | — |
| L-09 | 3 | 13 → 0 | `c7f512a` | — |
| L-11 | 3 | 1 → 0 | `bd3caf5` | — |
| L-12 | 2 | 6 → 1 | `bd3caf5` | W1 Tên việc rộng 149,9 → 602,1: hộp chữ giãn hết dòng, chữ không đổi chỗ; dời thì câu started by của 1.17 (L-10) bị đẩy sang phải |
| L-13 | 2 | 3 → 0 | `bd3caf5` | — |
| L-14 | 2 | 36 → 0 | `3fe6f88` | 36 dòng là cố ý lệch C-11 |
| L-15 | 2 | 30 → 14 | `3fe6f88` | đệm thanh bên đã khớp; 14 dòng nền --bg: hàng trên là thanh dính (sticky), cần nền đặc để nội dung cuộn qua không lộ; cùng màu nền trang nên mắt không thấy |
| L-16 | 3 | 23 → 0 | `3fe6f88` | — |
| L-17 | 2 | 1 → 0 | `3fe6f88` | — |
| L-21 | 2 | 8 → 8 | — | chỉ «cách trên», do nội dung 1.17 trên bảng (L-19, giữ) |
| L-22 | 2 | 2 → 2 | — | như L-21 |
| L-23 | 2 | 5 → 5 | — | không sửa theo đề bài (phụ thuộc L-19, giữ): ô tick xuống theo hàng cao. Phần aria-label thiếu tag hay tiêu đề MR sửa riêng được nếu Phương muốn |
| L-24 | 2 | 23 → 0 | `c7f512a` | 2 dòng khoảng cách thanh chọn ở API, Overview là cố ý lệch C-05 |
| L-27 | 2 | 4 → 0 | `1aa8803` | 1 dòng là cố ý lệch C-12 |
| L-28 | 2 | 18 → 14 | `6630d9d` | 11 dòng cao, cách trên: chữ xuống dòng trong bề rộng 680 và dòng Công cụ (C-13, C-15); Tên workspace cao 17 → 19, Tên Project 15 → 17 (ở app là khối, ở prototype là chữ nội dòng); New workspace có vòng focus ở trạng thái tĩnh |
| L-29 | 2 | 47 → 6 | `6630d9d` | 4 dòng cao 17 → 34 (câu xuống dòng trong 680); ô tick lề 2 → 0, cố ý: thêm lề làm 7 Công cụ xuống hai hàng trong 680 |
| L-31 | 2 | 2 → 0 | `2681eae` | 2 dòng là cố ý lệch C-14 |
| L-34 | 2 | 6 → 0 | `2681eae` | 6 dòng là cố ý lệch C-15 |
| L-35 | 2 | 2 → 1 | `bd3caf5` | viền, bo, đệm, cỡ chữ đã khớp; câu, cao, nút là C-16; còn cách trên 49 → 74 do câu giới thiệu 1.17 (L-10) |
| L-36 | 2 | 1 → 0 | `2681eae` | 1 dòng là cố ý lệch C-17 |

Không đụng: bốn lệch mức 4 Phương chốt giữ như 1.17 (L-02 35 → 35, L-19 30 → 30, L-26 8 → 8, L-08 13 → 13). L-10 (15) và L-25 (32 → 40) là mức 4 ngoài phạm vi 1.21.

**Cố ý lệch, Phương chốt 27/11** (trả lời câu hỏi của agent ui: «Đồng ý cả 7»):

| Mã | L | Câu trích | Dòng |
|---|---|---|---|
| C-11 | L-14 | «L-14: giữ chữ phím ⌘⇧A, cao 28 → 32.» | 36 |
| C-12 | L-27 | «L-27: nút Sync… theo prototype (cao 32, chữ 14, hàng Synced chỉ hiện nút khi rê chuột), chỉ ở màn gộp; bảng Argo 1.17 (L-26) giữ nguyên.» | 1 |
| C-13 | L-28 | «L-28: Setup giữ rộng 680.» | 48 |
| C-14 | L-31 | «L-31: giữ đầu cột Repo, Jenkins.» | 2 |
| C-15 | L-34 | «L-34: giữ dòng Công cụ.» | 6 |
| C-16 | L-35 | «L-35: giữ câu dài và nút Check again, chỉ thêm viền nét đứt.» | 2 |
| C-17 | L-36 | «L-36: không thêm câu «SSH is outside workspaces…».» | 1 |

Mỗi luật C- chỉ nhận thuộc tính do quyết định đó sinh ra (khoá `tt` ở `tests/e2e_doi_chieu_luat.json`); phần khác của cùng phần tử vẫn là LỆCH.

Test: `node --test tests/*.test.cjs` 1 005/1 005; e2e trên Mac: `e2e_ws_wk` có `CAY_117` 117/117 XANH, `e2e_gop_wk` 62/62 XANH, `e2e_cho_wk` XANH; `shield.py check` rc=0.
Chưa chạy: `e2e_cai_dat` (cần `build/Jig.app` và cổng 8398 dùng chung). Chưa đo như §5: cửa sổ app thật, viền PROD ở cửa sổ phụ, VoiceOver, lúc tải lần đầu.

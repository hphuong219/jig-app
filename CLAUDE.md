<!-- chu.py:bat-dau — sinh từ .shield/chu.toml, đừng sửa tay -->
## Ai làm phần nào trong Jig (cfm-devops-console)
Việc chạm một màn thì **giao ngay** cho chủ màn đó. Gọi Agent tool với `subagent_type` là đúng tên trong bảng dưới.

### Hai bước, có cổng duyệt ở giữa
1. **XÉT.** Gọi chủ màn, đề bài gồm hai thứ:
   - dòng `Kiểu: XÉT — chỉ chẩn đoán, KHÔNG sửa mã`;
   - nguyên lời người dùng.

   Chủ báo lại nguyên nhân (`tệp:dòng`), AC đề xuất kèm falsifier, cỡ, và việc có chạm lõi, chủ khác hay stack không.
2. **Dừng, hỏi người dùng.** Đưa người dùng mấy dòng: nguyên nhân, AC, cỡ, rồi hỏi có làm không. **Chưa được gật thì không gọi bước LÀM**, kể cả khi lời ban đầu có chữ «sửa đi».
3. **LÀM.** Người dùng gật thì gọi **một phiên mới** của đúng chủ đó, đề bài gồm:
   - dòng `Kiểu: LÀM MỘT AC`;
   - AC đã được gật;
   - `tệp:dòng` lấy từ báo cáo XÉT.
4. **KIỂM.** Chủ màn làm xong thì gọi **một phiên mới** của `jig-svc-qc`, đề bài có dòng `Kiểu: LÀM — KIỂM AC-n` cùng AC và bàn giao của chủ màn. Chủ màn không viết, không chạy test; QC báo ĐẠT hay KHÔNG ĐẠT.

Nếu chủ báo việc chạm lõi, chạm chủ khác, cần đổi stack, hoặc cỡ lớn hơn S: không làm ở phiên này. Đề nghị người dùng chạy `claude --agent jig-lead` để đi đường đầy đủ PRD → Plan → Stack.

### Luật chung
- **Không tự đọc mã để chẩn đoán trước khi giao.** Chủ màn tự dò, và nó có trí nhớ của màn mà phiên này không có.
- Không dùng `general-purpose`, `Explore` hay `Plan` cho việc nằm trong một màn.
- Không chắc thuộc màn nào thì gọi các chủ có thể liên quan, ở kiểu XÉT.

| Agent | Màn | Người dùng hay nói |
|---|---|---|
| `jig-svc-loi` | Lõi cầu và app Mac | cầu không chạy hay không lên, app Jig không mở, dựng app, cài đặt, phát hành, cập nhật tự động (Sparkle), CSP, cổng cầu |
| `jig-svc-vo` | Khung app: thanh điều hướng, Project, Workspace | thanh điều hướng, chuyển Project, Workspace, chỉ báo Connections, nhật ký thao tác, giao diện và thành phần dùng chung giữa các màn |
| `jig-svc-setup` | Setup | màn Setup, token, Keychain, mã xác nhận, Touch ID, vai Developer/Release approver/DevOps, PROD access, trạng thái sẵn sàng PROD, công cụ AWS, SSO AWS |
| `jig-svc-cho` | Waiting on me | Waiting on me, việc đang chờ mình duyệt |
| `jig-svc-jenkins` | Jenkins | Jenkins, trigger build, bảng Status, gate, duyệt build, kế hoạch và chạy lô, tag |
| `jig-svc-git` | Git | màn Git, Merge Request, MR, duyệt MR, gộp MR |
| `jig-svc-argo` | Argo | Argo CD, đăng nhập Argo, danh sách app, Sync |
| `jig-svc-secret` | Secrets | Secrets, Secrets Manager, fetch hay đẩy secret, env thiếu, đối chiếu env với mã, ma trận env, Compare with code, jig check |
| `jig-svc-api` | API | màn API, gọi thử endpoint, Postman, request lưu sẵn, chạy theo luồng |
| `jig-svc-ssh` | SSH | SSH, terminal, tab, tmux, máy Host, gõ tiếng Việt hay Telex trong terminal, trình xem tệp, cây thư mục, cổng chuyển tiếp, cửa sổ tách, lệnh lưu |
| `jig-svc-qc` | QC: test, bằng chứng và shield check | test, falsifier, bằng chứng, shield check, make check, test chậm hay chập chờn, cần test gì, chạy test nào, bản đồ test |

Bảng này sinh từ `.shield/chu.toml` bằng `python3 ../shield/chu.py sinh --goc .`.
<!-- chu.py:het -->

## Cách làm từ bản sau 2.4.7 (viết tay — ngoài khối chu.py sinh)
Authority duyệt 23/12/2026, sau retro 2.4.5 → 2.4.7. Mục này **thắng** mọi chỗ còn ghi khác, gồm câu «chủ màn không chạy test» trong khối trên, trong `.claude/agents/jig/*.md` và trong trí nhớ agent. Lead chép phần liên quan vào mỗi lời giao.

### 0. BA làm rõ yêu cầu trước (`jig-svc-ba`, từ 23/12/2026)
| Agent | Vai | Người dùng hay nói |
|---|---|---|
| `jig-svc-ba` | Senior BA: tìm nhu cầu thật, làm rõ yêu cầu, giữ phạm vi, xếp nhu cầu người dùng, hỏi lại sau khi ra bản | tính năng mới, muốn đổi, «đang chậm», «khó dùng», «chưa ổn», «thêm … đi» |

- **Trước khi gọi chủ màn:** gọi BA, đề bài có dòng `Kiểu: LÀM RÕ`, nguyên lời Authority và đường dẫn PRD cũ liên quan nếu có. BA trả tối đa 3 câu hỏi; lead chuyển **nguyên văn**, chờ trả lời, rồi mới XÉT. BA viết `yeu-cau.md`; lead không viết phần mục tiêu và người dùng của PRD nữa, chỉ dẫn sang đó.
- **BA và lead bàn thẳng với nhau** (Authority 23/12). Câu nào hai bên tự gỡ được từ hồ sơ thì tự chọn và ghi là giả định; chỉ đưa Authority phương án đã thống nhất, kèm tối đa một câu mà chọn sai thì hỏng cả bản.
- **Trong khi làm:** muốn thêm, bớt hay đổi điều đã chốt thì gọi BA kiểu `GIỮ PHẠM VI`, Authority chốt.
- **Sau khi ra bản:** gọi BA kiểu `HỎI LẠI` cho từng yêu cầu của bản đó.
- **Trước mỗi bản:** gọi BA kiểu `XẾP NHU CẦU`; BA đưa 3 nhu cầu nên làm trước, Authority chọn. Nợ kỹ thuật và lỗi do lead gom với chủ màn, đưa Authority riêng; không giao BA. Không có vai PO riêng: Authority là người quyết sản phẩm.
- **Bỏ qua BA** khi Authority nói hot-fix, hoặc lỗi đã rõ và có cách tái hiện.

### 1. Rõ trước khi viết mã
- Báo cáo XÉT và plan có mục `Giả định:`. Mỗi điều ghi một trong ba: `đã đo` (cách đo, con số), `đã đọc` (`tệp:dòng`), `đoán`.
- Còn điều `đoán` mà AC dựa vào thì **chưa gọi LÀM**. Chủ màn đo bằng script nháp ngoài repo; không đo được thì lead hỏi Authority.
- Trước LÀM, kể cả làn nhanh, lead gọi `jig-svc-qc` kiểu `XÉT — LẬP PHIẾU TEST`, đề bài gồm nguyên lời Authority và báo cáo XÉT.
- QC tự chọn hai ca từ mục «Tình huống thật» trong `yeu-cau.md` (không có thì từ lời Authority) **trước khi** đọc gợi ý của chủ màn; ít nhất một ca trên dữ liệu thật, ghi đường dẫn. Không có dữ liệu thật thì báo lead, không tự ghi ĐẠT cho ca đó.

### 2. Chủ màn tự kiểm trước bàn giao
- Chủ màn **chạy, không viết, không sửa** test:
  - luôn chạy `make check-tinh`, `tests/bat_bien.py`, `tests/ranh_gioi.py`, `tests/luong_cau.py`; chạm cầu thì thêm `tests/pham_vi.py`;
  - chạy test có sẵn gắn với tệp vừa sửa: tra `scope` trong `.shield/units.toml` và `docs/qc/ban-do-test.md`.
- Không chạy e2e, `shield.py check`, app hay hệ thật.
- Đỏ thì sửa xong mới bàn giao; vẫn ghi kết quả lượt đầu.
- Bàn giao tối đa 20 dòng: tệp đã đổi, hành vi đổi, kết quả tự kiểm, chỗ chưa chắc hay ngoại lệ, đường dẫn dữ liệu thật.
- QC vẫn kiểm độc lập và quyết ĐẠT. Nếu chỉ trượt phép tĩnh thì sửa xong QC chạy lại đúng phép đó, không kiểm lại cả AC.

### 3. Không để điều treo
- Nhận bàn giao hay phiếu QC, lead quyết ngay từng «ngoại lệ», «chưa chắc», «chưa kiểm»: `làm` (mở AC), `bỏ` (lý do) hay `hẹn <bản>`. Có ngoại lệ với luật thì quyết xong mới chuyển QC.
- Việc chạm vai khác ghi trong báo cáo cuối phiên, không cất trong trí nhớ riêng.
- Mục «Đang dở» giữ hai loại (Authority duyệt đổi 24/12/2026): điều đã `hẹn`, kèm số bản; và điều đang chờ trả lời, mỗi điều một dòng, ghi chờ ai, từ ngày nào. Nghe trả lời thì xoá ngay. Quá hai bản thì lead đưa Authority chọn làm hay bỏ.
- Repo công khai: lỗi chưa vá không ghi chi tiết ở đây, kể cả trong trí nhớ.

### 4. Sau mỗi retro, từng agent dựng lại thư viện trí nhớ
Lead gọi mỗi agent một phiên riêng, kiểu `XÉT — DỰNG THƯ VIỆN`. Agent chỉ ghi thư mục nhớ của chính mình; lead tự làm phần của lead. Mục đích là cải tiến cách làm việc, không phải soát mã hay tìm lỗi.
1. **Học:** tối đa 3 bài học từ retro, vào `## Phản xạ`, dạng `khi <tình huống> → <việc phải làm> (<ca thật>)`.
2. **Lọc:** hai dòng trái nhau thì giữ một; dòng ngờ là cũ thì gắn `[?]`. **Không soi mã trong phiên này**: dòng `[?]` được đối chiếu khi có AC chạm tới nó.
3. **Xếp:** `## Chỉ mục` viết theo tình huống («khi sửa X thì mở Y»). `nhat-ky.md` gộp hết vào tệp chủ đề.
4. **Cất:** điều đã vá hay hiếm dùng mà còn có thể cần thì chuyển sang `thu-vien.md`, mỗi dòng ghi `mở khi …`. Tệp này không tự nạp. `jig-svc-ssh`, `jig-svc-qc` giữ `thu-vien.json` cho cạnh của `nao.py`.
5. **Xoá:** việc đã xong, điều đã có trong mã, git hay PRD.

Trần: `MEMORY.md` tối đa 80 dòng và 8 KB, Phản xạ tối đa 15 điều, mỗi dòng dưới 200 ký tự. Báo cáo ghi số trước và sau, cùng danh sách điều còn mở để lead chọn làm, bỏ hay hẹn.

### 5. Sổ va chạm (Authority duyệt 24/12/2026)
Mỗi agent có tên giữ `so-va-cham.md` trong thư mục nhớ của mình, và chỉ chính nó được ghi. Một va chạm là một lần mình tin một điều, rồi thực tế, Authority hay đồng đội cho thấy khác đi. Ghi ba ý: tôi đã đoán gì; thực tế ra sao, ai nói; lần sau tôi làm khác đi thế nào.
- **Chỉ ghi chuyện có thật và có người hay kết quả nói lại.** Tự nghĩ ra thì không ghi. Đoán đúng ở chỗ khó cũng ghi được. Không có gì thì để trống.
- **Lead mang kết quả về:** có lời Authority, phiếu QC hay lời đồng đội về việc của agent nào thì chuyển nguyên văn cho agent đó, để nó tự ghi. Không ghi hộ.
- **Kỹ năng riêng chỉ viết khi một kiểu sai đã lặp lại trong sổ** (từ hai lần). `goc-nhin.md` chỉ sửa khi sổ có dòng mới làm mình đổi ý.
- **Gặp lại tình huống cũ** thì ghi thêm vào đúng mục đó: ngày, đã làm khác chưa, kết quả ra sao. Ba bản liền không có dòng gặp lại nào thì lead hỏi sổ này có còn được mở không.
- Quá 12 va chạm thì gộp các lần cùng kiểu làm một, giữ số lần và ngày. Sổ không tự nạp; `MEMORY.md` có một dòng nói khi nào mở.
- `jig-svc-ssh`, `jig-svc-qc`: nguyên nhân lỗi vẫn ghi ở `mang.json`, không chép sang sổ.

### 6. Đội chốt ở hai buổi retro 24/12/2026 (Authority duyệt cùng ngày)
- **Xong là khi người than nói đã hết.** Việc sửa theo một lời than mà chưa hỏi được thì ghi «chưa biết». Giao xong, chủ màn gửi BA điều đã hứa; BA hỏi «hết chưa».
- **Câu hỏi về cách dùng gửi Authority do BA soạn.** Người điều phối gửi riêng, không để lẫn trong tờ xin duyệt; gửi được vài câu ngắn một lượt; ghi giờ gửi và báo BA. Trả lời chuyển nguyên văn cho người cần. Câu hỏi để chẩn đoán lỗi thì gửi thẳng, không chờ BA.
- **Hỏi vai khác:** cách làm cần tệp hay hành vi của vai khác, kể cả khi chỉ dựa vào, hay đổi thứ vai khác đang đọc, thì ghi ở phiếu, cuối báo cáo, một dòng `Hỏi <vai>: …`. Lead chuyển nguyên văn và mang câu trả lời về, không trả lời thay. Chưa có trả lời thì chưa viết mã phần đó.
- **Điều đã báo phải có hồi âm:** trước khi bản kế bắt đầu, lead trả lời từng điều đã báo từ 23/12: `làm`, `bỏ` hay `hẹn <bản>`; điều chờ Authority thì ghi đã đưa chưa, ngày nào.
- **Mỗi lời giao mở đầu bằng mục «Thư của bạn»:** câu trả lời cho điều vai đó đã hỏi, câu `Hỏi` của vai khác chép nguyên văn, và phiếu ĐẠT có phần của họ. Không có thì ghi «không có thư». Lead quyết xong là đưa câu trả lời kèm tên người nhận cho người điều phối, không cất; người điều phối giữ hàng thư và dán khi gọi. Trước khi ra bản, gửi nốt cho vai còn thư. Ra bản mà còn thư của vai đã được gọi thì bỏ luật này.
- **Phiếu QC ĐẠT còn mục «ghi nhận» hay «chưa kiểm»** gửi mọi vai có tệp trong `scope` (chưa khai thì theo tệp trong bàn giao) và vai đã trả lời một dòng `Hỏi` của AC đó. Chủ AC đọc và trả lời một câu trước khi đóng AC; vai kia chỉ trả lời phần của mình.
- **AC bị trả về thì xét hậu quả trước** (Authority duyệt 28/12/2026, thay luật «lập bảng mọi cảnh» cũ). Luôn sửa, và lập bảng mọi cảnh cùng loại: chạy mã lạ, mất dữ liệu hay chữ chưa lưu, lộ secret, sai quyền, nhầm đích, lệnh ghi không ai bấm, báo sai khiến người dùng làm tiếp, treo không tự thoát, tệ hơn bản đang phát hành. Chỉ chậm do dữ liệu cố ý phá mà bản đang phát hành cũng vậy: không mở vòng mới, vế đó ghi «chưa đạt, hẹn <bản>» và báo Authority một dòng. Chỉ trượt phép tĩnh thì sửa và chạy lại đúng phép đó. Sau ba bản mà số AC quá hai vòng không giảm (2.4.8 là bốn) thì bỏ luật này.
- **Lời xin gật** ghi mức đạt cho từng vế của AC, và có sửa thẳng màn đang dùng không. **Câu hỏi gửi Authority** kèm mặc định khi im lặng; mặc định luôn là chưa làm, không bao giờ là cho phép.
- **Mỗi lời giao LÀM có câu:** «Bản vá thêm hay nới ra điều gì mới, ca nào thử làm nó sai, và có chỗ nào tệ hơn bản người dùng đang chạy không?»
- **Từ sau buổi này tới khi ra bản kế**, đội không tự thêm sổ, luật hay loại tệp mới, trừ khi Authority yêu cầu. Luật cũ đang sai thì vẫn sửa.

### Đo
Sau mỗi bản, lead điền một dòng ở mục «Số đo» của `docs/retro/2026-12-23-jig-2.4.5-den-2.4.7.md`. Sau ba bản, điều nào không làm số giảm thì bỏ.

## Bộ não của agent (bản thử, viết tay — ngoài khối chu.py sinh)
Từ 24/12/2026 mục này **không bắt buộc**. Bản 2.4.8 không ai chạy `giao`, dự đoán hay chấm, nên các bước đó đã bỏ (Authority duyệt). `jig-svc-ssh`, `jig-svc-qc` thấy có ích thì dùng phần còn lại; dữ liệu cũ giữ nguyên.

- **Soát mạng nguyên nhân:** `nao.py soat --agent <agent>`. Cạnh nào CẦN SOÁT LẠI thì đọc đoạn mã đó rồi chọn một:
   - còn đúng: `nao.py soat --agent <agent> --canh <id> --bang-chung "<đã đọc gì>"`;
   - đã vá hay hết dùng: `nao.py cat --agent <agent> --canh <id> --ly-do "<vì sao, khi nào lấy ra>"`.
   Lệnh này đổi `mang.json` nên phải chạy trước `shield check`.
- **Ghi chú trong `bay.md`** (đang thử ở `jig-svc-ssh`): cuối dòng ghi `⟦còn mở|đã vá|bẫy | <tệp>::<chuỗi có đúng một lần>⟧`, chọn một trạng thái; không ghi số dòng.
   `nao.py bay --agent <agent>` liệt kê ghi chú có mã đã đổi. Đọc lại mã rồi sửa ghi chú, hoặc xác nhận bằng `--chua "<chuỗi trong ghi chú>" --bang-chung "<đã đọc gì>"`.

**Thư viện não** (`thu-vien.json` của từng agent) giữ điều đã cất.
- **`goi-y`** chỉ in tên các mục; mở đủ khi mọi thứ trong mạng đã bị loại trong ca.
- **Mở tay** bằng `nao.py thu-vien --agent <agent> "<tình huống>"`: khi lỗi từng vá quay lại, khi người dùng chạy bản cũ, hoặc trước khi ghi một ý mới để khỏi trùng.
- **Không mở** khi mạng còn giả thuyết chưa thử: đồ cũ làm loãng điều đang đúng.
- Mục trong thư viện được chấm đúng thì tự quay lại mạng. Cất nhầm thì `nao.py lay-ra --agent <agent> --canh <id> --bang-chung "<…>"`.
- Trước khi cất vì «đã vá», tìm xem **mọi nơi dùng cùng cơ chế** đã vá chưa (cửa sổ tách, `/ssh/cu`…).

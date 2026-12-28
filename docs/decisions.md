# Quyết định và tình trạng

Vì sao dự án như bây giờ, và còn thiếu gì. Có quyết định mới thì thêm vào đây.

## Mục tiêu

Một đội 6 người, mỗi người có gói Claude Team riêng, cùng giao việc cho bot trong một văn phòng 3D. Ưu tiên ở giai đoạn này là **đơn giản**.

## Đã chốt

| Quyết định | Vì sao |
|---|---|
| Bot chạy trên máy member, bằng Claude Code của họ | Mỗi người dùng đúng gói của mình, không ai chia sẻ đăng nhập |
| Gọi `claude -p`, không dùng Agent SDK | Theo tài liệu, sản phẩm dùng SDK nên trả tiền qua API key. Cả đội đã có gói Team |
| App tự nối ra server, không SSH vào máy member | Không ai cần quyền vào máy người khác |
| Member bấm thì bot mới chạy, hoặc member bật tự làm một lần cho mỗi dự án | Bot dùng máy và hạn mức của member, nên member quyết định. Bấm từng việc thì quá nhiều: 3 việc cần ít nhất 11 lần bấm |
| Tự làm mặc định tắt, nhưng app hỏi ngay khi bot vào dự án, một lần cho mỗi dự án | Công tắc nằm trong mục Quyền dễ bị bỏ sót, nên member vẫn phải bấm nhận từng việc. Không bật sẵn, vì đó là máy và gói Claude của member |
| Ở dự án tự làm, dùng chế độ `auto` của Claude Code thay vì tự viết danh sách lệnh an toàn | Danh sách thì luôn thiếu hoặc lọt. Vẫn cấm hẳn `git push`, và không xét được thì quay về hỏi |
| Bot có việc dừng hoặc lỗi thì không tự nhận việc mới | Bấm dừng phải là dừng thật, và hết hạn mức không được làm hỏng cả hàng việc |
| Câu hỏi xin quyền do member trả lời trên máy họ, không trả lời từ web, kể cả ở dự án tự làm | Lệnh chạy trên máy ai thì người đó cho phép |
| App là Tauri, có giao diện, chạy trên macOS và Windows | Member thiết lập bằng giao diện, không phải gõ lệnh |
| Đóng cửa sổ thì app về tray, chỉ Quit mới tắt | Bot vẫn làm khi cửa sổ đã đóng |
| Repo được khai báo trên web, thư mục code chọn trên từng máy | Web là nơi quản lý tập trung, còn đường dẫn thì mỗi máy một khác |
| Mỗi việc một worktree và một nhánh | Không đụng vào code member đang viết dở |
| Một mã đội chung, không có lời mời cho từng người | Client chỉ cần đăng ký với server, rồi trên web chọn bot thêm vào dự án |
| Mỗi dự án một văn phòng, tạo qua hai bước: tên, rồi văn phòng | Mỗi màn một việc, đi hết bằng phím Enter |
| Icon kính chỉ ở các màn đầu tiên và màn trống, từ 40px trở lên. Màn đã có hình 3D thì không thêm | Mỗi màn một hình là đủ nhận ra. Nhỏ hơn thì chi tiết mất, nên nút và hàng vẫn dùng icon nét |
| Mô tả và quy trình đặt ở dự án trên web | Mọi bot trong dự án đọc cùng một nội dung. Đây là phần thay cho `PROJECT_INSTRUCTION.md` |
| Việc của bot mở trong cửa sổ kéo và đổi cỡ được | Theo dõi nhiều bot cùng lúc mà vẫn thấy văn phòng |
| Tên sản phẩm là Deskmates, app của member là deskmate-client, nhưng mã định danh app vẫn là `app.virtual-office.desktop-client` | Tên cũ là Virtual Office và Desktop Client. Thư mục trong code vẫn là `apps/desktop-client`. App tìm dữ liệu và mã kết nối theo mã định danh, đổi đi thì mọi máy phải kết nối lại |
| Nút Đăng xuất chỉ ở trang danh sách dự án, không có trong từng dự án | Chủ dự án yêu cầu, để trang văn phòng gọn |
| Bot chia việc chỉ đề xuất, chủ dự án duyệt thì việc mới được tạo, kể cả khi có trưởng nhóm | Kế hoạch sai thì sửa một chỗ, không phải dọn nhiều việc |
| Trưởng nhóm là vai trò gán cho một bot có sẵn, không bắt buộc | Dùng gói và máy của member như mọi bot, không cần thêm máy hay tài khoản. Dự án nhỏ thì chủ dự án vẫn tự duyệt |
| Trưởng nhóm không viết code, và lúc duyệt không có công cụ sửa file | Người làm không tự duyệt bài của mình |
| Sửa 2 lần chưa đạt thì hỏi chủ dự án | Hai bot có thể sửa qua lại mãi và tốn hạn mức |
| Trưởng nhóm ghép vào nhánh riêng, không gộp vào nhánh chính | Chủ dự án quyết định lúc nào gộp |
| Server chỉ tạo việc cho trưởng nhóm, chạy hay không vẫn do máy member | Giữ luật web và server không khởi động được bot |
| Việc sau chờ việc trước được **duyệt**, không chỉ nộp. Có trưởng nhóm thì trưởng nhóm duyệt, không có thì chủ dự án | Bot sau không xây trên code chưa ai kiểm tra, mà chủ dự án không phải duyệt từng việc |
| Bot hỏi nhau qua server, và member bên kia phải bấm hoặc đã bật tự làm thì bot của họ mới trả lời | Trả lời cũng tốn gói Claude của người đó. Member tự gõ câu trả lời cũng được |
| Bot trả lời trên bản tách của phiên cũ, chỉ có công cụ đọc | Nó nhớ việc đã làm, mà không làm rối phiên đang chạy |
| Bot phải đối chiếu với những gì đã trả lời bot khác trước khi nộp | Lần thử với Claude thật, bản tách hứa một đằng, phiên chính làm một nẻo, và unit test hai bên đều đạt |
| Bot được xem và chạy code của việc trước ở repo khác, nếu máy đó có sẵn | Không chạy cùng nhau thì không thấy lỗi khi ghép. Lần thử thật tìm ra ba lỗi nhờ bước này |
| App tự đọc `CLAUDE.md`, rule và skill của repo, vẫn giữ `--restricted` | Chế độ này chặn hook và quyền đặt sẵn trong repo, nhưng bỏ luôn cả rule. App đưa lại phần chữ, không đưa phần chạy được |
| Skill riêng của bot là chọn trong skill có sẵn ở `~/.claude/skills`, app không tạo skill và không có kho skill | Chủ dự án chọn. Tạo và cài skill đã có Claude Code lo, app làm thêm chỉ rối |
| Member chọn model cho từng bot trong app, chỉ có Mặc định, Opus, Sonnet, Haiku | Bot dùng gói Claude của member nên member quyết định. Dùng tên gọi tắt để Claude Code tự lấy bản mới nhất, và app chỉ nhận tên có trong danh sách |
| Server tự cộng chi phí từ số Claude Code báo, không nhờ bot viết báo cáo, không giữ bảng giá | Đúng từng số, không tốn token, và giá đổi thì không phải sửa gì |
| Lượt bị ngắt được ghi là thiếu số, không ước lượng | Thà biết là thiếu còn hơn thấy một số đoán |
| Bot đọc skill riêng qua công cụ `open_skill`, không nạp kiểu gốc | Cùng lý do với skill của repo: nạp kiểu gốc thì skill chạy được hook và tự cấp quyền |
| Server chỉ giữ tên và mô tả của skill | Đủ để web hiện và bot chia việc chọn người. Nội dung là của máy member |
| Mở web ngay trên máy chạy server thì đăng ký không cần mã cài đặt | Người dùng không biết tìm mã ở đâu. Ai mở được web trên chính máy đó thì đã là người của máy. Từ máy khác hoặc qua proxy thì vẫn cần mã |
| Mật khẩu từ 4 ký tự | Chủ dự án chọn, cho dễ dùng trong nội bộ. Đăng nhập sai liên tục thì bị chặn (3 lần mỗi 10 giây) |
| Server tự cho tải deskmate-client, không cần đăng nhập | Member chỉ nhận một tin nhắn là đủ mọi thứ: link tải, địa chỉ, mã đội |
| SQLite, một server | Đủ cho một đội. Đổi sang Postgres khi có nhiều đội |
| Đẩy nhánh bằng Git thường, không nối API GitHub hay GitLab | Đủ dùng, và không phải giữ token |
| Bot nộp kèm nội dung tài liệu đã sửa (`.md`, `.html`, `.mmd`, `.svg`), web hiện ở tab Tài liệu | Chủ dự án phải đọc được thiết kế, sơ đồ và giao diện mẫu trước khi duyệt, mà không phải mở máy của bot. Trang mẫu chạy trong khung bị khoá script |
| Tên app và thư mục bằng tiếng Anh | Chủ dự án chọn. Không gọi app là "app Trạm" |

## Tình trạng ngày 25/12/2026

**Chạy được:** đăng ký và đăng nhập, nhiều dự án, trang Kết nối máy có link tải app (video từ đăng ký tới lúc bot vào dự án: `docs/04-start-demo.mp4`), bốn mẫu văn phòng, thêm bot, một bot dùng lại ở nhiều dự án (thêm ngay trên trang của bot, video: `docs/05-projects-demo.mp4`), giao việc, xem bot làm trực tiếp, xin quyền, tạm dừng và làm tiếp, duyệt và yêu cầu sửa, nhiều repo, làm tiếp sau khi mất mạng. Giao mục tiêu cho cả đội, việc nối tiếp nhau, bot hỏi bot. Bot nhận rule và skill của repo. Member bật một lần thì bot tự nhận việc, tự trả lời và tự chạy lệnh thường. Bot trưởng nhóm chia việc, duyệt, nhờ sửa, ghép và báo cáo, chủ dự án chỉ duyệt kế hoạch và kết quả (video: `docs/02-leader-demo.mp4`). Mỗi bot có skill riêng, chọn trong skill có sẵn trên máy, và bot chia việc nhìn vào đó (video: `docs/03-skills-demo.mp4`). Mỗi bot dùng model riêng, member chọn trong app (video: `docs/07-models-demo.mp4`). Trang Báo cáo cộng chi phí theo bot, mục tiêu, model và tải được thành file HTML (video: `docs/08-report-demo.mp4`). deskmate-client đang ở bản 0.6.2, đã đóng gói cho macOS chip Apple và Windows ngày 28/12/2026.

**Đã thử với Claude Code thật** và hai repo GitHub thật trên macOS, gồm cả phần phối hợp: hai bot làm một ứng dụng todo (dự án "Todo App", repo `claude-test-backend` và `claude-test-frontend`) từ một mục tiêu. Bot chia ba việc, tự hỏi nhau về API, viết 80 unit test, rồi chạy trang web với API thật và tự sửa ba lỗi tìm được.

**Bot trưởng nhóm với Claude thật** (`pnpm test:real:lead`, 25/12/2026, Claude Code 2.1.323, Opus 5.5): một mục tiêu nhỏ, hai việc, hai repo, xong trong 5 phút. Chủ dự án chỉ duyệt kế hoạch và xem kết quả, không máy nào phải hỏi quyền. Script lén cài một lỗi mà test vẫn đạt (huỷ rồi nhưng bàn vẫn bị giữ). Trưởng nhóm chạy thử, thấy đúng lỗi đó cùng các chỗ sai hợp đồng API, nhờ sửa một lần rồi mới duyệt. Tổng 9 lần chạy, khoảng 1,3 USD theo giá API, trong đó trưởng nhóm chiếm khoảng 60%. Việc càng nhỏ thì tỉ lệ này càng cao.

**Làm thật một ứng dụng từ đầu** (Human Resource, 25/12/2026, Claude Code thật, Opus 5.5, repo `hudy9x/human-resource`, video: `docs/06-hr-demo.mp4`, chi phí: `docs/hr-demo-cost.html`). Năm bot trên một máy, có trưởng nhóm, dự án bật tự làm. Đi từ yêu cầu tới thiết kế, giao diện mẫu, rồi bốn module: đăng nhập, reset mật khẩu, nhân sự, phòng ban. Module phân bổ nhân sự được chủ dự án bỏ giữa chừng.

- 37 lần chạy, khoảng 22,3 USD theo giá API, 70 phút chạy máy. Mỗi module 11 đến 17 phút từ lúc giao tới lúc có báo cáo, 4 đến 6 USD.
- Trưởng nhóm tốn khoảng 30% (chia việc, 13 lần duyệt, bốn lần ghép). Kiểm thử khoảng 25%.
- Không lần nào phải hỏi quyền member. Trưởng nhóm không trả lại việc nào. Người duyệt trả lại một lần, ở bản thiết kế đầu tiên, với ba góp ý.
- Trưởng nhóm tự phát hiện tài liệu thiết kế lệch với mục tiêu và giao sửa luôn trong việc.
- Bộ xét lệnh thật chặn hai lệnh dọn dẹp của Bot Khoa (gộp `pkill` với `rm -rf`). Bot tự đổi cách làm, việc vẫn xong.
- Bot chụp màn hình vào `/tmp` rồi không mở được ảnh (9 lần), vì `Read` không ra ngoài thư mục làm việc. Vì vậy có lúc bot chỉ kiểm giao diện qua cấu trúc trang, không nhìn bằng mắt.

**Chưa thử:**

- Trưởng nhóm mới bắt lỗi thật một lần, với lỗi được cài đi kèm vài dấu hiệu dễ thấy (mất file test, sai mã trả về), nên chưa biết nó có bắt được lỗi kín hơn không. Chưa thấy nó trả việc về lúc ghép, gỡ chỗ đụng nhau, hay hỏi chủ dự án.
- Hai lời dặn thêm sau lần đó mới chạy với bot giả: dùng cổng ngẫu nhiên khi mở server thử, và lượt ghép giữa chừng chỉ thử repo của mình.
- Bước đối chiếu câu trả lời trước khi nộp (`team::recheck`) được thêm sau lần thử đó, mới chạy với bot giả.
- Chế độ `auto` với Claude thật: ngày 25/12/2026 đã chạy `AUTO=1 pnpm test:real` trên 2.1.323, bot tự nhận việc, tự chạy `node --test`, tự sửa theo yêu cầu, không hỏi lần nào. Lần làm Human Resource đã thử cả `npm install` và việc dài tới 5 phút rưỡi mỗi lượt.
- Rule và skill của repo: đã chạy với Claude Code 2.1.323 và một API giả để chắc nội dung được gửi đi. Chưa thử Claude thật có làm theo hay không.
- Model riêng: Claude Code thật nhận đúng cả ba tên và vẫn mở được chế độ `auto`, nhưng mới thử với API giả. Chưa so chất lượng và chi phí giữa các model, và chưa biết trưởng nhóm dùng Haiku thì duyệt có kỹ không.
- Báo cáo chi phí: đã cho phần đọc số của app chạy lại trên nhật ký thật của 37 lượt làm Human Resource, ra đúng $22,28 và khớp từng lượt. Cả đường từ app thật tới web thì mới chạy với bot giả. Chưa biết sau một lượt bị ngắt, lượt nối tiếp của Claude Code có tính cả tiền của lượt bị ngắt hay không.
- Skill riêng của bot mới chạy với bot giả. Chưa biết Claude thật có tự mở đúng skill lúc cần, và trưởng nhóm có chia việc theo skill hay không.
- Hai bot trong lần thử nằm trên cùng một máy. Chưa thử hai máy khác nhau.
- Windows: GitHub Actions đã build được bộ cài 0.6.2 và chạy đạt test phần lõi trên Windows (28/12/2026). Chưa cài và chạy thử app trên máy Windows nào, kể cả với Claude Code thật.

**Còn thiếu:**

- Bot chưa có chỗ để ảnh chụp và file tạm mà nó đọc lại được. Cần một thư mục tạm trong worktree, không bao giờ commit.
- Màn chọn kỹ năng chưa thấy skill đi kèm plugin hay skill tạo trong Claude Desktop, chỉ thấy `~/.claude/skills`.
- Chọn model, số liệu chi phí và tài liệu gửi kèm cần app từ 0.6.1. Bot trưởng nhóm, skill riêng và câu hỏi bật tự làm cần app từ 0.6.0. App cũ không hiểu việc duyệt và ghép, nên việc đó sẽ báo lỗi.
- Bộ cài macOS trước 0.6.1 có chữ ký hỏng, macOS có thể báo app bị hỏng. Từ 0.6.1 đã ký tạm đúng cách, nhưng chưa thử tải về trên một máy Mac khác.
- Chưa có bộ cài cho máy Mac chip Intel.
- Máy của trưởng nhóm tắt thì các việc đứng chờ. Chủ dự án có thể tự duyệt hoặc chọn bot khác.
- Bản code mở cạnh worktree (`-view`): Claude Code 2.1.323 không cho công cụ `Read` ra ngoài thư mục làm việc, nên bot chỉ xem được bằng lệnh.
- Tắt app khi bot đang chạy thì mở lại vẫn phải bấm làm tiếp, kể cả ở dự án tự làm.
- Web chưa cho biết bot nào đang được tự làm.
- Dự án chưa bật tự làm thì bot vẫn xin phép khá nhiều (mỗi lệnh khác nhau hỏi một lần).
- Chưa xoá được dự án và tài khoản web.
- App chưa ký.
- Đổi mã đội không thu hồi tài khoản và máy đã có. Máy thì gỡ được trên web, tài khoản thì chưa.
- App bản cũ hơn 0.5.0 không chia việc, không hỏi và không trả lời được. Việc thường vẫn chạy.
- Bảng việc chưa gom việc theo mục tiêu, chỉ mở mục tiêu ra mới thấy đủ các bước.
- Chưa kéo thả, thêm đồ đạc trong phòng được. Phần 3D đã có sẵn hàm (`add`, `rotate`, `grow`, `undo` trong `office.js`) nhưng web chưa có giao diện và chưa lưu.

**Trước 16/02/2027:** mọi máy bật tự làm phải có Claude Code từ 2.1.345. Từ ngày đó bản cũ hơn có thể không xét được lệnh nữa, và app sẽ quay về hỏi từng lệnh. App đã nhắc cập nhật khi máy có bản cũ hơn (từ bản 0.6.2). Đổi mốc thì sửa `FULL` và câu nhắc trong `frame.tsx`.

**Cần theo dõi:** tài liệu Claude Code có nói chế độ `--bare` sẽ thành mặc định của `claude -p`, mà chế độ đó không dùng đăng nhập của gói. Mỗi lần Claude Code cập nhật lớn, hãy chạy `pnpm test:real`.

## Hướng tiếp theo

Xong mỗi chức năng thì thử, rồi quay một video demo vào `docs/`.

Chủ dự án muốn chỉ duyệt kế hoạch và xem kết quả cuối, phần giữa các bot tự lo. Đã đồng ý thứ tự làm và việc đổi hai luật (25/12/2026).

- [x] Đưa rule và skill của repo cho bot.
- [x] Member bật "Bot tự làm" một lần cho mỗi dự án: tự nhận việc, tự trả lời, tự xét lệnh.
- [x] Bot trưởng nhóm: một vai trò gán cho một bot trong dự án, không viết code. Nó chia việc, duyệt từng việc, yêu cầu sửa, ghép lại và báo cáo. Gọi chủ dự án khi sửa 2 lần chưa đạt, phải làm khác kế hoạch, hoặc bị chặn lệnh. Đổi luật "việc sau chờ chủ dự án duyệt" thành "chờ trưởng nhóm duyệt".
- [x] Skill riêng cho từng bot: member chọn trong skill có sẵn trên máy, bot chia việc và trưởng nhóm nhìn vào đó.

Sau đó:

1. Thử trọn một việc trên một máy Windows thật.
2. Cho cả đội dùng thật trên nhiều máy, rồi chỉnh lời dặn trong `team.rs`.
3. Sắp xếp phòng: kéo đồ đạc, thêm đồ, tự mở rộng phòng.

## Bản thiết kế cũ

`design/office-preview-v1.html`, `v2`, `v3` là các bản xem trước, v3 là bản cuối trước khi viết code thật. `design/office-architecture.html` là trang kiến trúc có hình. Khi khác nhau thì tin code trước, rồi tới các file trong `docs/`.

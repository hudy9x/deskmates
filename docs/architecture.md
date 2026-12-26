# Kiến trúc

Virtual Office là văn phòng 3D để một đội giao việc cho bot. Việc được giao và duyệt trên web. Bot là Claude Code chạy trên máy của từng member, bằng gói Claude của chính người đó.

## Ba phần

```
 Web (trình duyệt)  ──HTTP + WebSocket──  Server  ──WebSocket + HTTP──  Desktop Client (máy member)
 giao, xem, duyệt                         lưu, chuyển tin               chạy Claude Code, Git
                                                                              │
                                          repo GitHub / GitLab  ◄──git push───┘
```

| Phần | Thư mục | Làm gì | Không làm gì |
|---|---|---|---|
| Web | `apps/web` | Dự án, văn phòng 3D, giao việc, xem nhật ký, duyệt | Không trả lời thay member khi bot xin quyền |
| Server | `apps/server` | Lưu dữ liệu, kiểm tra luật, đẩy trạng thái tới web và app | Không chạy Claude, không giữ repo, chỉ giữ diff để duyệt |
| Desktop Client | `apps/desktop-client` | Tạo worktree, mở Claude Code, hỏi quyền, đẩy nhánh | Không đọc và không lưu đăng nhập Claude |

App luôn tự nối ra server. Server không bao giờ nối vào máy member, nên máy member không cần mở cổng hay SSH.

## Khái niệm

- **Đội (team):** cả server là một đội, có một mã đội dạng `7K4M-9QXP`.
- **Tài khoản web:** email và mật khẩu, mọi tài khoản có quyền như nhau. Tài khoản đầu tiên cần mã cài đặt in ra ở cửa sổ server, các tài khoản sau cần mã đội. Mở web ngay trên máy chạy server thì `/api/setup` tự đưa mã, nên không phải nhập. Chỉ đưa khi `APP_URL` là localhost, kết nối từ chính máy đó, `Host` đúng và không qua proxy.
- **Member:** một máy đã kết nối bằng mã đội. Member và tài khoản web là hai thứ tách rời.
- **Bot:** do member tạo trong app, mỗi member tối đa 8 bot. Bot chỉ nhận việc của dự án mà nó đã được thêm vào.
- **Dự án (project):** một văn phòng, có tên, mẫu phòng, mô tả, quy trình và danh sách repo. Chỉ tên và mẫu là bắt buộc khi tạo.
- **Trưởng nhóm:** một vai trò gán cho một bot trong dự án (`projects.leader`), chọn trên web. Không bắt buộc. Bot này không viết code.
- **Việc (task):** thuộc một dự án, một bot, một repo. Việc giữ bản chép của repo lúc giao, nên đổi repo của dự án không ảnh hưởng việc đang làm.

## Một việc đi qua đâu

1. Web gọi `POST /api/tasks`. Server lưu với trạng thái `new` rồi đẩy trạng thái mới tới app.
2. Member bấm nhận, hoặc bot tự nhận nếu member đã bật tự làm cho dự án (mục dưới). Lần đầu làm với repo đó thì app hỏi thư mục code, hoặc clone giúp.
3. App chọn tên nhánh `<member>/<tên-việc>`, fetch nhánh gốc, tạo worktree ở `<repo>-worktrees/<tên-việc>`, chép file riêng như `.env` sang.
4. App đọc rule và skill của repo, rồi chạy `claude -p` trong worktree. Đề bài gồm tên việc, nội dung, cộng mô tả và quy trình của dự án.
5. Nhật ký được gửi về server, web hiện từng dòng.
6. Bot xin quyền thì app hỏi member ngay trên máy đó. Dự án đã bật tự làm thì Claude Code tự xét lệnh.
7. Claude xong thì app tự commit, push nhánh, rồi gửi tóm tắt, diff và **tài liệu** (`docs`: các file `.md`, `.mmd`, `.html`, `.svg` bot vừa viết hoặc sửa, lấy từ nhánh, đã che giá trị bí mật). Việc chuyển sang `review`. Web hiện tài liệu ở tab riêng: markdown thành trang, khối `mermaid` thành sơ đồ, HTML thành giao diện mẫu trong một iframe bị khoá hoàn toàn (`sandbox=""`, không chạy script).
8. Trên web: duyệt, hoặc yêu cầu sửa. Yêu cầu sửa thì member bấm làm tiếp, hoặc bot tự làm tiếp, và bot nối lại đúng phiên Claude cũ.
9. Gộp code vẫn làm trên GitHub hoặc GitLab. App không tự merge.

### Trạng thái của việc

| Từ | Sang | Ai làm |
|---|---|---|
| `waiting` | `new` (hoặc `changes` nếu đã có nhánh) | Mọi việc trước đã được duyệt, hoặc bấm "Làm luôn, không chờ" trên web |
| `new` | `working` | Member bấm nhận, hoặc bot tự nhận |
| `working` | `asking` | Bot xin quyền |
| `asking` | `working` | Member trả lời, dù cho phép hay từ chối |
| `working`, `asking` | `stopped` | Member tạm dừng, hoặc app bị tắt giữa chừng |
| `working` | `failed` | Claude, Git hoặc push gặp lỗi |
| `changes` | `working` | Member bấm làm tiếp, hoặc bot tự làm tiếp |
| `stopped`, `failed` | `working` | Member bấm làm tiếp. Bot không bao giờ tự làm |
| `working` | `review` | App nộp kết quả |
| `review` | `done` / `changes` | Duyệt / yêu cầu sửa: trên web, hoặc trưởng nhóm nếu là việc của một mục tiêu |
| `done` | `changes` | Trưởng nhóm ghép code thấy lỗi nên trả việc về |
| mọi trạng thái chưa kết thúc | `cancelled` | Huỷ trên web, hoặc gỡ member |

Luật chuyển trạng thái nằm ở `apps/server/src/services/tasks.ts` (`decide`, `applyOps`), `services/lead.ts` (`settle`, `verdict`, `sendBack`) và `src-tauri/src/core.rs` (`begin`, `drive`).

## Bot tự làm

Member bật ở tab **Quyền** trong app, riêng cho từng dự án. Mặc định là tắt. Danh sách nằm trong `config.json` (`auto`), không gửi lên server. Khi bật:

- **Tự nhận việc** (`auto.rs`): việc `new`, `changes` và mục tiêu của dự án đó. Mỗi bot một việc một lúc, việc cần sửa đi trước, rồi theo thứ tự được giao. Mỗi lần giao chỉ tự nhận một lần (`updatedAt`), để tin cũ đến trễ không làm bot chạy lại.
- **Tự trả lời bot khác**, kể cả khi bot đang làm việc.
- **Claude Code tự xét từng lệnh** (`--permission-mode auto`) thay cho member. Chi tiết ở phần cách chạy Claude Code.

Bot vừa vào một dự án thì màn đầu của app hỏi "Để bot tự làm ở dự án này?". Mỗi dự án chỉ hỏi một lần, trả lời xong thì ghi vào `asked` trong `config.json`. Chưa trả lời thì vẫn là tắt. Đổi ý thì vào mục Quyền.

Bot có việc `stopped` hoặc `failed` ở dự án tự làm thì đứng chờ member xem việc đó, không nhận việc mới. Nhờ vậy bấm dừng là dừng thật, và hết hạn mức thì không làm hỏng cả hàng việc. App bị tắt khi bot đang chạy cũng tính là dừng.

Chưa biết code nằm đâu trên máy thì app báo member chọn thư mục, chọn xong bot tự bắt đầu. Tắt công tắc thì lần đang chạy vẫn làm nốt.

## Các bot phối hợp

**Mục tiêu.** Một mục tiêu là một việc có `kind: 'plan'`, giao cho một bot như mọi việc khác.

1. Member của bot đó bấm nhận. Claude chỉ có công cụ đọc, và gọi `propose_plan` để nộp tối đa 8 bước. Mỗi bước có tên, mô tả, bot, repo và số của các bước phải xong trước. App kiểm tra bot, repo và thứ tự, sai thì báo để Claude sửa ngay.
2. Kế hoạch lên web bằng op `plan`, việc sang `review`. Yêu cầu sửa thì bot nộp lại cả kế hoạch.
3. Duyệt thì server tạo mỗi bước thành một việc (`goal` trỏ về mục tiêu). Bước phải chờ có trạng thái `waiting`.

**Việc nối tiếp.** `after` là danh sách việc phải được duyệt trước. Việc `waiting` không gửi tới app. Khi mở ra, app nhận kèm `before` (tóm tắt, nhánh của các việc trước) và `next` (các việc đang chờ nó) để đưa vào đề bài. Việc trước cùng repo thì app gộp nhánh của nó vào worktree mới, và diff chỉ tính từ sau điểm gộp (`job.from`). Gộp không được thì app báo cho bot biết nhánh nào còn thiếu. Việc trước ở repo khác mà máy này cũng có repo đó thì app mở thêm một bản code cạnh worktree (`<tên-việc>-view`, `job.beside`): bot được đọc, xin phép thì chạy được, không sửa được. Dọn việc thì bản này mất theo.

**Bot hỏi bot.**

1. Bot gọi `ask_teammate`. Câu hỏi đi lên bằng op `ask`, server lưu vào bảng `questions` và đẩy tới app của bot kia. Mỗi việc hỏi tối đa 5 lần.
2. Member bên kia bấm cho bot trả lời, hoặc tự gõ. Đã bật tự làm thì bot tự trả lời. Bot trả lời bằng `--resume … --fork-session` từ việc gần nhất liên quan, chỉ có công cụ đọc, và không ghi gì vào phiên cũ.
3. Câu trả lời về bằng op `reply`, bot đang chờ chạy tiếp. Member bên hỏi có thể bấm **Bỏ qua**, khi đó bot tự chọn cách làm và ghi lại điều chưa rõ.
4. Phiên đang làm việc của bot trả lời không tự biết bản tách đã nói gì. Vì vậy app giữ các câu trả lời trong `job.told`. Bot làm xong thì app nối lại phiên đó, bắt đối chiếu code với những gì đã hứa (`team::recheck`) rồi mới nộp. Câu trả lời đưa ra sau khi đã nộp thì được đưa vào lần chạy kế tiếp.

Việc dừng, xong hay bị huỷ thì câu hỏi còn mở của nó tự đóng. Giá trị trong `.env` cũng được che trong câu hỏi và câu trả lời.

Code: `services/tasks.ts` (`givePlan`, `openNext`, `ask`), `team.rs`, và `reply` trong `claude.rs`.

## Bot trưởng nhóm

Chủ dự án mở trang của một bot trong **Đội** rồi bấm **Chọn** ở mục **Làm trưởng nhóm**. Dự án cần ít nhất hai bot. Từ đó chủ dự án chỉ gặp hai chỗ: duyệt kế hoạch, và nhận kết quả.

```
mục tiêu ─► trưởng nhóm chia việc ─► BẠN duyệt kế hoạch
                                          │
      ┌───────────────────────────────────┘
      ▼
  bot làm việc ─► trưởng nhóm duyệt (check) ─► đạt thì mở việc sau
      ▲                    │
      └── nhờ sửa, tối đa 2 lần. Vẫn chưa đạt thì hỏi BẠN
                                          │ mọi việc đã duyệt
                                          ▼
           ghép từng repo (join) ─► ghép cuối, chạy thử, báo cáo (report) ─► BẠN nhận kết quả
```

Server tạo việc cho trưởng nhóm trong `settle()`, gọi sau mỗi lần dữ liệu đổi và gọi lại bao nhiêu lần cũng ra cùng kết quả. Bot vẫn chỉ chạy khi member của nó bấm, hoặc đã bật tự làm.

| `kind` | Việc | Bot được làm gì | Kết thúc bằng |
|---|---|---|---|
| `check` | Duyệt một việc (`target`) | Đọc code, chạy lệnh. Không có công cụ sửa file | `review_work`: `approve`, `changes`, hoặc `ask_owner` |
| `join` | Ghép nhánh các việc của một repo | Chỉ sửa chỗ hai nhánh đụng nhau | Nộp như việc thường, xong luôn |
| `report` | Ghép repo cuối, chạy thử tất cả, viết báo cáo | Như `join` | Nộp, chờ chủ dự án nhận |

- **Mỗi việc một lượt duyệt, dùng lại.** Nhờ sửa thì lượt duyệt về `waiting`. Bot sửa xong thì lượt đó mở lại và nối đúng phiên Claude cũ, nên trưởng nhóm nhớ mình đã nhờ gì.
- **Khi nào gọi chủ dự án:** đã sửa `MAX_FIXES` (2) lần chưa đạt, phải làm khác kế hoạch, hoặc bị chặn lệnh cần thiết. Lý do nằm ở `tasks.held`, việc đó hiện ở cột chờ bạn duyệt. Bạn yêu cầu sửa thì đếm lại từ đầu và trưởng nhóm duyệt tiếp.
- **Ghép thấy lỗi:** `join` và `report` gọi `send_back` để trả đúng việc về cho bot đã làm. Sửa xong, duyệt lại rồi mới ghép lại. Cũng tối đa 2 lần.
- **Mỗi repo một nhánh ghép**, đẩy lên repo như mọi nhánh khác. Không gộp vào nhánh chính. Tab code của báo cáo gồm diff của mọi repo.
- **Chủ dự án vẫn xen vào được:** duyệt luôn, yêu cầu sửa, hoặc huỷ lượt duyệt để tự duyệt. Trưởng nhóm nộp sau đó thì bỏ qua.
- Bot hỏi trưởng nhóm thì câu trả lời lấy từ phiên chia việc của mục tiêu đó.
- Việc giao lẻ, không thuộc mục tiêu, thì chủ dự án vẫn tự duyệt. Mục tiêu đã xong trước khi chọn trưởng nhóm không bị ghép lại.
- Đổi trưởng nhóm, hoặc bot trưởng nhóm rời dự án, thì các lượt đang mở bị huỷ. Có trưởng nhóm mới thì giao lại, không có thì việc quay về chờ chủ dự án duyệt.
- App tự dọn worktree của lượt duyệt đã xong.

Code: `services/lead.ts`, `lead.rs`, và `leader()` trong `claude.rs`.

## Đồng bộ

- **Gửi cả trạng thái, không gửi từng thay đổi.** Có thay đổi thì server gửi lại toàn bộ `WebState` cho web và `DeviceState` cho từng app (`live/hub.ts`, gom trong 30 ms). Bên nào rớt mạng thì nối lại là tự khớp. Chỉ nhật ký được đẩy riêng từng dòng.
- **Server trả `rev` khi nhận tin của app.** Bản trạng thái nào có số nhỏ hơn thì chưa gồm những tin đó, app bỏ qua, để việc vừa xong không bị quay lại thành đang làm.
- **App gửi lên bằng `Op`** qua `POST /api/device/ops`: `accept`, `status`, `event`, `submit`, `plan`, `ask`, `drop` (thôi hỏi), `reply`, `verdict` (trưởng nhóm duyệt một việc), `back` (trưởng nhóm trả việc về), `usage` (số liệu của một lượt chạy). Mỗi mục có id riêng và nằm trong `outbox.jsonl` cho tới khi server nhận, nên mất mạng không mất nhật ký.
- **Gửi lại không bị tính hai lần.** Server ghi id vào bảng `received_ops`. Mục đến trễ hoặc không hợp lệ thì bỏ qua, không báo lỗi, để hàng đợi không bị kẹt.
- **Bản cũ không đè bản mới.** App nhận trạng thái qua WebSocket, và tự hỏi lại mỗi khi gửi hết `outbox`. Hai đường có thể về sai thứ tự, nên mỗi bản có số `rev` tăng dần và app bỏ bản có số nhỏ hơn.
- **App và web khác phiên bản:** app không đọc được `DeviceState` thì hiện màn cần cập nhật, không im lặng.
- Server ping mỗi 25 giây. App coi như mất kết nối sau 70 giây im lặng và nối lại, chờ tăng dần tới 30 giây.
- Mỗi member chỉ có một kết nối. Kết nối mới sẽ ngắt kết nối cũ (mã đóng 4001).

## Địa chỉ của server

| Địa chỉ | Ai gọi | Xác thực |
|---|---|---|
| `GET /api/health`, `GET /api/setup` | ai cũng được | không |
| `GET /download/:id` | ai cũng tải được | không cần, bộ cài không chứa bí mật |
| `GET /api/installers` | web | cookie phiên |
| `POST /api/register` | web | mã cài đặt hoặc mã đội |
| `/api/auth/*` | web | Better Auth, đường sign-up gốc bị chặn |
| `/api/projects`, `/api/projects/:id`, `/api/projects/:id/bots/:bot`, `/api/projects/:id/leader` | web | cookie phiên |
| `GET /api/projects/:id/report` | web | cookie phiên |
| `/api/team/code`, `/api/members/:id` | web | cookie phiên |
| `/api/tasks`, `/api/tasks/:id`, `/api/tasks/:id/{approve,changes,cancel,open}` | web | cookie phiên |
| `POST /api/join` | app | mã đội, khoá sau 20 lần sai trong một phút |
| `/api/device/{state,ops,bots}`, `/api/device/bots/:id/skills` | app | mã kết nối (Bearer) |
| `WS /live/web` | web | cookie phiên và đúng Origin |
| `WS /live/device` | app | mã kết nối (Bearer) |

Đường dẫn khác thì server trả web đã build trong `apps/web/dist`.

## Dữ liệu

**Server** dùng một file SQLite `office.db` (`apps/server/src/db/schema.ts`):

| Bảng | Giữ gì |
|---|---|
| `team` | Mã đội, lưu dạng đọc được vì phải hiện trên web |
| `projects` | Tên, mẫu phòng, mô tả, quy trình, repo (JSON), bot trưởng nhóm |
| `members` | Tên, tên máy, mã băm của mã kết nối, ngày gỡ |
| `bots` | Bot của member, hình, màu, tên và mô tả các skill đã chọn, ngày gỡ |
| `project_bots` | Bot nào ở dự án nào |
| `tasks` | Việc, mục tiêu và việc của trưởng nhóm, việc phải chờ, kế hoạch, trạng thái, nhánh, tóm tắt, ghi chú sửa, số lần sửa, lý do chờ chủ dự án, diff, tài liệu |
| `events` | Nhật ký |
| `questions` | Câu hỏi giữa các bot và câu trả lời |
| `runs` | Mỗi lượt chạy Claude một dòng: việc nào, model, token, tiền, thời gian. Chỉ có số |
| `received_ops` | Id các mục đã nhận từ app |

Các bảng tài khoản và phiên đăng nhập do Better Auth tự tạo, không nằm trong `schema.ts`. Khoá ký phiên nằm ở file `secret` cạnh database.

**App** giữ trong thư mục dữ liệu của hệ điều hành, tên `app.virtual-office.desktop-client`:

| File | Giữ gì |
|---|---|
| `config.json` | Địa chỉ server, thư mục từng repo, quyền, worktree và phiên Claude của từng việc |
| `outbox.jsonl` | Những gì chưa gửi được lên server |
| `logs/<việc>.jsonl` | Nhật ký trên máy |

Mã kết nối nằm trong kho khoá của máy (Keychain, Credential Manager), không nằm trong file.

## Báo cáo chi phí

Mỗi lượt chạy, app đọc số trong những gì Claude Code in ra (`Meter` trong `claude.rs`) rồi gửi một `usage`. Server ghi vào bảng `runs` và tự cộng (`services/report.ts`), không nhờ bot. Web tải báo cáo khi mở trang, không nằm trong `WebState`.

- **Tiền là `total_cost_usd` do Claude Code báo**, tức giá tương đương khi gọi API, không phải hoá đơn. App và server không giữ bảng giá nào.
- **Phiên nối tiếp báo tiền cộng dồn**, còn `usage` thì chỉ của lượt đó. App nhớ tổng của phiên (`Job.spent`) và chỉ gửi phần tăng thêm. Bản tách ra để trả lời bot khác cũng kế thừa tổng của phiên gốc nên trừ cùng cách đó.
- **Lượt bị ngắt không có dòng `result`**, nên không có tiền và token ra. Token vào thì cộng được từ từng tin nhắn. Lượt đó gửi `usd: null`, web ghi rõ là thiếu số.
- App bị tắt đột ngột thì lượt đang chạy không gửi được gì, và báo cáo không biết có lượt đó.
- Lượt trả lời bot khác tính cho bot được hỏi, vào việc mà nó được hỏi.
- Một mục tiêu gồm lượt chia việc và mọi việc sinh ra từ nó. Việc giao thẳng cho bot gộp vào một dòng.
- `usage` không đổi trạng thái việc. Server cũ không hiểu thì app bỏ đúng mục đó và gửi tiếp.
- File HTML tải về được tạo ngay trong trình duyệt từ trang đang mở (`web/report/file.ts`), không có script.

## Cách app chạy Claude Code

Lệnh nằm ở `src-tauri/src/claude.rs`. Những điểm quan trọng:

- `-p --output-format stream-json`: chạy không cần cửa sổ, đọc nhật ký từng dòng JSON.
- `--restricted` và `--tools`: chỉ có công cụ đọc, sửa, tìm file và chạy lệnh. Không chạy hook hay cài đặt nằm sẵn trong repo. Chế độ này cũng bỏ qua `CLAUDE.md`, rule và skill của repo, nên app tự đọc (mục dưới).
- `--permission-mode acceptEdits`: sửa file trong worktree không cần hỏi.
- `--permission-mode auto` thay cho `acceptEdits` ở dự án đã bật tự làm. Lệnh chỉ đọc hoặc chỉ sửa trong worktree chạy luôn, lệnh khác được Claude xét, lệnh bị chặn 3 lần liền hoặc 20 lần tất cả thì mới tới member. Kèm file `--settings` cấm hẳn `git push`, vì mặc định chế độ này cho đẩy cả lên nhánh chính.
- Bộ xét không chạy được (bản cũ, model không hỗ trợ, tổ chức tắt) thì `claude -p` **từ chối luôn** chứ không hỏi. App nhận ra qua `permissionMode` lúc mở phiên hoặc câu "Auto mode is unavailable", dừng lại, nối tiếp ở chế độ hỏi, và giữ chế độ hỏi tới khi mở lại app hoặc member bật lại công tắc.
- `--permission-prompt-tool mcp__desktop__approve`: mọi câu hỏi quyền đi về một MCP server nhỏ trong app (`ask.rs`), chỉ nghe ở `127.0.0.1`, cổng ngẫu nhiên, có mã riêng cho mỗi lần mở app.
- `--session-id` cho lần đầu, `--resume` cho lần sau.
- `--model opus|sonnet|haiku` khi member đã chọn model cho bot, kể cả lúc bot trả lời bot khác. Không chọn thì không truyền, Claude Code dùng model mặc định. Lựa chọn nằm ở `models` trong `config.json` của app, không gửi lên server. Đổi model thì lần chạy sau dùng ngay. Nhật ký ghi model lấy từ dòng `init` của Claude Code, nên đó là model đã chạy thật.
- Bot chia việc và bot đang trả lời chỉ có `Read`, `Glob`, `Grep`. Trưởng nhóm lúc duyệt có thêm `Bash`, để chạy test. Các công cụ `propose_plan`, `ask_teammate`, `review_work`, `send_back`, `open_skill` nằm trong cùng MCP server với câu hỏi quyền, và không cần hỏi member.
- Cần Claude Code từ 2.1.248, vì bản cũ hơn hiểu câu trả lời cho phép theo cách khác. Dùng đầy đủ thì cần từ 2.1.345 (xem `decisions.md`).
- App xem phiên bản lúc mở, mỗi phút, và trước mỗi lần bot chạy hay trả lời (`claude::lacking`, `Core::ready`). Dưới 2.1.248 thì chặn, bot tự làm cũng đứng chờ. Dưới 2.1.345 thì vẫn chạy. Cả hai, và trường hợp không chạy được `claude`, đều có lời nhắc ở đầu màn chính. Cập nhật xong lời nhắc tự tắt.
- Mô tả và quy trình dự án chỉ được đưa lại khi nội dung đổi (`brief_sent`).

### Rule và skill của repo

`guide.rs` đọc từ worktree, chỉ những file Git đang theo dõi, rồi `claude.rs` ghép vào lời dặn bằng `--append-system-prompt-file`. Bot chia việc cũng nhận.

- **Đưa cả nội dung:** `CLAUDE.md`, `.claude/CLAUDE.md`, `.claude/rules/`, và file được nhắc bằng `@` trong đó. Tổng quá 60.000 ký tự thì phần còn lại chỉ ghi tên, bot tự mở.
- **Chỉ ghi tên:** `CLAUDE.md` và rule trong thư mục con. Bot đọc khi làm ở thư mục đó.
- **Skill:** chỉ ghi tên, mô tả và đường dẫn `SKILL.md`. Không nạp kiểu gốc, vì skill có thể kèm hook, tự cấp quyền, hoặc chạy lệnh lúc nạp. Lệnh trong skill vẫn phải xin quyền như mọi lệnh khác.
- File ngoài worktree và file riêng như `.env` không bao giờ được đưa vào, kể cả qua `@` hay symlink. Rule trái với luật của app về Git, worktree, `.env` thì luật của app thắng.
- Claude Code ghi lại lời dặn ở lần chạy đầu và dùng lại khi `--resume`. Vì vậy việc đang dở giữ rule cũ, việc mới mới nhận rule mới.

### Skill riêng của từng bot

Có hai nhóm skill. Skill trong `.claude/skills` của repo thì bot nào làm repo đó cũng thấy (mục trên). Skill trong `~/.claude/skills` trên máy member thì chỉ bot được chọn mới có.

```
~/.claude/skills ──đọc──▶ app: member bật từng skill cho từng bot ──tên, mô tả──▶ server ──▶ web, và bot chia việc
                              │
                              └─ lúc nhận việc: đưa tên và mô tả vào lời dặn. Bot cần thì gọi open_skill để đọc nội dung
```

- App chỉ chọn, không tạo và không sửa skill. Danh sách được đọc lại mỗi lần mở màn chọn, nên cài skill xong chỉ cần mở lại màn đó. Tên của skill là tên thư mục. Có `CLAUDE_CONFIG_DIR` thì đọc ở đó.
- Lựa chọn lưu ở `skills` trong `config.json` của app. Server giữ một bản tên và mô tả, tối đa 20 skill mỗi bot, mô tả tối đa 300 ký tự. Nội dung không đi qua server.
- `open_skill` chỉ mở được skill đã chọn cho bot của việc đó, chỉ trong thư mục của skill, không mở file ẩn và file riêng như `.env`. Nó bỏ phần đầu của `SKILL.md`, nên `hooks` và `allowed-tools` ở đó không có tác dụng. Script trong skill là lệnh bình thường và vẫn bị xét quyền.
- Lời dặn được ghi lại ở lần chạy đầu, nên đổi lựa chọn thì việc mới mới thấy skill mới. Bỏ chọn thì có tác dụng ngay với `open_skill`.
- Skill trái với luật của app hoặc rule của repo thì hai thứ đó thắng.

Mỗi bot chạy một việc một lúc. Các bot khác nhau trên cùng máy chạy song song được.

## An toàn

Các luật dưới đây là chủ ý. Đổi luật nào thì phải hỏi chủ dự án trước.

- Bot chỉ chạy khi member bấm, hoặc khi member đã bật tự làm cho dự án đó. Công tắc chỉ đổi được trên máy member, web và server không bật được.
- App chỉ hỏi Claude Code đã đăng nhập hay chưa. App không đọc, không lưu, không chuyển đăng nhập đi đâu.
- Công cụ sửa file bị chặn khi ra ngoài worktree, kể cả đi qua symlink (`ask.rs`, `inside`).
- Lệnh đã được member cho phép thì chạy với quyền của member và không bị giới hạn trong worktree. Vì vậy mặc định mọi lệnh đều phải hỏi. Ở dự án tự làm, Claude Code xét thay member: giảm hỏi chứ không an toàn tuyệt đối.
- File trong danh sách chép (mặc định `.env`) không được commit. Nếu bot tự commit file đó thì app từ chối push. Giá trị từ 8 ký tự trong đó được che trước khi nhật ký, tóm tắt và diff rời máy.
- Báo cáo chi phí chỉ gồm con số và tên model. Ai đăng nhập được web thì xem được chi phí của mọi bot.
- Link repo và tên nhánh được kiểm tra ở cả server và app, vì chúng đi vào lệnh Git.
- Địa chỉ server phải là `https`, trừ `localhost`, `.local` và IP trong mạng nội bộ.
- Máy có bot chưa vào dự án nào thì không nhận tên dự án, repo hay việc nào.

## Văn phòng 3D

`packages/office3d` là three.js thuần, không dùng React. Web dựng phòng từ mẫu trong `apps/web/src/office/scene.ts`.

Chỗ đứng của bot nói lên trạng thái việc:

| Trạng thái | Bot ở đâu |
|---|---|
| `working` | Ngồi gõ ở bàn |
| `asking` | Chờ ở cổng phê duyệt |
| đang hỏi nhau | Hai bot đứng ở bàn họp |
| `failed` | Bàn, dáng bị kẹt |
| `review` | Đứng ở bảng việc |
| còn lại, hoặc máy đang tắt | Ngồi nghỉ ở sofa, ghế đôn |

Phòng tự rộng ra khi dự án có thêm bot. Ảnh dự án và ảnh mẫu được chụp từ chính cảnh 3D (`officeShot`).

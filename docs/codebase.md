# Codebase

Kho pnpm chứa ba chương trình trong `apps/` và ba gói dùng chung trong `packages/`.

## Thư mục

```
apps/
  web/              Trang web: React 19, Vite 8, React Router 8, Zustand 5
  server/           Máy chủ: Node 24, Hono 5, ws, SQLite + Drizzle, Better Auth
  desktop-client/   App trên máy member: giao diện React, phần lõi Rust (Tauri 2)
packages/
  shared/           Kiểu dữ liệu, kiểm tra bằng Zod, đọc link repo, đọc markdown
  ui/               Nút, hàng, nhật ký, khung xem code, màu sắc, icon
  office3d/         Văn phòng, đồ đạc và nhân vật 3D, viết bằng three.js thuần
e2e/                Thử trọn một việc với Claude giả, lệnh xem thử, và quay video demo (video/)
docs/               Tài liệu. user-guide.html được tạo từ docs/src. images/ là ảnh của README, mỗi ảnh có bản sáng và tối
design/             Bản preview v1, v2, v3 và trang kiến trúc, chỉ để tham khảo. Riêng glass-icons là nơi tạo icon kính
```

### Server: `apps/server/src`

| File | Việc |
|---|---|
| `app.ts` | Ghép mọi thứ: bảo mật, đăng ký, địa chỉ, WebSocket, trả file web |
| `routes/web.ts`, `routes/device.ts` | Địa chỉ cho web và cho app. Chỉ đọc dữ liệu vào rồi gọi service |
| `routes/read.ts` | Kiểm tra body bằng Zod |
| `services/tasks.ts` | Giao việc, mục tiêu, việc nối tiếp, câu hỏi giữa các bot, chuyển trạng thái, nhận tin từ app |
| `services/lead.ts` | Bot trưởng nhóm: chọn, giao duyệt, ghép, trả việc về. `settle()` xem lại mọi việc sau mỗi thay đổi |
| `services/report.ts` | Cộng chi phí theo bot, mục tiêu, model, và chi phí của một việc |
| `services/members.ts` | Mã đội, member, bot, thêm bot vào dự án |
| `services/projects.ts` | Dự án |
| `services/errors.ts` | `UserError`: lỗi có câu tiếng Việt hiện thẳng cho người dùng |
| `live/hub.ts` | Giữ các kết nối WebSocket, đẩy trạng thái |
| `db/schema.ts`, `../drizzle/` | Bảng dữ liệu và các lần nâng cấp |
| `auth.ts`, `reset-password.ts`, `env.ts` | Tài khoản, đổi mật khẩu, cấu hình |

### Web: `apps/web/src`

| Thư mục | Đường dẫn | Màn hình |
|---|---|---|
| `account/` | `/register`, đăng nhập | Đăng ký, đăng nhập |
| `projects/` | `/`, `/new` | Danh sách dự án, tạo dự án từ mẫu |
| `office/` | `/p/:pid` | Văn phòng 3D, ô giao việc, cửa sổ việc của từng bot |
| `board/` | `/p/:pid/tasks`, `/tasks/new` | Bảng việc, giao việc |
| `task/` | `/p/:pid/tasks/:id` | Kết quả, tài liệu (`Docs.tsx`), nhật ký, code, duyệt |
| `team/` | `/p/:pid/team`, `/connect`, `/machine/:id`, `/:id` | Bot, thêm bot vào các dự án, chọn trưởng nhóm, mã đội, máy của member |
| `report/` | `/p/:pid/report` | Báo cáo chi phí, tải thành file HTML (`file.ts`). Kiểu nằm riêng ở `report.css` vì file tải về cũng dùng |
| `project/` | `/p/:pid/settings` | Tên, mô tả, quy trình, repo |

- `store.ts`: trạng thái, WebSocket, và `scope()` lọc dữ liệu theo dự án đang mở. Trang trong dự án dùng `useData()` và `useGo()`, trang ngoài dùng `useAll()`.
- `team/Connect.tsx`: trang Kết nối máy, có link tải app và hướng dẫn. Ảnh lấy thẳng từ `docs/src/shots`, nên chụp lại ảnh hướng dẫn thì trang này cũng mới theo (cần `pnpm build`).
- `api.ts`: gọi server, lỗi luôn là một câu tiếng Việt.
- `frame.tsx`: các khung trang `Page`, `Bare`, `Plain`.

### deskmate-client: `apps/desktop-client`

Giao diện ở `src/`:

| Thư mục | Màn hình |
|---|---|
| `setup/` | Kết nối, kiểm tra máy, chọn thư mục code |
| `bots/` | Danh sách bot, thêm và sửa bot, chọn kỹ năng cho bot, hỏi có để bot tự làm khi vào dự án mới |
| `work/` | Nhận việc, xem bot làm, trả lời xin quyền, trả lời bot khác |
| `folders/` | Thư mục code, worktree, file riêng cần chép |
| `rules/` | Bật bot tự làm cho từng dự án, và khi nào bot phải hỏi |

`store.ts` giữ trang đang mở và `View` do phần lõi gửi lên. `bridge.ts` là chỗ duy nhất gọi phần lõi.

Phần lõi ở `src-tauri/src/`:

| File | Việc |
|---|---|
| `core.rs` | Bộ não: trạng thái, một việc từ lúc nhận tới lúc nộp, mọi lệnh giao diện gọi (`call`) |
| `claude.rs` | Mở Claude Code, đọc nhật ký, kiểm tra phiên bản và đăng nhập |
| `guide.rs` | Đọc `CLAUDE.md`, rule và skill của repo để đưa cho bot |
| `skill.rs` | Skill riêng của từng bot: đọc `~/.claude/skills`, lưu lựa chọn, công cụ `open_skill` |
| `auto.rs` | Bot tự làm: chọn việc và câu hỏi để tự nhận, và khi nào để Claude tự xét lệnh |
| `ask.rs` | Nhận câu hỏi quyền từ Claude Code qua MCP, xếp loại lệnh |
| `team.rs` | Các bot phối hợp: chia mục tiêu, bàn giao giữa hai việc, hỏi và trả lời nhau |
| `lead.rs` | Bot trưởng nhóm: đề bài duyệt, ghép, báo cáo, và công cụ `review_work`, `send_back` |
| `worktree.rs` | Git: nhận ra repo, clone, worktree, ghép nhánh, commit, push, dọn |
| `link.rs` | Nối với server, gửi outbox |
| `state.rs` | Những gì lưu trong `config.json`, và kiểu dữ liệu nhận từ server |
| `shell.rs` | Chạy lệnh ngoài với đúng PATH, dừng cả nhóm tiến trình |
| `secrets.rs` | Kho khoá của máy |
| `lib.rs` | Phần Tauri: cửa sổ, tray, menu, thông báo |

`core.rs` không phụ thuộc Tauri. Nhờ vậy `examples/bridge.rs` chạy được đúng phần lõi đó qua HTTP, để mở giao diện trong trình duyệt và để kiểm thử.

## Muốn đổi gì thì sửa ở đâu

| Muốn | Sửa |
|---|---|
| Thêm trường cho dự án, bot, việc | `packages/shared/src/index.ts`, `db/schema.ts` (rồi tạo migration), service tương ứng, và `state.rs` nếu app cần dùng |
| Thêm trạng thái việc | `Status` và `STATUS` trong shared, `services/tasks.ts`, `phrase` và `RANK` trong `web/store.ts`, `plan` trong `scene.ts`, `waits` trong `desktop-client/src/store.ts`, các danh sách trạng thái trong `core.rs` |
| Thêm lệnh cho giao diện app | Nhánh mới trong `Core::call` (`core.rs`), gọi bằng `call('tên', {...})` |
| Đổi cách bot chia việc, bàn giao, hỏi nhau | `goal()`, `context()`, `tools()` trong `team.rs`; `planner()`, `answerer()` trong `claude.rs` |
| Đổi cách trưởng nhóm duyệt, ghép, báo cáo | Đề bài trong `lead.rs`, `leader()` trong `claude.rs` |
| Đổi số lần sửa trước khi hỏi chủ dự án | `MAX_FIXES` ở cả `shared` và `lead.rs` |
| Đổi điều bot được dặn | `role()` trong `claude.rs`, `brief()` trong `state.rs`, chỗ ghép `prompt` trong `core.rs` |
| Đổi rule, skill nào của repo được đưa cho bot | `guide.rs` |
| Đổi số liệu của một lượt chạy | `Meter` trong `claude.rs`, op `usage` và `Report` trong shared, bảng `runs`, `services/report.ts` |
| Thêm model cho member chọn | `MODELS` ở cả `claude.rs` và `BotForm.tsx` |
| Đổi nơi tìm skill, hoặc cách bot dùng skill riêng | `dir()`, `intro()`, `open()` trong `skill.rs` |
| Đổi cách tìm bộ cài để tải | `services/installers.ts` trên server, `apps/desktop-client/publish.mjs` |
| Đổi độ dài mật khẩu tối thiểu | `MIN_PASSWORD` trong shared |
| Đổi luật hỏi quyền | `classify()` trong `ask.rs` và `Core::ask` |
| Đổi khi nào bot tự nhận việc | `next()` và `stuck()` trong `auto.rs`, `stuck` trong `desktop-client/src/store.ts` |
| Đổi lệnh bị cấm hẳn ở chế độ tự xét | `AUTO` trong `claude.rs` |
| Thêm mẫu văn phòng | `TEMPLATES` trong shared, `OFFICES` trong `apps/web/src/office/scene.ts` |
| Thêm đồ đạc 3D | `ASSETS` trong `packages/office3d/src/models.js`: `size`, `slots` (chỗ bot đứng), `make()` |
| Thêm hình bot | `SHAPES` trong shared và `makeAgent` trong `models.js` |
| Đổi màu, kiểu nút | `packages/ui/src/style.css`, biến ở đầu file cho cả nền sáng và tối |
| Đổi icon kính ở các màn đầu tiên | `design/glass-icons/make.mjs`: hình ở `ICONS`, kiểu đang dùng ở `USED`. Chạy `node design/glass-icons/make.mjs` thì nó ghi vào `packages/ui/src/glass`, đừng sửa thẳng file SVG. Trong code dùng `<Glass name="login" />` |
| Đổi nội dung hướng dẫn | `docs/src/make.mjs`, không sửa thẳng `user-guide.html` |

### Đổi bảng dữ liệu

```bash
pnpm --filter @vo/server db:generate
```

Lệnh tạo file mới trong `apps/server/drizzle/`. Server tự chạy nâng cấp khi khởi động. Không sửa file migration cũ, vì máy đang dùng đã chạy rồi.

### Đổi dữ liệu giữa server và app

Member cập nhật app chậm hơn server, nên giữ tương thích:

- Trường mới trong `state.rs` phải có `#[serde(default)]`.
- Bỏ hoặc đổi tên trường bắt buộc sẽ làm app cũ hiện màn cần cập nhật. Chỉ làm khi thật sự cần.
- Kiểu Rust không tự sinh từ TypeScript. Sửa một bên thì phải sửa bên kia bằng tay.

## Quy ước

- **Tên bằng tiếng Anh:** thư mục, file, biến, tên app. **Câu chữ trên giao diện, thông báo lỗi và ghi chú trong code bằng tiếng Việt.** Lời dặn cho Claude trong code là tiếng Anh.
- Ghi chú trong code giải thích vì sao, không nhắc lại code làm gì.
- Code viết gọn, một file một nhiệm vụ. Không thêm lớp trung gian khi chưa cần.
- Import trong TypeScript ghi rõ đuôi `.ts`, `.tsx`. Node chạy thẳng TypeScript của server và shared, nên không dùng `enum`, `namespace` hay tham số constructor có `private`.
- Dữ liệu từ ngoài vào server luôn qua Zod (`read`). Lỗi cho người dùng thì ném `UserError`.
- Sau mỗi lần ghi dữ liệu ở route phải gọi `hub.changed()`, nếu không web và app sẽ không thấy thay đổi.
- Trong Rust, lỗi là `Result<_, String>` với câu tiếng Việt. Không giữ khoá `Mutex` qua `await`.
- Hai hàm `repoKey` (TypeScript) và `repo_key` (Rust) phải cho cùng kết quả.

## Giao diện

Phong cách chủ dự án đã chọn:

- Mỗi màn một việc, một nút chính màu đen (`Cta`). Ít nút, ít ô nhập.
- Nội dung nằm giữa, không trải rộng hết màn hình.
- Chỉ bắt buộc những thông tin thật sự cần.
- Có cả nền sáng và tối, theo máy.
- Câu chữ ngắn, đời thường. Tránh thuật ngữ khi có từ dễ hiểu hơn.
- Dùng lại thành phần trong `@vo/ui` trước khi viết mới.

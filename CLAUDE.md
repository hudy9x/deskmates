# Virtual Office

Văn phòng 3D để một đội 6 người giao việc cho bot. Web giao và duyệt việc. Bot là Claude Code chạy trên máy từng member, bằng gói Claude của chính họ, qua app Desktop Client. Ưu tiên hiện tại: **đơn giản**.

Trả lời người dùng bằng tiếng Việt, ngắn và dễ hiểu.

## Đọc thêm khi cần

- Luồng việc, đồng bộ, API, dữ liệu, an toàn: `docs/architecture.md`
- File nào làm gì, muốn đổi thì sửa ở đâu: `docs/codebase.md`
- Lệnh, cổng, kiểm thử, lỗi hay gặp: `docs/development.md`
- Máy chủ, đóng gói app: `docs/deployment.md`
- Vì sao làm vậy, đang tới đâu, còn thiếu gì: `docs/decisions.md`

Đọc `docs/decisions.md` trước khi đề xuất đổi kiến trúc hoặc thêm tính năng lớn.

## Cấu trúc

```
apps/web              React 19, Vite 8, React Router 8, Zustand 5
apps/server           Node 24 chạy thẳng TypeScript, Hono 5, ws, SQLite + Drizzle, Better Auth
apps/desktop-client   src/ giao diện React; src-tauri/src/ phần lõi Rust (Tauri 2)
packages/shared       Kiểu dữ liệu và Zod dùng chung
packages/ui           Nút, nhật ký, khung xem code, màu sắc
packages/office3d     Văn phòng và nhân vật 3D, three.js thuần
e2e                   Thử trọn luồng với Claude giả, và pnpm demo
design                Bản preview cũ, chỉ để tham khảo
```

Luồng một việc: web tạo việc → server đẩy tới app → member bấm nhận, hoặc bot tự nhận nếu member đã bật → app tạo worktree và chạy `claude -p` → bot xin quyền thì hỏi member → app commit, push nhánh, nộp diff → web duyệt hoặc yêu cầu sửa.

Các bot phối hợp: giao **mục tiêu** cho cả đội → một bot đề xuất kế hoạch → web duyệt thì tạo các việc nối nhau (`waiting` tới khi việc trước được duyệt). Dự án có **bot trưởng nhóm** (`projects.leader`) thì nó chia việc, duyệt từng việc thay chủ dự án (`check`), ghép code (`join`) rồi báo cáo (`report`). Chủ dự án chỉ duyệt kế hoạch và kết quả. Bot hỏi bot qua server, member bên kia bấm hoặc đã bật tự làm thì bot của họ mới trả lời.

File quan trọng nhất:

- `packages/shared/src/index.ts`: mọi kiểu dữ liệu, trạng thái việc, tin nhắn giữa ba phần.
- `apps/server/src/services/tasks.ts`: luật chuyển trạng thái. `services/lead.ts`: việc của trưởng nhóm. `live/hub.ts`: đẩy trạng thái.
- `apps/desktop-client/src-tauri/src/core.rs`: điều khiển một việc từ lúc nhận tới lúc nộp. `claude.rs`: cách gọi Claude Code. `ask.rs`: hỏi quyền. `auto.rs`: bot tự làm. `guide.rs`: đọc rule và skill của repo. `skill.rs`: skill riêng của từng bot. `team.rs`: các bot phối hợp. `lead.rs`: bot trưởng nhóm. `worktree.rs`: Git.
- `apps/web/src/store.ts` và `office/scene.ts`: dữ liệu của web, và bot đứng ở đâu theo trạng thái.

## Lệnh

```bash
pnpm dev              # server + web, http://localhost:5175
pnpm dev:desktop      # Desktop Client
pnpm demo             # cả hệ thống với bot giả, cần build web và bridge trước
pnpm typecheck && pnpm test
pnpm test:rust
pnpm test:e2e         # cần build bridge trước
cargo build --example bridge --manifest-path apps/desktop-client/src-tauri/Cargo.toml
node e2e/video/leader.mjs   # quay video demo với bot giả, ra docs/NN-leader-demo.mp4 (mỗi chức năng một kịch bản)
```

`pnpm test:real` và `pnpm test:real:lead` dùng Claude thật và tốn lượt của người dùng: hỏi trước khi chạy.

Xong việc thì tối thiểu chạy `pnpm typecheck && pnpm test`. Sửa server, `shared` hoặc luồng việc thì chạy thêm `test:e2e`. Sửa Rust thì chạy `test:rust`, build lại bridge rồi `test:e2e`; quên build lại là đang thử bản cũ.

## Luật không được phá

- Bot chỉ chạy khi member bấm trên máy của họ, hoặc khi member đã bật "Bot tự làm" cho dự án đó, cũng trên máy của họ. Web và server không bật được công tắc này. Không thêm cách khởi động bot từ web.
- App không đọc, không lưu, không chuyển đăng nhập Claude. Chỉ hỏi đã đăng nhập hay chưa.
- Bot không sửa file ngoài worktree. File riêng như `.env` không được commit, và giá trị trong đó phải được che trước khi rời máy.
- Skill riêng của bot: app chỉ cho chọn skill có sẵn trên máy, không tạo, không nạp kiểu gốc. Nội dung skill không gửi lên server, chỉ tên và mô tả.
- Link repo và tên nhánh đi vào lệnh Git, nên phải kiểm tra ở cả server và app.
- Trưởng nhóm chỉ duyệt việc của một mục tiêu mà chủ dự án đã duyệt kế hoạch. Sửa 2 lần chưa đạt thì phải hỏi chủ dự án. Code luôn nằm ở nhánh riêng, không bot nào gộp vào nhánh chính.

## Dễ sai

- Route của server ghi dữ liệu xong phải gọi `hub.changed()`, không thì web và app không thấy gì.
- Kiểu dữ liệu có hai bản: TypeScript trong `shared` và Rust trong `state.rs`. Đổi một bên thì sửa bên kia. Trường mới trong Rust cần `#[serde(default)]` để app cũ và server cũ vẫn chạy.
- Đổi bảng: sửa `db/schema.ts`, chạy `pnpm --filter @vo/server db:generate`. Không sửa migration cũ.
- Đổi cách gọi Claude thì sửa cả bản giả `e2e/bin/claude`.
- Ghi dữ liệu làm đổi trạng thái việc, bot hoặc trưởng nhóm thì gọi `settle()`, không thì việc sau không mở và trưởng nhóm không được giao duyệt.
- Server chạy thẳng TypeScript: import phải có đuôi `.ts`, không dùng `enum` hay `namespace`.
- Sửa web thì phải `pnpm build` mới thấy ở cổng 8787 và trong demo.
- `docs/user-guide.html` là file được tạo ra. Sửa `docs/src/make.mjs` rồi chạy `node docs/src/make.mjs`.
- Phiên bản app nằm ở hai file: `tauri.conf.json` và `Cargo.toml`.

## Quy ước

- Tên thư mục, file, biến, app bằng tiếng Anh. Chữ trên giao diện, thông báo lỗi và ghi chú trong code bằng tiếng Việt. Lời dặn cho Claude trong code bằng tiếng Anh.
- Giao diện: mỗi màn một việc, một nút chính, ít ô nhập, nội dung ở giữa và không trải rộng, có cả nền sáng và tối. Dùng lại thành phần trong `@vo/ui`.
- Lỗi cho người dùng là một câu tiếng Việt: `UserError` trên server, `Err(String)` trong Rust.
- Code phải chạy được trên cả macOS và Windows, dù hiện chỉ thử trên macOS.

## Giữ tài liệu đúng

Đổi kiến trúc, luồng việc, lệnh hay cổng thì sửa file tương ứng trong `docs/` ngay trong lần đó. Có quyết định mới hoặc xong một mục còn thiếu thì cập nhật `docs/decisions.md`. Xong mỗi chức năng thì thử rồi quay một video demo vào `docs/`, cách làm ở `docs/development.md`. File này chỉ giữ những gì cần cho mọi phiên, chi tiết để trong `docs/`.

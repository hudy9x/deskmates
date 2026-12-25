# Virtual Office

Văn phòng 3D để một đội giao việc cho bot. Bạn giao và duyệt việc trên web. Bot là Claude Code, chạy trên máy của từng member qua app Desktop Client, bằng gói Claude của chính họ. Giao từng việc cho một bot, hoặc giao một mục tiêu để các bot chia nhau làm.

- **Web** (`apps/web`): dự án, văn phòng 3D, giao việc, duyệt.
- **Server** (`apps/server`): lưu dữ liệu và chuyển tin.
- **Desktop Client** (`apps/desktop-client`): chạy bot trong worktree riêng, hỏi quyền, đẩy nhánh lên repo.

## Xem thử, không cần Claude

Cần Node 24, pnpm, Git và Rust.

```bash
pnpm install && pnpm build && cargo build --example bridge --manifest-path apps/desktop-client/src-tauri/Cargo.toml
```

```bash
pnpm demo
```

Địa chỉ và tài khoản thử hiện trong cửa sổ lệnh. Dữ liệu nằm trong thư mục tạm, bot là bot giả.

## Chạy thật

```bash
pnpm install && pnpm build && pnpm start
```

Mở `http://localhost:8787` và đăng ký. Mở từ máy khác thì cần thêm **mã cài đặt** đang hiện trong cửa sổ server. Các bước tiếp theo có ảnh trong [docs/user-guide.html](docs/user-guide.html).

## Trước khi cho cả đội dùng

- Ai có mã đội đều kết nối được máy và tạo được tài khoản web. Mọi tài khoản có quyền như nhau.
- Lệnh đã được member cho phép sẽ chạy với quyền của member, nên hãy đọc trước khi bấm.
- App chưa ký và chưa chạy thử trên Windows.

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/user-guide.html](docs/user-guide.html) | Cách sử dụng, có ảnh từng bước |
| [docs/architecture.md](docs/architecture.md) | Các phần nối với nhau thế nào, dữ liệu, an toàn |
| [docs/codebase.md](docs/codebase.md) | File nào làm gì, muốn đổi thì sửa ở đâu, quy ước |
| [docs/development.md](docs/development.md) | Lệnh, cổng, kiểm thử, lỗi hay gặp |
| [docs/deployment.md](docs/deployment.md) | Đưa lên máy chủ, sao lưu, đóng gói app |
| [docs/decisions.md](docs/decisions.md) | Vì sao làm vậy, đang tới đâu, còn thiếu gì |

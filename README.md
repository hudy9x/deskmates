# Deskmates

Văn phòng 3D để một đội giao việc cho bot. Bạn giao và duyệt việc trên web. Bot là Claude Code, chạy trên máy của từng member qua app deskmate-client, bằng gói Claude của chính họ.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/office-dark.webp">
  <img src="docs/images/office-light.webp" alt="Văn phòng 3D trên web, ba bot đang đứng trong phòng, ô giao việc ở dưới">
</picture>

## Cách hoạt động

### 1. Giao việc trên web

Giao một việc cho một bot, hoặc giao một mục tiêu để các bot chia nhau làm. Với mục tiêu, một bot đề xuất kế hoạch trước, bạn duyệt rồi các bot mới bắt đầu.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/plan-dark.webp">
  <img src="docs/images/plan-light.webp" alt="Kế hoạch ba việc nối nhau của một mục tiêu, có nút Duyệt và giao việc">
</picture>

### 2. Bot làm trên máy member

Member bấm nhận thì bot mới chạy, hoặc bật "Bot tự làm" cho từng dự án (mặc định tắt). Bot làm trong một worktree riêng, không đụng vào code đang viết dở. Lệnh cần quyền thì app hỏi ngay trên máy đó.

<table>
  <tr>
    <td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/accept-dark.webp"><img src="docs/images/accept-light.webp" width="260" alt="deskmate-client: màn nhận việc"></picture><br>Nhận việc</td>
    <td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/running-dark.webp"><img src="docs/images/running-light.webp" width="260" alt="deskmate-client: nhật ký khi bot đang làm"></picture><br>Theo dõi bot làm</td>
    <td align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/ask-dark.webp"><img src="docs/images/ask-light.webp" width="260" alt="deskmate-client: bot xin chạy lệnh npm test"></picture><br>Cho phép lệnh</td>
  </tr>
</table>

### 3. Duyệt kết quả

Bot đẩy code lên một nhánh riêng. Bạn xem tóm tắt, tài liệu và code thay đổi trên web, rồi duyệt hoặc yêu cầu sửa. App không tự gộp vào nhánh chính.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/review-dark.webp">
  <img src="docs/images/review-light.webp" alt="Màn duyệt việc, đang mở phần code thay đổi">
</picture>

Mỗi dự án có báo cáo chi phí theo bot, mục tiêu và model. Số tiền là giá tương đương nếu gọi Claude qua API, không phải hoá đơn.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/report-dark.webp">
  <img src="docs/images/report-light.webp" alt="Báo cáo chi phí của một dự án">
</picture>

## Xem thử, không cần Claude

Cần Node 24, pnpm 10, Git và Rust từ 1.90. Lần build Rust đầu tiên mất vài phút.

```bash
git clone https://github.com/hudy9x/deskmates.git && cd deskmates
```

```bash
pnpm install && pnpm build && cargo build --example bridge --manifest-path apps/desktop-client/src-tauri/Cargo.toml
```

```bash
pnpm demo
```

Địa chỉ và tài khoản thử hiện trong cửa sổ lệnh. Dữ liệu nằm trong thư mục tạm, bot là bot giả.

## Chạy thật

**Server và web**, trên macOS hoặc Linux:

```bash
pnpm install && pnpm build && pnpm start
```

Mở `http://localhost:8787` và đăng ký. Mở từ máy khác thì cần thêm **mã cài đặt** đang hiện trong cửa sổ server.

**deskmate-client**, cho máy của từng member: tải bộ cài macOS (chip Apple) hoặc Windows ở trang [Releases](https://github.com/hudy9x/deskmates/releases/latest).

Muốn có nút tải ngay ở trang **Đội → Kết nối máy** trên web thì chép bộ cài vào `apps/server/downloads`, giữ nguyên tên file. Tự đóng gói bằng `pnpm build:desktop`, xem [docs/deployment.md](docs/deployment.md).

Máy member cần Git đã đăng nhập, và Claude Code từ 2.1.248 đã đăng nhập bằng gói của họ.

## Trước khi cho cả đội dùng

- Ai có mã đội đều kết nối được máy và tạo được tài khoản web. Mọi tài khoản có quyền như nhau.
- Lệnh đã được member cho phép sẽ chạy với quyền của member, nên hãy đọc trước khi bấm. Ở dự án bật "Bot tự làm", Claude xét lệnh thay member và vẫn có thể xét sai.
- App chưa ký nên máy sẽ cảnh báo ở lần mở đầu. App chưa chạy thử trên Windows.

## Cấu trúc

| Thư mục | Việc |
|---|---|
| `apps/web` | Dự án, văn phòng 3D, giao việc, duyệt |
| `apps/server` | Lưu dữ liệu và chuyển tin |
| `apps/desktop-client` | Chạy bot trong worktree riêng, hỏi quyền, đẩy nhánh lên repo |
| `packages/` | Kiểu dữ liệu, giao diện và phần 3D dùng chung |

## Tài liệu

| File | Nội dung |
|---|---|
| `docs/user-guide.html` | Cách sử dụng, có ảnh từng bước. GitHub không hiện được trang này, hãy tải kho về rồi mở bằng trình duyệt |
| [docs/architecture.md](docs/architecture.md) | Các phần nối với nhau thế nào, dữ liệu, an toàn |
| [docs/codebase.md](docs/codebase.md) | File nào làm gì, muốn đổi thì sửa ở đâu, quy ước |
| [docs/development.md](docs/development.md) | Lệnh, cổng, kiểm thử, lỗi hay gặp |
| [docs/deployment.md](docs/deployment.md) | Đưa lên máy chủ, sao lưu, đóng gói app |
| [docs/decisions.md](docs/decisions.md) | Vì sao làm vậy, đang tới đâu, còn thiếu gì |

## Giấy phép

[MIT](LICENSE)

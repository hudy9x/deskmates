# Cài đặt và đóng gói

## Server

```bash
pnpm install && pnpm build && pnpm start
```

Mở `http://localhost:8787`, đăng ký bằng email và mật khẩu. Mở từ máy khác thì cần thêm mã cài đặt đang hiện trong cửa sổ server. Người sau đăng ký bằng mã đội.

Server chạy trên macOS hoặc Linux. Lệnh `pnpm start` đặt biến môi trường theo kiểu bash nên không chạy trong cửa sổ lệnh thường của Windows.

### Cho member kết nối qua internet

Qua internet phải dùng `https`. Trong mạng nội bộ thì `http` vẫn chạy, chỉ nên dùng để thử.

Nên đăng ký tài khoản đầu tiên trước khi mở server ra ngoài. Mật khẩu ngắn nhất chỉ 4 ký tự, nên khi mở ra internet thì mọi tài khoản cần mật khẩu dài hơn.

1. Chép `apps/server/.env.example` thành `apps/server/.env`.
2. Đổi `APP_URL` thành tên miền thật, có `https://`.
3. Đặt Caddy phía trước:

   ```
   office.cong-ty.vn {
     reverse_proxy localhost:8787
   }
   ```

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `APP_URL` | `http://localhost:8787` | Địa chỉ mọi người dùng để mở web. Sai thì không đăng nhập được |
| `PORT` | `8787` | Cổng server |
| `DATA_DIR` | `./data`, tức `apps/server/data` | Database và khoá phiên đăng nhập |

### Sao lưu

Sao lưu cả thư mục `apps/server/data`. Database có thể nằm trong ba file (`office.db`, `-wal`, `-shm`), nên tắt server trước khi chép.

### Quên mật khẩu

```bash
pnpm reset-password
```

Chạy ngay trên máy chủ. Mọi nơi đang đăng nhập bằng tài khoản đó sẽ phải đăng nhập lại.

## Máy member

- macOS, hoặc Windows 10, 11. Windows cần [Git for Windows](https://git-scm.com/downloads/win), vì Claude Code dùng bash đi kèm.
- Git đã đăng nhập tài khoản có quyền đẩy nhánh lên repo.
- Claude Code từ 2.1.248, member tự đăng nhập bằng gói của mình.

Đóng cửa sổ chỉ cất app xuống tray, bot vẫn làm tiếp. Tắt hẳn: bấm chuột phải vào biểu tượng ở tray, chọn **Quit**. Bot đang làm dở sẽ dừng, lần sau mở app rồi bấm làm tiếp.

## Đóng gói deskmate-client

1. Tăng số phiên bản ở **hai** file: `apps/desktop-client/src-tauri/tauri.conf.json` và `apps/desktop-client/src-tauri/Cargo.toml`.
2. Chạy:

   ```bash
   pnpm build:desktop
   ```

Bộ cài nằm trong `apps/desktop-client/src-tauri/target/release/bundle/`:

- macOS: `dmg/*.dmg`
- Windows: `nsis/*-setup.exe`

Lệnh này cũng chép bộ cài vào `apps/server/downloads`, và trang **Đội → Kết nối máy** trên web có ngay nút tải. Server nằm ở máy khác, hoặc bộ cài làm từ GitHub, thì chép file vào thư mục đó, giữ nguyên tên. Web luôn đưa ra bản mới nhất của từng loại máy.

Chạy trên máy nào thì ra bộ cài cho máy đó. Không có máy Windows thì đưa kho lên GitHub, vào mục Actions, chọn **deskmate-client**, bấm Run workflow. Hai bộ cài nằm ở cuối trang của lần chạy đó. File ở đó hết hạn sau 90 ngày, nên bản nào phát hành thì đưa lên [Releases](https://github.com/hudy9x/deskmates/releases) với tag `v<phiên bản>`.

App chưa ký bằng tài khoản Apple hay chứng chỉ Windows, nên máy khác sẽ cảnh báo ở lần mở đầu. Trên macOS thì vào Cài đặt hệ thống, Quyền riêng tư & Bảo mật, bấm **Vẫn mở**. Bản macOS được ký tạm (`signingIdentity: "-"`): bỏ dòng này thì macOS báo app bị hỏng và không có nút Vẫn mở. Kiểm tra bằng `codesign -v --deep --strict`.

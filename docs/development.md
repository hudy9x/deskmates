# Phát triển và kiểm thử

Cần Node 24, pnpm 10 và Git. Sửa phần lõi hoặc đóng gói app thì cần thêm Rust 1.90 trở lên và Xcode Command Line Tools (macOS) hoặc Visual Studio Build Tools phần C++ (Windows).

## Lệnh

| Lệnh | Việc |
|---|---|
| `pnpm install` | Cài thư viện |
| `pnpm dev` | Server và web, mở `http://localhost:5175` |
| `pnpm dev:desktop` | Desktop Client bản phát triển |
| `pnpm build` | Build web để server trả ra |
| `pnpm start` | Chạy bản thật ở `http://localhost:8787`, cần `pnpm build` trước |
| `pnpm demo` | Mở cả hệ thống với dữ liệu mẫu và bot giả |
| `pnpm typecheck` | Kiểm tra kiểu TypeScript |
| `pnpm test` | Thử `shared` và `server` |
| `pnpm test:rust` | Thử phần lõi Desktop Client |
| `pnpm test:e2e` | Thử trọn một việc, các tình huống hỏng (`run.mjs`), hai bot phối hợp (`team.mjs`), bot tự làm (`auto.mjs`), bot trưởng nhóm (`lead.mjs`) và những gì chọn riêng cho từng bot: skill, model (`skill.mjs`), và báo cáo chi phí (`report.mjs`), với bot giả. Sáu file chạy cùng lúc được. `node e2e/lead.mjs 2` chỉ chạy phần 2 |
| `pnpm test:real` | Như trên, thu gọn, với Claude Code thật. Tốn lượt dùng của người chạy. `AUTO=1 pnpm test:real` thử dự án đã bật tự làm |
| `pnpm test:real:lead` | Bot trưởng nhóm với Claude Code thật: ba bot, một mục tiêu nhỏ, có cài một lỗi để xem nó duyệt kỹ không. Khoảng 5 phút và 9 lần gọi Claude. Nhật ký và code ở `/tmp/vo-real-lead`. `DRY=1` thì chạy khan với bot giả |
| `pnpm build:desktop` | Đóng gói app, xem [deployment.md](deployment.md) |
| `pnpm reset-password` | Đổi mật khẩu tài khoản web, chạy trên máy chủ |

## Bridge

`demo`, `test:e2e`, `test:real` và lệnh chụp ảnh hướng dẫn dùng `bridge`: đúng phần lõi Rust của app, nhưng không có cửa sổ. Build trước khi chạy, và build lại mỗi khi sửa Rust:

```bash
cargo build --example bridge --manifest-path apps/desktop-client/src-tauri/Cargo.toml
```

Quên build lại thì các lệnh trên vẫn chạy, nhưng chạy với phần lõi cũ.

`demo` và lệnh chụp ảnh hướng dẫn còn cần `pnpm build`, vì server trả web từ `apps/web/dist`.

## Xem thử

```bash
pnpm demo
```

Mọi thứ nằm trong thư mục tạm và bị xoá khi tắt bằng Ctrl+C. Địa chỉ và tài khoản thử được in ra màn hình.

- `pnpm demo --fresh`: chưa cài đặt gì, để đi từ bước đầu tiên.
- `DB=<file.db> pnpm demo`: bắt đầu từ bản chép của một database, file gốc không bị sửa. Database này phải chưa có tài khoản web.

## Claude giả

`e2e/bin/claude` nói chuyện đúng như Claude Code thật. Nội dung việc điều khiển nó làm gì, mỗi dòng một bước:

| Dòng | Việc |
|---|---|
| `do: write <file> <nội dung>` | Viết file |
| `do: run <lệnh>` | Xin quyền rồi chạy lệnh |
| `do: say <câu>` | Nói một câu |
| `do: ask <Bot> \| <câu hỏi>` | Hỏi bot khác và chờ trả lời |
| `do: plan <JSON>` | Nộp kế hoạch cho mục tiêu |
| `do: skill <tên> [file]` | Mở skill riêng của bot rồi nói ra nội dung nhận được |
| `do: open <tên>` | Mở skill nhưng không nói gì, dùng khi quay video |
| `do: tools` | Đọc tên các công cụ app đưa cho |
| `do: sleep <ms>` | Chờ |
| `do: crash` | Dừng đột ngột |

Việc của trưởng nhóm không có người viết đề bài, nên bản giả tìm dòng `check:`, `join:` hoặc `report:` trong tên và mô tả mà nó nhận được. Nhiều bước nối bằng ` && `: `approve <câu>`, `changes <câu>`, `ask_owner <câu>`, `back <việc> | <lời nhắn>`, `run <lệnh>`, `sleep <ms>`. Nhiều dòng `check:` thì mỗi lần duyệt dùng một dòng.

Ở chế độ `auto`, lệnh có chữ `nguy-hiem` bị chặn, chặn đủ 3 lần thì hỏi. Bản giả báo phiên bản 2.1.345, muốn giả bản khác thì ghi số vào file `version` trong `FAKE_DIR`. Biến `FAKE_NO_AUTO=off` giả làm tổ chức tắt chế độ này, `FAKE_NO_AUTO=check` giả làm bộ xét không chạy.

Bản giả báo số liệu như bản thật: mỗi lượt Opus $1, Sonnet $0,5, Haiku $0,25, tiền cộng dồn cả phiên. Trong kịch bản video, thêm `cost` vào một mục của `plays` để đổi số.

Đổi cách gọi Claude trong `claude.rs` thì phải sửa bản giả theo, rồi chạy `pnpm test:real` để chắc bản thật cũng hiểu.

Repo trong bài thử là repo Git trên đĩa. Git được cấu hình để đổi link `github.com/nhom-a/...` sang repo đó, nên bài thử không đụng tới GitHub.

## Cổng

| Cổng | Dùng cho |
|---|---|
| 8787 | Server |
| 5175 | Web khi phát triển |
| 5176 | Giao diện Desktop Client khi phát triển, và trong `pnpm demo` |
| 18800–18812 | `test:e2e` (18800–18809) và `demo` (1881x) |
| 18820, 18821 | `test:real` |
| 18880–18883 | `test:real:lead` |
| 18830–18845 | `lead.mjs` |
| 18850–18852 | `skill.mjs` |
| 18854–18856 | `report.mjs` |
| 18860 trở lên | Quay video demo |
| 18890–18893 | Phòng quay với Claude thật (`e2e/video/live`) |
| 5186, 18840–18842 | Chụp ảnh hướng dẫn |

`pnpm demo` và `pnpm dev:desktop` cùng dùng 5176 nên không chạy cùng lúc được. Cổng 5173 và 5174 được để trống có chủ ý, vì hay bị dự án khác dùng.

## Kiểm tra trước khi coi là xong

| Đã sửa | Chạy |
|---|---|
| TypeScript bất kỳ | `pnpm typecheck && pnpm test` |
| Server, `shared`, hoặc luồng việc | thêm `pnpm test:e2e` |
| Rust | `pnpm test:rust`, build lại bridge, `pnpm test:e2e` |
| `claude.rs`, `ask.rs`, `lead.rs` | thêm `pnpm test:real` hoặc `pnpm test:real:lead`, hỏi người dùng trước vì tốn lượt |
| Giao diện | Mở `pnpm demo` và nhìn ở cả nền sáng và tối |

## Trang hướng dẫn cho người dùng

`docs/user-guide.html` được tạo ra, đừng sửa thẳng. Nội dung nằm trong `docs/src/make.mjs`, ảnh trong `docs/src/shots/`.

```bash
node docs/src/shots.mjs
```

```bash
node docs/src/make.mjs
```

Lệnh đầu chụp lại ảnh từ phần mềm đang chạy, cần Google Chrome. Chỉ sửa chữ thì chạy lệnh sau là đủ.

## Video demo

Xong mỗi chức năng thì quay một video vào `docs/`. Video chỉ nằm trên máy, không đưa vào Git (`.gitignore` bỏ qua `*.mp4`). Tên có số thứ tự theo thời gian quay, số lớn nhất là mới nhất. Phần quay tự đánh số; quay lại một video thì nó lấy số mới và bản cũ bị xoá, nên sửa luôn chỗ tài liệu nhắc tên cũ. Quay với bot giả nên không tốn lượt Claude, còn web, server và app là thật.

```bash
node e2e/video/leader.mjs
```

Cần Google Chrome, `ffmpeg`, `pnpm build` và bridge đã build. Video mới thì viết một kịch bản cạnh `leader.mjs`, `skills.mjs`, `models.mjs`, `report.mjs`, `projects.mjs`, `cli.mjs` và `icons.mjs`: phụ đề (`cap`), bấm gì (`web.click`, `app.<member>.click`), bot giả làm gì (`plays`). Phần quay và ghép nằm ở `studio.mjs`.

Kịch bản đi từ server trống, như `start.mjs`, thì truyền `fresh: true`: kịch bản tự đăng ký, tạo dự án và kết nối app. Ngoài `click` và `type` còn có `key`, `paste`, `scroll`.

**Quay một dự án thật, kéo dài nhiều giờ** thì dùng `e2e/video/live`. Tốn lượt Claude thật, hỏi trước khi chạy.

- `stage.mjs <thư mục>` mở phòng quay: server riêng, một máy member dùng Claude thật, repo GitHub thật. Dữ liệu nằm trong thư mục đó nên tắt đi mở lại vẫn còn. Đặt thư mục ở ngoài repo này, nếu không bot sẽ đọc nhầm `CLAUDE.md` của Virtual Office.
- `do.mjs '<lệnh>'` điều khiển: bấm, ghi phụ đề, chờ bot. `rec.set('live')` quay liền mạch, `rec.set('fast', 12)` ép cả đoạn chờ bot còn 12 giây.
- `costs.mjs <thư mục>` tính chi phí theo từng phần, từng bot. `cut.mjs <thư mục> <tên>.mp4` dựng video vào `docs/`, tự thêm số thứ tự.

Thêm `SNAP=<thư mục>` thì không quay, chỉ chụp các màn có `snap(...)` ở nền sáng và tối, để xem giao diện.

## Lỗi hay gặp

- **Sửa web mà không thấy đổi ở 8787 hay trong demo:** chưa chạy `pnpm build`.
- **Vite báo đã có một dev server của cùng dự án:** một `pnpm demo` hoặc `pnpm dev:desktop` khác đang chạy. Tắt cái đó trước.
- **macOS hỏi mật khẩu sau khi cài lại app:** app chưa ký nên Keychain coi bản mới là app lạ. Tự nhập mật khẩu rồi chọn "Luôn cho phép".
- **App không tìm thấy `claude` hay `git`:** app mở bằng biểu tượng có PATH rất ngắn. `shell.rs` hỏi shell đăng nhập để lấy PATH đầy đủ, chỉnh ở đó.
- **Repo riêng tư không clone được bằng https:** app tự thử lại bằng SSH. Vẫn lỗi thì máy đó chưa có quyền vào repo.

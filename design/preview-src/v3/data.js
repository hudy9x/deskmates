// Câu chuyện mẫu: Tuấn làm backend, Hưng làm frontend, cùng làm Authentication cho Dự án A.
export const WHO = {
  g: { id: 'g', name: 'Điều phối', own: 'Bạn', shape: 'pebble', color: '#CF6A43', acc: '', role: 'Chia việc', pc: 'Máy của bạn' },
  t: { id: 't', name: 'Bot Tuấn', own: 'Tuấn', shape: 'drop', color: '#A794D6', acc: 'phones', role: 'Backend', pc: 'Máy của Tuấn', code: 'TUAN-4821', scope: ['api/', 'docs/'], br: 'tuan/auth-api' },
  h: { id: 'h', name: 'Bot Hưng', own: 'Hưng', shape: 'leaf', color: '#E9A453', acc: '', role: 'Frontend', pc: 'Máy của Hưng', code: 'HUNG-7350', scope: ['web/'], br: 'hung/auth-web' },
  /* bot thứ hai của Tuấn, chỉ có sau khi bấm Thêm bot */
  x: { id: 'x', name: 'Bot Kiểm thử', own: 'Tuấn', shape: 'tall', color: '#4FA39B', acc: '', role: 'Viết test', pc: 'Máy của Tuấn', scope: ['tests/'] },
};
export const LAYOUT = [
  ['rug', 7.2, 8.9, 0], ['whiteboard', .9, 6.7, 1], ['vault', 1.2, 3, 1], ['design', 4.2, .75, 0], ['shelf', 7.1, .6, 0], ['kanban', 10, .5, 0],
  ['desk', 5.2, 9.4, 0], ['chair', 5.65, 8.25, 0], ['desk', 9.2, 9.4, 0], ['chair', 9.65, 8.25, 0], ['table', 6, 4.6, 0], ['gate', 10.3, 5.4, 0], ['sofa', .95, 10.1, 1], ['plant', .8, .8, 0], ['bush', 11.3, 2.9, 0],
];
export const PHASES = ['Kết nối máy', 'Giao việc', 'Phối hợp', 'Duyệt'];
/* mỗi bước chỉ hiện đúng một màn hình. k: mốc thời gian, s: màn hình, p: máy của ai */
export const STEPS = [
  { ph: 0, k: 0, s: 'proj', t: 'Bạn khai báo repo của dự án', d: 'Làm một lần trên web. Web chỉ lưu link, không lưu mật khẩu.' },
  { ph: 0, k: 0, s: 'invite', t: 'Bạn mời Tuấn và Hưng', d: 'Mỗi người nhận link tải app Desktop Client và một mã riêng.' },
  { ph: 0, k: 1, s: 'join', p: 't', t: 'Tuấn mở app và nhập mã', d: 'Desktop Client là app cài trên máy Tuấn. Không cần dùng terminal.' },
  { ph: 0, k: 2, s: 'check', p: 't', t: 'App kiểm tra máy', d: 'App dùng Claude Code mà Tuấn đã đăng nhập sẵn.' },
  { ph: 0, k: 3, s: 'folder', p: 't', t: 'Tuấn chọn thư mục dự án', d: 'App đã biết repo từ web, nên tự kiểm tra thư mục có đúng không.' },
  { ph: 0, k: 3.5, s: 'form', p: 't', t: 'Tuấn tạo bot đầu tiên', d: 'Sau này Tuấn thêm bot khác ngay trong app.' },
  { ph: 1, k: 4, s: 'office', t: 'Hai bot đã vào văn phòng, bạn giao việc', d: 'Chỉ cần viết mục tiêu, không cần tự chia việc.' },
  { ph: 1, k: 5, s: 'review', t: 'Bạn duyệt kế hoạch', d: 'Bot Điều phối đã chia thành 4 việc và xếp thứ tự.' },
  { ph: 1, k: 6, s: 'new', p: 't', t: 'Tuấn nhận việc', d: 'Bot chỉ chạy khi Tuấn đồng ý. Hưng cũng nhận phần của mình.' },
  { ph: 1, k: 6.6, s: 'cmd', p: 't', t: 'Tuấn đồng ý lệnh cài từ web', d: 'App chỉ hỏi lần đầu, và hỏi lại khi lệnh thay đổi.' },
  { ph: 1, k: 6.8, s: 'trees', p: 't', t: 'App tạo worktree cho việc này', d: 'Bot làm trong bản sao riêng, code gốc của Tuấn không bị đụng tới.' },
  { ph: 2, k: 7, s: 'run', p: 't', t: 'Bot làm việc trên máy Tuấn', d: 'Tuấn xem được từng bước bot làm.' },
  { ph: 2, k: 7.5, s: 'bot', p: 't', t: 'Bạn xem cùng nhật ký đó trên web', d: 'Nhật ký chạy trực tiếp từ máy Tuấn, không phải mở máy Tuấn.' },
  { ph: 2, k: 8, s: 'talk', t: 'Hai bot thống nhất API', d: 'Web chuyển tin nhắn giữa hai máy. Bạn đọc được hết.' },
  { ph: 2, k: 8.5, s: 'review', t: 'Bạn duyệt bản mô tả API', d: 'Duyệt xong thì hai bot mới bắt đầu viết code.' },
  { ph: 2, k: 9, s: 'office', t: 'Hai bot làm song song', d: 'Bấm vào một bot để mở nhật ký của bot đó.' },
  { ph: 2, k: 9.2, s: 'board', t: 'Bạn xem bảng công việc', d: 'Thẻ tự chuyển cột khi bot làm. Bấm vào thẻ để xem tiến độ.' },
  { ph: 2, k: 10, s: 'ask', p: 't', t: 'Bot Tuấn xin quyền', d: 'Lệnh chạy trên máy Tuấn nên chỉ Tuấn trả lời được.' },
  { ph: 2, k: 11, s: 'flow', t: 'Việc 2 và 3 xong, việc 4 tự mở', d: 'Web kiểm tra thứ tự rồi gọi Bot Hưng làm tiếp.' },
  { ph: 2, k: 12, s: 'talk', t: 'Gặp lỗi, hai bot tự trao đổi', d: 'Bot Hưng hỏi, Bot Tuấn đề xuất cách sửa.' },
  { ph: 2, k: 12.5, s: 'ask', p: 't', t: 'Tuấn đồng ý đổi API', d: 'Bản mô tả API đã duyệt nên bot không tự ý đổi.' },
  { ph: 3, k: 13, s: 'review', t: 'Bạn duyệt kết quả', d: 'Web chỉ mời duyệt khi cả 4 việc đều đạt.' },
  { ph: 3, k: 14, s: 'flow', t: 'Authentication hoàn thành', d: 'Việc tiếp theo là Task management, đi lại đúng các bước này.' },
];
/* st: trạng thái theo bước [từ bước nào, trạng thái] */
export const SUBS = [
  { n: 1, t: 'Bản mô tả API', a: 't', x: 0, y: 1, ok: 'Bạn duyệt', st: [[5, 'plan'], [6, 'new'], [6.5, 'run'], [8, 'review'], [9, 'done']] },
  { n: 2, t: 'Backend', a: 't', x: 1, y: 0, on: [1], ok: 'Test đạt', st: [[5, 'plan'], [6, 'wait'], [9, 'run'], [10, 'ask'], [11, 'done'], [12, 'redo'], [13, 'done']] },
  { n: 3, t: 'Màn hình đăng nhập', a: 'h', x: 1, y: 2, on: [1], ok: 'Chạy với dữ liệu giả', st: [[5, 'plan'], [6, 'wait'], [9, 'run'], [11, 'done']] },
  { n: 4, t: 'Nối API và thử', a: 'h', x: 2, y: 1, on: [2, 3], ok: 'Đăng nhập thật được', st: [[5, 'plan'], [6, 'wait'], [11, 'run'], [12, 'stuck'], [13, 'done']] },
];
/* các việc khác của dự án. Authentication là việc chạy trong câu chuyện, nên không nằm ở đây */
export const ISSUES = [
  { id: 'task', t: 'Task management', d: 'Tạo, giao và theo dõi việc trong nhóm.' },
  { id: 'pass', t: 'Quên mật khẩu', d: 'Gửi email đặt lại mật khẩu.' },
  { id: 'me', t: 'Trang cá nhân', d: 'Đổi tên và ảnh đại diện.' },
  { id: 'init', t: 'Khởi tạo dự án', d: 'Đội tự làm trước khi có bot.', done: [['Tạo kho code', 't'], ['Dựng khung web', 'h']] },
];
export const ST = { plan: ['', 'Dự kiến'], new: ['warn', 'Chờ nhận'], wait: ['', 'Chờ'], run: ['pri', 'Đang làm'], ask: ['warn', 'Chờ quyền'], held: ['', 'Tạm dừng'], review: ['warn', 'Chờ bạn duyệt'], redo: ['pri', 'Mở lại để sửa'], stuck: ['red', 'Gặp lỗi'], done: ['ok', 'Xong'] };
/* [bước, từ, đến, nội dung, giờ, việc số] */
export const MSGS = [
  [8, 't', 'h', 'Bản mô tả API có 3 endpoint, ở docs/api.yaml. Bạn xem phần trả về đã đủ chưa?', '09:14'],
  [8, 'h', 't', 'Màn hình cần hiện tên người dùng. Nhờ bạn thêm name vào kết quả đăng nhập.', '09:15'],
  [8, 't', 'w', 'Đã thêm name. Mời bạn duyệt để hai bên bắt đầu viết code.', '09:16'],
  [9, 'w', 't', 'Đã duyệt bản mô tả API.', '09:20'],
  [11, 't', 'h', 'Backend xong ở nhánh tuan/auth-api, đã chạy trên server thử. Bạn nối được rồi.', '10:32'],
  [12, 'h', 't', 'Sai mật khẩu và tài khoản bị khoá đều trả lỗi 401. Tôi không biết hiện thông báo nào.', '10:41'],
  [12, 't', 'h', 'Tôi đề xuất trả 423 khi tài khoản bị khoá. Việc này đổi bản mô tả API, để tôi hỏi Tuấn.', '10:42'],
  [13, 't', 'h', 'Tuấn đồng ý. Đã sửa code và bản mô tả, bạn thử lại nhé.', '10:47'],
  [13, 'h', 'w', 'Đăng ký, đăng nhập, sai mật khẩu, tài khoản bị khoá đều chạy đúng.', '10:55'],
  [14, 'w', 'g', 'Đã duyệt Authentication.', '11:02'],
];
/* nhật ký trên máy: [bước, loại, chữ, mã, ghi chú] */
export const LOGS = {
  x: [],
  g: [[4, 'say', 'Đang chờ mục tiêu.'], [5, 'read', 'Đọc', 'PROJECT.md'], [5, 'say', 'Tôi chia Authentication thành 4 việc. Bản mô tả API đi trước để hai bên khớp nhau.'], [6, 'say', 'Bạn đã duyệt kế hoạch. Gửi việc 1 và 2 cho Bot Tuấn, việc 3 và 4 cho Bot Hưng.'], [9, 'say', 'Việc 1 xong. Việc 2 và 3 chạy song song.'], [11, 'say', 'Việc 2 và 3 đều xong. Mở việc 4 cho Bot Hưng.'], [12, 'say', 'Việc 4 gặp lỗi. Mở lại việc 2 cho Bot Tuấn.'], [13, 'say', 'Cả 4 việc đều đạt. Mời bạn duyệt.'], [14, 'say', 'Đã xong Authentication. Việc tiếp theo là Task management.']],
  t: [[7, 'read', 'Đọc', 'PROJECT.md'], [7, 'read', 'Đọc', 'việc 1: Bản mô tả API'], [7, 'say', 'Tôi bắt đầu với 3 endpoint: đăng ký, đăng nhập, lấy thông tin người dùng.'], [7, 'edit', 'Tạo', 'docs/api.yaml', '+46'], [8, 'msg', 0], [8, 'msg', 1], [8, 'edit', 'Sửa', 'docs/api.yaml', '+2'], [8, 'msg', 2], [9, 'edit', 'Tạo', 'api/auth/register.ts', '+44'], [9, 'edit', 'Tạo', 'api/auth/login.ts', '+58'], [9, 'read', 'Đọc', '.env.test', 'đã che 2 khoá'], [9, 'say', 'Tiếp theo là phần băm mật khẩu trước khi lưu.'], [11, 'run', 'Chạy', 'pnpm add argon2', 'xong'], [11, 'run', 'Chạy', 'pnpm test auth', '12 đạt'], [11, 'msg', 4], [12, 'msg', 5], [12, 'msg', 6], [13, 'edit', 'Sửa', 'docs/api.yaml', '+4'], [13, 'edit', 'Sửa', 'api/auth/login.ts', '+6 −1'], [13, 'run', 'Chạy', 'pnpm test auth', '13 đạt'], [13, 'msg', 7]],
  h: [[7, 'say', 'Đã nhận việc. Tôi góp ý bản mô tả API trước, rồi mới làm màn hình.'], [8, 'msg', 0], [8, 'read', 'Đọc', 'docs/api.yaml'], [8, 'msg', 1], [9, 'run', 'Lấy', 'docs/api.yaml từ nhánh tuan/auth-api'], [9, 'edit', 'Tạo', 'web/du-lieu-gia.ts', '+21'], [9, 'edit', 'Tạo', 'web/dang-nhap.tsx', '+92'], [9, 'run', 'Mở', 'localhost:5173/dang-nhap'], [11, 'run', 'Chạy', 'pnpm test web', '8 đạt'], [11, 'msg', 4], [11, 'edit', 'Tạo', 'web/goi-api.ts', '+30'], [12, 'run', 'Thử', 'đăng nhập thật', '1 lỗi'], [12, 'msg', 5], [12, 'msg', 6], [13, 'msg', 7], [13, 'run', 'Thử', 'đăng nhập thật', 'đạt'], [13, 'msg', 8]],
};
/* code thay đổi: [từ bước, tên file, các dòng] */
export const DIFFS = {
  x: [],
  g: [],
  t: [[7, 'docs/api.yaml', [['+', '/auth/register:'], ['+', '  post: { body: [email, password, name], returns: user }'], ['+', '/auth/login:'], ['+', '  post: { body: [email, password], returns: [token, name] }'], ['+', '/auth/me:'], ['+', '  get: { header: token, returns: user }']]],
    [9, 'api/auth/login.ts', [['+', 'export async function login({ email, password }: LoginBody) {'], ['+', '  const user = await findUser(email);'], ['+', '  if (!user || user.locked) return fail(401);'], ['+', '  if (!(await verify(user.hash, password)))'], ['+', '    return fail(401);'], ['+', '  return ok({ token: sign(user), name: user.name });'], ['+', '}']]],
    [13, 'api/auth/login.ts', [[' ', '  const user = await findUser(email);'], ['-', '  if (!user || user.locked) return fail(401);'], ['+', '  if (user?.locked) return fail(423);'], ['+', '  if (!user) return fail(401);'], [' ', '  if (!(await verify(user.hash, password)))'], [' ', '    return fail(401);']]]],
  h: [[9, 'web/dang-nhap.tsx', [['+', 'export function DangNhap() {'], ['+', '  const [loi, setLoi] = useState<string>();'], ['+', '  return ('], ['+', '    <Form onSubmit={(f) => login(f).catch(setLoi)}>'], ['+', '      <Input name="email" label="Email" />'], ['+', '      <Input name="password" label="Mật khẩu" type="password" />'], ['+', '    </Form>'], ['+', '  );'], ['+', '}']]],
    [11, 'web/goi-api.ts', [['+', 'export async function login(form: LoginForm) {'], ['+', "  const res = await fetch('/auth/login', post(form));"], ['+', "  if (res.status === 401) throw 'Sai email hoặc mật khẩu';"], ['+', '  return res.json();'], ['+', '}']]],
    [13, 'web/goi-api.ts', [[' ', "  const res = await fetch('/auth/login', post(form));"], ['+', "  if (res.status === 423) throw 'Tài khoản đang bị khoá';"], [' ', "  if (res.status === 401) throw 'Sai email hoặc mật khẩu';"], [' ', '  return res.json();']]]],
};
export const API = [['POST', '/auth/register', 'email, mật khẩu, tên', 'người dùng'], ['POST', '/auth/login', 'email, mật khẩu', 'token, tên'], ['GET', '/auth/me', 'token', 'người dùng']];
/* vị trí và câu nói của bot theo bước: [từ bước, món đồ, câu, tư thế] */
export const PLACE = {
  x: [[0, 'sofa', 'Chờ việc']],
  g: [[0, 'whiteboard', 'Chờ mục tiêu'], [5, 'whiteboard', 'Chia việc Authentication'], [6, 'kanban', 'Theo dõi tiến độ'], [13, 'kanban', 'Mời bạn duyệt'], [14, 'whiteboard', 'Chờ mục tiêu mới']],
  t: [[4, 'sofa', 'Chờ việc'], [6, 'sofa', 'Chờ Tuấn bấm nhận', 'wait2'], [6.5, 'desk', 'Viết bản mô tả API'], [8, 'table', 'Thống nhất API với Bot Hưng'], [9, 'desk', 'Viết backend'], [10, 'gate', 'Chờ Tuấn cho phép', 'wait'], [11, 'kanban', 'Đã nộp backend'], [12, 'table', 'Đề xuất cách sửa'], [13, 'sofa', 'Đã nộp kết quả'], [14, 'sofa', 'Chờ việc']],
  h: [[4, 'sofa', 'Chờ việc'], [6, 'sofa', 'Chờ Hưng bấm nhận', 'wait2'], [7, 'shelf', 'Đọc việc được giao'], [8, 'table', 'Góp ý bản mô tả API'], [9, 'desk', 'Làm màn hình đăng nhập'], [11, 'desk', 'Nối API thật'], [12, 'table', 'Hỏi về lỗi 401', 'stuck'], [13, 'sofa', 'Đã nộp kết quả'], [14, 'sofa', 'Chờ việc']],
};

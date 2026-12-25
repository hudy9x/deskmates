# Tạo office-architecture.html:  python3 make.py
import re, html
from pathlib import Path
here = Path(__file__).parent
css = (here/'../v3/style.css').read_text()
tokens = css[:css.index('*{box-sizing')]           # dùng chung bảng màu với preview 3

def tree(rows):
    out = []
    for r in rows:
        lv, name, note = r[0], r[1], r[2]
        pg = f'<em>{r[3]}</em>' if len(r) > 3 else ''
        d = ' class="d"' if name.endswith('/') else ''
        out.append(f'<li style="--l:{lv}"><code{d}>{html.escape(name)}</code><span>{note}{pg}</span></li>')
    return '<ul class="tree">' + ''.join(out) + '</ul>'

T = [
 ('Toàn bộ', 'Một kho code chứa cả ba phần. Đổi kiểu dữ liệu một chỗ là cả ba phần cùng biết.', [
  (0,'virtual-office/',''),
  (1,'apps/','Ba chương trình chạy được'),
  (2,'web/','Trang web của bạn'),
  (2,'server/','Máy chủ trung tâm'),
  (2,'desktop-client/','App trên máy member'),
  (1,'packages/','Phần dùng chung'),
  (2,'shared/','Kiểu dữ liệu, tin nhắn qua lại'),
  (2,'ui/','Nút, nhật ký, khung xem code, màu sắc'),
  (2,'office3d/','Văn phòng, đồ đạc và nhân vật 3D'),
  (1,'e2e/','Thử trọn một việc với bot giả, và lệnh xem thử'),
  (1,'design/','Các bản preview và trang này'),
  (1,'README.md','Cách chạy và đóng gói')]),
 ('Web', 'Mỗi nhóm màn hình là một thư mục.', [
  (0,'apps/web/src/',''),
  (1,'projects/','Danh sách dự án, tạo từ văn phòng mẫu'),
  (1,'office/','Văn phòng 3D, ô giao việc, cửa sổ việc của từng bot','trang 16'),
  (1,'board/','Bảng công việc, giao việc mới','trang 17'),
  (1,'task/','Kết quả, nhật ký, code, duyệt','trang 18–21'),
  (1,'team/','Bot chờ vào dự án, bot trong dự án, mã đội','trang 22–23'),
  (1,'project/','Cài đặt dự án: mô tả, quy trình, repo','trang 24'),
  (1,'account/','Đăng nhập, đăng ký'),
  (1,'store.ts','Trạng thái và kết nối trực tiếp'),
  (1,'api.ts','Gọi server')]),
 ('Server', 'Lưu dữ liệu và chuyển tin. Server không chạy Claude và không giữ cả kho code, chỉ nhận phần thay đổi để bạn duyệt.', [
  (0,'apps/server/',''),
  (1,'src/routes/','Các địa chỉ cho web và Desktop Client gọi'),
  (1,'src/live/','Kết nối trực tiếp với web và các máy'),
  (1,'src/services/','Quy tắc của app'),
  (2,'tasks.ts','Giao việc, đổi trạng thái, duyệt'),
  (2,'members.ts','Mã đội, máy nào đang mở, thêm bot vào dự án'),
  (2,'projects.ts','Các dự án: văn phòng mẫu, mô tả, quy trình, repo'),
  (1,'src/db/schema.ts','team, projects, members, bots, project_bots, tasks, events'),
  (1,'src/auth.ts','Đăng nhập web'),
  (1,'drizzle/','Các lần đổi bảng dữ liệu'),
  (1,'data/','Database và khoá phiên, không đưa lên Git')]),
 ('Desktop Client', 'Giao diện viết bằng React. Phần lõi viết bằng Rust, vẫn chạy khi đóng cửa sổ.', [
  (0,'apps/desktop-client/',''),
  (1,'src/','Giao diện'),
  (2,'setup/','Kết nối, kiểm tra máy, bot đầu tiên, hỏi thư mục','trang 3–6'),
  (2,'bots/','Danh sách bot, thêm và sửa','trang 7–8'),
  (2,'work/','Nhận việc, lệnh từ web, xem và trả lời bot','trang 9–12'),
  (2,'folders/','Thư mục, worktree','trang 13–14'),
  (2,'rules/','Quyền của bot','trang 15'),
  (1,'src-tauri/src/','Phần lõi'),
  (2,'core.rs','Điều khiển một việc từ lúc nhận tới lúc nộp'),
  (2,'link.rs','Nối với server, tự nối lại khi rớt mạng'),
  (2,'claude.rs','Mở Claude Code, đọc nhật ký'),
  (2,'worktree.rs','Tạo, dọn worktree; đẩy nhánh'),
  (2,'ask.rs','Nhận câu hỏi xin quyền của bot'),
  (2,'secrets.rs','Cất mã kết nối vào kho khoá của máy'),
  (1,'src-tauri/capabilities/','Giới hạn những gì app được làm')]),
 ('Máy member', 'Những gì nằm trên máy của Tuấn khi app đang chạy.', [
  (0,'~/du-an-a/','Code gốc, bot không sửa vào đây'),
  (1,'CLAUDE.md','Hướng dẫn cho bot, nếu dự án có'),
  (1,'.env','Chỉ có trên máy, không đẩy lên Git'),
  (0,'~/du-an-a-worktrees/','Mỗi việc một bản sao'),
  (1,'viet-api-dang-nhap/','Worktree của nhánh tuan/viet-api-dang-nhap'),
  (0,'Kho khoá của máy','Mã kết nối của Desktop Client'),
  (0,'Claude Code','Tự giữ đăng nhập của Tuấn, Desktop Client không đọc')]),
]

S = [
 ('Web', 'Trang của bạn', [
  ('React 19 + Vite 8','Dựng giao diện'),
  ('three.js 0.188','Văn phòng 3D, dùng lại phần đã làm ở preview'),
  ('Zustand 5','Giữ trạng thái cho cả giao diện và phần 3D'),
  ('React Router 8','Chuyển trang')]),
 ('Server', 'Một máy chủ nhỏ', [
  ('Node 24 + Hono 5','Nhận yêu cầu từ web'),
  ('ws 8','Tin nhắn trực tiếp hai chiều'),
  ('SQLite + Drizzle','Cả dữ liệu nằm trong một file, đủ cho 6 người'),
  ('Better Auth 1.7','Đăng nhập, không tự viết phần mật khẩu'),
  ('Caddy','Tự lo HTTPS')]),
 ('Desktop Client', 'Trên máy member', [
  ('Tauri 2.12','App nhẹ cho macOS và Windows, đóng cửa sổ thì nằm ở khay'),
  ('React 19','Dùng chung nút, ô nhập với web'),
  ('Rust','Phần lõi: mở Claude, chạy Git, giữ kết nối'),
  ('Claude Code','Bản member đã cài và tự đăng nhập'),
  ('Git worktree','Mỗi việc một bản sao code')]),
 ('Dùng chung', 'Cho cả ba phần', [
  ('TypeScript 7','Một ngôn ngữ cho web, server và giao diện Desktop Client'),
  ('pnpm workspace','Quản lý ba phần trong một kho'),
  ('Zod 4','Kiểm tra tin nhắn đúng dạng trước khi dùng'),
  ('Vitest 5, cargo test','Kiểm thử')]),
]

FLOW = [
 ('Web','Bạn giao việc Viết API đăng nhập.','Server lưu lại và báo tới máy Tuấn.'),
 ('Client','Tuấn bấm nhận.','App tạo worktree từ đúng repo của việc, chép <code>.env</code> sang, rồi đưa mô tả và quy trình của dự án cho bot.'),
 ('Client','Claude Code chạy trong worktree.','Dùng tài khoản và hạn mức của chính Tuấn.'),
 ('Server','Nhật ký được gửi về.','Web hiện từng bước, nhân vật trong phòng ngồi gõ.'),
 ('Client','Bot xin quyền thì hỏi Tuấn.','Tuấn trả lời ngay trên máy mình.'),
 ('Git','Xong việc, app đẩy nhánh lên repo.','Dùng tài khoản Git của Tuấn.'),
 ('Web','Bạn duyệt, rồi gộp trên GitHub hoặc GitLab.','Việc giao sau đó sẽ tách từ code mới.')]

TRY = [
 ('Chưa mở trên Windows','Code đã dịch được cho Windows nhưng chưa chạy lần nào. Trước khi giao cho member dùng Windows, hãy thử trọn một việc trên một máy thật.',''),
 ('Đăng nhập khi chạy ngầm','Lệnh <code>claude -p</code> hiện dùng được gói Team. Tài liệu báo chế độ <code>--bare</code> sẽ thành mặc định, mà chế độ đó không dùng đăng nhập gói. Phải theo dõi mỗi lần cập nhật.','https://code.claude.com/docs/en/headless'),
 ('Lệnh đã cho phép chạy bằng quyền của member','Sửa file ngoài worktree luôn bị chặn, nhưng một lệnh đã được bấm cho phép thì không bị giới hạn như vậy.',''),
 ('App chưa ký','macOS và Windows đều cảnh báo ở lần mở đầu trên máy khác. Muốn hết cảnh báo thì phải ký app.','')]

PLAN = [
 ('Xong: server và web','Tài khoản, nhiều dự án, thêm bot, giao việc, bảng việc, duyệt, yêu cầu sửa.'),
 ('Xong: Desktop Client','Kết nối, tạo bot, worktree, nhật ký, xin quyền, tạm dừng, làm tiếp sau khi rớt mạng.'),
 ('Xong: văn phòng 3D','Mỗi dự án một phòng, có bốn mẫu. Bot đứng theo trạng thái thật của việc. Phòng tự rộng ra khi thêm bot.'),
 ('Tiếp theo: hai bot phối hợp','Chia một mục tiêu thành nhiều việc, mở việc kế tiếp, bot nhắn nhau.'),
 ('Sau đó: sắp xếp phòng','Kéo đồ đạc, thêm đồ, tự mở rộng phòng.')]

NOT = [('Claude Agent SDK','Tài liệu khuyên sản phẩm dùng SDK nên trả tiền qua API key. Cả đội đã có gói Team, nên gọi thẳng Claude Code.'),
 ('Postgres, Redis','SQLite đủ cho một đội. Đổi sau khi có nhiều đội.'),
 ('Next.js','Web này nằm sau đăng nhập, không cần lên Google.'),
 ('Nối API của GitHub, GitLab','Desktop Client đẩy nhánh bằng Git thường là đủ.'),
 ('SSH vào máy member','Desktop Client tự nối ra ngoài, bạn không cần quyền vào máy họ.')]

tab = lambda ns, L: f'<div class="seg" role="tablist" aria-label="{ns[1]}">' + ''.join(f'<button role="tab" data-t="{ns[0]}" data-i="{i}" id="{ns[0]}t{i}" aria-controls="{ns[0]}{i}" aria-selected="{"true" if i==0 else "false"}"{"" if i==0 else " tabindex=-1"}>{x[0]}</button>' for i,x in enumerate(L)) + '</div>'
pan = lambda n, i, body: f'<div role="tabpanel" id="{n}{i}" aria-labelledby="{n}t{i}"{"" if i==0 else " hidden"}>{body}</div>'

body = f'''
<header class="top"><b>Văn phòng ảo</b><nav><a href="#chung">Tổng quan</a><a href="#stack">Tech stack</a><a href="#thumuc">Thư mục</a><a href="#viec">Một việc</a><a href="#lam">Tiến độ</a></nav><button id="th" type="button">Nền tối</button></header>
<main>
<section id="chung"><h1>Cấu trúc và tech stack</h1><p class="lead">Ba phần, mỗi phần một nhiệm vụ. Trang này khớp với code hiện có trong kho.</p>
<div class="map">
<div class="box"><h3>Web</h3><p>Giao việc, xem, duyệt</p><small>Trình duyệt của bạn</small></div>
<div class="wire"><i></i><span>Việc, nhật ký</span></div>
<div class="box"><h3>Server</h3><p>Lưu và chuyển tin</p><small>Một máy chủ nhỏ</small></div>
<div class="wire"><i></i><span>Việc, nhật ký</span></div>
<div class="box me"><h3>Desktop Client</h3><p>Chạy bot</p><small>Máy của từng member</small></div>
</div>
<ul class="two"><li><b>Chỉ ở máy member</b>Đăng nhập Claude, tài khoản Git, file .env</li><li><b>Trao đổi code</b>Qua repo GitHub hoặc GitLab chung</li></ul></section>

<section id="stack"><h2>Tech stack</h2><p class="lead">Chọn phần để xem dùng gì và để làm gì.</p>{tab(('s','Phần của hệ thống'),S)}
{''.join(pan('s',i,'<p class="cap">'+x[1]+'</p><dl>'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in x[2])+'</dl>') for i,x in enumerate(S))}
<p class="note">Phiên bản tra ngày 24/12/2026.</p></section>

<section id="thumuc"><h2>Cấu trúc thư mục</h2><p class="lead">Số trang là trang tương ứng trong preview 3.</p>{tab(('f','Thư mục'),T)}
{''.join(pan('f',i,'<p class="cap">'+x[1]+'</p>'+tree(x[2])) for i,x in enumerate(T))}</section>

<section id="viec"><h2>Một việc đi qua đâu</h2><p class="lead">Ví dụ Tuấn nhận việc viết API đăng nhập.</p><ol class="flow">{''.join(f'<li><u class="{ {"Web":"a","Server":"b","Client":"c","Git":"d"}[w]}">{w}</u><p><b>{a}</b>{b}</p></li>' for w,a,b in FLOW)}</ol></section>

<section id="lam"><h2>Tiến độ</h2><p class="lead">Bản đầu đi trọn một việc, từ giao tới duyệt.</p><ol class="plan">{''.join(f'<li><b>{a}</b>{b}</li>' for a,b in PLAN)}</ol></section>

<section id="thu"><h2>Cần để ý</h2><ul class="ls">{''.join(f'<li><b>{a}</b>{b}'+(f' <a href="{u}">Tài liệu</a>' if u else '')+'</li>' for a,b,u in TRY)}</ul></section>

<section id="quydinh"><h2>Dùng gói Team cho đúng</h2><ul class="ls"><li><b>Được</b>Mỗi người tự đăng nhập vào bản Claude Code gốc, và việc của họ chạy bằng gói của họ.</li><li><b>Không được</b>Desktop Client đọc hoặc lưu đăng nhập Claude, sửa Claude Code, hay đặt tên app có chữ "Claude".</li><li><b>Nên hỏi Anthropic</b>Nếu sau này đưa app cho người ngoài đội dùng. Đây là cách tôi hiểu tài liệu, không phải tư vấn pháp lý. <a href="https://code.claude.com/docs/en/legal-and-compliance">Tài liệu</a></li></ul></section>

<section id="chua"><h2>Chưa cần dùng</h2><ul class="ls">{''.join(f'<li><b>{a}</b>{b}</li>' for a,b in NOT)}</ul></section>
</main>'''

style = tokens + '''
*{box-sizing:border-box;margin:0}html{background:var(--page);scroll-behavior:smooth;scroll-padding-top:84px}
body{font:16px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;padding:0 20px 80px}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}ul,ol{list-style:none;padding:0}u,i,em{font-style:normal;text-decoration:none}a{color:var(--pri-t);text-underline-offset:3px}
h1,h2,h3{font-weight:650;letter-spacing:-.018em;text-wrap:balance}p{text-wrap:pretty}code{font:14px/1.5 ui-monospace,"SF Mono",Menlo,monospace}:focus-visible{outline:2px solid var(--pri);outline-offset:2px}
.top{position:sticky;top:12px;z-index:5;max-width:780px;margin:12px auto 0;height:52px;padding:0 8px 0 20px;display:flex;align-items:center;gap:12px;border-radius:26px;background:var(--card);box-shadow:var(--sh2);font-size:14px}
.top nav{margin:auto;display:flex}.top nav a{padding:7px 11px;border-radius:99px;color:var(--muted);text-decoration:none;font-weight:550;white-space:nowrap}.top nav a:hover{background:var(--hover);color:var(--ink)}#th{height:36px;padding:0 14px;border-radius:99px;background:var(--well);font-weight:550;white-space:nowrap}
main{max-width:780px;margin:28px auto 0;display:grid;gap:24px}section{min-width:0;background:var(--bg);border-radius:28px;box-shadow:var(--sh1);padding:36px 40px}h1{font-size:32px;line-height:1.2}h2{font-size:23px}.lead{color:var(--muted);margin-top:6px}.note{color:var(--muted);font-size:14px;margin-top:20px}.cap{margin:22px 0 8px;color:var(--muted)}
.map{display:grid;grid-template-columns:1fr 92px 1fr 92px 1fr;align-items:center;margin-top:30px}.box{background:var(--card);border-radius:20px;box-shadow:var(--sh1);padding:20px 12px;text-align:center}.box h3{font-size:18px}.box p{margin-top:4px;font-size:15px}.box small{display:block;margin-top:8px;font-size:13px;color:var(--muted)}.me{background:var(--pri-soft)}.me small{color:inherit}
.wire{text-align:center;font-size:12px;color:var(--muted);padding:0 8px}.wire i{display:block;height:2px;background:var(--faint);position:relative;margin-bottom:7px}.wire i::before,.wire i::after{content:"";position:absolute;top:-3px;width:6px;height:6px;border:solid var(--faint);border-width:2px 2px 0 0}.wire i::after{right:0;transform:rotate(45deg)}.wire i::before{left:0;transform:rotate(-135deg)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:28px;font-size:15px;color:var(--muted)}.two b{display:block;color:var(--ink);font-weight:600}
.seg{display:flex;gap:2px;margin-top:22px;padding:4px;border-radius:99px;background:var(--well)}.seg button{flex:1;height:36px;padding:0 10px;border-radius:99px;font-size:14px;font-weight:550;color:var(--muted);white-space:nowrap}.seg button:hover{color:var(--ink)}.seg [aria-selected=true]{background:var(--raise);color:var(--ink);box-shadow:0 1px 4px rgba(20,26,40,.12)}
dl div{display:grid;grid-template-columns:220px 1fr;gap:16px;padding:13px 0;border-top:1px solid var(--line)}dl div:first-child{border:0}dt{font-weight:600}dd{margin:0;color:var(--muted)}
.tree{margin-top:12px}.tree li{display:grid;grid-template-columns:280px 1fr;gap:16px;padding:5px 0;align-items:baseline}.tree code{padding-left:calc(var(--l)*22px);color:var(--muted);overflow-wrap:anywhere}.tree .d{color:var(--ink);font-weight:600}.tree span{font-size:15px;color:var(--muted);min-width:0}.tree em{margin-left:8px;font-size:13px;color:var(--pri-t);white-space:nowrap}
.flow{margin-top:20px}.flow li{display:grid;grid-template-columns:72px 1fr;gap:18px;padding:12px 0;align-items:start}.flow u{font-size:13px;font-weight:600;text-align:center;padding:4px 0;border-radius:99px;background:var(--well)}.flow .a{background:var(--warn-soft);color:var(--warn-t)}.flow .c{background:var(--pri-soft);color:var(--pri-t)}.flow .d{background:var(--ok-soft);color:var(--ok-t)}.flow p{color:var(--muted)}.flow b,.plan b,.ls b{display:block;font-weight:600;color:var(--ink)}
.plan{counter-reset:p;margin-top:16px}.plan li{counter-increment:p;position:relative;padding:12px 0 12px 50px;color:var(--muted)}.plan li::before{content:counter(p);position:absolute;left:0;top:13px;width:32px;height:32px;border-radius:50%;background:var(--ink);color:var(--bg);display:grid;place-items:center;font-weight:600;font-size:14px}
.ls{margin-top:12px}.ls li{padding:14px 0;border-top:1px solid var(--line);color:var(--muted)}.ls li:first-child{border:0}
@media(max-width:700px){section{padding:26px 20px}.top nav{display:none}.top{justify-content:space-between}.map{grid-template-columns:1fr;gap:10px}.wire i{display:none}.two,dl div,.tree li{grid-template-columns:1fr;gap:2px}.tree span{padding-left:calc(var(--l,0)*22px)}.tree li{padding:7px 0}.seg{overflow-x:auto;border-radius:20px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
'''
js = '''
const R=document.documentElement,b=document.getElementById('th'),set=t=>{R.dataset.theme=t;b.textContent=t==='dark'?'Nền sáng':'Nền tối'};
set(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');b.onclick=()=>set(R.dataset.theme==='dark'?'light':'dark');
const pick=(x,f)=>{for(const t of x.parentNode.children){const on=t===x;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;document.getElementById(t.dataset.t+t.dataset.i).hidden=!on}if(f)x.focus()};
document.addEventListener('click',e=>{const x=e.target.closest('[role=tab]');if(x)pick(x)});
document.addEventListener('keydown',e=>{const x=e.target.closest('[role=tab]'),d={ArrowRight:1,ArrowLeft:-1}[e.key];if(x&&d){const L=[...x.parentNode.children];pick(L[(L.indexOf(x)+d+L.length)%L.length],1)}});
'''
out = f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Văn phòng ảo: cấu trúc và tech stack</title><style>{style}</style></head><body>{body}<script>{js}</script></body></html>'
(here/'../../office-architecture.html').resolve().write_text(out)
print(len(out)//1024, 'KB')

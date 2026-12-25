// Gửi một đoạn lệnh vào phòng quay đang mở. Đọc từ tham số hoặc từ stdin. Các tên dùng được nằm ở `box` trong stage.mjs.
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
const body = process.argv[2] ?? readFileSync(0, 'utf8');
/* fetch bỏ cuộc sau 5 phút, mà chờ bot thì lâu hơn nhiều */
const text = await new Promise((ok, no) => { const q = request({ host: '127.0.0.1', port: 18893, method: 'POST' }, r => { let s = ''; r.on('data', d => { s += d; }); r.on('end', () => ok(s)); }); q.on('error', no); q.end(body); }), r = JSON.parse(text);
if (r.error) { console.error(r.error); process.exit(1); } if (r.ok !== undefined) console.log(typeof r.ok === 'string' ? r.ok : JSON.stringify(r.ok, null, 1));

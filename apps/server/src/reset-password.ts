/* Quên mật khẩu: chạy "pnpm reset-password" ngay trên máy chủ. Chỉ người vào được máy chủ mới làm được. */
import { createInterface } from 'node:readline/promises';
import { join } from 'node:path';
import { MIN_PASSWORD } from '@vo/shared';
import { hashPassword } from 'better-auth/crypto';
import { openDb } from './db/index.ts';
import { loadEnv } from './env.ts';

const { sqlite } = openDb(join(loadEnv().dataDir, 'office.db')), io = createInterface({ input: process.stdin, output: process.stdout });
const users = sqlite.prepare('select id, email from "user" order by "createdAt"').all() as { id: string; email: string }[];
const email = users.length > 1 ? (await io.question(`Email cần đổi mật khẩu (${users.map(u => u.email).join(', ')}): `)).trim().toLowerCase() : users[0]?.email, owner = users.find(u => u.email === email);
if (!owner) console.log(users.length ? 'Không có tài khoản với email này. Chưa đổi gì.' : 'Chưa có tài khoản nào. Hãy mở web để tạo.');
else {
  const password = await io.question(`Mật khẩu mới cho ${owner.email} (ít nhất ${MIN_PASSWORD} ký tự): `);
  if (password.length < MIN_PASSWORD || password.length > 128) { console.log(`Mật khẩu cần từ ${MIN_PASSWORD} đến 128 ký tự. Chưa đổi gì.`); process.exitCode = 1; }
  else {
    sqlite.prepare(`update "account" set "password" = ? where "userId" = ? and "providerId" = 'credential'`).run(await hashPassword(password), owner.id);
    sqlite.prepare('delete from "session" where "userId" = ?').run(owner.id);
    console.log('Đã đổi mật khẩu. Mọi nơi đang đăng nhập đều phải đăng nhập lại.');
  }
}
io.close(); sqlite.close();

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type Env = { appUrl: string; port: number; dataDir: string; secret: string; dev: boolean };

export function loadEnv(from: NodeJS.ProcessEnv = process.env): Env {
  const port = Number(from.PORT ?? 8787);
  const appUrl = new URL(from.APP_URL ?? `http://localhost:${port}`).origin;
  const dev = from.NODE_ENV !== 'production';
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(appUrl).hostname);
  if (!dev && !local && !appUrl.startsWith('https://')) console.warn('Cảnh báo: APP_URL chưa dùng https, đăng nhập và mã kết nối có thể bị đọc trộm trên mạng.');
  const dataDir = resolve(from.DATA_DIR ?? './data');
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  /* khoá ký phiên đăng nhập: tự tạo lần đầu, chỉ chủ máy đọc được */
  const file = join(dataDir, 'secret');
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  return { appUrl, port, dataDir, dev, secret: readFileSync(file, 'utf8').trim() };
}

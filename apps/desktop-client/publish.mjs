// Chép bộ cài vừa đóng gói vào apps/server/downloads, để trang Kết nối máy trên web có link tải. Chạy sẵn trong "pnpm build:desktop".
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(p, import.meta.url)), { version } = JSON.parse(readFileSync(at('src-tauri/tauri.conf.json'), 'utf8')), to = at('../server/downloads/');
mkdirSync(to, { recursive: true });
for (const kind of ['dmg', 'nsis']) {
  const from = at(`src-tauri/target/release/bundle/${kind}/`);
  for (const f of existsSync(from) ? readdirSync(from) : []) if (f.includes(`_${version}_`) && /\.(dmg|exe)$/.test(f)) { copyFileSync(from + f, to + f); console.log(`Đã đưa ${f} lên trang Kết nối máy`); }
}

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Installer } from '@vo/shared';

/** Nơi đặt bộ cài deskmate-client. "pnpm build:desktop" tự chép vào đây; bộ cài làm trên máy khác thì chép tay. */
export const DOWNLOADS = fileURLToPath(new URL('../../downloads', import.meta.url));
/* tên file do Tauri đặt */
const KINDS: [Installer['id'], RegExp][] = [['mac-arm64', /_(\d+)\.(\d+)\.(\d+)_aarch64\.dmg$/], ['mac-x64', /_(\d+)\.(\d+)\.(\d+)_x64\.dmg$/], ['windows', /_(\d+)\.(\d+)\.(\d+)_x64-setup\.exe$/]];

/** Bản mới nhất cho mỗi loại máy. Đọc thư mục mỗi lần hỏi, nên chép file mới vào là có ngay. */
export function installers(dir = DOWNLOADS): (Installer & { file: string; path: string })[] {
  const files = existsSync(dir) ? readdirSync(dir) : [];
  return KINDS.flatMap(([id, name]) => {
    const best = files.flatMap(file => { const m = file.match(name); return m ? [{ file, v: m.slice(1).map(Number) as [number, number, number] }] : []; }).sort((a, b) => b.v[0] - a.v[0] || b.v[1] - a.v[1] || b.v[2] - a.v[2])[0];
    return best ? [{ id, version: best.v.join('.'), size: statSync(join(dir, best.file)).size, file: best.file, path: join(dir, best.file) }] : [];
  });
}
/** id lấy từ đường dẫn, chỉ dùng để so với danh sách nên không mở được file nào khác. */
export const installer = (id: string) => installers().find(x => x.id === id);

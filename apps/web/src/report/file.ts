import theme from '@vo/ui/style.css?raw';
import look from './report.css?raw';

/** Trang báo cáo thành một file HTML đứng riêng: chép đúng phần đang hiện, bỏ nút bấm và link vào web. Trình duyệt tự lo việc thoát ký tự. */
export function toHtml(box: HTMLElement, name: string, now = new Date()) {
  const copy = box.cloneNode(true) as HTMLElement, day = now.toLocaleDateString('vi-VN');
  copy.querySelectorAll('button').forEach(b => b.remove());
  copy.querySelectorAll('a').forEach(a => { const s = document.createElement('span'); s.textContent = a.textContent; a.replaceWith(s); });
  copy.querySelector('.lead')!.textContent = `${name}, xuất ngày ${day}`;
  const title = document.createElement('title'); title.textContent = `Báo cáo chi phí ${name}`;
  /* file không có script, nên nền tối đi theo máy của người xem bằng CSS */
  const vars = (dark: boolean) => theme.match(dark ? /:root\[data-theme=dark\]\{([^}]*)\}/ : /:root\{([^}]*)\}/)![1];
  const own = look.replace(/:root\[data-theme=dark\]\{([^}]*)\}/, '@media(prefers-color-scheme:dark){:root{$1}}');
  const css = `:root{${vars(false)}}@media(prefers-color-scheme:dark){:root{${vars(true)}}}*{box-sizing:border-box;margin:0}body{font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:var(--bg);color:var(--ink);padding:32px 20px}h2,h3{font-weight:650;letter-spacing:-.015em}ul{list-style:none;padding:0}i{font-style:normal}.mut,.lead{color:var(--muted)}.wn{padding:14px 18px;border-radius:20px;background:var(--warn-soft);color:var(--warn-t)}.wn b{display:block}${own}`;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${title.outerHTML}<style>${css}</style></head><body>${copy.outerHTML}</body></html>`;
}
export function download(box: HTMLElement, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([toHtml(box, name)], { type: 'text/html' }));
  a.href = url; a.download = `bao-cao-${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'du-an'}.html`;
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

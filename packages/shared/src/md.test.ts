import { expect, test } from 'vitest';
import { parseInline, parseMd } from './md.ts';

test('đoạn, mục lồng nhau, code và bảng', () => {
  expect(parseMd('Xong.\nHai dòng.\n\n## Đã làm\n- **A**: một\n  tiếp\n  - con\n- B\n\n1. x\n\n```js\nconst a = 1;\n\n- b\n```\n| Tên | Số |\n|---|--:|\n| a | 1 |\n\n---\nHết')).toEqual([
    { t: 'p', s: 'Xong.\nHai dòng.' }, { t: 'h', s: 'Đã làm' }, { t: 'li', s: '**A**: một\ntiếp', depth: 0, mark: '•' }, { t: 'li', s: 'con', depth: 1, mark: '•' }, { t: 'li', s: 'B', depth: 0, mark: '•' }, { t: 'li', s: 'x', depth: 0, mark: '1.' },
    { t: 'code', s: 'const a = 1;\n\n- b', lang: 'js' }, { t: 'table', rows: [['Tên', 'Số'], ['a', '1']] }, { t: 'p', s: 'Hết' }]);
  /* bot đang viết dở thì khối code chưa đóng */
  expect(parseMd('```\nx')).toEqual([{ t: 'code', s: 'x' }]);
});
test('chữ đậm, code, link; ký hiệu thường thì giữ nguyên', () => {
  expect(parseInline('**Sửa `a.ts`** và [xem](https://a.vn/x).')).toEqual([{ t: 'b', in: [{ t: 'text', s: 'Sửa ' }, { t: 'code', s: 'a.ts' }] }, { t: 'text', s: ' và ' }, { t: 'a', href: 'https://a.vn/x', in: [{ t: 'text', s: 'xem' }] }, { t: 'text', s: '.' }]);
  for (const s of ['*.mjs, *.ts', '2 * 3 * 4', 'a**b', '<b>x</b>', '[x](javascript:alert(1))', 'ten_bien_dai']) expect(parseInline(s)).toEqual([{ t: 'text', s }]);
});

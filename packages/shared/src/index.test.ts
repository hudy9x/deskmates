import { expect, test } from 'vitest';
import { BranchName, compareUrl, parseRepo, ProjectInput, repoKey, modelName, money, span, sumLine, tokens } from './index.ts';

test('đọc link repo', () => {
  expect(parseRepo('https://github.com/a/b.git/')).toMatchObject({ host: 'GitHub', path: 'a/b' });
  expect(parseRepo('git@gitlab.com:grp/sub/proj.git')).toMatchObject({ host: 'GitLab', path: 'grp/sub/proj' });
  expect(parseRepo('https://git.cty.vn/x/y')).toMatchObject({ host: 'git.cty.vn' });
});
test('từ chối link nguy hiểm', () => {
  for (const u of ['https://u:p@github.com/a/b', 'https://tok@gitlab.com/a/b', 'ext::sh -c id', '--upload-pack=x', 'file:///etc', 'http://github.com/a/b', 'https://github.com/a', 'https://github.com/../b', 'git@-oProxyCommand=x.y:a/b'])
    expect(parseRepo(u), u).toHaveProperty('error');
});
test('tên nhánh', () => {
  for (const b of ['main', 'tuan/auth-api', 'release/1.2']) expect(BranchName.safeParse(b).success, b).toBe(true);
  for (const b of ['-f', 'a..b', 'a b', 'a;rm', 'x.lock', '', 'a/']) expect(BranchName.safeParse(b).success, b).toBe(false);
});
test('dự án chỉ bắt buộc có tên', () => {
  const p = { description: '', workflow: '', repos: [] as object[] };
  expect(ProjectInput.parse({ ...p, name: 'A' })).toEqual({ ...p, name: 'A' });
  expect(ProjectInput.safeParse({ ...p, name: ' ' }).success).toBe(false);
  expect(ProjectInput.parse({ ...p, name: 'A', repos: [{ url: 'https://github.com/a/b', branch: '' }, { url: 'https://github.com/a/c', branch: 'dev' }] }).repos.map(r => r.branch)).toEqual(['main', 'dev']);
  expect(ProjectInput.safeParse({ ...p, name: 'A', repos: [{ url: 'https://github.com/a/b', branch: 'main' }, { url: 'git@github.com:A/b.git', branch: 'dev' }] }).error?.issues[0]?.message).toMatch('hai lần');
  expect(repoKey('git@github.com:A/B.git')).toBe('github.com/a/b');
});
test('link so sánh', () => {
  expect(compareUrl('git@github.com:a/b.git', 'main', 'tuan/x')).toBe('https://github.com/a/b/compare/main...tuan%2Fx');
  expect(compareUrl('https://git.cty.vn/a/b', 'main', 'x')).toBeNull();
});

test('số trong báo cáo chi phí', () => {
  expect([0, .004, .25, 4.731, 1234.5, 1234567].map(money)).toEqual(['$0,00', 'dưới $0,01', '$0,25', '$4,73', '$1.234,50', '$1.234.567,00']);
  expect([0, 40_400, 59_700, 15 * 60_000, 3_600_000, 4_200_000].map(span)).toEqual(['0 giây', '40 giây', '1 phút', '15 phút', '1 giờ', '1 giờ 10 phút']);
  expect([950, 1500, 395_168, 999_600, 15_566_514, 2.5e9].map(tokens)).toEqual(['950', '1,5 nghìn', '395 nghìn', '1 triệu', '15,6 triệu', '2,5 tỷ']);
  expect(['claude-opus-5-5', 'claude-haiku-5-5-20261001', 'claude-sonnet-5-5[1m]', 'deepseek/v4', ''].map(modelName)).toEqual(['Opus 5.5', 'Haiku 5.5', 'Sonnet 5.5', 'deepseek/v4', 'Không rõ']);
  const s = { runs: 8, partial: 0, input: 1, output: 1, cacheRead: 1, cacheWrite: 1, usd: 4.73, ms: 900_000 }; expect(sumLine(s)).toBe('$4,73, 8 lượt chạy, 15 phút'); expect(sumLine({ ...s, runs: 1, partial: 1, usd: 0 })).toBe('Chưa có số tiền, 1 lượt chạy, 15 phút');
});

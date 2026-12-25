/** Gọi server. Lỗi luôn là một câu tiếng Việt để hiện thẳng lên màn hình. */
export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: object): Promise<T> {
  let r: Response;
  try { r = await fetch('/api' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) }); } catch { throw new Error('Không nối được với server. Hãy thử lại.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? (r.status >= 500 ? 'Server gặp lỗi. Hãy thử lại.' : 'Chưa làm được. Hãy thử lại.'));
  return j as T;
}

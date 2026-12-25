import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

/* Khi phát triển có thể mở giao diện trong trình duyệt, nối với phần lõi qua VITE_BRIDGE. Bản đóng gói luôn dùng Tauri. */
const DEV = import.meta.env.DEV && !isTauri() ? (import.meta.env.VITE_BRIDGE as string | undefined) : undefined;
const http = async (cmd: string, args: object) => { const r = await (await fetch(`${DEV}/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cmd, args }) })).json(); if (r.error) throw new Error(r.error); return r.ok; };

export async function call<T = null>(cmd: string, args: object = {}): Promise<T> {
  if (DEV) return http(cmd, args);
  try { return await invoke<T>('call', { cmd, args }); } catch (e) { throw new Error(String(e)); }
}
export const pickFolder = (title: string): Promise<string | null> => DEV ? http('pick_folder', {}) : invoke('pick_folder', { title });
export async function on<T>(name: string, f: (v: T) => void) {
  if (DEV) { source ??= new EventSource(`${DEV}/events`); source.addEventListener(name, e => f(JSON.parse(e.data))); return; }
  await listen<T>(name, e => f(e.payload));
}
let source: EventSource | undefined;

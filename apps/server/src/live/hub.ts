import type { DeviceState, TaskEvent, WebPush, WebState } from '@vo/shared';
import { WebSocket } from 'ws';

type Read = { web: () => WebState; device: (memberId: string) => DeviceState | null };

/** Giữ kết nối trực tiếp. Mỗi khi có thay đổi thì gửi lại toàn bộ trạng thái, nên máy nào rớt mạng cũng tự khớp khi nối lại. */
export class Hub {
  #web = new Set<WebSocket>();
  #devices = new Map<string, WebSocket>();
  #alive = new WeakSet<WebSocket>();
  #timer: NodeJS.Timeout | undefined;
  #read: Read;
  #beat = setInterval(() => this.#ping(), 25_000).unref();
  constructor(read: Read) { this.#read = read; }

  online(memberId: string) { return this.#devices.has(memberId); }
  addWeb(ws: WebSocket) { this.#keep(ws); this.#web.add(ws); ws.on('close', () => this.#web.delete(ws)); ws.send(JSON.stringify(this.#read.web())); }
  addDevice(memberId: string, ws: WebSocket) {
    this.#keep(ws); this.kick(memberId, 'Máy này vừa kết nối ở nơi khác'); this.#devices.set(memberId, ws);
    ws.on('close', () => { if (this.#devices.get(memberId) === ws) { this.#devices.delete(memberId); this.changed(); } });
    ws.send(JSON.stringify(this.#read.device(memberId))); this.changed();
  }
  kick(memberId: string, why: string) { const ws = this.#devices.get(memberId); this.#devices.delete(memberId); ws?.close(4001, why); }

  /** Gom nhiều thay đổi sát nhau thành một lần gửi. */
  changed() { this.#timer ??= setTimeout(() => { this.#timer = undefined; this.flush(); }, 30); }
  flush() {
    if (this.#web.size) { const s = JSON.stringify(this.#read.web()); for (const ws of this.#web) ws.send(s); }
    for (const [id, ws] of this.#devices) { const s = this.#read.device(id); if (s) ws.send(JSON.stringify(s)); }
  }
  event(event: TaskEvent) { const s = JSON.stringify({ type: 'event', event } satisfies WebPush); for (const ws of this.#web) ws.send(s); }
  close() { clearInterval(this.#beat); clearTimeout(this.#timer); for (const ws of [...this.#web, ...this.#devices.values()]) ws.terminate(); }

  #keep(ws: WebSocket) { this.#alive.add(ws); ws.on('pong', () => this.#alive.add(ws)); ws.on('error', () => ws.terminate()); }
  #ping() { for (const ws of [...this.#web, ...this.#devices.values()]) { if (!this.#alive.has(ws)) { ws.terminate(); continue; } this.#alive.delete(ws); ws.ping(); } }
}

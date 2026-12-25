import { createServer } from './app.ts';
import { loadEnv } from './env.ts';

const env = loadEnv(), server = await createServer(env), { close } = await server.listen();
console.log(`Virtual Office đang chạy tại ${env.dev ? 'http://localhost:5175 (web) và ' : ''}${env.appUrl}`);
if (server.needsOwner()) console.log(`Lần đầu mở web, nhập mã cài đặt: ${server.setupCode}`);
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { close().then(() => process.exit(0)); });

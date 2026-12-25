import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
const server = process.env.VO_SERVER ?? 'http://localhost:8787';
export default defineConfig({ plugins: [react()], server: { port: 5175, strictPort: true, proxy: { '/api': server, '/download': server, '/live': { target: server, ws: true } } }, build: { target: 'es2022', chunkSizeWarningLimit: 900 } });

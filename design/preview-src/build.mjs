// Chạy: node build.mjs v1 | v2 | v3 (mặc định v3)
// Gộp CSS, JS và three.js thành một file HTML duy nhất, mở được không cần mạng.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const v = process.argv[2] || 'v3';
const r = await build({ entryPoints: [`${v}/app.js`], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync(`${v}/style.css`, 'utf8');
const html = `<!doctype html>
<html lang="vi" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Văn phòng ảo: bản xem trước</title>
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
<script>
${js}
</script>
</body>
</html>
`;
writeFileSync(`../office-preview-${v}.html`, html);
console.log(`office-preview-${v}.html`, (html.length / 1024).toFixed(0) + ' KB');

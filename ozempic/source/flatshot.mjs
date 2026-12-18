import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.cwd();
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream' }); r.end(d); }); }).listen(0);
const port = srv.address().port;
const [page, shots, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH }); const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('pageerror', e => console.log('ERR', e.message));
fs.mkdirSync(out, { recursive: true });
for (const s of shots.split(',')) { await pg.goto(`http://localhost:${port}/${page}?shot=${s}`); await pg.waitForSelector('body[data-ready]'); await pg.screenshot({ path: `${out}/shot${s}.png` }); console.log('ok', s); }
await b.close(); srv.close();

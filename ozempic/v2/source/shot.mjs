import { createRequire } from 'module'; const { chromium } = createRequire('/home/user/artemnovitckii/claude-animation-skills/kit/')('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.cwd();
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream' }); r.end(d); }); }).listen(0);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH }); const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('pageerror', e => console.log('ERR', e.message));
for (const f of process.argv.slice(2)) { await pg.goto(`http://localhost:${srv.address().port}/${f}.html`); await pg.waitForSelector('body[data-ready]'); await pg.screenshot({ path: `${f}.png` }); console.log('ok', f); }
await b.close(); srv.close();

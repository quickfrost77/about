import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
const root = process.cwd();
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'font/woff2' }); r.end(d); }); }).listen(0);
const [mode, a1, a2, from = '0', to = '1e9'] = process.argv.slice(2);
const timing = JSON.parse(fs.readFileSync(process.env.TIMING, 'utf8'));
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH }); const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('pageerror', e => console.log('ERR', e.message)); pg.on('console', m => console.log('[page]', m.text()));
await pg.goto(`http://localhost:${srv.address().port}/flatanim.html?timing=${encodeURIComponent(JSON.stringify({ shots: timing.shots }))}`);
await pg.waitForSelector('body[data-ready]');
if (mode === 'stills') {
  fs.mkdirSync(a2, { recursive: true });
  for (const t of a1.split(',')) { await pg.evaluate(t => render(t), +t); await pg.screenshot({ path: `${a2}/t_${(+t).toFixed(2)}.png` }); }
} else {
  const fps = 30, end = Math.min(+to, timing.shots.at(-1)[1]), n0 = Math.round(+from * fps), n1 = Math.round(end * fps);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', a1], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let n = n0; n < n1; n++) {
    await pg.evaluate(t => render(t), n / fps);
    const buf = await pg.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (n % 150 === 0) console.log('frame', n, '/', n1, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
await b.close(); srv.close();

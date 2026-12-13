// Renders scene.html frame-by-frame into a 1080x1920 MP4, then muxes audio.wav if present.
// Usage: node render.js [out.mp4] [--preview t1,t2,...]
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');

const dir = __dirname;
const story = JSON.parse(readFileSync(path.join(dir, 'story.json'), 'utf8'));
const args = process.argv.slice(2);
const pi = args.indexOf('--preview');
const preview = pi >= 0 ? args[pi + 1].split(',').map(Number) : null;
const out = args.find(a => a.endsWith('.mp4')) || path.join(dir, 'episode1.mp4');
const FPS = 30;

(async () => {
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await page.goto('file://' + path.join(dir, 'scene.html'));
await page.evaluate(s => setup(s), story);
await page.evaluate(() => document.fonts.ready);

if (preview) {
  for (const t of preview) {
    await page.evaluate(t => render(t), t);
    await page.screenshot({ path: path.join(process.env.PREVIEW_DIR || dir, `preview_${t}.png`) });
  }
  await browser.close();
  return;
}

const hasAudio = existsSync(path.join(dir, 'audio.wav'));
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
  ...(hasAudio ? ['-i', path.join(dir, 'audio.wav')] : []),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  ...(hasAudio ? ['-c:a', 'aac', '-b:a', '160k', '-shortest'] : []), out], { stdio: ['pipe', 'inherit', 'inherit'] });

const total = Math.round(story.duration * FPS);
for (let i = 0; i < total; i++) {
  await page.evaluate(t => render(t), i / FPS);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if (i % 150 === 0) console.log(`frame ${i}/${total}`);
}
ff.stdin.end();
await new Promise(r => ff.on('close', r));
await browser.close();
console.log('wrote', out);
})();

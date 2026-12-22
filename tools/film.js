/* Renders the aquarium to a film, frame by frame, at exactly even speed however slow the machine is.
     node tools/film.js out.mp4 [seconds=20] [width=1280] [fps=30] [time=13] [camera second=1]
   Needs Playwright with Chromium, and ffmpeg (set FFMPEG=/path/to/ffmpeg if it is not on the path). */
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const root = path.join(__dirname, '..'), [, , out, sec = 20, W = 1280, fps = 30, time = 13, at = 1] = process.argv, H = Math.round(W * 9 / 32) * 2;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp' };
(async () => {
  const srv = http.createServer((r, s) => { const f = path.join(root, path.normalize(decodeURIComponent(r.url.split('?')[0])).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); s.end(b); }); }).listen(0, '127.0.0.1');
  await new Promise((ok) => srv.once('listening', ok));
  const args = process.env.GPU ? ['--use-angle=' + process.env.GPU, '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const b = await chromium.launch({ args }), p = await b.newPage({ viewport: { width: +W, height: H } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?still=1&scale=1&time=${time}&at=${at}`); await p.waitForFunction(() => window.AQ && AQ.debug, null, { timeout: 120000 });
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(sec * fps), t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const d = await p.evaluate((dt) => { AQ.debug.advance(dt); AQ.debug.draw(); return document.getElementById('sea').toDataURL('image/jpeg', 0.96); }, 1 / fps);
    if (!ff.stdin.write(Buffer.from(d.slice(23), 'base64'))) await new Promise((ok) => ff.stdin.once('drain', ok));
    if (i % 60 === 59) console.log(`${i + 1}/${n} frames, ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms each`);
  }
  ff.stdin.end(); await new Promise((ok) => ff.on('close', ok)); await b.close(); srv.close(); console.log(out);
})().catch((e) => { console.error(e); process.exit(1); });

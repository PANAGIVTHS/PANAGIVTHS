// Records only the visible frame (window.CROP) of a bigger pond:
// warm up, spawn koi outside the frame, run, send them out, stop when the frame is empty again.
//
//   node capture4.js PAGE.html OUT_DIR WIDTH HEIGHT MODE RUN_FOR MAX_SECS
//   MODE contrib: koi eat every day with contributions, then leave (RUN_FOR unused)
//   MODE header:  koi swim for RUN_FOR seconds of pond time, then leave
// env: DATA=data.json (contrib: the calendar and the frame's "N IN THE LAST 12 MONTHS"),
//      SEED (the pond's random seed; the koi's path and the loop length depend on it),
//      FPS (default 15), CHROME (browser binary; default Playwright's),
//      FONT_DIR (JetBrains Mono TTFs; default the Debian/Ubuntu package path)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [,, html, outDir, W, H, mode, runFor, maxSecs] = process.argv;
const FPS = +(process.env.FPS || 15);
const FONT_DIR = process.env.FONT_DIR || '/usr/share/fonts/truetype/jetbrains-mono';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (process.env.SEED) await p.addInitScript(s => { window.SEED = s; }, +process.env.SEED);
  if (process.env.DATA) {
    const cal = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8')).calendar;
    const total = cal.counts.slice(-365).reduce((a, n) => a + n, 0);  // same window as panels.py
    await p.addInitScript(([cal, right]) => { window.GRAPH_DATA = cal; window.CHROME_RIGHT = right; },
      [{ start: cal.start, counts: cal.counts }, `${total} IN THE LAST 12 MONTHS`]);
  } else if (mode === 'contrib') throw new Error('contrib needs DATA=data.json');
  // the pond draws in JetBrains Mono; load it from files so the look doesn't depend on system fonts
  const face = (w, f) => `@font-face{font-family:"JetBrains Mono";font-weight:${w};src:url("file://${path.join(FONT_DIR, f)}")}`;
  await p.goto('file://' + path.resolve(html));
  await p.addStyleTag({ content: face(300, 'JetBrainsMono-Light.ttf') + face(400, 'JetBrainsMono-Regular.ttf') });
  const loaded = await p.evaluate(async () => (await Promise.all(['13px "JetBrains Mono"', '300 34px "JetBrains Mono"']
    .map(f => document.fonts.load(f)))).every(l => l.length));
  if (!loaded) throw new Error(`JetBrains Mono not found in ${FONT_DIR}`);
  await p.waitForTimeout(300);
  await p.evaluate(() => resize());
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
  const step = 1000 / 30, perFrame = Math.round(30 / FPS);  // the pond always steps at 30 Hz
  await p.evaluate(step => {
    window.__now = performance.now();
    for (let n = 0; n < 300; n++) { window.__now += step; frame(window.__now); }
    if (typeof leaves !== "undefined") leaves.length = 0;
    __spawn(); window.__phase = "run"; window.__bites = 0; window.__t0 = t;
    const R = window.CROP, c = document.createElement("canvas"); c.width = R.w; c.height = R.h; window.__cc = c;
  }, step);
  let i = 0, settle = 0;
  for (; i < +maxSecs * FPS; i++) {
    const [data, state] = await p.evaluate(([step, mode, runFor, perFrame]) => {
      for (let k = 0; k < perFrame; k++) { window.__now += step; frame(window.__now); }
      if (!window.__exiting) {
        if (mode === "header" && t - window.__t0 > runFor) __startExit();
        if (mode === "contrib" && window.__phase === "finale") __startExit();
        if (window.__exiting) window.__exitAt = t - window.__t0;
      }
      const R = window.CROP, dpr = canvas.width / W, x = window.__cc.getContext("2d");
      x.drawImage(canvas, R.x * dpr, R.y * dpr, R.w * dpr, R.h * dpr, 0, 0, R.w, R.h);
      const out = window.__exiting && allOut() && (mode === "header" || window.__done);
      return [window.__cc.toDataURL("image/png"), out];
    }, [step, mode, +runFor, perFrame]);
    fs.writeFileSync(`${outDir}/f${String(i).padStart(4, '0')}.png`, Buffer.from(data.split(',')[1], 'base64'));
    if (state) { if (++settle > 1.5 * FPS) break; } else settle = 0;  // ~1.5 s of empty frame so ripples fade
  }
  const [eats, exitAt] = await p.evaluate(() => [window.__bites, window.__exitAt]);
  await b.close();
  console.log(html, 'frames', i + 1, 'seconds', ((i + 1) / FPS).toFixed(1), 'eats', eats, 'exit at', (exitAt || 0).toFixed(1), 'errors', errs);
  if (errs.length) process.exit(1);
  if (i >= +maxSecs * FPS) { console.error('the koi never left the frame within MAX_SECS'); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });

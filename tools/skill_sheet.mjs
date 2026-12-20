// The skill-clip contact sheet (docs/SKILL_ANIMATIONS.md §6): plays the review reel (Extras → Cutscenes → Skill
// clips) on one investigator in a headless browser and freezes each clip at three moments: half-way to its `hit`,
// on `hit`, and part-way through the follow-through. Writes the frames and an index.html grid to <out>.
//
//   npx vite --port 5179 &                      (a dev server)
//   node tools/skill_sheet.mjs [who=mikey] [out=skill-sheet] [clips=all] [yaw=300]
//   e.g. node tools/skill_sheet.mjs monica /tmp/sheet Swing_2H,Bandage,Present@saints-relic 240
//
// URL: SHEET_URL (default http://localhost:5179/). Clips play slowed (SHEET_SLOW, default 4) so no moment is missed.
// SHEET_PITCH, SHEET_DIST: the camera's (degrees, cells; default 8, 0.42). SHEET_AT=0.2,0.5: freeze every clip at these times (seconds) in place of the three moments (a frame
// tools/prop_clip_check.mjs names).
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Playwright is not a dependency of the game: required (so a global install on NODE_PATH is found too).
const { chromium } = createRequire(import.meta.url)('playwright');

const [who = 'mikey', out = 'skill-sheet', clipArg = 'all', yawArg = '300'] = process.argv.slice(2);
const URL = process.env.SHEET_URL ?? 'http://localhost:5179/';
const SLOW = Number(process.env.SHEET_SLOW ?? 4);
const CAM = { pitch: Number(process.env.SHEET_PITCH ?? 8), dist: Number(process.env.SHEET_DIST ?? 0.42) };
const AT = process.env.SHEET_AT ? process.env.SHEET_AT.split(',').map(Number) : null;
const LIMIT_MS = 30 * 60 * 1000;

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__reviewSkills, null, { timeout: 90000 });
await page.waitForTimeout(1500);
const clips = clipArg === 'all' ? null : clipArg.split(',');
await page.evaluate((s) => { window.__cutsceneSlow = s; }, SLOW);
page.evaluate(([w, c, y, cam]) => window.__reviewSkills(w, c ?? undefined, { yaw: y, ...cam }), [who, clips, Number(yawArg), CAM]).catch(() => {});
await page.waitForFunction(() => window.__cutsceneNow()?.cast?.who, null, { timeout: 120000 });

const rows = [];                 // [clip, [file, file, file]]
let last = null, done = 0, seen = false;
const t0 = Date.now();
while (Date.now() - t0 < LIMIT_MS) {
  const s = await page.evaluate(() => {
    const c = window.__cutsceneNow();
    const ch = c?.cast?.who?.ch;
    const os = ch?.oneShot;
    return c ? { name: os?.name, t: os?.action.time ?? 0, dur: os?.action.getClip().duration ?? 1, hit: os ? ch.events[os.name]?.hit : undefined } : null;
  });
  if (!s) { if (seen) break; await page.waitForTimeout(100); continue; }
  seen = true;
  if (!s.name) last = null;                     // between clips (the same clip may come twice, with two cards)
  if (s.name && s.name !== last) { last = s.name; done = 0; rows.push([s.name, []]); }
  if (s.name) {
    const hit = Number.isFinite(s.hit) ? s.hit : s.dur * 0.4;
    const marks = AT ?? [hit * 0.5, hit, hit + (s.dur - hit) * 0.4];
    if (done < marks.length && s.t >= marks[done] - 0.01) {
      await page.evaluate(() => { window.__cutsceneSlow = 1e9; });       // freeze
      await page.waitForTimeout(400);
      const file = `${String(rows.length - 1).padStart(2, '0')}_${s.name}_${done}.png`;
      await page.screenshot({ path: join(out, file) });
      rows.at(-1)[1].push(file);
      await page.evaluate((x) => { window.__cutsceneSlow = x; }, SLOW);
      done++;
    }
  }
  await page.waitForTimeout(30);
}
await browser.close();

const html = `<!DOCTYPE html><meta charset="utf-8"><title>Skill clips · ${who}</title>
<style>body{background:#111;color:#ddd;font:13px sans-serif;margin:16px}table{border-collapse:collapse}
td{padding:4px;vertical-align:top}img{width:320px;display:block}th{text-align:left;padding:8px 4px 2px}</style>
<h1>Skill clips · ${who} (yaw ${yawArg})</h1><p>Each clip: half-way to its hit, on the hit, the follow-through.</p>
<table>${rows.map(([c, fs]) => `<tr><th colspan="3">${c}</th></tr><tr>${fs.map((f) => `<td><img src="${f}"></td>`).join('')}</tr>`).join('')}</table>`;
await writeFile(join(out, 'index.html'), html);
console.log(`${rows.length} clips, ${rows.reduce((n, r) => n + r[1].length, 0)} frames -> ${join(out, 'index.html')}`);
if (errors.length) console.log('page errors:\n' + errors.slice(0, 10).join('\n'));

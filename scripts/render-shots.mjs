// Lantern Cup Soccer — renders the three screenshots from the game's own
// render code under node, using @napi-rs/canvas. Not loaded by the browser
// and never imported by main.ts.

import { createCanvas } from '/home/hatch/workspace/makefun/tools/node_modules/@napi-rs/canvas/index.js';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawMatch, VIEW } from '../game/src/render.js';
import { stageFullTimeScene, stageKickoffScene, stageMidMatchScene } from '../game/src/shots.js';

const here = dirname(fileURLToPath(import.meta.url));
const shotsDir = join(here, '..', 'screenshots');
mkdirSync(shotsDir, { recursive: true });

const scenes = [
  { name: '1-start.jpg', stage: stageKickoffScene },
  { name: '2-play.jpg', stage: stageMidMatchScene },
  { name: '3-end.jpg', stage: stageFullTimeScene },
];

for (const scene of scenes) {
  const match = scene.stage();
  const canvas = createCanvas(VIEW.width, VIEW.height);
  const ctx = canvas.getContext('2d');
  drawMatch(ctx, match);
  let quality = 88;
  let buffer = canvas.toBuffer('image/jpeg', quality);
  while (buffer.length > 256 * 1024 && quality > 40) {
    quality -= 8;
    buffer = canvas.toBuffer('image/jpeg', quality);
  }
  const path = join(shotsDir, scene.name);
  writeFileSync(path, buffer);
  const bytes = statSync(path).size;
  console.log(`${scene.name}: ${bytes} bytes (quality ${quality}), phase=${match.phase}, score=${match.score[0]}-${match.score[1]}, clock=${match.clockSeconds.toFixed(1)}s`);
}

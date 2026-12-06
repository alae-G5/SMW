// node scripts/stills.mjs 60 300 900 …  → out/stills/f<frame>.jpg (half size, for checking)
import path from 'node:path';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const ROOT = path.resolve(import.meta.dirname, '..');
const frames = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'SMW' });
console.log('total frames', composition.durationInFrames);
fs.mkdirSync(path.join(ROOT, 'out/stills'), { recursive: true });
for (const frame of frames) {
  await renderStill({ composition, serveUrl, frame, output: path.join(ROOT, `out/stills/f${frame}.jpg`), imageFormat: 'jpeg', scale: 0.5 });
  console.log('rendered', frame);
}

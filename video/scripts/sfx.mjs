// npm run sfx → public/sfx/{whoosh,bip,tick}.wav — tiny original sound effects made with code.
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const out = path.resolve(import.meta.dirname, '..', 'public', 'sfx');
fs.mkdirSync(out, { recursive: true });
let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function write(name, samples) {
  const n = samples.length;
  const peak = Math.max(...samples.map(Math.abs)) || 1;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  samples.forEach((v, i) => buf.writeInt16LE(Math.round((v / peak) * 0.8 * 32767), 44 + i * 2));
  fs.writeFileSync(path.join(out, `${name}.wav`), buf);
}

// Whoosh: noise through a sweeping band-pass, swelling then fading (0.6 s)
{
  const n = Math.floor(SR * 0.6); const s = new Float32Array(n);
  let lp = 0, bp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const cut = 0.02 + 0.25 * Math.sin(Math.PI * t);
    lp += cut * (rnd() - lp); bp += 0.5 * (lp - bp);
    s[i] = (lp - bp) * Math.sin(Math.PI * t) ** 1.5;
  }
  write('whoosh', s);
}
// Bip: clean scanner beep, two quick tones (0.25 s)
{
  const n = Math.floor(SR * 0.25); const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR; const f = t < 0.11 ? 1320 : 1760;
    s[i] = Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.004) * Math.exp(-((t % 0.11) * 18));
  }
  write('bip', s);
}
// Tick: soft wooden click + tiny chime (0.3 s)
{
  const n = Math.floor(SR * 0.3); const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    s[i] = rnd() * Math.exp(-t * 180) * 0.8 + Math.sin(2 * Math.PI * 1567 * t) * Math.exp(-t * 14) * 0.4;
  }
  write('tick', s);
}
console.log('  Sound effects written to public/sfx/');

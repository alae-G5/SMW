// npm run music → public/music.wav
// An original, royalty-free background track made with code:
// warm pads, soft bass, a gentle arpeggio and a light lo-fi beat (92 BPM, A minor).
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const SECONDS = Number(process.argv[2]) || 200;
const N = SR * SECONDS;
const BPM = 92;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;

const L = new Float32Array(N);
const R = new Float32Array(N);
const padBus = new Float32Array(N); // goes through reverb
const duck = new Float32Array(N).fill(1); // sidechain from the kick

const midi = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// vi – IV – I – V in A minor with soft extensions (Am9, Fmaj7, Cadd9, G6)
const CHORDS = [
  [57, 60, 64, 67, 71], // Am9
  [53, 57, 60, 64, 67], // Fmaj7(9)
  [48, 55, 60, 62, 64], // Cadd9
  [55, 59, 62, 64, 67], // G6
];
const BASS = [45, 41, 36, 43];

const totalBars = Math.floor(SECONDS / BAR);
// Song shape: bars 0-3 pads only · 4-7 + bass & hats · 8.. full · last 6 bars: drums out, fade
const drumsOn = (bar) => bar >= 8 && bar < totalBars - 6;
const bassOn = (bar) => bar >= 4 && bar < totalBars - 3;
const arpOn = (bar) => bar >= 6 && bar < totalBars - 4;

function add(buf, i, v) { if (i >= 0 && i < N) buf[i] += v; }

/* ---------- Pads: detuned saws through a slow low-pass ---------- */
for (let bar = 0; bar < totalBars; bar++) {
  const chord = CHORDS[Math.floor(bar / 2) % 4];
  if (bar % 2) continue; // each chord lasts 2 bars
  const start = Math.floor(bar * BAR * SR);
  const len = Math.floor(2 * BAR * SR);
  chord.forEach((note, k) => {
    for (const det of [-0.08, 0.08]) {
      const f = midi(note + det);
      let phase = rnd();
      let lp = 0;
      const pan = (k / (chord.length - 1)) * 0.6 - 0.3;
      for (let i = 0; i < len + SR; i++) {
        const t = i / SR;
        const env = Math.min(1, t / 1.2) * (i < len ? 1 : Math.max(0, 1 - (i - len) / SR));
        phase += f / SR; phase -= Math.floor(phase);
        const saw = 2 * phase - 1;
        const cutoff = 0.02 + 0.015 * Math.sin(2 * Math.PI * 0.07 * (start + i) / SR);
        lp += cutoff * (saw - lp);
        const v = lp * env * 0.045;
        add(padBus, start + i, v);
        add(L, start + i, v * (0.5 - pan) * 0.6);
        add(R, start + i, v * (0.5 + pan) * 0.6);
      }
    }
  });
}

/* ---------- Kick, clap, hats ---------- */
for (let bar = 0; bar < totalBars; bar++) {
  if (!drumsOn(bar)) continue;
  for (let beat = 0; beat < 4; beat++) {
    const t0 = Math.floor((bar * BAR + beat * BEAT) * SR);
    if (beat === 0 || beat === 2 || (beat === 3 && bar % 4 === 3)) {
      const off = beat === 3 ? Math.floor(BEAT / 2 * SR) : 0;
      let ph = 0;
      for (let i = 0; i < SR * 0.45; i++) {
        const t = i / SR;
        const f = 45 + 80 * Math.exp(-t * 28);
        ph += f / SR;
        const v = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 7.5) * 0.55;
        add(L, t0 + off + i, v); add(R, t0 + off + i, v);
      }
      for (let i = 0; i < SR * 0.35; i++) { // sidechain dip
        const idx = t0 + off + i;
        if (idx < N) duck[idx] = Math.min(duck[idx], 0.45 + 0.55 * Math.min(1, i / (SR * 0.3)));
      }
    }
    if (beat === 1 || beat === 3) { // soft clap: filtered noise
      let hp = 0; let prev = 0;
      for (let i = 0; i < SR * 0.22; i++) {
        const t = i / SR;
        const n = rnd() * 2 - 1;
        hp = 0.85 * (hp + n - prev); prev = n;
        const v = hp * Math.exp(-t * 22) * 0.16;
        add(L, t0 + i, v * 0.9); add(R, t0 + i, v);
        add(padBus, t0 + i, v * 0.4);
      }
    }
    for (const half of [0, 0.5]) { // hats on 8ths
      const h0 = t0 + Math.floor(half * BEAT * SR);
      let hp = 0; let prev = 0;
      const vel = half ? 0.05 : 0.075;
      for (let i = 0; i < SR * 0.05; i++) {
        const n = rnd() * 2 - 1;
        hp = 0.6 * (hp + n - prev); prev = n;
        const v = hp * Math.exp(-(i / SR) * 90) * vel;
        add(L, h0 + i, v * 0.7); add(R, h0 + i, v);
      }
    }
  }
}

/* ---------- Bass: round sine with a little grit ---------- */
for (let bar = 0; bar < totalBars; bar++) {
  if (!bassOn(bar)) continue;
  const root = BASS[Math.floor(bar / 2) % 4];
  for (const beat of [0, 1.5, 2.5]) {
    const t0 = Math.floor((bar * BAR + beat * BEAT) * SR);
    const f = midi(root);
    const len = SR * BEAT * (beat === 0 ? 1.4 : 0.9);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      ph += f / SR;
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2);
      const v = Math.tanh(1.6 * Math.sin(2 * Math.PI * ph)) * env * 0.2;
      add(L, t0 + i, v); add(R, t0 + i, v);
    }
  }
}

/* ---------- Arpeggio: soft bell-like plucks on 8ths ---------- */
for (let bar = 0; bar < totalBars; bar++) {
  if (!arpOn(bar)) continue;
  const chord = CHORDS[Math.floor(bar / 2) % 4];
  const pattern = [0, 2, 4, 3, 1, 3, 4, 2];
  for (let s = 0; s < 8; s++) {
    const t0 = Math.floor((bar * BAR + s * BEAT / 2) * SR);
    const f = midi(chord[pattern[s] % chord.length] + 12);
    const pan = s % 2 ? 0.7 : 0.3;
    for (let i = 0; i < SR * 0.6; i++) {
      const t = i / SR;
      const env = Math.exp(-t * 6);
      const v = (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 12)) * env * 0.028;
      add(L, t0 + i, v * (1 - pan) * 2); add(R, t0 + i, v * pan * 2);
      add(padBus, t0 + i, v * 0.8);
    }
  }
}

/* ---------- Reverb (Schroeder: 4 combs + 2 all-passes) on the pad bus ---------- */
function reverb(input) {
  const out = new Float32Array(N);
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ d, buf: new Float32Array(d), i: 0, f: 0.84 }));
  for (let n = 0; n < N; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.buf[c.i] = input[n] + y * c.f;
      c.i = (c.i + 1) % c.d;
      s += y;
    }
    out[n] = s * 0.25;
  }
  for (const d of [225, 556]) {
    const buf = new Float32Array(d); let i = 0;
    for (let n = 0; n < N; n++) {
      const y = buf[i];
      const x = out[n];
      buf[i] = x + y * 0.5;
      out[n] = y - x * 0.5;
      i = (i + 1) % d;
    }
  }
  return out;
}
const wet = reverb(padBus);

/* ---------- Mix, sidechain, fades, master ---------- */
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 3) * Math.min(1, (SECONDS - t) / 6);
  L[i] = (L[i] * duck[i] + wet[i] * 0.55) * fade;
  R[i] = (R[i] * duck[i] + wet[(i + 331) % N] * 0.55) * fade;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const gain = 0.89 / peak;
const pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVE', 8);
pcm.write('fmt ', 12); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34);
pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  pcm.writeInt16LE(Math.round(Math.tanh(L[i] * gain) * 32767), 44 + i * 4);
  pcm.writeInt16LE(Math.round(Math.tanh(R[i] * gain) * 32767), 46 + i * 4);
}
const out = path.resolve(import.meta.dirname, '..', 'public', 'music.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, pcm);
console.log(`  Music written: public/music.wav (${SECONDS}s, ${BPM} BPM)`);

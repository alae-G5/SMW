// Turns the script + the real voice lengths (src/timing.json) into a frame-exact timeline.
import { SCENES } from './script';
import timing from './timing.json';

export const FPS = 30;
export const T = 18; // transition length between scenes (frames)
const LEAD = 0.55; // silence before the first line of a scene (s)
const GAP = 0.42; // pause between lines (s)
const TAIL = 0.75; // breathing room after the last line (s)
const EXTRA: Record<string, { lead?: number; tail?: number; min?: number }> = {
  intro: { lead: 1.6, tail: 0.6 },
  signin: { tail: 1.2 },
  join: { tail: 1.4 },
  homework: { tail: 1.2 },
  updates: { tail: 1.6, min: 6 },
  people: { tail: 1.4 },
  teachers: { lead: 0.4, tail: 1.0 },
  tools: { tail: 1.6, min: 8 },
  phone: { tail: 1.4, min: 7 },
  safety: { tail: 1.8, min: 9 },
  outro: { lead: 1.0, tail: 3.6 },
};

const secondsOf = (id: string, ar: string) => (timing as Record<string, number>)[id] ?? Math.max(1.4, ar.length * 0.072 + 0.35);
const f = (s: number) => Math.round(s * FPS);

export type TimedLine = { id: string; lat: string; from: number; dur: number; scene: string; local: number };
export type TimedScene = { id: string; from: number; dur: number; lines: TimedLine[] };

export const TIMELINE: TimedScene[] = [];
export const LINES: TimedLine[] = [];

let cursor = 0;
SCENES.forEach((scene, i) => {
  const ex = EXTRA[scene.id] || {};
  let t = (ex.lead ?? LEAD) + (i > 0 ? T / FPS : 0); // skip past the incoming transition
  const lines: TimedLine[] = [];
  scene.lines.forEach((l) => {
    const d = secondsOf(l.id, l.ar);
    lines.push({ id: l.id, lat: l.lat, scene: scene.id, local: f(t), dur: f(d), from: 0 });
    t += d + GAP;
  });
  t += (ex.tail ?? TAIL) - GAP;
  const dur = Math.max(f(t), f(ex.min ?? 4));
  const from = cursor;
  lines.forEach((l) => { l.from = from + l.local; LINES.push(l); });
  TIMELINE.push({ id: scene.id, from, dur, lines });
  cursor = from + dur - T; // the next scene starts during this one's transition
});

export const TOTAL = cursor + T;

/** Frame (inside its scene) where line `id` starts. */
export const at = (id: string) => LINES.find((l) => l.id === id)?.local ?? 0;
export const lineDur = (id: string) => LINES.find((l) => l.id === id)?.dur ?? 60;

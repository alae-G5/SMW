// npm run voice
// 1. Reads your ElevenLabs key from elevenlabs.env (never committed).
// 2. If no VOICE_ID is set, searches the ElevenLabs voice library for a deep,
//    male, Arabic narrator, adds the best match to your account and saves its id.
// 3. Generates one MP3 per line of the script (public/voice/l01.mp3 …)
//    and writes their exact lengths to src/timing.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseMedia } from '@remotion/media-parser';
import { nodeReader } from '@remotion/media-parser/node';

const ROOT = path.resolve(import.meta.dirname, '..');
const ENV = path.join(ROOT, 'elevenlabs.env');
const API = 'https://api.elevenlabs.io';

function readEnv() {
  if (!fs.existsSync(ENV)) return {};
  return Object.fromEntries(fs.readFileSync(ENV, 'utf8').split(/\r?\n/)
    .filter((l) => /^\s*[A-Z_]+\s*=/.test(l))
    .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
}
function saveEnvValue(key, value) {
  let text = fs.readFileSync(ENV, 'utf8');
  const re = new RegExp(`^${key}=.*$`, 'm');
  text = re.test(text) ? text.replace(re, `${key}=${value}`) : `${text.trimEnd()}\n${key}=${value}\n`;
  fs.writeFileSync(ENV, text);
}

const env = readEnv();
const KEY = env.ELEVENLABS_API_KEY;
if (!KEY || KEY.startsWith('paste')) {
  console.error('\n  Paste your ElevenLabs API key into video/elevenlabs.env first (line ELEVENLABS_API_KEY=...).\n');
  process.exit(1);
}
const headers = { 'xi-api-key': KEY, 'Content-Type': 'application/json' };

async function call(url, opts = {}) {
  const res = await fetch(API + url, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  if (!res.ok) throw new Error(`${res.status} ${url}: ${(await res.text()).slice(0, 400)}`);
  return res;
}

/* ---------- 1. Pick a narrator ---------- */
let voiceId = env.VOICE_ID;
if (!voiceId) {
  console.log('  Looking for a deep, male, Arabic narrator in the ElevenLabs voice library…');
  const q = new URLSearchParams({ page_size: '60', gender: 'male', language: 'ar' });
  const { voices = [] } = await (await call(`/v1/shared-voices?${q}`)).json();
  const score = (v) => {
    const t = `${v.name} ${v.accent} ${v.descriptive} ${v.use_case} ${v.description} ${v.locale}`.toLowerCase();
    return (/(moroc|darija|maghreb|ar-ma)/.test(t) ? 6 : 0)
      + (/(deep|bass|low|grave|rich)/.test(t) ? 4 : 0)
      + (/(narrat|documentar|story|cinematic|trailer|informative|education)/.test(t) ? 3 : 0)
      + (/(middle|old)/.test(t) ? 1 : 0)
      + Math.log10((v.cloned_by_count || 0) + 1);
  };
  const ranked = voices.sort((a, b) => score(b) - score(a));
  if (!ranked.length) throw new Error('No Arabic male voices found in the library.');
  console.log('\n  Best matches (listen to the previews in your browser):');
  ranked.slice(0, 6).forEach((v, i) => console.log(`   ${i + 1}. ${v.name} — ${v.accent || ''} ${v.descriptive || ''} ${v.use_case || ''}\n      ${v.preview_url}`));
  const best = ranked[0];
  const added = await (await call(`/v1/voices/add/${best.public_owner_id}/${best.voice_id}`, {
    method: 'POST', body: JSON.stringify({ new_name: `SMW narrator (${best.name})` }),
  })).json();
  voiceId = added.voice_id;
  saveEnvValue('VOICE_ID', voiceId);
  console.log(`\n  Using "${best.name}". Saved its id in elevenlabs.env (change VOICE_ID there to try another).\n`);
}

/* ---------- 2. Generate every line ---------- */
const { ALL_LINES } = await import('../src/script.ts').catch(async () => {
  // Node without TypeScript support: read the file and evaluate the data part.
  const src = fs.readFileSync(path.join(ROOT, 'src/script.ts'), 'utf8')
    .replace(/export type[^;]+;/g, '').replace(/: Scene\[\]/g, '').replace(/export /g, '');
  return new Function(`${src}; return { ALL_LINES };`)();
});

// Pick the newest model that can speak Arabic (v4 → v3 → multilingual v2), unless MODEL_ID is set.
let model = env.MODEL_ID && env.MODEL_ID !== 'auto' ? env.MODEL_ID : null;
if (!model) {
  try {
    const models = await (await call('/v1/models')).json();
    const arabic = models.filter((m) => m.can_do_text_to_speech && (m.languages || []).some((l) => l.language_id === 'ar'));
    const rank = (id) => (/v4/.test(id) ? 4 : /v3/.test(id) ? 3 : /multilingual_v2/.test(id) ? 2 : 1);
    arabic.sort((a, b) => rank(b.model_id) - rank(a.model_id));
    model = arabic[0]?.model_id || 'eleven_multilingual_v2';
  } catch { model = 'eleven_multilingual_v2'; }
}
console.log(`  Model: ${model}`);
const outDir = path.join(ROOT, 'public', 'voice');
fs.mkdirSync(outDir, { recursive: true });
const timing = {};

for (let i = 0; i < ALL_LINES.length; i++) {
  const line = ALL_LINES[i];
  const file = path.join(outDir, `${line.id}.mp3`);
  if (!fs.existsSync(file) || env.REGENERATE === '1') {
    const body = {
      text: line.ar,
      model_id: model,
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 0.95 },
    };
    if (/multilingual|turbo|flash/.test(model)) {
      body.previous_text = ALL_LINES[i - 1]?.ar;
      body.next_text = ALL_LINES[i + 1]?.ar;
    }
    let res;
    try {
      res = await call(`/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify(body) });
    } catch (err) {
      if (model === 'eleven_multilingual_v2' || /401|quota|credits/i.test(err.message)) throw err;
      console.log(`\n  ${model} failed (${err.message.slice(0, 120)}). Falling back to eleven_multilingual_v2.`);
      model = 'eleven_multilingual_v2';
      body.model_id = model;
      res = await call(`/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify(body) });
    }
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    process.stdout.write(`  ${line.id} ✓ `);
  }
  const { durationInSeconds } = await parseMedia({ src: file, reader: nodeReader, fields: { durationInSeconds: true } });
  timing[line.id] = Math.round(durationInSeconds * 1000) / 1000;
}

const total = Object.values(timing).reduce((a, b) => a + b, 0);
timing._voice = 1; // tells the video that real voice files exist
fs.writeFileSync(path.join(ROOT, 'src', 'timing.json'), JSON.stringify(timing, null, 2));
console.log(`\n\n  Done: ${ALL_LINES.length} lines, ${total.toFixed(1)} s of speech. Timing saved to src/timing.json.\n`);

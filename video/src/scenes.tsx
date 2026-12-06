import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, sans, serif, SHOT_W, SHOT_H } from './theme';
import { at, lineDur } from './layout';
import {
  Background, BrowserFrame, Cursor, KineticTitle, Phone, Pill, QR, SceneLabel, Spotlight, StudentCard, clamp, ease, prog, px, useSpring,
} from './components';

const center: React.CSSProperties = { position: 'absolute', left: '50%', top: '50%' };

/* =============================== 1. INTRO =============================== */
export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const logo = useSpring(8);
  const rise = prog(frame, at('l02') - 6, 40);
  const line = prog(frame, 0, 30);
  return (
    <AbsoluteFill>
      <Background />
      {/* Title block: centred, then floats up when the site appears */}
      <div style={{
        ...center, transform: `translate(-50%, ${-50 - rise * 62}%) scale(${1 - rise * 0.42})`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22,
      }}>
        <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -20}deg)` }}>
          <svg width="120" height="120" viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" rx="5" fill={C.green} /><rect x="12" y="8" width="8" height="2.5" rx="1.25" fill={C.night} /><circle cx="11" cy="18" r="3.5" fill={C.mint} /><rect x="18" y="15" width="7" height="7" rx="1.5" fill="#fff" /></svg>
        </div>
        <KineticTitle text="SMW" start={14} size={260} align="center" stagger={0} style={{ letterSpacing: 12 }} />
        <div style={{ width: 520 * line, height: 3, background: `linear-gradient(90deg, transparent, ${C.marker}, transparent)` }} />
        <div style={{ opacity: 1 - rise }}>
          <KineticTitle text="School Management Website" start={34} size={54} font={sans} weight={500} color={C.soft} stagger={3} align="center" />
        </div>
      </div>
      {/* The website rises in 3D */}
      <div style={{
        position: 'absolute', left: '50%', top: 360, perspective: 2000,
        transform: `translate(-50%, ${(1 - rise) * 700}px)`, opacity: rise,
      }}>
        <div style={{ transform: `rotateX(${(1 - rise) * 35 + 6}deg)`, transformOrigin: '50% 0%' }}>
          <BrowserFrame src="shots/01-landing.png" width={1320} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 2. THE CARD =============================== */
export const CardScene: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = useSpring(at('l03') - 12, { damping: 14, stiffness: 90, mass: 1 });
  const qr = prog(frame, at('l04'), 14) * (1 - prog(frame, at('l05'), 20));
  const pass = prog(frame, at('l04') + 25, 45, Easing.linear);
  const fam = prog(frame, at('l05') + 5, 22);
  const out = prog(frame, at('l06') + 10, 24);
  const newCard = useSpring(at('l06') + 26, { damping: 12, stiffness: 110, mass: 0.9 });
  const stamp = prog(frame, at('l06') + 40, 12, Easing.out(Easing.back(2)));
  const sway = Math.sin(frame / 38) * 4;
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="01" text="Carte wa7da" />
      <div style={{ position: 'absolute', left: 1050, top: 210, perspective: 2200 }}>
        {/* old card */}
        <div style={{
          transform: `translate(${-out * 900}px, ${out * 120}px) rotateY(${-22 + sway + (1 - enter) * -50}deg) rotateX(${8}deg) rotateZ(${out * -18}deg) scale(${0.75 + enter * 0.25})`,
          opacity: enter * (1 - out), transformStyle: 'preserve-3d',
        }}>
          <StudentCard width={760} qrGlow={qr} passReveal={pass} />
          {out > 0 && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 260, color: C.red, fontFamily: sans, fontWeight: 800 }}>✕</div>}
        </div>
        {/* new card after reset */}
        {frame > at('l06') + 20 && (
          <div style={{ position: 'absolute', top: 0, transform: `translateY(${(1 - newCard) * -700}px) rotateY(${-18 + sway}deg) rotateX(8deg)`, opacity: newCard }}>
            <StudentCard width={760} seed={11} passcode="M4TQZ-8HWRA" stamp={stamp} />
          </div>
        )}
      </div>
      {/* Callouts on the left */}
      <div style={{ position: 'absolute', left: 120, top: 260, width: 780, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <KineticTitle text="Kol tilmid, carte wa7da." start={at('l03')} size={86} />
        <div style={{ display: 'flex', gap: 18, opacity: prog(frame, at('l04'), 16), transform: `translateY(${(1 - prog(frame, at('l04'), 16)) * 20}px)` }}>
          <Pill>▦ QR code</Pill><Pill bg={C.mint}>🔑 Code sirri · 10 7rouf</Pill>
        </div>
        <div style={{ display: 'flex', gap: 18, opacity: fam, transform: `translateY(${(1 - fam) * 20}px)` }}>
          <Pill bg="#ffffff14" color={C.chalk}>📱 Tilmid</Pill>
          <Pill bg="#ffffff14" color={C.chalk}>👨‍👩‍👧 Lwalidin</Pill>
          <Pill bg="transparent" color={C.soft} style={{ paddingLeft: 0 }}>→ nefs l-code</Pill>
        </div>
        <div style={{ opacity: prog(frame, at('l06'), 16) }}>
          <Pill bg={C.red} color="#fff">Da3t? Beddelha ↻</Pill>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 3. JOIN =============================== */
const STEPS = [
  { icon: '🏫', t: 'Code dyal lmadrasa' },
  { icon: '🖼️', t: 'Tswira' },
  { icon: '📚', t: 'Lmadda li kat7ebb' },
  { icon: '🧠', t: 'Kifach kat9ra' },
];
export const JoinScene: React.FC = () => {
  const frame = useCurrentFrame();
  const s = at('l08');
  const d = lineDur('l08');
  const shot = prog(frame, 6, 30);
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="02" text="Profil jdid" />
      <div style={{ position: 'absolute', left: 120, top: 210 }}>
        <KineticTitle text="4 khatawat, w safi." start={at('l07')} size={96} />
      </div>
      <div style={{ position: 'absolute', left: 120, top: 360, width: 860 }}>
        {/* progress line */}
        <div style={{ position: 'absolute', left: 43, top: 40, width: 4, height: 330, background: '#ffffff18' }} />
        <div style={{ position: 'absolute', left: 43, top: 40, width: 4, height: 330 * prog(frame, s, d, Easing.linear), background: C.marker }} />
        {STEPS.map((st, i) => {
          const p = prog(frame, s + (d / 4) * i, 14);
          return (
            <div key={st.t} style={{ display: 'flex', alignItems: 'center', gap: 30, height: 112, opacity: 0.25 + p * 0.75 }}>
              <div style={{
                width: 90, height: 90, borderRadius: 45, display: 'grid', placeItems: 'center', fontSize: 40,
                background: p > 0.5 ? C.marker : '#ffffff12', transform: `scale(${0.85 + p * 0.15})`, zIndex: 1,
              }}>{st.icon}</div>
              <div style={{ fontFamily: sans, fontSize: 48, fontWeight: 600, color: C.chalk, transform: `translateX(${(1 - p) * 30}px)` }}>{st.t}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', right: 110, top: 250, perspective: 1800, opacity: shot }}>
        <div style={{ transform: `rotateY(${-18 + (1 - shot) * -20}deg) translateX(${(1 - shot) * 200}px)` }}>
          <BrowserFrame src="shots/03-join.png" width={860} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 4. HOME (camera tour) =============================== */
type Cam = { f: number; s: number; cx: number; cy: number };
function camera(frame: number, keys: Cam[]) {
  let k = keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]; const b = keys[i + 1];
    if (frame >= a.f && frame <= b.f) {
      const p = interpolate(frame, [a.f, b.f], [0, 1], { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) });
      return { s: a.s + (b.s - a.s) * p, cx: a.cx + (b.cx - a.cx) * p, cy: a.cy + (b.cy - a.cy) * p };
    }
    if (frame > b.f) k = b;
  }
  return k;
}
const W = 1500; const H = (W * SHOT_H) / SHOT_W;
const mid = (r: number[]) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const R_AVG = [415, 207, 1383, 607];
const R_PLAN = [1410, 207, 2094, 661];
const R_ATT = [1410, 690, 2094, 1012];
const R_BELL = [1738, 112, 1908, 164];

export const HomeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t10 = at('l10'); const t11 = at('l11'); const t12 = at('l12'); const t13 = at('l13');
  const k = (f: number, s: number, r: number[]) => ({ f, s, cx: mid(r)[0], cy: mid(r)[1] });
  const cam = camera(frame, [
    { f: 0, s: 0.92, cx: SHOT_W / 2, cy: SHOT_H / 2 }, { f: t10 - 14, s: 1, cx: SHOT_W / 2, cy: SHOT_H / 2 },
    k(t10 + 8, 1.75, R_AVG), k(t11 - 8, 1.8, R_AVG), k(t11 + 12, 1.85, R_PLAN), k(t12 - 8, 1.9, R_PLAN),
    k(t12 + 12, 2.05, R_ATT), k(t13 - 8, 2.1, R_ATT), k(t13 + 10, 2.6, R_BELL), k(t13 + 40, 2.6, R_BELL),
  ]);
  const enter = prog(frame, 0, 26);
  const spot = (from: number, to: number) => prog(frame, from, 12) * (1 - prog(frame, to - 10, 10));
  const updates = prog(frame, t13 + 42, 20);
  const badge = prog(frame, t13 + 18, 10, Easing.out(Easing.back(3)));
  const tx = W / 2 - px(cam.cx, W);
  const ty = H / 2 - px(cam.cy, W);
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="03" text="Sf7a dyalek" />
      <div style={{ ...center, width: W, height: H + 45, marginLeft: -W / 2, marginTop: -H / 2 + 20, opacity: enter }}>
        <div style={{ transform: `scale(${cam.s}) translate(${tx}px, ${ty}px)`, transformOrigin: '50% 50%', width: W }}>
          <BrowserFrame src="shots/04-home.png" width={W}>
            <Spotlight rect={R_AVG as [number, number, number, number]} width={W} opacity={spot(t10, t11)} />
            <Spotlight rect={R_PLAN as [number, number, number, number]} width={W} opacity={spot(t11, t12)} />
            <Spotlight rect={R_ATT as [number, number, number, number]} width={W} opacity={spot(t12, t13)} />
            <Spotlight rect={R_BELL as [number, number, number, number]} width={W} opacity={spot(t13, t13 + 50)} radius={40} />
            <div style={{
              position: 'absolute', left: px(1880, W), top: px(98, W), width: 30, height: 30, borderRadius: 15, background: C.red, color: '#fff',
              fontFamily: sans, fontSize: 18, fontWeight: 800, display: 'grid', placeItems: 'center', transform: `scale(${badge})`,
            }}>8</div>
          </BrowserFrame>
        </div>
      </div>
      {/* The updates panel slides in at the end */}
      <AbsoluteFill style={{ opacity: updates, background: `rgba(11,17,14,${updates * 0.9})` }}>
        <div style={{ ...center, transform: `translate(-50%, -48%) scale(${0.94 + updates * 0.06})` }}>
          <BrowserFrame src="shots/11-updates.png" width={1500} />
        </div>
      </AbsoluteFill>
      {/* Floating captions per focus */}
      {[
        { f: t10, to: t11, text: '📈 Lmo3addal · tla3 wla hbat' },
        { f: t11, to: t12, text: '🎯 Khotta dyal lmoraja3a, ghir lik' },
        { f: t12, to: t13, text: '🟩 F lwa9t · 🟨 m3attal · 🟥 ghayeb' },
      ].map((c) => {
        const p = prog(frame, c.f + 6, 14) * (1 - prog(frame, c.to - 8, 8));
        return (
          <div key={c.text} style={{ position: 'absolute', left: 120, top: 140, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>
            <Pill size={36}>{c.text}</Pill>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* =============================== 5. PEOPLE & PRIVACY =============================== */
export const PeopleScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t15 = at('l15');
  const enter = prog(frame, 0, 24);
  const lock = prog(frame, t15 + 4, 18, Easing.out(Easing.back(1.6)));
  const PW = 1400;
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="04" text="S7abek" />
      <div style={{ position: 'absolute', left: 120, top: 190, opacity: enter, transform: `translateY(${(1 - enter) * 40}px) scale(${1 - lock * 0.06})`, filter: `blur(${lock * 3}px) brightness(${1 - lock * 0.35})` }}>
        <BrowserFrame src="shots/09-people-drawer.png" width={PW}>
          <Spotlight rect={[1470, 0, 2160, 1350]} width={PW} opacity={prog(frame, at('l14') + 30, 14) * (1 - lock)} radius={4} />
        </BrowserFrame>
        <Cursor path={[
          { f: at('l14') - 4, x: 900, y: 700 }, { f: at('l14') + 18, x: px(600, PW), y: px(1030, PW) + 42, click: true },
          { f: at('l14') + 40, x: px(1700, PW), y: px(400, PW) },
        ]} />
      </div>
      {/* Grades locked */}
      <div style={{ ...center, transform: `translate(-50%,-50%) scale(${0.6 + lock * 0.4})`, opacity: lock }}>
        <div style={{ width: 760, padding: 48, borderRadius: 36, background: '#ffffff10', border: '2px solid #ffffff22', backdropFilter: 'blur(10px)', textAlign: 'center' }}>
          <div style={{ filter: 'blur(9px)', fontFamily: serif, fontSize: 56, color: C.chalk, lineHeight: 1.4 }}>Maths 16.5 · Physique 14<br />Anglais 17 · Histoire 18</div>
          <div style={{ fontSize: 120, marginTop: -150, position: 'relative' }}>🔒</div>
          <div style={{ marginTop: 20 }}><Pill size={40}>No9at = sirriya</Pill></div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 6. TEACHER =============================== */
export const TeacherScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t17 = at('l17'); const t18 = at('l18'); const t19 = at('l19');
  const intro = 1 - prog(frame, t17 - 6, 14);
  const login = prog(frame, t17 - 4, 18) * (1 - prog(frame, t18 - 8, 12));
  const book = prog(frame, t18 - 4, 18) * (1 - prog(frame, t19 - 8, 12));
  const imp = prog(frame, t19 - 4, 18);
  const dots = Math.floor(prog(frame, t17 + 20, 40, Easing.linear) * 12);
  const typed = '17'.slice(0, Math.floor(prog(frame, t18 + 34, 14, Easing.linear) * 2.99));
  const saved = prog(frame, t18 + 56, 12, Easing.out(Easing.back(2)));
  const fly = prog(frame, t19 + 10, 34, Easing.bezier(0.5, 0, 0.3, 1));
  const rows = (i: number) => prog(frame, t19 + 48 + i * 8, 12);
  const GW = 1500;
  return (
    <AbsoluteFill>
      <Background tint="#1B2A3A" />
      <SceneLabel n="05" text="Lostad" />
      {/* "Daba… lostad." */}
      <div style={{ ...center, transform: 'translate(-50%,-50%)', opacity: intro }}>
        <KineticTitle text="Daba… lostad." start={6} size={170} align="center" />
      </div>
      {/* Secret code login */}
      <div style={{ ...center, transform: `translate(-50%,-50%) scale(${0.9 + login * 0.1})`, opacity: login }}>
        <div style={{ width: 900, padding: 60, borderRadius: 40, background: '#FAFBF8', boxShadow: '0 60px 120px -30px rgba(0,0,0,.8)', fontFamily: sans }}>
          <div style={{ fontFamily: serif, fontSize: 64, fontWeight: 600, color: C.ink }}>Teacher sign in</div>
          <div style={{ marginTop: 36, fontSize: 28, fontWeight: 600, color: C.ink }}>Teacher code</div>
          <div style={{ marginTop: 12, height: 90, borderRadius: 16, border: `3px solid ${C.green}`, display: 'flex', alignItems: 'center', padding: '0 28px', fontSize: 54, letterSpacing: 10, color: C.ink }}>
            {'•'.repeat(dots)}<span style={{ width: 3, height: 50, background: C.ink, opacity: frame % 30 < 15 ? 1 : 0 }} />
          </div>
          <div style={{ marginTop: 28, display: 'flex', gap: 14 }}><Pill bg={C.green} color="#fff">🔑 Ghir l2asatida</Pill></div>
        </div>
      </div>
      {/* Gradebook */}
      <div style={{ ...center, marginLeft: -GW / 2, marginTop: -420, opacity: book, transform: `translateY(${(1 - book) * 60}px)` }}>
        <BrowserFrame src="shots/17-gradebook.png" width={GW}>
          <div style={{
            position: 'absolute', left: px(735, GW), top: px(433, GW), width: px(170, GW), height: px(60, GW), borderRadius: 8, background: '#fff',
            border: `3px solid ${C.green}`, boxShadow: `0 0 0 8px ${C.mint}`, display: 'grid', placeItems: 'center',
            fontFamily: sans, fontSize: 34, fontWeight: 700, color: C.ink, opacity: prog(frame, t18 + 26, 6),
          }}>{typed}</div>
          <div style={{ position: 'absolute', left: px(920, GW), top: px(420, GW), transform: `scale(${saved})`, transformOrigin: 'left center' }}>
            <Pill bg={C.green} color="#fff" size={26}>✓ Tsajjel</Pill>
          </div>
        </BrowserFrame>
        <Cursor path={[{ f: t18 + 4, x: 1100, y: 640 }, { f: t18 + 24, x: px(830, GW), y: px(470, GW) + 45, click: true }]} />
      </div>
      {/* Excel import */}
      <div style={{ position: 'absolute', left: 120, top: 760, width: 380, opacity: imp }}>
        <KineticTitle text="Excel → SMW" start={t19 + 4} size={58} />
        <div style={{ marginTop: 10, fontFamily: sans, fontSize: 30, color: C.soft, opacity: prog(frame, t19 + 30, 14) }}>f tawani, bla ma t3awed tkteb.</div>
      </div>
      <div style={{ position: 'absolute', left: 520, top: 190, opacity: imp }}>
        <BrowserFrame src="shots/20-import.png" width={1280} />
      </div>
      {imp > 0 && (
        <div style={{
          position: 'absolute', opacity: imp * (1 - prog(frame, t19 + 44, 8)),
          left: interpolate(fly, [0, 1], [130, 520 + px(1609, 1280) - 90]),
          top: interpolate(fly, [0, 0.5, 1], [620, 250, 190 + 38 + px(420, 1280) - 100]),
          transform: `rotate(${(1 - fly) * -14}deg) scale(${1 - fly * 0.3})`,
        }}>
          <div style={{ width: 180, height: 220, borderRadius: 20, background: '#1D6F42', boxShadow: '0 30px 60px -20px rgba(0,0,0,.7)', display: 'grid', placeItems: 'center', fontFamily: sans, fontWeight: 800, fontSize: 90, color: '#fff' }}>X</div>
          <div style={{ textAlign: 'center', marginTop: 10 }}><Pill bg={C.mint} size={24}>no9at.xlsx</Pill></div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 520 + px(1180, 1280), top: 190 + 38 + px(600, 1280), display: 'flex', flexDirection: 'column', gap: 12 }}>
        {['Sara Benali · 17', 'Adam Kowalski · 14.5', 'Lina Haddad · 19'].map((r, i) => (
          <div key={r} style={{ opacity: rows(i), transform: `translateX(${(1 - rows(i)) * 30}px)` }}>
            <Pill bg="#fff" size={28}><span style={{ color: C.green }}>✓</span> {r}</Pill>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 7. ATTENDANCE =============================== */
const ROLL = [
  { n: 'Adam K.', mark: 0 }, { n: 'Aisha R.', mark: 1 }, { n: 'Chloé M.', mark: 2 }, { n: 'Daniel O.', mark: 0 }, { n: 'Leo M.', mark: 0 },
];
export const AttendanceScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t20 = at('l20'); const t21 = at('l21');
  const d20 = lineDur('l20');
  const cardIn = prog(frame, t20 + 4, 26);
  const scanLine = prog(frame, t20 + 30, 26, Easing.inOut(Easing.sin));
  const beep = t20 + Math.round(d20 * 0.62);
  const since = frame - beep;
  const toast = prog(frame, beep, 12, Easing.out(Easing.back(2)));
  const right = prog(frame, t21 - 6, 20);
  const tapAt = (i: number) => t21 + 20 + i * 14;
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="06" text="L7odour" />
      {/* Scanner */}
      <div style={{ position: 'absolute', left: 150, top: 160, width: 720, height: 520 }}>
        {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (
          <div key={`${x}${y}`} style={{
            position: 'absolute', [x ? 'right' : 'left']: 0, [y ? 'bottom' : 'top']: 0, width: 90, height: 90,
            [`border${y ? 'Bottom' : 'Top'}`]: `8px solid ${since >= 0 && since < 20 ? C.marker : C.chalk}`,
            [`border${x ? 'Right' : 'Left'}`]: `8px solid ${since >= 0 && since < 20 ? C.marker : C.chalk}`,
            borderRadius: 16,
          } as React.CSSProperties} />
        ))}
        <div style={{ position: 'absolute', left: 60, top: 70, transform: `translateX(${(1 - cardIn) * -700}px) rotate(${(1 - cardIn) * -10}deg)`, opacity: cardIn }}>
          <StudentCard width={600} name="Lina Haddad" code="S-1003" />
        </div>
        {scanLine > 0 && scanLine < 1 && (
          <div style={{ position: 'absolute', left: 30, right: 30, top: 40 + scanLine * 480, height: 6, borderRadius: 3, background: C.marker, boxShadow: `0 0 40px 10px ${C.marker}88` }} />
        )}
        {since >= 0 && since < 30 && (
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: 300, height: 300, marginLeft: -150, marginTop: -150, borderRadius: '50%', border: `6px solid ${C.marker}`, transform: `scale(${0.4 + since / 10})`, opacity: 1 - since / 30 }} />
        )}
      </div>
      <div style={{ position: 'absolute', left: 150, top: 712, opacity: toast, transform: `scale(${toast})`, transformOrigin: 'left center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '20px 30px', borderRadius: 24, background: C.mint, fontFamily: sans }}>
          <span style={{ fontSize: 44 }}>🔊</span>
          <div>
            <div style={{ fontFamily: serif, fontSize: 40, fontWeight: 600, color: C.ink }}>Lina Haddad</div>
            <div style={{ fontSize: 30, color: C.green, fontWeight: 600 }}>Checked in 07:52 · f lwa9t ✓</div>
          </div>
        </div>
      </div>
      {/* Roll call without phones */}
      <div style={{ position: 'absolute', right: 130, top: 200, width: 860, opacity: right, transform: `translateX(${(1 - right) * 80}px)` }}>
        <div style={{ fontFamily: serif, fontSize: 60, fontWeight: 600, color: C.chalk, marginBottom: 26 }}>Bla tilifoun? Roll call.</div>
        {ROLL.map((r, i) => {
          const on = frame >= tapAt(i);
          const pop = prog(frame, tapAt(i), 8, Easing.out(Easing.back(3)));
          const colors = [[C.green, '#fff'], [C.marker, C.ink], ['#B04A35', '#fff']];
          return (
            <div key={r.n} style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '16px 0', borderBottom: '2px solid #ffffff12' }}>
              <div style={{ width: 60, height: 60, borderRadius: 30, background: C.board2, display: 'grid', placeItems: 'center', fontFamily: sans, fontWeight: 700, fontSize: 26, color: C.mint }}>{r.n[0]}</div>
              <div style={{ flex: 1, fontFamily: sans, fontSize: 34, fontWeight: 600, color: C.chalk }}>{r.n}</div>
              <div style={{ display: 'flex', gap: 4, padding: 5, borderRadius: 999, background: '#ffffff12' }}>
                {['7ader', 'M3attal', 'Ghayeb'].map((b, j) => {
                  const active = on && r.mark === j;
                  return (
                    <div key={b} style={{
                      padding: '10px 20px', borderRadius: 999, fontFamily: sans, fontWeight: 700, fontSize: 24,
                      background: active ? colors[j][0] : 'transparent', color: active ? colors[j][1] : C.soft,
                      transform: active ? `scale(${0.9 + pop * 0.1})` : 'none',
                    }}>{b}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 8. PHONE & DARK MODE =============================== */
export const PhoneScene: React.FC = () => {
  const frame = useCurrentFrame();
  const p1 = useSpring(4, { damping: 15, stiffness: 90, mass: 1 });
  const p2 = useSpring(12, { damping: 15, stiffness: 90, mass: 1 });
  const dark = prog(frame, Math.max(40, at('l22') + Math.round(lineDur('l22') * 0.55)), 30, Easing.bezier(0.65, 0, 0.35, 1));
  const DW = 1000;
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="07" text="F tilifoun · mode lili" />
      <div style={{ position: 'absolute', left: 120, top: 170, display: 'flex', gap: 40 }}>
        <div style={{ transform: `translateY(${(1 - p1) * 900}px) rotate(${-4 * p1}deg)` }}><Phone src="shots/13-phone-home.png" height={640} /></div>
        <div style={{ transform: `translateY(${(1 - p2) * 900 + 40}px) rotate(${3 * p2}deg)` }}><Phone src="shots/14-phone-card.png" height={640} /></div>
      </div>
      <div style={{ position: 'absolute', right: 110, top: 170, width: DW, opacity: prog(frame, 10, 20), display: 'flex', flexDirection: 'column-reverse' }}>
        <div style={{ position: 'relative' }}>
          <BrowserFrame src="shots/04-home.png" width={DW} />
          <div style={{ position: 'absolute', inset: 0, clipPath: `circle(${dark * 150}% at 8% 92%)` }}>
            <BrowserFrame src="shots/12-home-dark.png" width={DW} dark />
          </div>
        </div>
        <div style={{ marginBottom: 26, display: 'flex', gap: 16 }}>
          <Pill bg={dark > 0.5 ? '#ffffff14' : C.mint} color={dark > 0.5 ? C.chalk : C.ink}>{dark > 0.5 ? '🌙 Mode lili' : '☀️ Mode nhari'}</Pill>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 9. SAFETY =============================== */
const SAFE = ['🔐 Acwad mkhebbya f server', '🧭 Kol sf7a katt2akked', '⏳ Bla takhmin', '↻ Carte jdida ila da3t', '🏫 Code dyal lmadrasa', '🧾 Text yb9a text'];
export const SafetyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const shield = useSpring(4, { damping: 11, stiffness: 120, mass: 0.8 });
  const pulse = 1 + Math.sin(frame / 10) * 0.02;
  return (
    <AbsoluteFill>
      <Background tint="#163A2C" />
      <SceneLabel n="08" text="L2aman" />
      <div style={{ ...center, transform: `translate(-50%,-58%) scale(${shield * pulse})` }}>
        <svg width="300" height="340" viewBox="0 0 30 34">
          <path d="M15 1 L28 6 V16 C28 25 22 31 15 33 C8 31 2 25 2 16 V6 Z" fill={C.green} stroke={C.marker} strokeWidth="1.2" />
          <rect x="10" y="15" width="10" height="8" rx="1.5" fill="#fff" /><path d="M12 15 V12.5 a3 3 0 0 1 6 0 V15" fill="none" stroke="#fff" strokeWidth="1.6" />
        </svg>
      </div>
      {SAFE.map((s, i) => {
        const a = (i / SAFE.length) * Math.PI * 2 - Math.PI / 2;
        const p = prog(frame, 14 + i * 7, 16, Easing.out(Easing.back(1.5)));
        const r = 430;
        return (
          <div key={s} style={{
            position: 'absolute', left: 960 + Math.cos(a) * r * 1.35, top: 480 + Math.sin(a) * r * 0.78,
            transform: `translate(-50%,-50%) scale(${p})`, opacity: p,
          }}>
            <Pill bg="#ffffff10" color={C.chalk} size={34} style={{ border: '2px solid #ffffff22' }}>{s}</Pill>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* =============================== 10. OUTRO =============================== */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const card = useSpring(0, { damping: 14, stiffness: 80, mass: 1 });
  const spin = interpolate(frame, [0, 200], [-25, 12]);
  const end = prog(frame, at('l24') + lineDur('l24') + 40, 30);
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: 'absolute', left: 1040, top: 260, perspective: 2000, opacity: card }}>
        <div style={{ transform: `rotateY(${spin}deg) rotateX(8deg) scale(${0.8 + card * 0.2})` }}><StudentCard width={720} /></div>
      </div>
      <div style={{ position: 'absolute', left: 140, top: 300, width: 860 }}>
        <KineticTitle text="SMW" start={at('l24') - 4} size={220} />
        <KineticTitle text="Carte wa7da… kolchi fiha." start={at('l24') + 18} size={64} color={C.marker} stagger={5} />
        <div style={{ marginTop: 50, opacity: prog(frame, at('l24') + 50, 20), fontFamily: sans, fontSize: 30, color: C.soft }}>
          github.com/alae-G5/SMW
        </div>
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: end }} />
    </AbsoluteFill>
  );
};

export { QR };

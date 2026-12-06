import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, sans, serif, SHOT_W, SHOT_H } from './theme';
import { at, lineDur } from './layout';
import {
  Background, BrowserFrame, Cursor, KineticTitle, Phone, Pill, SceneLabel, Spotlight, StudentCard, clamp, prog, px, useSpring,
} from './components';

const center: React.CSSProperties = { position: 'absolute', left: '50%', top: '50%' };
type Rect = [number, number, number, number];
const mid = (r: Rect) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];

/* ---------- A screenshot the "camera" can fly over, with spotlights ---------- */
type CamKey = { f: number; s: number; r?: Rect };
function useCamera(keys: CamKey[]) {
  const frame = useCurrentFrame();
  const pts = keys.map((k) => ({ f: k.f, s: k.s, cx: k.r ? mid(k.r)[0] : SHOT_W / 2, cy: k.r ? mid(k.r)[1] : SHOT_H / 2 }));
  let cur = pts[0];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]; const b = pts[i + 1];
    if (frame >= a.f && frame <= b.f) {
      const p = interpolate(frame, [a.f, b.f], [0, 1], { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) });
      return { s: a.s + (b.s - a.s) * p, cx: a.cx + (b.cx - a.cx) * p, cy: a.cy + (b.cy - a.cy) * p };
    }
    if (frame > b.f) cur = b;
  }
  return cur;
}
const ZoomShot: React.FC<{
  src: string; W: number; keys: CamKey[]; top?: number; spots?: { rect: Rect; from: number; to: number; radius?: number; color?: string }[];
  opacity?: number; dark?: boolean; children?: React.ReactNode;
}> = ({ src, W, keys, top = 40, spots = [], opacity = 1, dark, children }) => {
  const frame = useCurrentFrame();
  const cam = useCamera(keys);
  const H = (W * SHOT_H) / SHOT_W;
  const tx = W / 2 - px(cam.cx, W);
  const ty = H / 2 - px(cam.cy, W);
  return (
    <div style={{ ...center, width: W, marginLeft: -W / 2, marginTop: -H / 2 + top, opacity }}>
      <div style={{ transform: `scale(${cam.s}) translate(${tx}px, ${ty}px)`, transformOrigin: '50% 50%', width: W }}>
        <BrowserFrame src={src} width={W} dark={dark}>
          {spots.map((sp, i) => (
            <Spotlight key={i} rect={sp.rect} width={W} radius={sp.radius} color={sp.color}
              opacity={prog(frame, sp.from, 12) * (1 - prog(frame, sp.to - 10, 10))} />
          ))}
          {children}
        </BrowserFrame>
      </div>
    </div>
  );
};

const Toast: React.FC<{ show: number; children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ show, children, color = C.ink, style }) => (
  <div style={{
    position: 'absolute', left: '50%', bottom: 210, transform: `translate(-50%, ${(1 - show) * 30}px) scale(${0.9 + show * 0.1})`, opacity: show,
    padding: '18px 34px', borderRadius: 999, background: color, color: '#fff', fontFamily: sans, fontWeight: 600, fontSize: 32,
    boxShadow: '0 30px 60px -20px rgba(0,0,0,.6)', whiteSpace: 'nowrap', ...style,
  }}>{children}</div>
);

/* =============================== 1. INTRO =============================== */
export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const logo = useSpring(8);
  const rise = prog(frame, at('l02') - 6, 40);
  const line = prog(frame, 0, 30);
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ ...center, transform: `translate(-50%, ${-50 - rise * 62}%) scale(${1 - rise * 0.42})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
        <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -20}deg)` }}>
          <svg width="120" height="120" viewBox="0 0 32 32"><rect x="3" y="5" width="26" height="22" rx="5" fill={C.green} /><rect x="12" y="8" width="8" height="2.5" rx="1.25" fill={C.night} /><circle cx="11" cy="18" r="3.5" fill={C.mint} /><rect x="18" y="15" width="7" height="7" rx="1.5" fill="#fff" /></svg>
        </div>
        <KineticTitle text="SMW" start={14} size={260} align="center" stagger={0} style={{ letterSpacing: 12 }} />
        <div style={{ width: 520 * line, height: 3, background: `linear-gradient(90deg, transparent, ${C.marker}, transparent)` }} />
        <div style={{ opacity: 1 - rise }}>
          <KineticTitle text="School Management Website" start={34} size={54} font={sans} weight={500} color={C.soft} stagger={3} align="center" />
        </div>
      </div>
      <div style={{ position: 'absolute', left: '50%', top: 360, perspective: 2000, transform: `translate(-50%, ${(1 - rise) * 700}px)`, opacity: rise }}>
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
        <div style={{
          transform: `translate(${-out * 900}px, ${out * 120}px) rotateY(${-22 + sway + (1 - enter) * -50}deg) rotateX(8deg) rotateZ(${out * -18}deg) scale(${0.75 + enter * 0.25})`,
          opacity: enter * (1 - out),
        }}>
          <StudentCard width={760} qrGlow={qr} passReveal={pass} />
          {out > 0 && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 260, color: C.red, fontFamily: sans, fontWeight: 800 }}>✕</div>}
        </div>
        {frame > at('l06') + 20 && (
          <div style={{ position: 'absolute', top: 0, transform: `translateY(${(1 - newCard) * -700}px) rotateY(${-18 + sway}deg) rotateX(8deg)`, opacity: newCard }}>
            <StudentCard width={760} seed={11} passcode="M4TQZ-8HWRA" stamp={stamp} />
          </div>
        )}
      </div>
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
        <div style={{ opacity: prog(frame, at('l06'), 16) }}><Pill bg={C.red} color="#fff">Da3t? Beddelha ↻</Pill></div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 3. SIGN IN =============================== */
export const SignInScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t7 = at('l07'); const t8 = at('l08'); const d7 = lineDur('l07');
  const W = 1500;
  const scanAt = t7 + Math.round(d7 * 0.55);
  const dots = Math.floor(prog(frame, t7 + 22, 30, Easing.linear) * 10);
  const scan = prog(frame, scanAt, 14) * (1 - prog(frame, t8 + 20, 12));
  const scanLine = (frame - scanAt) % 40 / 40;
  const teacher = prog(frame, t8 + 24, 20);
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="02" text="Dkhoul" />
      <ZoomShot src="shots/02-login.png" W={W} opacity={1 - teacher} keys={[{ f: 0, s: 1.25, r: [684, 120, 1476, 780] }, { f: t8, s: 1.25, r: [684, 120, 1476, 780] }, { f: t8 + 14, s: 1.6, r: [1600, 20, 2000, 100] }]}
        spots={[{ rect: [690, 307, 1076, 374], from: t7 + 4, to: scanAt, radius: 40 }, { rect: [1080, 307, 1470, 374], from: scanAt - 6, to: t8, radius: 40 }, { rect: [1790, 30, 1910, 84], from: t8 + 6, to: t8 + 40, radius: 12 }]}>
        <div style={{ position: 'absolute', left: px(700, W), top: px(458, W), width: px(760, W), height: px(64, W), background: '#fff', display: 'grid', placeItems: 'center', fontFamily: sans, fontSize: 30, letterSpacing: 6, color: C.ink, opacity: dots > 0 && frame < scanAt ? 1 : 0 }}>
          {'•'.repeat(dots)}
        </div>
        {/* camera frame over the form when "Scan card" is chosen */}
        <div style={{ position: 'absolute', left: px(684, W), top: px(410, W), width: px(792, W), height: px(330, W), opacity: scan, background: '#0C110F', borderRadius: 18, overflow: 'hidden' }}>
          {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (
            <div key={`${x}${y}`} style={{
              position: 'absolute', [x ? 'right' : 'left']: 30, [y ? 'bottom' : 'top']: 20, width: 50, height: 50,
              [`border${y ? 'Bottom' : 'Top'}`]: `5px solid ${C.marker}`, [`border${x ? 'Right' : 'Left'}`]: `5px solid ${C.marker}`, borderRadius: 10,
            } as React.CSSProperties} />
          ))}
          <div style={{ position: 'absolute', left: 40, right: 40, top: `${12 + scanLine * 76}%`, height: 4, background: C.marker, boxShadow: `0 0 24px 6px ${C.marker}88` }} />
        </div>
      </ZoomShot>
      <div style={{ ...center, transform: `translate(-50%, -44%) scale(${0.92 + teacher * 0.08})`, opacity: teacher }}>
        <BrowserFrame src="shots/32-teacher-login-v2.png" width={1300} />
      </div>
      <Cursor path={[{ f: t7 + 2, x: 1100, y: 800 }, { f: t7 + 16, x: 860, y: 362, click: true }, { f: scanAt - 4, x: 1110, y: 362, click: true }, { f: t8 + 20, x: 1600, y: 140, click: true }]} />
    </AbsoluteFill>
  );
};

/* =============================== 4. NEW STUDENT + APPROVAL =============================== */
const STEPS = [
  { icon: '🏫', t: 'Code dyal lmadrasa' }, { icon: '🖼️', t: 'Tswira' }, { icon: '📚', t: 'Lmadda li kat7ebb' }, { icon: '🧠', t: 'Kifach kat9ra' },
];
export const JoinScene: React.FC = () => {
  const frame = useCurrentFrame();
  const s = at('l10'); const d = lineDur('l10');
  const t11 = at('l11'); const t12 = at('l12'); const d12 = lineDur('l12');
  const part1 = 1 - prog(frame, t11 - 8, 14);
  const pend = prog(frame, t11 - 6, 18) * (1 - prog(frame, t12 - 6, 12));
  const queue = prog(frame, t12 - 4, 16);
  const rejectAt = t12 + Math.round(d12 * 0.6);
  const gone = prog(frame, rejectAt + 6, 16);
  const shot = prog(frame, 6, 30);
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="03" text="Profil jdid" />
      <AbsoluteFill style={{ opacity: part1 }}>
        <div style={{ position: 'absolute', left: 120, top: 210 }}><KineticTitle text="4 khatawat, w safi." start={at('l09')} size={96} /></div>
        <div style={{ position: 'absolute', left: 120, top: 360, width: 860 }}>
          <div style={{ position: 'absolute', left: 43, top: 40, width: 4, height: 330, background: '#ffffff18' }} />
          <div style={{ position: 'absolute', left: 43, top: 40, width: 4, height: 330 * prog(frame, s, d, Easing.linear), background: C.marker }} />
          {STEPS.map((st, i) => {
            const p = prog(frame, s + (d / 4) * i, 14);
            return (
              <div key={st.t} style={{ display: 'flex', alignItems: 'center', gap: 30, height: 112, opacity: 0.25 + p * 0.75 }}>
                <div style={{ width: 90, height: 90, borderRadius: 45, display: 'grid', placeItems: 'center', fontSize: 40, background: p > 0.5 ? C.marker : '#ffffff12', transform: `scale(${0.85 + p * 0.15})` }}>{st.icon}</div>
                <div style={{ fontFamily: sans, fontSize: 48, fontWeight: 600, color: C.chalk, transform: `translateX(${(1 - p) * 30}px)` }}>{st.t}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', right: 110, top: 250, perspective: 1800, opacity: shot }}>
          <div style={{ transform: `rotateY(${-18 + (1 - shot) * -20}deg) translateX(${(1 - shot) * 200}px)` }}><BrowserFrame src="shots/03-join.png" width={860} /></div>
        </div>
      </AbsoluteFill>
      {/* waiting for a teacher */}
      {pend > 0 && (
        <ZoomShot src="shots/31-pending-home.png" W={1500} opacity={pend} keys={[{ f: t11 - 6, s: 1.05 }, { f: t11 + 20, s: 1.55, r: [415, 150, 2094, 420] }]}
          spots={[{ rect: [415, 207, 2094, 394], from: t11 + 18, to: t12, radius: 24 }]} />
      )}
      {/* teacher sees the fake and rejects it */}
      {queue > 0 && (
        <>
          <ZoomShot src="shots/27-approvals.png" W={1500} opacity={queue} keys={[{ f: t12 - 4, s: 1.05 }, { f: t12 + 16, s: 1.55, r: [415, 210, 2094, 500] }]}
            spots={[{ rect: [540, 430, 900, 466], from: t12 + 18, to: rejectAt + 4, radius: 18 }]}>
            <div style={{ position: 'absolute', left: px(415, 1500), top: px(330, 1500), width: px(1679, 1500), height: px(160, 1500), background: '#FAFBF8', opacity: gone, display: 'grid', placeItems: 'center', fontFamily: sans, fontSize: 22, color: '#2F7A5B', fontWeight: 600 }}>
              ✓ Profile rejected and deleted
            </div>
          </ZoomShot>
          <Cursor path={[{ f: t12 + 20, x: 1300, y: 800 }, { f: rejectAt, x: 1720, y: 660, click: true }]} />
          <div style={{ position: 'absolute', right: 120, top: 88, opacity: queue }}><Pill size={34} bg={C.red} color="#fff">⚠ Same name as S-1003 · fake?</Pill></div>
        </>
      )}
    </AbsoluteFill>
  );
};

/* =============================== 5. HOME (camera tour) =============================== */
const R_AVG: Rect = [415, 207, 1383, 607];
const R_PLAN: Rect = [1410, 207, 2094, 661];
const R_SUBJ: Rect = [415, 690, 1383, 1350];
const R_ATT: Rect = [1410, 1098, 2094, 1350];
export const HomeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t14 = at('l14'); const t15 = at('l15'); const t16 = at('l16'); const t17 = at('l17');
  const end = t17 + lineDur('l17') + 20;
  const caps = [
    { f: t14, to: t15, text: '📈 Lmo3addal · tla3 wla hbat' },
    { f: t15, to: t16, text: '🎯 Khotta dyal lmoraja3a, ghir lik' },
    { f: t16, to: t17, text: '⚖️ Kol madda m3a l9ism' },
    { f: t17, to: end, text: '🟩 F lwa9t · 🟨 m3attal · 🟥 ghayeb' },
  ];
  const count = interpolate(frame, [t14 + 6, t14 + 36], [0, 16.6], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="04" text="Sf7a dyalek" />
      <ZoomShot src="shots/29-home-v2.png" W={1500} top={30}
        keys={[{ f: 0, s: 0.92 }, { f: t14 - 14, s: 1 }, { f: t14 + 8, s: 1.75, r: R_AVG }, { f: t15 - 8, s: 1.8, r: R_AVG }, { f: t15 + 12, s: 1.85, r: R_PLAN },
          { f: t16 - 8, s: 1.9, r: R_PLAN }, { f: t16 + 12, s: 1.45, r: R_SUBJ }, { f: t17 - 8, s: 1.5, r: R_SUBJ }, { f: t17 + 12, s: 2.0, r: R_ATT }]}
        spots={[{ rect: R_AVG, from: t14, to: t15 }, { rect: R_PLAN, from: t15, to: t16 }, { rect: R_SUBJ, from: t16, to: t17 }, { rect: R_ATT, from: t17, to: end + 30 }]}>
        <div style={{
          position: 'absolute', left: px(440, 1500), top: px(300, 1500), width: px(270, 1500), height: px(110, 1500), background: '#FAFBF8',
          fontFamily: serif, fontWeight: 600, fontSize: 66, color: C.green, lineHeight: 1, opacity: frame >= t14 + 6 && frame < t14 + 40 ? 1 : 0,
        }}>{count.toFixed(1)}</div>
      </ZoomShot>
      {caps.map((c) => {
        const p = prog(frame, c.f + 6, 14) * (1 - prog(frame, c.to - 8, 8));
        return <div key={c.text} style={{ position: 'absolute', left: 120, top: 140, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}><Pill size={36}>{c.text}</Pill></div>;
      })}
    </AbsoluteFill>
  );
};

/* =============================== 6. HOMEWORK =============================== */
const HW = [
  { title: 'Revise linear equations for Friday', meta: 'Mathematics · Ms. Haddad', tag: 'Due tomorrow', tone: 'amber' },
  { title: 'Balance the 10 equations on the sheet', meta: 'Chemistry · Mr. Okafor', tag: 'Due in 3 days', tone: 'green' },
  { title: 'Lab report: pendulum experiment', meta: 'Physics · Mr. Okafor', tag: '2 days late', tone: 'red' },
];
const toneBg: Record<string, [string, string]> = { amber: ['#F7EBB0', C.ink], green: [C.mint, C.green], red: ['#F6E1DA', '#A8432E'] };
export const HomeworkScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t18 = at('l18'); const t19 = at('l19'); const t20 = at('l20');
  const W = 960;
  const title = 'Revise linear equations for Friday';
  const typed = title.slice(0, Math.floor(prog(frame, t18 + 10, 36, Easing.linear) * title.length));
  const post = t18 + 56;
  const fly = prog(frame, post + 4, 26, Easing.bezier(0.5, 0, 0.3, 1));
  const drop = useSpring(post + 26, { damping: 13, stiffness: 120, mass: 0.8 });
  const tickAt = t19 + 34;
  const ticked = frame >= tickAt;
  const tickPop = prog(frame, tickAt, 8, Easing.out(Easing.back(3)));
  const toast = prog(frame, tickAt + 2, 10) * (1 - prog(frame, t20 - 6, 10));
  const prog20 = interpolate(frame, [t20 + 6, t20 + 50], [1, 10], { ...clamp, easing: Easing.out(Easing.cubic) });
  const progress = prog(frame, t20 - 4, 16);
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="05" text="Lwajibat" />
      {/* teacher side */}
      <div style={{ position: 'absolute', left: 90, top: 190 }}>
        <Pill size={26} bg="#ffffff14" color={C.soft} style={{ marginBottom: 16 }}>👩‍🏫 Lostad</Pill>
        <BrowserFrame src="shots/25-teacher-homework.png" width={W}>
          <div style={{ position: 'absolute', left: px(470, W), top: px(500, W), width: px(570, W), fontFamily: sans, fontSize: 15, color: C.ink, background: '#fff', opacity: typed ? 1 : 0 }}>
            {typed}<span style={{ opacity: frame % 30 < 15 ? 1 : 0 }}>|</span>
          </div>
          <div style={{ position: 'absolute', left: px(449, W), top: px(943, W), width: px(236, W), height: px(62, W), borderRadius: 999, boxShadow: frame >= post && frame < post + 10 ? `0 0 0 6px ${C.marker}` : 'none' }} />
        </BrowserFrame>
        <div style={{ position: 'absolute', left: 1080, top: 560, width: 740, opacity: progress, transform: `translateY(${(1 - progress) * 20}px)` }}>
          <div style={{ padding: '18px 24px', borderRadius: 20, background: '#FAFBF8', boxShadow: '0 30px 60px -20px rgba(0,0,0,.6)', fontFamily: sans }}>
            <div style={{ fontWeight: 700, fontSize: 24, color: C.ink }}>{title}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 10 }}>
              <div style={{ flex: 1, height: 10, borderRadius: 5, background: '#E6E9E2' }}><div style={{ width: `${(prog20 / 12) * 100}%`, height: '100%', borderRadius: 5, background: C.green }} /></div>
              <div style={{ fontSize: 22, color: '#4A544E', whiteSpace: 'nowrap' }}>{Math.round(prog20)} of 12 done</div>
            </div>
          </div>
        </div>
      </div>
      {/* the homework flying across */}
      {fly > 0 && fly < 1 && (
        <div style={{ position: 'absolute', left: interpolate(fly, [0, 1], [400, 1180]), top: interpolate(fly, [0, 0.5, 1], [760, 300, 330]), transform: `rotate(${Math.sin(fly * Math.PI) * -8}deg)` }}>
          <Pill size={26} bg={C.marker}>📚 {title}</Pill>
        </div>
      )}
      {/* student side */}
      <div style={{ position: 'absolute', right: 90, top: 190, width: 760 }}>
        <Pill size={26} bg="#ffffff14" color={C.soft} style={{ marginBottom: 16 }}>🎓 Tilmid · lwalidin</Pill>
        <div style={{ padding: 34, borderRadius: 28, background: '#FAFBF8', boxShadow: '0 50px 100px -40px rgba(0,0,0,.8)', fontFamily: sans }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 32, color: C.ink }}>Homework</div>
            <div style={{ fontWeight: 600, fontSize: 22, color: C.green, textDecoration: 'underline' }}>{ticked ? '2 to do' : '3 to do'}</div>
          </div>
          {HW.map((h, i) => {
            const isNew = i === 0;
            const show = isNew ? drop : 1;
            const done = isNew && ticked;
            return (
              <div key={h.title} style={{
                display: 'flex', gap: 18, alignItems: 'flex-start', padding: '18px 0', borderTop: i ? '2px solid #E6E9E2' : 'none',
                opacity: (isNew ? show : 1) * (done ? 0.6 : 1), transform: isNew ? `translateY(${(1 - show) * -60}px)` : `translateY(${(1 - drop) * -40}px)`,
                height: isNew ? 104 * Math.min(1, show * 1.2) : 'auto', overflow: 'hidden',
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 11, border: `3px solid ${done ? C.green : '#D8DDD5'}`, background: done ? C.green : '#fff', color: '#fff',
                  display: 'grid', placeItems: 'center', fontSize: 24, fontWeight: 800, transform: done ? `scale(${0.8 + tickPop * 0.2})` : 'none', flex: 'none',
                }}>{done ? '✓' : ''}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 26, color: C.ink, textDecoration: done ? 'line-through' : 'none' }}>{h.title}</div>
                  <div style={{ fontSize: 20, color: '#7A847E', marginTop: 4 }}>{h.meta}</div>
                </div>
                <div style={{ padding: '6px 14px', borderRadius: 999, fontSize: 18, fontWeight: 600, background: done ? C.mint : toneBg[h.tone][0], color: done ? C.green : toneBg[h.tone][1], whiteSpace: 'nowrap' }}>{done ? 'Done' : h.tag}</div>
              </div>
            );
          })}
        </div>
      </div>
      <Cursor path={[{ f: t18 + 4, x: 700, y: 900 }, { f: post - 6, x: 340, y: 722 }, { f: post, x: 340, y: 722, click: true }, { f: tickAt - 14, x: 1220, y: 420 }, { f: tickAt, x: 1220, y: 420, click: true }]} />
      <Toast show={toast} color={C.green}>✓ Nice! Homework ticked off.</Toast>
    </AbsoluteFill>
  );
};

/* =============================== 7. UPDATES BELL =============================== */
const UPD = [
  { t: 'New homework', d: 'Mathematics: Revise linear equations for Friday', s: 'Ms. Haddad · just now' },
  { t: 'New grade', d: 'Physics: Quiz: Energy', s: '14.5 /20 · 2 h ago', score: true },
  { t: 'Praise', d: 'Big improvement in focus over the last few weeks.', s: 'Ms. Ortega · yesterday' },
];
export const UpdatesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t21 = at('l21'); const d21 = lineDur('l21');
  const badge = prog(frame, t21 + 2, 10, Easing.out(Easing.back(3)));
  const drawer = prog(frame, t21 + 24, 20, Easing.bezier(0.2, 0.8, 0.2, 1));
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="06" text="Jjaras" />
      <ZoomShot src="shots/29-home-v2.png" W={1500} top={30} keys={[{ f: 0, s: 1.1, r: [1300, 60, 2100, 400] }, { f: t21 + 10, s: 2.6, r: [1690, 112, 1908, 164] }]}
        spots={[{ rect: [1690, 112, 1908, 164], from: t21, to: t21 + d21 + 30, radius: 30 }]}>
        <div style={{ position: 'absolute', left: px(1846, 1500), top: px(122, 1500), width: 26, height: 26, borderRadius: 13, background: C.red, color: '#fff', fontFamily: sans, fontSize: 15, fontWeight: 800, display: 'grid', placeItems: 'center', transform: `scale(${1 + badge * 0.4 - badge * 0.4 * prog(frame, t21 + 12, 8)})` }}>3</div>
      </ZoomShot>
      <AbsoluteFill style={{ background: `rgba(8,12,10,${drawer * 0.55})` }} />
      <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 760, background: '#FAFBF8', transform: `translateX(${(1 - drawer) * 100}%)`, boxShadow: '-40px 0 80px -30px rgba(0,0,0,.7)', fontFamily: sans, padding: '48px 44px' }}>
        <div style={{ fontFamily: serif, fontWeight: 600, fontSize: 44, color: C.ink, marginBottom: 26 }}>Updates</div>
        {UPD.map((u, i) => {
          const p = prog(frame, t21 + 36 + i * 9, 14);
          return (
            <div key={u.t} style={{ display: 'flex', gap: 18, padding: '20px 0', borderTop: i ? '2px solid #E6E9E2' : 'none', opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
              <div style={{ width: 14, height: 14, borderRadius: 7, background: C.green, marginTop: 12, flex: 'none' }} />
              <div>
                <div style={{ fontSize: 28, color: C.ink }}><b>{u.t}</b></div>
                <div style={{ fontSize: 24, color: '#4A544E', marginTop: 4 }}>{u.d}</div>
                <div style={{ fontSize: 20, color: '#7A847E', marginTop: 6 }}>{u.s}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 8. FRIENDS, PRIVACY, REPORTS =============================== */
export const PeopleScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t22 = at('l22'); const t23 = at('l23'); const t24 = at('l24'); const d24 = lineDur('l24');
  const list = prog(frame, 0, 20) * (1 - prog(frame, t22 + 30, 10));
  const drawer = prog(frame, t22 + 28, 12) * (1 - prog(frame, t24 - 6, 10));
  const lock = prog(frame, t23 + 4, 18, Easing.out(Easing.back(1.6))) * (1 - prog(frame, t24 - 6, 10));
  const report = prog(frame, t24 - 4, 16);
  const sent = prog(frame, t24 + Math.round(d24 * 0.7), 12);
  const W = 1450;
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="07" text="S7abek" />
      <ZoomShot src="shots/30-people-ids.png" W={W} opacity={list} keys={[{ f: 0, s: 1.15, r: [415, 200, 1500, 900] }]}
        spots={[{ rect: [505, 495, 760, 525], from: 8, to: t22 + 30, radius: 10 }]} />
      <AbsoluteFill style={{ opacity: drawer, filter: `blur(${lock * 4}px) brightness(${1 - lock * 0.35})` }}>
        <ZoomShot src="shots/09-people-drawer.png" W={W} keys={[{ f: 0, s: 1 }]} spots={[{ rect: [1470, 0, 2160, 1350], from: t22 + 34, to: t23 + 4, radius: 4 }]} />
      </AbsoluteFill>
      <div style={{ ...center, transform: `translate(-50%,-50%) scale(${0.6 + lock * 0.4})`, opacity: lock }}>
        <div style={{ width: 760, padding: 48, borderRadius: 36, background: '#ffffff10', border: '2px solid #ffffff22', backdropFilter: 'blur(10px)', textAlign: 'center' }}>
          <div style={{ filter: 'blur(9px)', fontFamily: serif, fontSize: 56, color: C.chalk, lineHeight: 1.4 }}>Maths 16.5 · Physique 14<br />Anglais 17 · Histoire 18</div>
          <div style={{ fontSize: 120, marginTop: -150, position: 'relative' }}>🔒</div>
          <div style={{ marginTop: 20 }}><Pill size={40}>No9at = sirriya</Pill></div>
        </div>
      </div>
      {report > 0 && (
        <>
          <ZoomShot src="shots/28-report-drawer.png" W={W} opacity={report} keys={[{ f: t24 - 4, s: 1 }, { f: t24 + 16, s: 1.45, r: [1470, 100, 2160, 620] }]}
            spots={[{ rect: [1502, 195, 2130, 271], from: t24 + 16, to: t24 + Math.round(d24 * 0.6), radius: 14 }, { rect: [1502, 534, 2130, 597], from: t24 + Math.round(d24 * 0.55), to: t24 + d24 + 40, radius: 32 }]} />
          <Toast show={sent} color={C.green} style={{ bottom: 'auto', top: 90, left: '68%' }}>Thanks. A teacher will look at it.</Toast>
          <div style={{ position: 'absolute', left: 460, top: 88, opacity: report }}><Pill size={34} bg={C.red} color="#fff">🚩 Report this profile</Pill></div>
        </>
      )}
      <Cursor path={[{ f: t22 + 6, x: 900, y: 800 }, { f: t22 + 26, x: 780, y: 620, click: true }]} />
    </AbsoluteFill>
  );
};

/* =============================== 9. TEACHER ACCOUNTS =============================== */
export const TeachersScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t26 = at('l26'); const t27 = at('l27'); const t28 = at('l28'); const d27 = lineDur('l27'); const d28 = lineDur('l28');
  const intro = 1 - prog(frame, t26 - 6, 14);
  const login = prog(frame, t26 - 4, 18) * (1 - prog(frame, t27 - 8, 12));
  const staff = prog(frame, t27 - 6, 16) * (1 - prog(frame, t28 - 6, 12));
  const passDrawer = prog(frame, t27 + Math.round(d27 * 0.62), 16);
  const lock = prog(frame, t28, 16) * (1 - prog(frame, t28 + Math.round(d28 * 0.5), 12));
  const log = prog(frame, t28 + Math.round(d28 * 0.48), 18);
  const dots = Math.floor(prog(frame, t26 + 16, 30, Easing.linear) * 10);
  const signedIn = prog(frame, t26 + 50, 12, Easing.out(Easing.back(2)));
  const name = 'Mr. Amrani';
  const typed = name.slice(0, Math.floor(prog(frame, t27 + 8, 20, Easing.linear) * name.length));
  const chips = (i: number) => frame >= t27 + 32 + i * 8;
  const W = 1500;
  return (
    <AbsoluteFill>
      <Background tint="#1B2A3A" />
      <SceneLabel n="08" text="Lostad" />
      <div style={{ ...center, transform: 'translate(-50%,-50%)', opacity: intro }}><KineticTitle text="Daba… lostad." start={6} size={170} align="center" /></div>
      {/* own passcode */}
      <div style={{ ...center, transform: `translate(-50%,-50%) scale(${0.9 + login * 0.1})`, opacity: login }}>
        <div style={{ width: 900, padding: 60, borderRadius: 40, background: '#FAFBF8', boxShadow: '0 60px 120px -30px rgba(0,0,0,.8)', fontFamily: sans }}>
          <div style={{ fontFamily: serif, fontSize: 64, fontWeight: 600, color: C.ink }}>Teacher sign in</div>
          <div style={{ marginTop: 30, fontSize: 28, fontWeight: 600, color: C.ink }}>Your teacher passcode</div>
          <div style={{ marginTop: 12, height: 90, borderRadius: 16, border: `3px solid ${C.green}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 54, letterSpacing: 10, color: C.ink }}>
            {'•'.repeat(dots)}<span style={{ width: 3, height: 50, background: C.ink, opacity: frame % 30 < 15 ? 1 : 0 }} />
          </div>
          <div style={{ marginTop: 28, display: 'flex', gap: 14, alignItems: 'center', opacity: signedIn, transform: `scale(${0.9 + signedIn * 0.1})`, transformOrigin: 'left' }}>
            <div style={{ width: 56, height: 56, borderRadius: 28, background: C.ink, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 26 }}>H</div>
            <div><div style={{ fontWeight: 700, fontSize: 28, color: C.ink }}>Ms. Haddad</div><div style={{ fontSize: 22, color: '#7A847E' }}>Teacher · Mathematics</div></div>
            <Pill bg={C.mint} color={C.green} size={24} style={{ marginLeft: 'auto' }}>🔑 Code dyalha bou7dha</Pill>
          </div>
        </div>
      </div>
      {/* head teacher adds a teacher */}
      {staff > 0 && (
        <>
          <ZoomShot src="shots/23-staff.png" W={W} opacity={staff} keys={[{ f: t27 - 6, s: 1 }, { f: t27 + 8, s: 1.45, r: [415, 212, 1098, 890] }, { f: t27 + Math.round(d27 * 0.55), s: 1.45, r: [415, 212, 1098, 890] }, { f: t27 + Math.round(d27 * 0.7), s: 1.35, r: [1126, 212, 2094, 480] }]}
            spots={[{ rect: [415, 212, 1098, 890], from: t27 + 6, to: t27 + Math.round(d27 * 0.55), radius: 24 }, { rect: [1160, 300, 2060, 460], from: t27 + Math.round(d27 * 0.62), to: t28, radius: 18 }]}>
            <div style={{ position: 'absolute', left: px(470, W), top: px(372, W), fontFamily: sans, fontSize: 18, color: C.ink, background: '#fff', width: px(560, W), opacity: typed ? 1 : 0 }}>{typed}</div>
            {[[657, 494, 794, 561], [808, 494, 974, 561]].map(([x1, y1, x2, y2], i) => (
              <div key={i} style={{ position: 'absolute', left: px(x1, W), top: px(y1, W), width: px(x2 - x1, W), height: px(y2 - y1, W), borderRadius: 999, background: C.ink, color: '#fff', display: 'grid', placeItems: 'center', fontFamily: sans, fontSize: 15, fontWeight: 600, opacity: chips(i) ? 1 : 0 }}>{i ? 'Chemistry' : 'Physics'}</div>
            ))}
          </ZoomShot>
          <div style={{ position: 'absolute', right: 110, top: 600, width: 620, opacity: passDrawer, transform: `translateX(${(1 - passDrawer) * 120}px)` }}>
            <div style={{ padding: 36, borderRadius: 28, background: '#FAFBF8', boxShadow: '0 50px 100px -30px rgba(0,0,0,.8)', textAlign: 'center', fontFamily: sans }}>
              <div style={{ fontSize: 24, color: '#4A544E' }}>Give this passcode to <b style={{ color: C.ink }}>Mr. Amrani</b></div>
              <div style={{ fontFamily: serif, fontSize: 64, fontWeight: 600, letterSpacing: 6, color: C.ink, marginTop: 12 }}>K7PQ2-XM4RT</div>
            </div>
          </div>
        </>
      )}
      {/* subject lock */}
      <div style={{ ...center, transform: `translate(-50%,-50%) scale(${0.85 + lock * 0.15})`, opacity: lock }}>
        <div style={{ display: 'flex', gap: 40, alignItems: 'center' }}>
          <div style={{ width: 420, padding: 34, borderRadius: 28, background: '#FAFBF8', fontFamily: sans, textAlign: 'center', boxShadow: '0 50px 100px -30px rgba(0,0,0,.8)' }}>
            <div style={{ fontSize: 24, color: '#7A847E' }}>Physics · Lab report</div>
            <div style={{ margin: '16px auto 0', width: 160, height: 90, borderRadius: 14, border: `4px solid ${C.red}`, background: '#F6E1DA', display: 'grid', placeItems: 'center', fontSize: 50 }}>🔒</div>
          </div>
          <div style={{ width: 640, fontFamily: sans }}>
            <div style={{ fontFamily: serif, fontSize: 56, fontWeight: 600, color: C.chalk, lineHeight: 1.1 }}>Ostad lmaths ≠ no9at lphysique</div>
            <div style={{ marginTop: 20 }}><Pill bg={C.red} color="#fff" size={26}>You can only change grades in your own subjects.</Pill></div>
          </div>
        </div>
      </div>
      {/* activity log */}
      <div style={{ ...center, transform: `translate(-50%, ${-60 + (1 - log) * 8}%)`, opacity: log, width: 1300 }}>
        <div style={{ marginBottom: 20 }}><Pill size={32}>📜 Kolchi msajjel: chkoun beddel chno</Pill></div>
        <div style={{ borderRadius: 24, overflow: 'hidden', boxShadow: '0 60px 120px -40px rgba(0,0,0,.8)' }}><Img src={staticFile('shots/24-activity.png')} style={{ width: 1300, display: 'block' }} /></div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 10. GRADEBOOK & EXCEL =============================== */
export const GradesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t29 = at('l29'); const t30 = at('l30');
  const book = prog(frame, 0, 18) * (1 - prog(frame, t30 - 8, 12));
  const imp = prog(frame, t30 - 4, 18);
  const typed = '17'.slice(0, Math.floor(prog(frame, t29 + 34, 14, Easing.linear) * 2.99));
  const saved = prog(frame, t29 + 56, 12, Easing.out(Easing.back(2)));
  const who = prog(frame, t29 + 80, 12);
  const fly = prog(frame, t30 + 10, 34, Easing.bezier(0.5, 0, 0.3, 1));
  const rows = (i: number) => prog(frame, t30 + 48 + i * 8, 12);
  const GW = 1500;
  return (
    <AbsoluteFill>
      <Background tint="#1B2A3A" />
      <SceneLabel n="09" text="No9at" />
      <div style={{ ...center, marginLeft: -GW / 2, marginTop: -385, opacity: book, transform: `translateY(${(1 - book) * 60}px)` }}>
        <BrowserFrame src="shots/17-gradebook.png" width={GW}>
          <div style={{ position: 'absolute', left: px(735, GW), top: px(433, GW), width: px(170, GW), height: px(60, GW), borderRadius: 8, background: '#fff', border: `3px solid ${C.green}`, boxShadow: `0 0 0 8px ${C.mint}`, display: 'grid', placeItems: 'center', fontFamily: sans, fontSize: 34, fontWeight: 700, color: C.ink, opacity: prog(frame, t29 + 26, 6) }}>{typed}</div>
          <div style={{ position: 'absolute', left: px(920, GW), top: px(420, GW), transform: `scale(${saved})`, transformOrigin: 'left center' }}><Pill bg={C.green} color="#fff" size={26}>✓ Tsajjel</Pill></div>
          <div style={{ position: 'absolute', left: px(735, GW), top: px(505, GW), opacity: who, transform: `translateY(${(1 - who) * 10}px)` }}>
            <div style={{ padding: '8px 14px', borderRadius: 8, background: C.ink, color: '#fff', fontFamily: sans, fontSize: 18 }}>Last changed by Ms. Haddad</div>
          </div>
        </BrowserFrame>
        <Cursor path={[{ f: t29 + 4, x: 1100, y: 640 }, { f: t29 + 24, x: px(830, GW), y: px(470, GW) + 45, click: true }]} />
      </div>
      <div style={{ position: 'absolute', left: 120, top: 520, width: 380, opacity: imp }}>
        <KineticTitle text="Excel → SMW" start={t30 + 4} size={58} />
        <div style={{ marginTop: 10, fontFamily: sans, fontSize: 30, color: C.soft, opacity: prog(frame, t30 + 30, 14) }}>f tawani, bla ma t3awed tkteb.</div>
      </div>
      <div style={{ position: 'absolute', left: 520, top: 190, opacity: imp }}><BrowserFrame src="shots/20-import.png" width={1280} /></div>
      {imp > 0 && (
        <div style={{
          position: 'absolute', opacity: imp * (1 - prog(frame, t30 + 44, 8)),
          left: interpolate(fly, [0, 1], [130, 520 + px(1609, 1280) - 90]), top: interpolate(fly, [0, 0.5, 1], [620, 250, 190 + 38 + px(420, 1280) - 100]),
          transform: `rotate(${(1 - fly) * -14}deg) scale(${1 - fly * 0.3})`,
        }}>
          <div style={{ width: 180, height: 220, borderRadius: 20, background: '#1D6F42', boxShadow: '0 30px 60px -20px rgba(0,0,0,.7)', display: 'grid', placeItems: 'center', fontFamily: sans, fontWeight: 800, fontSize: 90, color: '#fff' }}>X</div>
          <div style={{ textAlign: 'center', marginTop: 10 }}><Pill bg={C.mint} size={24}>no9at.xlsx</Pill></div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 520 + px(1180, 1280), top: 190 + 38 + px(600, 1280), display: 'flex', flexDirection: 'column', gap: 12 }}>
        {['Sara Benali · 17', 'Adam Kowalski · 14.5', 'Lina Haddad · 19'].map((r, i) => (
          <div key={r} style={{ opacity: rows(i), transform: `translateX(${(1 - rows(i)) * 30}px)` }}><Pill bg="#fff" size={28}><span style={{ color: C.green }}>✓</span> {r}</Pill></div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 11. ATTENDANCE =============================== */
const ROLL = [{ n: 'Adam K.', mark: 0 }, { n: 'Aisha R.', mark: 1 }, { n: 'Chloé M.', mark: 2 }, { n: 'Daniel O.', mark: 0 }, { n: 'Leo M.', mark: 0 }];
export const beepFrame = () => at('l31') + Math.round(lineDur('l31') * 0.62);
export const AttendanceScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t31 = at('l31'); const t32 = at('l32');
  const cardIn = prog(frame, t31 + 4, 26);
  const scanLine = prog(frame, t31 + 30, 26, Easing.inOut(Easing.sin));
  const beep = beepFrame();
  const since = frame - beep;
  const toast = prog(frame, beep, 12, Easing.out(Easing.back(2)));
  const right = prog(frame, t32 - 6, 20);
  const allAt = t32 + 12;
  const tapAt = (i: number) => (ROLL[i].mark === 0 ? allAt : t32 + 34 + i * 12);
  const marked = ROLL.filter((_, i) => frame >= tapAt(i));
  const counts = [marked.filter((r) => r.mark === 0).length + marked.filter((r) => r.mark === 1).length, marked.filter((r) => r.mark === 1).length, marked.filter((r) => r.mark === 2).length, ROLL.length - marked.length];
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="10" text="L7odour" />
      <div style={{ position: 'absolute', left: 150, top: 160, width: 720, height: 520 }}>
        {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (
          <div key={`${x}${y}`} style={{
            position: 'absolute', [x ? 'right' : 'left']: 0, [y ? 'bottom' : 'top']: 0, width: 90, height: 90,
            [`border${y ? 'Bottom' : 'Top'}`]: `8px solid ${since >= 0 && since < 20 ? C.marker : C.chalk}`,
            [`border${x ? 'Right' : 'Left'}`]: `8px solid ${since >= 0 && since < 20 ? C.marker : C.chalk}`, borderRadius: 16,
          } as React.CSSProperties} />
        ))}
        <div style={{ position: 'absolute', left: 60, top: 70, transform: `translateX(${(1 - cardIn) * -700}px) rotate(${(1 - cardIn) * -10}deg)`, opacity: cardIn }}>
          <StudentCard width={600} name="Lina Haddad" code="S-1003" />
        </div>
        {scanLine > 0 && scanLine < 1 && <div style={{ position: 'absolute', left: 30, right: 30, top: 40 + scanLine * 440, height: 6, borderRadius: 3, background: C.marker, boxShadow: `0 0 40px 10px ${C.marker}88` }} />}
        {since >= 0 && since < 30 && <div style={{ position: 'absolute', left: '50%', top: '50%', width: 300, height: 300, marginLeft: -150, marginTop: -150, borderRadius: '50%', border: `6px solid ${C.marker}`, transform: `scale(${0.4 + since / 10})`, opacity: 1 - since / 30 }} />}
      </div>
      <div style={{ position: 'absolute', left: 150, top: 712, opacity: toast, transform: `scale(${toast})`, transformOrigin: 'left center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '20px 30px', borderRadius: 24, background: C.mint, fontFamily: sans }}>
          <span style={{ fontSize: 44 }}>🔊</span>
          <div><div style={{ fontFamily: serif, fontSize: 40, fontWeight: 600, color: C.ink }}>Lina Haddad</div><div style={{ fontSize: 30, color: C.green, fontWeight: 600 }}>Checked in 07:52 · f lwa9t ✓</div></div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 130, top: 150, width: 860, opacity: right, transform: `translateX(${(1 - right) * 80}px)` }}>
        <div style={{ fontFamily: serif, fontSize: 56, fontWeight: 600, color: C.chalk, marginBottom: 18 }}>Bla tilifoun? Roll call.</div>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          {['7adrin', 'M3attlin', 'Ghaybin', 'Mazal'].map((l, i) => (
            <div key={l} style={{ flex: 1, padding: '12px 16px', borderRadius: 14, background: '#ffffff10', fontFamily: sans }}>
              <div style={{ fontFamily: serif, fontSize: 36, fontWeight: 600, color: [C.mint, C.marker, C.red, C.soft][i] }}>{counts[i]}</div>
              <div style={{ fontSize: 20, color: C.soft }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ marginBottom: 10, transform: `scale(${frame >= allAt && frame < allAt + 8 ? 0.94 : 1})`, transformOrigin: 'left' }}><Pill size={24} bg={C.green} color="#fff">✓ Mark everyone present</Pill></div>
        {ROLL.map((r, i) => {
          const on = frame >= tapAt(i);
          const pop = prog(frame, tapAt(i), 8, Easing.out(Easing.back(3)));
          const colors = [[C.green, '#fff'], [C.marker, C.ink], ['#B04A35', '#fff']];
          return (
            <div key={r.n} style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '6px 0', borderBottom: '2px solid #ffffff12' }}>
              <div style={{ width: 56, height: 56, borderRadius: 28, background: C.board2, display: 'grid', placeItems: 'center', fontFamily: sans, fontWeight: 700, fontSize: 24, color: C.mint }}>{r.n[0]}</div>
              <div style={{ flex: 1, fontFamily: sans, fontSize: 32, fontWeight: 600, color: C.chalk }}>{r.n}</div>
              <div style={{ display: 'flex', gap: 4, padding: 5, borderRadius: 999, background: '#ffffff12' }}>
                {['7ader', 'M3attal', 'Ghayeb'].map((b, j) => {
                  const active = on && r.mark === j;
                  return <div key={b} style={{ padding: '9px 18px', borderRadius: 999, fontFamily: sans, fontWeight: 700, fontSize: 22, background: active ? colors[j][0] : 'transparent', color: active ? colors[j][1] : C.soft, transform: active ? `scale(${0.9 + pop * 0.1})` : 'none' }}>{b}</div>;
                })}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 12. TEACHER TOOLS =============================== */
const SPAM = ['Spam Bot 1', 'Spam Bot 2', 'xXx_hacker', 'Spam Bot 3', 'Test test', 'Spam Bot 4'];
export const ToolsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const t33 = at('l33'); const d33 = lineDur('l33');
  const half = t33 + Math.round(d33 * 0.45);
  const qv = prog(frame, 0, 18) * (1 - prog(frame, half - 6, 12));
  const q = prog(frame, half - 4, 16);
  const rejectAt = half + 26;
  return (
    <AbsoluteFill>
      <Background tint="#1B2A3A" />
      <SceneLabel n="11" text="Tasyir" />
      <ZoomShot src="shots/22-teacher-quickview.png" W={1500} opacity={qv} keys={[{ f: 0, s: 1 }, { f: 30, s: 1.3, r: [1300, 0, 2160, 1350] }]} spots={[{ rect: [1470, 0, 2160, 1350], from: 20, to: half, radius: 4 }]} />
      <div style={{ ...center, transform: `translate(-50%,-50%) scale(${0.94 + q * 0.06})`, opacity: q, width: 1300 }}>
        <div style={{ padding: 40, borderRadius: 30, background: '#FAFBF8', border: `3px solid ${C.marker}`, boxShadow: '0 60px 120px -40px rgba(0,0,0,.8)', fontFamily: sans }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <div style={{ fontWeight: 700, fontSize: 34, color: C.ink }}>New profiles waiting for you <span style={{ display: 'inline-grid', placeItems: 'center', width: 40, height: 40, borderRadius: 20, background: C.red, color: '#fff', fontSize: 22 }}>{frame >= rejectAt ? 0 : 6}</span></div>
            <div style={{ padding: '12px 24px', borderRadius: 999, border: '2px solid #D8DDD5', fontWeight: 600, fontSize: 24, color: C.ink, background: frame >= rejectAt - 4 && frame < rejectAt + 4 ? '#E6E9E2' : '#fff' }}>Reject all</div>
          </div>
          {SPAM.map((n, i) => {
            const g = prog(frame, rejectAt + i * 4, 10);
            return (
              <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 16, height: 70 * (1 - g), opacity: 1 - g, overflow: 'hidden', transform: `translateX(${g * 120}px)`, borderTop: '2px solid #E6E9E2' }}>
                <div style={{ width: 44, height: 44, borderRadius: 22, background: '#E1EDE5', flex: 'none' }} />
                <div style={{ fontWeight: 600, fontSize: 26, color: C.ink, width: 280 }}>{n}</div>
                <div style={{ padding: '4px 14px', borderRadius: 999, background: '#F7EBB0', fontSize: 20, color: C.ink }}>⚠ 6 profiles made from the same network in 24 h</div>
              </div>
            );
          })}
          {frame >= rejectAt + 30 && <div style={{ textAlign: 'center', fontSize: 28, fontWeight: 600, color: C.green, paddingTop: 10, opacity: prog(frame, rejectAt + 30, 10) }}>✓ All waiting profiles were rejected.</div>}
        </div>
      </div>
      <Cursor path={[{ f: half + 4, x: 1100, y: 800 }, { f: rejectAt, x: 1520, y: 330, click: true }]} />
    </AbsoluteFill>
  );
};

/* =============================== 13. PHONE & DARK MODE =============================== */
export const PhoneScene: React.FC = () => {
  const frame = useCurrentFrame();
  const p1 = useSpring(4, { damping: 15, stiffness: 90, mass: 1 });
  const p2 = useSpring(12, { damping: 15, stiffness: 90, mass: 1 });
  const dark = prog(frame, Math.max(40, at('l34') + Math.round(lineDur('l34') * 0.55)), 30, Easing.bezier(0.65, 0, 0.35, 1));
  const DW = 1000;
  return (
    <AbsoluteFill>
      <Background />
      <SceneLabel n="12" text="F tilifoun · mode lili" />
      <div style={{ position: 'absolute', left: 120, top: 170, display: 'flex', gap: 40 }}>
        <div style={{ transform: `translateY(${(1 - p1) * 900}px) rotate(${-4 * p1}deg)` }}><Phone src="shots/13-phone-home.png" height={640} /></div>
        <div style={{ transform: `translateY(${(1 - p2) * 900 + 40}px) rotate(${3 * p2}deg)` }}><Phone src="shots/14-phone-card.png" height={640} /></div>
      </div>
      <div style={{ position: 'absolute', right: 110, top: 170, width: DW, opacity: prog(frame, 10, 20), display: 'flex', flexDirection: 'column-reverse' }}>
        <div style={{ position: 'relative' }}>
          <BrowserFrame src="shots/29-home-v2.png" width={DW} />
          <div style={{ position: 'absolute', inset: 0, clipPath: `circle(${dark * 150}% at 8% 92%)` }}><BrowserFrame src="shots/12-home-dark.png" width={DW} dark /></div>
        </div>
        <div style={{ marginBottom: 26 }}><Pill bg={dark > 0.5 ? '#ffffff14' : C.mint} color={dark > 0.5 ? C.chalk : C.ink}>{dark > 0.5 ? '🌙 Mode lili' : '☀️ Mode nhari'}</Pill></div>
      </div>
    </AbsoluteFill>
  );
};

/* =============================== 14. SAFETY =============================== */
const SAFE = ['🔐 Acwad mkhebbya f server', '🧭 Kol sf7a katt2akked', '⏳ Bla takhmin (15 d9i9a)', '↻ Carte jdida ila da3t', '🏫 Code dyal lmadrasa', '✅ Lostad kayqbel profil jdid', '🚩 Report l-profil mzawwer', '🔑 Kol ostad b code dyalo'];
export const SafetyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const shield = useSpring(4, { damping: 11, stiffness: 120, mass: 0.8 });
  const pulse = 1 + Math.sin(frame / 10) * 0.02;
  return (
    <AbsoluteFill>
      <Background tint="#163A2C" />
      <SceneLabel n="13" text="L2aman" />
      <div style={{ ...center, transform: `translate(-50%,-62%) scale(${shield * pulse})` }}>
        <svg width="280" height="318" viewBox="0 0 30 34">
          <path d="M15 1 L28 6 V16 C28 25 22 31 15 33 C8 31 2 25 2 16 V6 Z" fill={C.green} stroke={C.marker} strokeWidth="1.2" />
          <rect x="10" y="15" width="10" height="8" rx="1.5" fill="#fff" /><path d="M12 15 V12.5 a3 3 0 0 1 6 0 V15" fill="none" stroke="#fff" strokeWidth="1.6" />
        </svg>
      </div>
      {SAFE.map((s, i) => {
        const a = (i / SAFE.length) * Math.PI * 2 - Math.PI / 2;
        const p = prog(frame, 14 + i * 6, 16, Easing.out(Easing.back(1.5)));
        return (
          <div key={s} style={{ position: 'absolute', left: 960 + Math.cos(a) * 600, top: 450 + Math.sin(a) * 320, transform: `translate(-50%,-50%) scale(${p})`, opacity: p }}>
            <Pill bg="#ffffff10" color={C.chalk} size={30} style={{ border: '2px solid #ffffff22' }}>{s}</Pill>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* =============================== 15. OUTRO =============================== */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const card = useSpring(0, { damping: 14, stiffness: 80, mass: 1 });
  const spin = interpolate(frame, [0, 200], [-25, 12]);
  const end = prog(frame, at('l36') + lineDur('l36') + 40, 30);
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: 'absolute', left: 1040, top: 260, perspective: 2000, opacity: card }}>
        <div style={{ transform: `rotateY(${spin}deg) rotateX(8deg) scale(${0.8 + card * 0.2})` }}><StudentCard width={720} /></div>
      </div>
      <div style={{ position: 'absolute', left: 140, top: 300, width: 860 }}>
        <KineticTitle text="SMW" start={at('l36') - 4} size={220} />
        <KineticTitle text="Carte wa7da… kolchi fiha." start={at('l36') + 18} size={64} color={C.marker} stagger={5} />
        <div style={{ marginTop: 50, opacity: prog(frame, at('l36') + 50, 20), fontFamily: sans, fontSize: 30, color: C.soft }}>github.com/alae-G5/SMW</div>
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: end }} />
    </AbsoluteFill>
  );
};

import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, sans, serif, SHOT_W, SHOT_H } from './theme';

export const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0→1 between two frames with a smooth ease. */
export const prog = (frame: number, from: number, len = 20, e = ease) =>
  interpolate(frame, [from, from + len], [0, 1], { ...clamp, easing: e });

export function useSpring(from: number, config = { damping: 16, stiffness: 120, mass: 0.9 }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - from, fps, config });
}

/* ---------- Cinematic background: deep board green, drifting light, fine grid, grain ---------- */
export const Background: React.FC<{ tint?: string; light?: boolean }> = ({ tint = C.board2, light = false }) => {
  const frame = useCurrentFrame();
  const x = 50 + Math.sin(frame / 140) * 18;
  const y = 35 + Math.cos(frame / 170) * 12;
  if (light) {
    return (
      <AbsoluteFill style={{ background: C.paper }}>
        <AbsoluteFill style={{ background: `radial-gradient(1200px 700px at ${x}% ${y}%, #ffffffcc, transparent 70%)` }} />
        <Grid color="rgba(23,32,27,0.05)" frame={frame} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <AbsoluteFill style={{ background: `radial-gradient(1300px 800px at ${x}% ${y}%, ${tint}, transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(900px 600px at ${100 - x}% ${100 - y}%, #1E5A4355, transparent 70%)` }} />
      <Grid color="rgba(234,242,236,0.045)" frame={frame} />
      <Grain />
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 280px 60px rgba(0,0,0,0.65)' }} />
    </AbsoluteFill>
  );
};

const Grid: React.FC<{ color: string; frame: number }> = ({ color, frame }) => (
  <AbsoluteFill style={{
    backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
    backgroundSize: '96px 96px',
    backgroundPosition: `${(frame * 0.25) % 96}px ${(frame * 0.15) % 96}px`,
    maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
  }} />
);

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: 'overlay' }}>
      <svg width="100%" height="100%">
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame % 8} /></filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- Browser window around a screenshot ---------- */
export const BrowserFrame: React.FC<{
  src: string; width: number; style?: React.CSSProperties; url?: string; dark?: boolean; children?: React.ReactNode;
}> = ({ src, width, style, url = 'smw.school', dark = false, children }) => {
  const h = (width * SHOT_H) / SHOT_W;
  const bar = Math.round(width * 0.03);
  return (
    <div style={{
      width, borderRadius: width * 0.014, overflow: 'hidden',
      background: dark ? '#0F1512' : '#FAFBF8',
      boxShadow: '0 60px 120px -40px rgba(0,0,0,0.75), 0 0 0 1px rgba(255,255,255,0.08)',
      ...style,
    }}>
      <div style={{ height: bar, display: 'flex', alignItems: 'center', gap: bar * 0.28, padding: `0 ${bar * 0.55}px`, background: dark ? '#161E1A' : '#E9ECE6' }}>
        {['#E0785F', '#F3DB5A', '#5FBF8F'].map((c) => <div key={c} style={{ width: bar * 0.3, height: bar * 0.3, borderRadius: '50%', background: c }} />)}
        <div style={{
          marginLeft: bar * 0.6, flex: 1, height: bar * 0.56, borderRadius: bar, background: dark ? '#0F1512' : '#F7F8F4',
          fontFamily: sans, fontSize: bar * 0.34, color: dark ? '#7F8D85' : '#7A847E', display: 'flex', alignItems: 'center', paddingLeft: bar * 0.4,
        }}>🔒 {url}</div>
      </div>
      <div style={{ position: 'relative', width, height: h }}>
        <Img src={staticFile(src)} style={{ width, height: h, display: 'block' }} />
        {children}
      </div>
    </div>
  );
};

/** Position helper: screenshot pixel → displayed pixel. */
export const px = (v: number, width: number) => (v * width) / SHOT_W;

/* ---------- Spotlight: dims everything except one rounded rectangle ---------- */
export const Spotlight: React.FC<{
  rect: [number, number, number, number]; width: number; opacity: number; radius?: number; color?: string;
}> = ({ rect, width, opacity, radius = 18, color = C.marker }) => {
  const [x1, y1, x2, y2] = rect.map((v) => px(v, width));
  return (
    <div style={{
      position: 'absolute', left: x1, top: y1, width: x2 - x1, height: y2 - y1, borderRadius: radius,
      boxShadow: `0 0 0 4px ${color}, 0 0 0 9999px rgba(8,12,10,${0.62 * opacity})`,
      opacity, pointerEvents: 'none',
    }} />
  );
};

/* ---------- Big kinetic title: words rise out of a mask, one by one ---------- */
export const KineticTitle: React.FC<{
  text: string; start?: number; size?: number; color?: string; stagger?: number; font?: string; weight?: number; style?: React.CSSProperties; align?: 'left' | 'center';
}> = ({ text, start = 0, size = 120, color = C.chalk, stagger = 4, font = serif, weight = 600, style, align = 'left' }) => {
  const frame = useCurrentFrame();
  const words = text.split(' ');
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: `0 ${size * 0.26}px`, justifyContent: align === 'center' ? 'center' : 'flex-start', ...style }}>
      {words.map((w, i) => {
        const p = prog(frame, start + i * stagger, 22);
        return (
          <span key={i} style={{ overflow: 'hidden', display: 'inline-block', paddingBottom: size * 0.12 }}>
            <span style={{
              display: 'inline-block', fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.05, color, letterSpacing: -size * 0.02,
              transform: `translateY(${(1 - p) * 110}%) rotate(${(1 - p) * 4}deg)`, opacity: p,
            }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/* ---------- Small label pill ---------- */
export const Pill: React.FC<{ children: React.ReactNode; color?: string; bg?: string; size?: number; style?: React.CSSProperties }> =
  ({ children, color = C.ink, bg = C.marker, size = 30, style }) => (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 12, padding: `${size * 0.35}px ${size * 0.8}px`, borderRadius: 999,
      background: bg, color, fontFamily: sans, fontWeight: 700, fontSize: size, whiteSpace: 'nowrap', ...style,
    }}>{children}</div>
  );

/* ---------- Mouse cursor that glides between points and clicks ---------- */
export const Cursor: React.FC<{ path: { f: number; x: number; y: number; click?: boolean }[] }> = ({ path }) => {
  const frame = useCurrentFrame();
  if (!path.length || frame < path[0].f - 10) return null;
  let x = path[0].x; let y = path[0].y;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]; const b = path[i + 1];
    if (frame >= a.f && frame <= b.f) {
      const p = interpolate(frame, [a.f, b.f], [0, 1], { ...clamp, easing: Easing.bezier(0.45, 0, 0.2, 1) });
      x = a.x + (b.x - a.x) * p; y = a.y + (b.y - a.y) * p;
    } else if (frame > b.f) { x = b.x; y = b.y; }
  }
  const clicks = path.filter((p) => p.click);
  const lastClick = clicks.filter((c) => frame >= c.f).at(-1);
  const since = lastClick ? frame - lastClick.f : 99;
  const press = since < 6 ? 0.85 : 1;
  const appear = prog(frame, path[0].f - 10, 10);
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: appear, pointerEvents: 'none' }}>
      {since < 24 && (
        <div style={{
          position: 'absolute', left: -40, top: -40, width: 80, height: 80, borderRadius: '50%',
          border: `4px solid ${C.marker}`, transform: `scale(${0.3 + since / 14})`, opacity: 1 - since / 24,
        }} />
      )}
      <svg width="46" height="56" viewBox="0 0 23 28" style={{ transform: `scale(${press})`, transformOrigin: '0 0', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.5))' }}>
        <path d="M1 1 L1 22 L7 17 L11 26 L15 24 L11 15 L19 15 Z" fill="#fff" stroke="#17201B" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

/* ---------- A QR-looking pattern (decorative, not a real login) ---------- */
export const QR: React.FC<{ size: number; seed?: number }> = ({ size, seed = 5 }) => {
  const n = 25;
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cells: React.ReactNode[] = [];
  const finder = (x: number, y: number) => x < 8 && y < 8 || x > n - 9 && y < 8 || x < 8 && y > n - 9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && r() > 0.5) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
  const F = ({ x, y }: { x: number; y: number }) => (<g><rect x={x} y={y} width="7" height="7" /><rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" /><rect x={x + 2} y={y + 2} width="3" height="3" /></g>);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" style={{ display: 'block' }}>
      <g fill="#17201B">{cells}<F x={0} y={0} /><F x={n - 7} y={0} /><F x={0} y={n - 7} /></g>
    </svg>
  );
};

/* ---------- The student card, drawn in React so it can turn in 3D ---------- */
export const StudentCard: React.FC<{
  width?: number; name?: string; code?: string; className?: string; passcode?: string; qrGlow?: number; passReveal?: number; stamp?: number; seed?: number;
}> = ({ width = 820, name = 'Sara Benali', code = 'S-1001', className = '10-A', passcode = 'KQ7RM-2XTPD', qrGlow = 0, passReveal = 1, stamp = 0, seed = 5 }) => {
  const h = width / 1.586;
  const u = width / 820;
  const shown = Math.round(passcode.length * passReveal);
  return (
    <div style={{
      position: 'relative', width, height: h, borderRadius: 40 * u, background: `linear-gradient(135deg, #22654B, ${C.green} 55%, #18493A)`,
      boxShadow: '0 50px 100px -30px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.15)', overflow: 'hidden', fontFamily: sans, color: C.mint,
    }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 54px, rgba(255,255,255,0.05) 54px 56px)' }} />
      <div style={{ position: 'absolute', top: 22 * u, left: '50%', width: 110 * u, height: 16 * u, marginLeft: -55 * u, borderRadius: 8 * u, background: C.night }} />
      <div style={{ position: 'absolute', top: 56 * u, left: 44 * u, right: 44 * u, display: 'flex', justifyContent: 'space-between', fontSize: 24 * u, color: C.soft }}>
        <span>SMW student card</span><span>{code}</span>
      </div>
      <div style={{ position: 'absolute', top: 130 * u, left: 44 * u, width: 470 * u, display: 'flex', gap: 24 * u, alignItems: 'center' }}>
        <Img src={staticFile('avatar.svg')} style={{ width: 130 * u, height: 130 * u, borderRadius: '50%', border: `${6 * u}px solid ${C.mint}`, flex: 'none' }} />
        <div>
          <div style={{ fontFamily: serif, fontSize: 44 * u, fontWeight: 600, color: '#fff', lineHeight: 1.1 }}>{name}</div>
          <div style={{ fontSize: 28 * u, color: C.mint }}>Class {className}</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 44 * u, bottom: 40 * u, fontSize: 22 * u, color: C.soft }}>
        Passcode
        <div style={{ fontSize: 40 * u, fontWeight: 700, letterSpacing: 6 * u, color: '#fff' }}>
          {passcode.slice(0, shown)}<span style={{ opacity: 0.35 }}>{'•'.repeat(passcode.length - shown)}</span>
        </div>
      </div>
      <div style={{
        position: 'absolute', right: 44 * u, bottom: 40 * u, padding: 18 * u, borderRadius: 24 * u, background: '#fff',
        boxShadow: `0 0 ${80 * qrGlow * u}px ${20 * qrGlow * u}px rgba(243,219,90,${0.55 * qrGlow})`,
      }}>
        <QR size={190 * u} seed={seed} />
      </div>
      {stamp > 0 && (
        <div style={{
          position: 'absolute', left: '33%', top: '60%', padding: `${10 * u}px ${30 * u}px`, border: `${6 * u}px solid ${C.marker}`, borderRadius: 16 * u,
          color: C.marker, fontWeight: 800, fontSize: 44 * u, letterSpacing: 4 * u, background: 'rgba(16,32,26,0.85)',
          transform: `translate(-50%,-50%) rotate(-8deg) scale(${1.6 - 0.6 * stamp})`, opacity: stamp,
        }}>NEW CARD</div>
      )}
    </div>
  );
};

/* ---------- Phone mockup ---------- */
export const Phone: React.FC<{ src: string; height: number; style?: React.CSSProperties }> = ({ src, height, style }) => {
  const width = height * 0.47;
  return (
    <div style={{
      width, height, borderRadius: height * 0.075, padding: height * 0.018, background: '#0A0D0B',
      boxShadow: '0 60px 120px -30px rgba(0,0,0,0.8), 0 0 0 2px #2A3530', ...style,
    }}>
      <div style={{ width: '100%', height: '100%', borderRadius: height * 0.06, overflow: 'hidden', background: C.paper }}>
        <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />
      </div>
    </div>
  );
};

/* ---------- Section label at the top-left of a scene ---------- */
export const SceneLabel: React.FC<{ n: string; text: string; start?: number }> = ({ n, text, start = 4 }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, start, 18);
  return (
    <div style={{ position: 'absolute', left: 110, top: 86, display: 'flex', alignItems: 'center', gap: 18, opacity: p, transform: `translateX(${(1 - p) * -30}px)` }}>
      <div style={{ fontFamily: serif, fontSize: 30, color: C.marker, fontWeight: 600 }}>{n}</div>
      <div style={{ width: 60 * p, height: 2, background: C.marker }} />
      <div style={{ fontFamily: sans, fontSize: 28, fontWeight: 600, color: C.soft, letterSpacing: 0.5 }}>{text}</div>
    </div>
  );
};

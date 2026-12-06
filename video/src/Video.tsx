import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { LINES, T, TIMELINE, TOTAL } from './layout';
import { C, sans } from './theme';
import { AttendanceScene, CardScene, HomeScene, Intro, JoinScene, Outro, PeopleScene, PhoneScene, SafetyScene, TeacherScene } from './scenes';
import { iris, push, wipe, zoomBlur } from './transitions';
import timing from './timing.json';

const HAS_VOICE = (timing as Record<string, number>)._voice === 1;

const SCENE_COMPONENTS: Record<string, React.FC> = {
  intro: Intro, card: CardScene, join: JoinScene, home: HomeScene, people: PeopleScene,
  teacher: TeacherScene, attendance: AttendanceScene, phone: PhoneScene, safety: SafetyScene, outro: Outro,
};
// Transition INTO each scene (index = scene index)
const INTO = [null, zoomBlur(), push(1), iris(50, 50), wipe(), zoomBlur(), push(1), iris(20, 80), zoomBlur(), wipe()];

/* ---------- Subtitles: Darija in Latin letters, words light up as they're spoken ---------- */
const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const line = LINES.find((l) => frame >= l.from - 4 && frame < l.from + l.dur + 8);
  if (!line) return null;
  const words = line.lat.split(' ');
  const p = Math.max(0, Math.min(1, (frame - line.from) / line.dur));
  const lit = p * words.length;
  const fade = interpolate(frame, [line.from - 4, line.from + 4, line.from + line.dur + 2, line.from + line.dur + 8], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 56, pointerEvents: 'none' }}>
      <div style={{
        maxWidth: 1560, padding: '18px 36px', borderRadius: 22, background: 'rgba(8,12,10,0.66)', backdropFilter: 'blur(14px)',
        border: '1px solid rgba(255,255,255,0.08)', opacity: fade, transform: `translateY(${(1 - fade) * 14}px)`,
        fontFamily: sans, fontSize: 46, fontWeight: 600, lineHeight: 1.3, textAlign: 'center',
      }}>
        {words.map((w, i) => (
          <span key={i} style={{ color: i < lit ? (i >= lit - 1 ? C.marker : C.chalk) : 'rgba(238,243,239,0.38)' }}>{w}{i < words.length - 1 ? ' ' : ''}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Music: softer while the narrator speaks, fades at the start and end ---------- */
function musicVolume(f: number) {
  let speaking = 0;
  for (const l of LINES) {
    const a = l.from - 8; const b = l.from + l.dur + 8;
    if (f >= a - 12 && f <= b + 12) {
      const v = f < a ? (f - (a - 12)) / 12 : f > b ? 1 - (f - b) / 12 : 1;
      speaking = Math.max(speaking, v);
    }
  }
  const base = HAS_VOICE ? 0.34 - speaking * 0.22 : 0.4;
  const fadeIn = Math.min(1, f / 30);
  const fadeOut = Math.min(1, (TOTAL - f) / 90);
  return Math.max(0, base * fadeIn * fadeOut);
}

export const Video: React.FC = () => (
  <AbsoluteFill style={{ background: C.night }}>
    <TransitionSeries>
      {TIMELINE.map((s, i) => {
        const Comp = SCENE_COMPONENTS[s.id];
        const into = INTO[i];
        return (
          <React.Fragment key={s.id}>
            {into && <TransitionSeries.Transition presentation={into as never} timing={linearTiming({ durationInFrames: T })} />}
            <TransitionSeries.Sequence durationInFrames={s.dur}><Comp /></TransitionSeries.Sequence>
          </React.Fragment>
        );
      })}
    </TransitionSeries>
    <Subtitles />
    <Audio src={staticFile('music.wav')} volume={musicVolume} />
    {HAS_VOICE && LINES.map((l) => (
      <Sequence key={l.id} from={l.from} durationInFrames={l.dur + 15}>
        <Audio src={staticFile(`voice/${l.id}.mp3`)} />
      </Sequence>
    ))}
  </AbsoluteFill>
);

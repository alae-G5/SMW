// Custom CSS transitions (no canvas needed).
import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';

type P = Record<string, unknown>;
const e = Easing.bezier(0.65, 0, 0.35, 1);

/** Old scene zooms past the camera with a blur; new one settles in. */
const ZoomBlur: React.FC<TransitionPresentationComponentProps<P>> = ({ children, presentationDirection, presentationProgress }) => {
  const p = e(presentationProgress);
  const exiting = presentationDirection === 'exiting';
  const scale = exiting ? 1 + p * 0.18 : 0.9 + p * 0.1;
  const blur = exiting ? p * 14 : (1 - p) * 14;
  const opacity = exiting ? 1 - p : p;
  return <AbsoluteFill style={{ transform: `scale(${scale})`, filter: `blur(${blur}px)`, opacity }}>{children}</AbsoluteFill>;
};
export const zoomBlur = (): TransitionPresentation<P> => ({ component: ZoomBlur, props: {} });

/** Horizontal push with motion blur. */
const Push: React.FC<TransitionPresentationComponentProps<{ dir: number }>> = ({ children, presentationDirection, presentationProgress, passedProps }) => {
  const p = e(presentationProgress);
  const d = passedProps.dir;
  const x = presentationDirection === 'exiting' ? -p * 100 * d : (1 - p) * 100 * d;
  const blur = Math.sin(p * Math.PI) * 10;
  return <AbsoluteFill style={{ transform: `translateX(${x}%)`, filter: `blur(${blur}px)` }}>{children}</AbsoluteFill>;
};
export const push = (dir = 1): TransitionPresentation<{ dir: number }> => ({ component: Push, props: { dir } });

/** New scene opens as a growing circle from a point. */
const Iris: React.FC<TransitionPresentationComponentProps<{ x: number; y: number }>> = ({ children, presentationDirection, presentationProgress, passedProps }) => {
  if (presentationDirection === 'exiting') {
    return <AbsoluteFill style={{ filter: `brightness(${1 - presentationProgress * 0.5})` }}>{children}</AbsoluteFill>;
  }
  const r = interpolate(e(presentationProgress), [0, 1], [0, 150]);
  return <AbsoluteFill style={{ clipPath: `circle(${r}% at ${passedProps.x}% ${passedProps.y}%)` }}>{children}</AbsoluteFill>;
};
export const iris = (x = 50, y = 50): TransitionPresentation<{ x: number; y: number }> => ({ component: Iris, props: { x, y } });

/** Diagonal wipe with a thin highlighter edge. */
const Wipe: React.FC<TransitionPresentationComponentProps<P>> = ({ children, presentationDirection, presentationProgress }) => {
  if (presentationDirection === 'exiting') return <AbsoluteFill>{children}</AbsoluteFill>;
  const p = e(presentationProgress) * 140 - 20; // % across, slanted
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `polygon(0 0, ${p}% 0, ${p - 20}% 100%, 0 100%)` }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `polygon(${p}% 0, ${p + 1.2}% 0, ${p - 18.8}% 100%, ${p - 20}% 100%)`, background: '#F3DB5A' }} />
    </AbsoluteFill>
  );
};
export const wipe = (): TransitionPresentation<P> => ({ component: Wipe, props: {} });

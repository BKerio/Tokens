import type { CSSProperties } from 'react';

/** Timing helpers shared by the promo film's scenes. All pure functions of time (seconds). */
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const prog = (t: number, start: number, dur: number) => clamp((t - start) / dur);
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const backOut = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

/** Opacity + lift + de-blur reveal. */
export function rise(t: number, at: number, dur = 0.45, dist = 14): CSSProperties {
  const e = easeOut(prog(t, at, dur));
  return { opacity: e, transform: `translateY(${(1 - e) * dist}px)`, filter: e < 1 ? `blur(${(1 - e) * 5}px)` : undefined };
}

/** Keypad typing speed (digits per second). */
export const CPS = 9;
export const typedCount = (t: number, at: number, len: number) => Math.floor(clamp((t - at) * CPS, 0, len));

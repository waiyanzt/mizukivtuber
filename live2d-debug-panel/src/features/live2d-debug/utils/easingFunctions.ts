export type EasingFn = (t: number) => number;

export const linear: EasingFn = (t) => t;
export const easeIn: EasingFn = (t) => t * t;
export const easeOut: EasingFn = (t) => t * (2 - t);
export const easeInOut: EasingFn = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
export const spring: EasingFn = (t) => {
  const c = 2 * Math.PI / 3;
  if (t === 0) return 0;
  if (t === 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c) + 1;
};

export const easingMap: Record<string, EasingFn> = { linear, easeIn, easeOut, easeInOut, spring };

export function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

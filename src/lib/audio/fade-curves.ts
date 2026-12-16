const CURVE_POINTS = 128;

/**
 * Gain of an equal-power fade-in at the given progress (0 to 1).
 * Equal-power curves keep the perceived loudness constant while two unrelated sounds overlap.
 */
export function fadeInLevel(progress: number): number {
  const clamped = Math.min(Math.max(progress, 0), 1);
  return Math.sin((clamped * Math.PI) / 2);
}

/**
 * Equal-power fade-in curve from silence to full level, for `AudioParam.setValueCurveAtTime`.
 */
export function fadeInCurve(): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: CURVE_POINTS }, (_, index) => fadeInLevel(index / (CURVE_POINTS - 1)));
}

/**
 * Equal-power fade-out curve from `startLevel` to silence, for `AudioParam.setValueCurveAtTime`.
 * @param startLevel Gain the fade starts from, so a fade-out can begin in the middle of a fade-in.
 */
export function fadeOutCurve(startLevel = 1): Float32Array<ArrayBuffer> {
  return Float32Array.from(
    { length: CURVE_POINTS },
    (_, index) => startLevel * fadeInLevel(1 - index / (CURVE_POINTS - 1)),
  );
}

const CURVE_POINTS = 128;

/**
 * Shape of a fade. Linear raises the gain by the same amount over time and suits fades from or
 * to silence. Equal-power suits crossfades, where one sound fades out while another fades in.
 */
export type FadeShape = "linear" | "equal-power";

/**
 * Gain of an equal-power fade-in at the given progress (0 to 1).
 * Equal-power curves keep the perceived loudness constant while two unrelated sounds overlap.
 */
export function fadeInLevel(progress: number): number {
  const clamped = Math.min(Math.max(progress, 0), 1);
  return Math.sin((clamped * Math.PI) / 2);
}

/**
 * Fade-in curve from silence to full level, for `AudioParam.setValueCurveAtTime`.
 */
export function fadeInCurve(shape: FadeShape): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: CURVE_POINTS }, (_, index) => fadeLevel(index / (CURVE_POINTS - 1), shape));
}

/**
 * Fade-out curve from full level to silence, for `AudioParam.setValueCurveAtTime`.
 */
export function fadeOutCurve(shape: FadeShape): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: CURVE_POINTS }, (_, index) => fadeLevel(1 - index / (CURVE_POINTS - 1), shape));
}

/**
 * Gain of a fade-in with the given shape at the given progress (0 to 1).
 */
function fadeLevel(progress: number, shape: FadeShape): number {
  return shape === "linear" ? progress : fadeInLevel(progress);
}

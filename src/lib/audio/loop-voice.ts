import { fadeInCurve, fadeInLevel, fadeOutCurve } from "./fade-curves";

const SCHEDULE_AHEAD_SECONDS = 300;
const SCHEDULER_INTERVAL_MS = 1000;
const START_DELAY_SECONDS = 0.05;
const MAX_CROSSFADE_RATIO = 0.45;
const DISPOSE_MARGIN_MS = 200;

type Iteration = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
  fadeOutStart: number;
  end: number;
};

/**
 * Plays one audio buffer in an endless loop without an audible seam: each pass of the file
 * fades out at its end while the next pass, started from the beginning, fades in on top of it.
 *
 * Passes are scheduled minutes in advance on the audio clock, so the loop keeps going even when
 * the browser slows down timers (for example, with the screen locked).
 */
export class LoopVoice {
  private readonly output: GainNode;
  private iterations: Iteration[] = [];
  private scheduler: number | undefined;
  private fadeInStart = 0;
  private fadeInSeconds = 0;
  private stopping = false;

  /**
   * @param context Audio context that owns the nodes.
   * @param buffer Decoded audio of the pad.
   * @param destination Node the voice is connected to.
   * @param crossfadeSeconds Length of the overlap between the end of a pass and the start of the next.
   */
  constructor(
    private readonly context: AudioContext,
    readonly buffer: AudioBuffer,
    destination: AudioNode,
    private crossfadeSeconds: number,
  ) {
    this.output = context.createGain();
    this.output.gain.value = 0;
    this.output.connect(destination);
  }

  /**
   * Starts the loop, raising the volume from silence to full level over `fadeSeconds`.
   */
  start(fadeSeconds: number) {
    const startTime = this.context.currentTime + START_DELAY_SECONDS;
    this.fadeInStart = startTime;
    this.fadeInSeconds = fadeSeconds;
    this.output.gain.setValueCurveAtTime(fadeInCurve(), startTime, fadeSeconds);

    this.iterations.push(this.createIteration(startTime, 0));
    this.scheduleAhead();
    this.scheduler = window.setInterval(() => this.scheduleAhead(), SCHEDULER_INTERVAL_MS);
  }

  /**
   * Changes the loop crossfade length. Passes already playing keep their timing; the new length
   * applies from the next scheduled pass on.
   */
  setCrossfade(seconds: number) {
    this.crossfadeSeconds = seconds;
    const now = this.context.currentTime + START_DELAY_SECONDS;
    const [started, pending] = partition(this.iterations, (iteration) => iteration.start <= now);
    pending.forEach(release);
    this.iterations = started;
    this.scheduleAhead();
  }

  /**
   * Fades the voice to silence over `fadeSeconds` and then releases all of its audio nodes.
   * @param onEnded Called once the voice has been released.
   */
  fadeOut(fadeSeconds: number, onEnded: () => void) {
    if (this.stopping) return;
    this.stopping = true;
    window.clearInterval(this.scheduler);

    const now = this.context.currentTime;
    const level = fadeInLevel((now - this.fadeInStart) / this.fadeInSeconds);
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setValueCurveAtTime(fadeOutCurve(level), now, fadeSeconds);

    window.setTimeout(() => {
      this.iterations.forEach(release);
      this.iterations = [];
      this.output.disconnect();
      onEnded();
    }, fadeSeconds * 1000 + DISPOSE_MARGIN_MS);
  }

  private scheduleAhead() {
    const now = this.context.currentTime;
    const [finished, active] = partition(this.iterations, (iteration) => iteration.end < now);
    finished.forEach(release);
    this.iterations = active;

    let last = this.iterations.at(-1);
    while (last && last.fadeOutStart < now + SCHEDULE_AHEAD_SECONDS) {
      last = this.createIteration(last.fadeOutStart, last.end - last.fadeOutStart);
      this.iterations.push(last);
    }
  }

  private createIteration(start: number, fadeInSeconds: number): Iteration {
    const duration = this.buffer.duration;
    const crossfade = Math.min(this.crossfadeSeconds, duration * MAX_CROSSFADE_RATIO);
    const end = start + duration;
    const fadeOutStart = end - crossfade;

    const source = this.context.createBufferSource();
    source.buffer = this.buffer;
    const gain = this.context.createGain();
    if (fadeInSeconds > 0) gain.gain.setValueCurveAtTime(fadeInCurve(), start, fadeInSeconds);
    gain.gain.setValueCurveAtTime(fadeOutCurve(), fadeOutStart, crossfade);

    source.connect(gain).connect(this.output);
    source.start(start);
    return { source, gain, start, fadeOutStart, end };
  }
}

function release(iteration: Iteration) {
  iteration.source.stop();
  iteration.source.disconnect();
  iteration.gain.disconnect();
}

function partition<T>(items: T[], predicate: (item: T) => boolean): [T[], T[]] {
  return [items.filter(predicate), items.filter((item) => !predicate(item))];
}

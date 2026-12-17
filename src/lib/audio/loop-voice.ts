import { fadeInCurve, fadeInLevel, fadeOutCurve, type FadeShape } from "./fade-curves";

const START_DELAY_SECONDS = 0.05;
const MAX_CROSSFADE_RATIO = 0.45;
const DISPOSE_MARGIN_MS = 200;

/**
 * Plays one audio buffer in an endless loop without an audible seam.
 *
 * The crossfade is baked into a copy of the audio: its last seconds are mixed with its first
 * seconds, fading the end out while the start fades in. That copy then loops natively from the
 * point right after the mixed-in start, so every repetition joins sample by sample, with no
 * timers or automation involved, even with the screen locked.
 */
export class LoopVoice {
  private readonly source: AudioBufferSourceNode;
  private readonly fadeInGain: GainNode;
  private readonly fadeOutGain: GainNode;
  private stopping = false;

  /**
   * @param context Audio context that owns the nodes.
   * @param buffer Decoded audio of the pad.
   * @param destination Node the voice is connected to.
   * @param crossfadeSeconds Length of the transition from the end of the audio back to its start.
   */
  constructor(
    private readonly context: AudioContext,
    readonly buffer: AudioBuffer,
    destination: AudioNode,
    crossfadeSeconds: number,
  ) {
    const crossfadeLength = Math.round(Math.min(crossfadeSeconds, buffer.duration * MAX_CROSSFADE_RATIO) * buffer.sampleRate);
    this.source = new AudioBufferSourceNode(context, {
      buffer: createLoopBuffer(buffer, crossfadeLength),
      loop: true,
      loopStart: crossfadeLength / buffer.sampleRate,
      loopEnd: buffer.length / buffer.sampleRate,
    });
    this.fadeInGain = new GainNode(context, { gain: 0 });
    this.fadeOutGain = new GainNode(context, { gain: 1 });
    this.source.connect(this.fadeInGain).connect(this.fadeOutGain).connect(destination);
  }

  /**
   * Starts the loop, raising the volume from silence to full level over `fadeSeconds`.
   * @param shape Shape of the fade-in curve.
   */
  start(fadeSeconds: number, shape: FadeShape) {
    const startTime = this.context.currentTime + START_DELAY_SECONDS;
    this.fadeInGain.gain.setValueCurveAtTime(fadeInCurve(shape), startTime, fadeSeconds);
    this.source.start(startTime);
  }

  /**
   * Fades the voice to silence over `fadeSeconds` and then releases its audio nodes.
   * The fade-out runs on its own gain node, so it can start while the fade-in is still running
   * without cancelling it, which some browsers do not allow.
   * @param shape Shape of the fade-out curve.
   * @param onEnded Called once the voice has been released.
   */
  fadeOut(fadeSeconds: number, shape: FadeShape, onEnded: () => void) {
    if (this.stopping) return;
    this.stopping = true;

    this.fadeOutGain.gain.setValueCurveAtTime(fadeOutCurve(shape), this.context.currentTime, fadeSeconds);

    window.setTimeout(() => {
      this.source.stop();
      this.source.disconnect();
      this.fadeInGain.disconnect();
      this.fadeOutGain.disconnect();
      onEnded();
    }, fadeSeconds * 1000 + DISPOSE_MARGIN_MS);
  }
}

/**
 * Copies the audio and replaces its last `crossfadeLength` samples with an equal-power mix of
 * the original ending (fading out) and the original beginning (fading in).
 */
function createLoopBuffer(buffer: AudioBuffer, crossfadeLength: number): AudioBuffer {
  const loop = new AudioBuffer({
    numberOfChannels: buffer.numberOfChannels,
    length: buffer.length,
    sampleRate: buffer.sampleRate,
  });
  const crossfadeStart = buffer.length - crossfadeLength;

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const original = buffer.getChannelData(channel);
    const looped = loop.getChannelData(channel);
    looped.set(original);
    for (let index = 0; index < crossfadeLength; index++) {
      const progress = index / crossfadeLength;
      looped[crossfadeStart + index] =
        original[crossfadeStart + index] * fadeInLevel(1 - progress) + original[index] * fadeInLevel(progress);
    }
  }
  return loop;
}

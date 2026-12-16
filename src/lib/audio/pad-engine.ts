import { assetUrl, type Pad } from "@/lib/pads";
import { enablePlaybackAudioSession } from "./audio-session";
import { LoopVoice } from "./loop-voice";

export type VoicePhase = "fading-in" | "playing" | "fading-out";

export type VoiceState = {
  padId: string;
  phase: VoicePhase;
  fadeSeconds: number;
  phaseStartedAt: number;
};

export type EngineSnapshot = {
  loadingPadId: string | null;
  voices: VoiceState[];
  suspended: boolean;
};

type Graph = {
  context: AudioContext;
  input: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  master: GainNode;
  analysers: AnalyserNode[];
};

type ActiveVoice = {
  state: VoiceState;
  voice: LoopVoice;
};

const SILENCE_URL = assetUrl("silence.m4a");
const LOWPASS_MIN_HZ = 350;
const LOWPASS_MAX_HZ = 20000;
const HIGHPASS_MIN_HZ = 20;
const HIGHPASS_MAX_HZ = 1200;
const PARAM_SMOOTHING_SECONDS = 0.03;
const METER_FFT_SIZE = 2048;
const STEREO = 2;

/**
 * Audio engine of the app: plays one pad at a time with fades, crossfades between pads, and
 * runs the master section (tone filter, volume and level metering).
 *
 * The audio context is created on the first play, because browsers only allow audio to start
 * from a user gesture.
 */
export class PadEngine {
  private graph: Graph | null = null;
  private voices: ActiveVoice[] = [];
  private loadingPadId: string | null = null;
  private loadRequest = 0;
  private fadeSeconds = 6;
  private volume = 1;
  private tone = 0;
  private listeners = new Set<() => void>();
  private snapshot: EngineSnapshot = { loadingPadId: null, voices: [], suspended: false };

  /**
   * Registers a listener called whenever the engine state changes.
   * @returns A function that removes the listener.
   */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /**
   * Current engine state. The same object is returned until the state changes.
   */
  getSnapshot = () => this.snapshot;

  /**
   * Handles a tap on a pad: starts it, stops it if it is the pad playing, or cancels it if it is
   * still loading.
   */
  async toggle(pad: Pad) {
    if (this.loadingPadId === pad.id) {
      this.cancelLoading();
      return;
    }
    const current = this.voices.find(({ state }) => state.phase !== "fading-out");
    if (current?.state.padId === pad.id) {
      this.stop();
      return;
    }
    await this.play(pad);
  }

  /**
   * Loads the pad audio and fades it in, fading out whatever was playing at the same time.
   * If another pad is requested while this one loads, this request is dropped.
   */
  async play(pad: Pad) {
    const { context, input } = this.ensureGraph();
    void context.resume();

    const request = ++this.loadRequest;
    this.loadingPadId = pad.id;
    this.emit();

    let buffer: AudioBuffer;
    try {
      buffer = this.findBuffer(pad.id) ?? (await loadBuffer(context, assetUrl(pad.url)));
    } finally {
      if (request === this.loadRequest) {
        this.loadingPadId = null;
        this.emit();
      }
    }
    if (request !== this.loadRequest) return;

    this.fadeOutVoices();
    const voice = new LoopVoice(context, buffer, input, this.fadeSeconds);
    voice.start(this.fadeSeconds);
    const active: ActiveVoice = {
      voice,
      state: { padId: pad.id, phase: "fading-in", fadeSeconds: this.fadeSeconds, phaseStartedAt: performance.now() },
    };
    this.voices.push(active);
    window.setTimeout(() => {
      if (active.state.phase !== "fading-in") return;
      active.state = { ...active.state, phase: "playing" };
      this.emit();
    }, this.fadeSeconds * 1000);
    this.emit();
  }

  /**
   * Fades out the pad that is playing and cancels any pad still loading.
   */
  stop() {
    this.cancelLoading();
    this.fadeOutVoices();
    this.emit();
  }

  /**
   * Sets the time used for fade in, fade out and the loop crossfade. The loop crossfade of a pad
   * already playing keeps the time it started with.
   */
  setFadeSeconds(seconds: number) {
    this.fadeSeconds = seconds;
  }

  /**
   * Sets the master volume as a linear gain (1 is the original level).
   */
  setVolume(gain: number) {
    this.volume = gain;
    if (!this.graph) return;
    this.graph.master.gain.setTargetAtTime(gain, this.graph.context.currentTime, PARAM_SMOOTHING_SECONDS);
  }

  /**
   * Sets the tone filter: -1 is the darkest, 0 leaves the sound untouched and 1 is the brightest.
   */
  setTone(tone: number) {
    this.tone = tone;
    if (!this.graph) return;
    const now = this.graph.context.currentTime;
    this.graph.lowpass.frequency.setTargetAtTime(lowpassFrequency(tone), now, PARAM_SMOOTHING_SECONDS);
    this.graph.input.frequency.setTargetAtTime(highpassFrequency(tone), now, PARAM_SMOOTHING_SECONDS);
  }

  /**
   * Resumes audio that the system paused, such as after a phone call on iOS.
   */
  resume() {
    if (this.graph && this.graph.context.state !== "running") void this.graph.context.resume();
  }

  /**
   * Analysers of the left and right master channels, or null before the first play.
   */
  getAnalysers = (): AnalyserNode[] | null => this.graph?.analysers ?? null;

  private ensureGraph(): Graph {
    if (this.graph) return this.graph;

    enablePlaybackAudioSession(SILENCE_URL);
    const context = new AudioContext({ latencyHint: "playback" });

    const input = new BiquadFilterNode(context, { type: "highpass", frequency: highpassFrequency(this.tone) });
    const lowpass = new BiquadFilterNode(context, { type: "lowpass", frequency: lowpassFrequency(this.tone) });
    const master = new GainNode(context, {
      gain: this.volume,
      channelCount: STEREO,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
    });
    const splitter = new ChannelSplitterNode(context, { numberOfOutputs: STEREO });
    const analysers = Array.from({ length: STEREO }, (_, channel) => {
      const analyser = new AnalyserNode(context, { fftSize: METER_FFT_SIZE });
      splitter.connect(analyser, channel);
      return analyser;
    });

    input.connect(lowpass).connect(master).connect(context.destination);
    master.connect(splitter);
    context.onstatechange = () => this.emit();

    this.graph = { context, input, lowpass, master, analysers };
    return this.graph;
  }

  private findBuffer(padId: string): AudioBuffer | undefined {
    return this.voices.find(({ state }) => state.padId === padId)?.voice.buffer;
  }

  private cancelLoading() {
    this.loadRequest++;
    this.loadingPadId = null;
    this.emit();
  }

  private fadeOutVoices() {
    for (const active of this.voices) {
      if (active.state.phase === "fading-out") continue;
      active.state = { ...active.state, phase: "fading-out", fadeSeconds: this.fadeSeconds, phaseStartedAt: performance.now() };
      active.voice.fadeOut(this.fadeSeconds, () => {
        this.voices = this.voices.filter((candidate) => candidate !== active);
        this.emit();
      });
    }
  }

  private emit() {
    this.snapshot = {
      loadingPadId: this.loadingPadId,
      voices: this.voices.map(({ state }) => state),
      suspended: this.graph !== null && this.graph.context.state !== "running",
    };
    this.listeners.forEach((listener) => listener());
  }
}

async function loadBuffer(context: AudioContext, url: string): Promise<AudioBuffer> {
  const cached = "caches" in window ? await caches.match(url) : undefined;
  const response = cached ?? (await fetch(url));
  if (!response.ok) throw new Error(`Could not load the pad (HTTP ${response.status}).`);
  return context.decodeAudioData(await response.arrayBuffer());
}

function lowpassFrequency(tone: number): number {
  return tone < 0 ? LOWPASS_MAX_HZ * (LOWPASS_MIN_HZ / LOWPASS_MAX_HZ) ** -tone : LOWPASS_MAX_HZ;
}

function highpassFrequency(tone: number): number {
  return tone > 0 ? HIGHPASS_MIN_HZ * (HIGHPASS_MAX_HZ / HIGHPASS_MIN_HZ) ** tone : HIGHPASS_MIN_HZ;
}

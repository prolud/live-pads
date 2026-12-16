"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Orientation = "vertical" | "horizontal";

type LevelMeterProps = {
  getAnalysers: () => AnalyserNode[] | null;
  orientation: Orientation;
  className?: string;
};

const MIN_DB = -48;
const MID_DB = -18;
const HIGH_DB = -6;
const FALL_DB_PER_SECOND = 26;
const PEAK_HOLD_MS = 1500;
const CLIP_HOLD_MS = 2500;
const CLIP_LEVEL = 0.999;
const SEGMENT_GAP_PX = 2;
const SEGMENT_SIZE_PX = 5;
const CHANNEL_GAP_PX = 3;
const CHANNELS = 2;
const UNLIT_ALPHA = 0.13;

export const METER_SCALE_DB = [0, -6, -12, -18, -24, -36, -48];

type ChannelState = {
  level: number;
  peak: number;
  peakTime: number;
};

/**
 * Position of a level on the meter scale, from 0 (bottom, -48 dB) to 1 (top, 0 dB).
 */
export function meterPosition(db: number): number {
  return Math.min(1, Math.max(0, (db - MIN_DB) / -MIN_DB));
}

/**
 * Stereo peak meter with segmented LEDs, peak hold and clip indicators, like a DAW master meter.
 */
export function LevelMeter({ getAnalysers, orientation, className }: LevelMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const drawing = canvas?.getContext("2d");
    if (!canvas || !drawing) return;

    const styles = getComputedStyle(canvas);
    const colors = {
      low: styles.getPropertyValue("--meter-low"),
      mid: styles.getPropertyValue("--meter-mid"),
      high: styles.getPropertyValue("--meter-high"),
    };
    const channels: ChannelState[] = Array.from({ length: CHANNELS }, () => ({ level: -Infinity, peak: -Infinity, peakTime: 0 }));
    let samples: Float32Array<ArrayBuffer> | null = null;
    let lastFrame = performance.now();
    let clipUntil = 0;
    let frame = 0;

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const render = (now: number) => {
      const elapsed = (now - lastFrame) / 1000;
      lastFrame = now;
      const analysers = getAnalysers();

      channels.forEach((channel, index) => {
        let peakSample = 0;
        const analyser = analysers?.[index];
        if (analyser) {
          if (samples?.length !== analyser.fftSize) samples = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(samples);
          for (const sample of samples) peakSample = Math.max(peakSample, Math.abs(sample));
        }
        if (peakSample >= CLIP_LEVEL) clipUntil = now + CLIP_HOLD_MS;

        const db = peakSample > 0 ? 20 * Math.log10(peakSample) : -Infinity;
        channel.level = Math.max(db, channel.level - FALL_DB_PER_SECOND * elapsed);
        if (channel.level >= channel.peak || now - channel.peakTime > PEAK_HOLD_MS) {
          channel.peak = channel.level;
          channel.peakTime = now;
        }
      });

      setClipped(now < clipUntil);
      drawMeter(drawing, canvas, orientation, channels, colors);
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [getAnalysers, orientation]);

  return (
    <div className={cn("flex gap-1.5", orientation === "vertical" ? "flex-col items-center" : "flex-row items-center", className)}>
      <span
        aria-label={clipped ? "Clipping" : undefined}
        className={cn(
          "shrink-0 rounded-sm transition-colors",
          orientation === "vertical" ? "h-1.5 w-full" : "h-full w-1.5",
          clipped ? "bg-meter-high shadow-[0_0_8px_var(--meter-high)]" : "bg-white/10",
        )}
      />
      <div className="relative min-h-0 min-w-0 flex-1 self-stretch">
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
      </div>
    </div>
  );
}

function drawMeter(
  drawing: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  orientation: Orientation,
  channels: ChannelState[],
  colors: { low: string; mid: string; high: string },
) {
  const ratio = window.devicePixelRatio || 1;
  const vertical = orientation === "vertical";
  const length = vertical ? canvas.height : canvas.width;
  const thickness = vertical ? canvas.width : canvas.height;
  const gap = SEGMENT_GAP_PX * ratio;
  const segmentCount = Math.max(8, Math.floor((length + gap) / ((SEGMENT_SIZE_PX + SEGMENT_GAP_PX) * ratio)));
  const segmentSize = (length - gap * (segmentCount - 1)) / segmentCount;
  const channelGap = CHANNEL_GAP_PX * ratio;
  const channelSize = (thickness - channelGap * (CHANNELS - 1)) / CHANNELS;

  drawing.clearRect(0, 0, canvas.width, canvas.height);
  channels.forEach((channel, channelIndex) => {
    const across = channelIndex * (channelSize + channelGap);
    const litCount = Math.round(meterPosition(channel.level) * segmentCount);
    const peakIndex = Math.round(meterPosition(channel.peak) * segmentCount) - 1;

    for (let segment = 0; segment < segmentCount; segment++) {
      const segmentDb = MIN_DB + ((segment + 1) / segmentCount) * -MIN_DB;
      drawing.fillStyle = segmentDb > HIGH_DB ? colors.high : segmentDb > MID_DB ? colors.mid : colors.low;
      drawing.globalAlpha = segment < litCount || segment === peakIndex ? 1 : UNLIT_ALPHA;
      const along = segment * (segmentSize + gap);
      if (vertical) drawing.fillRect(across, length - along - segmentSize, channelSize, segmentSize);
      else drawing.fillRect(along, across, segmentSize, channelSize);
    }
  });
  drawing.globalAlpha = 1;
}

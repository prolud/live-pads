"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { Knob } from "./knob";
import { LevelMeter, METER_SCALE_DB, meterPosition } from "./level-meter";

const FADE_MIN_SECONDS = 3;
const FADE_MAX_SECONDS = 15;
const FADE_STEP_SECONDS = 0.5;
const TONE_STEP = 0.05;
const VOLUME_STEP = 0.01;
const DESKTOP_QUERY = "(min-width: 1024px)";

type MixerPanelProps = {
  fadeSeconds: number;
  onFadeSecondsChange: (seconds: number) => void;
  tone: number;
  onToneChange: (tone: number) => void;
  volume: number;
  onVolumeChange: (volume: number) => void;
  getAnalysers: () => AnalyserNode[] | null;
};

/**
 * Converts the volume fader position (0 to 1) to a linear gain, using a curve that feels even
 * to the ear across the whole fader travel.
 */
export function faderToGain(position: number): number {
  return position ** 2;
}

/**
 * Master section: fade time, tone filter, master volume and the stereo level meter.
 * It is a vertical channel strip on desktop and a compact horizontal panel on smaller screens.
 */
export function MixerPanel(props: MixerPanelProps) {
  const desktop = useSyncExternalStore(subscribeToDesktopQuery, isDesktop, () => false);
  return desktop ? <ChannelStrip {...props} /> : <CompactMixer {...props} />;
}

function ChannelStrip({ fadeSeconds, onFadeSecondsChange, tone, onToneChange, volume, onVolumeChange, getAnalysers }: MixerPanelProps) {
  return (
    <aside className="panel flex w-72 shrink-0 flex-col gap-6 rounded-2xl p-5">
      <Section label="Fade" readout={formatSeconds(fadeSeconds)}>
        <FadeSlider value={fadeSeconds} onChange={onFadeSecondsChange} />
        <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground">
          <span>{FADE_MIN_SECONDS}s</span>
          <span>{FADE_MAX_SECONDS}s</span>
        </div>
      </Section>

      <Section label="Tone" readout={formatTone(tone)}>
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Dark</span>
          <ToneKnob value={tone} onChange={onToneChange} size={88} />
          <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Bright</span>
        </div>
      </Section>

      <Section label="Master" readout={formatGain(faderToGain(volume))} className="min-h-0 flex-1">
        <div className="flex h-full min-h-48 gap-3 pt-1">
          <div className="well flex flex-1 justify-center gap-3 rounded-xl p-3">
            <MeterScale />
            <LevelMeter getAnalysers={getAnalysers} orientation="vertical" className="w-10" />
          </div>
          <div className="well flex w-14 justify-center rounded-xl py-3">
            <VolumeSlider value={volume} onChange={onVolumeChange} orientation="vertical" />
          </div>
        </div>
      </Section>
    </aside>
  );
}

function CompactMixer({ fadeSeconds, onFadeSecondsChange, tone, onToneChange, volume, onVolumeChange, getAnalysers }: MixerPanelProps) {
  return (
    <section className="panel grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-2xl p-3 sm:p-4">
      <div className="row-span-3 flex flex-col items-center gap-1">
        <ToneKnob value={tone} onChange={onToneChange} size={64} />
        <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">Tone</span>
        <span className="font-mono text-[10px] text-foreground/80 tabular-nums">{formatTone(tone)}</span>
      </div>
      <CompactRow label="Fade" readout={formatSeconds(fadeSeconds)}>
        <FadeSlider value={fadeSeconds} onChange={onFadeSecondsChange} />
      </CompactRow>
      <CompactRow label="Vol" readout={formatGain(faderToGain(volume))}>
        <VolumeSlider value={volume} onChange={onVolumeChange} orientation="horizontal" />
      </CompactRow>
      <CompactRow label="Out">
        <LevelMeter getAnalysers={getAnalysers} orientation="horizontal" className="well h-4 rounded-md p-0.5" />
      </CompactRow>
    </section>
  );
}

function Section({ label, readout, className, children }: { label: string; readout: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col", className)}>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">{label}</span>
        <span className="font-mono text-sm text-foreground tabular-nums">{readout}</span>
      </div>
      {children}
    </div>
  );
}

function CompactRow({ label, readout, children }: { label: string; readout?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_3.75rem] items-center gap-3">
      <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">{label}</span>
      {children}
      <span className="text-right font-mono text-xs text-foreground/90 tabular-nums">{readout}</span>
    </div>
  );
}

function FadeSlider({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Slider
      aria-label="Fade time"
      min={FADE_MIN_SECONDS}
      max={FADE_MAX_SECONDS}
      step={FADE_STEP_SECONDS}
      value={[value]}
      onValueChange={(next) => onChange(firstValue(next))}
      className="py-2 [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-track]]:h-1.5"
    />
  );
}

function VolumeSlider({ value, onChange, orientation }: { value: number; onChange: (value: number) => void; orientation: "vertical" | "horizontal" }) {
  return (
    <Slider
      aria-label="Master volume"
      orientation={orientation}
      min={0}
      max={1}
      step={VOLUME_STEP}
      value={[value]}
      onValueChange={(next) => onChange(firstValue(next))}
      className={cn(
        "[&_[data-slot=slider-range]]:bg-foreground/50 [&_[data-slot=slider-thumb]]:rounded-[4px] [&_[data-slot=slider-thumb]]:border-white/30 [&_[data-slot=slider-thumb]]:bg-[linear-gradient(#d9dbe4,#9a9cab)]",
        orientation === "vertical"
          ? "[&_[data-slot=slider-thumb]]:h-4 [&_[data-slot=slider-thumb]]:w-9 [&_[data-slot=slider-track]]:w-1.5"
          : "py-2 [&_[data-slot=slider-thumb]]:h-5 [&_[data-slot=slider-thumb]]:w-3 [&_[data-slot=slider-track]]:h-1.5",
      )}
    />
  );
}

function ToneKnob({ value, onChange, size }: { value: number; onChange: (value: number) => void; size: number }) {
  return (
    <Knob
      label="Tone"
      value={value}
      min={-1}
      max={1}
      defaultValue={0}
      step={TONE_STEP}
      valueText={formatTone(value)}
      onChange={onChange}
      size={size}
    />
  );
}

function MeterScale() {
  return (
    <div className="relative w-6 font-mono text-[9px] text-muted-foreground tabular-nums">
      {METER_SCALE_DB.map((db) => (
        <span
          key={db}
          className="absolute right-0 -translate-y-1/2"
          style={{ top: `calc(0.75rem + (100% - 0.75rem) * ${1 - meterPosition(db)})` }}
        >
          {db}
        </span>
      ))}
    </div>
  );
}

function firstValue(value: number | readonly number[]): number {
  return typeof value === "number" ? value : value[0];
}

function formatSeconds(seconds: number): string {
  return `${seconds.toFixed(1)} s`;
}

function formatTone(tone: number): string {
  if (Math.abs(tone) < TONE_STEP / 2) return "Flat";
  return `${tone < 0 ? "Dark" : "Bright"} ${Math.round(Math.abs(tone) * 100)}%`;
}

function formatGain(gain: number): string {
  if (gain <= 0) return "-∞ dB";
  const db = 20 * Math.log10(gain);
  return `${db > -0.05 ? "0.0" : db.toFixed(1)} dB`;
}

function subscribeToDesktopQuery(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isDesktop() {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

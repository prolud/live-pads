"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

type KnobProps = {
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  step: number;
  label: string;
  valueText: string;
  onChange: (value: number) => void;
  size?: number;
  className?: string;
};

const START_ANGLE = -135;
const END_ANGLE = 135;
const DRAG_PIXELS_FOR_FULL_RANGE = 180;
const DOUBLE_TAP_MS = 300;
const CENTER = 50;
const RADIUS = 38;
const COORDINATE_PRECISION = 1000;

/**
 * Rotary control in the style of a mixing console. Drag up or right to increase, down or left to
 * decrease; double-tap resets it to the default value. The arc is drawn from the default value,
 * so a centered default shows a bipolar control.
 */
export function Knob({ value, min, max, defaultValue, step, label, valueText, onChange, size = 72, className }: KnobProps) {
  const drag = useRef<{ x: number; y: number; value: number } | null>(null);
  const lastTap = useRef(0);

  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const angleOf = (current: number) => START_ANGLE + ((current - min) / (max - min)) * (END_ANGLE - START_ANGLE);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const now = event.timeStamp;
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      onChange(defaultValue);
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, value };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const distance = drag.current.y - event.clientY + (event.clientX - drag.current.x);
    onChange(clamp(drag.current.value + (distance / DRAG_PIXELS_FOR_FULL_RANGE) * (max - min)));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const changes: Record<string, number> = {
      ArrowUp: value + step,
      ArrowRight: value + step,
      ArrowDown: value - step,
      ArrowLeft: value - step,
      Home: min,
      End: max,
    };
    if (!(event.key in changes)) return;
    event.preventDefault();
    onChange(clamp(changes[event.key]));
  };

  const valueAngle = angleOf(value);
  const originAngle = angleOf(defaultValue);

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      className={cn("relative shrink-0 touch-none rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring", className)}
      style={{ width: size, height: size }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={handleKeyDown}
    >
      <svg viewBox="0 0 100 100" className="size-full overflow-visible">
        <path d={arcPath(START_ANGLE, END_ANGLE)} className="fill-none stroke-white/10" strokeWidth={6} strokeLinecap="round" />
        {valueAngle !== originAngle && (
          <path
            d={arcPath(Math.min(originAngle, valueAngle), Math.max(originAngle, valueAngle))}
            className="fill-none stroke-signal"
            strokeWidth={6}
            strokeLinecap="round"
          />
        )}
        <circle cx={CENTER} cy={CENTER} r={29} className="fill-[#3a3c49] stroke-white/10" strokeWidth={1} />
        <circle cx={CENTER} cy={CENTER} r={24} className="fill-[#30313d]" />
        <line
          x1={CENTER}
          y1={CENTER - 10}
          x2={CENTER}
          y2={CENTER - 24}
          className="stroke-foreground"
          strokeWidth={3.5}
          strokeLinecap="round"
          transform={`rotate(${valueAngle} ${CENTER} ${CENTER})`}
        />
      </svg>
    </div>
  );
}

function pointAt(angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return { x: roundCoordinate(CENTER + RADIUS * Math.cos(radians)), y: roundCoordinate(CENTER + RADIUS * Math.sin(radians)) };
}

function roundCoordinate(value: number) {
  return Math.round(value * COORDINATE_PRECISION) / COORDINATE_PRECISION;
}

function arcPath(fromAngle: number, toAngle: number) {
  const from = pointAt(fromAngle);
  const to = pointAt(toAngle);
  const largeArc = toAngle - fromAngle > 180 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${to.x} ${to.y}`;
}

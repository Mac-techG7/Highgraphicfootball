import React, { useRef, useState } from 'react';
import { InputController } from '../controls/inputController';

interface TouchControlsProps {
  input: InputController;
  hasBall: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ input, hasBall }) => {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 2 ? (Math.cos(ang) * clamped) / maxR : 0;
    const ny = dist > 2 ? (Math.sin(ang) * clamped) / maxR : 0;
    setKnob({ x: nx * maxR, y: ny * maxR });
    input.setTouchMove(nx, -ny);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    activePointer.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (activePointer.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (activePointer.current !== e.pointerId) return;
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    input.setTouchMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-5 pb-5">
      {/* Virtual Joystick */}
      <div
        ref={padRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="pointer-events-auto relative flex h-32 w-32 touch-none items-center justify-center rounded-full border border-white/25 bg-black/35"
      >
        <div
          className="h-12 w-12 rounded-full border border-white/50 bg-white/25 transition-transform duration-75"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Contextual Action Cluster matching MOBILE_CONTROLS.md */}
      <div className="pointer-events-auto grid grid-cols-3 gap-2.5">
        <button
          onPointerDown={() => input.setTouchHeld('sprint', true)}
          onPointerUp={() => input.setTouchHeld('sprint', false)}
          onPointerLeave={() => input.setTouchHeld('sprint', false)}
          className="h-13 w-16 rounded-xl border border-amber-400/50 bg-amber-500/25 font-display text-sm font-semibold tracking-wide text-amber-100 active:scale-95"
        >
          SPRINT
        </button>
        <button
          onPointerDown={() => input.pressTouchButton(hasBall ? 'loft' : 'switch')}
          onPointerUp={() => hasBall && input.releaseTouchButton('loft')}
          className="h-13 w-16 rounded-xl border border-sky-400/50 bg-sky-500/25 font-display text-sm font-semibold tracking-wide text-sky-100 active:scale-95"
        >
          {hasBall ? 'LOFT' : 'SWITCH'}
        </button>
        <button
          onPointerDown={() => input.pressTouchButton(hasBall ? 'through' : 'slide')}
          className="h-13 w-16 rounded-xl border border-white/35 bg-white/15 font-display text-sm font-semibold tracking-wide text-white active:scale-95"
        >
          {hasBall ? 'THROUGH' : 'SLIDE'}
        </button>

        <button
          onPointerDown={() => (hasBall ? input.pressTouchButton('skill') : input.setTouchHeld('pressure', true))}
          onPointerUp={() => !hasBall && input.setTouchHeld('pressure', false)}
          onPointerLeave={() => !hasBall && input.setTouchHeld('pressure', false)}
          className="h-13 w-16 rounded-xl border border-white/35 bg-white/15 font-display text-sm font-semibold tracking-wide text-white active:scale-95"
        >
          {hasBall ? 'SKILL' : 'PRESS'}
        </button>
        <button
          onPointerDown={() => input.pressTouchButton(hasBall ? 'pass' : 'tackle')}
          className="h-14 w-16 rounded-xl border border-emerald-400/60 bg-emerald-500/35 font-display text-base font-bold tracking-wide text-emerald-50 active:scale-95"
        >
          {hasBall ? 'PASS' : 'TACKLE'}
        </button>
        <button
          onPointerDown={() => input.pressTouchButton(hasBall ? 'shoot' : 'tackle')}
          onPointerUp={() => hasBall && input.releaseTouchButton('shoot')}
          className="h-14 w-16 rounded-xl border border-rose-400/70 bg-rose-600/45 font-display text-base font-bold tracking-wide text-rose-50 active:scale-95"
        >
          {hasBall ? 'SHOOT' : 'WIN'}
        </button>
      </div>
    </div>
  );
};

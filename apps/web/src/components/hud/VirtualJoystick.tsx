import { useRef, useState } from 'react';
import { clampJoystickVector } from '../../world/movementMath';

interface VirtualJoystickProps {
  onChange: (vec: { x: number; y: number }) => void;
}

const MAX_RADIUS = 30;

export function VirtualJoystick({ onChange }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const vec = clampJoystickVector(dx, dy, MAX_RADIUS);
    setKnob({ x: vec.x * MAX_RADIUS, y: vec.y * MAX_RADIUS });
    onChange(vec);
  };

  const reset = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="이동 조이스틱"
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        updateFromClient(e.clientX, e.clientY);
      }}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={() => reset()}
      className={`relative flex h-20 w-20 touch-none select-none items-center justify-center rounded-full border shadow-xl backdrop-blur-md transition ${
        active
          ? 'border-rose-300/80 bg-slate-900/75'
          : 'border-white/25 bg-slate-950/45'
      }`}
    >
      <div className="pointer-events-none h-10 w-10 rounded-full border border-white/15" />
      <div
        className="pointer-events-none absolute h-9 w-9 rounded-full border border-white/80 bg-gradient-to-br from-rose-300 to-rose-400 shadow-md"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`
        }}
      />
    </div>
  );
}

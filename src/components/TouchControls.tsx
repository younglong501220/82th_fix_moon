import React, { useEffect, useRef, useState } from 'react';

interface TouchControlsProps {
  visible: boolean;
  onJoystick: (x: number, z: number) => void;
  onInteract: () => void;
  onCraftDown: () => void;
  onCraftUp: () => void;
  onHelpHold: (holding: boolean) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  onJoystick,
  onInteract,
  onCraftDown,
  onCraftUp,
  onHelpHold,
}) => {
  const [isTouch, setIsTouch] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activeIdRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setIsTouch(mq.matches || 'ontouchstart' in window);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  if (!visible || !isTouch) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = 36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const ox = dx * scale;
    const oy = dy * scale;
    setKnobOffset({ x: ox, y: oy });
    onJoystick(ox / maxR, oy / maxR);
  };

  const resetStick = () => {
    activeIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  return (
    <div className="fixed inset-x-0 bottom-4 z-20 flex items-end justify-between px-5 pointer-events-none">
      {/* Left joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          activeIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeIdRef.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative h-24 w-24 rounded-full border border-[#e3edf0]/25 bg-[#0a1414]/65 touch-none flex items-center justify-center"
      >
        <div
          className="h-10 w-10 rounded-full border border-[#f0d8a8]/55 bg-[#243632]/85 transition-transform duration-75"
          style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
        />
      </div>

      {/* Right action buttons */}
      <div className="pointer-events-auto flex items-end gap-3 touch-none">
        <button
          type="button"
          onPointerDown={() => onHelpHold(true)}
          onPointerUp={() => onHelpHold(false)}
          onPointerCancel={() => onHelpHold(false)}
          className="h-12 w-12 rounded-full border border-[#e3edf0]/28 bg-[#10201f]/80 text-[11px] text-[#dbe8ea] tracking-wider"
        >
          幫忙
        </button>
        <button
          type="button"
          onClick={onInteract}
          className="h-12 w-12 rounded-full border border-[#e3edf0]/28 bg-[#10201f]/80 text-[11px] text-[#dbe8ea] tracking-wider"
        >
          互動
        </button>
        <button
          type="button"
          onPointerDown={onCraftDown}
          onPointerUp={onCraftUp}
          onPointerCancel={onCraftUp}
          className="h-16 w-16 rounded-full border border-[#f0d8a8]/55 bg-[#233632]/90 text-xs text-[#faf0d4] tracking-wider"
        >
          存思
        </button>
      </div>
    </div>
  );
};

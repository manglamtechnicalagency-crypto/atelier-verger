'use client';

import { useEffect, useRef, useState } from 'react';
import { useSceneBridge, type CursorState } from '@/lib/scene-bridge';

function getCursorLabel(cursorState: CursorState): string | null {
  switch (cursorState) {
    case 'hover-jar':
      return 'DRAG / EXPLORE';
    case 'drag':
      return 'ROTATING';
    case 'explore':
      return 'VIEW JAR';
    default:
      return null;
  }
}

export function FloatingCursor() {
  const cursorState = useSceneBridge((s) => s.cursorState);
  const isTouch = useSceneBridge((s) => s.viewport.isTouch);
  const [finePointer, setFinePointer] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);

  const cursorRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef({ x: -120, y: -120 });
  const currentRef = useRef({ x: -120, y: -120 });

  useEffect(() => {
    const mql = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => {
      setFinePointer(mql.matches && !useSceneBridge.getState().viewport.isTouch);
    };
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, [isTouch]);

  useEffect(() => {
    if (!finePointer || isTouch || cursorState === 'default') return;

    let rafId = 0;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      targetRef.current.x = event.clientX;
      targetRef.current.y = event.clientY;
      setHasMoved(true);
    };

    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      const blend = useSceneBridge.getState().reducedMotion ? 1 : .24;
      cur.x += (tgt.x - cur.x) * blend;
      cur.y += (tgt.y - cur.y) * blend;

      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px, 0) translate(-50%, -135%)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.cancelAnimationFrame(rafId);
    };
  }, [finePointer, isTouch, cursorState]);

  if (!finePointer || isTouch) {
    return null;
  }

  const label = getCursorLabel(cursorState);
  const isActive = hasMoved && label !== null;

  return (
    <div
      ref={cursorRef}
      data-floating-cursor
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-50 hidden [@media(hover:hover)_and_(pointer:fine)]:flex items-center justify-center transition-opacity duration-150 ${
        isActive ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {label ? (
        <span className="rounded-full border border-ink/20 bg-cream px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-ink shadow-none">
          {label}
        </span>
      ) : (
        <span className="h-2 w-2 rounded-full bg-ink/40" />
      )}
    </div>
  );
}

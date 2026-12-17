'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { Rig } from './controller';
import { nearestProject, nextIndex, prevIndex, settle, shortestTo, turnTo } from './rig';

export type CarouselMode = 'pending' | '3d' | 'static';

/** radians of turn per wheel pixel: one mouse-wheel notch (100 px) is about half a step */
const WHEEL = 0.0026;
const WHEEL_IDLE = 160; // ms without wheel events before settling

/** Turning input for the carousel: drag/keyboard are methods here, wheel is a window listener. */
export function useCarouselTurns({
  rig,
  mode,
  stageRef,
  currentRef,
  show,
  closeCard,
}: {
  rig: Rig;
  mode: CarouselMode;
  stageRef: RefObject<HTMLDivElement | null>;
  currentRef: { current: number };
  show: (index: number) => void;
  closeCard: () => void;
}) {
  const wheel = useRef({ active: false, from: 0, dir: 0, timer: 0 });

  const goTo = useCallback(
    (index: number) => {
      if (rig.introSpin) return;
      rig.target = shortestTo(rig.target, index);
      rig.omega = 7;
      show(index);
      rig.invalidate();
    },
    [rig, show],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      if (rig.introSpin) return;
      const to = dir > 0 ? nextIndex(currentRef.current) : prevIndex(currentRef.current);
      rig.target = turnTo(rig.target, to, dir > 0 ? -1 : 1);
      rig.omega = 7;
      show(to);
      rig.invalidate();
    },
    [currentRef, rig, show],
  );

  // wheel and trackpad: turn while scrolling, settle when it stops
  useEffect(() => {
    if (mode !== '3d') return;
    const onWheel = (e: WheelEvent) => {
      if (rig.introSpin) return;
      if (e.ctrlKey) return; // pinch zoom
      const stage = stageRef.current;
      if (!stage) return;
      const overStage = e.target instanceof Node && stage.contains(e.target);
      const pageScrolls = document.documentElement.scrollHeight > window.innerHeight + 1;
      if (!overStage && pageScrolls) return;
      e.preventDefault();
      let dx = e.deltaX;
      let dy = e.deltaY;
      if (e.deltaMode === 1) {
        dx *= 16;
        dy *= 16;
      } else if (e.deltaMode === 2) {
        dx *= window.innerWidth;
        dy *= window.innerHeight;
      }
      // scrolling down, or fingers moving left, turns to the next project (clockwise)
      const px = Math.abs(dx) > Math.abs(dy) ? -dx : dy;
      const d = Math.max(-0.35, Math.min(0.35, -px * WHEEL));
      const w = wheel.current;
      if (!w.active) {
        w.active = true;
        w.from = currentRef.current;
        closeCard();
      }
      if (d !== 0) w.dir = Math.sign(d);
      rig.target += d;
      rig.omega = 11;
      const near = nearestProject(rig.target);
      if (near !== currentRef.current) show(near);
      rig.invalidate();
      window.clearTimeout(w.timer);
      w.timer = window.setTimeout(() => {
        w.active = false;
        const s = settle(rig.target, w.from, w.dir);
        rig.target = s.theta;
        rig.omega = 7;
        show(s.index);
        rig.invalidate();
      }, WHEEL_IDLE);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [closeCard, currentRef, mode, rig, show, stageRef]);

  // arrow keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (rig.introSpin) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else return;
      e.preventDefault();
      closeCard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeCard, rig, step]);

  return { goTo, step };
}

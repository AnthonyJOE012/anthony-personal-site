'use client';

import {
  useCallback,
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { projectHref, projects, type Locale } from '../../data/projects';
import type { Rig } from './controller';
import { nearestProject, settle } from './rig';
import type { CarouselCards } from './useCarouselCards';
import type { CarouselMode } from './useCarouselTurns';

const HOLD_DELAY = 180; // ms a finger has to stay still before the front-half cards appear

type Drag = {
  id: number;
  x0: number;
  y0: number;
  theta0: number;
  from: number;
  moved: boolean;
  held: boolean;
  mouse: boolean;
  lastX: number;
  lastT: number;
  v: number;
};

/** Pointer/drag/hover handling for the carousel stage. */
export function useCarouselPointer({
  rig,
  mode,
  stageRef,
  currentRef,
  show,
  goTo,
  open,
  navigate,
  locale,
  cards,
}: {
  rig: Rig;
  mode: CarouselMode;
  stageRef: RefObject<HTMLDivElement | null>;
  currentRef: { current: number };
  show: (index: number) => void;
  goTo: (index: number) => void;
  open: (href: string) => void;
  navigate: boolean;
  locale: Locale;
  cards: CarouselCards;
}) {
  const {
    cardOpen,
    setHoldCards,
    cardRef,
    holdCardRefs,
    cardIndex,
    holdTimer,
    openCard,
    closeCard,
    closeSoon,
    keepCardOpen,
    clearHold,
    frontProjectIndices,
  } = cards;

  const pointer = useRef({ x: 0, y: 0, inside: false, mouse: false });
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  /** project rabbit under a viewport point, front-most first */
  const hitTest = useCallback(
    (clientX: number, clientY: number): number | null => {
      const stage = stageRef.current;
      if (!stage) return null;
      const box = stage.getBoundingClientRect();
      const x = clientX - box.left;
      const y = clientY - box.top;
      let best: number | null = null;
      let bestDepth = Infinity;
      for (let i = 0; i < projects.length; i++) {
        const r = rig.rect(i);
        if (!r) continue;
        const pad = (r.right - r.left) * 0.06;
        if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad && r.depth < bestDepth) {
          best = i;
          bestDepth = r.depth;
        }
      }
      return best;
    },
    [rig, stageRef],
  );

  const hoverAt = useCallback(
    (clientX: number, clientY: number, target: EventTarget | null) => {
      if (rig.introSpin) return;
      if (target instanceof Node && cardRef.current?.contains(target)) {
        keepCardOpen();
        return;
      }
      const hit = hitTest(clientX, clientY);
      if (hit !== null) openCard(hit);
      else if (cardIndex.current !== null) closeSoon();
      if (stageRef.current) stageRef.current.dataset.over = hit !== null ? 'rabbit' : '';
    },
    [cardIndex, cardRef, closeSoon, hitTest, keepCardOpen, openCard, rig, stageRef],
  );

  // the scene calls this after every frame: keep the card on its rabbit, re-check the hover
  useEffect(() => {
    rig.onFrame = () => {
      const stage = stageRef.current;
      if (stage) {
        // keep the cards inside the page margins (Figma mobile: 26 px each side)
        const box = stage.getBoundingClientRect();
        const vw = document.documentElement.clientWidth;
        const margin = vw < 900 ? (vw * 26) / 402 : (vw * 88) / 1920;
        const place = (card: HTMLAnchorElement | null, index: number | null) => {
          if (!card || index === null) return;
          const r = rig.rect(index);
          if (!r) return;
          const panel = card.firstElementChild instanceof HTMLElement ? card.firstElementChild : null;
          const width = panel?.offsetWidth ?? 0;
          // Figma: the card's bottom is 54 px (of its 225) below the rabbit's top
          const rise = ((panel?.offsetHeight ?? 0) * 171) / 225;
          const min = margin - box.left;
          const max = vw - margin - width - box.left;
          const x = Math.min(Math.max(r.cx, min), Math.max(min, max));
          card.style.transform = `translate3d(${x}px, ${r.top - rise}px, 0)`;
        };
        place(cardRef.current, cardIndex.current);
        for (const [index, card] of holdCardRefs.current.entries()) place(card, index);
      }
      const p = pointer.current;
      if (p.inside && p.mouse && !rig.dragging && (rig.velocity !== 0 || rig.swaying)) hoverAt(p.x, p.y, null);
    };
    return () => {
      rig.onFrame = null;
    };
  }, [cardIndex, cardRef, holdCardRefs, hoverAt, rig, stageRef]);

  // ---- pointer: drag to turn, hover or tap for cards ----
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (mode !== '3d' || e.button !== 0 || rig.introSpin) return;
    if (e.target instanceof Element && e.target.closest('.hc-card')) return;
    clearHold();
    drag.current = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      theta0: rig.target,
      from: currentRef.current,
      moved: false,
      held: false,
      mouse: e.pointerType === 'mouse',
      lastX: e.clientX,
      lastT: performance.now(),
      v: 0,
    };
    if (e.pointerType !== 'mouse') {
      const pointerId = e.pointerId;
      holdTimer.current = window.setTimeout(() => {
        const active = drag.current;
        if (!active || active.id !== pointerId || active.moved) return;
        const indices = frontProjectIndices();
        if (!indices.length) return;
        active.held = true;
        closeCard();
        setHoldCards(indices);
        rig.invalidate();
      }, HOLD_DELAY);
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointer.current = { x: e.clientX, y: e.clientY, inside: true, mouse: e.pointerType === 'mouse' };
    const d = drag.current;
    const stage = stageRef.current;
    if (d && e.pointerId === d.id && stage) {
      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;
      if (!d.moved) {
        const threshold = d.mouse ? 4 : 8;
        if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy)) {
          d.moved = true;
          clearHold();
          stage.setPointerCapture(e.pointerId);
          rig.dragging = true;
          stage.classList.add('is-dragging');
          closeCard();
        } else if (!d.mouse && Math.abs(dy) > threshold) {
          drag.current = null; // a vertical swipe scrolls the page
          clearHold();
          return;
        }
      }
      if (d.moved) {
        const width = stage.clientWidth || 1;
        // dragging across the whole carousel turns it half a round
        rig.target = d.theta0 + (dx / width) * Math.PI;
        const now = performance.now();
        const dt = (now - d.lastT) / 1000;
        if (dt > 0) d.v = 0.7 * (((e.clientX - d.lastX) / width) * Math.PI / dt) + 0.3 * d.v;
        d.lastX = e.clientX;
        d.lastT = now;
        const near = nearestProject(rig.target);
        if (near !== currentRef.current) show(near);
        rig.invalidate();
        return;
      }
    }
    if (e.pointerType === 'mouse' && mode === '3d') hoverAt(e.clientX, e.clientY, e.target);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    window.clearTimeout(holdTimer.current);
    clearHold();
    const held = d.held;
    drag.current = null;
    const stage = stageRef.current;
    if (d.moved) {
      rig.dragging = false;
      stage?.classList.remove('is-dragging');
      if (stage?.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
      const v = performance.now() - d.lastT > 90 ? 0 : d.v; // the hand stopped before letting go
      const fling = Math.max(-1.4, Math.min(1.4, v * 0.15));
      const projected = rig.target + fling;
      const s = settle(projected, d.from, Math.sign(projected - d.theta0));
      rig.target = s.theta;
      rig.omega = 7;
      show(s.index);
      rig.invalidate();
      suppressClick.current = d.mouse;
      return;
    }
    if (cancelled) return;
    if (held) {
      // A long press is a preview gesture: releasing it does not also count as a tap on a rabbit.
      suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 0);
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    if (d.mouse) {
      if (hit === null) return;
      // click a rabbit: bring it to the front; click the front one: open its project
      if (hit === currentRef.current) {
        if (navigate) open(projectHref(projects[hit], locale));
      } else {
        goTo(hit);
      }
    } else if (hit === null || (cardIndex.current === hit && cardOpen)) {
      closeCard();
    } else {
      openCard(hit);
    }
  };

  const onPointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointer.current.inside = false;
    if (stageRef.current) stageRef.current.dataset.over = '';
    // A touch pointer leaves when the finger lifts; only the mouse uses leave-to-close.
    if (e.pointerType === 'mouse' && !drag.current) closeSoon();
  };

  const onClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // close the card when tapping anywhere else on the page
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      if (e.target instanceof Node && stageRef.current?.contains(e.target)) return;
      closeCard();
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [closeCard, stageRef]);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => endDrag(e, false),
    onPointerCancel: (e: ReactPointerEvent<HTMLDivElement>) => endDrag(e, true),
    onPointerLeave,
    onClickCapture,
  };
}

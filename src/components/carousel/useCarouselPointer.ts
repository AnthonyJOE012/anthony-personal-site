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
import { nearestProject, nextIndex, prevIndex, settle, turnTo } from './rig';
import { TOUCH_SWIPE_COMMIT, TOUCH_SWIPE_FULL, touchSwipeIndex, touchSwipeSteps } from './swipe';
import { useCarouselBeacon } from './useCarouselBeacon';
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
    clearHold,
    frontProjectIndices,
  } = cards;

  const pointer = useRef({ x: 0, y: 0, inside: false, mouse: false });
  const drag = useRef<Drag | null>(null);
  const fastSwipeTarget = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const isBusy = useCallback(() => Boolean(drag.current), []);
  const { beaconRef, onBeaconClick, following, isFollowing, sync, endFollowing } = useCarouselBeacon({
    rig,
    mode,
    stageRef,
    currentRef,
    pointer,
    cards,
    isBusy,
  });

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

  // the scene calls this after every frame: position anchored cards and sync the small project card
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
        if (!isFollowing()) place(cardRef.current, cardIndex.current);
        for (const [index, card] of holdCardRefs.current.entries()) place(card, index);
      }
      const fastTo = fastSwipeTarget.current;
      if (fastTo !== null) {
        const near = nearestProject(rig.value);
        if (near !== currentRef.current) show(near);
        if (near === fastTo) fastSwipeTarget.current = null;
      }
      sync();
    };
    return () => {
      rig.onFrame = null;
    };
  }, [cardIndex, cardRef, holdCardRefs, isFollowing, rig, stageRef, sync]);

  // ---- pointer: drag to turn, hover or tap for cards ----
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (mode !== '3d' || e.button !== 0 || rig.introSpin) return;
    fastSwipeTarget.current = null;
    if (e.target instanceof Element && e.target.closest('.hc-card')) return;
    if (isFollowing()) {
      endFollowing();
      return;
    }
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
        if (d.mouse) {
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
        // Touch: medium/slow swipes preview one step; a fast flick previews up to four.
        const now = performance.now();
        const dt = now - d.lastT;
        if (dt > 0) d.v = (e.clientX - d.lastX) / dt;
        d.lastX = e.clientX;
        d.lastT = now;
        const dir: 1 | -1 = dx < 0 ? -1 : 1;
        const steps = touchSwipeSteps(dx, d.v);
        const to = steps
          ? touchSwipeIndex(d.from, dir, steps)
          : dir < 0
            ? nextIndex(d.from)
            : prevIndex(d.from);
        const end = turnTo(d.theta0, to, dir);
        rig.target = d.theta0 + (end - d.theta0) * Math.min(1, Math.abs(dx) / TOUCH_SWIPE_FULL);
        rig.omega = 7;
        if (steps > 1) {
          fastSwipeTarget.current = to;
          show(nearestProject(rig.value));
        } else {
          fastSwipeTarget.current = null;
          show(steps ? to : d.from);
        }
        rig.invalidate();
        return;
      }
    }
    sync();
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
      if (!d.mouse) {
        const dx = e.clientX - d.x0;
        const v = performance.now() - d.lastT > 90 ? 0 : d.v;
        const steps = touchSwipeSteps(dx, v);
        if (steps > 0) {
          const dir: 1 | -1 = dx < 0 ? -1 : 1;
          const to = touchSwipeIndex(d.from, dir, steps);
          rig.target = turnTo(d.theta0, to, dir);
          rig.omega = 7;
          if (steps > 1) {
            fastSwipeTarget.current = to;
            show(nearestProject(rig.value));
          } else {
            fastSwipeTarget.current = null;
            show(to);
          }
        } else {
          fastSwipeTarget.current = null;
          rig.target = d.theta0;
          rig.omega = 7;
          show(d.from);
        }
        rig.invalidate();
        suppressClick.current = false;
        return;
      }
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

  const onPointerLeave = () => {
    pointer.current.inside = false;
    sync();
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
    beaconRef,
    onBeaconClick,
    beaconFollowing: following,
  };
}

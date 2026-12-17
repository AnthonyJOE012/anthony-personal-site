'use client';
/*
  Home page carousel island: progress dots, the 3D carousel and the floating project card.

  Wheel, trackpad, mouse drag and finger drag turn it; when the hand lets go it settles on the
  nearest project rabbit (a small push already goes on to the next one). Arrow keys and the dots
  turn it too. Hovering a project rabbit lifts it and shows its card; on touch screens a tap shows
  the card and a tap on the card opens the project. A long press on a phone reveals the cards of
  the rabbits in the front half of the carousel. Without WebGL, or with reduced motion, the poster
  of the current project stands in for the 3D view.
*/
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { projectHref, projects, type Locale, type Project } from '../../data/projects';
import { ui } from '../../i18n/ui';
import { createRig } from './controller';
import { nearestProject, nextIndex, prevIndex, projectTheta, settle, shortestTo, turnTo, wrap } from './rig';
import './carousel.css';

const CarouselScene = lazy(() => import('./CarouselScene'));

/** radians of turn per wheel pixel: one mouse-wheel notch (100 px) is about half a step */
const WHEEL = 0.0026;
const WHEEL_IDLE = 160; // ms without wheel events before settling
const STORAGE_KEY = 'carousel:project';
const HOLD_DELAY = 180; // ms a finger has to stay still before the front-half cards appear
const INTRO_SPIN_MS = 1400; // fast start and a longer, slower settle

export interface HomeCarouselProps {
  locale?: Locale;
  modelUrl?: string;
  /** Pre-rendered matching views, p01.webp … p07.webp and mobile m01.webp … m07.webp. */
  posterBase?: string;
  onSceneReady?: () => void;
  /** each home arrival: after the 3D scene is ready, turn one full revolution */
  intro?: boolean;
  /** called from the same effect that starts the turn, so the text entrance shares its clock */
  onIntroStart?: () => void;
  /** false inside the Figma code layer: cards and rabbits do not navigate */
  navigate?: boolean;
  /** how to open a project page; the site passes Next.js navigation, the default is a full page load */
  onNavigate?: (href: string) => void;
  initial?: number;
  style?: CSSProperties;
}

// Let the real canvas create the only WebGL context. If the GPU, scene chunk,
// or both copies of an asset fail, the poster and the rest of the page survive.
class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function HomeCarousel({
  locale = 'en',
  modelUrl = '/models/carousel.glb',
  posterBase,
  onSceneReady,
  intro = false,
  onIntroStart,
  navigate = true,
  onNavigate,
  initial = 0,
  style,
}: HomeCarouselProps) {
  const open = useCallback(
    (href: string) => (onNavigate ? onNavigate(href) : window.location.assign(href)),
    [onNavigate],
  );
  const rig = useMemo(() => createRig(projectTheta[initial], projects.length), [initial]);
  const [current, setCurrent] = useState(initial);
  const [mode, setMode] = useState<'pending' | '3d' | 'static'>('pending');
  // Freeze the poster once the canvas takes over. Turning in 3D needs no more images.
  const [readyAt, setReadyAt] = useState<number | null>(null);
  const ready = readyAt !== null;
  const [shadows, setShadows] = useState(true);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardProject, setCardProject] = useState(0);
  const [holdCards, setHoldCards] = useState<number[]>([]);

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const holdCardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const currentRef = useRef(initial);
  const cardIndex = useRef<number | null>(null);
  const closeTimer = useRef<number>(0);
  const holdTimer = useRef(0);
  const introSpinStarted = useRef(false);
  const pointer = useRef({ x: 0, y: 0, inside: false, mouse: false });
  const drag = useRef<null | {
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
  }>(null);
  const wheel = useRef({ active: false, from: 0, dir: 0, timer: 0 });
  const suppressClick = useRef(false);

  // test hook: ?hc-debug exposes the rig to the browser console
  useEffect(() => {
    if (window.location.search.includes('hc-debug')) (window as unknown as { __hc: unknown }).__hc = { rig };
  }, [rig]);

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  // ---- choose 3D or poster, restore the last project after Back ----
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setMode(!reduced && !saveData && window.WebGL2RenderingContext ? '3d' : 'static');
    setShadows(!window.matchMedia('(max-width: 899px)').matches);
    let stored: number;
    try {
      const last = sessionStorage.getItem(STORAGE_KEY);
      if (last === null) return;
      stored = Number(last);
    } catch {
      return; // storage is disabled
    }
    if (Number.isInteger(stored) && stored >= 0 && stored < projects.length && stored !== initial) {
      rig.target = rig.value = projectTheta[stored];
      currentRef.current = stored;
      setCurrent(stored);
    }
  }, [rig, initial]);

  // Every home arrival: one full turn, on the same clock as the text entrance.
  useEffect(() => {
    if (!intro || introSpinStarted.current) return;
    if (mode === 'static') {
      introSpinStarted.current = true;
      onIntroStart?.();
      return;
    }
    if (mode !== '3d' || !ready) return;
    introSpinStarted.current = true;
    const from = rig.value;
    const to = from + Math.PI * 2;
    rig.target = to;
    rig.velocity = 0;
    rig.introSpin = { from, to, start: performance.now(), duration: INTRO_SPIN_MS };
    rig.invalidate();
    onIntroStart?.();
  }, [intro, mode, ready, rig, onIntroStart]);

  const show = useCallback(
    (index: number) => {
      currentRef.current = index;
      setCurrent(index);
      try {
        sessionStorage.setItem(STORAGE_KEY, String(index));
      } catch {
        /* private mode */
      }
    },
    [],
  );

  // ---- card ----
  const openCard = useCallback(
    (index: number) => {
      window.clearTimeout(closeTimer.current);
      if (cardIndex.current !== index) {
        cardIndex.current = index;
        setCardProject(index);
        rig.liftTarget.fill(0);
        rig.liftTarget[index] = 1;
        rig.invalidate();
      }
      setCardOpen(true);
    },
    [rig],
  );

  const closeCard = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    if (cardIndex.current === null) return;
    cardIndex.current = null;
    rig.liftTarget.fill(0);
    rig.invalidate();
    setCardOpen(false);
  }, [rig]);

  const closeSoon = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(closeCard, 140);
  }, [closeCard]);

  const clearHold = useCallback(() => {
    window.clearTimeout(holdTimer.current);
    setHoldCards((shown) => (shown.length ? [] : shown));
  }, []);

  /** The closer half of the turntable (4 of 7); the ones behind them keep their cards hidden. */
  const frontProjectIndices = useCallback(() => {
    const ranked = projects
      .map((_, index) => ({ index, angle: Math.abs(wrap(projectTheta[index] - rig.value)) }))
      .sort((a, b) => a.angle - b.angle);
    return ranked.slice(0, Math.ceil(ranked.length / 2)).map((item) => item.index);
  }, [rig]);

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
    [rig],
  );

  const hoverAt = useCallback(
    (clientX: number, clientY: number, target: EventTarget | null) => {
      if (rig.introSpin) return;
      if (target instanceof Node && cardRef.current?.contains(target)) {
        window.clearTimeout(closeTimer.current);
        return;
      }
      const hit = hitTest(clientX, clientY);
      if (hit !== null) openCard(hit);
      else if (cardIndex.current !== null) closeSoon();
      if (stageRef.current) stageRef.current.dataset.over = hit !== null ? 'rabbit' : '';
    },
    [hitTest, openCard, closeSoon],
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
  }, [rig, hoverAt]);

  // ---- turning ----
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
      rig.target = turnTo(rig.target, to, dir);
      rig.omega = 7;
      show(to);
      rig.invalidate();
    },
    [rig, show],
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
      // scrolling down, or fingers moving right, turns to the next project
      const px = Math.abs(dx) > Math.abs(dy) ? -dx : dy;
      const d = Math.max(-0.35, Math.min(0.35, px * WHEEL));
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
  }, [mode, rig, show, closeCard]);

  // arrow keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (rig.introSpin) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else return;
      e.preventDefault();
      closeCard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, closeCard]);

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

  // close the card when tapping anywhere else on the page
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      if (e.target instanceof Node && stageRef.current?.contains(e.target)) return;
      closeCard();
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [closeCard]);

  const project = projects[cardProject];
  const href = navigate ? projectHref(project, locale) : undefined;
  const posterNumber = projects[readyAt ?? current].num;
  const dotTitle = (p: Project) => (p.slug ? p.title[locale] : ui[locale].soon);

  return (
    <div className="hc" style={style}>
      <nav className="hc-dots" aria-label={ui[locale].projects}>
        {projects.map((p, i) => (
          <button
            key={p.num}
            type="button"
            className="hc-dot"
            aria-current={i === current ? 'true' : undefined}
            aria-label={`${p.num} ${dotTitle(p)}`}
            onClick={() => {
              closeCard();
              goTo(i);
            }}
          >
            <span className="hc-dot__label" aria-hidden="true">
              <span className="hc-dot__label-inner">{dotTitle(p)}</span>
            </span>
          </button>
        ))}
      </nav>

      <div
        ref={stageRef}
        className="hc-stage"
        data-mode={mode}
        data-ready={ready ? '' : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e, false)}
        onPointerCancel={(e) => endDrag(e, true)}
        onPointerLeave={onPointerLeave}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            suppressClick.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {posterBase && (
          <picture>
            <source media="(max-width: 899px)" srcSet={`${posterBase}m${posterNumber}.webp`} />
            <img
              className="hc-poster"
              src={`${posterBase}p${posterNumber}.webp`}
              alt=""
              fetchPriority="high"
              draggable={false}
            />
          </picture>
        )}
        {mode === '3d' && (
          <SceneBoundary onFailure={() => {
            setMode('static');
            setReadyAt(null);
            rig.introSpin = null;
            closeCard();
          }}>
            <Suspense fallback={null}>
              <CarouselScene
                className={`hc-canvas${ready ? ' is-ready' : ''}`}
                rig={rig}
                modelUrl={modelUrl}
                shadows={shadows}
                onReady={() => {
                  setReadyAt(currentRef.current);
                  onSceneReady?.();
                }}
              />
            </Suspense>
          </SceneBoundary>
        )}

        <a
          ref={cardRef}
          className={`hc-card${cardOpen ? ' is-open' : ''}`}
          href={href}
          aria-hidden={!cardOpen}
          tabIndex={-1}
          onPointerEnter={() => window.clearTimeout(closeTimer.current)}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') closeSoon();
          }}
          onClick={(e) => {
            if (!navigate || !href) {
              e.preventDefault();
              return;
            }
            // plain click: open in place (keeps the site's page transition); modified click: browser default
            if (onNavigate && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onNavigate(href);
            }
          }}
        >
          <span className="hc-card__panel">
            <span className="hc-card__thumb" />
            <span className="hc-card__title">{project.cardTitle[locale]}</span>
            <span className="hc-card__line">{project.line[locale]}</span>
            <span className="hc-card__num">{project.num}</span>
          </span>
        </a>

        {projects.map((item, index) => {
          const holdHref = projectHref(item, locale);
          const shown = holdCards.includes(index);
          return (
            <a
              key={`hold-${item.num}`}
              ref={(node) => { holdCardRefs.current[index] = node; }}
              data-hold={item.num}
              className={`hc-card hc-card--hold${shown ? ' is-open' : ''}`}
              href={holdHref}
              style={shown ? { zIndex: 2 + holdCards.length - holdCards.indexOf(index) } : undefined}
              aria-hidden={!shown}
              tabIndex={-1}
              onClick={(e) => {
                if (!navigate || !holdHref) {
                  e.preventDefault();
                  return;
                }
                if (onNavigate && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate(holdHref);
                }
              }}
            >
              <span className="hc-card__panel">
                <span className="hc-card__thumb" />
                <span className="hc-card__title">{item.cardTitle[locale]}</span>
                <span className="hc-card__line">{item.line[locale]}</span>
                <span className="hc-card__num">{item.num}</span>
              </span>
            </a>
          );
        })}
      </div>

      <p className="visually-hidden" aria-live="polite">
        {projects[current].num} {dotTitle(projects[current])}
      </p>
    </div>
  );
}

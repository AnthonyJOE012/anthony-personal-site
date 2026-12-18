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
import type { CSSProperties, ReactNode } from 'react';
import { projectHref, projects, type Locale } from '../../data/projects';
import { createRig } from './controller';
import { projectTheta } from './rig';
import { INTRO_SPIN_MS } from '../../motion';
import { useCarouselTurns, type CarouselMode } from './useCarouselTurns';
import { useCarouselCards } from './useCarouselCards';
import { useCarouselPointer } from './useCarouselPointer';
import CarouselDots, { dotTitle } from './CarouselDots';
import { HoldCards, ProjectCard } from './CarouselCard';
import './carousel.css';
import { POINTER_MAGNET_PAUSED_ATTR } from '../pointerMagnet';

const CarouselScene = lazy(() => import('./CarouselScene'));

const STORAGE_KEY = 'carousel:project';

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
  const [mode, setMode] = useState<CarouselMode>('pending');
  // Freeze the poster once the canvas takes over. Turning in 3D needs no more images.
  const [readyAt, setReadyAt] = useState<number | null>(null);
  const ready = readyAt !== null;
  const [shadows, setShadows] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef(initial);
  const introSpinStarted = useRef(false);
  // test hook: ?hc-debug exposes the rig to the browser console
  useEffect(() => {
    if (window.location.search.includes('hc-debug')) (window as unknown as { __hc: unknown }).__hc = { rig };
  }, [rig]);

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
    const to = from - Math.PI * 2;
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

  const cards = useCarouselCards(rig);
  const { cardOpen, cardProject, cardOrigin, holdCards, cardRef, holdCardRefs, closeCard } = cards;

  const { goTo } = useCarouselTurns({
    rig,
    mode,
    stageRef,
    currentRef,
    show,
    closeCard,
  });

  const { beaconRef, onBeaconClick, beaconFollowing, ...pointerHandlers } = useCarouselPointer({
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
  });

  const project = projects[cardProject];
  const href = navigate ? projectHref(project, locale) : undefined;
  const posterNumber = projects[readyAt ?? current].num;
  const currentTitle = dotTitle(projects[current], locale);
  const loading = mode === 'pending' || (mode === '3d' && !ready);

  return (
    <div className="hc" style={style}>
      <CarouselDots
        current={current}
        locale={locale}
        loading={loading}
        showCurrentLabel={mode !== '3d'}
        onSelect={(index) => {
          closeCard();
          goTo(index);
        }}
      />

      <div
        ref={stageRef}
        className="hc-stage"
        data-mode={mode}
        data-ready={ready ? '' : undefined}
        data-beacon={beaconFollowing ? 'fused' : 'idle'}
        {...pointerHandlers}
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

        {mode === '3d' && (
          <button
            ref={beaconRef}
            type="button"
            className="hc-beacon"
            aria-label={`${projects[current].num} ${currentTitle}`}
            tabIndex={-1}
            hidden={cardOpen || holdCards.length > 0}
            onClick={onBeaconClick}
            {...{ [POINTER_MAGNET_PAUSED_ATTR]: '' }}
          >
            <span className="hc-beacon__inner" aria-hidden="true">
              <span className="hc-beacon__title">{projects[current].cardTitle[locale]}</span>
              <span className="hc-beacon__num">{projects[current].num}</span>
            </span>
          </button>
        )}

        <ProjectCard
          cardRef={cardRef}
          project={project}
          locale={locale}
          href={href}
          open={cardOpen}
          navigate={navigate}
          onNavigate={onNavigate}
          floating={beaconFollowing}
          morph={cardOrigin === 'beacon'}
        />

        <HoldCards
          locale={locale}
          held={holdCards}
          registerRef={(index, node) => { holdCardRefs.current[index] = node; }}
          navigate={navigate}
          onNavigate={onNavigate}
        />
      </div>

      <p className="visually-hidden" aria-live="polite">
        {projects[current].num} {currentTitle}
      </p>
    </div>
  );
}

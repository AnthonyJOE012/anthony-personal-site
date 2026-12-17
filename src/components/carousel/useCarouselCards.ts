'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { projects } from '../../data/projects';
import type { Rig } from './controller';
import { projectTheta, wrap } from './rig';

/** Card state and callbacks shared by pointer handling and the carousel markup. */
export function useCarouselCards(rig: Rig) {
  const [cardOpen, setCardOpen] = useState(false);
  const [cardProject, setCardProject] = useState(0);
  const [holdCards, setHoldCards] = useState<number[]>([]);

  const cardRef = useRef<HTMLAnchorElement>(null);
  const holdCardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardIndex = useRef<number | null>(null);
  const closeTimer = useRef<number>(0);
  const holdTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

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

  const keepCardOpen = useCallback(() => {
    window.clearTimeout(closeTimer.current);
  }, []);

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

  return {
    cardOpen,
    cardProject,
    holdCards,
    setHoldCards,
    cardRef,
    holdCardRefs,
    cardIndex,
    closeTimer,
    holdTimer,
    openCard,
    closeCard,
    closeSoon,
    keepCardOpen,
    clearHold,
    frontProjectIndices,
  };
}

export type CarouselCards = ReturnType<typeof useCarouselCards>;

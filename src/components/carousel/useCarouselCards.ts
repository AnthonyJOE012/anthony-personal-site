'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { projects } from '../../data/projects';
import type { Rig } from './controller';
import { projectTheta, wrap } from './rig';

export type CardOrigin = 'rabbit' | 'beacon';

/** Card state and callbacks shared by pointer handling and the carousel markup. */
export function useCarouselCards(rig: Rig) {
  const [cardOpen, setCardOpen] = useState(false);
  const [cardProject, setCardProject] = useState(0);
  const [cardOrigin, setCardOrigin] = useState<CardOrigin>('rabbit');
  const [holdCards, setHoldCards] = useState<number[]>([]);

  const cardRef = useRef<HTMLAnchorElement>(null);
  const holdCardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const cardIndex = useRef<number | null>(null);
  const holdTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  const openCard = useCallback(
    (index: number, origin: CardOrigin = 'rabbit') => {
      if (cardIndex.current !== index) {
        cardIndex.current = index;
        setCardProject(index);
        rig.liftTarget.fill(0);
        rig.liftTarget[index] = 1;
        rig.invalidate();
      }
      setCardOrigin(origin);
      setCardOpen(true);
    },
    [rig],
  );

  const closeCard = useCallback(() => {
    if (cardIndex.current === null) return;
    cardIndex.current = null;
    rig.liftTarget.fill(0);
    rig.invalidate();
    setCardOpen(false);
  }, [rig]);

  const clearHold = useCallback(() => {
    window.clearTimeout(holdTimer.current);
    setHoldCards((shown) => (shown.length ? [] : shown));
  }, []);

  /** The closer half of the turntable (six of twelve); the ones behind them keep their cards hidden. */
  const frontProjectIndices = useCallback(() => {
    const ranked = projects
      .map((_, index) => ({ index, angle: Math.abs(wrap(projectTheta[index] - rig.value)) }))
      .sort((a, b) => a.angle - b.angle);
    return ranked.slice(0, Math.ceil(ranked.length / 2)).map((item) => item.index);
  }, [rig]);

  return {
    cardOpen,
    cardProject,
    cardOrigin,
    holdCards,
    setHoldCards,
    cardRef,
    holdCardRefs,
    cardIndex,
    holdTimer,
    openCard,
    closeCard,
    clearHold,
    frontProjectIndices,
  };
}

export type CarouselCards = ReturnType<typeof useCarouselCards>;

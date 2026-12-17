'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { Rig } from './controller';
import {
  BEACON_FUSE_RADIUS,
  beaconCardCenter,
  beaconCardGap,
  beaconCardPull,
  beaconField,
  insideBeacon,
} from './beacon';
import type { CarouselCards } from './useCarouselCards';
import type { CarouselMode } from './useCarouselTurns';

export type BeaconPointer = {
  current: { x: number; y: number; inside: boolean; mouse: boolean };
};

/**
 * Desktop: the current rabbit's small project card is pulled towards a nearby pointer, fuses
 * with it when the pointer reaches the card, and grows from its bottom-left corner towards the
 * upper right into the big project card. The big card follows the pointer (keeping the grab
 * offset) while the pointer remains inside the rabbit's invisible judgement area (its circle
 * plus the resting card's top-right corner). Leaving folds the card back into the small card
 * and lets the black cursor dot return.
 *
 * Touch has no hover state: the small card is a button and its click opens the anchored card.
 */
export function useCarouselBeacon({
  rig,
  mode,
  stageRef,
  currentRef,
  pointer,
  cards,
  isBusy,
}: {
  rig: Rig;
  mode: CarouselMode;
  stageRef: RefObject<HTMLDivElement | null>;
  currentRef: { current: number };
  pointer: BeaconPointer;
  cards: CarouselCards;
  /** true while a press/drag candidate owns the pointer and must not trigger a fusion */
  isBusy: () => boolean;
}) {
  const { cardRef, cardOpen, openCard, closeCard } = cards;
  const beaconRef = useRef<HTMLButtonElement>(null);
  const beaconSize = useRef({ halfWidth: 0, halfHeight: 0 });
  /** Client-pixel offset from the pointer to the expanded card's bottom-left corner. */
  const grabOffset = useRef({ x: 0, y: 0 });
  const [following, setFollowing] = useState(false);
  const followingRef = useRef(false);
  const isFollowing = useCallback(() => followingRef.current, []);

  const followCardAt = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      const card = cardRef.current;
      if (!stage || !card) return;
      const box = stage.getBoundingClientRect();
      const panel = card.firstElementChild instanceof HTMLElement ? card.firstElementChild : null;
      const width = panel?.offsetWidth ?? 0;
      const height = panel?.offsetHeight ?? 0;
      card.style.transform = `translate3d(${clientX - box.left + grabOffset.current.x}px, ${clientY - box.top + grabOffset.current.y - height}px, 0)`;
    },
    [cardRef, stageRef],
  );

  /** Draw the resting or magnetically pulled small card at the current rabbit's top-right corner. */
  const drawBeacon = useCallback(() => {
    const beacon = beaconRef.current;
    const stage = stageRef.current;
    if (mode !== '3d' || !beacon || !stage) return;
    const rect = rig.rect(currentRef.current);
    if (!rect) return;
    const field = beaconField(rect);
    const box = stage.getBoundingClientRect();
    const x = pointer.current.x - box.left;
    const y = pointer.current.y - box.top;
    const canPull = pointer.current.inside && pointer.current.mouse && !rig.dragging && !rig.introSpin;
    const halfWidth = beacon.offsetWidth / 2;
    const halfHeight = beacon.offsetHeight / 2;
    beaconSize.current = { halfWidth, halfHeight };
    const center = beaconCardCenter(rect, halfWidth, halfHeight);
    const placed = canPull ? beaconCardPull(center, halfWidth, halfHeight, x, y) : center;
    beacon.style.transform = `translate3d(${placed.x}px, ${placed.y}px, 0) translate(-50%, -50%)`;
    beacon.dataset.ready = '';
  }, [currentRef, mode, pointer, rig, stageRef]);

  const endFollowing = useCallback(() => {
    if (!followingRef.current) return;
    followingRef.current = false;
    setFollowing(false);
    closeCard();
    drawBeacon();
    rig.invalidate();
  }, [closeCard, drawBeacon, rig]);

  const startFollowing = useCallback(() => {
    if (followingRef.current) return;
    cardRef.current?.style.setProperty('--hc-morph-from-x', '0px');
    cardRef.current?.style.setProperty('--hc-morph-from-y', '0px');
    const small = beaconRef.current?.getBoundingClientRect();
    grabOffset.current = small
      ? { x: small.left - pointer.current.x, y: small.bottom - pointer.current.y }
      : { x: 0, y: 0 };
    followingRef.current = true;
    setFollowing(true);
    openCard(currentRef.current, 'beacon');
    followCardAt(pointer.current.x, pointer.current.y);
    rig.invalidate();
  }, [currentRef, followCardAt, openCard, pointer, rig]);

  /**
   * Called from pointermove and from the rig's update frame. It either positions the small card,
   * checks for a fusion, or moves / closes the pointer-following card.
   */
  const sync = useCallback(() => {
    if (mode !== '3d') return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = rig.rect(currentRef.current);
    if (!rect) return;
    const box = stage.getBoundingClientRect();
    const field = beaconField(rect);
    const x = pointer.current.x - box.left;
    const y = pointer.current.y - box.top;
    const beacon = beaconRef.current;
    const halfWidth = beacon?.offsetWidth ? beacon.offsetWidth / 2 : beaconSize.current.halfWidth;
    const halfHeight = beacon?.offsetHeight ? beacon.offsetHeight / 2 : beaconSize.current.halfHeight;
    const center = beaconCardCenter(rect, halfWidth, halfHeight);

    if (followingRef.current) {
      const inCircle = insideBeacon(field, x, y);
      const onCard = beaconCardGap(center, halfWidth, halfHeight, x, y) <= BEACON_FUSE_RADIUS;
      if (!pointer.current.inside || !(inCircle || onCard)) {
        endFollowing();
        return;
      }
      followCardAt(pointer.current.x, pointer.current.y);
      return;
    }

    // An anchored card (touch tap, long press) has its own positioning path.
    if (cardOpen) return;

    beaconSize.current = { halfWidth, halfHeight };
    const gap = beacon ? beaconCardGap(center, halfWidth, halfHeight, x, y) : Infinity;
    const canFuse =
      pointer.current.inside &&
      pointer.current.mouse &&
      !rig.introSpin &&
      !rig.dragging &&
      !isBusy() &&
      gap <= BEACON_FUSE_RADIUS;

    if (canFuse) {
      startFollowing();
      return;
    }
    drawBeacon();
  }, [cardOpen, currentRef, drawBeacon, endFollowing, followCardAt, isBusy, mode, pointer, rig, stageRef, startFollowing]);

  // A card closed by a turn, Escape, a tap outside… also gives the small card and cursor back.
  useEffect(() => {
    if (cardOpen) return;
    if (followingRef.current) {
      followingRef.current = false;
      setFollowing(false);
    }
    drawBeacon();
  }, [cardOpen, drawBeacon]);

  const onBeaconClick = useCallback(() => {
    if (cardOpen) return;
    // This is the touch entry point. A mouse usually fuses on pointermove before a click.
    const beacon = beaconRef.current;
    const stage = stageRef.current;
    const card = cardRef.current;
    const rect = rig.rect(currentRef.current);
    if (beacon && stage && card && rect) {
      const small = beacon.getBoundingClientRect();
      const box = stage.getBoundingClientRect();
      const panel = card.firstElementChild;
      const width = panel instanceof HTMLElement ? panel.offsetWidth : 0;
      const height = panel instanceof HTMLElement ? panel.offsetHeight : 0;
      const vw = document.documentElement.clientWidth;
      const margin = vw < 900 ? (vw * 26) / 402 : (vw * 88) / 1920;
      const min = margin - box.left;
      const max = vw - margin - width - box.left;
      const x = Math.min(Math.max(rect.cx, min), Math.max(min, max));
      const y = rect.top - (height * 171) / 225;
      card.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      card.style.setProperty('--hc-morph-from-x', `${small.left - box.left - x}px`);
      card.style.setProperty('--hc-morph-from-y', `${small.top - box.top - y}px`);
    }
    openCard(currentRef.current, 'beacon');
    rig.invalidate();
  }, [cardOpen, cardRef, currentRef, openCard, rig, stageRef]);

  return { beaconRef, onBeaconClick, following, isFollowing, sync, endFollowing };
}

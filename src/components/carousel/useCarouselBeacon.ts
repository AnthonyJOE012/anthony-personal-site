'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { Rig } from './controller';
import { BEACON_FUSE_RADIUS, beaconField, beaconPull, insideBeacon } from './beacon';
import type { CarouselCards } from './useCarouselCards';
import type { CarouselMode } from './useCarouselTurns';

export type BeaconPointer = {
  current: { x: number; y: number; inside: boolean; mouse: boolean };
};

/**
 * Desktop: the current rabbit's red dot is pulled towards a nearby pointer, fuses with it
 * inside BEACON_FUSE_RADIUS and unfolds into the project card, which then follows the
 * pointer while it remains inside the rabbit's invisible judgement circle. Leaving the
 * circle folds the card back into its dot and lets the black cursor dot return.
 *
 * Touch has no hover state: the dot is a button and its click opens the anchored card.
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
      card.style.transform = `translate3d(${clientX - box.left - width / 2}px, ${clientY - box.top - height / 2}px, 0)`;
    },
    [cardRef, stageRef],
  );

  /** Draw the resting or magnetically pulled dot at the current rabbit's field centre. */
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
    const placed = canPull ? beaconPull(field, x, y) : field;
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
    followingRef.current = true;
    setFollowing(true);
    openCard(currentRef.current);
    followCardAt(pointer.current.x, pointer.current.y);
    rig.invalidate();
  }, [currentRef, followCardAt, openCard, pointer, rig]);

  /**
   * Called from pointermove and from the rig's update frame. It either positions the dot,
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

    if (followingRef.current) {
      if (!pointer.current.inside || !insideBeacon(field, x, y)) {
        endFollowing();
        return;
      }
      followCardAt(pointer.current.x, pointer.current.y);
      return;
    }

    // An anchored card (touch tap, long press) has its own positioning path.
    if (cardOpen) return;

    const canFuse =
      pointer.current.inside &&
      pointer.current.mouse &&
      !rig.introSpin &&
      !rig.dragging &&
      !isBusy() &&
      Math.hypot(x - field.x, y - field.y) <= BEACON_FUSE_RADIUS;

    if (canFuse) {
      startFollowing();
      return;
    }
    drawBeacon();
  }, [cardOpen, currentRef, drawBeacon, endFollowing, followCardAt, isBusy, mode, pointer, rig, stageRef, startFollowing]);

  // A card closed by a turn, Escape, a tap outside… also gives the dot and cursor back.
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
    openCard(currentRef.current);
    rig.invalidate();
  }, [cardOpen, currentRef, openCard, rig]);

  return { beaconRef, onBeaconClick, following, isFollowing, sync, endFollowing };
}

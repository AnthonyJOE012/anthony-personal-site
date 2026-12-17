import type { RabbitRect } from './controller';

/** Pull the small project card towards a nearby pointer; at the range edge it rests on the rabbit. */
export const BEACON_PULL_RADIUS = 110;
export const BEACON_PULL_MAX = 26;
/** How close the pointer must get to the card's edge to unfold the full project card. */
export const BEACON_FUSE_RADIUS = 30;
/** How much of the card's half-size moves back towards the rabbit (it now overlaps a little). */
export const BEACON_CARD_OVERLAP = 0.2;
/** Diagonal down-left shift, as a fraction of one mini-card width. */
export const BEACON_CARD_SHIFT_RATIO = 0.45;
/** Desktop-standard correction after the diagonal shift (scaled with the card on smaller screens). */
export const BEACON_CARD_DESKTOP_WIDTH = 197;
export const BEACON_CARD_RIGHT = 99;
export const BEACON_CARD_UP = 80;
export const BEACON_CARD_LEFT = 60;
export const BEACON_CARD_DOWN = 20;
/** The invisible judgement circle encloses the rabbit's projected bounding box with 15% room. */
export const BEACON_CIRCLE_SCALE = 1.15;

export interface BeaconField {
  x: number;
  y: number;
  radius: number;
}

export interface BeaconPoint {
  x: number;
  y: number;
}

/** Stage-local centre and judgement radius of the current rabbit's project marker. */
export function beaconField(rect: RabbitRect): BeaconField {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  return {
    x: rect.cx,
    y: (rect.top + rect.bottom) / 2,
    radius: (Math.hypot(width, height) / 2) * BEACON_CIRCLE_SCALE,
  };
}

/**
 * Centre of the resting small card: slightly in from the rabbit's top-right corner, a card-width
 * diagonally down-left (45°), then the desktop-standard 99px right / 80px up correction.
 */
export function beaconCardCenter(
  rect: RabbitRect,
  halfWidth: number,
  halfHeight: number,
): BeaconPoint {
  const overlapCenterX = rect.right + halfWidth * (1 - BEACON_CARD_OVERLAP);
  const overlapCenterY = rect.top - halfHeight * (1 - BEACON_CARD_OVERLAP);
  const diagonal = (halfWidth * 2 * BEACON_CARD_SHIFT_RATIO) / Math.SQRT2;
  const desktopScale = (halfWidth * 2) / BEACON_CARD_DESKTOP_WIDTH;
  return {
    x: overlapCenterX - diagonal + (BEACON_CARD_RIGHT - BEACON_CARD_LEFT) * desktopScale,
    y: overlapCenterY + diagonal - (BEACON_CARD_UP - BEACON_CARD_DOWN) * desktopScale,
  };
}

/** Shortest distance from a point to the small card rectangle (zero when the point is inside). */
export function beaconCardGap(
  center: BeaconPoint,
  halfWidth: number,
  halfHeight: number,
  x: number,
  y: number,
): number {
  const dx = Math.max(Math.abs(x - center.x) - halfWidth, 0);
  const dy = Math.max(Math.abs(y - center.y) - halfHeight, 0);
  return Math.hypot(dx, dy);
}

/** Where the small card floats when the pointer is inside its pull range (stage-local coordinates). */
export function beaconCardPull(
  center: BeaconPoint,
  halfWidth: number,
  halfHeight: number,
  x: number,
  y: number,
): { x: number; y: number; distance: number } {
  const dx = x - center.x;
  const dy = y - center.y;
  const distance = beaconCardGap(center, halfWidth, halfHeight, x, y);
  if (distance >= BEACON_PULL_RADIUS) {
    return { x: center.x, y: center.y, distance };
  }
  const direction = Math.hypot(dx, dy);
  if (direction === 0) return { x: center.x, y: center.y, distance };
  const pull = (1 - distance / BEACON_PULL_RADIUS) ** 2 * BEACON_PULL_MAX;
  return { x: center.x + (dx / direction) * pull, y: center.y + (dy / direction) * pull, distance };
}

export function insideBeacon(field: BeaconField, x: number, y: number): boolean {
  return Math.hypot(x - field.x, y - field.y) <= field.radius;
}

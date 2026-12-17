import type { RabbitRect } from './controller';

/** Pull the small project card towards a nearby pointer; at the range edge it rests on the rabbit. */
export const BEACON_PULL_RADIUS = 110;
export const BEACON_PULL_MAX = 26;
/** How close the pointer must get to the card's edge to unfold the full project card. */
export const BEACON_FUSE_RADIUS = 30;
/** The invisible judgement circle encloses the rabbit's projected bounding box with 15% room. */
export const BEACON_CIRCLE_SCALE = 1.15;

export interface BeaconField {
  x: number;
  y: number;
  radius: number;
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

/** Shortest distance from a point to the small card rectangle (zero when the point is inside). */
export function beaconCardGap(
  field: BeaconField,
  halfWidth: number,
  halfHeight: number,
  x: number,
  y: number,
): number {
  const dx = Math.max(Math.abs(x - field.x) - halfWidth, 0);
  const dy = Math.max(Math.abs(y - field.y) - halfHeight, 0);
  return Math.hypot(dx, dy);
}

/** Where the small card floats when the pointer is inside its pull range (stage-local coordinates). */
export function beaconCardPull(
  field: BeaconField,
  halfWidth: number,
  halfHeight: number,
  x: number,
  y: number,
): { x: number; y: number; distance: number } {
  const dx = x - field.x;
  const dy = y - field.y;
  const distance = beaconCardGap(field, halfWidth, halfHeight, x, y);
  if (distance >= BEACON_PULL_RADIUS) {
    return { x: field.x, y: field.y, distance };
  }
  const direction = Math.hypot(dx, dy);
  if (direction === 0) return { x: field.x, y: field.y, distance };
  const pull = (1 - distance / BEACON_PULL_RADIUS) ** 2 * BEACON_PULL_MAX;
  return { x: field.x + (dx / direction) * pull, y: field.y + (dy / direction) * pull, distance };
}

export function insideBeacon(field: BeaconField, x: number, y: number): boolean {
  return Math.hypot(x - field.x, y - field.y) <= field.radius;
}

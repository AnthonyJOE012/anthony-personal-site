import type { RabbitRect } from './controller';

/** Pull the red dot towards a nearby pointer; at the edge of the range it rests on the rabbit. */
export const BEACON_PULL_RADIUS = 110;
export const BEACON_PULL_MAX = 26;
export const BEACON_FUSE_RADIUS = 30;
/** The invisible judgement circle encloses the rabbit's projected bounding box with 15% room. */
export const BEACON_CIRCLE_SCALE = 1.15;

export interface BeaconField {
  x: number;
  y: number;
  radius: number;
}

/** Stage-local centre and judgement radius of the current rabbit's red dot. */
export function beaconField(rect: RabbitRect): BeaconField {
  const width = rect.right - rect.left;
  const height = rect.bottom - rect.top;
  return {
    x: rect.cx,
    y: (rect.top + rect.bottom) / 2,
    radius: (Math.hypot(width, height) / 2) * BEACON_CIRCLE_SCALE,
  };
}

/** Where the resting dot floats when the pointer is inside its pull range (stage-local coordinates). */
export function beaconPull(field: BeaconField, x: number, y: number): { x: number; y: number; distance: number } {
  const dx = x - field.x;
  const dy = y - field.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0 || distance >= BEACON_PULL_RADIUS) {
    return { x: field.x, y: field.y, distance };
  }
  const pull = (1 - distance / BEACON_PULL_RADIUS) ** 2 * BEACON_PULL_MAX;
  return { x: field.x + (dx / distance) * pull, y: field.y + (dy / distance) * pull, distance };
}

export function insideBeacon(field: BeaconField, x: number, y: number): boolean {
  return Math.hypot(x - field.x, y - field.y) <= field.radius;
}

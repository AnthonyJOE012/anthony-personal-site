import { describe, expect, it } from 'vitest';
import {
  BEACON_CIRCLE_SCALE,
  BEACON_CARD_DOWN,
  BEACON_CARD_LEFT,
  BEACON_CARD_OVERLAP,
  BEACON_CARD_RIGHT,
  BEACON_CARD_SHIFT_RATIO,
  BEACON_CARD_UP,
  BEACON_PULL_RADIUS,
  beaconCardCenter,
  beaconCardGap,
  beaconCardPull,
  beaconField,
  insideBeacon,
} from '../../src/components/carousel/beacon';
import type { RabbitRect } from '../../src/components/carousel/controller';

const rect: RabbitRect = { left: 100, right: 200, top: 50, bottom: 150, cx: 150, depth: 1 };
const halfWidth = 98.5;
const halfHeight = 46.5;

describe('beaconCardCenter', () => {
  it('moves the card down-left at 45°, right 99px, up 80px, then left 60px and down 20px', () => {
    const center = beaconCardCenter(rect, halfWidth, halfHeight);
    const overlapX = rect.right + halfWidth * (1 - BEACON_CARD_OVERLAP);
    const overlapY = rect.top - halfHeight * (1 - BEACON_CARD_OVERLAP);
    expect(center.x).toBeCloseTo(
      overlapX -
        halfWidth * Math.SQRT2 * BEACON_CARD_SHIFT_RATIO +
        BEACON_CARD_RIGHT -
        BEACON_CARD_LEFT,
    );
    expect(center.y).toBeCloseTo(
      overlapY +
        halfWidth * Math.SQRT2 * BEACON_CARD_SHIFT_RATIO -
        BEACON_CARD_UP +
        BEACON_CARD_DOWN,
    );
    expect(Math.hypot(center.x - overlapX, center.y - overlapY)).toBeCloseTo(
      Math.hypot(
        halfWidth * Math.SQRT2 * BEACON_CARD_SHIFT_RATIO - BEACON_CARD_RIGHT + BEACON_CARD_LEFT,
        halfWidth * Math.SQRT2 * BEACON_CARD_SHIFT_RATIO - BEACON_CARD_UP + BEACON_CARD_DOWN,
      ),
    );
  });

  it('scales the desktop-standard 99/80 correction with the card width', () => {
    const scale = 0.7;
    const center = beaconCardCenter(rect, halfWidth * scale, halfHeight * scale);
    const beforeCorrectionX =
      rect.right + halfWidth * scale * (1 - BEACON_CARD_OVERLAP) - halfWidth * scale * Math.SQRT2 * BEACON_CARD_SHIFT_RATIO;
    const beforeCorrectionY =
      rect.top - halfHeight * scale * (1 - BEACON_CARD_OVERLAP) + halfWidth * scale * Math.SQRT2 * BEACON_CARD_SHIFT_RATIO;
    expect(center.x - beforeCorrectionX).toBeCloseTo((BEACON_CARD_RIGHT - BEACON_CARD_LEFT) * scale);
    expect(center.y - beforeCorrectionY).toBeCloseTo(-(BEACON_CARD_UP - BEACON_CARD_DOWN) * scale);
  });
});

describe('beaconField', () => {
  it('centres on the rabbit box and encloses its bounding circle with room', () => {
    const field = beaconField(rect);
    expect(field).toMatchObject({ x: 150, y: 100 });
    expect(field.radius).toBeCloseTo((Math.hypot(100, 100) / 2) * BEACON_CIRCLE_SCALE);
    expect(field.radius).toBeGreaterThan(Math.hypot(100, 100) / 2);
  });

  it('uses a circular, not rectangular, judgement area', () => {
    const field = beaconField(rect);
    expect(insideBeacon(field, 150, 100 + field.radius - 0.01)).toBe(true);
    expect(insideBeacon(field, 150, 100 + field.radius + 0.01)).toBe(false);
    // A point well outside on both axes is outside the circle, even though a
    // same-sized square would contain it.
    expect(insideBeacon(field, 150 + field.radius * 0.9, 100 + field.radius * 0.9)).toBe(false);
  });
});

describe('beaconCardGap', () => {
  it('is zero inside the small card rectangle and on its edge', () => {
    const field = beaconField(rect);
    expect(beaconCardGap(field, halfWidth, halfHeight, 150, 100)).toBe(0);
    expect(beaconCardGap(field, halfWidth, halfHeight, 150 + halfWidth, 100)).toBe(0);
  });

  it('measures from the nearest edge or corner, not from the centre', () => {
    const field = beaconField(rect);
    expect(beaconCardGap(field, halfWidth, halfHeight, 150 + halfWidth + 20, 100)).toBeCloseTo(20);
    expect(
      beaconCardGap(field, halfWidth, halfHeight, 150 + halfWidth + 10, 100 + halfHeight + 10),
    ).toBeCloseTo(Math.hypot(10, 10));
  });
});

describe('beaconCardPull', () => {
  it('rests at the rabbit centre outside the pull range', () => {
    const field = beaconField(rect);
    expect(beaconCardPull(field, halfWidth, halfHeight, 150 + halfWidth + BEACON_PULL_RADIUS + 1, 100)).toMatchObject({
      x: 150,
      y: 100,
    });
    expect(beaconCardPull(field, halfWidth, halfHeight, 150, 100)).toMatchObject({ x: 150, y: 100 });
  });

  it('pulls towards the pointer as it enters the card, without flipping sides', () => {
    const field = beaconField(rect);
    const inside = beaconCardPull(field, halfWidth, halfHeight, 250, 100);
    const outside = beaconCardPull(field, halfWidth, halfHeight, 150 + halfWidth + 70, 100);
    expect(inside.x).toBeGreaterThan(150);
    expect(outside.x).toBeGreaterThan(150);
    expect(inside.x).toBeGreaterThan(outside.x);
    expect(outside.x).toBeLessThan(150 + halfWidth + 70);
    expect(outside.distance).toBeCloseTo(70);
  });

  it('stays at the resting point at the range edge', () => {
    const field = beaconField(rect);
    expect(beaconCardPull(field, halfWidth, halfHeight, 150, 100 + halfHeight + BEACON_PULL_RADIUS - 0.001).y).toBeGreaterThan(100);
  });
});

import { describe, expect, it } from 'vitest';
import {
  BEACON_CIRCLE_SCALE,
  BEACON_PULL_RADIUS,
  beaconField,
  beaconPull,
  insideBeacon,
} from '../../src/components/carousel/beacon';
import type { RabbitRect } from '../../src/components/carousel/controller';

const rect: RabbitRect = { left: 100, right: 200, top: 50, bottom: 150, cx: 150, depth: 1 };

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

describe('beaconPull', () => {
  it('rests at the rabbit centre outside the pull range', () => {
    expect(beaconPull(beaconField(rect), 150 + BEACON_PULL_RADIUS, 100)).toMatchObject({ x: 150, y: 100 });
    expect(beaconPull(beaconField(rect), 150, 100)).toMatchObject({ x: 150, y: 100 });
  });

  it('pulls harder as the pointer gets closer, without flipping sides', () => {
    const field = beaconField(rect);
    const far = beaconPull(field, 250, 100);
    const near = beaconPull(field, 180, 100);
    expect(far.x).toBeGreaterThan(150);
    expect(near.x).toBeGreaterThan(far.x);
    expect(near.x).toBeLessThan(250);
    expect(near.distance).toBe(30);
  });

  it('stays at the resting point at the range edge', () => {
    const field = beaconField(rect);
    expect(beaconPull(field, 150, 100 + BEACON_PULL_RADIUS - 0.001).y).toBeGreaterThan(100);
  });
});

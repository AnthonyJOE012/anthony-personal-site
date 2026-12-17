import { describe, expect, it } from 'vitest';
import {
  PROJECTS,
  TAU,
  bob,
  nearestProject,
  nextIndex,
  positive,
  prevIndex,
  projectTheta,
  seats,
  settle,
  shortestTo,
  spring,
  turnTo,
  wrap,
} from '../../src/components/carousel/rig';
import { projects } from '../../src/data/projects';

const DEG = Math.PI / 180;

function angleDistance(a: number, b: number) {
  return Math.abs(wrap(a - b));
}

describe('projectTheta', () => {
  it('maps projects 01-12 onto all twelve seats around the fixed hero seat', () => {
    expect(PROJECTS).toBe(12);
    expect(projectTheta).toHaveLength(12);
    expect(projectTheta.map((theta) => Math.round(theta / DEG))).toEqual([
      90, 60, 30, 0, -30, -60, -90, -120, -150, 180, 150, 120,
    ]);
    expect(projects.map((project) => project.seat)).toEqual([
      'seat_01',
      'seat_02',
      'seat_03',
      'seat_04',
      'seat_05',
      'seat_06',
      'seat_07',
      'seat_08',
      'seat_09',
      'seat_10',
      'seat_11',
      'seat_12',
    ]);
  });

  it('turns clockwise by 30° for every next project, including 12 → 01', () => {
    const gaps = projectTheta.map((theta, index) =>
      Math.round(wrap(projectTheta[(index + 1) % projectTheta.length] - theta) / DEG),
    );
    expect(gaps).toEqual([
      -30, -30, -30, -30, -30, -30, -30, -30, -30, -30, -30, -30,
    ]);
    expect(Math.round((projectTheta[4] - projectTheta[3]) / DEG)).toBe(-30);
    expect(Math.round((projectTheta[0] - projectTheta[11]) / DEG)).toBe(-30);
  });

  it('has one unique seat per project', () => {
    expect(new Set(seats.map((seat) => seat.node)).size).toBe(seats.length);
    expect(new Set(projectTheta).size).toBe(PROJECTS);
  });
});

describe('wrap / positive', () => {
  it('wraps to (-PI, PI]', () => {
    expect(wrap(0)).toBe(0);
    expect(wrap(Math.PI)).toBeCloseTo(Math.PI);
    expect(wrap(-Math.PI)).toBeCloseTo(Math.PI);
    expect(wrap(TAU + 0.4)).toBeCloseTo(0.4);
    expect(wrap(-TAU - 0.4)).toBeCloseTo(-0.4);
    expect(wrap(9 * TAU)).toBeCloseTo(0);
  });

  it('wraps to [0, TAU)', () => {
    expect(positive(0)).toBe(0);
    expect(positive(-TAU / 4)).toBeCloseTo((TAU * 3) / 4);
    expect(positive(TAU + 0.25)).toBeCloseTo(0.25);
    expect(positive(-0)).toBeCloseTo(0);
  });
});

describe('index cycling', () => {
  it('links the ends of the twelve-project list', () => {
    expect(nextIndex(0)).toBe(1);
    expect(nextIndex(11)).toBe(0);
    expect(prevIndex(0)).toBe(11);
    expect(prevIndex(11)).toBe(10);
  });

  it('cycles back to the starting project after twelve steps', () => {
    let index = 0;
    for (let i = 0; i < PROJECTS; i++) index = nextIndex(index);
    expect(index).toBe(0);
    for (let i = 0; i < PROJECTS; i++) index = prevIndex(index);
    expect(index).toBe(0);
  });
});

describe('nearestProject', () => {
  it('finds every canonical project angle, including angles shifted by a full turn', () => {
    projectTheta.forEach((theta, index) => {
      expect(nearestProject(theta)).toBe(index);
      expect(nearestProject(theta + TAU)).toBe(index);
      expect(nearestProject(theta - 2 * TAU)).toBe(index);
    });
  });

  it('picks the closer project on either side of the hero angle', () => {
    expect(nearestProject(-14 * DEG)).toBe(3);
    expect(nearestProject(-16 * DEG)).toBe(4);
    expect(nearestProject(14 * DEG)).toBe(3);
    expect(nearestProject(16 * DEG)).toBe(2);
  });
});

describe('shortestTo', () => {
  it('always lands on the requested project angle without adding a full turn', () => {
    for (const start of [0, 37 * DEG, Math.PI, -TAU - 20 * DEG, 5 * TAU]) {
      for (let index = 0; index < PROJECTS; index++) {
        const theta = shortestTo(start, index);
        expect(angleDistance(theta, projectTheta[index])).toBeLessThan(1e-9);
        expect(Math.abs(theta - start)).toBeLessThanOrEqual(Math.PI + 1e-9);
      }
    }
  });

  it('leaves an already-aligned target unchanged', () => {
    expect(shortestTo(projectTheta[0] + 2 * TAU, 0)).toBeCloseTo(projectTheta[0] + 2 * TAU);
    expect(shortestTo(projectTheta[4], 4)).toBeCloseTo(projectTheta[4]);
  });

  it('breaks an exact half-turn tie clockwise', () => {
    const theta = projectTheta[0] - 2 * TAU;
    expect(shortestTo(theta, 6) - theta).toBeCloseTo(-Math.PI);
    expect(shortestTo(theta, 1) - theta).toBeCloseTo(-Math.PI / 6);
  });
});

describe('turnTo', () => {
  it('turns only in the requested direction and lands on the target angle', () => {
    for (let from = 0; from < PROJECTS; from++) {
      for (let to = 0; to < PROJECTS; to++) {
        for (const dir of [1, -1] as const) {
          const theta = turnTo(projectTheta[from], to, dir);
          expect(angleDistance(theta, projectTheta[to])).toBeLessThan(1e-9);
          if (dir === 1) expect(theta - projectTheta[from]).toBeGreaterThanOrEqual(-1e-9);
          else expect(theta - projectTheta[from]).toBeLessThanOrEqual(1e-9);
          if (to === from) expect(theta).toBeCloseTo(projectTheta[from]);
        }
      }
    }
  });

  it('turns the same way from an accumulated angle', () => {
    const theta = projectTheta[0] + 3 * TAU;
    expect(turnTo(theta, 1, -1) - theta).toBeCloseTo(-30 * DEG);
    expect(turnTo(theta, 6, 1) - theta).toBeCloseTo(180 * DEG);
  });
});

describe('settle', () => {
  it('snaps a movement under the nudge threshold back to the starting project', () => {
    const start = projectTheta[0];
    expect(settle(start + 5 * DEG, 0, 0)).toEqual({ index: 0, theta: start });
    expect(settle(start + 5 * DEG, 0, -1)).toEqual({ index: 0, theta: start });
    expect(settle(projectTheta[4] + 3 * DEG, 4, 1)).toEqual({
      index: 4,
      theta: projectTheta[4],
    });
  });

  it('treats a small push as a step to the next/previous project', () => {
    const start = projectTheta[0];
    const forward = settle(start - 9 * DEG, 0, -1);
    expect(forward.index).toBe(1);
    expect(angleDistance(forward.theta, projectTheta[1])).toBeLessThan(1e-9);

    const backward = settle(start + 9 * DEG, 0, 1);
    expect(backward.index).toBe(11);
    expect(angleDistance(backward.theta, projectTheta[11])).toBeLessThan(1e-9);
  });

  it('settles to the nearest project without taking an almost-extra lap', () => {
    const start = projectTheta[0];
    const result = settle(start - 70 * DEG, 0, -1);
    expect(result.index).toBe(2);
    expect(angleDistance(result.theta, projectTheta[2])).toBeLessThan(1e-9);
    expect(Math.abs(result.theta - (start - 70 * DEG))).toBeLessThanOrEqual(Math.PI * 1.5);
  });

  it('handles a drag direction across the 12 → 01 wrap seam', () => {
    const toOne = settle(projectTheta[11] - 12 * DEG, 11, -1);
    expect(toOne.index).toBe(0);
    expect(angleDistance(toOne.theta, projectTheta[0])).toBeLessThan(1e-9);

    const toTwelve = settle(projectTheta[0] + 12 * DEG, 0, 1);
    expect(toTwelve.index).toBe(11);
    expect(angleDistance(toTwelve.theta, projectTheta[11])).toBeLessThan(1e-9);
  });

  it('does not wander when the direction is zero', () => {
    for (let index = 0; index < PROJECTS; index++) {
      const result = settle(projectTheta[index] + 22 * DEG, index, 0);
      expect(result.index).toBe(nearestProject(projectTheta[index] + 22 * DEG));
      expect(angleDistance(result.theta, projectTheta[result.index])).toBeLessThan(1e-9);
    }
  });
});

describe('spring', () => {
  it('damps a displaced value back to its target without crossing it', () => {
    let value = 1;
    let velocity = 0;
    for (let i = 0; i < 240; i++) {
      [value, velocity] = spring(value, velocity, 0, 7, 1 / 60);
      expect(value).toBeGreaterThanOrEqual(0);
    }
    expect(value).toBeCloseTo(0, 6);
    expect(Math.abs(velocity)).toBeLessThan(1e-4);
  });

  it('leaves an already-stable value untouched', () => {
    expect(spring(2, 0, 2, 7, 1 / 60)).toEqual([2, 0]);
  });
});

describe('bob', () => {
  it('is zero at zero rotation and follows the seat amplitude/sign', () => {
    const seat = seats.find((item) => item.amp !== 0)!;
    expect(bob(seat, 0)).toBe(0);
    const theta = Math.PI / 4;
    expect(bob(seat, theta)).toBeCloseTo(seat.amp * seat.sign);
    expect(bob(seat, theta + Math.PI / 2)).toBeCloseTo(-bob(seat, theta));
  });
});

/*
  Turning maths for the carousel, kept apart from React and three.js.

  theta is the turntable angle (three.js turn.rotation.y, = Blender TURN rotation Z).
  theta = 0 is the pose of the Figma render: seat_04 is the hero rabbit just right of the centre
  pole. The hero seat stays fixed while project labels cycle through the seven seats, so the
  project angles are 90, 60, 30, 0, -30, -60 and -90 degrees: consecutive steps are 30° and the
  one 180° gap is between projects 07 and 01. Turning to the next project subtracts from theta,
  so the front row moves right to left, i.e. clockwise.
*/
import meta from '../../data/carousel-meta.json';
import { projects } from '../../data/projects';

export const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

export interface Seat {
  node: string;
  mesh: string;
  angle: number; // radians at theta = 0
  amp: number;
  sign: number;
}

export const seats: Seat[] = meta.seats.map((s) => ({
  node: s.node,
  mesh: s.mesh,
  angle: s.angle_deg * DEG,
  amp: s.amp,
  sign: s.sign,
}));

function seatAngle(node: string): number {
  const seat = seats.find((s) => s.node === node);
  if (!seat) throw new Error(`No seat ${node}`);
  return seat.angle;
}

/** The seat drawn in the Figma hero pose at theta = 0. It does not move when project labels cycle. */
export const FRONT_SEAT = 'seat_04';

/** Turntable angle that brings each project's rabbit to the hero spot, in project order. */
export const projectTheta: number[] = projects.map((p) => wrap(seatAngle(FRONT_SEAT) - seatAngle(p.seat)));

export const PROJECTS = projects.length;

/** Wrap to (-PI, PI]. */
export function wrap(a: number): number {
  const r = a - TAU * Math.floor((a + Math.PI) / TAU);
  return r === -Math.PI ? Math.PI : r;
}

/** Wrap to [0, TAU). */
export function positive(a: number): number {
  const r = a % TAU;
  return r < 0 ? r + TAU : r;
}

export function nearestProject(theta: number): number {
  let best = 0;
  let bestDist = Infinity;
  projectTheta.forEach((t, i) => {
    const d = Math.abs(wrap(t - theta));
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

export const nextIndex = (i: number) => (i + 1) % PROJECTS;
export const prevIndex = (i: number) => (i + PROJECTS - 1) % PROJECTS;

/** Target angle for project j reached from theta by the shortest turn; a half-turn tie goes clockwise. */
export function shortestTo(theta: number, j: number): number {
  const delta = wrap(projectTheta[j] - theta);
  return theta + (Math.abs(Math.abs(delta) - Math.PI) < 1e-12 ? -Math.PI : delta);
}

/** Target angle for project j reached from theta turning only in direction dir (+1 / -1). */
export function turnTo(theta: number, j: number, dir: 1 | -1): number {
  const d = positive(projectTheta[j] - theta);
  if (dir > 0) return theta + (d < 1e-6 ? 0 : d);
  return theta - (d < 1e-6 ? 0 : TAU - d);
}

/**
 * Where to settle after a wheel or drag: the nearest project, but a small push away from the
 * project we started on (more than `nudge` radians) already counts as going to the next one.
 */
export function settle(
  theta: number,
  from: number,
  dir: number,
  nudge = 8 * DEG,
): { index: number; theta: number } {
  let index = nearestProject(theta);
  if (index === from && dir !== 0 && Math.abs(wrap(theta - projectTheta[from])) > nudge) {
    const moved = wrap(theta - projectTheta[from]);
    if (Math.sign(moved) === Math.sign(dir)) index = dir > 0 ? prevIndex(from) : nextIndex(from);
  }
  if (index === from || dir === 0) return { index, theta: shortestTo(theta, index) };
  // keep turning the way the hand was going
  const forward = dir > 0 ? 1 : -1;
  const target = turnTo(theta, index, forward);
  // if that would mean nearly a full extra turn, take the short way back instead
  if (Math.abs(target - theta) > Math.PI * 1.5) return { index, theta: shortestTo(theta, index) };
  return { index, theta: target };
}

/** Vertical bob of a seat at turntable angle theta (the Blender driver, lift = 1). */
export function bob(seat: Seat, theta: number): number {
  return seat.amp * Math.sin(2 * theta) * seat.sign;
}

/** Critically damped spring step towards target; returns [value, velocity]. */
export function spring(
  value: number,
  velocity: number,
  target: number,
  omega: number,
  dt: number,
): [number, number] {
  const e0 = value - target;
  const k = velocity + omega * e0;
  const decay = Math.exp(-omega * dt);
  const e = (e0 + k * dt) * decay;
  const v = (velocity - omega * k * dt) * decay;
  return [target + e, v];
}

export const camera = meta.camera;

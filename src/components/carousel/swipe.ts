import { PROJECTS } from './rig';

/** Touch swipe policy. Left (dx < 0) moves forward through the project order. */
export const TOUCH_SWIPE_COMMIT = 24; // px before a swipe leaves the starting project
export const TOUCH_SWIPE_FULL = 80; // px over which one step reaches a full turn
export const TOUCH_SWIPE_MAX_STEPS = 4; // a fast flick can skip up to four projects
export const TOUCH_SWIPE_FAST_SPEED = 2.4; // px/ms; medium and slow swipes still step once

/** How many project steps a release should take for this distance and (recent) pointer speed. */
export function touchSwipeSteps(distance: number, velocity: number): number {
  if (Math.abs(distance) < TOUCH_SWIPE_COMMIT) return 0;
  return Math.abs(velocity) >= TOUCH_SWIPE_FAST_SPEED ? TOUCH_SWIPE_MAX_STEPS : 1;
}

/** The project reached from `from` after `steps` steps in the swipe direction. */
export function touchSwipeIndex(from: number, dir: 1 | -1, steps: number): number {
  const count = Math.min(Math.max(steps, 0), TOUCH_SWIPE_MAX_STEPS);
  return dir < 0 ? (from + count) % PROJECTS : (from - count + PROJECTS) % PROJECTS;
}

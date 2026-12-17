/*
  Shared motion values. The page-entry text and the turntable must stay on one clock,
  so duration, cleanup delay and the cubic-bezier are defined here rather than copied
  into the CSS, HomeView and the 3D scene.
*/
import { cubicBezier } from 'motion';

export const EASE_SWIFT = [0.23, 0.88, 0.26, 0.92] as const;
export const EASE_SWIFT_CSS = `cubic-bezier(${EASE_SWIFT.join(', ')})`;
export const easeSwift = cubicBezier(...EASE_SWIFT);

/** Text mask entrance, turntable intro spin and the time before their paused state is cleared. */
export const INTRO_DURATION_MS = 1400;
export const INTRO_SPIN_MS = INTRO_DURATION_MS;
export const INTRO_CLEANUP_MS = INTRO_DURATION_MS + 100;
export const introMotionStyle = {
  '--intro-duration': `${INTRO_DURATION_MS}ms`,
  '--ease-swift': EASE_SWIFT_CSS,
} as const;

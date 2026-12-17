import { describe, expect, it } from 'vitest';
import {
  TOUCH_SWIPE_COMMIT,
  TOUCH_SWIPE_FAST_SPEED,
  TOUCH_SWIPE_MAX_STEPS,
  touchSwipeIndex,
  touchSwipeSteps,
} from '../../src/components/carousel/swipe';

describe('touchSwipeSteps', () => {
  it('keeps medium and slow swipes to one project', () => {
    expect(touchSwipeSteps(-TOUCH_SWIPE_COMMIT, 0)).toBe(1);
    expect(touchSwipeSteps(-180, 1.8)).toBe(1);
    expect(touchSwipeSteps(180, TOUCH_SWIPE_FAST_SPEED - 0.01)).toBe(1);
  });

  it('snaps back for a short gesture even when it was fast', () => {
    expect(touchSwipeSteps(TOUCH_SWIPE_COMMIT - 0.01, 20)).toBe(0);
    expect(touchSwipeSteps(0, 20)).toBe(0);
  });

  it('lets a fast flick skip up to four projects', () => {
    expect(touchSwipeSteps(-TOUCH_SWIPE_COMMIT, TOUCH_SWIPE_FAST_SPEED)).toBe(TOUCH_SWIPE_MAX_STEPS);
    expect(touchSwipeSteps(-180, 9)).toBe(TOUCH_SWIPE_MAX_STEPS);
    expect(touchSwipeSteps(320, 9)).toBe(TOUCH_SWIPE_MAX_STEPS);
  });
});

describe('touchSwipeIndex', () => {
  it('moves forward on left swipes and backward on right swipes', () => {
    expect(touchSwipeIndex(0, -1, 1)).toBe(1);
    expect(touchSwipeIndex(0, 1, 1)).toBe(11);
  });

  it('goes from project 01 directly to 05 with a four-step fast swipe', () => {
    expect(touchSwipeIndex(0, -1, TOUCH_SWIPE_MAX_STEPS)).toBe(4);
    expect(touchSwipeIndex(0, 1, TOUCH_SWIPE_MAX_STEPS)).toBe(8);
  });

  it('wraps both ways without going past four steps', () => {
    expect(touchSwipeIndex(10, -1, 4)).toBe(2);
    expect(touchSwipeIndex(2, 1, 4)).toBe(10);
    expect(touchSwipeIndex(0, -1, 99)).toBe(4);
  });
});

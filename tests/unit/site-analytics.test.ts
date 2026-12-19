import { describe, expect, it } from 'vitest';
import { googleAnalyticsId } from '../../src/data/site';

describe('googleAnalyticsId', () => {
  it('is one valid GA4 id, not the old placeholder or double-prefixed id', () => {
    expect(googleAnalyticsId).toBe('G-G8XXM03NPS');
    expect(googleAnalyticsId).toMatch(/^G-[A-Z0-9]{10}$/);
    expect(googleAnalyticsId).not.toBe('G-XXXXXXXXXX');
    expect(googleAnalyticsId).not.toMatch(/^G-G-/);
  });
});

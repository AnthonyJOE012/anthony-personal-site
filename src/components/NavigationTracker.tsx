'use client';
/*
  Counts page changes inside the site, so "< back" knows whether stepping back stays on the
  site (like Back in the Figma prototype) or should go home instead (page opened from outside).
*/
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

let last: string | null = null;
let steps = 0;

export function canStepBack(): boolean {
  return steps > 0;
}

export default function NavigationTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (last !== null && last !== pathname) steps += 1;
    last = pathname;
  }, [pathname]);
  return null;
}

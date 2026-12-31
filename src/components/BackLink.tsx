'use client';
/*
  Figma "< back" (top left of every sub page): goes back one step like the browser, so the
  home carousel is where it was; opened from outside the site, it goes to the home page.
*/
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import type { Locale } from '@/data/projects';
import { localePath, ui } from '@/i18n/ui';
import { canStepBack } from './NavigationTracker';

export default function BackLink({ locale, className }: { locale: Locale; className?: string }) {
  const router = useRouter();
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (canStepBack()) {
      e.preventDefault();
      router.back();
    }
  };
  return (
    <Link className={['link', className].filter(Boolean).join(' ')} href={localePath(locale, '/')} onClick={onClick}>
      {'< '}<span>{ui[locale].back}</span>
    </Link>
  );
}

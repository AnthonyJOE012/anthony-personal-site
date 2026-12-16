'use client';
/*
  The carousel as used on the site: project links use Next.js navigation (no full page load),
  and the three project pages are fetched in the background so a click opens them at once.
  HomeCarousel itself stays free of Next.js so the Figma code layer can reuse it.
*/
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { projectHref, projects } from '@/data/projects';
import HomeCarousel, { type HomeCarouselProps } from './HomeCarousel';

export default function SiteCarousel(props: Omit<HomeCarouselProps, 'onNavigate'>) {
  const router = useRouter();
  const locale = props.locale ?? 'en';
  useEffect(() => {
    for (const href of new Set(projects.map((p) => projectHref(p, locale)))) router.prefetch(href);
  }, [router, locale]);
  return <HomeCarousel {...props} onNavigate={(href) => router.push(href)} />;
}

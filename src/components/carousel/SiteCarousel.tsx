'use client';
/*
  The carousel as used on the site: project links use Next.js navigation (no full page load),
  and destination pages are prefetched during idle time after hydration. This must not depend
  on the 3D scene: reduced motion, Save-Data and no-WebGL visits use the static poster and still
  need quick page links.
  HomeCarousel itself stays free of Next.js so the Figma code layer can reuse it.
*/
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { projectHref, projects } from '@/data/projects';
import { localePath, ui } from '@/i18n/ui';
import HomeCarousel, { type HomeCarouselProps } from './HomeCarousel';

export default function SiteCarousel(props: Omit<HomeCarouselProps, 'onNavigate' | 'onSceneReady'>) {
  const router = useRouter();
  const locale = props.locale ?? 'en';

  useEffect(() => {
    let cancelled = false;
    const prefetchDestinations = () => {
      if (cancelled) return;
      for (const key of Object.keys(ui[locale].nav)) {
        router.prefetch(localePath(locale, `/${key}/`));
      }
      for (const project of projects) {
        if (project.slug) router.prefetch(projectHref(project, locale));
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(prefetchDestinations, { timeout: 1000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }

    const timeoutId = window.setTimeout(prefetchDestinations, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [locale, router]);

  return (
    <HomeCarousel
      posterBase="/images/carousel/"
      {...props}
      onNavigate={(href) => router.push(href)}
    />
  );
}

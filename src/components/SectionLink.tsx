'use client';

import { useEffect, useRef, type MouseEvent } from 'react';
import { animate } from 'motion';

type Props = { href: string; className: string; children: string; lang?: string };

/** Scroll within the page without adding an extra step to the site's Back link. */
export default function SectionLink({ href, className, children, lang }: Props) {
  const cancel = useRef<() => void>(undefined);
  useEffect(() => () => cancel.current?.(), []);

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    event.preventDefault();
    cancel.current?.();

    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const top = window.scrollY + target.getBoundingClientRect().top - margin;
    const end = Math.max(0, Math.min(top, document.documentElement.scrollHeight - window.innerHeight));
    window.history.replaceState(window.history.state, '', href);
    if (event.detail === 0) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo(0, end);
      return;
    }

    const events = new AbortController();
    const animation = animate(window.scrollY, end, {
      duration: 0.4,
      ease: [0.215, 0.61, 0.355, 1],
      onUpdate: (y) => window.scrollTo(0, y),
      onComplete: () => events.abort(),
    });
    const stop = () => {
      animation.stop();
      events.abort();
    };
    cancel.current = stop;
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'resize']) {
      window.addEventListener(type, stop, { passive: true, signal: events.signal });
    }
  }

  return <a href={href} className={className} lang={lang} onClick={onClick}>{children}</a>;
}

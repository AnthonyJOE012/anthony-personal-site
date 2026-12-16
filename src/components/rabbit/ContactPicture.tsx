'use client';
/*
  The rabbit of the contact page as the Blender render itself (GrandSaut, 4:3 with a transparent
  background), placed where the picture sits in the Figma frame. It is in the HTML, so it shows
  without JavaScript; with it, the picture drifts a little against the pointer.
*/
import { useEffect, useRef } from 'react';
import styles from './rabbit.module.css';

export default function ContactPicture() {
  const frame = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = frame.current;
    const img = picture.current;
    if (!el || !img) return;
    // still on its way: fade it in when it arrives
    if (!img.complete) {
      img.dataset.loading = '';
      const done = () => delete img.dataset.loading;
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let request = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      if (reduced.matches || e.pointerType === 'touch') return;
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
      request ||= requestAnimationFrame(() => {
        request = 0;
        el.style.setProperty('--px', x.toFixed(3));
        el.style.setProperty('--py', y.toFixed(3));
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(request);
    };
  }, []);

  return (
    <div ref={frame} className={styles.frame} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimizer */}
      <img
        ref={picture}
        className={styles.picture}
        src="/images/grandsaut-1600.webp"
        srcSet="/images/grandsaut-1600.webp 1600w, /images/grandsaut-3200.webp 3200w"
        sizes="111vw"
        width={3200}
        height={2400}
        alt=""
        decoding="async"
        fetchPriority="high"
        draggable={false}
      />
    </div>
  );
}

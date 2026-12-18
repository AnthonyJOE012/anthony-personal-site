'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  POINTER_CONTROLS,
  clearPointerMagnetOffset,
  getPointerMagnetOffset,
  isPointerMagnetPaused,
  setPointerMagnetOffset,
} from './pointerMagnet';

function action(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>(POINTER_CONTROLS) : null;
}

/** Pull only the nearest control. Measure from its resting box, not the animated position. */
function attract(scope: Element, x: number, y: number, previous: HTMLElement | null) {
  let nearest: HTMLElement | null = null;
  let distance = 48;
  let tx = 0;
  let ty = 0;

  for (const item of scope.querySelectorAll<HTMLElement>(POINTER_CONTROLS)) {
    if (isPointerMagnetPaused(item)) continue;
    const box = item.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const { x: px, y: py } = getPointerMagnetOffset(item);
    const dx = x - box.left - box.width / 2 + (px || 0);
    const dy = y - box.top - box.height / 2 + (py || 0);
    const d = Math.hypot(Math.max(0, Math.abs(dx) - box.width / 2), Math.max(0, Math.abs(dy) - box.height / 2));
    if (d >= distance) continue;

    nearest = item;
    distance = d;
    const pull = (1 - d / 48) ** 2;
    tx = Math.tanh(dx / (box.width * 0.45 + 10)) * Math.min(12, box.height * 0.27) * pull;
    ty = Math.tanh(dy / (box.height * 0.6 + 8)) * Math.min(8, box.height * 0.2) * pull;
  }
  if (previous && previous !== nearest) clearPointerMagnetOffset(previous);
  if (nearest) setPointerMagnetOffset(nearest, tx, ty);
  return nearest;
}

export default function PointerEffects() {
  const pathname = usePathname();
  useEffect(() => {
    const dot = document.createElement('div');
    dot.className = 'cursor-dot';
    dot.setAttribute('aria-hidden', 'true');
    const mouse = matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let pulled: HTMLElement | null = null;
    let pressed: HTMLElement | null = null;
    let releaseTimer = 0;
    let frame = 0;

    function linkAt(target: EventTarget | null) {
      return target instanceof Element ? target.closest<HTMLElement>('.link') : null;
    }

    /** The radial text fill starts where the pointer enters the link, not at its centre. */
    function setLinkOrigin(e: PointerEvent) {
      const link = linkAt(e.target);
      if (!link) return;
      if (e.type === 'pointerover' && linkAt(e.relatedTarget) === link) return;
      const box = link.getBoundingClientRect();
      link.style.setProperty('--link-origin-x', `${e.clientX - box.left}px`);
      link.style.setProperty('--link-origin-y', `${e.clientY - box.top}px`);
    }

    function clearLinkOrigin(e: PointerEvent) {
      const link = linkAt(e.target);
      if (!link || linkAt(e.relatedTarget) === link) return;
      link.style.removeProperty('--link-origin-x');
      link.style.removeProperty('--link-origin-y');
    }

    function release() {
      clearTimeout(releaseTimer);
      pressed?.removeAttribute('data-pressed');
      pressed = null;
    }

    function resetPull() {
      cancelAnimationFrame(frame);
      pulled?.style.removeProperty('translate');
      pulled = null;
    }

    function reset() {
      release();
      resetPull();
      dot.remove();
    }

    function move(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || !mouse.matches) return;
      const scope = document.querySelector('dialog[open]') ?? document.body;
      if (dot.parentElement !== scope) scope.appendChild(dot);
      dot.style.translate = `calc(${e.clientX}px - 50%) calc(${e.clientY}px - 50%)`;
      dot.hidden = e.target instanceof Element && !!e.target.closest('input,textarea,[contenteditable]');
      const over = action(e.target);
      dot.classList.toggle('is-small', !!over);
      if (over && pressed && pressed !== over) release();
      if (dot.hidden || e.buttons || reduced.matches) return resetPull();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        pulled = attract(scope, e.clientX, e.clientY, pulled);
      });
    }

    function press(e: PointerEvent) {
      if (e.pointerType !== 'mouse') reset();
      release();
      if (e.button !== 0) return;
      pressed = action(e.target);
      pressed?.setAttribute('data-pressed', '');
    }

    function up(e: PointerEvent) {
      if (pressed) releaseTimer = window.setTimeout(release, e.pointerType === 'touch' ? 520 : 400);
    }

    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    document.addEventListener('pointermove', move, options);
    document.addEventListener('pointerover', setLinkOrigin, options);
    document.addEventListener('pointerout', clearLinkOrigin, options);
    document.addEventListener('pointerdown', press, options);
    document.addEventListener('pointerdown', setLinkOrigin, options);
    document.addEventListener('pointerup', up, options);
    document.addEventListener('pointercancel', reset, options);
    document.documentElement.addEventListener('pointerleave', reset, options);
    document.addEventListener('toggle', reset, { ...options, capture: true });
    document.addEventListener('scroll', resetPull, { ...options, capture: true });
    window.addEventListener('blur', reset, options);
    window.addEventListener('resize', reset, options);
    reduced.addEventListener('change', reset, options);
    mouse.addEventListener('change', reset, options);
    return () => {
      events.abort();
      reset();
    };
  }, [pathname]);

  return null;
}

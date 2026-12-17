'use client';

import { layoutNextLine, prepareWithSegments, type LayoutCursor, type PreparedTextWithSegments } from '@chenglou/pretext';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { Locale } from '@/data/projects';
import { clearPointerMagnetOffset, pausePointerMagnet } from '@/components/pointerMagnet';
import styles from './about.module.css';

type Point = { x: number; y: number };
type Metrics = {
  prepared: PreparedTextWithSegments;
  width: number;
  line: number;
  card: { x: number; y: number; width: number; height: number };
};
type Fragment = { text: string; top: number; left: number; width: number };
type Piece = { text: string; sentence: number };
type Run = Fragment & { pieces: Piece[] };
type Drag = {
  id: number;
  anchorX: number;
  anchorY: number;
  lastTime: number;
  vx: number;
  vy: number;
};
const center = { x: 0, y: 0 };
/** Text flow and pointer hit-testing both use this inset from every photo edge. */
const AVOID_INSET = 0.045;
/** A lightly underdamped spring: quick return, tiny bounce. */
const RETURN_STIFFNESS = 220;
const RETURN_DAMPING = 19;

// Each baseline gets either a whole line or two separate runs in reading order.
// Advance the same Pretext cursor through both, leaving narrow gaps empty rather
// than breaking an English word across opposite sides of the portrait.
function flow({ prepared, width, line, card }: Metrics, offset: Point) {
  const parts: Fragment[] = [];
  const gap = line * 0.24;
  const inset = Math.min(card.width, card.height) * AVOID_INSET;
  const left = card.x + offset.x + inset - gap;
  const right = card.x + offset.x + card.width - inset + gap;
  const top = card.y + offset.y + inset;
  const bottom = top + card.height - 2 * inset;
  let cursor: LayoutCursor | undefined;
  for (let y = 0; ; y += line) {
    const overlaps = y + line > top && y < bottom;
    const ranges = overlaps ? [[0, left], [right, width]] : [[0, width]];
    for (const [start, end] of ranges) {
      const room = end - start;
      if (room < line) continue;
      const next = layoutNextLine(prepared, room - 1, cursor);
      if (!next) return parts;
      if (overlaps && (next.end.graphemeIndex > 0 || next.width > room)) continue;
      parts.push({ text: next.text, top: y, left: start, width: room });
      cursor = next.end;
    }
  }
}

/*
  The paragraph is laid out as one continuous stream, then its line runs are split at the
  sentence boundaries so each sentence can be hovered. Pretext trims some spaces at a line
  break, so find each run in the joined text instead of assuming the lengths line up.
*/
function withSentences(parts: Fragment[], sentences: readonly string[], locale: Locale): Run[] {
  const separator = locale === 'en' ? ' ' : '';
  const chunks = sentences.map((sentence, index) => index === sentences.length - 1 ? sentence : sentence + separator);
  const text = chunks.join('');
  const ends: number[] = [];
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.length;
    ends.push(total);
  }
  let searchFrom = 0;
  let sentence = 0;
  return parts.map((part) => {
    const start = text.indexOf(part.text, searchFrom);
    if (start < 0) return { ...part, pieces: [{ text: part.text, sentence: 0 }] };
    searchFrom = start + part.text.length;
    while (sentence < ends.length - 1 && start >= ends[sentence]) sentence++;
    const pieces: Piece[] = [];
    let offset = 0;
    while (offset < part.text.length) {
      while (sentence < ends.length - 1 && start + offset >= ends[sentence]) sentence++;
      const take = Math.min(part.text.length - offset, ends[sentence] - start - offset);
      if (take <= 0) break;
      pieces.push({ text: part.text.slice(offset, offset + take), sentence });
      offset += take;
    }
    return { ...part, pieces };
  });
}

export default function FlowingBio({ sentences, locale }: { sentences: readonly string[]; locale: Locale }) {
  const area = useRef<HTMLDivElement>(null);
  const portrait = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  const offsetRef = useRef<Point>(center);
  const returnFrame = useRef(0);
  const [metrics, setMetrics] = useState<Metrics>();
  const [offset, setOffset] = useState(center);
  const [hoveredSentence, setHoveredSentence] = useState<number | null>(null);
  const text = sentences.join(locale === 'en' ? ' ' : '');

  useLayoutEffect(() => {
    const box = area.current!;
    const card = portrait.current!;
    function measure() {
      const css = getComputedStyle(box);
      const width = box.getBoundingClientRect().width;
      const line = parseFloat(css.lineHeight);
      if (!line || width < line) return;
      const font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const prepared = prepareWithSegments(text, font, { letterSpacing: parseFloat(css.letterSpacing) || 0 });
      setMetrics({
        prepared, width, line,
        card: { x: card.offsetLeft, y: card.offsetTop, width: card.offsetWidth, height: card.offsetHeight },
      });
      offsetRef.current = center;
      setOffset(center);
      window.cancelAnimationFrame(returnFrame.current);
      returnFrame.current = 0;
      pausePointerMagnet(portrait.current, false);
    }
    measure();
    // The card scales with the viewport. Observing the paragraph instead would
    // reset the drag on every change in line count.
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(returnFrame.current);
    };
  }, [text]);

  function setPoint(next: Point) {
    offsetRef.current = next;
    setOffset(next);
  }

  function move(x: number, y: number) {
    if (!metrics) return;
    const { width, card, line } = metrics;
    const margin = Math.min((window.innerWidth - width) / 2 - 12, line);
    const maxY = Math.max(0, area.current!.clientHeight - card.y - card.height);
    setPoint({
      x: Math.max(-card.x - margin, Math.min(width + margin - card.width - card.x, x)),
      y: Math.max(-card.y - line * 0.45, Math.min(maxY, y)),
    });
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const photo = event.currentTarget;
    const box = photo.getBoundingClientRect();
    const inset = Math.min(box.width, box.height) * AVOID_INSET;
    if (
      event.clientX < box.left + inset ||
      event.clientX > box.right - inset ||
      event.clientY < box.top + inset ||
      event.clientY > box.bottom - inset
    ) return;

    window.cancelAnimationFrame(returnFrame.current);
    returnFrame.current = 0;
    clearPointerMagnetOffset(photo);
    photo.dataset.dragging = '';
    pausePointerMagnet(photo, true);
    photo.setPointerCapture(event.pointerId);
    const now = performance.now();
    drag.current = {
      id: event.pointerId,
      anchorX: event.pageX - offsetRef.current.x,
      anchorY: event.pageY - offsetRef.current.y,
      lastTime: now,
      vx: 0,
      vy: 0,
    };
  }

  function returnToCenter(vx = 0, vy = 0) {
    window.cancelAnimationFrame(returnFrame.current);
    returnFrame.current = 0;
    const photo = portrait.current;
    const from = offsetRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = Math.hypot(vx, vy);
    if (reduced || (Math.abs(from.x) < 0.01 && Math.abs(from.y) < 0.01 && speed < 20)) {
      pausePointerMagnet(photo ?? null, false);
      setPoint(center);
      return;
    }

    pausePointerMagnet(photo ?? null, true);
    let x = from.x;
    let y = from.y;
    let dx = Math.max(-1600, Math.min(1600, vx));
    let dy = Math.max(-1600, Math.min(1600, vy));
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        dx += (-RETURN_STIFFNESS * x - RETURN_DAMPING * dx) * h;
        dy += (-RETURN_STIFFNESS * y - RETURN_DAMPING * dy) * h;
        x += dx * h;
        y += dy * h;
      }
      if (Math.abs(x) < 0.08 && Math.abs(y) < 0.08 && Math.hypot(dx, dy) < 4) {
        returnFrame.current = 0;
        pausePointerMagnet(photo ?? null, false);
        setPoint(center);
        return;
      }
      setPoint({ x, y });
      returnFrame.current = window.requestAnimationFrame(tick);
    };
    returnFrame.current = window.requestAnimationFrame(tick);
  }

  function onKey(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 48 : 12;
    let dx = 0;
    let dy = 0;
    if (event.key === 'ArrowLeft') dx = -step;
    else if (event.key === 'ArrowRight') dx = step;
    else if (event.key === 'ArrowUp') dy = -step;
    else if (event.key === 'ArrowDown') dy = step;
    else if (event.key === 'Home' || event.key === 'Enter') {
      returnToCenter();
      event.preventDefault();
      return;
    } else return;

    window.cancelAnimationFrame(returnFrame.current);
    returnFrame.current = 0;
    pausePointerMagnet(portrait.current, true);
    move(offsetRef.current.x + dx, offsetRef.current.y + dy);
    event.preventDefault();
  }

  function onKeyUp(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key.startsWith('Arrow')) returnToCenter();
  }

  const parts = useMemo(
    () => metrics ? withSentences(flow(metrics, offset), sentences, locale) : null,
    [metrics, offset, sentences, locale],
  );
  const height = metrics && Math.max(
    (parts?.at(-1)?.top ?? 0) + metrics.line,
    metrics.card.y + offset.y + metrics.card.height,
  );

  return (
    <div
      ref={area}
      className={styles.bio}
      style={{ height }}
    >
      <p>
        <span className={parts ? 'visually-hidden' : undefined}>{text}</span>
        {parts?.map(({ pieces, ...position }, index) => (
          <span key={index} aria-hidden="true" className={styles.run} style={position}>
            {pieces.map((piece, pieceIndex) => (
              <span
                key={pieceIndex}
                className={`${styles.sentence}${hoveredSentence !== null && hoveredSentence !== piece.sentence ? ` ${styles.sentenceMuted}` : ''}`}
                data-sentence={piece.sentence}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setHoveredSentence(piece.sentence);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType !== 'mouse') return;
                  const next = event.relatedTarget instanceof Element
                    ? event.relatedTarget.closest('[data-sentence]')
                    : null;
                  if (next?.getAttribute('data-sentence') === String(piece.sentence)) return;
                  setHoveredSentence((current) => current === piece.sentence ? null : current);
                }}
              >
                {piece.text}
              </span>
            ))}
          </span>
        ))}
      </p>
      <button
        type="button"
        ref={portrait}
        data-portrait=""
        className={styles.photo}
        style={{
          '--drag-x': `${offset.x}px`,
          '--drag-y': `${offset.y}px`,
          visibility: metrics ? 'visible' : 'hidden',
        } as CSSProperties}
        aria-label={locale === 'en'
          ? 'Anthony. Drag the photo; it returns to the center when released.'
          : 'Anthony。拖动照片，松开后回到原位。'}
        onPointerDown={start}
        onPointerMove={(event) => {
          const d = drag.current;
          if (!d || d.id !== event.pointerId) return;
          const now = performance.now();
          const dt = now - d.lastTime;
          const previous = offsetRef.current;
          move(event.pageX - d.anchorX, event.pageY - d.anchorY);
          const next = offsetRef.current;
          if (dt > 0) {
            d.vx = d.vx * 0.55 + ((next.x - previous.x) / dt) * 1000 * 0.45;
            d.vy = d.vy * 0.55 + ((next.y - previous.y) / dt) * 1000 * 0.45;
          }
          d.lastTime = now;
        }}
        onLostPointerCapture={(event) => {
          const d = drag.current;
          if (!d || d.id !== event.pointerId) return;
          drag.current = null;
          event.currentTarget.removeAttribute('data-dragging');
          const idle = performance.now() - d.lastTime > 110;
          returnToCenter(idle ? 0 : d.vx, idle ? 0 : d.vy);
        }}
        onKeyDown={onKey}
        onKeyUp={onKeyUp}
        onClick={(event) => { if (event.detail === 0) returnToCenter(); }}
        onDoubleClick={() => returnToCenter()}
      >
        <img src="/images/anthony.webp" width="548" height="731" className={styles.image} draggable={false} alt="" />
        <span className={styles.signature}>Anthony</span>
      </button>
    </div>
  );
}

'use client';

import { layoutNextLine, prepareWithSegments, type LayoutCursor, type PreparedTextWithSegments } from '@chenglou/pretext';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Locale } from '@/data/projects';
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
const center = { x: 0, y: 0 };

// Each baseline gets either a whole line or two separate runs in reading order.
// Advance the same Pretext cursor through both, leaving narrow gaps empty rather
// than breaking an English word across opposite sides of the portrait.
function flow({ prepared, width, line, card }: Metrics, offset: Point) {
  const parts: Fragment[] = [];
  const gap = line * 0.24;
  const left = card.x + offset.x - gap;
  const right = left + card.width + 2 * gap;
  const top = card.y + offset.y;
  let cursor: LayoutCursor | undefined;
  for (let y = 0; ; y += line) {
    const overlaps = y + line > top && y < top + card.height;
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
  const drag = useRef<(Point & { id: number }) | null>(null);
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
      setOffset(center);
    }
    measure();
    // The card scales with the viewport. Observing the paragraph instead would
    // reset the drag on every change in line count.
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [text]);

  function move(x: number, y: number) {
    if (!metrics) return;
    const { width, card, line } = metrics;
    const margin = Math.min((window.innerWidth - width) / 2 - 12, line);
    const maxY = Math.max(0, area.current!.clientHeight - card.y - card.height);
    setOffset({
      x: Math.max(-card.x - margin, Math.min(width + margin - card.width - card.x, x)),
      y: Math.max(-card.y - line * 0.45, Math.min(maxY, y)),
    });
  }

  function resetFollow() {
    const photo = portrait.current;
    if (!photo) return;
    photo.style.setProperty('--follow-x', '0px');
    photo.style.setProperty('--follow-y', '0px');
  }

  // A small pointer offset while hovering the paragraph; the layout (and the text flow)
  // only depends on offset, so this cannot move words until the portrait is dragged.
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || drag.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      resetFollow();
      return;
    }
    const box = area.current?.getBoundingClientRect();
    const photo = portrait.current;
    if (!box || !photo || !box.width || !box.height) return;
    const x = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / (box.width / 2)));
    const y = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / (box.height / 2)));
    photo.style.setProperty('--follow-x', `${(x * 5).toFixed(1)}px`);
    photo.style.setProperty('--follow-y', `${(y * 3).toFixed(1)}px`);
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    resetFollow();
    event.currentTarget.dataset.dragging = '';
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.pageX - offset.x, y: event.pageY - offset.y };
  }

  function onKey(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 48 : 12;
    switch (event.key) {
      case 'ArrowLeft': move(offset.x - step, offset.y); break;
      case 'ArrowRight': move(offset.x + step, offset.y); break;
      case 'ArrowUp': move(offset.x, offset.y - step); break;
      case 'ArrowDown': move(offset.x, offset.y + step); break;
      case 'Home': setOffset(center); break;
      default: return;
    }
    event.preventDefault();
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
      onPointerMove={followPointer}
      onPointerLeave={resetFollow}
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
        style={{ translate: `${offset.x}px ${offset.y}px`, visibility: metrics ? 'visible' : 'hidden' }}
        aria-label={locale === 'en'
          ? 'Anthony. Drag, or use the arrow keys, to move the photo. Press Enter to reset.'
          : 'Anthony。拖动照片或用方向键移动，按回车键复位。'}
        onPointerDown={start}
        onPointerMove={(event) => {
          if (drag.current?.id === event.pointerId) {
            move(event.pageX - drag.current.x, event.pageY - drag.current.y);
          }
        }}
        onLostPointerCapture={(event) => {
          drag.current = null;
          event.currentTarget.removeAttribute('data-dragging');
          resetFollow();
        }}
        onKeyDown={onKey}
        onClick={(event) => { if (event.detail === 0) setOffset(center); }}
        onDoubleClick={() => setOffset(center)}
      >
        <img src="/images/anthony.webp" width="548" height="731" className={styles.image} draggable={false} alt="" />
        <span className={styles.signature}>Anthony</span>
      </button>
    </div>
  );
}

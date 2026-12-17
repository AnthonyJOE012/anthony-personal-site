'use client';
/*
  Figma contact "email": the big word copies the address; the small text beside it says
  "copied" for 1.6 s. Without clipboard access it falls back to opening the mail app.
*/
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/data/projects';
import { ui } from '@/i18n/ui';

export default function CopyEmail({
  locale,
  email,
  label,
  labelLang,
  className,
  detailClassName,
}: {
  locale: Locale;
  email: string;
  label: string;
  /** language of the big word, when it differs from the page's */
  labelLang?: string;
  className?: string;
  detailClassName?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  const words = ui[locale].emailCopy;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={copy} title={words.hint} lang={labelLang}>
        {label}
      </button>
      <span className={detailClassName} aria-live="polite">
        {copied ? words.copied : email}
      </span>
    </>
  );
}

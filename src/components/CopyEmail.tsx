'use client';
/*
  Figma contact "email": the big word copies the address; the small text beside it says
  "copied" for 1.6 s. Without clipboard access it falls back to opening the mail app.
*/
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/data/projects';

const words = {
  en: { copy: 'click to copy', copied: 'copied, on your clipboard' },
  zh: { copy: '点一下复制', copied: '已复制到剪贴板' },
};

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
      <button type="button" className={className} onClick={copy} title={words[locale].copy} lang={labelLang}>
        {label}
      </button>
      <span className={detailClassName} aria-live="polite">
        {copied ? words[locale].copied : email}
      </span>
    </>
  );
}

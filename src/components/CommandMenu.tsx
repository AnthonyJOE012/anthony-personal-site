'use client';

import { Command } from 'cmdk';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { projectHref, projects, type Locale } from '@/data/projects';
import { email } from '@/data/site';
import { localePath, switchLocalePath, ui } from '@/i18n/ui';
import styles from './CommandMenu.module.css';

const copy = {
  en: {
    title: 'Command menu', search: 'Search pages, projects, actions…', short: 'Search…', close: 'close',
    home: 'home', pages: 'pages', projects: 'projects', actions: 'actions', empty: 'No results',
    email: 'copy email', copied: 'copied, on your clipboard', language: 'switch to 中文',
  },
  zh: {
    title: '命令菜单', search: '搜索页面、项目、操作…', short: '搜索…', close: '关闭',
    home: '首页', pages: '页面', projects: '项目', actions: '操作', empty: '没有找到结果',
    email: '复制邮箱', copied: '已复制到剪贴板', language: '切换到 English',
  },
};
const pages = ['home', 'work', 'craft', 'about', 'contact'] as const;
const OpenMenu = createContext<() => void>(() => {});

export function MenuButton({ children }: { children: string }) {
  const open = useContext(OpenMenu);
  return <button type="button" className="link" aria-haspopup="dialog" onClick={open}>{children}</button>;
}

export function MenuProvider({ locale, children }: { locale: Locale; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return;
      const find = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f';
      const slash = event.key === '/' && !event.metaKey && !event.ctrlKey;
      if (!find && !slash) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]')) {
        if (!find || !event.target.closest('[cmdk-root]')) return;
      }
      event.preventDefault();
      if (!event.repeat) setOpen((value) => !value);
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  return (
    <OpenMenu.Provider value={() => setOpen(true)}>
      {children}
      {open && <Menu locale={locale} pathname={children ? pathname : ''} close={() => setOpen(false)} />}
    </OpenMenu.Provider>
  );
}

function Menu({ locale, pathname, close }: { locale: Locale; pathname: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const t = copy[locale];
  const mobile = matchMedia('(max-width: 899px)').matches;
  const current = !pathname || pathname.endsWith('/') ? pathname : pathname + '/';

  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    input.current?.focus({ preventScroll: true });
    return () => panel.close();
  }, []);

  function visit(href: string) {
    close();
    if (!current) window.location.assign(href);
    else if (href !== current) router.push(href);
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      window.location.href = 'mailto:' + email;
    }
  }

  function changeLanguage() {
    const path = switchLocalePath(pathname, locale === 'en' ? 'zh' : 'en');
    window.location.assign(path + window.location.search + window.location.hash);
  }

  return (
    <dialog
      ref={dialog}
      className={styles.overlay}
      aria-label={t.title}
      onCancel={close}
      onWheel={(event) => event.stopPropagation()}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <Command label={t.title} className={styles.panel} defaultValue={current} loop>
        <div className={styles.search}>
          <Command.Input ref={input} placeholder={mobile ? t.short : t.search} aria-label={t.search} />
          <button type="button" onClick={close} aria-label={t.close}>{mobile ? t.close : 'esc'}</button>
        </div>
        <Command.List className={styles.list}>
          <Command.Empty className={styles.empty}>{t.empty}</Command.Empty>
          <Command.Group heading={t.pages} className={styles.group}>
            {pages.map((key) => {
              const href = localePath(locale, key === 'home' ? '/' : '/' + key + '/');
              const label = key === 'home' ? t.home : ui[locale].nav[key];
              return (
                <Command.Item className="link" key={key} value={href} keywords={[key, label]}
                  onSelect={() => visit(href)}>{label}</Command.Item>
              );
            })}
          </Command.Group>
          <Command.Group heading={t.projects} className={styles.group}>
            {projects.filter((p) => p.slug).map((p) => {
              const href = projectHref(p, locale);
              return (
                <Command.Item className="link" key={p.num} value={href}
                  keywords={[p.num, p.title.en, p.title.zh]} onSelect={() => visit(href)}>
                  {p.num} {p.title[locale]}
                </Command.Item>
              );
            })}
          </Command.Group>
          <Command.Group heading={t.actions} className={styles.group}>
            <Command.Item className="link" value="copy email" keywords={[email, copy.zh.email]} onSelect={copyAddress}>
              <span aria-live="polite">{copied ? t.copied : t.email}</span>
            </Command.Item>
            <Command.Item className="link" value="language" keywords={['switch', '中文', 'English', '切换语言']}
              onSelect={changeLanguage}>{t.language}</Command.Item>
          </Command.Group>
        </Command.List>
      </Command>
    </dialog>
  );
}

import clsx from 'clsx';
import { ChevronRight, LogOut, type LucideIcon } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';

import { t, tIn } from '@/lib/i18n';
import { SITE } from '@/lib/site';

import { BrandMark } from './SiteChrome';

// The wide-screen frame: a top bar of pills (brand, the main pages, tools, the person) and, for the admin,
// a rail of icons down the side for the rest of the pages. Phones keep the header, the menu and the bottom bar.

/** One page in the bar or the rail. */
export interface ShellLink {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Something waiting there (new orders, items in the cart). */
  count?: number;
}

/**
 * The highlight behind the open page's link, in a bar (sideways) or a rail (`vertical`). It slides to the link,
 * and its leading edge runs ahead of the other one, so it stretches like a drop on the way.
 * It lives inside the links' box, which must be positioned; `watch` is what moves it (the path, the chosen tab).
 * `target` picks the chosen thing: the open page's link unless told otherwise (a strip of buttons marks its own).
 */
export function SlideHighlight({ vertical, watch, target = 'a[aria-current="page"]' }: { vertical?: boolean; watch: string; target?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const last = useRef<number | null>(null);

  useLayoutEffect(() => {
    const mark = el.current;
    const box = mark?.parentElement;
    if (!mark || !box) return undefined;
    const place = () => {
      const link = box.querySelector<HTMLElement>(target);
      if (!link || box.clientWidth === 0) {
        mark.style.opacity = '0';
        last.current = null;
        return;
      }
      const start = vertical ? link.offsetTop : link.offsetLeft;
      const size = vertical ? link.offsetHeight : link.offsetWidth;
      const end = (vertical ? box.scrollHeight : box.scrollWidth) - start - size;
      const was = last.current;
      mark.dataset.go = was === null ? 'none' : start >= was ? 'on' : 'back';
      // Next door the back edge trails well behind; a long way off it keeps up, or the pill would stretch too far.
      const far = was === null ? 0 : Math.abs(start - was);
      mark.style.setProperty('--lag', `${Math.round(280 * Math.min(1, (vertical ? 90 : 170) / Math.max(far, 1)))}ms`);
      last.current = start;
      mark.style.opacity = '1';
      if (vertical) {
        mark.style.top = `${start}px`;
        mark.style.bottom = `${end}px`;
        mark.style.left = `${link.offsetLeft}px`;
        mark.style.right = `${box.clientWidth - link.offsetLeft - link.offsetWidth}px`;
      } else {
        mark.style.left = `${start}px`;
        mark.style.right = `${end}px`;
        mark.style.top = `${link.offsetTop}px`;
        mark.style.bottom = `${box.clientHeight - link.offsetTop - link.offsetHeight}px`;
        // A bar too narrow for its tabs scrolls: bring the open one into view.
        if (box.scrollWidth > box.clientWidth) link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    place();
    // The box changes size with the window; a link changes size when its count arrives.
    const resized = new ResizeObserver(place);
    resized.observe(box);
    for (const child of box.children) if (child !== mark) resized.observe(child);
    return () => resized.disconnect();
  }, [vertical, watch, target]);

  return <span ref={el} aria-hidden="true" className="slide-ind" data-axis={vertical ? 'y' : 'x'} />;
}

/** The top bar: the brand, the main pages as tabs, the tools, and the person at the end. */
export function DesktopBar({
  home,
  tabs,
  before,
  tools,
  person,
}: {
  home: string;
  tabs: ShellLink[];
  /** A pill between the brand and the tabs (the customer's delivery place). */
  before?: ReactNode;
  tools: ReactNode;
  person: ReactNode;
}) {
  const { pathname } = useLocation();
  return (
    <header className="hidden items-center gap-3 px-4 md:px-6 lg:flex">
      <NavLink to={home} end className="bar-pill gap-2.5 ps-[7px] pe-5" aria-label={SITE.name}>
        <BrandMark size={44} red className="rounded-full!" />
        <span className="bar-brand-name text-[17px] font-bold tracking-tight text-ink">{SITE.name}</span>
      </NavLink>
      {before}
      <nav className="bar-pill bar-tabs no-scrollbar mx-auto" aria-label={t('الرئيسية')} style={{ '--p': 1 } as CSSProperties}>
        <SlideHighlight watch={pathname} />
        {tabs.map((tab, i) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => clsx('bar-tab', isActive && 'on')} style={{ '--i': i } as CSSProperties}>
            {tIn('nav', tab.label)}
            {!!tab.count && <em>{tab.count}</em>}
          </NavLink>
        ))}
      </nav>
      <div className="bar-pill bar-tools gap-1 px-2" style={{ '--p': 2 } as CSSProperties}>
        {tools}
      </div>
      {person}
    </header>
  );
}

const PIN_KEY = 'sharm-admin-sidebar';

/**
 * The rail down the side: icons only until it is pointed at, when the names slide out over the page.
 * The button at its foot keeps it open, and the page makes room for it.
 */
export function Rail({ groups, onLogout }: { groups: ShellLink[][]; onLogout: () => void }) {
  const [open, setOpen] = useState(() => localStorage.getItem(PIN_KEY) === 'open');
  const [peek, setPeek] = useState(false);
  const { pathname } = useLocation();
  const wide = open || peek;
  let place = 0;

  return (
    <div className={clsx('rail-slot hidden lg:block', open && 'open')}>
      <aside
        className={clsx('rail', wide && 'wide')}
        aria-label={t('لوحة التحكم')}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setPeek(true)}
        onPointerLeave={() => setPeek(false)}
        // The keyboard opens it too; a click's focus does not hold it open after the pointer has left.
        onFocus={(e) => e.target.matches(':focus-visible') && setPeek(true)}
        onBlur={() => setPeek(false)}
      >
        <nav className="rail-group rail-main no-scrollbar" aria-label={t('لوحة التحكم')}>
          <SlideHighlight vertical watch={pathname} />
          {groups.map((links, g) => (
            // The groups are a fixed list: their place is their key.
            <div key={g} className="contents">
              {g > 0 && <span aria-hidden="true" className="rail-sep" />}
              {links.map((link) => {
                const label = tIn('nav', link.label);
                const i = place++;
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    aria-label={link.count ? `${label} (${link.count})` : label}
                    title={wide ? undefined : label}
                    className={({ isActive }) => clsx('rail-btn', isActive && 'on')}
                    style={{ '--i': i } as CSSProperties}
                  >
                    <span className="rail-ic">
                      <link.icon className="size-[21px]" />
                      {!!link.count && <i className="rail-dot" />}
                    </span>
                    <span className="rail-txt">{label}</span>
                    {!!link.count && <em className="rail-num">{link.count}</em>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="rail-group mt-auto" style={{ '--g': 1 } as CSSProperties}>
          <button type="button" className="rail-btn" onClick={onLogout} aria-label={t('خروج')} title={wide ? undefined : t('خروج')} style={{ '--i': place } as CSSProperties}>
            <span className="rail-ic">
              <LogOut className="size-5" />
            </span>
            <span className="rail-txt">{t('خروج')}</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-label={t('القائمة')}
            aria-pressed={open}
            style={{ '--i': place + 1 } as CSSProperties}
            onClick={(e) => {
              // Let go of the focus, or the folded rail would stay wide.
              e.currentTarget.blur();
              localStorage.setItem(PIN_KEY, open ? 'rail' : 'open');
              setOpen(!open);
              setPeek(false);
            }}
          >
            <span className={clsx('rail-ic rail-pin', open && 'open')}>
              <ChevronRight className="size-5 rtl:rotate-180" />
            </span>
            <span className="rail-txt">{t('القائمة')}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}

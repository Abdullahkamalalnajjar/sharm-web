import clsx from 'clsx';
import { Download, Instagram, Facebook, MessageCircle, Phone, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { APP_LINKS, CONTACT, SITE } from '@/lib/site';
import { t } from '@/lib/i18n';

const BANNER_KEY = 'sharm.appBanner.closed';

/** Brand mark: the genie-lamp logo in a rounded square. A shadow off the header, a faint ring on it. */
export function BrandMark({ size = 36, red, className }: { size?: number; red?: boolean; className?: string }) {
  return (
    <img
      src="/logo.png"
      alt=""
      width={size}
      height={size}
      // The opening screen flies its logo to this one (Boot.tsx).
      data-brand-mark=""
      className={clsx('shrink-0 rounded-[10px]', red ? 'shadow-brand' : 'ring-1 ring-line', className)}
      style={{ width: size, height: size }}
    />
  );
}

/** App-store badges: black pills in the style of the official ones. */
function AppleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 5.86c.63-.77 1.06-1.83.94-2.9-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.27z" />
    </svg>
  );
}

function PlayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="#34A853" d="M3.6 2.2c-.3.3-.4.7-.4 1.3v17c0 .6.1 1 .4 1.3l9.4-9.8z" />
      <path fill="#FBBC04" d="M16.2 15.3 13 12l3.2-3.3 3.8 2.2c1.1.6 1.1 1.6 0 2.2z" />
      <path fill="#EA4335" d="M16.2 15.3 13 12l-9.4 9.8c.4.4 1 .4 1.7 0z" />
      <path fill="#4285F4" d="M16.2 8.7 5.3 2.2c-.7-.4-1.3-.4-1.7 0L13 12z" />
    </svg>
  );
}

export function StoreBadges({ small, className }: { small?: boolean; className?: string }) {
  const badges = [
    { key: 'android', href: APP_LINKS.android, top: t('متاح على'), name: 'Google Play', Icon: PlayLogo },
    { key: 'ios', href: APP_LINKS.ios, top: t('حمّله من'), name: 'App Store', Icon: AppleLogo },
  ];
  return (
    <div className={clsx('flex flex-wrap items-center gap-2', className)}>
      {badges.map((b) => (
        <a
          key={b.key}
          href={b.href ?? '#get-app'}
          target={b.href ? '_blank' : undefined}
          rel={b.href ? 'noopener noreferrer' : undefined}
          className={clsx(
            'inline-flex items-center gap-1.5 rounded-[7px] border border-white/25 bg-black text-white transition-transform hover:-translate-y-px',
            small ? 'h-[30px] px-2' : 'h-10 px-2.5',
          )}
          dir="ltr"
        >
          <b.Icon className={small ? 'size-4' : 'size-5'} />
          <span className="flex flex-col leading-none text-left">
            <span className={clsx('font-medium', small ? 'text-[7px]' : 'text-[9px]')}>{b.top}</span>
            <span className={clsx('font-extrabold', small ? 'text-[11px]' : 'text-[14px]')}>{b.name}</span>
          </span>
        </a>
      ))}
    </div>
  );
}

/** The store link for this phone (App Store on iPhone/iPad, Google Play on Android), or null elsewhere. */
function deviceStoreLink(): string | null {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return APP_LINKS.ios;
  if (/Android/i.test(ua)) return APP_LINKS.android;
  return null;
}

/** Black strip above the header asking to use the mobile app. Closable for the session. */
export function AppBanner() {
  const [closed, setClosed] = useState(() => {
    try {
      return sessionStorage.getItem(BANNER_KEY) === '1';
    } catch {
      return false;
    }
  });
  if (closed) return null;
  const close = () => {
    setClosed(true);
    try {
      sessionStorage.setItem(BANNER_KEY, '1');
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="border-b border-line bg-surface-alt text-ink text-[0.76rem] sm:text-[0.85rem]" role="region" aria-label={t('حمّل التطبيق')}>
      <div className="container-site flex items-center gap-2.5 py-1.5 sm:py-2">
        <span className="grid size-[26px] sm:size-[30px] shrink-0 place-items-center rounded-[8px] sm:rounded-[9px] bg-brand text-white">
          <Smartphone className="size-4" />
        </span>
        <strong className="min-w-0 flex-1 truncate font-bold">
          <span className="hidden sm:inline">{t('اطلب من تطبيق {name}', { name: SITE.name })}</span>
          <span className="sm:hidden">{t('اطلب أسرع من تطبيق {name}', { name: SITE.name })}</span>
        </strong>
        <a
          href={deviceStoreLink() ?? '#get-app'}
          target={deviceStoreLink() ? '_blank' : undefined}
          rel={deviceStoreLink() ? 'noopener noreferrer' : undefined}
          className="lg:hidden inline-flex shrink-0 items-center gap-1 rounded-[10px] bg-brand px-2.5 py-1 text-[0.78rem] font-bold text-white hover:bg-brand-light"
        >
          <Download className="size-3.5" />
          {t('حمّل التطبيق')}
        </a>
        <StoreBadges small className="hidden lg:flex" />
        <button type="button" onClick={close} aria-label={t('إغلاق')} className="shrink-0 p-1 opacity-80 hover:opacity-100">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

function FooterTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-base font-extrabold text-ink">{children}</h2>;
}

export function SiteFooter() {
  const contact = [
    CONTACT.phone && { icon: Phone, label: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s/g, '')}`, ltr: true },
    CONTACT.whatsapp && { icon: MessageCircle, label: t('واتساب'), href: `https://wa.me/${CONTACT.whatsapp.replace(/\D/g, '')}` },
  ].filter(Boolean) as { icon: typeof Phone; label: string; href: string; ltr?: boolean }[];
  const social = [
    CONTACT.facebook && { icon: Facebook, label: 'Facebook', href: CONTACT.facebook },
    CONTACT.instagram && { icon: Instagram, label: 'Instagram', href: CONTACT.instagram },
  ].filter(Boolean) as { icon: typeof Facebook; label: string; href: string }[];

  return (
    <footer id="get-app" className="mt-4 border-t border-line bg-surface pt-8 pb-4 scroll-mt-20">
      <div className="container-site">
        <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
          <section className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <BrandMark size={40} red />
              <strong className="text-xl font-extrabold text-ink">{SITE.name}</strong>
            </div>
            <p className="mb-3 text-sm text-ink-2">{t(SITE.tagline)}</p>
            <p className="mb-2 text-sm font-semibold text-ink">{t(SITE.footerNote)}</p>
            <StoreBadges />
          </section>

          <section className="min-w-0">
            <FooterTitle>{t('تواصل معانا')}</FooterTitle>
            {contact.length === 0 ? (
              <p className="text-sm text-ink-3">{t('قريباً')}</p>
            ) : (
              <ul className="space-y-1.5">
                {contact.map((c) => (
                  <li key={c.href}>
                    <a href={c.href} className="inline-flex items-center gap-2 text-sm text-ink hover:text-brand-ink">
                      <c.icon className="size-4 text-ink-2" />
                      <span dir={c.ltr ? 'ltr' : undefined}>{c.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="min-w-0">
            <FooterTitle>{t('تابعنا')}</FooterTitle>
            {social.length === 0 ? (
              <p className="text-sm text-ink-3">{t('قريباً')}</p>
            ) : (
              <div className="flex gap-2">
                {social.map((s) => (
                  <a
                    key={s.href}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="grid size-[42px] place-items-center rounded-xl text-brand-ink hover:bg-brand/30"
                    style={{ background: 'color-mix(in srgb, var(--color-brand) 20%, transparent)' }}
                  >
                    <s.icon className="size-5" />
                  </a>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="mt-6 border-t border-line pt-4 text-center text-[13px] text-ink-2">
          <nav className="mb-2 flex flex-wrap justify-center gap-x-5 gap-y-2 font-semibold" aria-label={t('صفحات')}>
            <a href="#get-app" className="hover:text-brand-ink">
              {t('حمّل تطبيق {name}', { name: SITE.name })}
            </a>
            <Link to="/orders" className="hover:text-brand-ink">
              {t('طلباتي')}
            </Link>
            <Link to="/addresses" className="hover:text-brand-ink">
              {t('عناويني')}
            </Link>
            <Link to="/account" className="hover:text-brand-ink">
              {t('حسابي')}
            </Link>
          </nav>
          <span>
            © {SITE.year} {SITE.name} — {t('جميع الحقوق محفوظة')}
          </span>
        </div>
      </div>
    </footer>
  );
}

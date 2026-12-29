import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { errorMessage } from '@/api/client';
import { LanguageButton } from '@/components/layout/LanguagePicker';
import { ThemeButton } from '@/components/layout/ThemePicker';
import { Button, InlineError, TextField } from '@/components/ui';
import { t } from '@/lib/i18n';
import { homeFor } from '@/lib/session';
import { useAuth } from '@/store/auth';
import { useEntry } from '@/store/entry';

const TEST_ACCOUNTS = [
  { label: 'زبون', email: 'customer@sharm.app', password: 'Test123!' },
  { label: 'صاحب محل', email: 'owner@sharm.app', password: 'Test123!' },
  { label: 'مندوب', email: 'driver@sharm.app', password: 'Test123!' },
  { label: 'كاشير', email: 'cashier@sharm.app', password: 'Test123!' },
  { label: 'أدمن', email: 'admin@example.com', password: 'Admin123!' },
];

export function Logo() {
  return (
    <div className="flex flex-col items-center">
      <img src="/logo.png" alt="MARID Egypt" width={112} height={112} className="size-[112px] rounded-[32px] shadow-brand" />
      <h1 className="mt-4 text-[32px] font-black text-ink leading-tight">MARID Egypt</h1>
      <p className="text-ink-2 font-semibold">{t('أكل، سوبر ماركت، وصيدليات لحد باب البيت')}</p>
    </div>
  );
}

export function LoginPage() {
  const login = useAuth((s) => s.login);
  const enter = useEntry((s) => s.enter);
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes('@')) return setError(t('اكتب إيميل صحيح'));
    if (password.length < 6) return setError(t('الباسورد 6 حروف على الأقل'));
    setError(null);
    setLoading(true);
    try {
      const session = await login(email, password);
      // The logo covers the page while their home loads under it.
      enter(session.role);
      // Owners and admins land on their own home; customers go back to where they were.
      navigate(session.role === 'customer' ? location.state?.from ?? '/' : homeFor(session.role), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    // The whole screen, outside the site's shell (App.tsx). Two halves on wide screens: the brand from edge to
    // edge, and the form. One column (logo over the form) elsewhere.
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative isolate hidden flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-brand-light via-brand to-brand-dark p-12 text-center text-white lg:flex">
        <span aria-hidden="true" className="pointer-events-none absolute -start-24 -top-28 -z-10 size-[26rem] rounded-full bg-white/15 blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -end-20 -z-10 size-[30rem] rounded-full bg-accent/30 blur-3xl" />
        <img
          src="/logo.png"
          alt=""
          width={168}
          height={168}
          className="size-[184px] rounded-[48px] shadow-[0_28px_70px_rgb(0_0_0/0.4)] ring-1 ring-white/25"
        />
        <h1 className="mt-8 text-[52px] font-black leading-tight">MARID Egypt</h1>
        <p className="mt-2 max-w-md text-xl font-semibold text-white/85">{t('أكل، سوبر ماركت، وصيدليات لحد باب البيت')}</p>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),14px)] lg:px-10">
        {/* The shell's header is not here, so its two buttons are. */}
        <div className="flex items-center justify-end gap-1.5">
          <ThemeButton />
          <LanguageButton />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <form onSubmit={submit} className="relative isolate mt-8 lg:mt-0">
            {/* Two soft lights behind the card, for the glass to show. */}
            <span aria-hidden="true" className="pointer-events-none absolute -start-16 -top-12 -z-10 size-56 rounded-full bg-brand-light/55 blur-3xl" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-14 -end-14 -z-10 size-52 rounded-full bg-accent/30 blur-3xl" />
            <div className="glass-clear flex flex-col gap-3.5 rounded-[32px] p-6 sm:p-7">
              <h2 className="mb-1 text-center text-lg font-extrabold text-ink">{t('تسجيل الدخول')}</h2>
              <TextField
                name="email"
                type="email"
                autoComplete="email"
                placeholder={t('الإيميل')}
                ltr
                start={<Mail className="size-5" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="[&_input]:border-brand-dark/15 [&_input]:bg-white/45 dark:[&_input]:border-white/20 dark:[&_input]:bg-white/[0.07]"
              />
              <TextField
                name="password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder={t('الباسورد')}
                ltr
                start={<Lock className="size-5" />}
                end={
                  <button type="button" onClick={() => setShow((v) => !v)} aria-label={t('إظهار الباسورد')} className="hover:text-ink">
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="[&_input]:border-brand-dark/15 [&_input]:bg-white/45 dark:[&_input]:border-white/20 dark:[&_input]:bg-white/[0.07]"
              />
              {error && <InlineError message={error} />}
              <Button type="submit" block loading={loading} className="mt-2">
                {t('تسجيل الدخول')}
              </Button>
            </div>
          </form>

          <div className="mt-3 flex flex-col items-center gap-1">
            <Link to="/signup" className="text-sm font-bold text-brand-ink hover:underline py-2">
              {t('معندكش حساب؟ سجّل دلوقتي')}
            </Link>
            <Link to="/" className="text-sm font-bold text-ink-2 hover:text-ink py-1">
              {t('تصفح من غير حساب')}
            </Link>
          </div>

          <p className="mt-8 text-center text-sm font-semibold text-ink-3">{t('حسابات التجربة')}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {TEST_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                onClick={() => {
                  setEmail(a.email);
                  setPassword(a.password);
                }}
                className="glass-clear h-9 rounded-full px-4 text-[13px] font-bold text-ink shadow-none! transition-colors hover:bg-surface-alt"
              >
                {t(a.label)}
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

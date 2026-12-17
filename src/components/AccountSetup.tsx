import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { analytics } from '../lib/analytics.js';
import { withTimeout } from '../lib/utils.js';
import { MillionsNestLogo } from './MillionsNestLogo.js';
import { MusicScaleEntryBrand } from './MusicScaleEntryBrand.js';

export default function AccountSetup({ user, trial, logout }: { user: User; trial: boolean; logout: () => Promise<void> }) {
  const { t } = useTranslation('auth');
  const [displayName, setDisplayName] = useState(user.displayName?.trim() || '');
  const [organizationName, setOrganizationName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !displayName.trim() || !organizationName.trim()) return;
    setBusy(true);
    setFailed(false);

    try {
      const idToken = await withTimeout(user.getIdToken(), 8000, 'Account setup authentication timeout');
      const response = await fetch('/api/v1/onboarding/bootstrap', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayName.trim(), organizationName: organizationName.trim() }),
        signal: AbortSignal.timeout(12000)
      });
      const result = await response.json();
      if (!response.ok || result?.success !== true) throw new Error('Account setup failed');

      if (result.createdOrganization) {
        analytics.track('signup', { userId: user.uid, organizationId: result.activeOrganizationId });
      }
      window.location.reload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050505] px-5 py-8 text-white">
      <section aria-labelledby="account-setup-title" className="w-full max-w-md rounded-[2rem] border border-white/10 bg-[#0B0F19] p-6 shadow-2xl sm:p-8">
        {trial ? <MusicScaleEntryBrand /> : <MillionsNestLogo className="h-10 w-auto" />}
        <h1 id="account-setup-title" className="mt-5 text-2xl font-semibold">{t('account_setup_title')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#A0A7B5]">{t('account_setup_body')}</p>
        <form onSubmit={confirm} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            {t('account_setup_name')}
            <input autoComplete="name" required maxLength={120} value={displayName} onChange={event => setDisplayName(event.target.value)}
              className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4 text-base outline-none focus:border-[#6EAFFF]" />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            {t('account_setup_organization')}
            <input autoComplete="organization" required maxLength={120} value={organizationName} onChange={event => setOrganizationName(event.target.value)}
              className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4 text-base outline-none focus:border-[#6EAFFF]" />
          </label>
          {failed && <p role="alert" className="text-sm text-red-300">{t('account_setup_error')}</p>}
          <button type="submit" disabled={busy || !displayName.trim() || !organizationName.trim()}
            className="min-h-12 rounded-xl bg-[#2475D1] px-4 text-sm font-semibold hover:bg-[#1F6FC9] disabled:opacity-50">
            {t(busy ? 'account_setup_saving' : 'account_setup_submit')}
          </button>
          <button type="button" disabled={busy} onClick={() => void logout()}
            className="min-h-11 rounded-xl text-sm text-[#A0A7B5] hover:text-white disabled:opacity-50">
            {t('use_another_account')}
          </button>
        </form>
      </section>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { officialSupportUrl } from '../lib/officialSupport.js';
import { consent, enterMarketingPage, pixelConfigured, pixelTrack, setConsent, subscribeConsent } from '../lib/metaPixel.js';

const contact = () => pixelTrack('Contact');

export function WhatsAppButton({ className = '' }: { className?: string }) {
  const { t, i18n } = useTranslation('musicscale');
  const destination = new URL(officialSupportUrl(i18n.resolvedLanguage || i18n.language || 'pt', 'musicscale'));
  destination.searchParams.set('topic', 'sales');
  destination.searchParams.set('open', '1');
  return (
    <a href={destination.toString()} target="_blank" rel="noopener noreferrer" onClick={contact}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 text-sm font-bold text-white transition hover:border-[#86BCFF]/60 hover:bg-white/[0.08] ${className}`}>
      <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />{t('conversion_whatsapp')}
    </a>
  );
}

export function WhatsAppFloating() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 700);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (!visible) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#050505]/90 p-3 backdrop-blur-xl md:inset-x-auto md:bottom-6 md:left-6 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
      <WhatsAppButton className="w-full shadow-2xl md:w-auto md:bg-[#0B0F19]" />
    </div>
  );
}

const messages = [['vocal', 'vocal_msg'], ['bass', 'bass_msg'], ['guitar', 'guitar_msg']];

export function SaturdayPain() {
  const { t } = useTranslation('musicscale');
  return (
    <section className="border-t border-white/5 px-5 py-20 sm:px-8 md:py-28">
      <div className="ms-reveal mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-balance text-4xl font-semibold leading-[1.08] tracking-[-.045em] text-white md:text-5xl">{t('conversion_pain_title')}</h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#A0AFC2]">{t('conversion_pain_desc')}</p>
          <WhatsAppButton className="mt-8" />
        </div>
        <div className="flex flex-col gap-3 rounded-3xl border border-white/[0.09] bg-white/[0.025] p-6 md:p-8">
          {messages.map(([who, text]) => (
            <div key={who} className="max-w-[85%] rounded-2xl bg-[#111827] px-4 py-3"><p className="text-xs font-semibold text-[#8BC1FF]">{t('conversion_'+who)}</p><p className="text-[15px] text-[#E5E9F0]">{t('conversion_'+text)}</p></div>
          ))}
          <div className="mt-3 max-w-[85%] self-end rounded-2xl bg-[#2B85EB] px-4 py-3 text-[15px] font-medium text-white">{t('conversion_reply')}</div>
        </div>
      </div>
    </section>
  );
}

export function AdsConsent({ autoPrompt = true }: { autoPrompt?: boolean }) {
  const { t } = useTranslation('musicscale');
  const [choice, setChoice] = useState(consent);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const leave = autoPrompt ? enterMarketingPage() : undefined;
    if (autoPrompt) {
      setOpen(pixelConfigured() && !consent());
    }
    const unsubscribe = subscribeConsent(() => {
      setChoice(consent());
      if (autoPrompt && !consent()) setOpen(pixelConfigured());
    });
    return () => { unsubscribe(); leave?.(); };
  }, [autoPrompt]);

  const choose = (value: 'yes' | 'no') => {
    setConsent(value, autoPrompt);
    setChoice(consent());
    setOpen(false);
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pb-5 pt-3 text-center text-xs text-[#B9C4D3]">
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 underline underline-offset-4 hover:text-white">
        {t('conversion_cookie_preferences')}
      </button>
      <p role="status">{!pixelConfigured() ? t('conversion_cookie_disabled') : choice === 'yes' ? t('conversion_cookie_allowed') : choice === 'no' ? t('conversion_cookie_denied') : ''}</p>
      {open && <div role="dialog" aria-label={t('conversion_cookie_title')} className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-xl rounded-2xl border border-white/15 bg-[#0B0F19] p-4 text-left shadow-2xl md:bottom-6">
        <p className="text-sm text-[#B9C4D3]">{t('conversion_cookie_body')} <a className="underline" href="/politica-de-privacidade">{t('conversion_privacy')}</a></p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" onClick={() => choose('yes')} className="min-h-11 rounded-xl border border-white/15 px-5 text-sm font-bold text-white">{t('conversion_accept')}</button>
          <button type="button" onClick={() => choose('no')} className="min-h-11 rounded-xl border border-white/15 px-5 text-sm font-bold text-white">{t('conversion_decline')}</button>
        </div>
      </div>}
    </div>
  );
}

export function DeviceShowcase({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation('musicscale');
  return (
    <section className="relative overflow-hidden px-5 pb-20 pt-24 text-center sm:px-8 md:pb-28 md:pt-36">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[min(1100px,130vw)] -translate-x-1/2 -translate-y-1/3 rounded-full bg-[radial-gradient(closest-side,rgba(56,104,255,.22),transparent)]" />
      <div className="ms-reveal relative mx-auto max-w-6xl">
        <h2 className="mx-auto max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-[-.05em] text-white md:text-6xl">{t('conversion_devices_title')}</h2>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-[#A0AFC2]">{t('conversion_devices_desc')}</p>
        <img src="/musicscale-telas.webp" alt={t('conversion_devices_alt')} width={1672} height={941} decoding="async" loading="lazy" className="mx-auto mt-10 w-[145%] max-w-none -translate-x-[15.5%] mix-blend-lighten [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_78%)] md:w-full md:translate-x-0" />
        <button type="button" onClick={onStart} className="mt-8 min-h-14 rounded-xl bg-[#2876D2] px-8 text-base font-bold text-white shadow-[0_18px_60px_rgba(43,133,235,.35)] transition hover:-translate-y-0.5 hover:bg-[#3586E5]">{t('conversion_devices_cta')}</button>
        <p className="mt-4 text-sm text-[#8794A8]">{t('conversion_free')}</p>
      </div>
    </section>
  );
}

// Opt-in only. No user, organization, form values or account identifiers are passed.
const ID = import.meta.env?.VITE_META_PIXEL_ID?.trim();
const KEY = 'mn_ads_consent';
const CHANGE = 'mn:ads-consent';
type Choice = 'yes' | 'no';
type PixelEvent = 'Contact' | 'TrialCtaClick' | 'TrialRequestConfirmed';
type Pixel = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push?: Pixel;
};
type PixelWindow = Window & { fbq?: Pixel; _fbq?: Pixel };
let initialized = false;
let pageTracked = false;
let localOverride: Choice | undefined;

export const pixelConfigured = () => Boolean(ID && /^\d{5,25}$/.test(ID));
export function consent(): Choice | null {
  if (localOverride) return localOverride;
  try {
    const value = localStorage.getItem(KEY);
    return value === 'yes' || value === 'no' ? value : null;
  } catch { return null; }
}

export function initPixel(trackPage = false) {
  if (!pixelConfigured() || consent() !== 'yes') return;
  const w = window as PixelWindow;
  if (!initialized) {
    if (w.fbq) return; // Don't take ownership of another integration.
    const fbq = ((...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    }) as Pixel;
    fbq.queue = []; fbq.loaded = true; fbq.version = '2.0'; fbq.push = fbq;
    w.fbq = w._fbq = fbq;
    initialized = true;
    window.addEventListener('storage', syncPixelConsent);
    fbq('consent', 'grant');
    fbq('set', 'autoConfig', false, ID);
    fbq('init', ID);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
  }
  if (trackPage && !pageTracked) {
    pageTracked = true;
    w.fbq?.('track', 'PageView');
    w.fbq?.('track', 'ViewContent');
  }
}

function revokePixel() {
  try { if (initialized) (window as PixelWindow).fbq?.('consent', 'revoke'); } catch { /* pixel failures must not block preferences */ }
  // Expire first-party cookies accessible to this origin. Meta controls its own cookies.
  for (const name of ['_fbp', '_fbc']) {
    for (const domain of ['', '; Domain=' + location.hostname, '; Domain=.millionsnest.com']) {
      try { document.cookie = name + '=; Max-Age=0; Path=/' + domain; } catch { /* blocked storage */ }
    }
  }
}

export function setConsent(value: Choice, trackPage = false) {
  try { localStorage.setItem(KEY, value); localOverride = undefined; }
  catch { localOverride = 'no'; }
  if (value === 'no' || consent() !== 'yes') revokePixel();
  else {
    if (initialized) (window as PixelWindow).fbq?.('consent', 'grant');
    if (trackPage) initPixel(true);
  }
  window.dispatchEvent(new Event(CHANGE));
}

function syncPixelConsent(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  if (consent() !== 'yes') revokePixel();
  else if (initialized) (window as PixelWindow).fbq?.('consent', 'grant');
}

export function subscribeConsent(callback: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    callback();
  };
  window.addEventListener('storage', storage);
  window.addEventListener(CHANGE, callback);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(CHANGE, callback);
  };
}

export function pixelTrack(event: PixelEvent) {
  try {
    if (!pixelConfigured() || consent() !== 'yes') return;
    initPixel();
    if (!initialized) return;
    (window as PixelWindow).fbq?.(event === 'Contact' ? 'track' : 'trackCustom', event);
  } catch { /* tracking must never block a contact or a successful trial */ }
}

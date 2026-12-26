// Explicit opt-in on public, anonymous marketing only; no account data or conversion guesses.
import { publicAttribution, safeReferrer, MARKETING_PRODUCTS } from './marketingAttribution.js';
const ID = import.meta.env?.VITE_META_PIXEL_ID?.trim();
const ENABLED = import.meta.env?.VITE_META_PIXEL_ENABLED === 'true';
const KEY = 'mn_meta_musicscale_consent_v3';
const CHANGE = 'mn:ads-consent';
type Choice = 'yes' | 'no';
type PixelEvent = 'Contact' | 'TrialCtaClick' | 'PageView' | 'ViewContent';
type Pixel = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][]; loaded: boolean; version: string; push?: Pixel;
};
type PixelWindow = Window & { fbq?: Pixel; _fbq?: Pixel };
let initialized = false, pageTracked = false, marketing = false, active = false;
let localOverride: Choice | undefined;
let sdkScript: HTMLScriptElement | undefined;
let ownedQueue: Pixel | undefined;
export const pixelConfigured = () => ENABLED && ID === MARKETING_PRODUCTS.musicscale.dataset;
export function consent(): Choice | null {
  if (localOverride) return localOverride;
  try {
    const value = localStorage.getItem(KEY);
    return value === 'yes' || value === 'no' ? value : null;
  } catch { return null; }
}
function attribution() {
  if (!marketing || !safeReferrer(document.referrer, location.origin)) return null;
  return publicAttribution(new URL(location.href), 'musicscale');
}
function send(event: PixelEvent) {
  const data = attribution();
  if (!data || !active || consent() !== 'yes' || !ownedQueue) return;
  ownedQueue(event === 'TrialCtaClick' ? 'trackSingleCustom' : 'trackSingle', ID, event, data, {eventID: crypto.randomUUID()});
}
export function initPixel(trackPage = false) {
  if (!pixelConfigured() || consent() !== 'yes' || !attribution()) return;
  const w = window as PixelWindow;
  if (!initialized) {
    if (w.fbq) return; // Never take ownership of unrelated integrations.
    const fbq = ((...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    }) as Pixel;
    fbq.queue = []; fbq.loaded = true; fbq.version = '2.0'; fbq.push = fbq;
    w.fbq = w._fbq = ownedQueue = fbq;
    initialized = true;
    window.addEventListener('storage', syncPixelConsent);
    window.addEventListener('pagehide', revokePixel);
    fbq('set', 'autoConfig', false, ID);
    fbq('consent', 'grant');
    fbq('init', ID);
    sdkScript = document.createElement('script');
    sdkScript.async = true;
    sdkScript.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(sdkScript);
    active = true;
  } else if (!active) {
    if (!ownedQueue || !sdkScript?.isConnected) return;
    ownedQueue('consent', 'grant');
    active = true;
  }
  if (trackPage && !pageTracked) {
    pageTracked = true;
    send('PageView'); send('ViewContent');
  }
}
function revokePixel() {
  if (!initialized || !ownedQueue) return;
  active = false;
  try {
    // If the SDK has not loaded, drop all queued tracking (including grants).
    if (!ownedQueue.callMethod) {
      ownedQueue.queue.length = 0;
      sdkScript?.remove();
      sdkScript = undefined;
      const w = window as PixelWindow;
      if (w.fbq === ownedQueue) delete w.fbq;
      if (w._fbq === ownedQueue) delete w._fbq;
      initialized = false; ownedQueue = undefined; pageTracked = false;
      window.removeEventListener('storage', syncPixelConsent);
      window.removeEventListener('pagehide', revokePixel);
    } else ownedQueue('consent', 'revoke');
  } catch { /* preference changes must not fail */ }
  // Only touch cookies scoped to this host, never erase cookies on other subdomains.
  for (const name of ['_fbp', '_fbc']) {
    for (const domain of ['', '; Domain=' + location.hostname]) {
      try { document.cookie = name + '=; Max-Age=0; Path=/' + domain; } catch { /* unavailable */ }
    }
  }
}
export function leaveMarketingPage() { marketing = false; revokePixel(); }
export function enterMarketingPage() {
  marketing = true;
  initPixel(true);
  return leaveMarketingPage;
}
export function setConsent(value: Choice, trackPage = false) {
  try { localStorage.setItem(KEY, value); localOverride = undefined; }
  catch { localOverride = 'no'; }
  if (value === 'no' || consent() !== 'yes') revokePixel();
  else if (trackPage) initPixel(true);
  window.dispatchEvent(new Event(CHANGE));
}
function syncPixelConsent(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  if (consent() !== 'yes') revokePixel();
  else initPixel(true);
}
export function subscribeConsent(callback: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    callback();
    if (consent() === 'yes') initPixel(true);
  };
  window.addEventListener('storage', storage);
  window.addEventListener(CHANGE, callback);
  return () => { window.removeEventListener('storage', storage); window.removeEventListener(CHANGE, callback); };
}
export function pixelTrack(event: 'Contact' | 'TrialCtaClick') {
  try { if (pixelConfigured() && consent() === 'yes') { initPixel(); send(event); } }
  catch { /* tracking never blocks contact or trial */ }
}

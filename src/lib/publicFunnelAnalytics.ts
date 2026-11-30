export const HOME_MUSICSCALE_INTEREST_SOURCES = [
  'hero_primary',
  'nav_product',
  'nav_pricing',
  'nav_trial',
  'flagship_primary',
  'flagship_pricing',
  'ecosystem_live',
  'guarantee_primary',
  'guarantee_pricing',
] as const;

export type HomeMusicScaleInterestSource =
  typeof HOME_MUSICSCALE_INTEREST_SOURCES[number];

export const MUSIC_SCALE_CAMPAIGN_SOURCES = ['meta_leader','meta_demo','meta_team'] as const;
export type MusicScaleCampaignSource = typeof MUSIC_SCALE_CAMPAIGN_SOURCES[number];

export function musicScaleCampaignFromSearch(search: string): MusicScaleCampaignSource | null {
  const p = new URLSearchParams(search);
  if (p.get('utm_source') !== 'meta' || p.get('utm_campaign') !== 'ms_launch') return null;
  const content = p.get('utm_content');
  if (content === 'leader') return 'meta_leader';
  if (content === 'demo') return 'meta_demo';
  if (content === 'team') return 'meta_team';
  return null;
}

const HOME_VIEW_SESSION_KEY = 'mn_public_home_view_tracked';
const SESSION_ID_KEY = 'mn_session_id';

function getOrCreateSessionId(): string {
  let sessionId = sessionStorage.getItem(SESSION_ID_KEY);
  if (!sessionId) {
    sessionId =
      Math.random().toString(36).substring(2, 15) +
      Math.random().toString(36).substring(2, 15);
    sessionStorage.setItem(SESSION_ID_KEY, sessionId);
  }
  return sessionId;
}

async function postPublicHomeAnalytics(
  payload:
    | { event: 'home_view'; sessionId: string }
    | {
        event: 'musicscale_interest';
        sessionId: string;
        source: HomeMusicScaleInterestSource;
      }
    | { event:'sales_campaign_view'; sessionId:string; source:MusicScaleCampaignSource },
): Promise<void> {
  const response = await fetch('/api/v1/public/analytics/home', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    keepalive: true,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Public analytics rejected with status ${response.status}`);
  }
}

export function trackPublicHomeView() {
  if (typeof window === 'undefined') return;
  if (sessionStorage.getItem(HOME_VIEW_SESSION_KEY) === '1') return;

  sessionStorage.setItem(HOME_VIEW_SESSION_KEY, '1');
  const sessionId = getOrCreateSessionId();

  void postPublicHomeAnalytics({ event: 'home_view', sessionId }).catch(() => {
    sessionStorage.removeItem(HOME_VIEW_SESSION_KEY);
  });
}

export function trackHomeMusicScaleInterest(
  source: HomeMusicScaleInterestSource,
) {
  if (typeof window === 'undefined') return;
  const sessionId = getOrCreateSessionId();

  void postPublicHomeAnalytics({
    event: 'musicscale_interest',
    sessionId,
    source,
  }).catch(() => {
    // Analytics must never interrupt navigation or sales UX.
  });
}

/** Fixed campaign codes only; never collect a raw URL, fbclid, email, or third-party identifier. */
export function trackMusicScaleCampaign(search: string) {
  if (typeof window === 'undefined') return;
  const source = musicScaleCampaignFromSearch(search);
  if (!source) return;
  try {
    // Attribute the first tagged landing in this browser session only.
    const key = 'mn_ms_campaign_tracked';
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key,source);
    void postPublicHomeAnalytics({event:'sales_campaign_view',sessionId:getOrCreateSessionId(),source}).catch(()=>{
      sessionStorage.removeItem(key);
    });
  } catch { /* privacy-mode storage restrictions must not interrupt the landing */ }
}

export type EcosystemDomainStatus = 'configured' | 'setup_required' | 'reserved';
export type EcosystemAuthMode = 'hub_handoff';

export interface EcosystemApp {
  id: string;
  name: string;
  description: string;
  shortDescription?: string;
  icon: string;
  iconAsset?: string;
  url?: string;
  operationalUrl?: string;
  internalRoute?: string;
  status?: 'active' | 'coming_soon' | 'beta' | 'disabled';
  landingRoute?: string;
  badgeLabelKey?: string;
  primaryAction?: 'open' | 'learn' | 'disabled';
  featured?: boolean;
  order?: number;
  category: 'core' | 'community' | 'beta';
  requiredPlan?: 'free' | 'starter' | 'pro' | 'enterprise';
  canonicalOrigin?: string;
  hubLaunchRoute?: string;
  handoffEntryPath?: string;
  handoffConsumesGlobally?: boolean;
  authMode?: EcosystemAuthMode;
  domainStatus?: EcosystemDomainStatus;
  hostingTarget?: string;
  firebaseHostingSite?: string;
  directEntrySso?: boolean;
  invitationJoinPath?: string;
}

export const ECOSYSTEM_APPS: EcosystemApp[] = [
  {
    id: 'musicscale',
    name: 'MusicScale',
    description: 'Escalas, repertório, cifras, confirmações e condução para equipes de louvor.',
    shortDescription: 'Operação completa para equipes de louvor',
    icon: 'Music',
    url: ((typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env.VITE_MUSICSCALE_APP_URL : undefined) || 'https://musicscale.millionsnest.com/start',
    operationalUrl: ((typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env.VITE_MUSICSCALE_APP_URL : undefined) || 'https://musicscale.millionsnest.com/start',
    landingRoute: '/musicscale',
    status: 'active',
    primaryAction: 'open',
    featured: true,
    order: 1,
    category: 'core',
    requiredPlan: 'free',
    canonicalOrigin: 'https://musicscale.millionsnest.com',
    hubLaunchRoute: '/apps/musicscale/launch',
    handoffEntryPath: '/start',
    handoffConsumesGlobally: true,
    authMode: 'hub_handoff',
    domainStatus: 'configured',
    hostingTarget: 'musicscale',
    firebaseHostingSite: 'mn-musicscale-555464791734',
    directEntrySso: true,
    invitationJoinPath: '/join/:organizationId',
  },
  {
    id: 'nestfinance',
    name: 'NestFinance',
    iconAsset: '/brand/nestfinance/nf-continuous/v2/symbols/nestfinance-gradient.svg',
    description: 'Gestão financeira, contagem, conciliação, relatórios e auditoria para igrejas.',
    shortDescription: 'Finanças claras e auditáveis',
    icon: 'Wallet',
    status: 'coming_soon',
    primaryAction: 'disabled',
    badgeLabelKey: 'ecosystem_status_soon',
    order: 2,
    category: 'beta',
    requiredPlan: 'free',
    url: 'https://nestfinance.millionsnest.com/auth/handoff',
    operationalUrl: 'https://nestfinance.millionsnest.com/auth/handoff',
    canonicalOrigin: 'https://nestfinance.millionsnest.com',
    hubLaunchRoute: '/apps/nestfinance/launch',
    handoffEntryPath: '/auth/handoff',
    handoffConsumesGlobally: false,
    authMode: 'hub_handoff',
    domainStatus: 'configured',
    hostingTarget: 'nestfinance',
    firebaseHostingSite: 'mn-nestfinance-555464791734',
    directEntrySso: true,
  },
  {
    id: 'nestlocal',
    name: 'NestLocal',
    description: 'Presença digital, aquisição e operação local para negócios e organizações crescerem com mais clareza.',
    shortDescription: 'Crescimento e operação local',
    icon: 'MapPin',
    status: 'active',
    primaryAction: 'open',
    badgeLabelKey: 'ecosystem_status_beta',
    order: 3,
    category: 'beta',
    requiredPlan: 'free',
    url: 'https://nestlocal.millionsnest.com/',
    operationalUrl: 'https://nestlocal.millionsnest.com/',
    canonicalOrigin: 'https://nestlocal.millionsnest.com',
    hubLaunchRoute: '/apps/nestlocal/launch',
    handoffEntryPath: '/auth/handoff',
    handoffConsumesGlobally: false,
    authMode: 'hub_handoff',
    domainStatus: 'configured',
    hostingTarget: 'nestlocal',
    firebaseHostingSite: 'mn-nestlocal-555464791734',
    directEntrySso: true,
  },
  {
    id: 'nestjourney',
    name: 'NestJourney',
    iconAsset: '/brand/nestjourney/v1/nestjourney-icon.svg',
    description: 'Jornadas de visitantes, cuidado, grupos e discipulado com visão pastoral e arquitetura multi-igreja.',
    shortDescription: 'Jornadas de pessoas e cuidado',
    icon: 'Route',
    status: 'coming_soon',
    primaryAction: 'disabled',
    badgeLabelKey: 'ecosystem_status_development',
    order: 4,
    category: 'beta',
    requiredPlan: 'free',
    url: 'https://nestjourney.millionsnest.com/',
    operationalUrl: 'https://nestjourney.millionsnest.com/',
    canonicalOrigin: 'https://nestjourney.millionsnest.com',
    hubLaunchRoute: '/apps/nestjourney/launch',
    handoffEntryPath: '/',
    handoffConsumesGlobally: true,
    authMode: 'hub_handoff',
    domainStatus: 'configured',
    hostingTarget: 'nestjourney',
    firebaseHostingSite: 'mn-nestjourney-555464791734',
    directEntrySso: true,
    invitationJoinPath: '/join/:organizationId',
  },
  {
    id: 'nestlive',
    name: 'NestLive',
    description: 'Operação ao vivo de culto com Mix, Soundcheck, Audio Doctor e integração com consoles, Holyrics, Resolume e ProPresenter.',
    shortDescription: 'Áudio e produção ao vivo, LAN-first',
    icon: 'Radio',
    url: 'https://nestlive.vercel.app/',
    operationalUrl: 'https://nestlive.vercel.app/',
    status: 'beta',
    primaryAction: 'open',
    badgeLabelKey: 'ecosystem_status_beta',
    order: 5,
    category: 'beta',
    requiredPlan: 'free',
    canonicalOrigin: 'https://live.millionsnest.com',
    hubLaunchRoute: '/apps/nestlive/launch',
    handoffEntryPath: '/',
    handoffConsumesGlobally: true,
    authMode: 'hub_handoff',
    domainStatus: 'setup_required',
    hostingTarget: 'nestlive',
    directEntrySso: true,
  },
  {
    id: 'connect',
    name: 'MillionsNest Connect',
    description: 'Camada de integração, contexto e automação que conecta os produtos do ecossistema.',
    shortDescription: 'Infraestrutura de integração do ecossistema',
    icon: 'Network',
    iconAsset: '/brand/connect/v2/connect-mark-color.svg',
    url: ((typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env.VITE_CONNECT_APP_URL : undefined) || 'https://connect.millionsnest.com',
    operationalUrl: ((typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env.VITE_CONNECT_APP_URL : undefined) || 'https://connect.millionsnest.com',
    status: 'beta',
    primaryAction: 'disabled',
    badgeLabelKey: 'ecosystem_status_infrastructure',
    order: 6,
    category: 'beta',
    requiredPlan: 'free',
    canonicalOrigin: 'https://connect.millionsnest.com',
    hubLaunchRoute: '/connect/launch',
    handoffEntryPath: '/',
    handoffConsumesGlobally: true,
    authMode: 'hub_handoff',
    domainStatus: 'configured',
    hostingTarget: 'connect',
    firebaseHostingSite: 'mn-connect-555464791734',
    directEntrySso: true,
  }
];

/** Public commercial portfolio. Legacy catalog entries remain available for existing
 * organizations, support, entitlements and billing, but are not promoted. */
export const PUBLIC_PRODUCT_IDS = ['musicscale', 'nestfinance', 'nestjourney'] as const;
export function getPublicProductApps(): EcosystemApp[] {
  return PUBLIC_PRODUCT_IDS.flatMap(id => {
    const app = ECOSYSTEM_APPS.find(item => item.id === id);
    return app ? [app] : [];
  });
}

export function getAvailableApps(_installedAppIds: string[]): EcosystemApp[] {
  return [...ECOSYSTEM_APPS].sort((a, b) => (a.order || 99) - (b.order || 99));
}

export function getInstalledApps(installedAppIds: string[]): EcosystemApp[] {
  return ECOSYSTEM_APPS.filter(app => installedAppIds.includes(app.id));
}

export function getEcosystemApp(appId: string): EcosystemApp | undefined {
  return ECOSYSTEM_APPS.find(app => app.id === appId);
}

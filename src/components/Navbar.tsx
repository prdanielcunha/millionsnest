import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.js';
import { useOrganization } from '../contexts/OrganizationContext.js';
import { MillionsNestLogo } from "./MillionsNestLogo.js";
import { LayoutDashboard, LogOut, Menu, X, Search, LayoutGrid, Music, Users, ShieldCheck, CreditCard, Wallet, Calendar, QrCode, LogIn } from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher.js';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils.js';
import { useTranslation } from 'react-i18next';
import { ECOSYSTEM_APPS, type EcosystemApp } from '../lib/apps.js';
import { openEcosystemModule } from '../lib/ecosystemLauncher.js';
import { EcosystemAppIcon } from './apps/EcosystemAppIcon.js';
import { isGlobalPrivilegedUser } from '../lib/permissionService.js';
import { trackHomeMusicScaleInterest } from '../lib/publicFunnelAnalytics.js';

export function Navbar() {
  const { user, profile, logout } = useAuth();
  const { organization, currentUserPerms, subscription } = useOrganization();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation(['common', 'landing']);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close launcher when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (launcherOpen && !target.closest('.command-center-container')) {
        setLauncherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [launcherOpen]);

  const openSearch = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'k',
      metaKey: true,
      bubbles: true,
      cancelable: true
    }));
  };

  const handleLaunch = async (app: EcosystemApp) => {
    setLauncherOpen(false);
    if (!profile || !organization) return;
    if (app.id === 'musicscale') {
      navigate('/dashboard/apps/musicscale');
      return;
    }
    try {
      await openEcosystemModule(app.id, user, profile, organization, currentUserPerms);
    } catch (e: any) {
      alert(e.message || 'Erro ao abrir app');
    }
  };

  const renderCommandCenter = () => {
    const isGlobalAdmin = isGlobalPrivilegedUser(profile);

    const myApps = ECOSYSTEM_APPS.filter(app => {
      if (app.id === 'musicscale') return false;
      const isInstalled = organization?.enabledApps?.includes(app.id);
      return isInstalled || app.status === 'active';
    }).map(app => {
      const isInstalled = organization?.enabledApps?.includes(app.id);
      return { ...app, isInstalled };
    }).filter(app => app.isInstalled); // ensure we show installed or flagship

    const discoverApps = ECOSYSTEM_APPS.filter(app => {
      // Retired from commercial discovery; existing installed access stays intact.
      if (app.id === 'musicscale' || app.id === 'nestlocal') return false;
      const isInstalled = organization?.enabledApps?.includes(app.id);
      return !isInstalled && app.status !== 'active';
    });

    return (
      <AnimatePresence>
        {launcherOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "fixed left-3 right-3 top-[88px] w-auto max-w-none max-h-[calc(100dvh-110px)] bg-[#050505] border border-white/10 shadow-[0_30px_60px_rgba(0,0,0,0.5)] rounded-2xl overflow-hidden flex flex-col z-50 text-left ring-1 ring-white/5",
              "lg:absolute lg:left-auto lg:right-0 lg:top-full lg:mt-4 lg:w-[26rem] lg:max-w-[26rem] lg:origin-top-right"
            )}
          >
            {/* Header */}
            <div className="p-5 border-b border-white/5 bg-gradient-to-br from-white/[0.03] to-transparent relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#2B85EB]/10 blur-2xl rounded-full" />
              <div className="relative z-10">
                <span className="text-lg font-bold text-white tracking-tight">Command Center</span>
                <p className="text-xs text-[#A0A7B5] mt-0.5">{t('common:nav_ecosystem_subtitle', 'Seu ecossistema de apps')}</p>
              </div>
            </div>
            
            <div className="p-3 overflow-y-auto max-h-[60vh] custom-scrollbar bg-[#0B0F19]/50">
              {/* MusicScale Neutral Shortcut */}
              <div className="mb-6">
                <div className="px-3 py-2 text-[10px] font-bold text-[#A0A7B5] uppercase tracking-widest mb-2">
                  Destaque
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="group relative flex flex-col p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all">
                    <div className="flex items-start gap-4">
                      <button
                        onClick={() => {
                          setLauncherOpen(false);
                          navigate('/dashboard/apps/musicscale');
                        }}
                        className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-[10px] transition-all shadow-inner bg-white/5 text-[#A0A7B5] cursor-pointer group-hover:scale-105 group-hover:border-white/10"
                      >
                        <img src="/LogoIconMusicScale-1.png" alt="MusicScale" className="w-7 h-7 object-contain" />
                      </button>
                      <div className="flex flex-col flex-1 min-w-0 pt-0.5">
                        <span className="text-sm font-semibold text-white truncate transition-colors">MusicScale</span>
                        <span className="text-[11px] text-[#A0A7B5] line-clamp-2 mt-1 leading-relaxed">
                          Software de organização e escalas para igrejas.
                        </span>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-2 pl-[4rem]">
                      <button
                        onClick={() => {
                          setLauncherOpen(false);
                          navigate('/dashboard/apps/musicscale');
                        }}
                        className="px-4 py-1.5 bg-white/10 text-white text-xs font-semibold rounded-lg hover:bg-white/20 transition-all shadow-md active:scale-95"
                      >
                        Ver acesso no painel
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* My Apps Section */}
              {myApps.length > 0 && (
                <div className="mb-6">
                  <div className="px-3 py-2 text-[10px] font-bold text-[#A0A7B5] uppercase tracking-widest mb-2 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    {t('common:nav_my_apps', 'Meus apps')}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {myApps.map(app => {
                      return (
                        <div key={`active-${app.id}`} className="group relative flex flex-col p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all">
                          <div className="flex items-start gap-4">
                            <button
                              onClick={() => app.isInstalled ? handleLaunch(app) : null}
                              className={`flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-[10px] transition-all shadow-inner ${app.isInstalled ? 'bg-gradient-to-br from-[#2B85EB]/20 to-[#2B85EB]/5 text-[#2B85EB] border border-[#2B85EB]/20 cursor-pointer group-hover:scale-105' : 'bg-white/5 text-[#A0A7B5] cursor-default'}`}
                              aria-label={app.name}
                            >
                              {app.id === 'musicscale' ? (
                                <img src="/LogoIconMusicScale-1.png" alt="MusicScale" className="w-7 h-7 object-contain" />
                              ) : (
                                <EcosystemAppIcon
                                  app={app}
                                  iconClassName="w-6 h-6"
                                  assetClassName="w-10 h-10"
                                />
                              )}
                            </button>
                            <div className="flex flex-col flex-1 min-w-0 pt-0.5">
                              <span className="text-sm font-semibold text-white truncate group-hover:text-[#2B85EB] transition-colors">{app.name}</span>
                              <span className="text-[11px] text-[#A0A7B5] line-clamp-2 mt-1 leading-relaxed">{app.shortDescription || app.description}</span>
                            </div>
                          </div>
                          <div className="mt-4 flex items-center gap-2 pl-[4rem]">
                            {app.isInstalled && (
                              <button
                                onClick={() => handleLaunch(app)}
                                className="px-4 py-1.5 bg-[#2B85EB] text-white text-xs font-semibold rounded-lg hover:bg-[#3B95FB] transition-all shadow-md active:scale-95"
                              >
                                {t('common:nav_open', 'Abrir')}
                              </button>
                            )}
                            {app.landingRoute && !app.isInstalled && (
                              <Link
                                to={app.landingRoute}
                                onClick={() => setLauncherOpen(false)}
                                className="px-4 py-1.5 bg-white/5 text-white text-xs font-semibold rounded-lg hover:bg-white/10 border border-white/5 transition-all"
                              >
                                {t('common:nav_learn', 'Conhecer')}
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Discover Section */}
              {discoverApps.length > 0 && (
                <div>
                  <div className="px-3 py-2 text-[10px] font-bold text-[#A0A7B5] uppercase tracking-widest mb-2 flex items-center gap-2 border-t border-white/5 pt-4">
                    <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                    {t('common:nav_discover', 'Descobrir')}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {discoverApps.map(app => {
                      return (
                        <div key={`soon-${app.id}`} className="flex items-start gap-4 p-3 rounded-xl bg-white/[0.02] border border-white/[0.02] opacity-70 hover:opacity-100 transition-opacity">
                          <div className="flex-shrink-0 w-12 h-12 flex items-center justify-center rounded-[10px] bg-white/5 text-[#A0A7B5] border border-white/5">
                            {app.id === 'musicscale' ? (
                              <img src="/LogoIconMusicScale-1.png" alt="MusicScale" className="w-6 h-6 object-contain opacity-50 grayscale" />
                            ) : (
                              <EcosystemAppIcon
                                app={app}
                                iconClassName="w-5 h-5"
                                assetClassName="w-10 h-10"
                              />
                            )}
                          </div>
                          <div className="flex flex-col flex-1 min-w-0 pt-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#F5F7FA] truncate">{app.name}</span>
                              <span className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded text-[#F5F7FA] uppercase tracking-wider font-bold shrink-0">{t('common:nav_coming_soon', 'Em breve')}</span>
                            </div>
                            <span className="text-[11px] text-[#A0A7B5] line-clamp-2 mt-1 leading-relaxed">{app.shortDescription || app.description}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            {/* Footer gradient */}
            <div className="h-4 bg-gradient-to-t from-[#0B0F19] to-transparent shrink-0" />
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  return (
    <header className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-5">
      <div
        className={cn(
          'relative mx-auto flex max-w-7xl items-center justify-between overflow-hidden rounded-[24px] border px-3.5 py-2.5 transition-[background-color,border-color,box-shadow,transform] duration-300 sm:px-4',
          isScrolled
            ? 'border-white/[0.12] bg-[#080B10]/68 shadow-[0_20px_70px_rgba(0,0,0,.38),inset_0_1px_0_rgba(255,255,255,.08)] backdrop-blur-[28px] backdrop-saturate-150'
            : 'border-white/[0.10] bg-[#080B10]/52 shadow-[0_14px_50px_rgba(0,0,0,.25),inset_0_1px_0_rgba(255,255,255,.07)] backdrop-blur-[24px] backdrop-saturate-150'
        )}
      >
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <MillionsNestLogo markOnly className="h-9 w-9 sm:hidden transition-transform group-hover:scale-[1.02]" />
          <MillionsNestLogo className="hidden h-8 w-auto sm:block transition-transform group-hover:scale-[1.02]" />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-7">
          {!user && (
            <>
              <Link to="/musicscale" onClick={() => trackHomeMusicScaleInterest('nav_product')} className="text-sm font-medium text-[#A0A7B5] hover:text-white transition-colors">{t('common:nav_musicscale', 'MusicScale')}</Link>
              <Link to="/musicscale/domingo-escalado" className="whitespace-nowrap text-sm font-medium text-[#A0A7B5] hover:text-white transition-colors">{t('common:nav_free_tools', 'Ferramentas gratuitas')}</Link>
              <a href="https://lumevia.millionsnest.com/?utm_source=millionsnest&amp;utm_medium=referral&amp;utm_content=nav" className="whitespace-nowrap text-sm font-medium text-[#E4CA9E] hover:text-white transition-colors">Lumévia Studio</a>
              <a href="/#principios" className="hidden xl:inline text-sm font-medium text-[#A0A7B5] hover:text-white transition-colors">{t('common:nav_features', 'Por que MillionsNest')}</a>
              <a href="/#ecossistema" className="text-sm font-medium text-[#A0A7B5] hover:text-white transition-colors">{t('common:nav_ecosystem', 'Ecossistema')}</a>
              <a href="/musicscale#pricing-section" onClick={() => trackHomeMusicScaleInterest('nav_pricing')} className="text-sm font-medium text-[#A0A7B5] hover:text-white transition-colors">{t('landing:portfolio_music_plans')}</a>
            </>
          )}
          {user && (
            <div className="flex items-center gap-2">
              <span className="text-[#A0A7B5] text-sm">Painel Central</span>
              <span className="text-[#A0A7B5]/50">/</span>
              <span className="text-[#F5F7FA] text-sm font-medium">{organization?.name || profile?.displayName || 'Minha Organização'}</span>
            </div>
          )}
        </nav>

        {/* Actions */}
        <div className="hidden lg:flex items-center gap-4">
          <LanguageSwitcher />

          {user ? (
            <div className="flex items-center gap-3">
              <button 
                onClick={openSearch} 
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 text-[#A0A7B5] hover:text-[#F5F7FA] transition-colors"
                title="Buscar (Cmd+K)"
              >
                <Search className="w-4 h-4" />
                <span className="text-xs font-medium opacity-50">⌘K</span>
              </button>
              
              <div className="relative command-center-container">
                <button 
                  onClick={() => setLauncherOpen(!launcherOpen)}
                  className={cn(
                    "w-10 h-10 rounded-lg border flex items-center justify-center transition-all",
                    launcherOpen 
                      ? "bg-white/10 border-white/20 text-white shadow-inner" 
                      : "bg-white/5 border-white/5 hover:bg-white/10 text-[#A0A7B5] hover:text-[#F5F7FA]"
                  )}
                  title="Command Center"
                >
                  <LayoutGrid className="w-5 h-5" />
                </button>
                {renderCommandCenter()}
              </div>

              <Link to="/dashboard" className="px-5 py-2 bg-[#2B85EB] hover:bg-[#3B95FB] text-white text-sm font-semibold rounded-lg shadow-lg flex items-center gap-2 transition-colors active:scale-95">
                <LayoutDashboard className="w-4 h-4" />
                Painel
              </Link>

              <div className="flex items-center gap-4 border-l border-white/10 pl-4">
                 <button onClick={logout} className="p-2 text-[#A0A7B5] hover:text-white transition-colors rounded-lg hover:bg-white/5" title={t('common:logout')}>
                    <LogOut className="w-4 h-4" />
                 </button>
              </div>
            </div>
          ) : (
            <>
              <Link id="nav-login-desktop" to="/login" aria-label={t('landing:access_my_apps')} className="text-sm font-semibold text-white px-5 py-2 rounded-lg bg-[#2B85EB]/10 border border-[#2B85EB]/30 hover:bg-[#2B85EB]/20 transition-all focus-visible:ring-2 focus-visible:ring-[#2B85EB] flex items-center gap-2 min-h-[40px]">
                <LogIn className="w-4 h-4" />
                {t('landing:access_my_apps')}
              </Link>
              <button onClick={() => {
                trackHomeMusicScaleInterest('nav_trial');
                navigate('/trial');
              }} className="text-sm font-medium px-6 py-2.5 rounded-lg bg-white text-black hover:bg-gray-100 transition-all shadow-md hover:shadow-lg active:scale-95">
                {t('common:nav_try_musicscale', 'Experimentar MusicScale')}
              </button>
            </>
          )}
        </div>

        {/* Mobile Toggle & Search */}
        <div className="lg:hidden flex items-center gap-3">
          <LanguageSwitcher />
          {user && (
            <>
              <button 
                className="text-[#A0A7B5] hover:text-white transition-colors bg-white/5 p-2 rounded-lg"
                onClick={openSearch}
              >
                <Search size={20} />
              </button>
              <div className="relative command-center-container">
                <button 
                  onClick={() => setLauncherOpen(!launcherOpen)}
                  className={cn(
                    "text-[#A0A7B5] hover:text-[#F5F7FA] transition-colors p-2 rounded-lg flex items-center justify-center border",
                    launcherOpen ? "bg-white/10 border-white/20 text-white" : "bg-white/5 border-white/5"
                  )}
                >
                  <LayoutGrid size={20} />
                </button>
                {renderCommandCenter()}
              </div>
            </>
          )}
          {!user && (
            <Link id="nav-login-mobile" to="/login" aria-label={t('common:login', 'Entrar')} className="text-sm font-semibold text-white px-3 py-2 rounded-lg bg-[#2B85EB]/10 border border-[#2B85EB]/30 hover:bg-[#2B85EB]/20 transition-all focus-visible:ring-2 focus-visible:ring-[#2B85EB] flex items-center min-h-[40px]">
              {t('common:login', 'Entrar')}
            </Link>
          )}
          <button 
            className="text-[#A0A7B5] hover:text-white transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute left-3 right-3 top-[calc(100%+0.65rem)] flex flex-col gap-5 rounded-[24px] border border-white/[0.10] bg-[#080B10]/82 p-5 shadow-[0_28px_80px_rgba(0,0,0,.46),inset_0_1px_0_rgba(255,255,255,.07)] backdrop-blur-[28px] backdrop-saturate-150 lg:hidden"
          >
            {!user && (
              <>
                <Link to="/musicscale" className="text-lg font-medium text-[#F5F7FA]" onClick={() => setMobileMenuOpen(false)}>{t('common:nav_musicscale', 'MusicScale')}</Link>
                <Link to="/musicscale/domingo-escalado" className="text-lg font-medium text-[#F5F7FA]" onClick={() => setMobileMenuOpen(false)}>{t('common:nav_free_tools', 'Ferramentas gratuitas')}</Link>
                <a href="https://lumevia.millionsnest.com/?utm_source=millionsnest&amp;utm_medium=referral&amp;utm_content=nav" className="text-lg font-medium text-[#E4CA9E]" onClick={() => setMobileMenuOpen(false)}>Lumévia Studio</a>
                <a href="/#principios" className="text-lg font-medium text-[#F5F7FA]" onClick={() => setMobileMenuOpen(false)}>{t('common:nav_features', 'Por que MillionsNest')}</a>
                <a href="/#ecossistema" className="text-lg font-medium text-[#F5F7FA]" onClick={() => setMobileMenuOpen(false)}>{t('common:nav_ecosystem', 'Ecossistema')}</a>
                <Link to="/login" className="flex min-h-12 items-center gap-3 rounded-xl border border-[#A99BFF]/25 bg-[#A99BFF]/10 px-4 py-3 text-base font-semibold text-[#E1D8FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9BCFF]" onClick={() => setMobileMenuOpen(false)}><LayoutGrid className="h-5 w-5" aria-hidden="true"/>{t('landing:access_my_apps')}</Link>
                <a href="/musicscale#pricing-section" className="text-lg font-medium text-[#F5F7FA]" onClick={() => setMobileMenuOpen(false)}>{t('landing:portfolio_music_plans')}</a>
                <hr className="border-white/10 my-2" />
              </>
            )}
            {user ? (
               <>
                 <div className="flex items-center justify-between text-[#F5F7FA] font-medium px-2">
                   <span className="truncate max-w-[200px]">{profile?.displayName || user.email}</span>
                   <button onClick={() => { logout(); setMobileMenuOpen(false); }} className="p-2 text-[#A0A7B5] hover:text-red-400 bg-white/5 rounded-lg transition-colors" title={t('common:logout')}>
                     <LogOut className="w-5 h-5"/>
                   </button>
                 </div>
                 <Link to="/dashboard" className="text-lg font-semibold bg-[#2B85EB] text-white text-center py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all" onClick={() => setMobileMenuOpen(false)}>
                   <LayoutDashboard className="w-5 h-5" /> {t('common:dashboard', 'Painel Central')}
                 </Link>
               </>
            ) : (
               <>
                <Link id="nav-login-mobile-menu" to="/login" aria-label={t('common:login', 'Entrar')} className="text-lg font-medium text-[#A0A7B5] hover:text-white text-center py-2" onClick={() => setMobileMenuOpen(false)}>{t('common:login', 'Entrar')}</Link>
                <button onClick={() => { 
                  trackHomeMusicScaleInterest('nav_trial');
                  setMobileMenuOpen(false);
                  navigate('/trial');
                }} className="text-lg font-bold w-full bg-white text-black hover:bg-gray-100 text-center py-4 rounded-xl shadow-lg active:scale-95 transition-all">
                  {t('common:nav_try_musicscale', 'Experimentar MusicScale')}
                </button>
               </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

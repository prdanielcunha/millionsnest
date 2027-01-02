import { createContext, useContext, useEffect, useState, ReactNode, useMemo } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp, collection } from "firebase/firestore";
import { auth, db } from "../lib/firebase.js";
import { getDefaultPermissions, CURRENT_PERMISSIONS_VERSION } from "../lib/rbac.js";
import { analytics } from "../lib/analytics.js";
import { withTimeout } from "../lib/utils.js";
import { sanitizeForFirestore } from "../lib/firestoreUtils.js";
import { parseInvitationRedirectPath } from "../lib/InvitationRedirectPolicy.js";

interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  products: string[]; // Legacy
  organizationId?: string; // Active Org
  defaultOrganizationId?: string;
  primaryOrganizationId?: string;
  activeOrganizationId?: string;
  organizations?: string[]; // Standardized ecosystem field
  subscriptionStatus?: string; // Standardized ecosystem field
  systemRole?: 'ceo' | 'global_admin' | 'ecosystem_owner' | 'founder' | 'ecosystem_support' | 'user' | 'admin'; // admin = legacy compatibility
  lastLoginAt: any;
  createdAt: any;
  updatedAt?: any;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  canonicalContext: any | null;
  loading: boolean;
  needsAccountSetup: boolean;
  logout: () => Promise<void>;
  switchOrganization: (orgId: string) => Promise<{ success: boolean; activeOrganizationId?: string; error?: string }>;
  switchingOrganizationId: string | null;
  organizationSwitchError: string | null;
  clearOrganizationSwitchError: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  canonicalContext: null,
  loading: true,
  needsAccountSetup: false,
  logout: async () => {},
  switchOrganization: async () => ({ success: false }),
  switchingOrganizationId: null,
  organizationSwitchError: null,
  clearOrganizationSwitchError: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [canonicalContext, setCanonicalContext] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    try {
      const cached = localStorage.getItem('mn_user_profile');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [accountSetupUid, setAccountSetupUid] = useState<string | null>(null);
  const [switchingOrganizationId, setSwitchingOrganizationId] = useState<string | null>(null);
  const [organizationSwitchError, setOrganizationSwitchError] = useState<string | null>(null);

  const clearOrganizationSwitchError = () => setOrganizationSwitchError(null);

  const switchOrganization = async (orgId: string): Promise<{ success: boolean; activeOrganizationId?: string; error?: string }> => {
    if (!user || !profile || !canonicalContext) {
      return { success: false, error: 'User not authenticated or context not loaded' };
    }
    
    if (!orgId) {
      return { success: false, error: 'Invalid organization ID' };
    }
    
    const existsInContext = canonicalContext.organizations?.some((org: any) => org.id === orgId);
    if (!existsInContext) {
      return { success: false, error: 'User does not belong to this organization' };
    }
    
    if (canonicalContext.activeOrganizationId === orgId) {
      return { success: true, activeOrganizationId: orgId };
    }
    
    if (switchingOrganizationId) {
       return { success: false, error: 'Another switch is in progress' };
    }
    
    setSwitchingOrganizationId(orgId);
    setOrganizationSwitchError(null);
    
    try {
      const idToken = await withTimeout(user.getIdToken(), 8000, "Firebase ID token timeout while switching organization");
      const res = await fetch('/api/v1/user/active-organization', {
         method: 'POST',
         headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
         },
         body: JSON.stringify({ organizationId: orgId })
      });
      
      const jsonRes = await res.json();
      
      if (!res.ok || !jsonRes.success || jsonRes.activeOrganizationId !== orgId) {
         throw new Error(jsonRes.reasonCode || 'Failed to switch active organization');
      }

      const ctxRes = await fetch('/api/user/organization-context', {
         headers: { 'Authorization': `Bearer ${idToken}` }
      });
      
      if (!ctxRes.ok) {
         throw new Error('Failed to load updated organization context');
      }
      
      const updatedCtx = await ctxRes.json();
      
      if (updatedCtx.activeOrganizationId !== orgId) {
         throw new Error('Server confirmed switch but returned incorrect context');
      }

      setCanonicalContext(updatedCtx);

      const updatedProfile = { 
        ...profile, 
        organizationId: orgId, 
        activeOrganizationId: orgId,
        primaryOrganizationId: updatedCtx.primaryOrganizationId
      };
      setProfile(updatedProfile);
      localStorage.setItem('mn_user_profile', JSON.stringify(updatedProfile));
      
      localStorage.removeItem('mn_org_context');
      localStorage.removeItem('mn_support_session');
      localStorage.removeItem('musicscale_active_tab');
      localStorage.removeItem('musicscale_selected_scale_id');
      localStorage.removeItem('musicscale_selected_song_id');
      
      window.dispatchEvent(new CustomEvent('mn_tenant_switched', { detail: { organizationId: orgId } }));

      try {
        analytics.track('app_usage', {
          userId: user.uid,
          organizationId: orgId,
          metadata: { action: 'switch_organization' }
        });
      } catch {}

      return { success: true, activeOrganizationId: orgId };
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : 'Não foi possível alterar a organização.';
      setOrganizationSwitchError(errorMessage);
      console.error("Failed to switch organization", err);
      return { success: false, error: errorMessage };
    } finally {
      setSwitchingOrganizationId(null);
    }
  };

  useEffect(() => {
    let active = true;
    let authEventSequence = 0;
    let canonicalContextController: AbortController | null = null;
    
    if (!auth) {
      console.warn("Firebase Auth not initialized. Missing API Key.");
      if (active) setLoading(false);
      return;
    }

    const authRestoreWatchdog = window.setTimeout(() => {
      if (active) {
        console.warn("Firebase Auth restore exceeded 12s; releasing the blocking loading state.");
        setLoading(false);
      }
    }, 12000);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      
      const eventSequence = ++authEventSequence;

      const isCurrentAuthEvent = () =>
        active &&
        eventSequence === authEventSequence;

      canonicalContextController?.abort();
      canonicalContextController = null;

      if (!isCurrentAuthEvent()) return;

      setUser(currentUser);
      setAccountSetupUid(null);
      
      if (currentUser) {
        // Obter ou criar o perfil do usuário no Firestore
        const userRef = doc(db, "users", currentUser.uid);
        
        try {
          const userSnap = await withTimeout(getDoc(userRef), 8000, "Firestore timeout loading user");
          if (!isCurrentAuthEvent()) return;

          const existingProfile = userSnap.data() as UserProfile | undefined;
          const inviteRedirect = sessionStorage.getItem('mn_invite_redirect');
          const parsedRedirect = parseInvitationRedirectPath(inviteRedirect);
          // MusicScale can create an identity profile before the user has joined or created a tenant.
          const hasUnassignedProfile = existingProfile &&
            (!existingProfile.systemRole || existingProfile.systemRole === 'user') &&
            !existingProfile.organizationId && !existingProfile.activeOrganizationId &&
            !existingProfile.primaryOrganizationId && !existingProfile.defaultOrganizationId &&
            !existingProfile.organizations?.length;
          
          if (existingProfile && (!hasUnassignedProfile || parsedRedirect.valid)) {
            const userData = existingProfile;
            let mergeData: any = { lastLoginAt: serverTimestamp() };
            
            try {
              const idToken = await withTimeout(currentUser.getIdToken(), 8000, "Firebase ID token timeout loading canonical context");
              if (!isCurrentAuthEvent()) return;
              canonicalContextController?.abort();
              const controller = new AbortController();
              canonicalContextController = controller;
              const timeoutId = window.setTimeout(() => {
                controller.abort();
              }, 6000);
              
              try {
                const res = await fetch('/api/user/organization-context', {
                  headers: { 'Authorization': `Bearer ${idToken}` },
                  signal: controller.signal
                });
                if (!isCurrentAuthEvent()) return;
                
                if (res.ok) {
                  const canonicalCtx = await res.json();
                  if (!isCurrentAuthEvent()) return;
                  
                  const isCanonicalContextValid =
                    canonicalCtx !== null &&
                    typeof canonicalCtx === 'object' &&
                    !Array.isArray(canonicalCtx) &&
                    (
                      canonicalCtx.activeOrganizationId === undefined ||
                      canonicalCtx.activeOrganizationId === null ||
                      typeof canonicalCtx.activeOrganizationId === 'string'
                    ) &&
                    (
                      canonicalCtx.primaryOrganizationId === undefined ||
                      canonicalCtx.primaryOrganizationId === null ||
                      typeof canonicalCtx.primaryOrganizationId === 'string'
                    );

                  
                  if (isCanonicalContextValid) {
                    setCanonicalContext(canonicalCtx);
                    if (canonicalCtx.activeOrganizationId && canonicalCtx.activeOrganizationId !== userData.activeOrganizationId) {
                      userData.activeOrganizationId = canonicalCtx.activeOrganizationId;
                    }
                    if (canonicalCtx.primaryOrganizationId && canonicalCtx.primaryOrganizationId !== userData.primaryOrganizationId) {
                      userData.primaryOrganizationId = canonicalCtx.primaryOrganizationId;
                    }
                    if (canonicalCtx.activeOrganizationId) {
                      userData.organizationId = canonicalCtx.activeOrganizationId;
                    }
                  } else {
                    if (isCurrentAuthEvent()) setCanonicalContext(null);
                    console.warn('Resposta inválida da API de contexto canônico.');
                  }
                } else {
                  if (isCurrentAuthEvent()) setCanonicalContext(null);
                  console.warn('API de contexto canônico respondeu com erro:', res.status);
                }
              } finally {
                window.clearTimeout(timeoutId);
                if (canonicalContextController === controller) {
                  canonicalContextController = null;
                }
              }
            } catch (ctxErr) {
              if (isCurrentAuthEvent()) setCanonicalContext(null);
              console.warn('Falha ao buscar contexto canônico no AuthContext (timeout ou rede):', ctxErr);
            }

            if (!isCurrentAuthEvent()) return;

            // Automatic promotion by email and localStorage invites removed per security audit P0-A
            setDoc(userRef, sanitizeForFirestore(mergeData), { merge: true }).catch(err => {
               console.warn("Falha silenciosa ao atualizar lastLoginAt:", err);
            });
            
            const updatedProfile = { ...userData, lastLoginAt: new Date() };
            setProfile(updatedProfile);
            localStorage.setItem('mn_user_profile', JSON.stringify(updatedProfile));
            
            // Fire and forget analytics
            Promise.resolve().then(() => {
              if (isCurrentAuthEvent()) {
                analytics.track('login', {
                  userId: currentUser.uid,
                  organizationId: updatedProfile.activeOrganizationId || updatedProfile.organizationId
                });
              }
            });
          } else {
            setProfile(null);
            setCanonicalContext(null);

            // Conta gratuita do Domingo Escalado: a pessoa só salvou cultos na
            // ferramenta pública. Não criar organização nem perfil do hub;
            // o bootstrap normal acontece se ela um dia entrar no trial
            // (a página limpa esta marca antes de seguir para o login).
            const contaGratisDomingoPronto =
              !parsedRedirect.valid &&
              (() => { try { return localStorage.getItem('mn_domingo_pronto_conta_gratis') === '1'; } catch { return false; } })();
            if (contaGratisDomingoPronto) {
              if (isCurrentAuthEvent()) {
                setProfile(null);
                setCanonicalContext(null);
                setLoading(false);
                window.clearTimeout(authRestoreWatchdog);
              }
              return;
            }

            if (parsedRedirect.valid) {
                // Let Login/App handle the redirect to /join
                // Do not bootstrap automatically. Just set loading false and return.
                if (isCurrentAuthEvent()) setProfile(null); // Or minimal profile if needed, but null forces them to stay in the flow
            } else {
                if (inviteRedirect !== null) {
                    sessionStorage.removeItem('mn_invite_redirect');
                }
                try {
                   const idToken = await withTimeout(currentUser.getIdToken(true), 8000, "Firebase ID token refresh timeout during onboarding");
                   if (!isCurrentAuthEvent()) return;

                   const runBootstrap = async () => {
                     const response = await withTimeout(fetch('/api/v1/onboarding/bootstrap', {
                        method: 'POST',
                        headers: {
                          'Authorization': `Bearer ${idToken}`,
                          'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                          source: sessionStorage.getItem('purchase_intent') ? 'purchase_flow' : 'direct_login',
                          app: sessionStorage.getItem('purchase_app') || 'musicscale'
                        })
                     }), 8000, "Onboarding bootstrap timeout");

                     let payload: any = null;
                     try {
                       payload = await response.json();
                     } catch {
                       payload = null;
                     }
                     return { response, payload };
                   };

                   const bootstrapAttempt = await runBootstrap();
                   if (!isCurrentAuthEvent()) return;

                   if (bootstrapAttempt.response.status === 409 && bootstrapAttempt.payload?.reasonCode === 'ACCOUNT_SETUP_REQUIRED') {
                     setAccountSetupUid(currentUser.uid);
                     setLoading(false);
                     window.clearTimeout(authRestoreWatchdog);
                     return;
                   }

                   if (!bootstrapAttempt.response.ok || bootstrapAttempt.payload?.success === false) {
                     throw new Error(
                       `Onboarding bootstrap failed: ${bootstrapAttempt.payload?.reasonCode || bootstrapAttempt.response.status}`
                     );
                   }

                   let newProfileData: UserProfile | null = null;

                   try {
                     const newUserSnap = await withTimeout(getDoc(userRef), 8000, "Firestore timeout reloading bootstrapped user");
                     if (!isCurrentAuthEvent()) return;
                     if (newUserSnap.exists()) {
                       newProfileData = newUserSnap.data() as UserProfile;
                     }
                   } catch (profileReloadError) {
                     console.warn("Perfil criado no servidor, mas a releitura do Firestore falhou; usando contexto seguro do bootstrap.", profileReloadError);
                   }

                   // The backend already committed the user + organization atomically. If the
                   // immediate client read is delayed or blocked by a transient network issue,
                   // keep the purchase journey moving with the authoritative bootstrap payload.
                   if (!newProfileData) {
                     const bootstrapOrgId =
                       bootstrapAttempt.payload?.activeOrganizationId ||
                       bootstrapAttempt.payload?.organizationId ||
                       bootstrapAttempt.payload?.primaryOrganizationId;

                     if (typeof bootstrapOrgId === 'string' && bootstrapOrgId.trim()) {
                       newProfileData = {
                         uid: currentUser.uid,
                         email: currentUser.email,
                         displayName: currentUser.displayName,
                         photoURL: currentUser.photoURL,
                         products: [],
                         organizationId: bootstrapOrgId,
                         activeOrganizationId: bootstrapAttempt.payload?.activeOrganizationId || bootstrapOrgId,
                         primaryOrganizationId: bootstrapAttempt.payload?.primaryOrganizationId || bootstrapOrgId,
                         organizations: [bootstrapOrgId],
                         subscriptionStatus: 'none',
                         lastLoginAt: new Date(),
                         createdAt: new Date()
                       };
                     }
                   }

                   if (!newProfileData) {
                     throw new Error('Onboarding bootstrap completed without a usable profile context');
                   }

                   setProfile(newProfileData);
                   localStorage.setItem('mn_user_profile', JSON.stringify(newProfileData));


                   Promise.resolve().then(() => {
                     if (isCurrentAuthEvent()) {
                       analytics.track('signup', {
                         userId: currentUser.uid,
                         organizationId: newProfileData?.activeOrganizationId || newProfileData?.organizationId
                       });
                     }
                   });
                } catch (bootErr) {
                   if (!isCurrentAuthEvent()) return;
                   console.warn("Erro no bootstrap do usuário:", bootErr);
                }
            }
            
            // Cleanup any residual local storage invites just in case
            localStorage.removeItem('invite_org_id');
            localStorage.removeItem('invite_role');
          }
        } catch (error) {
          if (!isCurrentAuthEvent()) return;
          console.warn("Erro ao carregar ou criar perfil do usuário:", error);
        }
      } else {
        if (isCurrentAuthEvent()) {
          setProfile(null);
          localStorage.removeItem('mn_user_profile');
          localStorage.removeItem('mn_org_context');
        }
      }
      
      if (isCurrentAuthEvent()) {
        setLoading(false);
        window.clearTimeout(authRestoreWatchdog);
        window.performance?.mark?.('auth_restored');
      }
    });

    return () => {
      active = false;
      authEventSequence += 1;
      window.clearTimeout(authRestoreWatchdog);
      canonicalContextController?.abort();
      canonicalContextController = null;
      unsubscribe();
    };
  }, []);

  const logout = async () => {
    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        const idToken = await currentUser.getIdToken();
        await fetch('/api/v1/auth/ecosystem-session/revoke', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
          cache: 'no-store',
        });
      }
    } catch (error) {
      console.warn('[AuthContext] Ecosystem session revocation failed during logout:', error);
    } finally {
      localStorage.removeItem('mn_user_profile');
      localStorage.removeItem('mn_org_context');
      localStorage.removeItem('mn_support_session');
      await signOut(auth);
    }
  };

  const contextValue = useMemo(() => ({
    user,
    profile,
    canonicalContext,
    loading,
    needsAccountSetup: !!user && accountSetupUid === user.uid,
    logout,
    switchOrganization,
    switchingOrganizationId,
    organizationSwitchError,
    clearOrganizationSwitchError,
  }), [user, profile, canonicalContext, loading, accountSetupUid, switchingOrganizationId, organizationSwitchError]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

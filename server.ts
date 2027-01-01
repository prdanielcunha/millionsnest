import {registerCommercialCatalogRoutes} from './src/server/services/CommercialCatalogRoutes.js';
import {createStripeSandboxCheckoutPort} from './src/server/services/connectSandboxCheckout.ts';
import {registerConnectCatalogDraftRoutes} from './src/server/services/ConnectCatalogDraftRoutes.ts';
import {ECOSYSTEM_TRIAL_POLICY_VERSION} from './src/lib/ecosystemTrialPolicy.js';
import express from 'express';
import {registerNestAffiliateEuropeRadar} from './src/server/services/NestAffiliateEuropeRadar.js';
import {registerNestAffiliatePinterestRoutes} from './src/server/services/NestAffiliatePinterestService.js';
import {peopleDirectoryHandler} from './src/server/services/PeopleDirectoryService.js';
import { bootstrapUserContext, acceptInvitation, setActiveOrganization } from './src/server/services/TenantContextMutationService.js';
import { createInvitation } from "./src/server/services/InvitationCreationService.js";
import { deliverInvitationEmail } from './src/server/services/InvitationEmailService.js';
import { generateInvitationTokenMaterial } from './src/server/services/InvitationTokenService.js';
import { INVITATION_TTL_MS } from './src/server/services/InvitationCreationPlanner.js';
import { resolveCanonicalInvitationCapacity, normalizeInvitationTemporalMs } from './src/server/services/InvitationAcceptanceServerPolicy.js';
import { canInviteOrganizationRole } from './src/lib/organizationRoles.js';
import { buildInvitationTargetUrl, getInvitationTargetAppName, isExpectedInvitationTargetUrl, resolveInvitationTargetAppId } from './src/lib/InvitationTargetAppPolicy.js';
import { approveJoinRequest, createJoinRequest, createJoinRequestByOwnerEmail, rejectJoinRequest } from './src/server/services/JoinRequestCommandService.js';
import { removeOrganizationMember } from './src/server/services/MemberRemovalCommandService.js';
import { updateOrganizationMemberRole } from './src/server/services/OrganizationRoleCommandService.js';
import { repairOrganizationOwnership } from './src/server/services/OrganizationOwnershipRepairService.js';
import { transferOrganizationOwnership } from './src/server/services/OrganizationOwnershipTransferService.js';
import { updateMusicScaleMemberCapability } from './src/server/services/MusicScaleMemberCapabilityCommandService.js';
import { nestFinanceMemberAccess } from './src/server/services/NestFinanceMemberAccessCommandService.js';
import { updateNestJourneyMemberResponsibility } from './src/server/services/NestJourneyMemberResponsibilityCommandService.js';
import {
  listNestJourneySupportAssignments, listNestJourneySupportCandidates,
  createNestJourneySupportAssignment, changeNestJourneySupportAssignment,
} from './src/server/services/NestJourneySupportAssignmentService.js';
import { claimNestJourneyRelationshipHost } from './src/server/services/NestJourneyRelationshipHostCommandService.js';
import {
  createJourneyIntakeLink,describeJourneyIntakeLink,submitJourneyIntake,
  listJourneyIntakeRequests,approveJourneyIntake,rejectJourneyIntake,listJourneyIntakeLinks,revokeJourneyIntakeLink,
  readJourneyPersonAddress,saveJourneyPersonAddress,deleteJourneyPersonAddress,
} from './src/server/services/NestJourneyPublicIntakeService.js';
import {
  createJourneyCalendarFeed,revokeJourneyCalendarFeed,listJourneyCalendarFeeds,deliverJourneyCalendarFeed,
} from './src/server/services/NestJourneyBirthdayCalendarFeedService.js';
import {
  getJourneyBirthdayWhatsAppConsent,setJourneyBirthdayWhatsAppConsent,
} from './src/server/services/NestJourneyBirthdayWhatsAppConsentService.js';
import {
  getActionPreferences,
  updateActionPreference
} from './src/server/services/ActionPreferenceCommandService.js';
import {
  getActionResolutions,
  startActionResolution,
  observeActionResolutionOutcome
} from './src/server/services/ActionResolutionCommandService.js';
import {
  getToolGatewayCatalog,
  executeToolAction
} from './src/server/services/ToolGatewayService.js';
import {
  getToolApproval,
  requestToolApproval,
  decideToolApproval
} from './src/server/services/ToolApprovalCommandService.js';
import { createSupportTicket } from './src/server/services/SupportTicketService.js';
import { getSupportCapabilities } from './src/server/services/SupportCapabilitiesService.js';
import { createSupportWhatsAppLink } from './src/server/services/SupportWhatsAppService.js';
import { createPublicSalesWhatsAppLink } from './src/server/services/PublicSalesWhatsAppService.js';
import {
  parsePublicHomeAnalyticsPayload,
  toPublicHomeAnalyticsDocument,
} from './src/server/services/PublicHomeAnalyticsService.js';
import { summarizeGrowthEvents, readMusicScaleTrialCounts, type GrowthAnalyticsEvent } from './src/server/services/GrowthFunnelService.js';
import {
  SALES_FUNNEL_INITIAL_SNAPSHOT,
  salesFunnelConnectionStatus,
  sanitizeSalesFunnelSnapshot,
  withSalesFunnelCatalog,
} from './src/server/services/SalesFunnelService.js';
import { resolveNestAffiliateRetryAfterSeconds } from './src/server/services/NestAffiliateRetryAfterPolicy.js';
import { ensureNestAffiliateMeliToken } from './src/server/services/NestAffiliateMeliTokenService.js';
import {safeMeliLink,resolveMeliLanding,itemIdFromMeliUrl,officialMeliItem,catalogIdFromMeliUrl,officialMeliCatalog} from './src/server/services/NestAffiliateSmartLinkService.js';
import {safeShopeeUrl,parseShopeeListingId,shopeeTitleHint,resolveShopeeSharedUrl} from './src/server/services/NestAffiliateShopeeLinkService.js';
import { readMeliPriorResearch,recordMeliLiveSearch } from './src/server/services/NestAffiliateMeliResearchCache.js';
import { resolveLegacyMembershipCandidates } from './src/server/services/TenantBootstrapPlanner.js';
import {
  applyEcosystemOrganizationCleanup,
  listRemarketingProspects,
  previewEcosystemOrganizationCleanup,
} from './src/server/services/EcosystemOrganizationCleanupService.js';

import Stripe from 'stripe';
import cors from 'cors';
import dotenv from 'dotenv';
import admin from 'firebase-admin';
import path from 'path';
import crypto from 'crypto';
import {
  parseReferenceUpload, canonicalReferencePath, canAccessStoredReference, MAX_REFERENCE_BYTES,
} from './src/server/services/NestAffiliateReferenceMediaService.js';
import { resolveSubscriptionPurchaseEligibility } from './src/server/services/SubscriptionEligibility.js';
import { activateNestLocalHubTrial, hasConsumedHubTrial, HubTrialError, nestLocalTrialEnabledForOrganization, hasSearchableAuthenticatedEmail } from './src/server/services/HubNoCardTrialService.js';
import { reconcileNestLocalTrialCredits } from './src/server/services/NestLocalTrialCreditOutboxService.js';
import {reserveNestLocalFoundersOffer,releaseFailedNestLocalFoundersReservation,markNestLocalFoundersAccepted,readNestLocalFoundersOffer} from './src/server/services/NestLocalFoundersCampaignService.js';
import {NESTLOCAL_COMMERCIAL_V2_PROPOSED} from './src/lib/nestLocalCommercialV2.js';
import {validateFoundersCoupon,NESTLOCAL_FOUNDERS_COUPONS} from './src/lib/nestLocalFoundersCoupon.js';
import { stageNestLocalPaidInvoiceGrant } from './src/server/services/NestLocalPaidInvoiceCreditsService.js';
import { syncNestLocalPaidInvoiceFromWebhook } from './src/server/services/NestLocalPaidInvoiceWebhookSync.js';
import { TRIAL_BASE_DAYS, extendHubTrial, trialWindow, TrialExtensionError, type TrialApp } from './src/server/services/HubTrialExtensionService.js';
import { activateMusicScaleHubTrial, beginMusicScaleTrialOnFirstAccess, isPendingMusicScaleHubTrial, musicScaleTrialEnabledForOrganization, hasPriorMusicScaleSubscription, hasActiveStripeMusicScaleContract } from './src/server/services/MusicScaleNoCardTrialService.js';
import { resolveEcosystemAppAccess } from './src/server/services/EcosystemAccessResolver.js';
import { handleMusicScaleHandoffRequest } from './src/server/services/MusicScaleHandoffService.js';
import { readCanonicalEcosystemSessionVersion, revokeCurrentEcosystemSession } from './src/server/services/EcosystemSessionVersionService.js';
import { enforceHandoffRateLimit, validateHandoffOrigin, writeHandoffAuditEvent } from './src/server/services/HandoffSecurityService.js';
import { handleEcosystemAccessProjectionRequest } from './src/server/services/EcosystemAccessProjectionService.js';
import { handleConnectSessionContextRequest } from './src/server/services/ConnectSessionContextService.js';
import { handleConnectUsageRead } from './src/server/services/connectUsageReadHandler.ts';
import { createConnectCommercialUsageRead } from './src/server/services/connectOrganizationUsageRead.ts';
import {
  handleConnectChannelGrantCreateRequest,
  handleConnectChannelSessionRequest
} from './src/server/services/ConnectChannelGrantService.js';
import { handleNestJourneyFollowupContextRequest } from './src/server/services/NestJourneyFollowupContextService.js';
import { stageNestJourneyDue } from './src/server/services/NestJourneyDueOutbox.js';
import { createJourneyQueuedEventAuthority } from './src/server/services/NestJourneyQueuedEventAuthority.js';
import { handleNestJourneyWorkspaceProjectionRequest } from './src/server/services/NestJourneyWorkspaceProjectionService.js';
import { handleNestAiTokenRequest, handleNestAiGuestTokenRequest, handleNestAiJwksRequest, handleNestLocalNestAiSessionTokenRequest } from './src/server/services/NestAiTokenService.js';
import { BillingService } from './src/server/services/BillingService.js';
import { getDefaultPermissions, CURRENT_PERMISSIONS_VERSION } from './src/lib/rbac.js';
import { isCanonicalGlobalRole, isGlobalPrivilegedRole, canEnterAnyOrganization, resolveEcosystemPrivilegePolicy, canManageTenantMembers, canManageTenantBilling, canManageTenantSettings, canExtendHubTrial } from './src/lib/permissionService.js';
import { canChangeSystemRole, isAssignableSystemRole, normalizeLegacySystemRole } from './src/lib/roleResolver.js';
import { 
  MUSIC_SCALE_PLANS, 
  priceIdToMusicScalePlan, 
  normalizeMusicScalePlan,
  resolveMusicScaleEntitlements,
  calculateOccupiedSlots
} from './src/lib/musicScalePlans.js';
import { NESTLOCAL_PLANS, normalizeNestLocalPlan } from './src/lib/nestLocalPlans.js';
import { shouldRepairOrganizationLifecycleStatus } from './src/lib/organizationLifecycle.js';

dotenv.config();

// Configurar Firebase Admin
let db: admin.firestore.Firestore | null = null;
function getDb() {
  if (db) return db;
  try {
    console.log('[BOOTSTRAP] Checking Firebase environment variables...');
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    const saBase64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
    
    console.log(`[BOOTSTRAP] FIREBASE_PROJECT_ID exists: ${!!projectId}`);
    console.log(`[BOOTSTRAP] FIREBASE_CLIENT_EMAIL exists: ${!!clientEmail}`);
    console.log(`[BOOTSTRAP] FIREBASE_PRIVATE_KEY exists: ${!!privateKey}`);
    console.log(`[BOOTSTRAP] FIREBASE_SERVICE_ACCOUNT_BASE64 exists: ${!!saBase64}`);

    if (saBase64 && !admin.apps.length) {
      const serviceAccount = JSON.parse(Buffer.from(saBase64, 'base64').toString('utf8'));
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log('[Firebase Admin] Initialize via base64: SUCCESS');
    } else if (projectId && clientEmail && privateKey && !admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: projectId,
          clientEmail: clientEmail,
          privateKey: privateKey.replace(/\\n/g, '\n'),
        })
      });
      console.log('[Firebase Admin] Initialize via explicit cert config: SUCCESS');
    } else if (projectId && !admin.apps.length) {
      console.log('[Firebase Admin] Trying ADC with Project ID:', projectId);
      admin.initializeApp({
        projectId: projectId,
      });
      console.log('[Firebase Admin] Initialize via FIREBASE_PROJECT_ID: SUCCESS');
    } else if (!admin.apps.length) {
      console.warn('[Firebase Admin] No valid Firebase credentials found in environment.');
    }

    if (admin.apps.length > 0) {
      db = admin.firestore();
      db.settings({ ignoreUndefinedProperties: true });
      console.log('[Firebase Admin] Firestore provider initialized successfully.');
    }
  } catch (error: any) {
    console.error('[Firebase Admin] Init CRASH:', error.message);
    if (error.stack) console.error(error.stack);
  }
  return db;
}

/**
 * Calculates occupied slots for an organization.
 * Counts active/invited members and valid pending invites.
 */
export async function getActiveAndReservedMemberCount(orgId: string): Promise<number> {
  const dbInstance = getDb();
  if (!dbInstance) return 0;

  // 1. Fetch members
  const membersSnap = await dbInstance.collection('organizations').doc(orgId).collection('members').get();
  const members = membersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

  // 2. Fetch pending invites
  const invitesSnap = await dbInstance.collection('organizations').doc(orgId).collection('invites').where('status', '==', 'pending').get();
  const invites = invitesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

  return calculateOccupiedSlots(members, invites);
}

/**
 * Verifies if an organization has slot capacity to add a new member.
 */
export async function canAddOrganizationMember(orgId: string): Promise<{ allowed: boolean; current: number; limit: number; planName: string }> {
  try {
    const dbInstance = getDb();
    if (!dbInstance) {
      return { allowed: true, current: 0, limit: -1, planName: 'starter' };
    }

    // Load subscription and organization doc
    const subDoc = await dbInstance.collection('subscriptions').doc(orgId).get();
    const subscription = subDoc.exists ? subDoc.data() : null;

    const orgDoc = await dbInstance.collection('organizations').doc(orgId).get();
    const organization = orgDoc.exists ? orgDoc.data() : null;

    const entitlements = resolveMusicScaleEntitlements({ subscription, organization });
    const limit = entitlements?.limits?.users ?? 10;

    if (limit === -1) {
      return { allowed: true, current: 0, limit: -1, planName: entitlements.name };
    }

    const current = await getActiveAndReservedMemberCount(orgId);
    return {
      allowed: current < limit,
      current,
      limit,
      planName: entitlements.name
    };
  } catch (err) {
    console.error('[canAddOrganizationMember] Error:', err);
    return { allowed: true, current: 0, limit: -1, planName: 'starter' }; // Default safe fallback
  }
}

/**
 * Throws an error if adding a member exceeds capacity.
 */
export async function assertCanAddOrganizationMember(orgId: string): Promise<void> {
  const check = await canAddOrganizationMember(orgId);
  if (!check.allowed) {
    throw new Error(`Limite de usuários excedido! O plano atual (${check.planName}) permite no máximo ${check.limit} usuários, e a organização já possui ${check.current} vagas ocupadas.`);
  }
}

/**
 * Gets current month usage count for a given operation type (e.g., library_import)
 */
export async function getCurrentMonthUsage(orgId: string, type: string): Promise<number> {
  const dbInstance = getDb();
  if (!dbInstance) return 0;

  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const monthId = `${year}-${month}`; // e.g. "2026-06"

  const docId = `${monthId}_${type}`;
  const docRef = dbInstance.collection('organizations').doc(orgId).collection('musicscale').doc('usage').collection('monthly').doc(docId);
  const docSnap = await docRef.get();
  
  if (docSnap.exists) {
    return docSnap.data()?.count ?? 0;
  }
  
  // Try alternative flat path if nested path doesn't exist
  const altRef = dbInstance.collection('organizations').doc(orgId).collection('musicscale_usage').doc(docId);
  const altSnap = await altRef.get();
  if (altSnap.exists) {
    return altSnap.data()?.count ?? 0;
  }

  return 0;
}

/**
 * Increments current month usage count for a given operation type and stores in both paths for compatibility
 */
export async function incrementMonthUsage(orgId: string, type: string, incrementBy: number = 1): Promise<number> {
  const dbInstance = getDb();
  if (!dbInstance) return 0;

  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const monthId = `${year}-${month}`; // e.g. "2026-06"

  const docId = `${monthId}_${type}`;
  
  // Nested path
  const docRef = dbInstance.collection('organizations').doc(orgId).collection('musicscale').doc('usage').collection('monthly').doc(docId);
  
  // Flat fallback path
  const altRef = dbInstance.collection('organizations').doc(orgId).collection('musicscale_usage').doc(docId);

  let newCount = incrementBy;
  
  await dbInstance.runTransaction(async (transaction) => {
    const docSnap = await transaction.get(docRef);
    if (docSnap.exists) {
      newCount = (docSnap.data()?.count ?? 0) + incrementBy;
    }
    
    transaction.set(docRef, {
      monthId,
      type,
      count: newCount,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    transaction.set(altRef, {
      monthId,
      type,
      count: newCount,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  });

  return newCount;
}

/**
 * Verifies if an organization has capacity for a monthly operation (e.g., library_import)
 */
export async function canPerformOperation(orgId: string, type: string, uid?: string): Promise<{ allowed: boolean; current: number; limit: number; planName: string }> {
  try {
    const dbInstance = getDb();
    if (!dbInstance) {
      return { allowed: true, current: 0, limit: -1, planName: 'starter' };
    }

    let userProfile = null;
    if (uid) {
      const userDoc = await dbInstance.collection('users').doc(uid).get();
      userProfile = userDoc.exists ? userDoc.data() : null;
    }

    // Load subscription and organization doc
    const subDoc = await dbInstance.collection('subscriptions').doc(orgId).get();
    const subscription = subDoc.exists ? subDoc.data() : null;

    const orgDoc = await dbInstance.collection('organizations').doc(orgId).get();
    const organization = orgDoc.exists ? orgDoc.data() : null;

    const entitlements = resolveMusicScaleEntitlements({ subscription, organization, userProfile });
    
    let limit = -1;
    if (type === 'library_import') {
      limit = entitlements?.limits?.libraryImportsPerMonth ?? 0;
    }

    if (limit === -1) {
      return { allowed: true, current: 0, limit: -1, planName: entitlements.name };
    }

    const current = await getCurrentMonthUsage(orgId, type);
    return {
      allowed: current < limit,
      current,
      limit,
      planName: entitlements.name
    };
  } catch (err) {
    console.error('[canPerformOperation] Error:', err);
    return { allowed: true, current: 0, limit: -1, planName: 'starter' };
  }
}

/**
 * Throws an error if the operational limit has been reached
 */
export async function assertCanPerformOperation(orgId: string, type: string, uid?: string): Promise<void> {
  const check = await canPerformOperation(orgId, type, uid);
  if (!check.allowed) {
    if (type === 'library_import') {
      throw new Error(`Você atingiu o limite de ${check.limit} importações da Biblioteca Viva neste mês. Faça upgrade para o Pro para liberar importações ilimitadas.`);
    }
    throw new Error(`Limite mensal excedido! O plano atual (${check.planName}) permite no máximo ${check.limit} operações do tipo "${type}" por mês, e a organização já consumiu ${check.current}.`);
  }
}

import compression from 'compression';

// Centralizer for Stripe access to avoid environment mismatch and provide better logging
let stripeInstance: Stripe | null = null;
function getStripe(): Stripe {
  if (!stripeInstance) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      console.warn('[STRIPE_ENV] WARNING: STRIPE_SECRET_KEY is missing. Using mock key.');
      stripeInstance = new Stripe('sk_test_mock', { apiVersion: '2026-07-29.dahlia' } as any);
    } else {
      const isLive = key.startsWith('sk_live');
      console.log(`[STRIPE_ENV] Initialized in ${isLive ? 'LIVE' : 'TEST'} mode.`);
      stripeInstance = new Stripe(key, { apiVersion: '2026-07-29.dahlia' } as any);
    }
  }
  return stripeInstance;
}

// Billing Service Instance
let billingService: BillingService | null = null;
function getBillingService(): BillingService {
  if (!billingService) {
    const isMock = process.env.STRIPE_SECRET_KEY === undefined;
    billingService = new BillingService(getStripe(), getDb(), isMock);
  }
  return billingService;
}

/**
 * Idempotently and resiliently upserts ecosystem subscription and auto-heals related organization documents
 */
export async function upsertEcosystemSubscription(params: {
  userId: string;
  orgId: string;
  subscription: Stripe.Subscription;
  eventCreatedTs: number;
  event_type: string;
  userEmail?: string | null;
}) {
  const { userId, orgId, subscription, eventCreatedTs, event_type } = params;
  const metadataApp = String((subscription as any).metadata?.app || '').toLowerCase();
  const appId: 'musicscale' | 'nestlocal' = metadataApp === 'nestlocal' ? 'nestlocal' : 'musicscale';
  const db = getDb();
  if (!db) {
    throw new Error('Database not initialized in upsertEcosystemSubscription');
  }

  const subRef = db.collection('subscriptions').doc(orgId);
  const orgRef = db.collection('organizations').doc(orgId);
  const legacyMemberRef = db.collection('organization_members').doc(`${userId}_${orgId}`);
  const memberRef = db.collection('organizations').doc(orgId).collection('members').doc(userId);
  const userRef = db.collection('users').doc(userId);

  // Fetch all documents in parallel to check if any are missing (for self-healing)
  const [subDoc, orgDoc, legacyMemberDoc, memberDoc, userDoc] = await Promise.all([
    subRef.get(),
    orgRef.get(),
    legacyMemberRef.get(),
    memberRef.get(),
    userRef.get()
  ]);

  const anyMissing = !subDoc.exists || !orgDoc.exists || !memberDoc.exists || !userDoc.exists;

  // Idempotency: if all documents exist, check the incoming timestamp
  if (!anyMissing) {
    const existingTs = subDoc.data()?.apps?.[appId]?.lastStripeEventTs
      || (appId === 'musicscale' ? (subDoc.data()?.lastStripeEventTs || orgDoc.data()?.lastStripeEventTs) : 0)
      || 0;
    
    // Protect against an old canceled subscription overwriting a newer active/trialing one
    const existingAppSubscription = subDoc.data()?.apps?.[appId] || {};
    const existingStatus = existingAppSubscription.status || (appId === 'musicscale' ? subDoc.data()?.status : null);
    const existingSubId = existingAppSubscription.stripeSubscriptionId || (appId === 'musicscale' ? subDoc.data()?.stripeSubscriptionId : null);
    const incomingStatus = subscription.status;
    const incomingSubId = subscription.id;

    if (existingSubId && existingSubId !== incomingSubId) {
        if (['active', 'trialing', 'pro'].includes(existingStatus) && ['canceled', 'unpaid', 'past_due', 'incomplete_expired'].includes(incomingStatus)) {
            console.log(`[UPSERT_ECOSYSTEM_SUBSCRIPTION] Protection Skip: Org ${orgId} has an active/trialing sub (${existingSubId}), ignoring incoming canceled/unpaid event for older sub (${incomingSubId}).`);
            
            // Preserve the old sub in history, without overwriting the canonical org subscription
            const historyRef = db.collection('subscriptions').doc(orgId).collection('history').doc(incomingSubId);
            await historyRef.set({
               stripeSubscriptionId: incomingSubId,
               status: incomingStatus,
               lastStripeEventTs: eventCreatedTs,
               updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, { merge: true });

            return {
              success: true,
              skipped: true,
              createdDocuments: [],
              updatedDocuments: [],
              resolvedPlan: existingAppSubscription.plan || (appId === 'musicscale' ? subDoc.data()?.plan : 'essential') || 'starter',
              trialEndsAt: existingAppSubscription.trialEndsAt ? (existingAppSubscription.trialEndsAt instanceof admin.firestore.Timestamp ? existingAppSubscription.trialEndsAt.toDate() : new Date(existingAppSubscription.trialEndsAt)) : null
            };
        }
    }

    if (existingTs && existingTs > eventCreatedTs) {
      console.log(`[UPSERT_ECOSYSTEM_SUBSCRIPTION] Idempotency Skip for UID: ${userId}, Org: ${orgId}. Existing event TS ${existingTs} is newer than incoming ${eventCreatedTs} from ${event_type}.`);
      return {
        success: true,
        skipped: true,
        createdDocuments: [],
        updatedDocuments: [],
        resolvedPlan: existingAppSubscription.plan || (appId === 'musicscale' ? subDoc.data()?.plan : 'essential') || 'starter',
        trialEndsAt: existingAppSubscription.trialEndsAt ? (existingAppSubscription.trialEndsAt instanceof admin.firestore.Timestamp ? existingAppSubscription.trialEndsAt.toDate() : new Date(existingAppSubscription.trialEndsAt)) : null
      };
    }
  }

  const createdDocuments: string[] = [];
  const updatedDocuments: string[] = [];

  if (!subDoc.exists) createdDocuments.push(`subscriptions/${orgId}`);
  else updatedDocuments.push(`subscriptions/${orgId}`);

  if (!orgDoc.exists) createdDocuments.push(`organizations/${orgId}`);
  else updatedDocuments.push(`organizations/${orgId}`);

  if (!orgDoc.exists) {
    createdDocuments.push(`organizations/${orgId}/members/${userId}`);
    createdDocuments.push(`organization_members/${userId}_${orgId}`);
  }

  if (!userDoc.exists) createdDocuments.push(`users/${userId}`);
  else updatedDocuments.push(`users/${userId}`);

  // Resolve userEmail fallback
  let userEmail = params.userEmail;
  if (!userEmail && userDoc.exists) {
    userEmail = userDoc.data()?.email;
  }
  if (!userEmail && stripeInstance && subscription.customer) {
     try {
        const custObj = await stripeInstance.customers.retrieve(subscription.customer as string);
        if (custObj && !custObj.deleted && (custObj as any).email) {
           userEmail = (custObj as any).email;
        }
     } catch (err) {
        console.warn('[UPSERT_ECOSYSTEM_SUBSCRIPTION] Failed to retrieve customer email:', err);
     }
  }

  const subscriptionPeriodEndSeconds = Number(
    (subscription as any).current_period_end ||
    (subscription as any).items?.data?.[0]?.current_period_end ||
    (subscription as any).trial_end ||
    0
  );
  const currentPeriodEnd = subscriptionPeriodEndSeconds > 0
    ? admin.firestore.Timestamp.fromMillis(subscriptionPeriodEndSeconds * 1000)
    : null;
  const trialEnd = (subscription as any).trial_end
    ? admin.firestore.Timestamp.fromMillis((subscription as any).trial_end * 1000)
    : null;
  const hasAccess = ['active', 'trialing', 'trial', 'pro'].includes(subscription.status);

  const priceId = (subscription as any).items?.data?.[0]?.price?.id || null;
  const metadataPlan = (subscription as any).metadata?.plan || (appId === 'nestlocal' ? 'essential' : 'starter');
  const resolvedPlan = appId === 'nestlocal'
    ? normalizeNestLocalPlan(metadataPlan)
    : (priceIdToMusicScalePlan(priceId) || normalizeMusicScalePlan(metadataPlan));
  const planDetails = appId === 'nestlocal'
    ? NESTLOCAL_PLANS[resolvedPlan as keyof typeof NESTLOCAL_PLANS]
    : (MUSIC_SCALE_PLANS[resolvedPlan as keyof typeof MUSIC_SCALE_PLANS] || MUSIC_SCALE_PLANS.starter);
  const cancelAtPeriodEnd = (subscription as any).cancel_at_period_end || false;

  const batch = db.batch();

  // 1. subscriptions/{orgId}
  const appSubscriptionPayload = {
    app: appId,
    status: subscription.status,
    plan: resolvedPlan,
    priceId,
    stripeCustomerId: subscription.customer,
    stripeSubscriptionId: subscription.id,
    trialEndsAt: trialEnd,
    currentPeriodEnd,
    cancelAtPeriodEnd,
    limits: planDetails.limits,
    features: planDetails.features,
    trialUsed: true,
    lastStripeEventTs: eventCreatedTs,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  const subscriptionPayload: any = {
    schemaVersion: 2,
    organizationId: orgId,
    stripeCustomerId: subscription.customer,
    [`apps.${appId}`]: appSubscriptionPayload,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };
  if (appId === 'musicscale') {
    Object.assign(subscriptionPayload, {
      app: 'musicscale',
      status: subscription.status,
      plan: resolvedPlan,
      priceId,
      stripeSubscriptionId: subscription.id,
      trialEndsAt: trialEnd,
      currentPeriodEnd,
      cancelAtPeriodEnd,
      limits: planDetails.limits,
      features: {
        globalLibrary: hasAccess,
        musicScale: hasAccess,
        ...planDetails.features,
      },
      supportTier: (planDetails.features as any)?.supportTier || 'basic',
      lastStripeEventTs: eventCreatedTs,
    });
  }
  batch.set(subRef, subscriptionPayload, { merge: true });

  // 2. organizations/{orgId}
  const orgName = orgDoc.exists ? (orgDoc.data()?.name || `Organização de ${userEmail || userId}`) : `Organização de ${userEmail || userId}`;
  const orgPayload: any = {
    name: orgName,
    enabledApps: admin.firestore.FieldValue.arrayUnion(appId),
    
    // Nested app cache object
    [`apps.${appId}.access`]: hasAccess,
    [`apps.${appId}.status`]: subscription.status,
    [`apps.${appId}.plan`]: resolvedPlan,
    [`apps.${appId}.features`]: planDetails.features,
    [`apps.${appId}.limits`]: planDetails.limits,
    [`apps.${appId}.currentPeriodEnd`]: currentPeriodEnd,
    [`apps.${appId}.trialEndsAt`]: trialEnd,
    [`apps.${appId}.cancelAtPeriodEnd`]: cancelAtPeriodEnd,
    [`apps.${appId}.updatedAt`]: admin.firestore.FieldValue.serverTimestamp(),
    [`apps.${appId}.planUpdatedAt`]: admin.firestore.FieldValue.serverTimestamp(),
    
    planUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
    entitlementsVersion: 2,
    
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };
  if (appId === 'musicscale') {
    Object.assign(orgPayload, {
      plan: resolvedPlan,
      subscriptionPlan: resolvedPlan,
      subscriptionStatus: subscription.status,
      'apps.musicscale.supportTier': (planDetails.features as any)?.supportTier || 'basic',
      lastStripeEventTs: eventCreatedTs,
    });
  }

  // Tenant lifecycle is independent from billing lifecycle. Older versions
  // accidentally wrote Stripe values such as "trialing" into organization.status,
  // which disabled invitations/bootstrap even though the customer had paid.
  // Heal only missing/known billing-derived values; never reactivate an
  // administratively archived/inactive/suspended/disabled organization.
  const existingOrganizationStatus = orgDoc.exists ? orgDoc.data()?.status : null;
  if (!orgDoc.exists || shouldRepairOrganizationLifecycleStatus(existingOrganizationStatus)) {
    orgPayload.status = 'active';
  }
  
  if (!orgDoc.exists) {
     // Ownership is established only when checkout creates a brand-new
     // organization. Subscription reconciliation must never transfer an
     // existing tenant to the user associated with a Stripe event.
     orgPayload.ownerUid = userId;
     orgPayload.ownerUserId = userId;
     orgPayload.ownerId = userId;
     orgPayload.owner_user_id = userId;
     orgPayload.createdAt = admin.firestore.FieldValue.serverTimestamp();
  }
  batch.set(orgRef, orgPayload, { merge: true });

  // 3. Authorization membership is not a billing projection.
  // For an existing organization, Stripe sync must never grant or overwrite
  // organization roles. Only a newly-created tenant gets its initial owner.
  if (!orgDoc.exists) {
    const memberData: any = {
       uid: userId,
       email: userEmail || '',
       organizationId: orgId,
       role: 'owner',
       organizationRole: 'owner',
       appRole: 'Administrador',
       status: 'active',
       permissionsVersion: CURRENT_PERMISSIONS_VERSION,
       permissions: getDefaultPermissions('owner'),
       updatedAt: admin.firestore.FieldValue.serverTimestamp(),
       createdAt: admin.firestore.FieldValue.serverTimestamp(),
       joinedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    batch.set(memberRef, memberData, { merge: true });
    batch.set(legacyMemberRef, memberData, { merge: true });
  }

  // 4. users/{userId}
  const userPayload: any = {
     organizationId: orgId,
     activeOrganizationId: orgId,
     primaryOrganizationId: orgId,
     defaultOrganizationId: orgId,
     stripeCustomerId: subscription.customer,
     updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };
  if (appId === 'musicscale') {
    Object.assign(userPayload, {
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      trialEndsAt: trialEnd,
      currentPeriodEnd,
      cancelAtPeriodEnd,
    });
  }
  
  if (userEmail && (!userDoc.exists || !userDoc.data()?.email)) {
     userPayload.email = userEmail;
  }
  if (!userDoc.exists || !userDoc.data()?.displayName) {
     userPayload.displayName = userEmail ? userEmail.split('@')[0] : 'Usuário ' + userId.substring(0, 5);
  }
  if (!userDoc.exists || !userDoc.data()?.systemRole) {
     userPayload.systemRole = 'user';
  }
  if (!userDoc.exists || !userDoc.data()?.createdAt) {
     userPayload.createdAt = admin.firestore.FieldValue.serverTimestamp();
  }
  batch.set(userRef, userPayload, { merge: true });

  await batch.commit();

  console.log('[UPSERT_ECOSYSTEM_SUBSCRIPTION] Complete:', {
    orgId,
    uid: userId,
    subscriptionId: subscription.id,
    customerId: subscription.customer,
    status: subscription.status,
    app: appId,
    plan: resolvedPlan,
    trialEndsAt: trialEnd ? trialEnd.toDate().toISOString() : null,
    createdDocuments,
    updatedDocuments
  });

  return {
    success: true,
    skipped: false,
    createdDocuments,
    updatedDocuments,
    resolvedPlan,
    trialEndsAt: trialEnd ? trialEnd.toDate() : null
  };
}


async function fetchMarketplaceWithRetry(
  url: string | URL,
  init: RequestInit = {},
  label = 'marketplace',
  maxAttempts = 4,
) {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, init);
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === maxAttempts) return response;

      const retryAfterSeconds = Number(response.headers.get('retry-after') || 0);
      // Never hammer a provider during its cooldown or block a UI request for minutes.
      if(response.status===429 && (!Number.isFinite(retryAfterSeconds) || retryAfterSeconds>3))return response;
      const delayMs = Math.min(3000,Math.max(
        Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : 0,
        Math.min(2000,500 * (2 ** (attempt - 1))),
      ));
      console.warn('[NestAffiliate/provider] retry', {
        label,
        status: response.status,
        attempt,
        delayMs,
      });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) throw error;
      const delayMs = Math.min(6000, 500 * (2 ** (attempt - 1)));
      console.warn('[NestAffiliate/provider] network retry', {
        label,
        attempt,
        delayMs,
        message: error instanceof Error ? error.message : String(error),
      });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('PROVIDER_REQUEST_FAILED');
}

/**
 * Previously observed official products only. Saved records are research candidates,
 * not verified offers; never reuse stale price, sales, stock, commission or affiliate link.
 */
async function respondWithMeliPriorResearch(input:{
  organizationId:string;query:string;limit:number;res:any;reason:string;
  providerStatus?:number;retryAfterSeconds?:number;
}):Promise<boolean>{
  try{
    const currentDb=getDb();
    if(!currentDb)return false;
    const prior=await readMeliPriorResearch({
      db:currentDb,organizationId:input.organizationId,query:input.query,limit:input.limit,
    });
    if(!prior.length)return false;
    const oldest=prior.map(item=>Date.parse(item.observedAt)).sort((a,b)=>a-b)[0]||Date.now();
    if(input.retryAfterSeconds)input.res.setHeader('Retry-After',String(input.retryAfterSeconds));
    input.res.setHeader('Cache-Control','private, no-store');
    input.res.setHeader('X-NestAffiliate-Provider-Fallback','meli-prior-official-research');
    input.res.json({
      products:prior.map(item=>item.product),
      query:input.query,provider:'MELI',source:'nestaffiliate-prior-official-observation',
      degraded:true,degradedReason:input.reason,
      observedAt:new Date(oldest).toISOString(),
      meta:{catalogTotal:prior.length,candidates:prior.length,detailed:0,usable:prior.length,
        minSoldQuantity:0,discoveryMode:true,researchOnly:true,sourceLimited:true,
        staleObservation:true,providerStatus:input.providerStatus??null,
        rejectedUnavailable:0,rejectedLowSales:0,rejectedUnverified:0},
    });
    return true;
  }catch(err){
    console.warn('[NestAffiliate/MELI] prior official research unavailable',
      err instanceof Error ? err.name : 'UNKNOWN');
    return false;
  }
}

async function respondWithMercadoLivreSearchFallback(input: {
  organizationId: string;
  query: string;
  limit: number;
  res: any;
  accessToken?: string;
  reason: string;
  discoveryMode?: boolean;
}) {
  const fallbackUrl = new URL('https://api.mercadolibre.com/sites/MLB/search');
  fallbackUrl.searchParams.set('q', input.query);
  fallbackUrl.searchParams.set('limit', String(Math.max(1, Math.min(input.limit, 20))));

  const headers: Record<string,string> = { Accept: 'application/json' };
  if (input.accessToken) headers.Authorization = `Bearer ${input.accessToken}`;

  let response:Response;
  try{
    response=await fetchMarketplaceWithRetry(fallbackUrl,{headers},'meli-public-search-fallback',2);
  }catch{
    if(await respondWithMeliPriorResearch({...input,reason:'MELI_SITE_SEARCH_NETWORK'}))return;
    return input.res.status(503).json({error:'MELI_PROVIDER_UNAVAILABLE',fallbackAttempted:true});
  }
  if (!response.ok) {
    if(response.status===403 || response.status===401 || response.status>=500){
      if(await respondWithMeliPriorResearch({
        ...input,providerStatus:response.status,reason:'MELI_SITE_SEARCH_'+response.status,
      }))return;
    }
    if (response.status === 429) {
      const retryAfterSeconds = resolveNestAffiliateRetryAfterSeconds(response.headers.get('Retry-After'));
      if(await respondWithMeliPriorResearch({...input,providerStatus:429,
        retryAfterSeconds,reason:'MELI_PROVIDER_RATE_LIMITED'}))return;
      input.res.setHeader('Retry-After', String(retryAfterSeconds));
      input.res.setHeader('Cache-Control', 'private, no-store');
      return input.res.status(429).json({
        error: 'MELI_PROVIDER_RATE_LIMITED',
        providerStatus: 429,
        fallbackAttempted: true,
        retryAfterSeconds,
      });
    }
    const body = await response.text();
    console.error('[NestAffiliate/MELI] fallback search failed', {
      status: response.status,
      reason: input.reason,
      body: body.slice(0, 220),
    });
    return input.res.status(502).json({
      error: 'MELI_SEARCH_FAILED',
      providerStatus: response.status,
      fallbackAttempted: true,
    });
  }

  const payload = await response.json() as {
    paging?: { total?: number };
    results?: Array<Record<string, any>>;
  };
  const observedAt = new Date().toISOString();
  const rows = Array.isArray(payload.results) ? payload.results : [];
  const products = rows.flatMap((item) => {
    const id = String(item.id || '').trim();
    const title = String(item.title || '').trim();
    const permalink = String(item.permalink || '').trim();
    if (!id || !title || !permalink) return []; // Never manufacture an offer identity

    const price = Number(item.price);
    // Omitted fields are UNKNOWN, never inferred to zero.
    const observedNumber=(value:unknown)=>{
      if(value===undefined||value===null||value==='')return Number.NaN;
      const numeric=Number(value);
      return Number.isFinite(numeric)?numeric:Number.NaN;
    };
    const soldQuantity = observedNumber(item.sold_quantity);
    const availableQuantity = observedNumber(item.available_quantity);
    const thumbnail = String(item.thumbnail || item.secure_thumbnail || '').replace(/^http:/, 'https:');
    const status = String(item.status || '').toLowerCase();
    return [{
      productId: `meli:${id}`,
      organizationId: input.organizationId,
      marketplace: 'MELI',
      externalId: id,
      listingVerified: status === 'active',
      title: { value: title, source: 'mercadolivre-site-search', observedAt },
      url: { value: permalink, source: 'mercadolivre-site-search', observedAt },
      ...(Number.isFinite(price) && price > 0 ? {
        price: { value: price, source: 'mercadolivre-site-search', observedAt },
      } : {}),
      currency: { value: String(item.currency_id || 'BRL'), source: 'mercadolivre-site-search', observedAt },
      ...(item.seller?.nickname ? {
        sellerName: { value: String(item.seller.nickname), source: 'mercadolivre-site-search', observedAt },
      } : {}),
      ...(Number.isFinite(soldQuantity) && soldQuantity >= 0 ? {
        soldQuantity: { value: soldQuantity, source: 'mercadolivre-site-search', observedAt },
      } : {}),
      ...(Number.isFinite(availableQuantity) && availableQuantity >= 0 ? {
        availableQuantity: { value: availableQuantity, source: 'mercadolivre-site-search', observedAt },
      } : {}),
      availability: {
        value: status && status !== 'active'
          ? 'unavailable'
          : status === 'active' && Number.isFinite(availableQuantity)
            ? (availableQuantity > 0 ? 'available' : 'unavailable')
            : 'unknown',
        source: 'mercadolivre-site-search',
        observedAt,
      },
      ...(thumbnail ? {
        imageUrl: { value: thumbnail, source: 'mercadolivre-site-search', observedAt },
      } : {}),
      assetRights: 'UNKNOWN',
    }];
  }).slice(0, input.limit);

  input.res.setHeader('Cache-Control', 'private, no-store');
  input.res.setHeader('X-NestAffiliate-Provider-Fallback', 'mercadolivre-site-search');
  return input.res.json({
    products,
    query: input.query,
    provider: 'MELI',
    source: 'mercadolivre-site-search',
    observedAt,
    degraded: true,
    degradedReason: input.reason,
    meta: {
      catalogTotal: Number(payload.paging?.total || rows.length),
      candidates: rows.length,
      detailed: rows.length,
      usable: products.length,
      minSoldQuantity: 0,
      discoveryMode: Boolean(input.discoveryMode),
      sourceLimited: true,
      rejectedUnavailable: 0,
      rejectedLowSales: 0,
      rejectedUnverified: Math.max(0, rows.length - products.length),
    },
  });
}


async function handleNestAffiliateMeliResolve(req:any,res:any){
  const authorization=String(req.headers.authorization || '');
  if(!authorization.startsWith('Bearer '))return res.status(401).json({error:'UNAUTHENTICATED'});
  let uid:string;
  try{uid=(await admin.auth().verifyIdToken(authorization.slice(7))).uid;}
  catch{return res.status(401).json({error:'INVALID_TOKEN'});}
  const organizationId=String(req.body?.organizationId || '').trim();
  const inputUrl=String(req.body?.url || '').trim();
  if(!organizationId || organizationId.length>256 || organizationId.includes('/') ||
     inputUrl.length>1200 || !safeMeliLink(inputUrl))
    return res.status(400).json({error:'INVALID_REQUEST'});
  const firestore=getDb();
  if(!firestore)return res.status(503).json({error:'DATABASE_UNAVAILABLE'});
  const [user,org,member]=await Promise.all([
    firestore.collection('users').doc(uid).get(),
    firestore.collection('organizations').doc(organizationId).get(),
    firestore.collection('organizations').doc(organizationId).collection('members').doc(uid).get(),
  ]);
  if(!org.exists)return res.status(404).json({error:'ORGANIZATION_NOT_FOUND'});
  const actor=user.data() || {}, organization=org.data() || {}, membership=member.data() || {};
  const global=isGlobalPrivilegedRole(String(actor.systemRole || actor.globalRole || '').toLowerCase());
  const owner=[organization.ownerUid,organization.ownerId,organization.ownerUserId,organization.owner_user_id].includes(uid);
  const memberActive=member.exists && ['active','ativo'].includes(String(membership.status || 'active').toLowerCase())
    && ['owner','admin','editor','viewer'].includes(String(membership.role || membership.organizationRole || '').toLowerCase());
  if(!global && !owner && !memberActive)return res.status(403).json({error:'FORBIDDEN'});
  const access=organization.apps?.nestaffiliate;
  const enabled=access===true || access?.enabled===true ||
    ['active','trialing'].includes(String(access?.status || '').toLowerCase());
  if(!global && !enabled)return res.status(403).json({error:'NESTAFFILIATE_NOT_ENABLED'});
  res.setHeader('Cache-Control','private, no-store');
  let landing:Awaited<ReturnType<typeof resolveMeliLanding>>;
  try{landing=await resolveMeliLanding(inputUrl);}
  catch{return res.json({status:'UNRESOLVED',reason:'SHORTLINK_NOT_RESOLVED'});}
  const canonical=landing.canonicalUrl;
  const itemId=itemIdFromMeliUrl(canonical);
  const metadataDraft=()=>{
    if(!landing.title)return null;
    const observedAt=new Date().toISOString();
    const fact=<T,>(value:T)=>({value,observedAt,source:'public-page-metadata-unverified'});
    const key=crypto.createHash('sha256').update(canonical).digest('hex').slice(0,20);
    return {status:'RESOLVED',canonicalUrl:canonical,metadataOnly:true,
      product:{organizationId,marketplace:'MELI',productId:'meli:metadata:'+key,
        externalId:'metadata-'+key,title:fact(landing.title),url:fact(canonical),
        currency:fact('BRL'),availability:fact('unknown'),
        listingVerified:false,assetRights:'UNKNOWN',
        ...(landing.imageUrl?{imageUrl:fact(landing.imageUrl)}:{})}};
  };

  if(!itemId){
    // Catalog pages have a product family ID, not an exact offer. Never claim
    // a vendor, price, sales or available inventory for the whole catalog.
    const catalogId=catalogIdFromMeliUrl(canonical);
    if(!catalogId)return res.json(metadataDraft()||{status:'UNRESOLVED',canonicalUrl:canonical,reason:'LISTING_ID_UNKNOWN'});
    try{
      const response=await fetch('https://api.mercadolibre.com/products/'+encodeURIComponent(catalogId),{
        headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000),
      });
      if(!response.ok)return res.json(metadataDraft()||{status:'SOURCE_LIMITED',canonicalUrl:canonical});
      const catalog=officialMeliCatalog(await response.json(),catalogId);
      if(!catalog)return res.json(metadataDraft()||{status:'UNRESOLVED',canonicalUrl:canonical,reason:'CATALOG_NOT_FOUND'});
      const observedAt=new Date().toISOString(),source='mercadolivre-catalog-api';
      const val=<T,>(value:T)=>({value,source,observedAt});
      return res.json({status:'RESOLVED',canonicalUrl:canonical,observedAt,catalogOnly:true,product:{
        organizationId,productId:'meli:catalog:'+catalogId,externalId:catalogId,
        catalogProductId:'CATALOG_ONLY_'+catalogId,listingVerified:false,
        marketplace:'MELI',title:val(catalog.title),url:val(canonical),
        currency:val('BRL'),availability:val('unknown'),assetRights:'UNKNOWN',
        ...(catalog.imageUrl?{imageUrl:val(catalog.imageUrl)}:{}),
      }});
    }catch{return res.json(metadataDraft()||{status:'SOURCE_LIMITED',canonicalUrl:canonical});}
  }
  try{
    const renewed=await ensureNestAffiliateMeliToken({db:firestore,organizationId});
    const response=await fetch('https://api.mercadolibre.com/items/'+encodeURIComponent(itemId),{
      headers:{Accept:'application/json',...(renewed.token?{Authorization:'Bearer '+renewed.token}:{})},
      signal:AbortSignal.timeout(9500),
    });
    if(!response.ok)return res.json(metadataDraft()||{status:'SOURCE_LIMITED',canonicalUrl:canonical});
    const item=officialMeliItem(await response.json(),itemId);
    if(!item)return res.json(metadataDraft()||{status:'UNRESOLVED',canonicalUrl:canonical,reason:'ITEM_MISMATCH'});
    const observedAt=new Date().toISOString(),source='mercadolivre-items-api';
    const value=<T,>(v:T)=>({value:v,source,observedAt});
    const product={
      organizationId,productId:'meli:'+item.id,externalId:item.id,marketplace:'MELI',
      title:value(item.title),url:value(item.url),currency:value(item.currency),
      availability:value(item.availability),listingVerified:true,assetRights:'UNKNOWN',
      ...(item.price!==undefined?{price:value(item.price)}:{}),
      ...(item.imageUrl?{imageUrl:value(item.imageUrl)}:{}),
      ...(item.soldQuantity!==undefined?{soldQuantity:value(item.soldQuantity)}:{}),
      ...(item.availableQuantity!==undefined?{availableQuantity:value(item.availableQuantity)}:{}),
    };
    return res.json({status:'RESOLVED',canonicalUrl:item.url,product,observedAt});
  }catch{return res.json(metadataDraft()||{status:'SOURCE_LIMITED',canonicalUrl:canonical});}
}

async function handleNestAffiliateMercadoLivreSearch(req: any, res: any) {
  try {
    const authHeader = String(req.headers.authorization || '');
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'UNAUTHENTICATED' });
    }

    let decodedToken: admin.auth.DecodedIdToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
    } catch {
      return res.status(401).json({ error: 'INVALID_TOKEN' });
    }

    const organizationId = String(req.query.organizationId || '').trim();
    const query = String(req.query.q || '').trim();
    const requestedLimit = Number(req.query.limit || 12);
    // Only an explicit V4 client request enters investigation mode; legacy remains unchanged.
    const discoveryMode = req.query.mode === 'discovery_v4';
    const limit = Math.max(1, Math.min(Number.isFinite(requestedLimit) ? Math.floor(requestedLimit) : 12, 20));

    if (
      !organizationId ||
      organizationId.length > 256 ||
      organizationId.includes('/') ||
      organizationId.includes('\\') ||
      query.length < 2 ||
      query.length > 160
    ) {
      return res.status(400).json({ error: 'INVALID_REQUEST' });
    }

    const dbInstance = getDb();
    if (!dbInstance) {
      return res.status(503).json({ error: 'DATABASE_UNAVAILABLE' });
    }

    const [actorSnap, orgSnap, memberSnap] = await Promise.all([
      dbInstance.collection('users').doc(decodedToken.uid).get(),
      dbInstance.collection('organizations').doc(organizationId).get(),
      dbInstance.collection('organizations').doc(organizationId).collection('members').doc(decodedToken.uid).get(),
    ]);

    if (!orgSnap.exists) {
      return res.status(404).json({ error: 'ORGANIZATION_NOT_FOUND' });
    }

    const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
    const orgData = orgSnap.data() || {};
    const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
    const systemRole = String(actorData.systemRole || actorData.globalRole || '').toLowerCase();
    const isGlobal = isGlobalPrivilegedRole(systemRole);
    const isOwner = [
      orgData.ownerUid,
      orgData.ownerId,
      orgData.ownerUserId,
      orgData.owner_user_id,
    ].some((value) => value === decodedToken.uid);
    const memberStatus = String(memberData.status || 'active').toLowerCase();
    const memberRole = String(memberData.role || memberData.organizationRole || '').toLowerCase();
    const activeMember =
      memberSnap.exists &&
      ['active', 'ativo'].includes(memberStatus) &&
      ['owner', 'admin', 'editor', 'viewer'].includes(memberRole);

    if (!isGlobal && !isOwner && !activeMember) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }

    const appAccess = orgData.apps?.nestaffiliate;
    const entitlementActive =
      appAccess === true ||
      appAccess?.enabled === true ||
      ['active', 'trialing'].includes(String(appAccess?.status || '').toLowerCase());

    if (!isGlobal && !entitlementActive) {
      return res.status(403).json({ error: 'NESTAFFILIATE_NOT_ENABLED' });
    }

    const secretSnap = await dbInstance
      .collection('organizations')
      .doc(organizationId)
      .collection('products')
      .doc('nestaffiliate')
      .collection('providerSecretState')
      .doc('mercadolivre')
      .get();

    if (!secretSnap.exists) {
      return respondWithMercadoLivreSearchFallback({
        organizationId,
        query,
        limit,
        res,
        reason: 'MELI_NOT_CONNECTED',
        discoveryMode,
      });
    }

    const secretState = secretSnap.data() || {};
    let accessToken = String(secretState.accessToken || '');
    const expiresAtMs = Date.parse(String(secretState.accessTokenExpiresAt || ''));
    if (!accessToken || !Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now() + 90_000) {
      const renewed=await ensureNestAffiliateMeliToken({db:dbInstance,organizationId});
      if(renewed.token)accessToken=renewed.token;
      else {
        return respondWithMercadoLivreSearchFallback({
          organizationId,query,limit,res,
          reason: 'MELI_TOKEN_'+renewed.reason,discoveryMode,
        });
      }
    }

    const MIN_SOLD_QUANTITY = discoveryMode ? 0 : 100;
    const searchUrl = new URL('https://api.mercadolibre.com/products/search');
    searchUrl.searchParams.set('status', 'active');
    searchUrl.searchParams.set('site_id', 'MLB');
    searchUrl.searchParams.set('q', query);
    // Pull a bounded official page. In investigation mode, missing sales is UNKNOWN,
    // never a confirmed zero. Publication-time gates remain independent.
    searchUrl.searchParams.set('limit', '20');

    const providerHeaders = { Authorization: `Bearer ${accessToken}` };
    let searchResponse = await fetchMarketplaceWithRetry(
      searchUrl,
      { headers: providerHeaders },
      'meli-catalog-search',
      2,
    );
    if(searchResponse.status===401){
      // A previously accepted access token may be revoked before its nominal expiry.
      const renewed=await ensureNestAffiliateMeliToken({
        db:dbInstance,organizationId,force:true,
      });
      if(renewed.token){
        accessToken=renewed.token;
        providerHeaders.Authorization='Bearer '+accessToken;
        searchResponse=await fetchMarketplaceWithRetry(searchUrl,{headers:providerHeaders},'meli-catalog-search-renewed',1);
      }
    }

    if (!searchResponse.ok) {
      const providerBody = await searchResponse.text();
      console.error('[NestAffiliate/MELI] catalog search failed', searchResponse.status, providerBody.slice(0, 240));
      return respondWithMercadoLivreSearchFallback({
        organizationId,
        query,
        limit,
        res,
        accessToken,
        reason: `MELI_CATALOG_${searchResponse.status}`,
        discoveryMode,
      });
    }

    const searchPayload = await searchResponse.json() as {
      paging?: { total?: number; limit?: number; offset?: number };
      results?: Array<Record<string, any>>;
    };
    const candidates = (searchPayload.results || [])
      .map((item) => ({
        id: String(item.id || ''),
        name: String(item.name || item.family_name || ''),
        status: String(item.status || ''),
        permalink: String(item.permalink || ''),
        pictures: Array.isArray(item.pictures) ? item.pictures : [],
        buy_box_winner: item.buy_box_winner || null,
      }))
      .filter((item) => item.id)
      .slice(0, 20);

    const detailRows = await Promise.all(
      candidates.map(async (candidate) => {
        try {
          const detailResponse = await fetchMarketplaceWithRetry(
            `https://api.mercadolibre.com/products/${encodeURIComponent(candidate.id)}`,
            { headers: providerHeaders },
            'meli-catalog-detail',
            3,
          );
          if (!detailResponse.ok) {
            console.warn('[NestAffiliate/MELI] catalog detail unavailable; using search candidate', candidate.id, detailResponse.status);
            return { candidate, detail: null, detailVerified: false };
          }
          const detail = await detailResponse.json() as Record<string, any>;
          return { candidate, detail, detailVerified: true };
        } catch (error) {
          console.warn('[NestAffiliate/MELI] catalog detail request failed; using search candidate', candidate.id, error instanceof Error ? error.message : String(error));
          return { candidate, detail: null, detailVerified: false };
        }
      }),
    );

    // Catalog "active" is not enough to prove that the listing/variation the
    // user will actually open is available. Resolve the real winning ITEM and
    // validate its live stock + sales before returning it to NestAffiliate.
    const winnerIds = [...new Set(
      detailRows.flatMap((row) => {
        const winner = row?.detail?.buy_box_winner || row?.candidate?.buy_box_winner || {};
        const itemId = String(winner?.item_id || '').trim();
        return itemId ? [itemId] : [];
      }),
    )].slice(0, 20);

    const itemFields = [
      'body.id',
      'body.status',
      'body.title',
      'body.permalink',
      'body.price',
      'body.currency_id',
      'body.available_quantity',
      'body.sold_quantity',
      'body.thumbnail',
      'body.catalog_product_id',
      'body.variations',
    ].join(',');

    let itemRows: Array<{ id?: string; status_code?: number; body?: Record<string, any> }> = [];
    if (winnerIds.length) {
      const itemResponse = await fetchMarketplaceWithRetry(
        `https://api.mercadolibre.com/items/bulk?ids=${encodeURIComponent(winnerIds.join(','))}&attributes=${encodeURIComponent(itemFields)}`,
        { headers: providerHeaders },
        'meli-items-bulk',
        3,
      );
      if (!itemResponse.ok) {
        const providerBody = await itemResponse.text();
        console.warn('[NestAffiliate/MELI] optional item enrichment failed', itemResponse.status, providerBody.slice(0, 240));
      } else {
        itemRows = await itemResponse.json() as Array<{ id?: string; status_code?: number; body?: Record<string, any> }>;
      }
    }

    const itemById = new Map<string, Record<string, any>>(
      itemRows
        .filter((row) => row?.status_code === 200 && row?.body?.id)
        .map((row) => [String(row.body!.id), row.body!]),
    );

    const observedAt = new Date().toISOString();
    let rejectedUnavailable = 0;
    let rejectedLowSales = 0;
    let rejectedUnverified = 0;

    const products = detailRows.flatMap((row) => {
      const candidate = row.candidate;
      const product: Record<string, any> = { ...candidate, ...(row.detail || {}) };
      const winner = product.buy_box_winner || candidate.buy_box_winner || {};
      const catalogId = String(product.id || candidate.id || '').trim();
      const itemId = String(winner.item_id || '').trim();

      // Product discovery and final publication are different gates. Mercado
      // Livre's official catalog can return an active PDP without exposing a
      // current item-level winner. Keep that official catalog product available
      // for Radar comparison, but mark it as catalog-only so publish-time
      // freshness/compliance can still require stronger evidence.
      if (!catalogId) {
        rejectedUnverified += 1;
        return [];
      }

      const item = itemId ? itemById.get(itemId) : undefined;
      const itemStatus = String(item?.status || '').toLowerCase();
      const productStatus = String(product.status || candidate.status || '').toLowerCase();
      const variations = Array.isArray(item?.variations) ? item.variations : [];
      const matchingVariation = variations.find(
        (variation: Record<string, any>) =>
          String(variation?.catalog_product_id || '').trim() === catalogId,
      );
      const itemCatalogId = String(item?.catalog_product_id || '').trim();
      const winnerCatalogId = String(winner.product_id || '').trim();

      // The public catalog product is the source of truth for the current
      // buy-box winner. /items/bulk may omit seller-owned fields for listings
      // that do not belong to the connected account, so it must enrich the
      // winner instead of being a mandatory source for stock/sales.
      if (
        (winnerCatalogId && winnerCatalogId !== catalogId) ||
        (itemCatalogId && variations.length === 0 && itemCatalogId !== catalogId)
      ) {
        rejectedUnavailable += 1;
        return [];
      }

      const optionalNumber = (value: unknown) => {
        if (value === null || value === undefined || value === '') return Number.NaN;
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : Number.NaN;
      };
      const variationAvailableQuantity = optionalNumber(matchingVariation?.available_quantity);
      const winnerAvailableQuantity = optionalNumber(winner.available_quantity);
      const itemAvailableQuantity = optionalNumber(item?.available_quantity);
      const availableQuantity = Number.isFinite(variationAvailableQuantity)
        ? variationAvailableQuantity
        : Number.isFinite(winnerAvailableQuantity)
          ? winnerAvailableQuantity
          : itemAvailableQuantity;

      const winnerSoldQuantity = optionalNumber(winner.sold_quantity);
      const itemSoldQuantity = optionalNumber(item?.sold_quantity);
      const productSoldQuantity = optionalNumber(product.sold_quantity);
      const soldQuantity = Number.isFinite(winnerSoldQuantity)
        ? winnerSoldQuantity
        : Number.isFinite(itemSoldQuantity)
          ? itemSoldQuantity
          : productSoldQuantity;

      const hasAvailableQuantity = Number.isFinite(availableQuantity);
      const hasSoldQuantity = Number.isFinite(soldQuantity);

      // Mercado Livre can omit seller-owned stock/sales metrics for third-party
      // offers. A live catalog product with a current buy-box winner is still a
      // verified purchasable offer. Missing optional metrics must lower
      // confidence, not erase every valid search result.
      if (
        (productStatus && productStatus !== 'active') ||
        (itemStatus && itemStatus !== 'active') ||
        (hasAvailableQuantity && availableQuantity <= 0)
      ) {
        rejectedUnavailable += 1;
        return [];
      }
      if (!discoveryMode && hasSoldQuantity && soldQuantity < MIN_SOLD_QUANTITY) {
        rejectedLowSales += 1;
        return [];
      }

      const title = String(product.name || product.family_name || item?.title || candidate.name || query).trim();
      const permalink = String(product.permalink || candidate.permalink || item?.permalink || '').trim();
      const imageUrl = String(
        product.pictures?.[0]?.secure_url ||
        product.pictures?.[0]?.url ||
        candidate.pictures?.[0]?.secure_url ||
        candidate.pictures?.[0]?.url ||
        item?.thumbnail ||
        '',
      ).replace('http://', 'https://');
      const winnerPrice = Number(winner.price);
      const itemPrice = Number(item?.price);
      const price = Number.isFinite(winnerPrice) && winnerPrice > 0
        ? winnerPrice
        : Number.isFinite(itemPrice) && itemPrice > 0
          ? itemPrice
          : undefined;

      if (!title || !permalink || (!discoveryMode && !imageUrl)) {
        rejectedUnverified += 1;
        return [];
      }

      return [{
        productId: itemId ? `meli:${itemId}` : `meli:catalog:${catalogId}`,
        organizationId,
        marketplace: 'MELI',
        externalId: itemId || `catalog:${catalogId}`,
        catalogProductId: catalogId,
        listingVerified: Boolean(itemId),
        ...(hasSoldQuantity ? {
          soldQuantity: {
            value: soldQuantity,
            source: Number.isFinite(winnerSoldQuantity)
              ? 'mercadolivre-buy-box'
              : Number.isFinite(itemSoldQuantity)
                ? 'mercadolivre-items-bulk'
                : 'mercadolivre-catalog-api',
            observedAt,
          },
        } : {}),
        ...(hasAvailableQuantity ? {
          availableQuantity: {
            value: availableQuantity,
            source: Number.isFinite(variationAvailableQuantity)
              ? 'mercadolivre-item-variation'
              : Number.isFinite(winnerAvailableQuantity)
                ? 'mercadolivre-buy-box'
                : 'mercadolivre-items-bulk',
            observedAt,
          },
        } : {}),
        title: {
          value: title,
          source: 'mercadolivre-catalog-api',
          observedAt,
        },
        url: {
          value: permalink,
          source: product.permalink || candidate.permalink
            ? 'mercadolivre-catalog-api'
            : 'mercadolivre-items-bulk',
          observedAt,
        },
        ...(typeof price === 'number' ? {
          price: {
            value: price,
            source: Number.isFinite(winnerPrice) && winnerPrice > 0
              ? 'mercadolivre-buy-box'
              : 'mercadolivre-items-bulk',
            observedAt,
          },
        } : {}),
        currency: {
          value: String(winner.currency_id || item?.currency_id || 'BRL'),
          source: winner.currency_id ? 'mercadolivre-buy-box' : 'mercadolivre-items-bulk',
          observedAt,
        },
        availability: {
          value: itemId ? 'available' : 'unknown',
          source: itemId
            ? (hasAvailableQuantity
              ? (Number.isFinite(winnerAvailableQuantity) ? 'mercadolivre-buy-box' : 'mercadolivre-items-bulk')
              : 'mercadolivre-catalog-buy-box')
            : 'mercadolivre-catalog-api',
          observedAt,
        },
        ...(imageUrl ? {imageUrl: {
          value: imageUrl,
          source: product.pictures?.length || candidate.pictures?.length
            ? 'mercadolivre-catalog-api'
            : 'mercadolivre-items-bulk',
          observedAt,
        }} : {}),
        assetRights: 'UNKNOWN',
      }];
    }).slice(0, limit);

    // Cache only verified official API observations; never block search on a cache write.
    if(products.length){
      await recordMeliLiveSearch({
        db:dbInstance,organizationId,query,
        products,observedAt,
      }).catch(()=>console.warn('[NestAffiliate/MELI] research cache write unavailable'));
    }
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      products,
      query,
      provider: 'MELI',
      source: 'mercadolivre-items-bulk+catalog-api',
      observedAt,
      meta: {
        catalogTotal: Number(searchPayload.paging?.total || candidates.length),
        candidates: candidates.length,
        detailed: detailRows.filter((row) => row.detailVerified).length,
        usable: products.length,
        minSoldQuantity: MIN_SOLD_QUANTITY,
        discoveryMode,
        researchOnly: discoveryMode,
        rejectedUnavailable,
        rejectedLowSales,
        rejectedUnverified,
      },
    });
  } catch (error) {
    console.error('[NestAffiliate/MELI] broker search failed', error);
    return res.status(500).json({ error: 'MELI_BROKER_UNAVAILABLE' });
  }
}



const NESTAFFILIATE_REFERENCE_MEDIA_BUCKET=
  process.env.FIREBASE_STORAGE_BUCKET || 'millionsnest.firebasestorage.app';

/** Opt-in backend activation, separate from client feature flags. */
function nestAffiliateReferenceMediaEnabled(){
  return process.env.NESTAFFILIATE_REFERENCE_MEDIA_ENABLED==='true';
}

async function handleNestAffiliateReferenceUpload(req:any,res:any){
  if(!nestAffiliateReferenceMediaEnabled())return res.status(503).json({error:'REFERENCE_MEDIA_NOT_ENABLED'});
  const context=await resolveNestAffiliateShopeeContext(req,res);
  if(!context)return;
  if(!context.isGlobal&&!context.isOwner&&!['owner','admin','editor'].includes(context.memberRole)){
    return res.status(403).json({error:'REFERENCE_EDITOR_REQUIRED'});
  }
  let parsed:ReturnType<typeof parseReferenceUpload>;
  try{parsed=parseReferenceUpload(req.body);}
  catch(error){
    return res.status(400).json({error:error instanceof Error?error.message:'REFERENCE_INVALID'});
  }
  const {organizationId,actorUid,dbInstance}=context;
  const document=dbInstance.collection('organizations').doc(organizationId).collection('products').doc('nestaffiliate')
    .collection('productReferences').doc(parsed.refId);
  const path=canonicalReferencePath(organizationId,parsed.refId);
  try{
    const existing=await document.get();
    if(existing.exists){
      const prior=existing.data()||{};
      if(!canAccessStoredReference(prior,organizationId,parsed.refId) || prior.sha256!==parsed.hash ||
        prior.productId!==parsed.fields.productId || prior.externalListingId!==parsed.fields.externalListingId){
        return res.status(409).json({error:'REFERENCE_CONFLICT_OR_REVOKED'});
      }
      return res.status(200).json({asset:prior,alreadyExists:true});
    }
    // Costs and abuse: one tenant-scoped, backend-owned 24 uploads/day quota.
    const day=new Date().toISOString().slice(0,10);
    const quotaRef=dbInstance.collection('organizations').doc(organizationId)
      .collection('products').doc('nestaffiliate').collection('quotaUsage').doc('reference-'+day);
    const withinQuota=await dbInstance.runTransaction(async tx=>{
      const snapshot=await tx.get(quotaRef);
      const count=Number(snapshot.data()?.count||0);
      if(!Number.isFinite(count)||count>=24)return false;
      tx.set(quotaRef,{
        organizationId,kind:'REFERENCE_UPLOAD',day,count:count+1,
        updatedAt:admin.firestore.FieldValue.serverTimestamp(),
      },{merge:true});
      return true;
    });
    if(!withinQuota)return res.status(429).json({error:'REFERENCE_DAILY_UPLOAD_LIMIT'});
    const storageFile=admin.storage().bucket(NESTAFFILIATE_REFERENCE_MEDIA_BUCKET).file(path);
    const privateBytesRef=dbInstance.collection('organizations').doc(organizationId).collection('products')
      .doc('nestaffiliate').collection('privateReferenceBytes').doc(parsed.refId);
    let storageMode:'FIREBASE_STORAGE'|'FIRESTORE_PRIVATE'='FIREBASE_STORAGE';
    try{
      await storageFile.save(parsed.bytes,{
        resumable:false,
        metadata:{
          contentType:'image/webp',
          cacheControl:'private, no-store',
          metadata:{organizationId,actorUid,referenceId:parsed.refId},
        },
      });
    }catch(storageError){
      // Shared bucket IAM may be restricted. Never make media public or bypass tenancy.
      // A bounded backend-only Firestore binary document is the private fallback.
      if(parsed.bytes.length>620_000)throw storageError;
      await privateBytesRef.create({
        organizationId,sha256:parsed.hash,contentType:'image/webp',
        bytes:parsed.bytes,createdAt:admin.firestore.FieldValue.serverTimestamp(),
      });
      storageMode='FIRESTORE_PRIVATE';
    }
    const now=new Date().toISOString();
    const asset={
      id:parsed.refId,organizationId,productId:parsed.fields.productId,
      marketplace:parsed.fields.marketplace,externalListingId:parsed.fields.externalListingId,
      sourceType:parsed.fields.sourceType,rights:'USER_ATTESTED',
      referenceStatus:'READY_FOR_AI',canSendToExternalAI:true,
      rightsEvidence:parsed.fields.rightsEvidence.trim(),
      sourceUrl:parsed.fields.sourceUrl,
      variantFingerprint:parsed.fields.variantFingerprint,
      sha256:parsed.hash,mimeType:'image/webp',
      storagePath:path,storageMode,createdBy:actorUid,
      capturedAt:now,updatedAt:now,
    };
    try{
      await document.create(asset);
    }catch(error){
      // Concurrent duplicate or failed Firestore write; prevent an orphan object.
      if(storageMode==='FIRESTORE_PRIVATE')await privateBytesRef.delete().catch(()=>undefined);
      else await storageFile.delete({ignoreNotFound:true}).catch(()=>undefined);
      throw error;
    }
    res.setHeader('Cache-Control','private, no-store');
    return res.status(201).json({asset});
  }catch(error){
    console.error('[NestAffiliate/reference] secure upload failed',error instanceof Error?error.message:'UNKNOWN');
    return res.status(503).json({error:'REFERENCE_PRIVATE_STORAGE_UNAVAILABLE'});
  }
}
async function handleNestAffiliateReferenceDownload(req:any,res:any){
  if(!nestAffiliateReferenceMediaEnabled())return res.status(503).json({error:'REFERENCE_MEDIA_NOT_ENABLED'});
  const context=await resolveNestAffiliateShopeeContext(req,res);
  if(!context)return;
  const referenceId=String(req.query.referenceId||'').trim();
  const {organizationId,dbInstance}=context;
  let path='';
  try{path=canonicalReferencePath(organizationId,referenceId);}
  catch{return res.status(400).json({error:'REFERENCE_INVALID'});}
  try{
    const snapshot=await dbInstance.collection('organizations').doc(organizationId)
      .collection('products').doc('nestaffiliate').collection('productReferences').doc(referenceId).get();
    if(!snapshot.exists)return res.status(404).json({error:'REFERENCE_NOT_FOUND'});
    const data=snapshot.data()||{};
    if(!canAccessStoredReference(data,organizationId,referenceId)){
      return res.status(403).json({error:'REFERENCE_NOT_AVAILABLE'});
    }
    let bytes:Buffer;
    if(data.storageMode==='FIRESTORE_PRIVATE'){
      const fileSnap=await dbInstance.collection('organizations').doc(organizationId)
        .collection('products').doc('nestaffiliate').collection('privateReferenceBytes').doc(referenceId).get();
      if(!fileSnap.exists)return res.status(404).json({error:'REFERENCE_OBJECT_MISSING'});
      const fileData=fileSnap.data()||{};
      const binary=fileData.bytes;
      if(fileData.sha256!==data.sha256||fileData.organizationId!==organizationId||
        fileData.contentType!=='image/webp'){
        return res.status(409).json({error:'REFERENCE_PRIVATE_DATA_INVALID'});
      }
      bytes=Buffer.isBuffer(binary)?binary:
        typeof binary?.toUint8Array==='function'?Buffer.from(binary.toUint8Array()):Buffer.alloc(0);
      if(bytes.length<=0||bytes.length>620_000)return res.status(409).json({error:'REFERENCE_OBJECT_INVALID'});
    }else{
      const object=admin.storage().bucket(NESTAFFILIATE_REFERENCE_MEDIA_BUCKET).file(path);
      const [meta]=await object.getMetadata();
      const size=Number(meta.size||0);
      if(size<=0||size>MAX_REFERENCE_BYTES||meta.contentType!=='image/webp'){
        return res.status(409).json({error:'REFERENCE_OBJECT_INVALID'});
      }
      const [stored]=await object.download();
      if(stored.length!==size)return res.status(409).json({error:'REFERENCE_BINARY_INVALID'});
      bytes=stored;
    }
    const actualHash=crypto.createHash('sha256').update(bytes).digest('hex');
    if(actualHash!==data.sha256){
      return res.status(409).json({error:'REFERENCE_HASH_MISMATCH'});
    }
    res.setHeader('Content-Type','image/webp');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Content-Disposition','attachment; filename="authorized-product-reference.webp"');
    return res.status(200).end(bytes);
  }catch(error){
    console.error('[NestAffiliate/reference] private read failed',error instanceof Error?error.message:'UNKNOWN');
    return res.status(503).json({error:'REFERENCE_PRIVATE_STORAGE_UNAVAILABLE'});
  }
}

type NestAffiliateShopeeContext = {
  dbInstance: admin.firestore.Firestore;
  organizationId: string;
  actorUid: string;
  isGlobal: boolean;
  isOwner: boolean;
  memberRole: string;
};

async function resolveNestAffiliateShopeeContext(
  req: any,
  res: any,
  options: { adminOnly?: boolean } = {},
): Promise<NestAffiliateShopeeContext | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHENTICATED' });
    return null;
  }

  let decodedToken: admin.auth.DecodedIdToken;
  try {
    decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN' });
    return null;
  }

  const organizationId = String(
    req.method === 'GET' ? req.query.organizationId || '' : req.body?.organizationId || '',
  ).trim();

  if (
    !organizationId ||
    organizationId.length > 256 ||
    organizationId.includes('/') ||
    organizationId.includes('\\')
  ) {
    res.status(400).json({ error: 'INVALID_REQUEST' });
    return null;
  }

  const dbInstance = getDb();
  if (!dbInstance) {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE' });
    return null;
  }

  const [actorSnap, orgSnap, memberSnap] = await Promise.all([
    dbInstance.collection('users').doc(decodedToken.uid).get(),
    dbInstance.collection('organizations').doc(organizationId).get(),
    dbInstance.collection('organizations').doc(organizationId).collection('members').doc(decodedToken.uid).get(),
  ]);

  if (!orgSnap.exists) {
    res.status(404).json({ error: 'ORGANIZATION_NOT_FOUND' });
    return null;
  }

  const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
  const orgData = orgSnap.data() || {};
  const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
  const systemRole = String(actorData.systemRole || actorData.globalRole || '').toLowerCase();
  const isGlobal = isGlobalPrivilegedRole(systemRole);
  const isOwner = [
    orgData.ownerUid,
    orgData.ownerId,
    orgData.ownerUserId,
    orgData.owner_user_id,
  ].some((value) => value === decodedToken.uid);
  const memberStatus = String(memberData.status || 'active').toLowerCase();
  const memberRole = String(memberData.role || memberData.organizationRole || '').toLowerCase();
  const activeMember =
    memberSnap.exists &&
    ['active', 'ativo'].includes(memberStatus) &&
    ['owner', 'admin', 'editor', 'viewer'].includes(memberRole);

  if (!isGlobal && !isOwner && !activeMember) {
    res.status(403).json({ error: 'FORBIDDEN' });
    return null;
  }

  const appAccess = orgData.apps?.nestaffiliate;
  const entitlementActive =
    appAccess === true ||
    appAccess?.enabled === true ||
    ['active', 'trialing'].includes(String(appAccess?.status || '').toLowerCase());

  if (!isGlobal && !entitlementActive) {
    res.status(403).json({ error: 'NESTAFFILIATE_NOT_ENABLED' });
    return null;
  }

  if (options.adminOnly && !isGlobal && !isOwner && !['owner', 'admin'].includes(memberRole)) {
    res.status(403).json({ error: 'ADMIN_REQUIRED' });
    return null;
  }

  return {
    dbInstance,
    organizationId,
    actorUid: decodedToken.uid,
    isGlobal,
    isOwner,
    memberRole,
  };
}

function shopeeSecretRef(dbInstance: admin.firestore.Firestore, organizationId: string) {
  return dbInstance
    .collection('organizations')
    .doc(organizationId)
    .collection('products')
    .doc('nestaffiliate')
    .collection('providerSecretState')
    .doc('shopee');
}

function normalizeShopeeNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeShopeeRate(value: unknown) {
  const parsed = normalizeShopeeNumber(value);
  if (parsed === undefined || parsed < 0) return undefined;
  if (parsed > 1 && parsed <= 100) return parsed / 100;
  return parsed <= 1 ? parsed : undefined;
}

async function callShopeeAffiliateOpenApi(input: {
  appId: string;
  secret: string;
  query: string;
  variables?: Record<string, unknown>;
}) {
  const payload = JSON.stringify({
    query: input.query,
    operationName: null,
    variables: input.variables || {},
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto
    .createHash('sha256')
    .update(input.appId + timestamp + payload + input.secret)
    .digest('hex');

  const response = await fetchMarketplaceWithRetry(
    'https://open-api.affiliate.shopee.com.br/graphql',
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'SHA256 Credential=' + input.appId + ', Timestamp=' + timestamp + ', Signature=' + signature,
      },
      body: payload,
    },
    'shopee-affiliate-graphql',
    4,
  );

  const raw = await response.text();
  let parsed: any = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed || (Array.isArray(parsed.errors) && parsed.errors.length > 0)) {
    const providerMessage = String(
      parsed?.errors?.[0]?.extensions?.message ||
      parsed?.errors?.[0]?.message ||
      '',
    ).slice(0, 240);
    const explicitProviderCode = parsed?.errors?.[0]?.extensions?.code;
    const providerCode = explicitProviderCode ?? providerMessage.match(/\[(\d{4,6})\]/)?.[1] ?? null;
    const error: any = new Error('SHOPEE_PROVIDER_ERROR');
    error.providerStatus = response.status;
    error.providerCode = providerCode;
    error.providerMessage = providerMessage;
    throw error;
  }

  return parsed;
}

const SHOPEE_PRODUCT_SEARCH_QUERY = [
  'query NestAffiliateShopeeProducts($keyword: String!, $page: Int!, $limit: Int!, $sortType: Int!) {',
  '  productOfferV2(keyword: $keyword, listType: 0, page: $page, limit: $limit, sortType: $sortType) {',
  '    nodes {',
  '      itemId',
  '      productName',
  '      productLink',
  '      offerLink',
  '      imageUrl',
  '      priceMin',
  '      priceMax',
  '      priceDiscountRate',
  '      sales',
  '      ratingStar',
  '      commissionRate',
  '      sellerCommissionRate',
  '      shopeeCommissionRate',
  '      commission',
  '      shopId',
  '      shopName',
  '      shopType',
  '      periodStartTime',
  '      periodEndTime',
  '    }',
  '    pageInfo { page limit hasNextPage }',
  '  }',
  '}',
].join('\n');


async function handleNestAffiliateShopeeResolve(req:any,res:any){
 try{
  const context=await resolveNestAffiliateShopeeContext(req,res);
  if(!context)return;
  const original=String(req.body?.url||'').trim();
  if(original.length>1200||!safeShopeeUrl(original))return res.status(400).json({status:'UNRESOLVED',reason:'SHOPEE_INVALID_LINK'});
  res.setHeader('Cache-Control','private,no-store');
  let canonical:string;
  try{canonical=await resolveShopeeSharedUrl(original);}
  catch(error){
   const reason=error instanceof Error?error.message:'SHOPEE_SHORTLINK_UNAVAILABLE';
   return res.json({status:'SOURCE_LIMITED',reason});
  }
  const ref=parseShopeeListingId(canonical);
  return res.json({
   status:ref?'IDENTIFIED_URL':'LINK_ONLY',
   canonicalUrl:canonical,
   ...(ref?{shopId:ref.shopId,itemId:ref.itemId}:{}),
   ...(shopeeTitleHint(canonical)?{titleHint:shopeeTitleHint(canonical)}:{}),
   listingVerified:false,affiliateVerified:false,
  });
 }catch{return res.status(503).json({status:'SOURCE_LIMITED',reason:'SHOPEE_LINK_SERVICE_UNAVAILABLE'});}
}

async function handleNestAffiliateShopeeStatus(req: any, res: any) {
  try {
    const context = await resolveNestAffiliateShopeeContext(req, res);
    if (!context) return;

    const secretSnap = await shopeeSecretRef(context.dbInstance, context.organizationId).get();
    const state = secretSnap.exists ? secretSnap.data() || {} : {};
    const appId = String(state.appId || '');
    const secret = String(state.secret || '');

    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      provider: 'SHOPEE',
      configured: Boolean(appId && secret),
      appIdHint: appId ? '*'.repeat(Math.max(0, appId.length - 4)) + appId.slice(-4) : null,
      configuredAt: state.configuredAt || null,
      verifiedAt: state.verifiedAt || null,
    });
  } catch (error) {
    console.error('[NestAffiliate/Shopee] status failed', error);
    return res.status(500).json({ error: 'SHOPEE_STATUS_UNAVAILABLE' });
  }
}

async function handleNestAffiliateShopeeCredentials(req: any, res: any) {
  try {
    const context = await resolveNestAffiliateShopeeContext(req, res, { adminOnly: true });
    if (!context) return;

    const appId = String(req.body?.appId || '').trim();
    const secret = String(req.body?.secret || '').trim();

    if (!/^\d{4,32}$/.test(appId) || secret.length < 8 || secret.length > 512) {
      return res.status(400).json({ error: 'SHOPEE_CREDENTIALS_INVALID_FORMAT' });
    }

    try {
      await callShopeeAffiliateOpenApi({
        appId,
        secret,
        query: [
          'query NestAffiliateShopeeCredentialProbe {',
          '  productOfferV2(listType: 0, page: 1, limit: 1, sortType: 1) {',
          '    nodes { itemId }',
          '    pageInfo { page limit hasNextPage }',
          '  }',
          '}',
        ].join('\n'),
      });
    } catch (error: any) {
      console.warn('[NestAffiliate/Shopee] credential verification rejected', {
        providerStatus: error?.providerStatus,
        providerCode: error?.providerCode,
      });
      return res.status(400).json({
        error: 'SHOPEE_CREDENTIALS_REJECTED',
        providerCode: error?.providerCode || null,
      });
    }

    const now = new Date().toISOString();
    await shopeeSecretRef(context.dbInstance, context.organizationId).set({
      provider: 'SHOPEE',
      appId,
      secret,
      configuredBy: context.actorUid,
      configuredAt: now,
      verifiedAt: now,
      updatedAt: now,
    }, { merge: true });

    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      provider: 'SHOPEE',
      configured: true,
      appIdHint: '*'.repeat(Math.max(0, appId.length - 4)) + appId.slice(-4),
      verifiedAt: now,
    });
  } catch (error) {
    console.error('[NestAffiliate/Shopee] credential setup failed', error);
    return res.status(500).json({ error: 'SHOPEE_SETUP_UNAVAILABLE' });
  }
}

async function handleNestAffiliateShopeeSearch(req: any, res: any) {
  try {
    const context = await resolveNestAffiliateShopeeContext(req, res);
    if (!context) return;

    const query = String(req.query.q || '').trim();
    const requestedLimit = Number(req.query.limit || 20);
    const limit = Math.max(1, Math.min(Number.isFinite(requestedLimit) ? Math.floor(requestedLimit) : 20, 50));

    if (query.length < 2 || query.length > 160) {
      return res.status(400).json({ error: 'INVALID_REQUEST' });
    }

    const secretSnap = await shopeeSecretRef(context.dbInstance, context.organizationId).get();
    if (!secretSnap.exists) {
      return res.status(503).json({ error: 'SHOPEE_API_NOT_CONNECTED' });
    }

    const secretState = secretSnap.data() || {};
    const appId = String(secretState.appId || '');
    const secret = String(secretState.secret || '');
    if (!appId || !secret) {
      return res.status(503).json({ error: 'SHOPEE_API_NOT_CONNECTED' });
    }

    let payload: any;
    try {
      payload = await callShopeeAffiliateOpenApi({
        appId,
        secret,
        query: SHOPEE_PRODUCT_SEARCH_QUERY,
        variables: {
          keyword: query,
          page: 1,
          limit,
          sortType: 1,
        },
      });
    } catch (error: any) {
      console.error('[NestAffiliate/Shopee] product search failed', {
        providerStatus: error?.providerStatus,
        providerCode: error?.providerCode,
        providerMessage: error?.providerMessage,
      });
      if (String(error?.providerCode || '') === '10020') {
        return res.status(503).json({ error: 'SHOPEE_CREDENTIALS_STALE' });
      }
      return res.status(502).json({
        error: 'SHOPEE_SEARCH_FAILED',
        providerStatus: error?.providerStatus || null,
        providerCode: error?.providerCode || null,
      });
    }

    const connection = payload?.data?.productOfferV2 || {};
    const nodes = Array.isArray(connection.nodes) ? connection.nodes : [];
    const observedAt = new Date().toISOString();
    const nowSeconds = Math.floor(Date.now() / 1000);
    let rejectedUnavailable = 0;
    let rejectedUnverified = 0;

    const products = nodes.flatMap((node: Record<string, any>) => {
      const itemId = String(node.itemId || '').trim();
      const title = String(node.productName || '').trim();
      const productLink = String(node.productLink || '').trim();
      const offerLink = String(node.offerLink || '').trim();
      const imageUrl = String(node.imageUrl || '').trim().replace('http://', 'https://');
      const periodStart = normalizeShopeeNumber(node.periodStartTime);
      const periodEnd = normalizeShopeeNumber(node.periodEndTime);

      if ((periodStart && periodStart > nowSeconds) || (periodEnd && periodEnd < nowSeconds)) {
        rejectedUnavailable += 1;
        return [];
      }
      if (!itemId || !title || !productLink) {
        rejectedUnverified += 1;
        return [];
      }

      const priceMin = normalizeShopeeNumber(node.priceMin);
      const priceMax = normalizeShopeeNumber(node.priceMax);
      const price = priceMin ?? priceMax;
      const sales = normalizeShopeeNumber(node.sales);
      const rating = normalizeShopeeNumber(node.ratingStar);
      const commissionRate = normalizeShopeeRate(node.commissionRate);
      const sellerCommissionRate = normalizeShopeeRate(node.sellerCommissionRate);
      const shopeeCommissionRate = normalizeShopeeRate(node.shopeeCommissionRate);
      const estimatedCommission = normalizeShopeeNumber(node.commission);
      const discountRate = normalizeShopeeRate(node.priceDiscountRate);
      const sellerName = String(node.shopName || '').trim();

      return [{
        productId: 'shopee:' + itemId,
        organizationId: context.organizationId,
        marketplace: 'SHOPEE',
        externalId: itemId,
        listingVerified: true,
        ...(/^\d+$/.test(String(node.shopId||'')) ? {
          shopId: {value:String(node.shopId),source:'shopee-affiliate-open-api',observedAt},
        } : {}),
        title: { value: title, source: 'shopee-affiliate-open-api', observedAt },
        url: { value: productLink, source: 'shopee-affiliate-open-api', observedAt },
        ...(offerLink ? {
          affiliateUrl: { value: offerLink, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(price !== undefined ? {
          price: { value: price, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        currency: { value: 'BRL', source: 'shopee-affiliate-open-api', observedAt },
        ...(sellerName ? {
          sellerName: { value: sellerName, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(rating !== undefined ? {
          rating: { value: rating, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(sales !== undefined ? {
          soldQuantity: { value: sales, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        availability: { value: 'available', source: 'shopee-affiliate-open-api', observedAt },
        ...(imageUrl ? {
          imageUrl: { value: imageUrl, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(commissionRate !== undefined ? {
          commissionRate: { value: commissionRate, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(sellerCommissionRate !== undefined ? {
          sellerCommissionRate: { value: sellerCommissionRate, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(shopeeCommissionRate !== undefined ? {
          shopeeCommissionRate: { value: shopeeCommissionRate, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(estimatedCommission !== undefined ? {
          estimatedCommission: { value: estimatedCommission, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        ...(discountRate !== undefined ? {
          discountRate: { value: discountRate, source: 'shopee-affiliate-open-api', observedAt },
        } : {}),
        assetRights: 'PLATFORM_PROVIDED',
      }];
    });

    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      products,
      query,
      provider: 'SHOPEE',
      source: 'shopee-affiliate-open-api',
      observedAt,
      meta: {
        catalogTotal: products.length,
        candidates: nodes.length,
        usable: products.length,
        minSoldQuantity: 0,
        rejectedUnavailable,
        rejectedLowSales: 0,
        rejectedUnverified,
        hasNextPage: Boolean(connection.pageInfo?.hasNextPage),
      },
    });
  } catch (error) {
    console.error('[NestAffiliate/Shopee] broker search failed', error);
    return res.status(500).json({ error: 'SHOPEE_BROKER_UNAVAILABLE' });
  }
}

async function startServer() {
  try {
    console.log('[SERVER] Bootstrapping...');
    // Initialize DB to ensure we print the logs and catch errors early
    getDb();
    
    const app = express();
    const PORT = Number(process.env.PORT || 3000);

    app.use(compression({
      level: 6, // optimal default
      threshold: 10 * 1024, // only compress files over 10kb
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }
        return compression.filter(req, res);
      }
    }));
    app.use(cors());
    registerCommercialCatalogRoutes(app,{getDb,verify:token=>admin.auth().verifyIdToken(token),canManage:isCanonicalGlobalRole});
    registerConnectCatalogDraftRoutes(app,{enabled:()=>process.env.CONNECT_CATALOG_DRAFT_ADMIN_ENABLED==='true',getDb,verify:token=>admin.auth().verifyIdToken(token,true),canManage:isCanonicalGlobalRole,now:()=>Date.now(),sandboxPort:()=>{
      if(process.env.CONNECT_STRIPE_SANDBOX_ENABLED!=='true')return null;
      const key=process.env.CONNECT_STRIPE_SANDBOX_SECRET_KEY;
      if(!key||!key.startsWith('sk_test_'))return null;
      return createStripeSandboxCheckoutPort(key,'https://millionsnest.com');
    }});

  // Webhook Stripe tem que usar express.raw
  
  
  
  // P0-A Security and Governance Routes
  app.post('/api/v1/support/tickets', express.json({ limit: '32kb' }), createSupportTicket);
  app.get('/api/v1/ai/jwks', handleNestAiJwksRequest);
  app.post('/api/v1/ai/guest-token', express.json({ limit: '4kb' }), handleNestAiGuestTokenRequest);
  app.post('/api/v1/ai/token', express.json({ limit: '8kb' }), async (req, res) => {
    const dbInstance = getDb();
    if (!dbInstance) return res.status(503).json({ error: 'DATABASE_UNAVAILABLE' });
    return handleNestAiTokenRequest(req, res, dbInstance);
  });
  app.post('/api/v1/ai/nestlocal-session-token', express.json({ limit: '2kb' }), async (req, res) => {
    const dbInstance = getDb();
    if (!dbInstance) return res.status(503).json({ error: 'DATABASE_UNAVAILABLE' });
    return handleNestLocalNestAiSessionTokenRequest(req, res, dbInstance);
  });
  app.get('/api/v1/support/capabilities', getSupportCapabilities);
  // Private GCS proxy. Never expose signed/public Storage tokens in the client.
  app.post('/api/v1/nestaffiliate/reference-media', express.json({limit:'12mb'}), handleNestAffiliateReferenceUpload);
  app.get('/api/v1/nestaffiliate/reference-media', handleNestAffiliateReferenceDownload);
  app.get('/api/v1/nestaffiliate/mercadolivre/search', handleNestAffiliateMercadoLivreSearch);
  app.post('/api/v1/nestaffiliate/mercadolivre/resolve', express.json({limit:'4kb'}), handleNestAffiliateMeliResolve);
  app.post('/api/v1/nestaffiliate/shopee/resolve', express.json({limit:'4kb'}), handleNestAffiliateShopeeResolve);
  app.get('/api/v1/nestaffiliate/shopee/status', handleNestAffiliateShopeeStatus);
  registerNestAffiliatePinterestRoutes(app, resolveNestAffiliateShopeeContext);
  registerNestAffiliateEuropeRadar(app, resolveNestAffiliateShopeeContext);
  app.post('/api/v1/nestaffiliate/shopee/credentials', express.json({ limit: '8kb' }), handleNestAffiliateShopeeCredentials);
  app.get('/api/v1/nestaffiliate/shopee/search', handleNestAffiliateShopeeSearch);
  app.post('/api/v1/support/whatsapp-link', express.json({ limit: '8kb' }), createSupportWhatsAppLink);
  app.post('/api/v1/public/sales/whatsapp-link', express.json({ limit: '8kb' }), createPublicSalesWhatsAppLink);
  app.post('/api/v1/public/analytics/home', express.json({ limit: '2kb' }), async (req, res) => {
    try {
      const payload = parsePublicHomeAnalyticsPayload(req.body);
      if (!payload) {
        return res.status(400).json({ error: 'Invalid analytics payload' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ error: 'Analytics unavailable' });
      }

      const canonicalKey =
        payload.event === 'home_view'
          ? `${payload.event}|${payload.sessionId}`
          : `${payload.event}|${payload.sessionId}|${payload.source}`;

      const eventId =
        'public_home_' +
        crypto.createHash('sha256').update(canonicalKey).digest('hex').slice(0, 40);

      const eventDocument = toPublicHomeAnalyticsDocument(payload);

      await dbInstance.collection('analytics_events').doc(eventId).set({
        ...eventDocument,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      res.setHeader('Cache-Control', 'no-store');
      return res.status(204).send();
    } catch (error) {
      console.error('[PublicHomeAnalytics] Failed to record event', error);
      return res.status(500).json({ error: 'Analytics unavailable' });
    }
  });

  app.get('/api/admin/analytics/growth', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ error: 'Database not initialized' });
      }

      const actorDoc = await dbInstance.collection('users').doc(decodedToken.uid).get();
      if (!actorDoc.exists || !isGlobalPrivilegedRole(actorDoc.data()?.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const daysRaw = Number(req.query.days || 7);
      const windowDays = daysRaw === 30 ? 30 : 7;
      const start = admin.firestore.Timestamp.fromMillis(
        Date.now() - windowDays * 24 * 60 * 60 * 1000
      );
      const maxEvents = 5000;

      const snapshot = await dbInstance
        .collection('analytics_events')
        .where('timestamp', '>=', start)
        .orderBy('timestamp', 'desc')
        .limit(maxEvents)
        .get();

      const events: GrowthAnalyticsEvent[] = snapshot.docs.map((document) => {
        const data = document.data() || {};
        const timestampMs =
          typeof data.timestamp?.toMillis === 'function'
            ? data.timestamp.toMillis()
            : typeof data.timestamp?.seconds === 'number'
              ? data.timestamp.seconds * 1000
              : 0;

        return {
          id: document.id,
          eventType: data.eventType,
          app: data.app,
          sessionId: data.sessionId,
          userId: data.userId,
          organizationId: data.organizationId,
          metadata: data.metadata || {},
          timestampMs,
        };
      });

      const summary = summarizeGrowthEvents(events, windowDays);
      const trialCounts = await readMusicScaleTrialCounts(dbInstance, start, admin.firestore.Timestamp.now());
      const recentEvents = events.slice(0, 250);

      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({
        windowDays,
        truncated: snapshot.size >= maxEvents,
        summary,
        trialCounts,
        recentEvents,
      });
    } catch (error) {
      console.error('[GrowthAnalytics] Failed to load admin funnel', error);
      return res.status(500).json({ error: 'Unable to load growth analytics' });
    }
  });

  // Funil de vendas (Respostas Prontas + Aventura em Casa) — Painel CEO.
  // Mesmo padrão de acesso das métricas existentes: token Firebase válido
  // + papel global privilegiado conferido no servidor (users/{uid}).
  // Dados agregados apenas; credencial Meta/Cakto nunca vai ao navegador.
  const requireSalesFunnelAdmin = async (req: any, res: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Unauthorized' });
      return null;
    }
    let decodedToken;
    try {
      decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
    } catch {
      res.status(401).json({ error: 'Invalid token' });
      return null;
    }
    const dbInstance = getDb();
    if (!dbInstance) {
      res.status(503).json({ error: 'Database not initialized' });
      return null;
    }
    const actorDoc = await dbInstance.collection('users').doc(decodedToken.uid).get();
    if (!actorDoc.exists || !isGlobalPrivilegedRole(actorDoc.data()?.systemRole)) {
      res.status(403).json({ error: 'Forbidden' });
      return null;
    }
    return { uid: decodedToken.uid, dbInstance };
  };

  const readSalesFunnelSnapshot = async (dbInstance: any) => {
    const doc = await dbInstance.collection('sales_funnel_snapshots').doc('latest').get();
    const stored = doc.exists ? sanitizeSalesFunnelSnapshot(doc.data()?.snapshot) : null;
    return {
      snapshot: stored ?? withSalesFunnelCatalog(SALES_FUNNEL_INITIAL_SNAPSHOT),
      source: stored ? 'snapshot' : 'initial-reading-2027-01-01',
    };
  };

  app.get('/api/admin/analytics/sales-funnel', async (req: any, res) => {
    try {
      const actor = await requireSalesFunnelAdmin(req, res);
      if (!actor) return;
      const { snapshot, source } = await readSalesFunnelSnapshot(actor.dbInstance);
      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({ snapshot, source, connection: salesFunnelConnectionStatus() });
    } catch (error) {
      console.error('[SalesFunnel] Failed to load sales funnel', error);
      return res.status(500).json({ error: 'Unable to load sales funnel' });
    }
  });

  // Grava uma nova leitura agregada (ex.: relida pelo Muse no Meta/Cakto).
  // Whitelist no serviço: nenhum dado pessoal de cliente é aceito.
  app.post('/api/admin/analytics/sales-funnel/snapshot', express.json({ limit: '256kb' }), async (req: any, res) => {
    try {
      const actor = await requireSalesFunnelAdmin(req, res);
      if (!actor) return;
      const snapshot = sanitizeSalesFunnelSnapshot(req.body?.snapshot);
      if (!snapshot) {
        return res.status(400).json({ error: 'Invalid sales funnel snapshot' });
      }
      await actor.dbInstance.collection('sales_funnel_snapshots').doc('latest').set({
        snapshot,
        capturedAtIso: snapshot.capturedAtIso,
        savedAt: admin.firestore.FieldValue.serverTimestamp(),
        savedByUid: actor.uid,
      });
      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({ ok: true, snapshot, connection: salesFunnelConnectionStatus() });
    } catch (error) {
      console.error('[SalesFunnel] Failed to save sales funnel snapshot', error);
      return res.status(500).json({ error: 'Unable to save sales funnel snapshot' });
    }
  });

  // "Atualizar agora": sem credencial Meta/Cakto no servidor, responde o
  // estado honesto com os nomes que faltam e mantém a última leitura.
  app.post('/api/admin/analytics/sales-funnel/refresh', async (req: any, res) => {
    try {
      const actor = await requireSalesFunnelAdmin(req, res);
      if (!actor) return;
      const connection = salesFunnelConnectionStatus();
      const { snapshot, source } = await readSalesFunnelSnapshot(actor.dbInstance);
      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({
        refreshed: false,
        status: connection.status,
        missing: connection.missing,
        detail: connection.live
          ? 'Credenciais presentes no servidor; a leitura ao vivo ainda precisa ser validada antes de substituir o snapshot.'
          : 'Aguardando conexão Meta/Cakto no servidor: configure as variáveis listadas para liberar a leitura ao vivo.',
        snapshot,
        source,
        connection,
      });
    } catch (error) {
      console.error('[SalesFunnel] Failed to refresh sales funnel', error);
      return res.status(500).json({ error: 'Unable to refresh sales funnel' });
    }
  });

  app.post('/api/v1/onboarding/bootstrap', express.json(), bootstrapUserContext);
  app.post('/api/v1/invitations', express.json(), (req, res) => createInvitation(req, res));

  app.get('/api/v1/organizations/:organizationId/invitations', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      let decoded;
      try {
        decoded = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      const organizationId = String(req.params.organizationId || '').trim();
      if (!organizationId || organizationId.length > 256 || organizationId.includes('/') || organizationId.includes('\\')) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_REQUEST' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ success: false, reasonCode: 'SERVICE_UNAVAILABLE' });
      }

      const [orgSnap, actorSnap, memberSnap] = await Promise.all([
        dbInstance.collection('organizations').doc(organizationId).get(),
        dbInstance.collection('users').doc(decoded.uid).get(),
        dbInstance.collection('organizations').doc(organizationId).collection('members').doc(decoded.uid).get()
      ]);

      if (!orgSnap.exists) {
        return res.status(404).json({ success: false, reasonCode: 'ORGANIZATION_NOT_FOUND' });
      }

      const orgData = orgSnap.data() || {};
      const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
      const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
      const role = String(memberData.role || memberData.organizationRole || '').toLowerCase();
      const actorIsOwner =
        orgData.ownerUid === decoded.uid ||
        orgData.ownerId === decoded.uid ||
        orgData.ownerUserId === decoded.uid ||
        orgData.owner_user_id === decoded.uid;
      const canReadInvites =
        canManageTenantSettings(actorData.systemRole) ||
        actorIsOwner ||
        role === 'owner' ||
        role === 'admin' ||
        memberData.permissions?.['organization.members.invite'] === true ||
        memberData.permissions?.['organization.members.manage'] === true;

      if (!canReadInvites) {
        return res.status(403).json({ success: false, reasonCode: 'PERMISSION_DENIED' });
      }

      const snapshot = await dbInstance
        .collection('organizations')
        .doc(organizationId)
        .collection('invites')
        .where('status', '==', 'pending')
        .limit(100)
        .get();

      const invitations = snapshot.docs
        .map(document => {
          const data = document.data() || {};
          const expiresAtMs = normalizeInvitationTemporalMs(data.expiresAt) || null;
          const createdAtMs = normalizeInvitationTemporalMs(data.createdAt) || null;
          const lastSentAtMs = normalizeInvitationTemporalMs(data.emailDelivery?.lastSentAt) || null;
          return {
            id: document.id,
            organizationId,
            organizationName: data.organizationName || orgData.name || '',
            inviteMode: data.inviteMode === 'link' ? 'link' : 'email',
            identityBound: data.identityBound !== false,
            email: data.emailNormalized || data.email || '',
            role: data.role || 'member',
            status: 'pending',
            expiresAtMs,
            createdAtMs,
            lastSentAtMs,
            targetAppId: typeof data.targetAppId === 'string' ? data.targetAppId : null
          };
        })
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({ success: true, invitations });
    } catch (error) {
      console.error('[Invitations] Pending invitation read failed', error);
      return res.status(500).json({ success: false, reasonCode: 'INTERNAL_ERROR' });
    }
  });

  app.post('/api/v1/organizations/:organizationId/invitations/:invitationId/revoke', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      let decoded;
      try {
        decoded = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      const organizationId = String(req.params.organizationId || '').trim();
      const invitationId = String(req.params.invitationId || '').trim();
      if (!organizationId || !invitationId || organizationId.length > 256 || invitationId.length > 256) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_REQUEST' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ success: false, reasonCode: 'SERVICE_UNAVAILABLE' });
      }

      const result = await dbInstance.runTransaction(async transaction => {
        const orgRef = dbInstance.collection('organizations').doc(organizationId);
        const actorRef = dbInstance.collection('users').doc(decoded.uid);
        const memberRef = orgRef.collection('members').doc(decoded.uid);
        const inviteRef = orgRef.collection('invites').doc(invitationId);

        const [orgSnap, actorSnap, memberSnap, inviteSnap] = await Promise.all([
          transaction.get(orgRef),
          transaction.get(actorRef),
          transaction.get(memberRef),
          transaction.get(inviteRef)
        ]);

        if (!orgSnap.exists || !inviteSnap.exists) {
          return { status: 404, payload: { success: false, reasonCode: 'INVITATION_NOT_FOUND' } };
        }

        const orgData = orgSnap.data() || {};
        const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
        const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
        const inviteData = inviteSnap.data() || {};
        const role = String(memberData.role || memberData.organizationRole || '').toLowerCase();
        const actorIsOwner =
          orgData.ownerUid === decoded.uid ||
          orgData.ownerId === decoded.uid ||
          orgData.ownerUserId === decoded.uid ||
          orgData.owner_user_id === decoded.uid;
        const canRevoke =
          isGlobalPrivilegedRole(actorData.systemRole) ||
          actorIsOwner ||
          role === 'owner' ||
          role === 'admin' ||
          memberData.permissions?.['organization.members.invite'] === true ||
          memberData.permissions?.['organization.members.manage'] === true;

        if (!canRevoke) {
          return { status: 403, payload: { success: false, reasonCode: 'PERMISSION_DENIED' } };
        }
        if (inviteData.status !== 'pending') {
          return { status: 409, payload: { success: false, reasonCode: 'INVITATION_NOT_PENDING' } };
        }

        transaction.set(inviteRef, {
          status: 'revoked',
          revokedAt: admin.firestore.FieldValue.serverTimestamp(),
          revokedBy: decoded.uid,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        transaction.set(orgRef, {
          invitesUpdatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        transaction.set(orgRef.collection('audit_logs').doc(), {
          action: 'invitation.revoked',
          actorUid: decoded.uid,
          invitationId,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        return { status: 200, payload: { success: true } };
      });

      return res.status(result.status).json(result.payload);
    } catch (error) {
      console.error('[Invitations] Revoke failed', error);
      return res.status(500).json({ success: false, reasonCode: 'INTERNAL_ERROR' });
    }
  });

  app.post('/api/v1/invitations/email', express.json({ limit: '16kb' }), async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      let decoded;
      try {
        decoded = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      const { organizationId, invitationId, inviteUrl } = req.body || {};
      if (
        typeof organizationId !== 'string' ||
        typeof invitationId !== 'string' ||
        typeof inviteUrl !== 'string' ||
        !organizationId ||
        !invitationId
      ) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_REQUEST' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ success: false, reasonCode: 'SERVICE_UNAVAILABLE' });
      }

      const [orgSnap, actorSnap, memberSnap, inviteSnap] = await Promise.all([
        dbInstance.collection('organizations').doc(organizationId).get(),
        dbInstance.collection('users').doc(decoded.uid).get(),
        dbInstance.collection('organizations').doc(organizationId).collection('members').doc(decoded.uid).get(),
        dbInstance.collection('organizations').doc(organizationId).collection('invites').doc(invitationId).get()
      ]);

      if (!orgSnap.exists || !inviteSnap.exists) {
        return res.status(404).json({ success: false, reasonCode: 'INVITATION_NOT_FOUND' });
      }

      const orgData = orgSnap.data() || {};
      const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
      const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
      const inviteData = inviteSnap.data() || {};
      const membershipRole = String(memberData.role || memberData.organizationRole || '').toLowerCase();
      const actorIsOwner =
        orgData.ownerUid === decoded.uid ||
        orgData.ownerId === decoded.uid ||
        orgData.ownerUserId === decoded.uid ||
        orgData.owner_user_id === decoded.uid;
      const canInvite =
        isGlobalPrivilegedRole(actorData.systemRole) ||
        actorIsOwner ||
        canInviteOrganizationRole(
          { systemRole: actorData.systemRole, organizationRole: membershipRole },
          inviteData.role
        );

      if (!canInvite) {
        return res.status(403).json({ success: false, reasonCode: 'PERMISSION_DENIED' });
      }

      if (
        inviteData.organizationId !== organizationId ||
        inviteData.status !== 'pending' ||
        inviteData.inviteMode === 'link' ||
        inviteData.identityBound === false ||
        typeof inviteData.emailNormalized !== 'string' ||
        typeof inviteData.tokenHash !== 'string'
      ) {
        return res.status(409).json({
          success: false,
          reasonCode:
            inviteData.inviteMode === 'link' || inviteData.identityBound === false
              ? 'INVITATION_EMAIL_NOT_BOUND'
              : 'INVITATION_STATE_INVALID'
        });
      }

      const expiresAtMs = normalizeInvitationTemporalMs(inviteData.expiresAt);
      if (!expiresAtMs || expiresAtMs <= Date.now()) {
        return res.status(409).json({ success: false, reasonCode: 'INVITATION_EXPIRED' });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(inviteUrl);
      } catch {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_INVITE_URL' });
      }

      const rawToken = parsedUrl.searchParams.get('token') || '';
      if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken) || Array.from(parsedUrl.searchParams.keys()).length !== 1) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_INVITE_URL' });
      }

      const targetResolution = resolveInvitationTargetAppId(inviteData.targetAppId);
      if (!targetResolution.valid) {
        return res.status(409).json({ success: false, reasonCode: 'INVITATION_STATE_INVALID' });
      }

      if (targetResolution.targetAppId) {
        if (!isExpectedInvitationTargetUrl({
          targetAppId: targetResolution.targetAppId,
          organizationId,
          token: rawToken,
          inviteUrl
        })) {
          return res.status(400).json({ success: false, reasonCode: 'INVALID_INVITE_URL' });
        }
      } else {
        const requestHost = String(req.get('host') || '').toLowerCase();
        const allowedHosts = new Set(['millionsnest.com', 'www.millionsnest.com', requestHost]);
        const isLocalDevelopmentHost =
          parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
        if (
          (!isLocalDevelopmentHost && parsedUrl.protocol !== 'https:') ||
          !allowedHosts.has(parsedUrl.host.toLowerCase()) ||
          parsedUrl.pathname !== `/join/${organizationId}`
        ) {
          return res.status(400).json({ success: false, reasonCode: 'INVALID_INVITE_URL' });
        }
      }

      const tokenHash = crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
      if (tokenHash !== inviteData.tokenHash) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_INVITE_URL' });
      }

      const deliveryState = inviteData.emailDelivery || {};
      const lastAttemptMs = normalizeInvitationTemporalMs(deliveryState.lastAttemptAt);
      if (lastAttemptMs && Date.now() - lastAttemptMs < 30000) {
        return res.status(429).json({ success: false, reasonCode: 'EMAIL_RATE_LIMITED' });
      }
      const attemptCount = Number.isInteger(deliveryState.attemptCount) ? deliveryState.attemptCount : 0;
      if (attemptCount >= 10) {
        return res.status(429).json({ success: false, reasonCode: 'EMAIL_LIMIT_REACHED' });
      }

      const roleLabelMap: Record<string, string> = {
        owner: 'Dono',
        admin: 'Administrador',
        manager: 'Gestor',
        member: 'Membro',
        viewer: 'Visualizador'
      };

      await inviteSnap.ref.set({
        emailDelivery: {
          attemptCount: attemptCount + 1,
          lastAttemptAt: admin.firestore.FieldValue.serverTimestamp(),
          lastAttemptBy: decoded.uid
        },
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      const result = await deliverInvitationEmail({
        recipientEmail: inviteData.emailNormalized,
        organizationName: String(orgData.name || inviteData.organizationName || 'Sua organização'),
        inviteUrl,
        roleLabel: roleLabelMap[inviteData.role] || 'Membro',
        targetAppName: getInvitationTargetAppName(inviteData.targetAppId) || undefined
      });

      if (!result.success) {
        const reasonCode = 'reasonCode' in result ? result.reasonCode : 'DELIVERY_FAILED';
        return res.status(reasonCode === 'NOT_CONFIGURED' ? 503 : 502).json({
          success: false,
          reasonCode
        });
      }

      await inviteSnap.ref.set({
        emailDelivery: {
          attemptCount: attemptCount + 1,
          lastAttemptAt: admin.firestore.FieldValue.serverTimestamp(),
          lastAttemptBy: decoded.uid,
          lastSentAt: admin.firestore.FieldValue.serverTimestamp(),
          provider: result.provider,
          providerMessageId: result.providerMessageId || null
        },
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      await orgSnap.ref.collection('audit_logs').add({
        action: 'invitation.email.sent',
        actorUid: decoded.uid,
        invitationId,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, delivery: 'email' });
    } catch (error) {
      console.error('[InvitationEmail] Delivery route failed', error);
      return res.status(500).json({ success: false, reasonCode: 'INTERNAL_ERROR' });
    }
  });

  app.post('/api/v1/organizations/:organizationId/invitations/:invitationId/reissue', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      let decoded;
      try {
        decoded = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      const organizationId = String(req.params.organizationId || '').trim();
      const invitationId = String(req.params.invitationId || '').trim();
      if (!organizationId || !invitationId || organizationId.length > 256 || invitationId.length > 256) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_REQUEST' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ success: false, reasonCode: 'SERVICE_UNAVAILABLE' });
      }

      const nowMs = Date.now();
      const result = await dbInstance.runTransaction(async transaction => {
        const orgRef = dbInstance.collection('organizations').doc(organizationId);
        const actorRef = dbInstance.collection('users').doc(decoded.uid);
        const memberRef = orgRef.collection('members').doc(decoded.uid);
        const inviteRef = orgRef.collection('invites').doc(invitationId);
        const subRef = dbInstance.collection('subscriptions').doc(organizationId);

        const [orgSnap, actorSnap, memberSnap, inviteSnap, subSnap] = await Promise.all([
          transaction.get(orgRef),
          transaction.get(actorRef),
          transaction.get(memberRef),
          transaction.get(inviteRef),
          transaction.get(subRef)
        ]);

        if (!orgSnap.exists || !inviteSnap.exists) {
          return { status: 404, payload: { success: false, reasonCode: 'INVITATION_NOT_FOUND' } };
        }

        const orgData = orgSnap.data() || {};
        const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
        const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
        const inviteData = inviteSnap.data() || {};
        const targetResolution = resolveInvitationTargetAppId(inviteData.targetAppId);
        if (!targetResolution.valid) {
          return { status: 409, payload: { success: false, reasonCode: 'INVITATION_STATE_INVALID' } };
        }
        const targetAppId = targetResolution.targetAppId;
        const membershipRole = String(memberData.role || memberData.organizationRole || '').toLowerCase();
        const actorIsOwner =
          orgData.ownerUid === decoded.uid ||
          orgData.ownerId === decoded.uid ||
          orgData.ownerUserId === decoded.uid ||
          orgData.owner_user_id === decoded.uid;

        const isShareableLinkInvite =
          inviteData.inviteMode === 'link' || inviteData.identityBound === false;

        if (
          inviteData.organizationId !== organizationId ||
          inviteData.status !== 'pending' ||
          (!isShareableLinkInvite && typeof inviteData.emailNormalized !== 'string') ||
          (
            !canInviteOrganizationRole(
              {
                systemRole: actorData.systemRole,
                organizationRole: actorIsOwner ? 'owner' : membershipRole
              },
              inviteData.role
            ) &&
            !isGlobalPrivilegedRole(actorData.systemRole)
          )
        ) {
          return { status: 403, payload: { success: false, reasonCode: 'PERMISSION_DENIED' } };
        }

        const membersQuery = await transaction.get(orgRef.collection('members'));
        const invitesQuery = await transaction.get(orgRef.collection('invites'));
        const memberStatuses = membersQuery.docs.map(document => document.data().status);
        let otherPendingInvites = 0;

        for (const document of invitesQuery.docs) {
          if (document.id === invitationId) continue;
          const data = document.data() || {};
          const expiresAtMs = normalizeInvitationTemporalMs(data.expiresAt);
          const revokedAtMs = normalizeInvitationTemporalMs(data.revokedAt);
          if (
            data.status === 'pending' &&
            !revokedAtMs &&
            expiresAtMs &&
            expiresAtMs > nowMs &&
            Number.isInteger(data.maxUses) &&
            Number.isInteger(data.useCount) &&
            data.maxUses > data.useCount
          ) {
            otherPendingInvites += 1;
          }
        }

        const subData = subSnap.exists ? subSnap.data() || {} : {};
        const capacity = targetAppId === 'nestjourney'
          ? {
              success: true as const,
              capacity: {
                resolved: true as const,
                mode: 'unlimited' as const,
              },
            }
          : resolveCanonicalInvitationCapacity({
              organizationId,
              subscription: {
                exists: subSnap.exists,
                organizationId: subData.organizationId,
                app: subData.apps?.musicscale?.app ?? subData.app,
                status: subData.apps?.musicscale?.status ?? subData.status,
                plan: subData.apps?.musicscale?.plan ?? subData.plan,
                limitsUsers: subData.apps?.musicscale?.limits?.users ?? subData.limits?.users
              },
              organizationApp: {
                exists: !!orgData.apps?.musicscale,
                status: orgData.apps?.musicscale?.status,
                plan: orgData.apps?.musicscale?.plan,
                limitsUsers: orgData.apps?.musicscale?.limits?.users
              },
              memberStatuses
            });

        if (!capacity.success) {
          return { status: 503, payload: { success: false, reasonCode: 'MEMBER_LIMIT_UNAVAILABLE' } };
        }
        if (
          capacity.capacity.mode === 'limited' &&
          (capacity.capacity.currentActiveMembers || 0) + otherPendingInvites >= (capacity.capacity.maxMembers || 0)
        ) {
          return { status: 409, payload: { success: false, reasonCode: 'MEMBER_LIMIT_REACHED' } };
        }

        const tokenResult = generateInvitationTokenMaterial();
        if (!tokenResult.success) {
          const reasonCode = 'reasonCode' in tokenResult ? tokenResult.reasonCode : 'TOKEN_GENERATION_FAILED';
          return { status: 500, payload: { success: false, reasonCode } };
        }

        const collisionQuery = await transaction.get(
          orgRef.collection('invites').where('tokenHash', '==', tokenResult.material.tokenHash).limit(1)
        );
        if (!collisionQuery.empty) {
          return { status: 500, payload: { success: false, reasonCode: 'TOKEN_STATE_INCONSISTENT' } };
        }

        const newInviteRef = orgRef.collection('invites').doc();
        transaction.set(inviteRef, {
          status: 'revoked',
          revokedAt: admin.firestore.FieldValue.serverTimestamp(),
          revokedBy: decoded.uid,
          replacedByInvitationId: newInviteRef.id,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        transaction.set(newInviteRef, {
          schemaVersion: 2,
          id: newInviteRef.id,
          organizationId,
          organizationName: orgData.name || inviteData.organizationName,
          inviteMode: isShareableLinkInvite ? 'link' : 'email',
          identityBound: !isShareableLinkInvite,
          ...(!isShareableLinkInvite
            ? {
                email: inviteData.emailNormalized,
                emailNormalized: inviteData.emailNormalized
              }
            : {}),
          role: inviteData.role,
          status: 'pending',
          tokenHash: tokenResult.material.tokenHash,
          createdBy: decoded.uid,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          expiresAt: admin.firestore.Timestamp.fromMillis(nowMs + INVITATION_TTL_MS),
          maxUses: 1,
          useCount: 0,
          replacesInvitationId: invitationId,
          ...(targetAppId ? { targetAppId } : {}),
          ...(targetAppId === 'nestjourney' && typeof inviteData.nestJourneyResponsibility === 'string'
            ? { nestJourneyResponsibility: inviteData.nestJourneyResponsibility }
            : {}),
          ...(targetAppId === 'nestjourney' && inviteData.nestJourneyTeam
            ? { nestJourneyTeam: inviteData.nestJourneyTeam }
            : {})
        });

        transaction.set(orgRef, {
          invitesUpdatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        transaction.set(orgRef.collection('audit_logs').doc(), {
          action: 'invitation.reissued',
          actorUid: decoded.uid,
          oldInvitationId: invitationId,
          invitationId: newInviteRef.id,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        return {
          status: 200,
          payload: {
            success: true,
            invitePath: `/join/${organizationId}?token=${encodeURIComponent(tokenResult.material.rawToken)}`,
            ...(targetAppId ? { inviteUrl: buildInvitationTargetUrl(targetAppId, organizationId, tokenResult.material.rawToken) } : {}),
            invitation: {
              id: newInviteRef.id,
              organizationId,
              organizationName: orgData.name || inviteData.organizationName,
              inviteMode: isShareableLinkInvite ? 'link' : 'email',
              identityBound: !isShareableLinkInvite,
              ...(!isShareableLinkInvite ? { email: inviteData.emailNormalized } : {}),
              role: inviteData.role,
              status: 'pending',
              expiresAtMs: nowMs + INVITATION_TTL_MS,
              ...(targetAppId ? { targetAppId } : {}),
              ...(targetAppId === 'nestjourney' && typeof inviteData.nestJourneyResponsibility === 'string'
                ? { nestJourneyResponsibility: inviteData.nestJourneyResponsibility }
                : {}),
              ...(targetAppId === 'nestjourney' && inviteData.nestJourneyTeam
                ? { nestJourneyTeam: inviteData.nestJourneyTeam }
                : {})
            }
          }
        };
      });

      return res.status(result.status).json(result.payload);
    } catch (error) {
      console.error('[InvitationReissue] Route failed', error);
      return res.status(500).json({ success: false, reasonCode: 'INTERNAL_ERROR' });
    }
  });

  app.post('/api/v1/invitations/accept', express.json(), (req, res) => acceptInvitation(req, res));
  app.post('/api/v1/organizations/:organizationId/join-requests', express.json({ limit: '8kb' }), (req, res) => createJoinRequest(req, res));
  app.post('/api/v1/join-requests/by-owner-email', express.json({ limit: '8kb' }), (req, res) => createJoinRequestByOwnerEmail(req, res));
  app.get('/api/v1/organizations/:organizationId/join-requests', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      let decodedToken: any;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice(7));
      } catch {
        return res.status(401).json({ success: false, reasonCode: 'UNAUTHENTICATED' });
      }

      const organizationId = String(req.params.organizationId || '').trim();
      if (!organizationId || organizationId.length > 256 || organizationId.includes('/')) {
        return res.status(400).json({ success: false, reasonCode: 'INVALID_REQUEST_PATH' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ success: false, reasonCode: 'DATABASE_UNAVAILABLE' });
      }

      const actorUid = decodedToken.uid;
      const [actorUserSnap, actorMemberSnap, orgSnap] = await Promise.all([
        dbInstance.collection('users').doc(actorUid).get(),
        dbInstance.collection('organizations').doc(organizationId).collection('members').doc(actorUid).get(),
        dbInstance.collection('organizations').doc(organizationId).get()
      ]);

      if (!orgSnap.exists) {
        return res.status(404).json({ success: false, reasonCode: 'ORGANIZATION_NOT_FOUND' });
      }

      const actorSystemRole = actorUserSnap.data()?.systemRole;
      const actorGlobal = canManageTenantMembers(actorSystemRole);
      const actorMembership = actorMemberSnap.exists ? actorMemberSnap.data() || {} : {};
      const membershipStatus = String(actorMembership.status || '').trim().toLowerCase();
      const membershipRole = String(actorMembership.organizationRole || actorMembership.role || '').trim().toLowerCase();
      const actorLocalAdmin =
        (membershipStatus === 'active' || membershipStatus === 'ativo') &&
        (membershipRole === 'owner' || membershipRole === 'admin');

      const orgData = orgSnap.data() || {};
      const actorMetadataOwner = [
        orgData.ownerUid,
        orgData.ownerUserId,
        orgData.ownerId,
        orgData.owner_user_id
      ].some(value => String(value || '').trim() === actorUid);

      if (!actorGlobal && !actorLocalAdmin && !actorMetadataOwner) {
        return res.status(403).json({ success: false, reasonCode: 'PERMISSION_DENIED' });
      }

      const requestsSnap = await dbInstance
        .collection('organizations')
        .doc(organizationId)
        .collection('join_requests')
        .where('status', '==', 'pending')
        .limit(100)
        .get();

      const joinRequests = requestsSnap.docs.map(requestDoc => {
        const data = requestDoc.data() || {};
        return {
          id: requestDoc.id,
          requestId: data.requestId || requestDoc.id,
          requesterUid: data.requesterUid || requestDoc.id,
          email: data.email || null,
          displayName: data.displayName || null,
          photoURL: data.photoURL || null,
          status: data.status || 'pending',
          generation: data.generation || 1,
          requestedAt: data.requestedAt || null,
          createdAt: data.createdAt || null
        };
      });

      return res.json({ success: true, joinRequests });
    } catch (error) {
      console.error('[JoinRequestList] Failed', error);
      return res.status(500).json({ success: false, reasonCode: 'INTERNAL_ERROR' });
    }
  });
  app.post('/api/v1/organizations/:organizationId/join-requests/:requestId/approve', express.json({ limit: '8kb' }), (req, res) => approveJoinRequest(req, res));
  app.post('/api/v1/organizations/:organizationId/join-requests/:requestId/reject', express.json({ limit: '8kb' }), (req, res) => rejectJoinRequest(req, res));
  app.delete('/api/v1/organizations/:organizationId/members/:memberId', (req, res) => removeOrganizationMember(req, res));
  app.patch('/api/v1/organizations/:organizationId/members/:memberId/role', express.json({ limit: '8kb' }), (req, res) => updateOrganizationMemberRole(req, res));
  app.post('/api/v1/organizations/:organizationId/ownership/repair', express.json({ limit: '8kb' }), (req, res) => repairOrganizationOwnership(req, res, {
    verifyIdToken: (token: string) => admin.auth().verifyIdToken(token),
    getFirestore: () => getDb(),
  }));
  app.post('/api/v1/organizations/:organizationId/ownership/transfer', express.json({ limit: '8kb' }), (req, res) => transferOrganizationOwnership(req, res, {
    verifyIdToken: (token: string) => admin.auth().verifyIdToken(token),
    getFirestore: () => getDb()!,
  }));
  app.patch('/api/v1/organizations/:organizationId/members/:memberId/musicscale-capability', express.json({ limit: '8kb' }), (req, res) => updateMusicScaleMemberCapability(req, res));
  app.get('/api/v1/organizations/:organizationId/members/:memberId/nestfinance-access', (req, res) => nestFinanceMemberAccess(req, res));
  app.patch('/api/v1/organizations/:organizationId/members/:memberId/nestfinance-access', express.json({ limit: '8kb' }), (req, res) => nestFinanceMemberAccess(req, res));
  app.patch('/api/v1/organizations/:organizationId/members/:memberId/nestjourney-responsibility', express.json({ limit: '8kb' }), (req, res) => updateNestJourneyMemberResponsibility(req, res));
  app.get('/api/v1/organizations/:organizationId/nestjourney/support-assignments', (req, res) => listNestJourneySupportAssignments(req, res));
  app.get('/api/v1/organizations/:organizationId/nestjourney/support-candidates', (req, res) => listNestJourneySupportCandidates(req, res));
  app.post('/api/v1/organizations/:organizationId/nestjourney/support-assignments', express.json({ limit: '4kb' }), (req, res) => createNestJourneySupportAssignment(req, res));
  app.patch('/api/v1/organizations/:organizationId/nestjourney/support-assignments/:taskId', express.json({ limit: '2kb' }), (req, res) => changeNestJourneySupportAssignment(req, res));
  app.get('/api/v1/organizations/:organizationId/people-directory', (req,res)=>peopleDirectoryHandler(req,res));
  app.post('/api/v1/organizations/:organizationId/people-directory', express.json({limit:'64kb'}), (req,res)=>peopleDirectoryHandler(req,res));
  app.put('/api/v1/organizations/:organizationId/nestjourney/people/:personId/bond-host', express.json({ limit: '4kb' }), (req, res) => claimNestJourneyRelationshipHost(req, res));
  app.post('/api/v1/organizations/:organizationId/nestjourney/intake-links', express.json({ limit: '3kb' }), createJourneyIntakeLink);
  app.get('/api/v1/organizations/:organizationId/nestjourney/intake-links', listJourneyIntakeLinks);
  app.post('/api/v1/organizations/:organizationId/nestjourney/intake-links/revoke', express.json({ limit: '2kb' }), revokeJourneyIntakeLink);
  app.post('/api/v1/organizations/:organizationId/nestjourney/calendar-feed', express.json({ limit: '2kb' }), createJourneyCalendarFeed);
  app.get('/api/v1/organizations/:organizationId/nestjourney/calendar-feeds', listJourneyCalendarFeeds);
  app.post('/api/v1/organizations/:organizationId/nestjourney/calendar-feed/revoke', express.json({ limit: '2kb' }), revokeJourneyCalendarFeed);
  app.get('/api/public/nestjourney/calendar/:token.ics', deliverJourneyCalendarFeed);
  app.get('/api/v1/organizations/:organizationId/nestjourney/people/:personId/birthday-whatsapp-consent', getJourneyBirthdayWhatsAppConsent);
  app.put('/api/v1/organizations/:organizationId/nestjourney/people/:personId/birthday-whatsapp-consent', express.json({ limit: '2kb' }), setJourneyBirthdayWhatsAppConsent);
  app.get('/api/v1/organizations/:organizationId/nestjourney/people/:personId/address', readJourneyPersonAddress);
  app.put('/api/v1/organizations/:organizationId/nestjourney/people/:personId/address', express.json({ limit: '4kb' }), saveJourneyPersonAddress);
  app.delete('/api/v1/organizations/:organizationId/nestjourney/people/:personId/address', deleteJourneyPersonAddress);
  app.get('/api/v1/organizations/:organizationId/nestjourney/intakes', listJourneyIntakeRequests);
  app.post('/api/v1/organizations/:organizationId/nestjourney/intakes/:intakeId/approve', express.json({ limit: '2kb' }), approveJourneyIntake);
  app.post('/api/v1/organizations/:organizationId/nestjourney/intakes/:intakeId/reject', express.json({ limit: '2kb' }), rejectJourneyIntake);
  app.get('/api/public/nestjourney/intake/:token', describeJourneyIntakeLink);
  app.post('/api/public/nestjourney/intake/:token', express.json({ limit: '4kb' }), submitJourneyIntake);
  app.get('/api/v1/organizations/:organizationId/action-preferences', (req, res) => getActionPreferences(req, res));
  app.put('/api/v1/organizations/:organizationId/action-preference', express.json({ limit: '8kb' }), (req, res) => updateActionPreference(req, res));
  app.get('/api/v1/organizations/:organizationId/action-resolutions', (req, res) => getActionResolutions(req, res));
  app.post('/api/v1/organizations/:organizationId/action-resolution/start', express.json({ limit: '8kb' }), (req, res) => startActionResolution(req, res));
  app.post('/api/v1/organizations/:organizationId/action-resolution/outcome', express.json({ limit: '8kb' }), (req, res) => observeActionResolutionOutcome(req, res));
  app.get('/api/v1/organizations/:organizationId/tool-gateway/catalog', (req, res) => getToolGatewayCatalog(req, res));
  app.post('/api/v1/organizations/:organizationId/tool-actions/execute', express.json({ limit: '8kb' }), (req, res) => executeToolAction(req, res));
  app.post('/api/v1/organizations/:organizationId/tool-approvals/request', express.json({ limit: '8kb' }), (req, res) => requestToolApproval(req, res));
  app.get('/api/v1/organizations/:organizationId/tool-approvals/:approvalId', (req, res) => getToolApproval(req, res));
  app.post('/api/v1/organizations/:organizationId/tool-approvals/:approvalId/decision', express.json({ limit: '4kb' }), (req, res) => decideToolApproval(req, res));
  app.post('/api/v1/user/active-organization', express.json(), setActiveOrganization);

  app.post('/api/internal/repair-subscription', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const dbInstance = db;
      if (!dbInstance) return res.status(500).json({ error: 'DB not initialized' });

      const userDoc = await dbInstance.collection('users').doc(decodedToken.uid).get();
      const systemRole = userDoc.data()?.systemRole;
      if (!isGlobalPrivilegedRole(systemRole)) {
         return res.status(403).json({ error: 'Forbidden. Admin only.' });
      }

      const { orgId, dryRun = false } = req.body;
      if (!orgId) return res.status(400).json({ error: 'Missing orgId' });

      console.log(`[Repair] Starting repair for orgId: ${orgId} (dryRun: ${dryRun})`);
      const logs: string[] = [];
      const orgDoc = await dbInstance.collection('organizations').doc(orgId).get();
      const subDoc = await dbInstance.collection('subscriptions').doc(orgId).get();

      if (!orgDoc.exists) {
        return res.status(404).json({ error: 'Organization not found', logs });
      }

      const orgData = orgDoc.data()!;
      const subData = subDoc.exists ? subDoc.data() : null;

      let customerId = subData?.stripeCustomerId || orgData.stripeCustomerId;
      let subscriptionId = subData?.stripeSubscriptionId || orgData.stripeSubscriptionId;
      
      const stripe = getStripe();
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;
      if (isMock) {
         return res.status(400).json({ error: 'Stripe is mocked' });
      }

      if (!customerId && orgData.ownerUid) {
         const ownerDoc = await dbInstance.collection('users').doc(orgData.ownerUid).get();
         if (ownerDoc.exists && ownerDoc.data()?.stripeCustomerId) {
           customerId = ownerDoc.data()?.stripeCustomerId;
           logs.push(`Found customerId ${customerId} from ownerUid ${orgData.ownerUid}`);
         }
      }

      if (!customerId) {
         return res.status(404).json({ error: 'Stripe customer not found', logs });
      }

      const stripeSubscriptions = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 5 });
      const activeSub = stripeSubscriptions.data.find((s: any) => s.status === 'active' || s.status === 'trialing' || (s.status === 'canceled' && s.current_period_end > Date.now() / 1000));

      if (!activeSub) {
         logs.push('No active subscription found in Stripe for customer');
         return res.json({ success: false, logs, error: 'No active subscription found' });
      }

      subscriptionId = activeSub.id;
      logs.push(`Active subscription ${subscriptionId} found with status ${activeSub.status}`);

      let planId = '';
      if (activeSub.items.data.length > 0) {
        planId = activeSub.items.data[0].price.id;
      }
      const app = 'musicscale'; 
      // Upsert using the existing robust logic
      if (!dryRun) {
         await upsertEcosystemSubscription({
           userId: orgData.ownerUid || decodedToken.uid,
           orgId,
           subscription: activeSub,
           eventCreatedTs: Date.now() / 1000,
           event_type: 'repair'
         });
         logs.push(`upsertEcosystemSubscription completed`);
         
         await dbInstance.collection('audit_logs').add({
           action: 'repair_subscription',
           orgId,
           userId: decodedToken.uid,
           timestamp: admin.firestore.FieldValue.serverTimestamp(),
           logs
         });
      }

      return res.json({ success: true, dryRun, orgId, customerId, subscriptionId, logs });
    } catch (e: any) {
      console.error(e);
      return res.status(500).json({ error: e.message });
    }
  });


  app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!endpointSecret) {
      console.error('[Webhook] Missing Stripe Webhook Secret');
      res.status(400).send('Webhook secret missing');
      return;
    }

    let event;

    try {
      const stripe = getStripe();
      event = stripe.webhooks.constructEvent(req.body, sig as string, endpointSecret);
      console.log(`[STRIPE_WEBHOOK] Signature Verified: ${event.id} (${event.type})`);
    } catch (err: any) {
      console.error('[STRIPE_WEBHOOK] Signature verification failed:', err.message);
      res.status(400).send(`Webhook Error: ${err.message}`);
      return;
    }

    // Processar o evento
    if (!db) {
      console.error('[STRIPE_WEBHOOK] Firestore Admin not initialized. Cannot process webhook.');
      res.status(500).send('Database error');
      return;
    }

    // Audit Log Entry
    const auditRef = db.collection('stripe_webhook_logs').doc(event.id);
    const eventCreatedTs = event.created;

    try {
      // Save initial log
      await auditRef.set({
        eventId: event.id,
        type: event.type,
        created: admin.firestore.Timestamp.fromMillis(eventCreatedTs * 1000),
        receivedAt: admin.firestore.FieldValue.serverTimestamp(),
        status: 'processing',
        payload: event.data.object
      });

      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          console.log('[STRIPE_WEBHOOK] Processing checkout.session.completed', {
            id: session.id,
            mode: session.mode,
            customer: session.customer,
            subscription: session.subscription
          });
          
          let userId = session.metadata?.userId || session.metadata?.uid || session.client_reference_id;
          const customerId = session.customer as string;

          if (!userId) {
             const customerEmail = session.customer_details?.email || session.customer_email;
             if (customerEmail) {
                console.log(`[STRIPE_WEBHOOK] Missing identification mapping, attempting to heal via email: ${customerEmail}`);
                const usersSnap = await db.collection('users').where('email', '==', customerEmail).get();
                if (!usersSnap.empty) {
                   userId = usersSnap.docs[0].id;
                   console.log(`[STRIPE_WEBHOOK] Successfully resolved userId via email fallback: ${userId}`);
                }
             }
          }

          if (!userId) {
             console.error('[STRIPE_WEBHOOK] Missing identification mapping and could not resolve via email', { email: session.customer_details?.email || session.customer_email });
             await auditRef.update({ status: 'error', error: 'Missing userId and email resolution failed' });
             break;
          }

          if (session.mode === 'payment') {
            const feature = session.metadata?.feature;
            const sessionOrganizationId =
              session.metadata?.organizationId ||
              session.metadata?.orgId ||
              null;

            if (!feature) {
              console.error('[STRIPE_WEBHOOK] Payment mode completed but missing feature metadata');
              await auditRef.update({ status: 'error', error: 'Missing feature metadata' });
              break;
            }

            if (!sessionOrganizationId) {
              console.error('[STRIPE_WEBHOOK] Payment mode completed without organization metadata');
              await auditRef.update({
                status: 'error',
                error: 'Missing organizationId for organization-scoped addon purchase'
              });
              break;
            }

            const organizationRef = db.collection('organizations').doc(sessionOrganizationId);
            const organizationSnap = await organizationRef.get();
            if (!organizationSnap.exists) {
              console.error('[STRIPE_WEBHOOK] Addon organization does not exist', {
                organizationId: sessionOrganizationId,
                feature,
              });
              await auditRef.update({
                status: 'error',
                error: 'Addon organization not found',
                organizationId: sessionOrganizationId
              });
              break;
            }

            console.log('[STRIPE_WEBHOOK] Processing organization addon payment.', {
              feature,
              userId,
              organizationId: sessionOrganizationId,
            });
            const batch = db.batch();

            const purchaseRef = db.collection('purchases').doc(session.id);
            batch.set(purchaseRef, {
              uid: userId,
              organizationId: sessionOrganizationId,
              stripeCustomerId: customerId,
              stripeSessionId: session.id,
              feature,
              amountTotal: session.amount_total,
              currency: session.currency,
              status: session.payment_status,
              createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

            const organizationUpdate: any = {
              updatedAt: admin.firestore.FieldValue.serverTimestamp()
            };

            if (feature === 'music_pack_10') {
              organizationUpdate['musicCredits'] = admin.firestore.FieldValue.increment(10);
            } else {
              organizationUpdate[`appsAccess.${feature}`] = true;
              organizationUpdate[`permissions.${feature}`] = true;
              organizationUpdate[`addons.${feature}`] = true;
            }

            // Add-ons are purchased for the organization. Do not derive the target
            // organization from uid: a user may belong to multiple tenants.
            batch.set(organizationRef, organizationUpdate, { merge: true });

            await batch.commit();
            console.log('[STRIPE_WEBHOOK] Successfully provisioned organization addon.', {
              feature,
              userId,
              organizationId: sessionOrganizationId,
            });
            await auditRef.update({
              status: 'success',
              processedUserId: userId,
              organizationId: sessionOrganizationId,
              feature
            });
            break;
          }

          // Handle 'subscription' mode
          const plan = session.metadata?.plan || 'monthly';
          const subscriptionId = session.subscription as string;

          if (!subscriptionId) {
             console.error('[STRIPE_WEBHOOK] Missing subscriptionId in subscription mode', { userId, subscriptionId });
             await auditRef.update({ status: 'error', error: 'Missing subscriptionId' });
             break;
          }

          const stripe = getStripe();
          const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
            expand: ['discount', 'discount.promotion_code', 'discount.coupon']
          });
          const userDocSnap = await db.collection('users').doc(userId).get();
          const orgContext = await resolveUserOrganizationContext(userId);
          let orgId = session.metadata?.organizationId 
            || orgContext.primaryOrganizationId 
            || orgContext.activeOrganizationId;

          if (!orgId) {
             const userDoc = userDocSnap.exists ? userDocSnap.data() : null;
             if (userDoc && userDoc.organizationId && userDoc.organizationId !== userId) {
                orgId = userDoc.organizationId;
             } else {
                orgId = db.collection('organizations').doc().id;
             }
          }
          
          console.log('[STRIPE_WEBHOOK_DEBUG]', {
            metadata_recebida: session.metadata,
            organizationId_detectado: orgId,
            userId_detectado: userId,
            timestamp_da_sincronizacao: new Date().toISOString()
          });

          if (subscription.discounts && subscription.discounts.length > 0) {
             const discount = subscription.discounts[0] as any;
             console.log('[STRIPE_WEBHOOK] 🏷️ Coupon applied in Checkout!', {
               coupon: discount.coupon?.id,
               promotion_code: discount.promotion_code?.code || 'N/A',
               discount_amount_off: discount.coupon?.amount_off,
               discount_percent_off: discount.coupon?.percent_off
             });
             await auditRef.update({ 
               discountApplied: true,
               couponId: discount.coupon?.id,
               promotionCode: discount.promotion_code?.code || null
             });
          }

          const result = await upsertEcosystemSubscription({
             userId,
             orgId,
             subscription,
             eventCreatedTs,
             event_type: event.type,
             userEmail: session.customer_details?.email || session.customer_email || (userDocSnap.exists ? userDocSnap.data()?.email : null)
          });

          // Founders is counted only on a paid, active, signed checkout
          // for the exact organization/coupon issued by the Hub. The campaign
          // document never modifies any MusicScale subscription or membership.
          if(session.metadata?.foundersCampaign==='2026'){
            const tier=String(subscription.metadata?.plan||'').replace(/^nestlocal_/,'').replace(/_monthly$/,'');
            const couponId=String(session.metadata?.foundersCouponId||'');
            if(session.metadata?.app!=='nestlocal'||subscription.metadata?.app!=='nestlocal'||
               subscription.metadata?.organizationId!==orgId||
               subscription.metadata?.foundersCampaign!=='2026'||
               subscription.metadata?.foundersCouponId!==couponId||
               NESTLOCAL_FOUNDERS_COUPONS[tier]!==couponId||
               session.payment_status!=='paid'||subscription.status!=='active') {
              throw Error('FOUNDERS_STRIPE_CHECKOUT_NOT_ATTESTED');
            }
            await markNestLocalFoundersAccepted({db,organizationId:orgId,
              uid:userId,tier,sessionId:session.id,couponId});
          }

          await auditRef.update({ 
             status: result.skipped ? 'skipped' : 'success', 
             processedUserId: userId,
             orgId,
             createdDocuments: result.createdDocuments,
             updatedDocuments: result.updatedDocuments,
             stripeDetails: {
               subscriptionId,
               customerId,
               status: subscription.status,
               plan: result.resolvedPlan,
               trialEndsAt: result.trialEndsAt ? result.trialEndsAt.toISOString() : null
             }
          });
          break;
        }

        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
        case 'invoice.paid':
        case 'invoice.payment_failed': {
          console.log(`[STRIPE_WEBHOOK] Syncing Event: ${event.type}`);
          
          let subscriptionId: string;
          let status: string;
          let customerId: string;
          let currentPeriodEndTs: number;
          let trialEndTs: number | null;
          let stripeSubObj: any = null;

          let discountApplied = false;
          let couponId = null;
          let promotionCode = null;

          if (event.type.startsWith('invoice.')) {
            const invoice = event.data.object as any;
            const normalizedInvoiceSubscription=invoice.subscription ||
              (process.env.NESTLOCAL_PAID_CREDITS_OUTBOX_ENABLED === 'true'
                ? invoice.parent?.subscription_details?.subscription : null);
            if (!normalizedInvoiceSubscription) break;
            subscriptionId = String(normalizedInvoiceSubscription);
            const stripe = getStripe();
            const sub = await stripe.subscriptions.retrieve(subscriptionId, {
              expand: ['discount', 'discount.promotion_code', 'discount.coupon']
            });
            stripeSubObj = sub;
            status = sub.status;
            customerId = sub.customer as string;
            currentPeriodEndTs = (sub as any).current_period_end;
            trialEndTs = sub.trial_end;

            if ((sub as any).discounts && (sub as any).discounts.length > 0) {
               const discount = (sub as any).discounts[0] as any;
               discountApplied = true;
               couponId = discount.coupon?.id;
               promotionCode = discount.promotion_code?.code || null;
            }
          } else {
            const sub = event.data.object as Stripe.Subscription;
            stripeSubObj = sub;
            subscriptionId = sub.id;
            status = sub.status;
            customerId = sub.customer as string;
            currentPeriodEndTs = (sub as any).current_period_end;
            trialEndTs = sub.trial_end;

            if ((sub as any).discounts && (sub as any).discounts.length > 0) {
               const discount = (sub as any).discounts[0] as any;
               discountApplied = true;
               couponId = discount.coupon?.id;
               // Object is not expanded here, but we can log the coupon
               console.log('[STRIPE_WEBHOOK] 🏷️ Discount detected in event:', discount.coupon?.id);
            }
          }

          if (discountApplied) {
            console.log(`[STRIPE_WEBHOOK] 🏷️ Coupon applied/updated! Coupon: ${couponId}, PromoCode: ${promotionCode || 'N/A'}`);
            await auditRef.update({ 
               discountApplied: true,
               couponId: couponId,
               promotionCode: promotionCode
            });
          }
          
          let subsQuery = await db.collection('subscriptions').where('stripeSubscriptionId', '==', subscriptionId).get();
          if (subsQuery.empty && customerId) {
             subsQuery = await db.collection('subscriptions').where('stripeCustomerId', '==', customerId).get();
          }

          let targetsToProcess: Array<{ ref: any, docData: any, targetUserId: string, targetOrgId: string }> = [];

          if (!subsQuery.empty) {
             for (const doc of subsQuery.docs) {
                 const docData = doc.data();
                 const orgIdFromDoc = doc.id;
                 let userIdFromDoc = docData.userId || docData.uid || stripeSubObj?.metadata?.userId || stripeSubObj?.metadata?.uid;
                 if (!userIdFromDoc) {
                     const usersSnap = await db.collection('users').where('organizationId', '==', orgIdFromDoc).get();
                     if (!usersSnap.empty) {
                         userIdFromDoc = usersSnap.docs[0].id;
                     } else if (customerId) {
                         const usersByCustomer = await db.collection('users').where('stripeCustomerId', '==', customerId).get();
                         if (!usersByCustomer.empty) {
                             userIdFromDoc = usersByCustomer.docs[0].id;
                         }
                     }
                 }
                 const finalUserId = userIdFromDoc || orgIdFromDoc;
                 targetsToProcess.push({
                     ref: doc.ref,
                     docData,
                     targetUserId: finalUserId,
                     targetOrgId: orgIdFromDoc
                 });
             }
          } else {
             // Self-Healing logic to find and provision the subscriber user & org
             let resolvedUserId = stripeSubObj?.metadata?.userId || stripeSubObj?.metadata?.uid;
             let resolvedOrgId = stripeSubObj?.metadata?.organizationId;

             if (!resolvedUserId && customerId) {
                const usersSnap = await db.collection('users').where('stripeCustomerId', '==', customerId).get();
                if (!usersSnap.empty) {
                   resolvedUserId = usersSnap.docs[0].id;
                   resolvedOrgId = usersSnap.docs[0].data()?.organizationId || resolvedUserId;
                }
             }

             if (!resolvedUserId && customerId) {
                try {
                   const stripeObj = getStripe();
                   const custObj = await stripeObj.customers.retrieve(customerId);
                   if (custObj && !custObj.deleted && (custObj as any).email) {
                      const usersSnap = await db.collection('users').where('email', '==', (custObj as any).email).get();
                      if (!usersSnap.empty) {
                         resolvedUserId = usersSnap.docs[0].id;
                         resolvedOrgId = usersSnap.docs[0].data()?.organizationId || resolvedUserId;
                      }
                   }
                } catch (err) {
                   console.warn('[STRIPE_WEBHOOK] Failed to self-heal customer email lookup:', err);
                }
             }

             if (resolvedUserId) {
                const orgContext = await resolveUserOrganizationContext(resolvedUserId);
                resolvedOrgId = resolvedOrgId || orgContext.primaryOrganizationId || orgContext.activeOrganizationId;
                
                if (!resolvedOrgId) {
                   const userDocSnap = await db.collection('users').doc(resolvedUserId).get();
                   const userDoc = userDocSnap.exists ? userDocSnap.data() : null;
                   if (userDoc && userDoc.organizationId && userDoc.organizationId !== resolvedUserId) {
                      resolvedOrgId = userDoc.organizationId;
                   } else {
                      resolvedOrgId = db.collection('organizations').doc().id;
                   }
                }
                
                console.log('[STRIPE_WEBHOOK_HEAL] Creating virtual subscription target for org:', resolvedOrgId);
                targetsToProcess.push({
                   ref: db.collection('subscriptions').doc(resolvedOrgId),
                   docData: {},
                   targetUserId: resolvedUserId,
                   targetOrgId: resolvedOrgId
                });
             }
          }

          if (targetsToProcess.length > 0) {
             let processedCount = 0;
             const allCreatedDocs: string[] = [];
             const allUpdatedDocs: string[] = [];

             for (const target of targetsToProcess) {
                 const userId = target.targetUserId;
                 const orgId = target.targetOrgId;

                 const result = await upsertEcosystemSubscription({
                   userId,
                   orgId,
                   subscription: stripeSubObj,
                   eventCreatedTs,
                   event_type: event.type
                 });

                 // Separate, opt-in ledger for NestLocal AI credits. A verified
                 // Stripe invoice.paid event is the ONLY source; no trial/no checkout
                 // confirmation grants paid credits. On error Stripe retries the
                 // entire idempotent webhook and we do not silently lose a cycle.
                 if(event.type==='invoice.paid' &&
                    process.env.NESTLOCAL_PAID_CREDITS_OUTBOX_ENABLED==='true' &&
                    stripeSubObj?.metadata?.app==='nestlocal'){
                    const paidGrant=await stageNestLocalPaidInvoiceGrant({
                       db,invoice:event.data.object as any,
                       organizationId:orgId,stripeSubscription:stripeSubObj,
                    });
                    console.info('[NestAI/Billing] paid invoice outbox', {
                      organizationId:orgId,invoiceId:(event.data.object as any).id,
                      state:paidGrant.state,
                    });
                    // Stripe signature and canonical subscription were checked
                    // above. Re-fetch fresh Stripe objects before any grant.
                    // All commercial flags default OFF; failure propagates a
                    // retryable 5xx while the immutable outbox keeps its state.
                    const invoiceId=String((event.data.object as any).id||'');
                    const settled=await syncNestLocalPaidInvoiceFromWebhook({
                      db,invoiceId,organizationId:orgId,stripe:getStripe(),
                    });
                    console.info('[NestAI/Billing] paid invoice grant reconciliation',{
                      invoiceId,state:settled.state,
                    });
                 }

                 if (result && !result.skipped) {
                   allCreatedDocs.push(...result.createdDocuments);
                   allUpdatedDocs.push(...result.updatedDocuments);
                   processedCount++;
                 }
             }
             
             if (processedCount > 0) {
               console.log(`[STRIPE_WEBHOOK] Batch sync successful via upsertEcosystemSubscription for ${processedCount} targets.`);
               await auditRef.update({ 
                  status: 'success', 
                  targetsFound: processedCount,
                  createdDocuments: allCreatedDocs,
                  updatedDocuments: allUpdatedDocs
               });
             } else {
               await auditRef.update({ status: 'skipped', reason: 'All targets skipped or outdated' });
             }
          } else {
             console.log(`[STRIPE_WEBHOOK] NO target documents found or resolved for sub: ${subscriptionId}`);
             await auditRef.update({ status: 'error', error: 'Subscription document not found and auto-provisioning failed' });
          }
          break;
        }
        default:
          console.log(`[STRIPE_WEBHOOK] Unhandled event type: ${event.type}`);
          await auditRef.update({ status: 'unhandled' });
      }

      res.status(200).json({ received: true });
    } catch (e: any) {
      console.error('[STRIPE_WEBHOOK] Fatal Processing Error:', e);
      await auditRef.set({ status: 'failed', error: e.message, stack: e.stack }, { merge: true });
      res.status(500).send('Error processing webhook');
    }
  });

  // Outras rotas da API usam JSON
  app.use(express.json());

  // --- ENDPOINTS PÚBLICOS DE ORGANIZAÇÃO ---
  app.get('/api/public/organizations/by-slug/:slug', async (req, res) => {
    try {
      if (!db) return res.status(500).json({ error: 'Database not initialized' });
      const slug = req.params.slug;
      if (!slug || slug.trim() === '') return res.status(400).json({ error: 'Slug is required' });

      let qs = await db.collection('organizations').where('slug', '==', slug).limit(1).get();
      let orgDoc: any = qs.empty ? null : qs.docs[0];

      if (!orgDoc) {
         // Check redirects
         const redirectDoc = await db.collection('organizationSlugRedirects').doc(slug).get();
         if (redirectDoc.exists) {
            const redirectData = redirectDoc.data();
            if (redirectData?.organizationId) {
               orgDoc = await db.collection('organizations').doc(redirectData.organizationId).get();
               if (!orgDoc.exists) orgDoc = null;
            }
         }
      }

      if (!orgDoc) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      const data = orgDoc.data();

      return res.json({
        id: orgDoc.id,
        name: data.name,
        slug: data.slug,
        logo: data.logo || null,
        description: data.description || null,
        city: data.city || null,
        state: data.state || null,
        enabledApps: data.enabledApps || [],
        createdAt: data.createdAt ? data.createdAt.toDate() : null
      });
    } catch (err: any) {
      console.error('[API Public Org]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/public/organizations/:orgId/members', async (req, res) => {
    try {
      if (!db) return res.status(500).json({ error: 'Database not initialized' });
      const orgId = req.params.orgId;
      if (!orgId) return res.status(400).json({ error: 'Organization ID is required' });

      const membersMap = new Map<string, any>();

      // 1. Busca da collection nova: organizations/{orgId}/members
      const qs1 = await db.collection('organizations').doc(orgId).collection('members').get();
      qs1.docs.forEach(doc => {
        const m = doc.data();
        membersMap.set(doc.id, {
          uid: m.uid || doc.id,
          displayName: m.displayName || m.name || 'Membro',
          photoURL: m.photoURL || m.avatar || null,
          role: m.role || 'member'
        });
      });

      // 2. Busca da collection legada: organization_members
      const qs2 = await db.collection('organization_members').where('organizationId', '==', orgId).get();
      for (const doc of qs2.docs) {
        const m = doc.data();
        const mUid = m.uid || m.user_id;
        if (mUid && !membersMap.has(mUid)) {
           // We might need to fetch the user's name and photo from the users collection
           const userDoc = await db.collection('users').doc(mUid).get();
           const uData = userDoc.exists ? userDoc.data() : {};
           
           membersMap.set(mUid, {
             uid: mUid,
             displayName: m.displayName || m.name || uData?.displayName || uData?.name || 'Membro',
             photoURL: m.photoURL || m.avatar || uData?.photoURL || uData?.avatar || null,
             role: m.role || 'member'
           });
        }
      }

      return res.json({ members: Array.from(membersMap.values()) });
    } catch (err: any) {
      console.error('[API Public Members]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/admin/users/:userId/role', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      const actorUid = decodedToken.uid;
      
      const targetUserId = req.params.userId;
      const { newRole } = req.body;

      if (!db) return res.status(500).json({ error: 'Database not initialized' });

      const actorDoc = await db.collection('users').doc(actorUid).get();
      if (!actorDoc.exists) return res.status(403).json({ error: 'Forbidden' });
      const actorSystemRole = actorDoc.data()?.systemRole;

      const normalizedRequestedRole = normalizeLegacySystemRole(newRole ?? 'user');
      if (!isAssignableSystemRole(normalizedRequestedRole)) {
        return res.status(400).json({
          error: 'Cargo global inválido.',
          message: 'Use apenas cargos globais canônicos.'
        });
      }

      const targetDoc = await db.collection('users').doc(targetUserId).get();
      if (!targetDoc.exists) {
        return res.status(404).json({ error: 'Not found', message: 'Usuário alvo não encontrado.' });
      }

      const targetSystemRole = targetDoc.data()?.systemRole;
      const targetNewRole = normalizedRequestedRole === 'user' ? null : normalizedRequestedRole;
      const isSelfDemotion = actorUid === targetUserId;

      let activeCeosCount = 0;
      if (isSelfDemotion && actorSystemRole === 'ceo') {
        const ceosSnap = await db.collection('users').where('systemRole', '==', 'ceo').get();
        activeCeosCount = ceosSnap.docs.length;
      }

      const roleDecision = canChangeSystemRole(
        actorSystemRole,
        targetSystemRole,
        normalizedRequestedRole,
        isSelfDemotion,
        activeCeosCount
      );

      if (!roleDecision.allowed) {
        const statusCode = isGlobalPrivilegedRole(actorSystemRole) ? 400 : 403;
        return res.status(statusCode).json({
          error: roleDecision.message || 'Acesso negado.',
          message: roleDecision.message
        });
      }

      await db.collection('users').doc(targetUserId).update({ systemRole: targetNewRole });

      // Audit Log
      await db.collection('audit_logs').add({
        actorUid,
        actorEmail: decodedToken.email,
        actorSystemRole,
        targetUid: targetUserId,
        targetEmail: targetDoc.data()?.email,
        targetPreviousRole: targetSystemRole || 'user',
        targetNewRole: targetNewRole || 'user',
        scope: 'ecosystem',
        action: isSelfDemotion ? 'role.self_downgraded' : 'role.updated',
        source: 'role_management',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true });
    } catch (err: any) {
      console.error('[API Update System Role]', err);
      return res.status(500).json({ error: err.message || 'Internal Server Error' });
    }
  });

  app.put('/api/organizations/:orgId/members/:memberId/profile', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      const actorUid = decodedToken.uid;
      
      const { orgId, memberId } = req.params;
      const { displayName, photoURL, role, appRole } = req.body;
      if (role !== undefined || appRole !== undefined) {
        return res.status(400).json({ success: false, reasonCode: 'ROLE_MUTATION_REQUIRES_CANONICAL_COMMAND' });
      }
      
      if (!db) return res.status(500).json({ error: 'Database not initialized' });

      // Actor global role
      const actorUserDoc = await db.collection('users').doc(actorUid).get();
      const actorSystemRole = actorUserDoc.data()?.systemRole;
      const isGlobalAdmin = canManageTenantMembers(actorSystemRole);

      // Actor local role
      const actorMemberDoc = await db.collection('organizations').doc(orgId).collection('members').doc(actorUid).get();
      const actorMemberRole = actorMemberDoc.exists ? actorMemberDoc.data()?.role : 'member';
      
      const ORG_RANK: Record<string, number> = { guest: 5, member: 10, secretary: 20, leader: 30, admin: 70, owner: 100 };
      const actorRank = ORG_RANK[actorMemberRole || 'member'] || 0;

      if (!isGlobalAdmin && actorRank < 70) {
         return res.status(403).json({ error: 'Você não tem permissão para editar dados dos membros.' });
      }

      // Update Firebase Auth
      const authUpdate: any = {};
      if (displayName !== undefined) authUpdate.displayName = displayName;
      
      let validPhotoURL: string | null = null;
      if (photoURL) {
         try {
            const urlObj = new URL(photoURL);
            if (urlObj.protocol === 'http:' || urlObj.protocol === 'https:') {
               validPhotoURL = photoURL;
            }
         } catch (e) {
            // Not a valid URL, leave as null to avoid FirebaseAuthError
         }
      }
      
      if (photoURL !== undefined) {
         authUpdate.photoURL = validPhotoURL;
      }
      
      if (Object.keys(authUpdate).length > 0) {
         try {
            await admin.auth().updateUser(memberId, authUpdate);
         } catch (authErr) {
            console.warn('[Update Member Profile - Firebase Auth Warning]', authErr);
            // Non-blocking: proceed with updating database even if Firebase Auth update fails (e.g., due to user not existing in auth list or other constraints)
         }
      }

      // Update central users collection
      const userUpdate: any = {
         updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      if (displayName !== undefined) userUpdate.displayName = displayName;
      if (photoURL !== undefined) userUpdate.photoURL = photoURL;
      
      await db.collection('users').doc(memberId).set(userUpdate, { merge: true });

      // Update organization membership subcollection doc
      const memberUpdate: any = {
         updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      if (displayName !== undefined) memberUpdate.displayName = displayName;
      if (photoURL !== undefined) memberUpdate.photoURL = photoURL;
      if (role !== undefined) {
        memberUpdate.role = role;
        memberUpdate.organizationRole = role;
      }
      if (appRole !== undefined) {
        memberUpdate.appRole = appRole;
      }

      await db.collection('organizations').doc(orgId).collection('members').doc(memberId).set(memberUpdate, { merge: true });

      // Update legacy organization_members collection if it exists
      const legacyDocRef = db.collection('organization_members').doc(`${memberId}_${orgId}`);
      const legacyDoc = await legacyDocRef.get();
      if (legacyDoc.exists) {
        await legacyDocRef.set(memberUpdate, { merge: true });
      }

      await db.collection(`organizations/${orgId}/audit_logs`).add({
        action: 'organization.member.profile_updated',
        actorUid,
        actorSystemRole: actorSystemRole || null,
        governanceScope: isGlobalAdmin ? 'ecosystem_global' : 'organization',
        memberId,
        changedFields: [
          ...(displayName !== undefined ? ['displayName'] : []),
          ...(photoURL !== undefined ? ['photoURL'] : [])
        ],
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true });
    } catch (err) {
      console.error('[Update Member Profile Error]', err);
      return res.status(500).json({ error: 'Failed to update member profile' });
    }
  });

  app.post('/api/organizations/:orgId/members/:memberId/role', express.json({ limit: '8kb' }), (req: any, res) => updateOrganizationMemberRole(req, res));

  app.get('/api/admin/organizations', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Token de autenticação ausente.' });
      }
      
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token', message: 'Falha na validação.' });
      }

      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      if (!userRef.exists) return res.status(403).json({ error: 'Forbidden' });
      const userData = userRef.data();
      if (!canEnterAnyOrganization(userData?.systemRole)) {
         return res.status(403).json({ error: 'Acesso restrito' });
      }

      const orgsQuery = await db!.collection('organizations').orderBy('createdAt', 'desc').limit(200).get();
      const organizations = orgsQuery.docs.map(doc => ({
         id: doc.id,
         name: doc.data().name || 'Sem nome',
         slug: doc.data().slug || null,
         ownerUserId: doc.data().ownerUserId || doc.data().ownerUid || doc.data().ownerId || null,
         ownerEmail: doc.data().ownerEmail || null,
         ownerName: doc.data().ownerName || null,
         subscriptionPlan: doc.data().subscriptionPlan || doc.data().plan || 'free',
         subscriptionStatus: doc.data().subscriptionStatus || doc.data().status || 'none',
         createdAt: doc.data().createdAt,
         updatedAt: doc.data().updatedAt,
         apps: doc.data().apps
      }));

      return res.json({ organizations });
    } catch (err) {
      console.error('[API Admin Orgs]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/admin/organizations/cleanup-preview', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      if (!actorSnap.exists) return res.status(403).json({ error: 'Forbidden' });

      const actorData = actorSnap.data() || {};
      if (!isGlobalPrivilegedRole(actorData.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { preview } = await previewEcosystemOrganizationCleanup({ db: db!, auth: admin.auth() });
      return res.json({ success: true, preview });
    } catch (err) {
      console.error('[API Admin Organization Cleanup Preview]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/admin/organizations/cleanup', express.json({ limit: '8kb' }), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      if (!actorSnap.exists) return res.status(403).json({ error: 'Forbidden' });

      const actorData = actorSnap.data() || {};
      if (!isGlobalPrivilegedRole(actorData.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const result = await applyEcosystemOrganizationCleanup({
        db: db!,
        auth: admin.auth(),
        actorUid: decoded.uid,
        actorSystemRole: actorData.systemRole || 'user',
        confirmation: String(req.body?.confirmation || ''),
        organizationIds: req.body?.organizationIds,
        deleteOwnerAccountsForOrgIds: req.body?.deleteOwnerAccountsForOrgIds,
      });

      return res.json({ success: true, result });
    } catch (err: any) {
      if (err?.message === 'CONFIRMATION_REQUIRED') {
        return res.status(400).json({ error: 'Confirmation required' });
      }
      if (err?.message === 'FORBIDDEN_CLEANUP_ROLE') {
        return res.status(403).json({ error: 'Forbidden' });
      }
      if (['INVALID_ORGANIZATION_SELECTION','INVALID_OWNER_ACCOUNT_SELECTION'].includes(err?.message)) {
        return res.status(400).json({ error: 'Seleção inválida. Atualize a análise e selecione organizações elegíveis.' });
      }
      if (err?.message === 'ORGANIZATION_SELECTION_NOT_ELIGIBLE' || String(err?.message || '').startsWith('OWNER_ACCOUNT_')) {
        return res.status(409).json({ error: 'Exclusão bloqueada por vínculo, uso ou faturamento. Se o processamento já tiver começado, consulte o journal de manutenção para verificar cada organização antes de tentar novamente.' });
      }
      console.error('[API Admin Organization Cleanup Apply]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/admin/remarketing-prospects', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      if (!actorSnap.exists) return res.status(403).json({ error: 'Forbidden' });

      const actorData = actorSnap.data() || {};
      if (!isGlobalPrivilegedRole(actorData.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const requestedLimit = Number(req.query.limit || 500);
      const prospects = await listRemarketingProspects({
        db: db!,
        limit: Number.isFinite(requestedLimit) ? requestedLimit : 500,
      });
      return res.json({ success: true, prospects });
    } catch (err) {
      console.error('[API Admin Remarketing Prospects]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/admin/organizations/:orgId/access-session', express.json({ limit: '8kb' }), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      if (!actorSnap.exists) return res.status(403).json({ error: 'Forbidden' });

      const actorData = actorSnap.data() || {};
      if (!canEnterAnyOrganization(actorData.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const orgSnap = await db!.collection('organizations').doc(orgId).get();
      if (!orgSnap.exists) return res.status(404).json({ error: 'Organization not found' });

      const orgData = orgSnap.data() || {};
      if (orgData.status === 'archived' || orgData.archived === true) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      const privilegePolicy = resolveEcosystemPrivilegePolicy(actorData.systemRole);
      const accessMode = privilegePolicy.isEcosystemSupportStaff ? 'support' : 'administrative';

      await db!.collection('organizations').doc(orgId).collection('audit_logs').add({
        action: 'admin_accessed_organization',
        actorUid: decoded.uid,
        actorEmail: decoded.email || actorData.email || null,
        actorSystemRole: actorData.systemRole || 'user',
        targetOrganizationId: orgId,
        organizationId: orgId,
        accessMode,
        source: privilegePolicy.isEcosystemSupportStaff ? 'ecosystem_support' : 'global_admin',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, organizationId: orgId, accessMode });
    } catch (err) {
      console.error('[API Admin Access Session]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  // Diagnósticos e Reparo Central - MillionsNest
  app.post('/api/admin/organizations/:orgId/link-owner', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decoded.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const { selectedOwnerUid, selectedOwnerEmail, selectedOwnerName } = req.body;
      if (!selectedOwnerUid || !selectedOwnerEmail) return res.status(400).json({ error: 'Missing owner details' });

      const batch = db!.batch();
      
      // Update Organization
      const orgRef = db!.collection('organizations').doc(orgId);
      batch.set(orgRef, {
        ownerUserId: selectedOwnerUid,
        ownerEmail: selectedOwnerEmail,
        ownerName: selectedOwnerName || null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        repairedAt: admin.firestore.FieldValue.serverTimestamp(),
        repairedBy: decoded.uid
      }, { merge: true });

      // Add to members subcollection
      const memberRef = orgRef.collection('members').doc(selectedOwnerUid);
      batch.set(memberRef, {
        uid: selectedOwnerUid,
        email: selectedOwnerEmail,
        displayName: selectedOwnerName || null,
        organizationRole: 'owner',
        role: 'owner', // legacy
        status: 'active',
        joinedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        repairedBy: decoded.uid
      }, { merge: true });

      // Update User
      const targetUserRef = db!.collection('users').doc(selectedOwnerUid);
      batch.set(targetUserRef, {
        organizationId: orgId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      // Audit log
      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: 'system.organization.repair.link_owner',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        targetUserId: selectedOwnerUid,
        before: {},
        after: { ownerUserId: selectedOwnerUid, ownerEmail: selectedOwnerEmail },
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();
      return res.json({ success: true });
    } catch (err) {
      console.error('[API Link Owner]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/admin/organizations/:orgId/create-musicscale-structure', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decoded.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const batch = db!.batch();
      
      const orgRef = db!.collection('organizations').doc(orgId);
      
      // Settings
      const settingsRef = orgRef.collection('musicscale').doc('settings');
      batch.set(settingsRef, {
        repairedAt: admin.firestore.FieldValue.serverTimestamp(),
        repairedBy: decoded.uid,
        isSetupComplete: true
      }, { merge: true });

      // Default Role
      const rolesRef = orgRef.collection('musicscale').doc('settings').collection('roles').doc('default_member');
      batch.set(rolesRef, {
        id: 'default_member',
        name: 'Membro',
        permissions: ['musicscale.songs.view', 'musicscale.scales.view'],
        isDefault: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      // Audit log
      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: 'system.organization.repair.create_musicscale_structure',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();
      return res.json({ success: true });
    } catch (err) {
      console.error('[API Create Structure]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/admin/debug-final-check', async (req: any, res) => {
    try {
        if (process.env.MILLIONSNEST_DEBUG_ENDPOINTS_ENABLED !== 'true') {
           return res.status(403).json({ error: 'Debug endpoints disabled' });
        }
        
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
        const token = authHeader.split('Bearer ')[1];
        const decoded = await admin.auth().verifyIdToken(token);
        const db = admin.firestore();
        
        const actorDoc = await db.collection('users').doc(decoded.uid).get();
        if (!actorDoc.exists || !isCanonicalGlobalRole(actorDoc.data()?.systemRole)) {
           return res.status(403).json({ error: 'Forbidden' });
        }

        const email = req.query.email;
        if (!email || typeof email !== 'string') return res.status(400).json({error: "Email is required"});
        
        const p = await db.collection('users').where('email', '==', email).get();
        if(p.empty) return res.json({error: "Not found"});
        const uid = p.docs[0].id;
        const userData = p.docs[0].data();

        const m = await db.collection('organization_members').where('uid', '==', uid).get();
        const legacyMemberships = m.docs.map(d => ({id: d.id, role: d.data().role}));

        const context = await resolveUserOrganizationContext(uid);

        await db.collection('audit_logs').add({
          action: 'system.debug.final_check_accessed',
          actorUid: decoded.uid,
          targetEmail: email,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        return res.json({
           uid,
           systemRole: userData.systemRole,
           legacyMemberships,
           context
        });
    } catch(e: any) {
        return res.status(500).json({error: e.message});
    }
  });


  app.post('/api/admin/users/:uid/create-organization', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decoded.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { uid } = req.params;
      const { organizationName, confirmCreateAdditional } = req.body;
      const targetUserRef = await db!.collection('users').doc(uid).get();
      if (!targetUserRef.exists) return res.status(404).json({ error: 'Usuário não encontrado' });
      const targetUser = targetUserRef.data() || {};
      
      // Validate existing organization context using canonical resolver to prevent duplicates
      const context = await resolveUserOrganizationContext(uid);
      
      // 1. If user has database or membership inconsistencies, force "Resolver Vínculos" route first
      if (context.needsRepair) {
         return res.status(400).json({
            error: 'inconsistency_detected',
            message: 'Inconsistências foram detectadas nos vínculos de organização deste usuário. Por favor, utilize a ferramenta "Resolver vínculos" para alinhar o usuário e suas organizações antes de efetuar qualquer criação.',
            inconsistencies: context.inconsistencies
         });
      }

      // 2. If user already has a valid organization context, block unless they explicitly confirm creating an additional one
      if (context.hasOrganization && !confirmCreateAdditional) {
         const primaryOrgId = context.primaryOrganizationId;
         const primaryOrg = context.organizations.find((o: any) => o.id === primaryOrgId);
         return res.status(400).json({
            error: 'has_organization',
            message: 'Este usuário já possui uma organização ativa e válida no MillionsNest. Para prosseguir com uma organização extra, é necessária uma confirmação explícita de "Criar organização adicional".',
            primaryOrganization: primaryOrg || null,
            requiresExplicitConfirmation: true
         });
      }

      // 3. Create the organization
      const orgRef = db!.collection('organizations').doc();
      const orgId = orgRef.id;
      const batch = db!.batch();

      const finalName = organizationName?.trim() || `Minha Organização (${targetUser.displayName || targetUser.email || 'Usuário'})`;

      batch.set(orgRef, {
        id: orgId,
        name: finalName,
        slug: `org-${orgId.substring(0, 8)}`,
        ownerUid: uid,
        ownerId: uid, // legacy compatibility
        ownerUserId: uid, // legacy compatibility
        ownerEmail: targetUser.email || null,
        ownerName: targetUser.displayName || null,
        plan: 'starter',
        subscriptionPlan: 'starter',
        status: 'active',
        subscriptionStatus: 'inactive', // Changed to inactive
        enabledApps: ['musicscale'],
        apps: { musicscale: { access: false, status: 'inactive', plan: 'starter', roles: ['owner'] } }, // Changed to inactive
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // 4. Assign Membership (canonical subcollection)
      const memberRef = orgRef.collection('members').doc(uid);
      const memberData = {
        uid: uid,
        email: targetUser.email || null,
        displayName: targetUser.displayName || null,
        organizationRole: 'owner',
        role: 'owner',
        status: 'active',
        joinedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      batch.set(memberRef, memberData);

      // 5. Assign Membership (legacy organization_members collection compatibility)
      const legacyMemberRef = db!.collection('organization_members').doc(`${uid}_${orgId}`);
      batch.set(legacyMemberRef, {
        uid: uid,
        organizationId: orgId,
        role: 'owner',
        permissionsVersion: CURRENT_PERMISSIONS_VERSION,
        permissions: getDefaultPermissions('owner'),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // 6. Update User credentials and organizational tracking list
      const userUpdates: any = {
        organizations: admin.firestore.FieldValue.arrayUnion(orgId),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      const isAdditional = context.hasOrganization === true;
      if (!isAdditional) {
        // If it's their very first organization, define the defaults
        userUpdates.organizationId = orgId;
        userUpdates.activeOrganizationId = orgId;
        userUpdates.primaryOrganizationId = orgId;
      }
      batch.update(db!.collection('users').doc(uid), userUpdates);

      // 7. Initialize minimal contracted application structure (MusicScale)
      const settingsRef = orgRef.collection('musicscale').doc('settings');
      batch.set(settingsRef, {
        isSetupComplete: true,
        repairedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // 8. Log administrative action details in server-authoritative audit logs
      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: isAdditional ? 'system.user.repair.create_additional_organization' : 'system.user.repair.create_organization',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: userData?.systemRole,
        targetUserId: uid,
        createdOrganizationId: orgId,
        isAdditionalOrganization: isAdditional,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();

      return res.json({ success: true, organizationId: orgId, isAdditional });
    } catch (err) {
      console.error('[API Create Org for User]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/admin/organizations/:orgId/normalize-plan', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decoded.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const orgRef = db!.collection('organizations').doc(orgId);
      const orgData = (await orgRef.get()).data() || {};
      
      // Look for a subscription to grab the proper priceId if possible
      const subRef = await db!.collection('subscriptions').doc(orgId).get();
      const sub = subRef.exists ? subRef.data() : null;
      const priceId = sub?.stripePriceId || orgData.stripePriceId || Object.keys(MUSIC_SCALE_PLANS).find(k => MUSIC_SCALE_PLANS[k].name === orgData.plan);

      const targetPlan = priceIdToMusicScalePlan(priceId);

      const updateData: any = {};
      
      updateData.subscriptionPlan = targetPlan;
      updateData.billingInterval = Object.keys(MUSIC_SCALE_PLANS).find(k => k === priceId)?.includes('yearly') ? 'yearly' : 'monthly';
      if (orgData.plan === 'MONTHLY' || orgData.plan === 'YEARLY') {
         updateData.plan = admin.firestore.FieldValue.delete();
      }

      await orgRef.update({
        ...updateData,
        repairedAt: admin.firestore.FieldValue.serverTimestamp(),
        repairedBy: decoded.uid
      });

      // Audit log
      const auditRef = db!.collection('audit_logs').doc();
      await auditRef.set({
        action: 'system.organization.repair.normalize_plan',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        before: { plan: orgData.plan || null, subscriptionPlan: orgData.subscriptionPlan || null },
        after: { subscriptionPlan: targetPlan, billingInterval: updateData.billingInterval },
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, plan: targetPlan });
    } catch (err) {
      console.error('[API Normalize Plan]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

async function repairUserIdentity(uid: string, fallback?: {
  email?: string;
  displayName?: string;
  photoURL?: string | null;
  source?: string;
}) {
  const db = getDb();
  if (!db) return;
  
  let authUser: admin.auth.UserRecord | null = null;
  try {
    authUser = await admin.auth().getUser(uid);
  } catch(e) {
    //
  }

  const userRef = db.collection('users').doc(uid);
  const userDoc = await userRef.get();
  
  let currentData = userDoc.exists ? userDoc.data()! : {};
  let changed = false;
  let updates: any = {};

  const targetEmail = authUser?.email || fallback?.email || currentData.email;
  const targetDisplayName = authUser?.displayName || fallback?.displayName || currentData.displayName || currentData.name || (targetEmail ? targetEmail.split('@')[0] : `Sem nome`);
  const targetPhoto = authUser?.photoURL || fallback?.photoURL || currentData.photoURL;

  if (targetEmail && currentData.email !== targetEmail) {
    updates.email = targetEmail;
    changed = true;
  }
  
  if (targetDisplayName && currentData.displayName !== targetDisplayName && currentData.displayName !== `Sem nome`) {
     if (!currentData.displayName || currentData.displayName === 'Sem nome' || currentData.displayName === 'Usuário') {
         updates.displayName = targetDisplayName;
         changed = true;
     }
  } else if (!currentData.displayName || currentData.displayName === 'Sem nome') {
     updates.displayName = targetDisplayName;
     changed = true;
  }

  if (targetPhoto && currentData.photoURL !== targetPhoto) {
    updates.photoURL = targetPhoto;
    changed = true;
  }

  if (!userDoc.exists) {
    updates.createdAt = admin.firestore.FieldValue.serverTimestamp();
    updates.systemRole = 'user';
    changed = true;
  }

  if (changed) {
    updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
    await userRef.set(updates, { merge: true });
    
    // Auto-update in memberships
    if (updates.email || updates.displayName) {
       try {
          const orgsContext = await resolveUserOrganizationContext(uid);
          for (const org of orgsContext.organizations) {
             const mRef = db.collection('organizations').doc(org.id).collection('members').doc(uid);
             const mDoc = await mRef.get();
             if (mDoc.exists) {
                const dupDates: any = {};
                if (updates.email) dupDates.email = updates.email;
                if (updates.displayName) dupDates.displayName = updates.displayName;
                dupDates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
                await mRef.update(dupDates);
             }
          }
       } catch(e) {
          console.error('[REPAIR_USER_MEMBERSHIPS_ERROR]', e);
       }
    }
  }
}

async function autoRepairSingleOrganizationUser(uid: string) {
    const db = getDb();
    if (!db) return;
    const context = await resolveUserOrganizationContext(uid);
    if (context.organizations.length === 1 && context.hasOrganization) {
        const orgId = context.organizations[0].id;
        const userRef = db.collection('users').doc(uid);
        const userDoc = await userRef.get();
        if (userDoc.exists) {
           const userData = userDoc.data()!;
           const updates: any = {};
           if (userData.primaryOrganizationId !== orgId) updates.primaryOrganizationId = orgId;
           if (userData.activeOrganizationId !== orgId) updates.activeOrganizationId = orgId;
           if (userData.organizationId !== orgId) updates.organizationId = orgId; // update legacy
           if (Object.keys(updates).length > 0) {
              updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
              await userRef.update(updates);
           }
        }
    }
}

  // CANONICAL RESOLVER - MillionsNest Ecosystem Organization Context
  async function resolveUserOrganizationContext(uid: string) {
    if (!uid) {
      return {
        activeOrganizationId: null,
        primaryOrganizationId: null,
        organizations: [],
        ownedOrganizations: [],
        memberships: [],
        hasOrganization: false,
        needsRepair: false,
        inconsistencies: []
      };
    }

    const userDoc = await db!.collection('users').doc(uid).get();
    const userData = userDoc.exists ? userDoc.data() : null;

    // 1. Fetch organizations where fluid user uid is marked as owner/creator
    const ownedQuery1 = await db!.collection('organizations').where('ownerUserId', '==', uid).get();
    const ownedQuery2 = await db!.collection('organizations').where('ownerUid', '==', uid).get();
    const ownedQuery3 = await db!.collection('organizations').where('ownerId', '==', uid).get();

    const potentialOrgIds = new Set<string>();

    if (userData) {
      if (userData.activeOrganizationId) potentialOrgIds.add(userData.activeOrganizationId);
      if (userData.primaryOrganizationId) potentialOrgIds.add(userData.primaryOrganizationId);
      if (userData.organizationId) potentialOrgIds.add(userData.organizationId);

      if (Array.isArray(userData.organizations)) {
        userData.organizations.forEach((id: any) => { if (typeof id === 'string') potentialOrgIds.add(id); });
      }
      if (Array.isArray(userData.organizationIds)) {
        userData.organizationIds.forEach((id: any) => { if (typeof id === 'string') potentialOrgIds.add(id); });
      }
      if (Array.isArray(userData.memberships)) {
        userData.memberships.forEach((m: any) => {
          if (typeof m === 'string') potentialOrgIds.add(m);
          else if (m && typeof m === 'object' && typeof m.organizationId === 'string') potentialOrgIds.add(m.organizationId);
        });
      }
    }

    // Include any legacy organization_members links the user has.
    // Keep the source data so a valid legacy membership can be migrated safely
    // to the canonical organizations/{orgId}/members/{uid} document.
    const legacyMembershipCandidates = new Map<string, {
      organizationId: string;
      sourcePath: string;
      status?: string;
      role?: string;
      organizationRole?: string;
      createdAtMs?: number;
    }>();
    try {
      const [legacyByUid, legacyByUserId] = await Promise.all([
        db!.collection('organization_members').where('uid', '==', uid).get(),
        db!.collection('organization_members').where('user_id', '==', uid).get()
      ]);

      [...legacyByUid.docs, ...legacyByUserId.docs].forEach(document => {
        const data = document.data() || {};
        const organizationId = data.organizationId;
        if (!organizationId || typeof organizationId !== 'string') return;

        potentialOrgIds.add(organizationId);

        const createdAtMs =
          typeof data.createdAt?.toMillis === 'function'
            ? data.createdAt.toMillis()
            : typeof data.createdAt?.seconds === 'number'
              ? data.createdAt.seconds * 1000
              : undefined;

        legacyMembershipCandidates.set(document.ref.path, {
          organizationId,
          sourcePath: document.ref.path,
          status: data.status,
          role: data.role,
          organizationRole: data.organizationRole,
          createdAtMs
        });
      });
    } catch (legErr) {
      console.warn('[resolveUserOrganizationContext] Legacy members lookup bypassed:', legErr);
    }

    ownedQuery1.docs.forEach(doc => potentialOrgIds.add(doc.id));
    ownedQuery2.docs.forEach(doc => potentialOrgIds.add(doc.id));
    ownedQuery3.docs.forEach(doc => potentialOrgIds.add(doc.id));

    const organizationsMap: { [id: string]: any } = {};
    const membershipsMap: { [id: string]: any } = {};

    const orgIdsList = Array.from(potentialOrgIds);
    if (orgIdsList.length > 0) {
      const orgChunks = [];
      for (let i = 0; i < orgIdsList.length; i += 10) {
        orgChunks.push(orgIdsList.slice(i, i + 10));
      }

      for (const chunk of orgChunks) {
        const qs = await db!.collection('organizations').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get();
        qs.docs.forEach(doc => {
          organizationsMap[doc.id] = { id: doc.id, ...doc.data() };
        });
      }
    }

    // Concurrent membership lookup directly on resolved potential organizations subcollections
    if (Object.keys(organizationsMap).length > 0) {
      const lookupPromises = Object.keys(organizationsMap).map(async (orgId) => {
        try {
          const mDoc = await db!.collection('organizations').doc(orgId).collection('members').doc(uid).get();
          if (mDoc.exists) {
            membershipsMap[orgId] = { id: uid, ...mDoc.data() };
          }
        } catch (mErr) {
          console.warn(`[resolveUserOrganizationContext] Standalone member lookup failed for org ${orgId}:`, mErr);
        }
      });
      await Promise.all(lookupPromises);
    }

    const finalOrganizations: any[] = [];
    const ownedOrganizations: any[] = [];
    let inconsistencies: string[] = [];
    let needsRepair = false;

    // Safe legacy-member repair. This never invents membership: it only promotes
    // an already-existing, internally consistent, active legacy membership into
    // the canonical member document used by the access resolver.
    const legacyResolution = resolveLegacyMembershipCandidates(
      Array.from(legacyMembershipCandidates.values())
    );

    if (!legacyResolution.ok) {
      needsRepair = true;
      inconsistencies.push('Existem vínculos antigos conflitantes que precisam de revisão administrativa.');
    } else {
      for (const legacyMembership of legacyResolution.memberships) {
        const orgId = legacyMembership.organizationId;
        const org = organizationsMap[orgId];
        if (!org || membershipsMap[orgId]) continue;

        const orgIsActive =
          org.status !== 'archived' &&
          org.status !== 'inactive' &&
          org.status !== 'suspended' &&
          org.status !== 'disabled' &&
          org.disabled !== true;
        if (!orgIsActive) continue;

        try {
          const role = legacyMembership.sanitizedRole;
          const canonicalRef = db!.collection('organizations').doc(orgId).collection('members').doc(uid);
          const auditRef = db!.collection('organizations').doc(orgId).collection('audit_logs').doc();
          const joinedAt = legacyMembership.createdAtMs
            ? admin.firestore.Timestamp.fromMillis(legacyMembership.createdAtMs)
            : admin.firestore.FieldValue.serverTimestamp();

          const patch = {
            uid,
            organizationId: orgId,
            role,
            organizationRole: role,
            status: 'active',
            permissions: getDefaultPermissions(role),
            permissionsVersion: CURRENT_PERMISSIONS_VERSION,
            joinedAt,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          };

          const batch = db!.batch();
          batch.set(canonicalRef, patch, { merge: true });
          batch.set(auditRef, {
            action: 'tenant.context.legacy_membership_repaired',
            actorUid: uid,
            organizationId: orgId,
            membershipRole: role,
            legacySourcePath: legacyMembership.sourcePath,
            timestamp: admin.firestore.FieldValue.serverTimestamp()
          });
          await batch.commit();

          membershipsMap[orgId] = {
            id: uid,
            ...patch
          };

          console.log('[AUTO-HEAL] Restored canonical legacy membership.', {
            organizationId: orgId,
            role,
            maskedUid: `${uid.substring(0, 3)}...`
          });
        } catch (repairError) {
          needsRepair = true;
          inconsistencies.push(`Não foi possível restaurar um vínculo antigo da organização ${org.name || 'Sem nome'} (${orgId}).`);
          console.error('[AUTO-HEAL LEGACY MEMBERSHIP ERROR]', repairError);
        }
      }
    }

    // Safe legacy-owner repair: older tenants may still have authoritative owner
    // metadata on the organization but no canonical members/{uid} document.
    // Restore only that owner's own membership; never infer ownership from UID/orgId.
    for (const orgId of Object.keys(organizationsMap)) {
      const org = organizationsMap[orgId];
      const ownerMatches =
        org.ownerUserId === uid ||
        org.ownerUid === uid ||
        org.ownerId === uid ||
        org.owner_user_id === uid;
      const orgIsActive =
        org.status !== 'archived' &&
        org.status !== 'inactive' &&
        org.status !== 'suspended' &&
        org.status !== 'disabled' &&
        org.disabled !== true;

      if (ownerMatches && orgIsActive && !membershipsMap[orgId]) {
        const memberPatch = {
          uid,
          organizationId: orgId,
          role: 'owner',
          organizationRole: 'owner',
          status: 'active',
          permissions: getDefaultPermissions('owner'),
          permissionsVersion: CURRENT_PERMISSIONS_VERSION,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        try {
          const canonicalRef = db!.collection('organizations').doc(orgId).collection('members').doc(uid);
          const legacyRef = db!.collection('organization_members').doc(`${uid}_${orgId}`);
          const auditRef = db!.collection('organizations').doc(orgId).collection('audit_logs').doc();
          const batch = db!.batch();

          batch.set(canonicalRef, {
            ...memberPatch,
            joinedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          batch.set(legacyRef, memberPatch, { merge: true });
          batch.set(auditRef, {
            action: 'tenant.context.owner_membership_repaired',
            actorUid: uid,
            organizationId: orgId,
            timestamp: admin.firestore.FieldValue.serverTimestamp()
          });
          await batch.commit();

          membershipsMap[orgId] = {
            id: uid,
            uid,
            organizationId: orgId,
            role: 'owner',
            organizationRole: 'owner',
            status: 'active',
            permissions: getDefaultPermissions('owner'),
            permissionsVersion: CURRENT_PERMISSIONS_VERSION
          };
          console.log('[AUTO-HEAL] Restored canonical owner membership.', {
            organizationId: orgId,
            maskedUid: `${uid.substring(0, 3)}...`
          });
        } catch (repairError) {
          needsRepair = true;
          inconsistencies.push(`Não foi possível restaurar o vínculo de dono da organização ${org.name || 'Sem nome'} (${orgId}).`);
          console.error('[AUTO-HEAL OWNER MEMBERSHIP ERROR]', repairError);
        }
      }
    }

    for (const orgId of Object.keys(organizationsMap)) {
      const org = organizationsMap[orgId];
      if (!membershipsMap[orgId]) {
        const isOwner = org.ownerUserId === uid || org.ownerUid === uid || org.ownerId === uid;
        if (isOwner) {
          needsRepair = true;
          inconsistencies.push(`Usuário é dono da organização ${org.name || 'Sem nome'} (${orgId}) mas não possui documento de membro.`);
        }
      }
    }

    for (const orgId of Object.keys(organizationsMap)) {
      const org = organizationsMap[orgId];
      const membership = membershipsMap[orgId];
      const isOwner = org.ownerUserId === uid || org.ownerUid === uid || org.ownerId === uid || membership?.role === 'owner' || membership?.organizationRole === 'owner';

      const orgItem = {
        id: orgId,
        name: org.name || 'Sem nome',
        slug: org.slug || null,
        ownerUserId: org.ownerUserId || org.ownerUid || org.ownerId || null,
        ownerEmail: org.ownerEmail || null,
        ownerName: org.ownerName || null,
        subscriptionPlan: org.subscriptionPlan || org.plan || 'free',
        subscriptionStatus: org.subscriptionStatus || org.status || 'none',
        createdAt: org.createdAt,
        updatedAt: org.updatedAt,
        apps: org.apps,
        userRole: membership?.role || membership?.organizationRole || (isOwner ? 'owner' : null),
        status: org.status || 'active',
        membership: membership || null
      };

      finalOrganizations.push(orgItem);
      if (isOwner) {
        ownedOrganizations.push(orgItem);
      }
    }

    const activeOrgsList = finalOrganizations.filter(o => o.status !== 'archived');

    finalOrganizations.sort((a, b) => {
      const roleWeight = (r: string | null) => r === 'owner' ? 3 : r === 'admin' ? 2 : r === 'member' ? 1 : 0;
      const diff = roleWeight(b.userRole) - roleWeight(a.userRole);
      if (diff !== 0) return diff;
      const tA = a.createdAt?.seconds || 0;
      const tB = b.createdAt?.seconds || 0;
      return tB - tA;
    });

    let activeOrganizationId: string | null = null;
    let primaryOrganizationId: string | null = null;

    let uidUsedAsOrganizationIdSuspected = false;
    if (organizationsMap[uid] && organizationsMap[uid].status !== 'archived' && !organizationsMap[uid].archived) {
      uidUsedAsOrganizationIdSuspected = true;
      inconsistencies.push('SUSPEITA: Organização com ID igual ao UID do usuário identificada.');
    }

    if (userData) {
      // Prioridade 1: activeOrganizationId, se existir e não arquivada
      if (userData.activeOrganizationId && organizationsMap[userData.activeOrganizationId] && organizationsMap[userData.activeOrganizationId].status !== 'archived') {
        activeOrganizationId = userData.activeOrganizationId;
      }
      
      // Prioridade 2: primaryOrganizationId, se existir e não arquivada
      if (userData.primaryOrganizationId && organizationsMap[userData.primaryOrganizationId] && organizationsMap[userData.primaryOrganizationId].status !== 'archived') {
        primaryOrganizationId = userData.primaryOrganizationId;
      }

      // Se a ativa não é válida mas a primária é, fallback para a primária
      if (!activeOrganizationId && primaryOrganizationId) {
        activeOrganizationId = primaryOrganizationId;
      }

      // Fallback legado apenas se não houver ativo/primário ainda
      if (!activeOrganizationId && !primaryOrganizationId && userData.organizationId && organizationsMap[userData.organizationId] && organizationsMap[userData.organizationId].status !== 'archived') {
        activeOrganizationId = userData.organizationId;
        primaryOrganizationId = userData.organizationId;
        needsRepair = true;
        inconsistencies.push('Usando organizationId legado como fallback.');
      }
    }

    if (activeOrgsList.length > 0) {
      if (!primaryOrganizationId) {
        // Fallbacks se usuário tem organizações mas não tem primária definida
        const ownerOrg = activeOrgsList.find(o => o.userRole === 'owner');
        const memberOrg = activeOrgsList.find(o => o.membership != null);
        
        primaryOrganizationId = (ownerOrg || memberOrg || activeOrgsList[0]).id;
        activeOrganizationId = primaryOrganizationId;
        needsRepair = true;
        if (!uidUsedAsOrganizationIdSuspected) {
           inconsistencies.push('Vínculo primário canonical ausente. Fallback provisório assumido base nas organizações ativas.');
        }
      }
    } else {
      // Nenhuma organização ativa/acessível -> contexto vazio e pedir reparo
      primaryOrganizationId = null;
      activeOrganizationId = null;
    }

    if (userData) {
      if (activeOrganizationId && userData.organizationId !== activeOrganizationId) {
        needsRepair = true;
        inconsistencies.push('userData.organizationId legado está desalinhado.');
      }
      if (activeOrganizationId && !userData.activeOrganizationId) {
        needsRepair = true;
      }
      if (primaryOrganizationId && !userData.primaryOrganizationId) {
        needsRepair = true;
      }
    }

    const hasOrganization = activeOrganizationId !== null;

    let currentOrganizationId = activeOrganizationId;
    let currentOrganization = null;
    let roleInCurrentOrganization = null;
    if (currentOrganizationId) {
       currentOrganization = finalOrganizations.find(o => o.id === currentOrganizationId) || null;
       roleInCurrentOrganization = currentOrganization?.userRole || null;
    }

    // AUTO-HEAL: If exactly one active organization exists and primary/active is missing or need repair
    let canAutoRepair = false;
    let autoRepaired = false;
    if (finalOrganizations.length === 1 && !uidUsedAsOrganizationIdSuspected && hasOrganization) {
       canAutoRepair = true;
       // We can trigger background fix
       const fixedOrgId = finalOrganizations[0].id;
       const userDocRef = db.collection('users').doc(uid);
       if (needsRepair && userData) {
          try {
             const updates: any = {};
             if (userData.primaryOrganizationId !== fixedOrgId) updates.primaryOrganizationId = fixedOrgId;
             if (userData.activeOrganizationId !== fixedOrgId) updates.activeOrganizationId = fixedOrgId;
             if (userData.organizationId !== fixedOrgId) updates.organizationId = fixedOrgId;
             
             if (Object.keys(updates).length > 0) {
                 await userDocRef.update({ ...updates, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
                 console.log(`[AUTO-HEAL] Fixed single organization context for user ${uid}.`);
                 
                 // Update local state to reflect fix immediately
                 primaryOrganizationId = fixedOrgId;
                 activeOrganizationId = fixedOrgId;
                 
                 // Re-check inconsistencies
                 inconsistencies = inconsistencies.filter(i => !i.includes('primário canonical ausente'));
                 inconsistencies = inconsistencies.filter(i => !i.includes('desalinhado'));
                 needsRepair = inconsistencies.length > 0;
                 autoRepaired = true;
             }
          } catch(e) {
             console.error('[AUTO-HEAL ERROR]', e);
          }
       }
    }

    return {
      uid,
      activeOrganizationId,
      primaryOrganizationId,
      currentOrganizationId,
      currentOrganization,
      organizations: activeOrgsList,
      ownedOrganizations: ownedOrganizations.filter((o: any) => o.status !== 'archived' && o.archived !== true),
      memberships: Object.values(membershipsMap),
      roleInCurrentOrganization,
      hasOrganization,
      hasMultipleOrganizations: activeOrgsList.length > 1,
      needsRepair,
      inconsistencies,
      uidUsedAsOrganizationIdSuspected,
      rawContext: {
         primaryOrganizationId: userData?.primaryOrganizationId || null,
         activeOrganizationId: userData?.activeOrganizationId || null,
         legacyOrganizationId: userData?.organizationId || null
      }
    };
  }

  // 1. Get detailed user diagnostics
  app.get('/api/admin/users/:uid/diagnostics', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);

      const userSnap = await db!.collection('users').doc(decoded.uid).get();
      const userDataCheck = userSnap.data();
      if (!isGlobalPrivilegedRole(userDataCheck?.systemRole || '')) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { uid } = req.params;
      
      // Auto-heal operations BEFORE context resolution
      await repairUserIdentity(uid);
      await autoRepairSingleOrganizationUser(uid);

      const context = await resolveUserOrganizationContext(uid);
      const userSnapResolved = await db!.collection('users').doc(uid).get();
      const userData = userSnapResolved.data() || {};

      const enhancedOrgs = await Promise.all(context.organizations.map(async (org: any) => {
        const songsCountSnap = await db!.collection('songs').where('organizationId', '==', org.id).get();
        const scalesCountSnap = await db!.collection('scales').where('organizationId', '==', org.id).get();
        const membersCountSnap = await db!.collection('organizations').doc(org.id).collection('members').get();
        const invitesCountSnap = await db!.collection('organizations').doc(org.id).collection('invites').get();

        return {
          ...org,
          songsCount: songsCountSnap.size,
          scalesCount: scalesCountSnap.size,
          membersCount: membersCountSnap.size,
          invitesCount: invitesCountSnap.size
        };
      }));

      // Fetch Audit Logs for this user
      const auditLogsSnap = await db!.collection('audit_logs').where('targetUserUid', '==', uid).orderBy('timestamp', 'desc').limit(20).get();
      const auditLogs = auditLogsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Fetch Pending Invites via collectionGroup
      let pendingInvites: any[] = [];
      if (userData.email) {
        const invitesSnap = await db!.collectionGroup('invites').where('email', '==', userData.email).where('status', '==', 'pending').get();
        pendingInvites = invitesSnap.docs.map(doc => {
           // We can get organizationId from document reference path: organizations/{orgId}/invites/{inviteId}
           const orgId = doc.ref.parent.parent?.id;
           return { id: doc.id, organizationId: orgId, ...doc.data() };
        });
      }

      return res.json({
        ...context,
        user: { ...userData, uid },
        organizations: enhancedOrgs,
        auditLogs,
        pendingInvites
      });
    } catch (e: any) {
      console.error('[API User Diagnostics]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  // 2. Define primary organization
  app.post('/api/admin/users/:uid/set-primary-organization', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);

      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      const actorData = actorSnap.data();
      if (!isGlobalPrivilegedRole(actorData?.systemRole || '')) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { uid } = req.params;
      const { organizationId } = req.body;
      if (!organizationId) return res.status(400).json({ error: 'organizationId is required' });

      const targetUserRef = db!.collection('users').doc(uid);
      const targetUserSnap = await targetUserRef.get();
      if (!targetUserSnap.exists) return res.status(404).json({ error: 'User not found' });
      const targetUser = targetUserSnap.data() || {};

      const orgRef = db!.collection('organizations').doc(organizationId);
      const orgSnap = await orgRef.get();
      if (!orgSnap.exists) return res.status(404).json({ error: 'Organization not found' });
      const orgData = orgSnap.data() || {};

      const beforeUser = {
        organizationId: targetUser.organizationId || null,
        activeOrganizationId: targetUser.activeOrganizationId || null,
        primaryOrganizationId: targetUser.primaryOrganizationId || null
      };

      const beforeOrg = {
        ownerUserId: orgData.ownerUserId || null,
        ownerEmail: orgData.ownerEmail || null,
        ownerName: orgData.ownerName || null
      };

      const batch = db!.batch();

      batch.update(targetUserRef, {
        organizationId: organizationId,
        activeOrganizationId: organizationId,
        primaryOrganizationId: organizationId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      const orgUpdate: any = {
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      let isOwner = false;
      if (orgData.ownerUid === uid || orgData.ownerUserId === uid || orgData.ownerId === uid) {
         isOwner = true;
      } else if (!orgData.ownerUid && !orgData.ownerUserId && !orgData.ownerId) {
        orgUpdate.ownerUserId = uid;
        orgUpdate.ownerUid = uid;
        orgUpdate.ownerId = uid;
        orgUpdate.ownerEmail = targetUser.email || null;
        orgUpdate.ownerName = targetUser.displayName || null;
        isOwner = true;
      }
      
      if (Object.keys(orgUpdate).length > 1) {
         batch.set(orgRef, orgUpdate, { merge: true });
      }

      const memberRef = orgRef.collection('members').doc(uid);
      batch.set(memberRef, {
        uid: uid,
        email: targetUser.email || null,
        displayName: targetUser.displayName || null,
        organizationRole: isOwner ? 'owner' : 'member',
        role: isOwner ? 'owner' : 'member',
        status: 'active',
        joinedAt: orgData.createdAt || admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      const legacyMemberRef = db!.collection('organization_members').doc(`${uid}_${organizationId}`);
      batch.set(legacyMemberRef, {
        uid: uid,
        role: isOwner ? 'owner' : 'member',
        status: 'active'
      }, { merge: true });

      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: 'system.user.set_primary_organization',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: actorData?.systemRole,
        targetUserId: uid,
        organizationId: organizationId,
        before: { user: beforeUser, org: beforeOrg },
        after: {
          user: {
            organizationId,
            activeOrganizationId: organizationId,
            primaryOrganizationId: organizationId
          },
          org: {
            ownerUserId: uid,
            ownerEmail: targetUser.email || null,
            ownerName: targetUser.displayName || null
          }
        },
        source: "millionsnest_ecosystem_console",
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();

      return res.json({ success: true, activeOrganizationId: organizationId });
    } catch (e: any) {
      console.error('[API Set Primary Org]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  app.post('/api/admin/ecosystem/backfill-users', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      const actorRole = actorDoc.data()?.systemRole;
      if (!isCanonicalGlobalRole(actorRole)) {
        return res.status(403).json({ error: 'Forbidden. Required ceo/global_admin' });
      }

      console.log('[BACKFILL START] Triggered by', decoded.uid);
      const results = {
         totalChecked: 0,
         missingEmailInAuth: 0,
         identitiesRepaired: 0,
         contextsPersisted: 0,
         legacyRemoved: 0,
         membershipsRepaired: 0,
         needsOrgIdMigration: 0,
         errors: [] as string[]
      };

      const usersSnap = await db!.collection('users').get();
      results.totalChecked = usersSnap.size;

      for (const uDoc of usersSnap.docs) {
         try {
            const uid = uDoc.id;
            let userData = uDoc.data();
            
            // 1. Identity
            let authUser = await admin.auth().getUser(uid).catch(() => null);
            if (!authUser || !authUser.email) {
                results.missingEmailInAuth++;
            }
            if (authUser && (!userData.email || !userData.displayName || userData.displayName === 'Sem nome')) {
                await repairUserIdentity(uid);
                results.identitiesRepaired++;
                userData = (await db!.collection('users').doc(uid).get()).data() || userData;
            }

            // Resolve context to find repairs needed
            const context = await resolveUserOrganizationContext(uid);
            
            // Org ID = UID check
            if (context.uidUsedAsOrganizationIdSuspected) {
               results.needsOrgIdMigration++;
            }

            if (context.hasOrganization && context.organizations.length === 1) {
               const orgId = context.organizations[0].id;
               
               // Persist primary
               if (userData.primaryOrganizationId !== orgId) {
                   await db!.collection('users').doc(uid).update({ primaryOrganizationId: orgId, activeOrganizationId: orgId, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
                   results.contextsPersisted++;
               }

               // Remove Legacy field
               if (userData.organizationId === orgId) {
                   await db!.collection('users').doc(uid).update({ organizationId: admin.firestore.FieldValue.delete() });
                   results.legacyRemoved++;
               }

               // Repair Membership
               const memberRef = db!.collection('organizations').doc(orgId).collection('members').doc(uid);
               const memberDoc = await memberRef.get();
               if (!memberDoc.exists || !memberDoc.data()?.email || !memberDoc.data()?.displayName || memberDoc.data()?.displayName === 'Sem nome') {
                   await memberRef.set({
                       uid,
                       email: authUser?.email || userData.email || null,
                       displayName: authUser?.displayName || userData.displayName || 'Usuário Sem Nome',
                       role: "owner",
                       organizationRole: "owner",
                       status: "active",
                       joinedAt: admin.firestore.FieldValue.serverTimestamp(),
                       updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                       permissions: getDefaultPermissions("owner"),
                       permissionsVersion: CURRENT_PERMISSIONS_VERSION
                   }, { merge: true });
                   results.membershipsRepaired++;
               }
            }
         } catch(e: any) {
            results.errors.push(`UID ${uDoc.id}: ${e.message}`);
         }
      }

      console.log('[BACKFILL END]', results);
      return res.json({ success: true, results });
    } catch (e: any) {
      console.error('[API Ecosystem Backfill]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  app.post('/api/admin/users/:uid/repair-identity', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const { uid } = req.params;
      
      const authUser = await admin.auth().getUser(uid).catch(() => null);
      if (!authUser) return res.status(404).json({ error: 'User not found in Auth' });

      const userRef = db!.collection('users').doc(uid);
      const userDocBefore = await userRef.get();
      const beforeData = userDocBefore.data() || {};

      const email = authUser.email || beforeData.email;
      const displayName = authUser.displayName || beforeData.displayName || beforeData.name || (email ? email.split('@')[0] : 'Usuário Sem Nome');
      const photoURL = authUser.photoURL || beforeData.photoURL || null;

      await userRef.set({
        email,
        displayName,
        name: displayName,
        photoURL,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        identityRepairedAt: admin.firestore.FieldValue.serverTimestamp(),
        identityRepairSource: "firebase_auth_admin"
      }, { merge: true });

      // Update memberships explicitly via resolved orgs (no collectionGroup index needed)
      const context = await resolveUserOrganizationContext(uid);
      for (const org of context.organizations) {
          const mRef = db!.collection('organizations').doc(org.id).collection('members').doc(uid);
          await mRef.set({ email, displayName, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      }

      const userDocAfter = await userRef.get();
      const afterData = userDocAfter.data() || {};

      const didChange = beforeData.email !== afterData.email || beforeData.displayName !== afterData.displayName;

      return res.json({ success: true, changed: didChange, steps: { identity: { success: true, changed: didChange, before: beforeData, after: afterData } } });
    } catch(e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/admin/users/:uid/persist-primary-organization', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const { uid } = req.params;
      const { organizationId } = req.body;
      if (!organizationId) return res.status(400).json({ error: 'organizationId required'});

      const userRef = db!.collection('users').doc(uid);
      const userDocBefore = await userRef.get();
      const beforePrimary = userDocBefore.data()?.primaryOrganizationId;

      await userRef.set({
        primaryOrganizationId: organizationId,
        activeOrganizationId: organizationId,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        primaryOrganizationRepairedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      const userDocAfter = await userRef.get();
      const afterPrimary = userDocAfter.data()?.primaryOrganizationId;

      return res.json({ success: true, changed: beforePrimary !== afterPrimary });
    } catch(e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/admin/users/:uid/remove-legacy-organization-field', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const { uid } = req.params;
      const userRef = db!.collection('users').doc(uid);
      
      const beforeData = (await userRef.get()).data() || {};
      const beforeLegacy = beforeData.organizationId;

      if (beforeLegacy === uid) {
         return res.json({ success: true, changed: false, message: 'Cannot remove legacy when OrgID=UID. Migrate first.' });
      }

      if (beforeLegacy) {
         await userRef.update({
            organizationId: admin.firestore.FieldValue.delete(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
         });
      }

      const afterData = (await userRef.get()).data() || {};
      
      return res.json({ success: true, changed: !!beforeLegacy && !afterData.organizationId });
    } catch(e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/admin/users/:uid/repair-membership', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const { uid } = req.params;
      const { organizationId } = req.body;
      if (!organizationId) return res.status(400).json({ error: 'organizationId required'});

      const userDoc = await db!.collection('users').doc(uid).get();
      const userData = userDoc.data() || {};
      const email = userData.email || null;
      const displayName = userData.displayName || 'Usuário Sem Nome';

      const memberRef = db!.collection('organizations').doc(organizationId).collection('members').doc(uid);
      const beforeDoc = await memberRef.get();
      const beforeExists = beforeDoc.exists;

      await memberRef.set({
        uid,
        email,
        displayName,
        role: beforeDoc.data()?.role || "owner",
        organizationRole: beforeDoc.data()?.organizationRole || "owner",
        status: "active",
        joinedAt: beforeDoc.data()?.joinedAt || admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        permissions: beforeDoc.data()?.permissions || getDefaultPermissions("owner"),
        permissionsVersion: beforeDoc.data()?.permissionsVersion || CURRENT_PERMISSIONS_VERSION
      }, { merge: true });

      const afterDoc = await memberRef.get();

      return res.json({ success: true, changed: !beforeExists || beforeDoc.data()?.displayName !== afterDoc.data()?.displayName });
    } catch(e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/admin/users/:uid/change-active-org', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const { uid } = req.params;
      const { organizationId } = req.body;
      if (!organizationId) return res.status(400).json({ error: 'organizationId is required' });

      const orgRef = db!.collection('organizations').doc(organizationId);
      const orgDoc = await orgRef.get();
      if (!orgDoc.exists) {
         return res.status(404).json({ error: 'Organization does not exist.' });
      }

      const userRef = db!.collection('users').doc(uid);
      const userDoc = await userRef.get();
      if (!userDoc.exists) return res.status(404).json({ error: 'User does not exist.' });

      const oldContext = userDoc.data()!;
      
      const updates = {
         activeOrganizationId: organizationId,
         primaryOrganizationId: typeof oldContext.primaryOrganizationId === 'string' ? oldContext.primaryOrganizationId : organizationId,
         organizationId: organizationId, // legacy fallback safety
         updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      await userRef.update(updates);

      // Audit Log
      await db!.collection('audit_logs').add({
         action: 'system.tenant.change_active',
         adminUid: decoded.uid,
         targetUserUid: uid,
         oldOrganizationId: oldContext.activeOrganizationId || null,
         newOrganizationId: organizationId,
         timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, message: 'Current Active Organization successfully changed.' });
    } catch(e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  // Global Migration Endpoint for Roles and Permissions
  app.post('/api/admin/roles-migration', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const batchLimit = 300;
      let migratedCount = 0;
      
      const orgsSnap = await db!.collection('organizations').get();
      const orgIds = orgsSnap.docs.map(d => d.id);

      for (const orgId of orgIds) {
         let currentBatch = db!.batch();
         let operationsCount = 0;

         const membersSnap = await db!.collection('organizations').doc(orgId).collection('members').get();
         
         for (const docSnap of membersSnap.docs) {
             const data = docSnap.data();
             let needsUpdate = false;
             const updates: any = {};

             // Identifica estrutura de papel antiga no campo role (as vezes preenchido com ministry_function)
             const validOrgRoles = ['owner', 'admin', 'leader', 'secretary', 'member', 'guest', 'visitor'];
             const oldRoleStr = (data.role || 'member').toLowerCase();
             
             let resolvedOrgRole = validOrgRoles.includes(oldRoleStr) ? oldRoleStr : 'member';
             
             // Se o role antigo não era uma das orgRoles validas, era ministry function (ex: 'guitar')
             if (!validOrgRoles.includes(oldRoleStr)) {
                 updates.ministryFunction = data.ministryFunction || oldRoleStr;
             }

             if (data.organizationRole !== resolvedOrgRole) {
                 updates.organizationRole = resolvedOrgRole;
                 needsUpdate = true;
             }

             if (data.role !== resolvedOrgRole) {
                 updates.role = resolvedOrgRole;
                 needsUpdate = true;
             }

             // Initialize MusicScale specific role
             if (!data.musicscaleRole) {
                 let msRole = 'member';
                 if (['owner', 'admin'].includes(resolvedOrgRole)) msRole = 'admin';
                 else if (resolvedOrgRole === 'leader') msRole = 'leader';
                 else if (resolvedOrgRole === 'guest' || resolvedOrgRole === 'visitor') msRole = 'viewer';
                 
                 updates.musicscaleRole = msRole;
                 needsUpdate = true;
             }

             if (needsUpdate) {
                 currentBatch.update(docSnap.ref, updates);
                 
                 const legacyRef = db!.collection('organization_members').doc(`${docSnap.id}_${orgId}`);
                 currentBatch.set(legacyRef, updates, { merge: true });

                 operationsCount += 2;
                 migratedCount++;

                 if (operationsCount >= batchLimit) {
                     await currentBatch.commit();
                     currentBatch = db!.batch();
                     operationsCount = 0;
                 }
             }
         }

         if (operationsCount > 0) {
             await currentBatch.commit();
         }
      }

      await db!.collection('audit_logs').add({
         action: 'system.roles.migration',
         adminUid: decoded.uid,
         timestamp: admin.firestore.FieldValue.serverTimestamp(),
         details: `Migrated ${migratedCount} members to new role structure.`
      });

      return res.json({ success: true, migratedCount });
    } catch (e: any) {
      console.error('Migration failed:', e);
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/admin/users/:uid/remove-membership', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

      const { uid } = req.params;
      const { organizationId } = req.body;
      if (!organizationId) return res.status(400).json({ error: 'organizationId is required' });

      const batch = db!.batch();

      const memberRef = db!.collection('organizations').doc(organizationId).collection('members').doc(uid);
      batch.delete(memberRef);

      const legacyMemberRef = db!.collection('organization_members').doc(`${uid}_${organizationId}`);
      batch.delete(legacyMemberRef);

      await batch.commit();

      // Audit Log
      await db!.collection('audit_logs').add({
         action: 'system.tenant.remove_membership',
         adminUid: decoded.uid,
         targetUserUid: uid,
         organizationId: organizationId,
         timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, message: 'Membership removed successfully.' });
    } catch(e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/admin/users/:uid/auto-repair', express.json(), async (req: any, res) => {
     try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
        const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
        const actorDoc = await db!.collection('users').doc(decoded.uid).get();
        if (!isCanonicalGlobalRole(actorDoc.data()?.systemRole)) return res.status(403).json({ error: 'Forbidden' });

        const { uid } = req.params;
        const { organizationId: inputOrgId } = req.body;

        const results = {
           success: false,
           changed: false,
           steps: {} as any
        };

        const userRef = db!.collection('users').doc(uid);
        const beforeUserDoc = await userRef.get();
        const beforeUserData = beforeUserDoc.data() || {};
        const beforePrimary = beforeUserData.primaryOrganizationId;
        const beforeLegacy = beforeUserData.organizationId;
        
        // 1. Repair Identity manually
        const authUser = await admin.auth().getUser(uid).catch(() => null);
        const email = authUser?.email || beforeUserData.email;
        const displayName = authUser?.displayName || beforeUserData.displayName || beforeUserData.name || (email ? email.split('@')[0] : 'Usuário Sem Nome');
        
        await userRef.set({
           email,
           displayName,
           name: displayName,
           photoURL: authUser?.photoURL || beforeUserData.photoURL || null,
           identityRepairedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        const midUserData = (await userRef.get()).data() || {};
        results.steps.identity = { 
           success: true, 
           changed: beforeUserData.email !== midUserData.email || beforeUserData.displayName !== midUserData.displayName,
           before: { email: beforeUserData.email, displayName: beforeUserData.displayName },
           after: { email: midUserData.email, displayName: midUserData.displayName }
        };

        // 2. Persist Primary Org
        let workingOrgId = inputOrgId;
        if (!workingOrgId) {
            const context = await resolveUserOrganizationContext(uid);
            if (context.hasOrganization && context.organizations.length === 1) {
                workingOrgId = context.organizations[0].id;
            } else if (midUserData.activeOrganizationId) {
                workingOrgId = midUserData.activeOrganizationId;
            }
        }

        if (workingOrgId) {
           await userRef.set({
               primaryOrganizationId: workingOrgId,
               activeOrganizationId: workingOrgId,
               primaryOrganizationRepairedAt: admin.firestore.FieldValue.serverTimestamp()
           }, { merge: true });
           
           results.steps.primaryOrganization = {
               success: true,
               changed: beforePrimary !== workingOrgId,
               before: beforePrimary,
               after: workingOrgId
           };

           // 3. Repair Membership
           const memRef = db!.collection('organizations').doc(workingOrgId).collection('members').doc(uid);
           const beforeMemDoc = await memRef.get();
           const beforeMemExists = beforeMemDoc.exists;

           await memRef.set({
               uid,
               email,
               displayName,
               role: beforeMemDoc.data()?.role || "owner",
               organizationRole: beforeMemDoc.data()?.organizationRole || "owner",
               status: "active",
               joinedAt: beforeMemDoc.data()?.joinedAt || admin.firestore.FieldValue.serverTimestamp(),
               updatedAt: admin.firestore.FieldValue.serverTimestamp(),
               permissions: beforeMemDoc.data()?.permissions || getDefaultPermissions("owner"),
               permissionsVersion: beforeMemDoc.data()?.permissionsVersion || CURRENT_PERMISSIONS_VERSION
           }, { merge: true });

           results.steps.membership = {
               success: true,
               changed: !beforeMemExists || beforeMemDoc.data()?.email !== email,
               beforeExists: beforeMemExists,
               afterExists: true
           };
        } else {
           results.steps.primaryOrganization = { success: false, error: 'No orgId resolvable' };
           results.steps.membership = { success: false, error: 'No orgId resolvable' };
        }

        // 4. Remove Legacy
        if (beforeLegacy) {
           if (beforeLegacy === uid) {
               results.steps.legacyOrganizationId = { success: true, changed: false, error: 'Cannot remove when legacy=uid' };
           } else {
               await userRef.update({
                   organizationId: admin.firestore.FieldValue.delete(),
                   updatedAt: admin.firestore.FieldValue.serverTimestamp()
               });
               results.steps.legacyOrganizationId = { success: true, changed: true, before: beforeLegacy, after: null };
           }
        } else {
           results.steps.legacyOrganizationId = { success: true, changed: false, before: null, after: null };
        }

        const afterUserDoc = await userRef.get();
        const afterUserData = afterUserDoc.data() || {};
        
        results.changed = JSON.stringify(beforeUserData) !== JSON.stringify(afterUserData);
        results.success = true;

        return res.json(results);
     } catch(e: any) {
        return res.status(500).json({ error: e.message });
     }
  });

  app.post('/api/admin/organizations/:orgId/migrate-uid-id', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      const actorRole = actorDoc.data()?.systemRole;
      if (!isCanonicalGlobalRole(actorRole)) {
        return res.status(403).json({ error: 'Forbidden. Required ceo/global_admin' });
      }

      const originalOrgId = req.params.orgId;
      const orgRef = db!.collection('organizations').doc(originalOrgId);
      const orgDoc = await orgRef.get();

      if (!orgDoc.exists) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      const orgData = orgDoc.data();
      const ownerUid = orgData?.ownerUid || orgData?.ownerUserId || orgData?.ownerId;
      
      if (!ownerUid) {
         return res.status(400).json({ error: 'Cannot migrate org without owner defined.' });
      }

      // ONLY allow if original org ID strictly equals the owner's UID
      if (originalOrgId !== ownerUid) {
        return res.status(400).json({ error: 'Org ID does not match owner UID. Migration strictly prohibited.' });
      }

      const newOrgRef = db!.collection('organizations').doc();
      const newOrgId = newOrgRef.id;

      const subRef = db!.collection('subscriptions').doc(originalOrgId);
      const subDoc = await subRef.get();
      const newSubRef = db!.collection('subscriptions').doc(newOrgId);

      const batch = db!.batch();

      // Duplicate org doc
      const newOrgData = { ...orgData, id: newOrgId, slug: newOrgId, updatedAt: admin.firestore.FieldValue.serverTimestamp() };
      batch.set(newOrgRef, newOrgData);
      
      // Duplicate subscription if exists
      if (subDoc.exists) {
         batch.set(newSubRef, { ...subDoc.data(), organizationId: newOrgId });
      }

      // Update the user's document contexts
      const userRef = db!.collection('users').doc(ownerUid);
      const userDoc = await userRef.get();
      if (userDoc.exists) {
        const u = userDoc.data()!;
        const updates: any = {};
        if (u.organizationId === originalOrgId) updates.organizationId = newOrgId;
        if (u.primaryOrganizationId === originalOrgId) updates.primaryOrganizationId = newOrgId;
        if (u.activeOrganizationId === originalOrgId) updates.activeOrganizationId = newOrgId;
        updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
        batch.update(userRef, updates);
      }

      // Archive old organization
      batch.update(orgRef, {
        status: 'archived',
        archived: true,
        archivedAt: admin.firestore.FieldValue.serverTimestamp(),
        migratedTo: newOrgId
      });

      // Archive old subscription if it exists
      if (subDoc.exists) {
         batch.update(subRef, { status: 'canceled', archived: true });
      }

      // Re-create the membership
      const newMemberRef = newOrgRef.collection('members').doc(ownerUid);
      batch.set(newMemberRef, {
        uid: ownerUid,
        email: userDoc.data()?.email || null,
        displayName: userDoc.data()?.displayName || null,
        organizationRole: 'owner',
        role: 'owner',
        status: 'active',
        permissionsVersion: CURRENT_PERMISSIONS_VERSION || 2,
        permissions: getDefaultPermissions('owner'),
        joinedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Legacy member
      batch.set(db!.collection('organization_members').doc(`${ownerUid}_${newOrgId}`), {
        uid: ownerUid,
        organizationId: newOrgId,
        role: 'owner',
        status: 'active',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Delete the old org and sub to strictly avoid multi-tenant collision
      // Instead, we archive it
      batch.update(orgRef, {
         status: 'archived',
         archived: true,
         archivedAt: admin.firestore.FieldValue.serverTimestamp(),
         migratedToOrgId: newOrgId
      });
      if (subDoc.exists) batch.update(subRef, {
         status: 'migrated',
         migratedToOrgId: newOrgId,
         archivedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      const aliasRef = db!.collection('organization_aliases').doc(originalOrgId);
      batch.set(aliasRef, {
         oldOrgId: originalOrgId,
         newOrgId: newOrgId,
         reason: "UID_EQUALS_ORG_ID",
         createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: 'system.organization.migrate_uid_clash',
        actorUid: decoded.uid,
        targetUserId: ownerUid,
        oldOrganizationId: originalOrgId,
        newOrganizationId: newOrgId,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();

      // --- 2. MIGRATE DATA (SONGS, SCALES) ---
      let batch2 = db!.batch();
      let operationCount = 0;
      
      const commitBatchIfFull = async () => {
          if (operationCount >= 400) {
              await batch2.commit();
              batch2 = db!.batch();
              operationCount = 0;
          }
      };

      const songsSnap = await db!.collection('songs').where('organizationId', '==', originalOrgId).get();
      for (const doc of songsSnap.docs) {
          batch2.update(doc.ref, { organizationId: newOrgId, migratedFromOrg: originalOrgId });
          operationCount++;
          await commitBatchIfFull();
      }

      const scalesSnap = await db!.collection('scales').where('organizationId', '==', originalOrgId).get();
      for (const doc of scalesSnap.docs) {
          batch2.update(doc.ref, { organizationId: newOrgId, migratedFromOrg: originalOrgId });
          operationCount++;
          await commitBatchIfFull();
      }

      // --- 3. MIGRATE SUBCOLLECTIONS (MEMBERS, INVITES) ---
      const membersSnap = await orgRef.collection('members').get();
      for (const doc of membersSnap.docs) {
          if (doc.id === ownerUid) continue; // already created owner
          const newMemRef = newOrgRef.collection('members').doc(doc.id);
          batch2.set(newMemRef, doc.data());
          batch2.delete(doc.ref);
          operationCount += 2;
          await commitBatchIfFull();
      }

      const invitesSnap = await orgRef.collection('invites').get();
      for (const doc of invitesSnap.docs) {
          const newInvRef = newOrgRef.collection('invites').doc(doc.id);
          batch2.set(newInvRef, { ...doc.data(), organizationId: newOrgId });
          batch2.delete(doc.ref);
          operationCount += 2;
          await commitBatchIfFull();
      }

      if (operationCount > 0) {
          await batch2.commit();
      }

      return res.json({ success: true, migratedTo: newOrgId });
    } catch (e: any) {
      console.error('[API Migrate Org UID Clash]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  // 3. Check emptiness
  app.get('/api/admin/organizations/:orgId/check-empty', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);

      const userSnap = await db!.collection('users').doc(decoded.uid).get();
      const userData = userSnap.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole || '')) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const songsCountSnap = await db!.collection('songs').where('organizationId', '==', orgId).get();
      const scalesCountSnap = await db!.collection('scales').where('organizationId', '==', orgId).get();
      const membersCountSnap = await db!.collection('organizations').doc(orgId).collection('members').get();
      const invitesCountSnap = await db!.collection('organizations').doc(orgId).collection('invites').get();

      const orgDoc = await db!.collection('organizations').doc(orgId).get();
      const orgData = orgDoc.exists ? orgDoc.data() : null;

      const subDoc = await db!.collection('subscriptions').doc(orgId).get();
      const subData = subDoc.exists ? subDoc.data() : null;

      const songsCount = songsCountSnap.size;
      const scalesCount = scalesCountSnap.size;
      const membersCount = membersCountSnap.size;
      const invitesCount = invitesCountSnap.size;

      const hasActiveSubscription = (subData?.status === 'active' || (orgData?.subscriptionStatus === 'active') && (orgData?.plan !== 'free'));
      const isSafeToArchive = (songsCount === 0 && scalesCount === 0 && membersCount <= 1);

      return res.json({
        songsCount,
        scalesCount,
        membersCount,
        invitesCount,
        hasActiveSubscription,
        isSafeToArchive,
        orgName: orgData?.name || 'Sem nome'
      });
    } catch (e: any) {
      console.error('[API Check Empty]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  // 4. Archive/delete
  app.post('/api/admin/organizations/:orgId/archive-or-delete', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);

      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      const actorData = actorSnap.data();
      if (!isGlobalPrivilegedRole(actorData?.systemRole || '')) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const { action } = req.body; 
      if (!['archive', 'delete'].includes(action)) return res.status(400).json({ error: 'Invalid action' });

      const orgRef = db!.collection('organizations').doc(orgId);
      const orgSnap = await orgRef.get();
      if (!orgSnap.exists) return res.status(404).json({ error: 'Organization not found' });
      const orgData = orgSnap.data() || {};

      const batch = db!.batch();

      if (action === 'archive') {
        batch.update(orgRef, {
          status: 'archived',
          archived: true,
          subscriptionStatus: 'archived',
          archivedAt: admin.firestore.FieldValue.serverTimestamp(),
          archivedBy: decoded.uid,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // TAREFA 6: Limpar usuário de ter essa org como ativa/primária
        const usersToUpdate = new Set<string>();
        
        const q1 = await db!.collection('users').where('activeOrganizationId', '==', orgId).get();
        q1.docs.forEach(d => usersToUpdate.add(d.id));
        
        const q2 = await db!.collection('users').where('primaryOrganizationId', '==', orgId).get();
        q2.docs.forEach(d => usersToUpdate.add(d.id));

        const q3 = await db!.collection('users').where('organizationId', '==', orgId).get();
        q3.docs.forEach(d => usersToUpdate.add(d.id));

        for (const uid of Array.from(usersToUpdate)) {
          const userRef = db!.collection('users').doc(uid);
          const userDoc = await userRef.get();
          if (userDoc.exists) {
            const uData = userDoc.data();
            const updateObj: any = {};
            if (uData.activeOrganizationId === orgId) updateObj.activeOrganizationId = admin.firestore.FieldValue.delete();
            if (uData.primaryOrganizationId === orgId) updateObj.primaryOrganizationId = admin.firestore.FieldValue.delete();
            if (uData.organizationId === orgId) updateObj.organizationId = admin.firestore.FieldValue.delete();
            
            if (Object.keys(updateObj).length > 0) {
               batch.update(userRef, updateObj);
            }
          }
        }

      } else {
        batch.delete(orgRef);
      }

      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: action === 'archive' ? 'system.organization.archive' : 'system.organization.delete',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: actorData?.systemRole,
        organizationId: orgId,
        before: orgData,
        after: action === 'archive' ? { status: 'archived' } : null,
        source: "millionsnest_ecosystem_console",
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();

      return res.json({ success: true });
    } catch (e: any) {
      console.error('[API Archive/Delete]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  // 5. Move data
  app.post('/api/admin/organizations/:fromOrgId/move-data', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);

      const actorSnap = await db!.collection('users').doc(decoded.uid).get();
      const actorData = actorSnap.data();
      if (!isGlobalPrivilegedRole(actorData?.systemRole || '')) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const { fromOrgId } = req.params;
      const { toOrgId } = req.body;
      if (!toOrgId) return res.status(400).json({ error: 'toOrgId is required' });

      const songsSnap = await db!.collection('songs').where('organizationId', '==', fromOrgId).get();
      const songsBatch = db!.batch();
      songsSnap.docs.forEach(doc => {
        songsBatch.update(doc.ref, {
          organizationId: toOrgId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      });
      if (!songsSnap.empty) await songsBatch.commit();

      const scalesSnap = await db!.collection('scales').where('organizationId', '==', fromOrgId).get();
      const scalesBatch = db!.batch();
      scalesSnap.docs.forEach(doc => {
        scalesBatch.update(doc.ref, {
          organizationId: toOrgId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      });
      if (!scalesSnap.empty) await scalesBatch.commit();

      const membersSnap = await db!.collection('organizations').doc(fromOrgId).collection('members').get();
      const membersBatch = db!.batch();
      membersSnap.docs.forEach(doc => {
        const data = doc.data();
        const mRef = db!.collection('organizations').doc(toOrgId).collection('members').doc(doc.id);
        membersBatch.set(mRef, {
           ...data,
           organizationId: toOrgId,
           updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        
        // Update user canonical context if needed (safe update)
        const userRef = db!.collection('users').doc(doc.id);
        const legacyRef = db!.collection('organization_members').doc(`${doc.id}_${toOrgId}`);
        membersBatch.set(legacyRef, {
           uid: doc.id,
           organizationId: toOrgId,
           role: data.role,
           status: 'active',
           updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      });
      if (!membersSnap.empty) await membersBatch.commit();

      const auditRef = db!.collection('audit_logs').doc();
      await auditRef.set({
        action: 'system.organization.move_data',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: actorData?.systemRole,
        organizationId: fromOrgId,
        before: { fromOrgId, toOrgId },
        after: { movedSongs: songsSnap.size, movedScales: scalesSnap.size },
        source: "millionsnest_ecosystem_console",
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({
        success: true,
        movedSongs: songsSnap.size,
        movedScales: scalesSnap.size
      });
    } catch (e: any) {
      console.error('[API Move Data]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  // 6. User canonical context endpoint
  app.get('/api/user/organization-context', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);

      const context = await resolveUserOrganizationContext(decoded.uid);
      return res.json(context);
    } catch (e: any) {
      console.error('[API User Org Context]', e);
      return res.status(500).json({ error: e.message || 'Internal Server Error' });
    }
  });

  app.post('/api/admin/organizations/:orgId/rename', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decoded.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const { newName } = req.body;
      if (!newName?.trim()) return res.status(400).json({ error: 'Novo nome é obrigatório' });

      const orgRef = db!.collection('organizations').doc(orgId);
      const orgSnap = await orgRef.get();
      if (!orgSnap.exists) return res.status(404).json({ error: 'Organização não encontrada' });
      const orgData = orgSnap.data() || {};

      const oldName = orgData.name;

      await orgRef.update({
        name: newName.trim(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      // Audit log
      const auditRef = db!.collection('audit_logs').doc();
      await auditRef.set({
        action: 'system.organization.rename',
        actorUid: decoded.uid,
        actorEmail: decoded.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        before: { name: oldName },
        after: { name: newName.trim() },
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, newName: newName.trim() });
    } catch (err) {
      console.error('[API Rename Organization]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/admin/organizations/:orgId/members', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);

      const userSnap = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userSnap.data();
      if (!canEnterAnyOrganization(userData?.systemRole)) {
         return res.status(403).json({ error: 'Acesso restrito' });
      }

      const { orgId } = req.params;
      const membersSnap = await db!.collection(`organizations/${orgId}/members`).get();
      
      const members = await Promise.all(membersSnap.docs.map(async doc => {
        const data = doc.data();
        let uData = {};
        try {
          const userDoc = await db!.collection('users').doc(doc.id).get();
          if (userDoc.exists) uData = userDoc.data() || {};
        } catch (e) {}
        return { id: doc.id, ...uData, ...data };
      }));

      return res.json({ members });
    } catch (err) {
      console.error('[API Admin Org Members]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  // ==========================================
  // ECOSYSTEM DATA CONSOLE ENDPOINTS
  // ==========================================

  app.get('/api/admin/database/organizations', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Token de autenticação ausente.' });
      }
      
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);

      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      if (!userRef.exists) return res.status(403).json({ error: 'Forbidden' });
      const userData = userRef.data();
      const isSystemAdmin = isGlobalPrivilegedRole(userData?.systemRole);
      if (!isSystemAdmin) {
         return res.status(403).json({ error: 'Acesso restrito' });
      }

      const orgsQuery = await db!.collection('organizations').orderBy('createdAt', 'desc').limit(200).get();
      
      const organizations = await Promise.all(orgsQuery.docs.map(async doc => {
        const orgData = doc.data();
        const orgId = doc.id;
        
        let memberCount = 0;
        let songCount = 0;
        let scaleCount = 0;
        
        try {
          const membersSnap = await db!.collection('organizations').doc(orgId).collection('members').count().get();
          memberCount = membersSnap.data().count;
        } catch (e) {}

        try {
          const songsSnap = await db!.collection('songs').where('organizationId', '==', orgId).count().get();
          songCount = songsSnap.data().count;
        } catch (e) {}

        try {
          const scalesSnap = await db!.collection('scales').where('organizationId', '==', orgId).count().get();
          scaleCount = scalesSnap.data().count;
        } catch (e) {}
        
        // Compute health status
        let healthStatus = 'Saudável';
        if (!orgData.ownerUid && !orgData.ownerUserId && !orgData.ownerId) {
          healthStatus = 'Crítica';
        } else if (!orgData.apps?.musicscale?.access) {
          healthStatus = 'Atenção';
        }

        return {
          id: orgId,
          name: orgData.name || 'Sem nome',
          slug: orgData.slug || null,
          ownerUserId: orgData.ownerUserId || orgData.ownerUid || orgData.ownerId || null,
          ownerEmail: orgData.ownerEmail || null,
          ownerName: orgData.ownerName || null,
          subscriptionPlan: orgData.subscriptionPlan || orgData.plan || 'free',
          subscriptionStatus: orgData.subscriptionStatus || orgData.status || 'none',
          createdAt: orgData.createdAt,
          updatedAt: orgData.updatedAt,
          apps: orgData.apps,
          memberCount,
          songCount,
          scaleCount,
          healthStatus
        };
      }));

      return res.json({ organizations });
    } catch (err: any) {
      console.error('[API Admin Database Orgs]', err);
      return res.status(500).json({ error: 'Internal Server Error', message: err.message });
    }
  });

  app.get('/api/admin/database/organizations/:orgId/songs', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const songsSnap = await db!.collection('songs').where('organizationId', '==', orgId).orderBy('title', 'asc').limit(500).get();
      const songs = songsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      return res.json({ songs });
    } catch (err: any) {
      console.error('[API Get MS Songs]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/admin/database/organizations/:orgId/songs', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const { title, artist, key, bpms, lyrics } = req.body;
      
      if (!title?.trim()) {
        return res.status(400).json({ error: 'O título da música é obrigatório.' });
      }

      const newSong = {
        title: title.trim(),
        artist: artist?.trim() || '',
        key: key?.trim() || '',
        bpms: Number(bpms) || 0,
        lyrics: lyrics?.trim() || '',
        organizationId: orgId,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      const songRef = await db!.collection('songs').add(newSong);

      // Log in audit_logs
      await db!.collection('audit_logs').add({
        action: 'musicscale.song.created',
        actorUid: decodedToken.uid,
        actorEmail: decodedToken.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        targetEntityType: 'song',
        targetEntityId: songRef.id,
        after: { title: title.trim(), artist: artist?.trim() },
        source: 'millionsnest_admin_console',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true, id: songRef.id });
    } catch (err: any) {
      console.error('[API Post MS Song]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.put('/api/admin/database/organizations/:orgId/songs/:songId', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId, songId } = req.params;
      const { title, artist, key, bpms, lyrics } = req.body;

      if (!title?.trim()) {
        return res.status(400).json({ error: 'O título da música é obrigatório.' });
      }

      const songRef = db!.collection('songs').doc(songId);
      const songSnap = await songRef.get();
      if (!songSnap.exists || songSnap.data()?.organizationId !== orgId) {
        return res.status(404).json({ error: 'Música não encontrada nesta organização.' });
      }

      const oldData = songSnap.data() || {};
      const updateData = {
        title: title.trim(),
        artist: artist?.trim() || '',
        key: key?.trim() || '',
        bpms: Number(bpms) || 0,
        lyrics: lyrics?.trim() || '',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      await songRef.update(updateData);

      // Log in audit_logs
      await db!.collection('audit_logs').add({
        action: 'musicscale.song.updated',
        actorUid: decodedToken.uid,
        actorEmail: decodedToken.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        targetEntityType: 'song',
        targetEntityId: songId,
        before: { title: oldData.title, artist: oldData.artist },
        after: { title: title.trim(), artist: artist?.trim() },
        source: 'millionsnest_admin_console',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true });
    } catch (err: any) {
      console.error('[API Put MS Song]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.delete('/api/admin/database/organizations/:orgId/songs/:songId', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId, songId } = req.params;

      const songRef = db!.collection('songs').doc(songId);
      const songSnap = await songRef.get();
      if (!songSnap.exists || songSnap.data()?.organizationId !== orgId) {
        return res.status(404).json({ error: 'Música não encontrada nesta organização.' });
      }

      const oldData = songSnap.data() || {};
      await songRef.delete();

      // Log in audit_logs
      await db!.collection('audit_logs').add({
        action: 'musicscale.song.deleted',
        actorUid: decodedToken.uid,
        actorEmail: decodedToken.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        targetEntityType: 'song',
        targetEntityId: songId,
        before: { title: oldData.title, artist: oldData.artist },
        source: 'millionsnest_admin_console',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({ success: true });
    } catch (err: any) {
      console.error('[API Delete MS Song]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/admin/database/organizations/:orgId/scales', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const scalesSnap = await db!.collection('scales').where('organizationId', '==', orgId).orderBy('createdAt', 'desc').limit(200).get();
      const scales = scalesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      return res.json({ scales });
    } catch (err: any) {
      console.error('[API Get MS Scales]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.put('/api/admin/database/organizations/:orgId/update-fields', express.json(), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!canManageTenantSettings(userData?.systemRole) || !canManageTenantBilling(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const { orgId } = req.params;
      const { name, slug, subscriptionPlan, subscriptionStatus } = req.body;

      if (!name?.trim()) {
        return res.status(400).json({ error: 'O nome da organização não pode ficar vazio.' });
      }

      const orgRef = db!.collection('organizations').doc(orgId);
      const orgSnap = await orgRef.get();
      if (!orgSnap.exists) {
        return res.status(404).json({ error: 'Organização não encontrada.' });
      }

      const oldData = orgSnap.data() || {};
      const batch = db!.batch();

      // Prepare organization updates
      const orgUpdate: any = {
        name: name.trim(),
        slug: slug?.trim() || oldData.slug || '',
        subscriptionPlan: subscriptionPlan || oldData.subscriptionPlan || 'free',
        subscriptionStatus: subscriptionStatus || oldData.subscriptionStatus || 'none',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      batch.update(orgRef, orgUpdate);

      // Prepare subscription updates
      const subRef = db!.collection('subscriptions').doc(orgId);
      const subUpdate: any = {
        plan: subscriptionPlan || 'free',
        status: subscriptionStatus || 'none',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      // Use set with merge
      batch.set(subRef, subUpdate, { merge: true });

      // Create Audit Log
      const auditRef = db!.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: 'system.organization.database_update',
        actorUid: decodedToken.uid,
        actorEmail: decodedToken.email,
        actorSystemRole: userData?.systemRole,
        organizationId: orgId,
        targetEntityType: 'organization',
        targetEntityId: orgId,
        before: {
          name: oldData.name,
          slug: oldData.slug,
          subscriptionPlan: oldData.subscriptionPlan,
          subscriptionStatus: oldData.subscriptionStatus
        },
        after: {
          name: name.trim(),
          slug: slug?.trim() || '',
          subscriptionPlan,
          subscriptionStatus
        },
        source: 'millionsnest_admin_console',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();
      return res.json({ success: true });
    } catch (err: any) {
      console.error('[API Put Org Fields]', err);
      return res.status(500).json({ error: 'Internal Server Error', message: err.message });
    }
  });

  app.get('/api/admin/database/audit-logs', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decodedToken = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decodedToken.uid).get();
      const userData = userRef.data();
      if (!isGlobalPrivilegedRole(userData?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const logsSnap = await db!.collection('audit_logs').orderBy('createdAt', 'desc').limit(150).get();
      const logs = logsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      return res.json({ logs });
    } catch (err: any) {
      console.error('[API Get Audit Logs]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.get('/api/v1/organizations/:orgId/limits', async (req, res) => {
    try {
      const { orgId } = req.params;
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Token de autenticação ausente.' });
      }

      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token', message: 'Falha na validação do token.' });
      }

      const dbInstance = getDb();
      if (!dbInstance) return res.status(500).json({ error: 'Database not initialized' });

      // Verificação de associação multi-tenant ou admin de sistema
      let hasAccess = false;
      const userSnap = await dbInstance.collection('users').doc(decodedToken.uid).get();
      const userData = userSnap.data();
      if (isGlobalPrivilegedRole(userData?.systemRole)) {
        hasAccess = true;
      } else {
        const memberSnap = await dbInstance.collection('organizations').doc(orgId).collection('members').doc(decodedToken.uid).get();
        if (memberSnap.exists) {
          hasAccess = true;
        } else {
          const legacyMemberSnap = await dbInstance.collection('organization_members').doc(`${decodedToken.uid}_${orgId}`).get();
          if (legacyMemberSnap.exists) {
            hasAccess = true;
          }
        }
      }

      if (!hasAccess) {
        return res.status(403).json({ error: 'Forbidden', message: 'Você não tem acesso a esta organização.' });
      }

      // Fetch limits
      const subDoc = await dbInstance.collection('subscriptions').doc(orgId).get();
      const subscription = subDoc.exists ? subDoc.data() : null;

      const orgDoc = await dbInstance.collection('organizations').doc(orgId).get();
      const organization = orgDoc.exists ? orgDoc.data() : null;

      const entitlements = resolveMusicScaleEntitlements({ subscription, organization });
      
      const maxUsersLimit = entitlements?.limits?.users ?? 10;
      const occupiedSlots = await getActiveAndReservedMemberCount(orgId);

      const maxImportsLimit = entitlements?.limits?.libraryImportsPerMonth ?? 0;
      const currentImportsCount = await getCurrentMonthUsage(orgId, 'library_import');

      return res.json({
        success: true,
        plan: {
          id: entitlements.id,
          name: entitlements.name,
          priceMonthly: entitlements.priceMonthly,
          limits: {
            users: maxUsersLimit,
            libraryImportsPerMonth: maxImportsLimit
          },
          features: entitlements.features
        },
        usage: {
          users: {
            current: occupiedSlots,
            limit: maxUsersLimit,
            allowed: maxUsersLimit === -1 || occupiedSlots < maxUsersLimit
          },
          library_import: {
            current: currentImportsCount,
            limit: maxImportsLimit,
            allowed: maxImportsLimit === -1 || currentImportsCount < maxImportsLimit
          }
        }
      });
    } catch (err: any) {
      console.error('[API Limits]', err);
      return res.status(500).json({ error: 'Internal Server Error', message: err.message });
    }
  });

  app.post('/api/v1/organizations/:orgId/musicscale/usage/increment', express.json(), async (req, res) => {
    try {
      const { orgId } = req.params;
      const { type, incrementBy = 1, metadata = {} } = req.body;
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Token de autenticação ausente.' });
      }

      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token', message: 'Falha na validação do token.' });
      }

      const dbInstance = getDb();
      if (!dbInstance) return res.status(500).json({ error: 'Database not initialized' });

      // Verificação de associação multi-tenant ou admin de sistema
      let hasAccess = false;
      const userSnap = await dbInstance.collection('users').doc(decodedToken.uid).get();
      const userData = userSnap.data();
      if (isGlobalPrivilegedRole(userData?.systemRole)) {
        hasAccess = true;
      } else {
        const memberSnap = await dbInstance.collection('organizations').doc(orgId).collection('members').doc(decodedToken.uid).get();
        if (memberSnap.exists) {
          hasAccess = true;
        } else {
          const legacyMemberSnap = await dbInstance.collection('organization_members').doc(`${decodedToken.uid}_${orgId}`).get();
          if (legacyMemberSnap.exists) {
            hasAccess = true;
          }
        }
      }

      if (!hasAccess) {
        return res.status(403).json({ error: 'Forbidden', message: 'Você não tem acesso a esta organização.' });
      }

      if (!type) {
        return res.status(400).json({ error: 'Missing type' });
      }

      const isSystemAdmin = isGlobalPrivilegedRole(userData?.systemRole);
      const isSupportMode = decodedToken.supportMode === true;
      const shouldConsumeLibraryImport = !isSystemAdmin && !isSupportMode;

      // Realizar registro de auditoria, preferencialmente para admin/supportMode import
      if (type === 'library_import') {
        try {
          await dbInstance.collection('audit_logs').add({
            action: "musicscale.library.import",
            organizationId: orgId,
            actorUid: decodedToken.uid,
            actorEmail: decodedToken.email || userData?.email || '',
            actorDisplayName: userData?.displayName || '',
            actorSystemRole: userData?.systemRole || 'user',
            supportMode: isSupportMode,
            targetOrganizationId: orgId,
            consumedUsage: shouldConsumeLibraryImport,
            source: isSupportMode || isSystemAdmin ? "support_admin" : "user",
            globalSongId: metadata.globalSongId || null,
            songTitle: metadata.songTitle || null,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
          });
        } catch (auditErr) {
          console.warn('[Audit Log Failed]', auditErr);
        }
      }

      if (type === 'library_import' && !shouldConsumeLibraryImport) {
        // Bypass limit assertions and do NOT increment. 
        return res.json({
          success: true,
          type,
          monthId: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
          newCount: await getCurrentMonthUsage(orgId, type),
          supportModeBypassed: true
        });
      }

      // Assert operation limits
      try {
        await assertCanPerformOperation(orgId, type, decodedToken.uid);
      } catch (err: any) {
        return res.status(403).json({ error: 'Limit Exceeded', message: err.message });
      }

      // Increment
      const newCount = await incrementMonthUsage(orgId, type, incrementBy);

      return res.json({
        success: true,
        type,
        monthId: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
        newCount
      });
    } catch (err: any) {
      console.error('[API Increment Usage]', err);
      return res.status(500).json({ error: 'Internal Server Error', message: err.message });
    }
  });

  app.get('/api/slug/check', async (req, res) => {
      try {
          const { slug, orgId } = req.query;
          if (!slug || typeof slug !== 'string') {
              return res.status(400).json({ error: 'Slug is required' });
          }

          const RESERVED_PUBLIC_ROUTES = [
             'login', 'dashboard', 'pricing', 'checkout', 'invite', 'join', 
             'start', 'admin', 'api', 'support', 'billing', 'apps', 'settings',
             'termos-de-uso', 'politica-de-privacidade', 'politicas-de-reembolso', 'politicas-de-cancelamento',
             'upgrade', 'org', 'organizations', 'musicscale', 'millionsnest', 'api'
          ];
          
          if (RESERVED_PUBLIC_ROUTES.includes(slug)) {
              return res.json({ available: false, reason: 'reserved' });
          }

          const indexDoc = await db.collection('organizationSlugs').doc(slug).get();
          if (indexDoc.exists) {
              const data = indexDoc.data();
              if (data?.organizationId === orgId) {
                 return res.json({ available: true, reason: 'current_org' });
              }
              return res.json({ available: false, reason: 'taken' });
          }

          // Fallback to legacy organizations search
          const qs = await db.collection('organizations').where('slug', '==', slug).get();
          if (!qs.empty) {
              const existingDoc = qs.docs[0];
              if (existingDoc.id === orgId) {
                  return res.json({ available: true, reason: 'current_org' }); // already belongs to this org
              }
              return res.json({ available: false, reason: 'taken' });
          }
          
          return res.json({ available: true });
      } catch (err: any) {
          console.error('[API Slug Check]', err);
          return res.status(500).json({ error: 'Internal Server Error' });
      }
  });

  // Novo endpoint de acesso robusto com suporte a Multi-Org
  app.get('/api/access', async (req, res) => {
    try {
      if (!db) return res.status(500).json({ error: 'Database not initialized' });

      const uid = req.query.uid as string;
      if (!uid) return res.status(400).json({ error: 'uid parameter is required' });

      console.log(`[API Access] Checking access for UID: ${uid}`);

      // Fetch user specific data first
      let orgId = uid;
      const userDoc = await db.collection('users').doc(uid).get();
      let appsAccess: any = {};
      let musicCredits = 0;
      
      if (userDoc.exists) {
        const userData = userDoc.data()!;
        orgId = userData.organizationId || uid;
        appsAccess = userData.appsAccess || {};
        musicCredits = userData.musicCredits || 0;
      }

      // 1. Direct subscription check on OrgId
      const subDoc = await db.collection('subscriptions').doc(orgId).get();
      let hasAccess = false;
      let status = "none";
      let plan = "none";
      let trialEndsAt = null;
      let currentPeriodEnd = null;

      if (subDoc.exists) {
        const data = subDoc.data()!;
        status = data.status;
        plan = data.plan;
        hasAccess = ['active', 'trialing', 'trial', 'pro'].includes(status);
        trialEndsAt = data.trialEndsAt ? new Date(data.trialEndsAt.seconds * 1000).toISOString() : null;
        currentPeriodEnd = data.currentPeriodEnd ? new Date(data.currentPeriodEnd.seconds * 1000).toISOString() : null;
      }

      // 2. Multi-Org check if not already granted
      if (!hasAccess) {
        const memberships = await db.collection('organization_members').where('uid', '==', uid).get();
        if (!memberships.empty) {
          for (const memberDoc of memberships.docs) {
            const mOrgId = memberDoc.data().organizationId;
            const orgDoc = await db.collection('organizations').doc(mOrgId).get();
            if (orgDoc.exists && ['active', 'trialing', 'trial', 'pro'].includes(orgDoc.data()?.subscriptionStatus)) {
              hasAccess = true;
              status = orgDoc.data()?.subscriptionStatus || 'active';
              plan = orgDoc.data()?.plan || 'monthly';
              if (orgDoc.data()?.trialEndsAt) {
                 trialEndsAt = new Date(orgDoc.data()?.trialEndsAt.seconds * 1000).toISOString();
              }
              if (orgDoc.data()?.currentPeriodEnd) {
                 currentPeriodEnd = new Date(orgDoc.data()?.currentPeriodEnd.seconds * 1000).toISOString();
              }
              console.log(`[API Access] Access granted via Org: ${mOrgId}`);
              break;
            }
          }
        }
      }

      return res.json({
        apps: {
          musicscale: {
            access: hasAccess,
            status: status,
            plan: plan,
            trialEndsAt: trialEndsAt,
            currentPeriodEnd: currentPeriodEnd,
          }
        },
        addons: {
          setup_premium: appsAccess.setup_premium || false,
          training_express: appsAccess.training_express || false,
          worship_100: appsAccess.worship_100 || false
        },
        credits: {
          music: musicCredits
        }
      });
    } catch (err: any) {
      console.error('[API Access]', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/ecosystem/nestfinance/handoff/issue', express.json(), async (req, res) => {
    try {
      // 1. Feature Flag & Target URL check (503 Service Unavailable)
      const isEnabled = process.env.NESTFINANCE_HANDOFF_ENABLED === 'true';
      const targetUrl = process.env.NESTFINANCE_APP_URL;

      if (!isEnabled) {
        console.warn('[NESTFINANCE_HANDOFF] Attempted access but handoff is disabled.');
        return res.status(503).json({ error: 'Service Unavailable: NestFinance handoff is disabled.' });
      }

      if (!targetUrl) {
        console.error('[NESTFINANCE_HANDOFF] NestFinance URL is not configured.');
        return res.status(503).json({ error: 'Service Unavailable: NestFinance URL is not configured.' });
      }

      try {
        const parsedUrl = new URL(targetUrl);
        const isLocalhost = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
        const isHttps = parsedUrl.protocol === 'https:';
        if (!isHttps && !(process.env.NODE_ENV !== 'production' && isLocalhost)) {
          return res.status(503).json({ error: 'Service Unavailable: NestFinance URL must be HTTPS.' });
        }
      } catch (err) {
        return res.status(503).json({ error: 'Service Unavailable: NestFinance URL is invalid.' });
      }

      // 2. Authentication check (401 Unauthorized)
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Missing or invalid token format.' });
      }

      const token = authHeader.split('Bearer ')[1];
      let decoded;
      try {
        decoded = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Unauthorized: Invalid token.' });
      }

      const uid = decoded.uid;

      // 3. Request parameters check (400 Bad Request)
      const { organizationId } = req.body;
      if (!organizationId || typeof organizationId !== 'string' || organizationId.trim() === '') {
        return res.status(400).json({ error: 'Bad Request: Missing or invalid organizationId.' });
      }

      const cleanOrgId = organizationId.trim();

      // Ensure database is initialized
      const databaseInst = getDb();
      if (!databaseInst) {
        console.error('[NESTFINANCE_HANDOFF] Database not ready.');
        return res.status(500).json({ error: 'Internal Server Error' });
      }

      res.setHeader('Vary', 'Origin');
      const originDecision = validateHandoffOrigin(req.headers.origin);
      if (!originDecision.allowed) {
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.origin_rejected',
          appId: 'nestfinance',
          organizationId: cleanOrgId,
          uid,
          protocol: 'one_time_code',
          reason: 'ORIGIN_NOT_ALLOWED',
        }).catch(() => undefined);
        return res.status(403).json({ error: 'Forbidden: Request origin is not allowed.' });
      }
      if (originDecision.origin) {
        res.setHeader('Access-Control-Allow-Origin', originDecision.origin);
      }

      let rateLimit;
      try {
        rateLimit = await enforceHandoffRateLimit({
          db: databaseInst,
          scope: 'ecosystem_handoff_issue',
          uid,
          appId: 'nestfinance',
          organizationId: cleanOrgId,
          nowMs: Date.now(),
        });
      } catch {
        return res.status(503).json({ error: 'Service Unavailable: Handoff protection unavailable.' });
      }

      if (!rateLimit.allowed) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.rate_limited',
          appId: 'nestfinance',
          organizationId: cleanOrgId,
          uid,
          protocol: 'one_time_code',
          reason: 'RATE_LIMITED',
        }).catch(() => undefined);
        return res.status(429).json({
          error: 'Too many handoff requests.',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        });
      }

      // 4. Authorization check through EcosystemAccessResolver (403 Forbidden)
      const access = await resolveEcosystemAppAccess({
        uid,
        organizationId: cleanOrgId,
        appId: 'nestfinance',
        db: databaseInst
      });

      if (access.accessible !== true) {
        const maskedUid = uid ? `${uid.substring(0, 4)}...${uid.substring(uid.length - 4)}` : 'null';
        console.warn(`[NESTFINANCE_HANDOFF] Access denied for user ${maskedUid} to organization ${cleanOrgId}. Reason: ${access.denialReason || 'denied'}`);
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.denied',
          appId: 'nestfinance',
          organizationId: cleanOrgId,
          uid,
          accessSource: access.accessSource,
          protocol: 'one_time_code',
          reason: access.denialReason || 'denied',
        }).catch(() => undefined);
        return res.status(403).json({ error: 'Forbidden: Access denied to NestFinance of this organization.' });
      }

      const sessionVersion = await readCanonicalEcosystemSessionVersion(databaseInst, uid);

      // 5. Code generation (cryptographically secure base64url)
      let code = '';
      let codeHash = '';
      let success = false;
      const maxRetries = 3;

      for (let i = 0; i < maxRetries && !success; i++) {
        code = crypto.randomBytes(32).toString('base64url');
        codeHash = crypto.createHash('sha256').update(code).digest('hex');

        const docRef = databaseInst.collection('ecosystemHandoffs').doc(codeHash);
        
        try {
          await docRef.create({
            version: 1,
            appId: 'nestfinance',
            uid,
            organizationId: cleanOrgId,
            status: 'issued',
            accessSource: access.accessSource,
            sessionVersion,
            issuedAt: admin.firestore.Timestamp.now(),
            expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + 90000), // 90 seconds
            consumedAt: null
          });
          success = true;
        } catch (err: any) {
          if (err.code === 6) { // ALREADY_EXISTS code
            console.warn(`[NESTFINANCE_HANDOFF] Collision detected on hash, retrying... (${i + 1}/${maxRetries})`);
            continue;
          }
          throw err;
        }
      }

      if (!success) {
        return res.status(500).json({ error: 'Internal Server Error: Failed to generate secure handoff session.' });
      }

      // 6. Response Construction
      const cleanBaseUrl = targetUrl.endsWith('/') ? targetUrl.slice(0, -1) : targetUrl;
      const redirectUrl = `${cleanBaseUrl}/auth/handoff?code=${code}`;

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Pragma', 'no-cache');

      const maskedUid = uid ? `${uid.substring(0, 4)}...${uid.substring(uid.length - 4)}` : 'null';
      console.log(`[NESTFINANCE_HANDOFF_ISSUED] Handoff code issued successfully. appId=nestfinance, organizationId=${cleanOrgId}, source=${access.accessSource}, user=${maskedUid}`);

      try {
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.issued',
          appId: 'nestfinance',
          organizationId: cleanOrgId,
          uid,
          accessSource: access.accessSource,
          protocol: 'one_time_code',
          metadata: { handoffVersion: 1, ttlSeconds: 90 },
        });
      } catch {
        await databaseInst.collection('ecosystemHandoffs').doc(codeHash).set({
          status: 'revoked',
          revokedReason: 'AUDIT_UNAVAILABLE',
          revokedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true }).catch(() => undefined);
        return res.status(503).json({ error: 'Service Unavailable: Handoff audit unavailable.' });
      }

      return res.status(200).json({
        redirectUrl,
        expiresInSeconds: 90
      });

    } catch (err: any) {
      console.error('[NESTFINANCE_HANDOFF_ERROR] Error issuing handoff code:', err.message);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  app.post('/api/ecosystem/nestlocal/handoff/issue', express.json(), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Vary', 'Origin');

    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || Array.isArray(authHeader) || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Unauthorized: Missing or invalid authorization header.',
          code: 'UNAUTHORIZED',
          retryable: false,
        });
      }

      let decoded: any;
      try {
        decoded = await admin.auth().verifyIdToken(authHeader.slice(7));
      } catch {
        return res.status(401).json({
          error: 'Unauthorized: Invalid ID token.',
          code: 'UNAUTHORIZED',
          retryable: false,
        });
      }

      const uid = typeof decoded?.uid === 'string' ? decoded.uid.trim() : '';
      if (!uid) {
        return res.status(401).json({
          error: 'Unauthorized: Invalid ID token payload.',
          code: 'UNAUTHORIZED',
          retryable: false,
        });
      }

      const body = req.body && typeof req.body === 'object' ? req.body as any : {};
      const organizationId = typeof body.organizationId === 'string' ? body.organizationId.trim() : '';
      const supportModeRequested = body.supportMode === true;

      if (
        !organizationId ||
        organizationId.length > 256 ||
        organizationId === '.' ||
        organizationId === '..' ||
        organizationId.includes('/') ||
        organizationId.includes('\\') ||
        /[\x00-\x1F\x7F]/.test(organizationId)
      ) {
        return res.status(400).json({
          error: 'Invalid request: invalid organizationId.',
          code: 'INVALID_REQUEST',
          retryable: false,
        });
      }

      if (body.supportMode !== undefined && body.supportMode !== null && typeof body.supportMode !== 'boolean') {
        return res.status(400).json({
          error: 'Invalid request: supportMode must be a boolean.',
          code: 'INVALID_REQUEST',
          retryable: false,
        });
      }

      const databaseInst = getDb();
      if (!databaseInst) {
        return res.status(503).json({
          error: 'Service Unavailable: Database not initialized.',
          code: 'SERVICE_UNAVAILABLE',
          retryable: true,
        });
      }

      const originDecision = validateHandoffOrigin(req.headers.origin);
      if (!originDecision.allowed) {
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.origin_rejected',
          appId: 'nestlocal',
          organizationId,
          uid,
          protocol: 'one_time_code',
          reason: 'ORIGIN_NOT_ALLOWED',
        }).catch(() => undefined);

        return res.status(403).json({
          error: 'Forbidden: Request origin is not allowed.',
          code: 'ORIGIN_NOT_ALLOWED',
          retryable: false,
        });
      }

      if (originDecision.origin) {
        res.setHeader('Access-Control-Allow-Origin', originDecision.origin);
      }

      let rateLimit;
      try {
        rateLimit = await enforceHandoffRateLimit({
          db: databaseInst,
          scope: 'ecosystem_handoff_issue',
          uid,
          appId: 'nestlocal',
          organizationId,
          nowMs: Date.now(),
        });
      } catch {
        return res.status(503).json({
          error: 'Service Unavailable: Handoff protection unavailable.',
          code: 'HANDOFF_PROTECTION_UNAVAILABLE',
          retryable: true,
        });
      }

      if (!rateLimit.allowed) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.rate_limited',
          appId: 'nestlocal',
          organizationId,
          uid,
          protocol: 'one_time_code',
          reason: 'RATE_LIMITED',
        }).catch(() => undefined);

        return res.status(429).json({
          error: 'Too many handoff requests.',
          code: 'RATE_LIMITED',
          retryable: true,
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        });
      }

      const access = await resolveEcosystemAppAccess({
        uid,
        organizationId,
        appId: 'nestlocal',
        db: databaseInst,
      });

      if (!access || access.accessible !== true) {
        const reason = access?.denialReason || 'UNKNOWN_REASON';
        const retryable = reason === 'SUBSCRIPTION_NOT_FOUND' || reason === 'ENTITLEMENT_NOT_CONFIGURED';

        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.denied',
          appId: 'nestlocal',
          organizationId,
          uid,
          accessSource: access?.accessSource || 'denied',
          protocol: 'one_time_code',
          reason,
        }).catch(() => undefined);

        return res.status(403).json({
          error: 'Forbidden: Access denied to NestLocal.',
          code: 'ECOSYSTEM_ACCESS_DENIED',
          reason,
          retryable,
        });
      }

      if (supportModeRequested && !access.isGlobalAccess) {
        return res.status(403).json({
          error: 'Forbidden: Support mode is not allowed.',
          code: 'SUPPORT_MODE_FORBIDDEN',
          reason: 'SUPPORT_MODE_FORBIDDEN',
          retryable: false,
        });
      }

      const verifiedSupportMode = supportModeRequested && access.isGlobalAccess;
      const sessionVersion = await readCanonicalEcosystemSessionVersion(databaseInst, uid);
      const ttlMs = 90_000;

      let code = '';
      let codeHash = '';
      let issued = false;

      for (let attempt = 0; attempt < 3 && !issued; attempt++) {
        code = crypto.randomBytes(32).toString('base64url');
        codeHash = crypto.createHash('sha256').update(code).digest('hex');

        try {
          await databaseInst.collection('ecosystemHandoffs').doc(codeHash).create({
            version: 1,
            appId: 'nestlocal',
            uid,
            organizationId,
            status: 'issued',
            accessSource: access.accessSource,
            supportMode: verifiedSupportMode,
            sessionVersion,
            issuedAt: admin.firestore.Timestamp.now(),
            expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + ttlMs),
            consumedAt: null,
          });
          issued = true;
        } catch (error: any) {
          if (error?.code === 6) continue;
          throw error;
        }
      }

      if (!issued) {
        return res.status(500).json({
          error: 'Internal Server Error: Failed to issue handoff code.',
          code: 'HANDOFF_ISSUE_FAILED',
          retryable: true,
        });
      }

      try {
        await writeHandoffAuditEvent({
          db: databaseInst,
          eventType: 'handoff.issued',
          appId: 'nestlocal',
          organizationId,
          uid,
          accessSource: access.accessSource,
          protocol: 'one_time_code',
          metadata: {
            handoffVersion: 1,
            ttlSeconds: 90,
            supportMode: verifiedSupportMode,
          },
        });
      } catch {
        await databaseInst.collection('ecosystemHandoffs').doc(codeHash).set({
          status: 'revoked',
          revokedReason: 'AUDIT_UNAVAILABLE',
          revokedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true }).catch(() => undefined);

        return res.status(503).json({
          error: 'Service Unavailable: Handoff audit unavailable.',
          code: 'HANDOFF_AUDIT_UNAVAILABLE',
          retryable: true,
        });
      }

      return res.status(200).json({
        code,
        expiresInSeconds: Math.floor(ttlMs / 1000),
      });
    } catch (error: any) {
      console.error('[NESTLOCAL_HANDOFF_ISSUE_ERROR]', {
        code: error?.code || 'UNKNOWN',
        message: error?.message || 'unknown',
      });

      return res.status(500).json({
        error: 'Internal Server Error',
        code: 'HANDOFF_ISSUE_FAILED',
        retryable: true,
      });
    }
  });

  app.post('/api/v1/auth/ecosystem-session/revoke', express.json(), async (req, res) => {
    return revokeCurrentEcosystemSession(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getFirestore: () => {
        const database = getDb();
        if (!database) throw new Error('FIRESTORE_UNAVAILABLE');
        return database;
      },
    });
  });

  app.post('/api/ecosystem/create-handoff', express.json(), async (req, res) => {
    return handleMusicScaleHandoffRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      createCustomToken: (uid, claims) => admin.auth().createCustomToken(uid, claims),
      now: () => Date.now(),
      logger: console
    });
  });

  app.post('/api/ecosystem/access-projection', express.json(), async (req, res) => {
    return handleEcosystemAccessProjectionRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      resolveAccess: resolveEcosystemAppAccess,
      now: () => Date.now(),
      logger: console
    });
  });

  app.get('/api/ecosystem/nestjourney/workspace-projection', async (req, res) => {
    return handleNestJourneyWorkspaceProjectionRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      resolveAccess: resolveEcosystemAppAccess,
      now: () => Date.now(),
      logger: console
    });
  });

  app.get('/api/ecosystem/connect/session-context', async (req, res) => {
    return handleConnectSessionContextRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      logger: console
    });
  });

  // Read-only organization pilot; off unless explicitly enabled after homologation.
  // Does not alter any existing billing, login, checkout, or WhatsApp routes.
  app.post(['/api/ecosystem/connect/usage','/api/ecosystem/connect/usage-scope','/api/ecosystem/connect/usage-history'], express.json({ limit: '4kb' }), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, private');
    if(req.path==='/api/ecosystem/connect/usage-history'&&process.env.CONNECT_USAGE_HISTORY_READ_ENABLED!=='true')return res.status(404).json({success:false,code:'USAGE_NOT_ENABLED'});
    const allowOrganization=process.env.CONNECT_ORGANIZATION_USAGE_READ_ENABLED==='true';
    const allowNestBalance=process.env.CONNECT_NESTBALANCE_USAGE_READ_ENABLED==='true';
    if (!allowOrganization&&!allowNestBalance) {
      return res.status(404).json({ success: false, code: 'USAGE_NOT_ENABLED' });
    }
    const usageDb = getDb();
    if (!usageDb) return res.status(503).json({ success: false, code: 'USAGE_UNAVAILABLE' });
    return handleConnectUsageRead(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token, true),
      readAuthorizedLots: createConnectCommercialUsageRead(usageDb,{allowOrganization,allowNestBalance}),
      now: () => Date.now(),
      maxLots: 100,
      maxSnapshotAgeMs: 30_000,
    },req.path==='/api/ecosystem/connect/usage-scope'?'scope':req.path==='/api/ecosystem/connect/usage-history'?'history':'snapshot');
  });

  app.post('/api/ecosystem/connect/channel-grants', express.json({ limit: '8kb' }), async (req, res) => {
    return handleConnectChannelGrantCreateRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      createCustomToken: (uid, claims) => admin.auth().createCustomToken(uid, claims),
      now: () => Date.now(),
      logger: console
    });
  });

  app.post('/api/ecosystem/connect/channel-session', express.json({ limit: '8kb' }), async (req, res) => {
    return handleConnectChannelSessionRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      createCustomToken: (uid, claims) => admin.auth().createCustomToken(uid, claims),
      now: () => Date.now(),
      logger: console
    });
  });

  app.post('/api/ecosystem/connect/nestjourney/event-authority', express.raw({ type: 'application/json', limit: '4kb' }),
    createJourneyQueuedEventAuthority({
      enabled: () => process.env.NESTJOURNEY_CONNECT_FOLLOWUP_EVENTS_ENABLED === 'true',
      secret: () => process.env.NESTJOURNEY_CONNECT_SOURCE_EVENT_SECRET,
      targets: () => process.env.NESTJOURNEY_CONNECT_OPERATOR_TARGETS_JSON,
      db: () => getDb(),
    }));

  app.get('/api/ecosystem/connect/nestjourney/followup-context', async (req, res) => {
    return handleNestJourneyFollowupContextRequest(req, res, {
      verifyIdToken: (token) => admin.auth().verifyIdToken(token),
      getDb: () => db || null,
      resolveAccess: resolveEcosystemAppAccess,
      // OFF unless explicitly configured on the protected Hub backend.
      // No browser-selected tenant/recipient is ever forwarded to Connect.
      ...(process.env.NESTJOURNEY_CONNECT_FOLLOWUP_EVENTS_ENABLED === 'true'
        ? { onEligibleDueFollowup: async (event) => {
          const outcome = db ? await stageNestJourneyDue({
            db, enabled: true, source: event,
          }) : 'deferred';
          console.info('NESTJOURNEY_CONNECT_DUE_OPERATOR_EVENT:' + outcome);
        } } : {}),
      logger: console
    });
  });

  // Forçar sincronização com Stripe
  app.post('/api/v1/billing/sync', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid token' });
      }
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Token verification failed' });
      }
      const uid = decodedToken.uid;
      
      const { organizationId, sessionId, recoverOnly = false, app: requestedAppRaw } = req.body || {};
      const requestedApp: 'musicscale' | 'nestlocal' =
        requestedAppRaw === 'nestlocal' ? 'nestlocal' : 'musicscale';
      if (typeof recoverOnly !== 'boolean') {
          return res.status(400).json({ error: 'Invalid recoverOnly flag' });
      }
      if (!organizationId) {
          return res.status(400).json({ error: 'Missing organizationId' });
      }

      if (!db) {
        return res.status(500).json({ error: 'Database error' });
      }

      // 1. Resolve user organization context
      const orgContext = await resolveUserOrganizationContext(uid);
      const syncUserDoc = await db.collection('users').doc(uid).get();
      const syncUserEmail = syncUserDoc.data()?.email;
      const syncSystemRole = syncUserDoc.data()?.systemRole || 'user';
      const isSystemAdmin = canManageTenantBilling(syncSystemRole);
      const syncOrganization = orgContext.organizations?.find((o: any) => o.id === organizationId) || null;
      const syncMembership = orgContext.memberships?.find((m: any) => m.organizationId === organizationId) || syncOrganization?.membership || null;
      const syncRole = String(syncMembership?.role || syncMembership?.organizationRole || syncOrganization?.userRole || '').toLowerCase();
      const isOwner = orgContext.ownedOrganizations?.some((o: any) => o.id === organizationId) === true;
      const canSyncBilling =
        isSystemAdmin ||
        isOwner ||
        syncRole === 'owner' ||
        syncRole === 'admin' ||
        syncMembership?.permissions?.['organization.billing.manage'] === true;

      if (!canSyncBilling) {
         return res.status(403).json({ error: 'Você não tem permissão para sincronizar o faturamento desta organização.' });
      }

      let syncBillingEmail = syncUserEmail;
      if (isSystemAdmin) {
        const targetOrgDoc = await db.collection('organizations').doc(organizationId).get();
        if (!targetOrgDoc.exists) {
          return res.status(404).json({ error: 'Organização não encontrada.' });
        }
        const targetOrgData = targetOrgDoc.data() || {};
        const targetOwnerUid = String(
          targetOrgData.ownerUid ||
          targetOrgData.ownerUserId ||
          targetOrgData.ownerId ||
          targetOrgData.owner_user_id ||
          ''
        ).trim();
        if (targetOwnerUid) {
          const targetOwnerDoc = await db.collection('users').doc(targetOwnerUid).get();
          syncBillingEmail = targetOrgData.ownerEmail || (targetOwnerDoc.exists ? targetOwnerDoc.data()?.email : null) || null;
        } else {
          syncBillingEmail = targetOrgData.ownerEmail || null;
        }
      }

      const stripe = getStripe();
      const isLiveKey = process.env.STRIPE_SECRET_KEY?.startsWith('sk_live');

      // Check current subscription in Firestore
      const subDocBase = await db.collection('subscriptions').doc(organizationId).get();
      const subData = subDocBase.data();
      let customerId =
        subData?.apps?.[requestedApp]?.stripeCustomerId ||
        subData?.stripeCustomerId;
      let knownSubId =
        subData?.apps?.[requestedApp]?.stripeSubscriptionId ||
        (requestedApp === 'musicscale' ? subData?.stripeSubscriptionId : null);

      let allStripeSubs: Stripe.Subscription[] = [];

      // Validate Checkout Session
      let validatedSessionSubId: string | null = null;
      if (sessionId) {
        try {
            const session = await stripe.checkout.sessions.retrieve(sessionId);
            
            // Strong Session Validation
            const sessionOrgId = session.metadata?.organizationId;
            const sessionApp = session.metadata?.app;
            const sessionUserId = session.metadata?.userId || session.metadata?.uid || session.client_reference_id;
            
            if (sessionOrgId !== organizationId || sessionApp !== requestedApp || sessionUserId !== uid) {
                 console.error('[SYNC_SESSION_VALIDATION_FAILED]', {
                     expectedOrg: organizationId,
                     expectedApp: requestedApp
                 });
                 return res.status(403).json({ error: 'Sessão de checkout inválida ou não pertence a esta organização/usuário.' });
            }

            if (session.customer) customerId = session.customer as string;
            
            if (!session.subscription) {
                return res.status(409).json({
                  ok: false,
                  accessAllowed: false,
                  subscriptionStatus: "unknown",
                  reason: "checkout_provisioning",
                  repaired: false,
                  retryable: true
                });
            }

            const sessionSub = await stripe.subscriptions.retrieve(session.subscription as string);
            allStripeSubs.push(sessionSub);
            validatedSessionSubId = sessionSub.id;
            
        } catch (e: any) {
            console.error('[SYNC_STRIPE_SESSION_ERROR]', { errorType: e.type, statusCode: e.statusCode });
            if (e.type === 'StripeInvalidRequestError' || e.statusCode === 404 || e.statusCode === 400) {
               return res.status(400).json({
                 ok: false,
                 accessAllowed: false,
                 subscriptionStatus: "unknown",
                 reason: "invalid_checkout_session",
                 repaired: false
               });
            } else {
               return res.status(502).json({
                 ok: false,
                 accessAllowed: false,
                 subscriptionStatus: "unknown",
                 reason: "stripe_unavailable",
                 repaired: false,
                 retryable: true
               });
            }
        }
      }

      const fetchSubsForCustomer = async (cid: string) => {
        try {
          const subs = await stripe.subscriptions.list({ customer: cid, limit: 100, status: 'all' });
          return subs.data;
        } catch (e: any) {
          if (e.type === 'StripeInvalidRequestError' && (e.message.includes('No such customer') || e.message.includes('test mode') || e.message.includes('live mode'))) {
            return [];
          }
          throw e;
        }
      };

      if (customerId && allStripeSubs.length === 0) {
        if (isLiveKey && customerId.includes('test')) {
          customerId = null; 
        } else {
          allStripeSubs = await fetchSubsForCustomer(customerId);
        }
      }

      // Self-Healing Logic via email (using org context email)
      const userEmail = syncBillingEmail;
      if ((!customerId || allStripeSubs.length === 0) && userEmail) {
        const customers = await stripe.customers.list({ email: userEmail, limit: 10 });
        let potentialSubs: Stripe.Subscription[] = [];
        for (const cust of customers.data) {
           const cSubs = await fetchSubsForCustomer(cust.id);
           potentialSubs.push(...cSubs);
        }
        
        // Filter by canonical strong link
        allStripeSubs = potentialSubs.filter(s => {
          const hasOrgIdAndApp = s.metadata?.organizationId === organizationId && s.metadata?.app === requestedApp;
          const isHistorical = s.id === knownSubId;
          const isValidSession = validatedSessionSubId !== null && s.id === validatedSessionSubId;
          
          return hasOrgIdAndApp || isHistorical || isValidSession;
        });

        if (allStripeSubs.length === 0 && potentialSubs.length > 0) {
           // We found candidates but no strong link, don't overwrite with 'none', ask for repair
           return res.json({
             ok: false,
             accessAllowed: false,
             subscriptionStatus: "unknown",
             reason: "repair_required",
             repairRequired: true
           });
        }
        
        if (allStripeSubs.length > 0) {
           customerId = allStripeSubs[0].customer as string;
        }
      }

      // Final Filter to only matching subscriptions
      const matchingSubs = allStripeSubs.filter(s => {
          const hasOrgIdAndApp = s.metadata?.organizationId === organizationId && s.metadata?.app === requestedApp;
          const isHistorical = s.id === knownSubId;
          const isValidSession = validatedSessionSubId !== null && s.id === validatedSessionSubId;
          
          return hasOrgIdAndApp || isHistorical || isValidSession;
      });

      if (matchingSubs.length === 0) {
        if (recoverOnly) {
          return res.json({
            ok: true,
            organizationId,
            accessAllowed: false,
            subscriptionStatus:
              subData?.apps?.[requestedApp]?.status ||
              (requestedApp === 'musicscale' ? subData?.status : null) ||
              'unknown',
            reason: 'no_subscription_found',
            currentPeriodEnd: null,
            repaired: false,
            retryable: true
          });
        }

        if (requestedApp !== 'musicscale') {
          return res.json({
            ok: true,
            organizationId,
            app: requestedApp,
            accessAllowed: false,
            subscriptionStatus: 'none',
            reason: 'no_subscription_found',
            currentPeriodEnd: null,
            repaired: false
          });
        }

        const batch = db.batch();
        batch.set(db.collection('subscriptions').doc(organizationId), {
          status: 'none',
          stripeCustomerId: customerId || null,
          stripeSubscriptionId: null,
          trialEndsAt: null,
          currentPeriodEnd: null,
          features: { globalLibrary: false, musicScale: false },
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        
        // Only update org status, not access/apps
        batch.set(db.collection('organizations').doc(organizationId), {
          subscriptionStatus: 'none',
          'apps.musicscale.access': false,
          'apps.musicscale.status': 'none',
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        await batch.commit();

        if (isSystemAdmin) {
          await db.collection(`organizations/${organizationId}/audit_logs`).add({
            action: 'organization.billing.synced',
            actorUid: uid,
            actorSystemRole: syncSystemRole || null,
            governanceScope: 'ecosystem_global',
            organizationId,
            resultingStatus: 'none',
            timestamp: admin.firestore.FieldValue.serverTimestamp()
          });
        }
        
        return res.json({ 
           ok: true, 
           organizationId,
           accessAllowed: false,
           subscriptionStatus: 'none',
           reason: 'no_subscription_found',
           currentPeriodEnd: null,
           repaired: true
        });
      }

      // Priority ordering
      const getStatusPriority = (s: Stripe.Subscription) => {
        const endMs = (s as any).current_period_end ? (s as any).current_period_end * 1000 : 0;
        const hasFutureGrace = s.status === 'canceled' && Date.now() < endMs;
        if (s.status === 'active') return 1;
        if (s.status === 'trialing') return 2;
        if (hasFutureGrace) return 3;
        if (s.status === 'past_due' || s.status === 'incomplete') return 4;
        if (s.status === 'canceled') return 5;
        return 6;
      };

      matchingSubs.sort((a, b) => getStatusPriority(a) - getStatusPriority(b));

      // Check for conflict
      const topPriority = getStatusPriority(matchingSubs[0]);
      const validConcurrent = matchingSubs.filter(s => getStatusPriority(s) === topPriority && topPriority <= 3);
      if (validConcurrent.length > 1) {
         console.warn('[SYNC_CONFLICT_DETECTED]', { organizationId, count: validConcurrent.length });
         return res.json({
           ok: false,
           accessAllowed: false,
           subscriptionStatus: "unknown",
           reason: "repair_required",
           repairRequired: true
         });
      }

      const sub = matchingSubs[0];
      const endMs = (sub as any).current_period_end ? (sub as any).current_period_end * 1000 : 0;
      const hasAccess = ['active', 'trialing', 'trial', 'pro'].includes(sub.status) || (sub.status === 'canceled' && Date.now() < endMs);

      if (sub.status === 'active' || sub.status === 'trialing') {
        const canonicalRepair = await upsertEcosystemSubscription({
          userId: uid,
          orgId: organizationId,
          subscription: sub,
          eventCreatedTs: Math.floor(Date.now() / 1000),
          event_type: recoverOnly ? 'dashboard_recover_only' : 'billing_sync',
          userEmail: syncBillingEmail || null
        });

        return res.json({
          ok: true,
          organizationId,
          accessAllowed: true,
          subscriptionStatus: sub.status,
          reason: 'access_granted',
          currentPeriodEnd: (sub as any).current_period_end
            ? (sub as any).current_period_end * 1000
            : ((sub as any).trial_end ? (sub as any).trial_end * 1000 : null),
          repaired: canonicalRepair.skipped !== true,
          canonical: true,
          app: requestedApp
        });
      }

      if (requestedApp === 'nestlocal') {
        const canonicalRepair = await upsertEcosystemSubscription({
          userId: uid,
          orgId: organizationId,
          subscription: sub,
          eventCreatedTs: Math.floor(Date.now() / 1000),
          event_type: recoverOnly ? 'dashboard_recover_only' : 'billing_sync',
          userEmail: syncBillingEmail || null
        });

        return res.json({
          ok: true,
          organizationId,
          app: requestedApp,
          accessAllowed: hasAccess,
          subscriptionStatus: sub.status,
          reason: hasAccess ? 'access_granted' : 'subscription_inactive',
          currentPeriodEnd: (sub as any).current_period_end
            ? (sub as any).current_period_end * 1000
            : null,
          repaired: canonicalRepair.skipped !== true,
          canonical: true
        });
      }

      const currentPeriodEnd = (sub as any).current_period_end
        ? admin.firestore.Timestamp.fromMillis((sub as any).current_period_end * 1000)
        : null;
      const trialEnd = sub.trial_end ? admin.firestore.Timestamp.fromMillis(sub.trial_end * 1000) : null;
      
      const priceId = sub.items?.data?.[0]?.price?.id || null;
      const metadataPlan = sub.metadata?.plan || 'starter';
      const resolvedPlan = priceIdToMusicScalePlan(priceId) || normalizeMusicScalePlan(metadataPlan);
      const planDetails = MUSIC_SCALE_PLANS[resolvedPlan] || MUSIC_SCALE_PLANS['starter'];

      const cancelAtPeriodEnd = sub.cancel_at_period_end || false;

      const subPayload = {
        schemaVersion: 2,
        organizationId: organizationId,
        app: 'musicscale',
        status: sub.status,
        plan: resolvedPlan,
        priceId: priceId,
        stripeCustomerId: typeof sub.customer === 'string' ? sub.customer : customerId,
        stripeSubscriptionId: sub.id,
        trialEndsAt: trialEnd,
        currentPeriodEnd: currentPeriodEnd,
        cancelAtPeriodEnd: cancelAtPeriodEnd,
        limits: planDetails.limits,
        supportTier: planDetails.features.supportTier,
        features: {
          globalLibrary: hasAccess,
          musicScale: hasAccess,
          ...planDetails.features
        },
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      const batch = db.batch();
      batch.set(db.collection('subscriptions').doc(organizationId), subPayload, { merge: true });
      
      const orgPayload: any = {
        plan: resolvedPlan,
        subscriptionPlan: resolvedPlan,
        subscriptionStatus: sub.status,
        'apps.musicscale.access': hasAccess,
        'apps.musicscale.status': sub.status,
        'apps.musicscale.plan': resolvedPlan,
        'apps.musicscale.features': planDetails.features,
        'apps.musicscale.limits': planDetails.limits,
        'apps.musicscale.supportTier': planDetails.features.supportTier,
        'apps.musicscale.currentPeriodEnd': currentPeriodEnd,
        'apps.musicscale.trialEndsAt': trialEnd,
        'apps.musicscale.updatedAt': admin.firestore.FieldValue.serverTimestamp(),
        'apps.musicscale.planUpdatedAt': admin.firestore.FieldValue.serverTimestamp(),
        planUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        entitlementsVersion: 2,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      
      if (hasAccess) {
        orgPayload.enabledApps = admin.firestore.FieldValue.arrayUnion('musicscale');
      }
      
      batch.set(db.collection('organizations').doc(organizationId), orgPayload, { merge: true });

      await batch.commit();

      if (isSystemAdmin) {
        await db.collection(`organizations/${organizationId}/audit_logs`).add({
          action: 'organization.billing.synced',
          actorUid: uid,
          actorSystemRole: syncSystemRole || null,
          governanceScope: 'ecosystem_global',
          organizationId,
          resultingStatus: sub.status,
          stripeSubscriptionId: sub.id,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });
      }
      
      return res.json({ 
         ok: true, 
         organizationId,
         app: requestedApp,
         accessAllowed: hasAccess,
         subscriptionStatus: sub.status,
         reason: hasAccess ? 'access_granted' : 'subscription_inactive',
         currentPeriodEnd: (sub as any).current_period_end * 1000,
         repaired: true
      });

    } catch (err: any) {
      console.error('[SYNC_FATAL_ERROR]', err);
      res.status(500).json({ error: 'Erro na sincronização com Stripe.', details: err.message });
    }
  });

  // Admin Repair Tool
  const repairSyncHandler = async (req: express.Request, res: express.Response) => {
    try {
      console.log('[REPAIR_ROUTE_HIT]', {
        method: req.method,
        path: req.path,
        timestamp: new Date().toISOString()
      });

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Token de autenticação ausente ou inválido.' });
      }
      
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token', message: 'Falha na validação do seu token de acesso.' });
      }

      const uid = decodedToken.uid;
      const email = decodedToken.email;
      
      if (!db || !email) {
        console.error('[REPAIR_FATAL_ERROR]', { error: 'Missing params', dbReady: !!db, email });
        return res.status(400).json({ error: 'Missing params', message: 'Ocorreu um problema ao identificar os dados necessários para o sistema (email/uid).' });
      }

      console.log('[REPAIR_START]', {
        email: email,
        uid: uid,
        timestamp: new Date().toISOString()
      });

      const userDoc = await db.collection('users').doc(uid).get();
      if (!userDoc.exists) {
        console.error('[REPAIR_FATAL_ERROR]', { error: 'User not found' });
        return res.status(404).json({ error: 'User not found', message: 'Usuário não localizado no banco de dados.' });
      }
      
      const userData = userDoc.data()!;
      const orgId = userData.organizationId || uid;

      console.log('[REPAIR_FIREBASE_USER]', {
        found: true,
        uid: uid,
        organizationId: orgId,
        organizationRole: userData.organizationRole || 'unknown',
        userDocPreview: Object.keys(userData)
      });

      console.log('[REPAIR_ORG_RESOLUTION]', {
        resolvedOrgId: orgId,
        fallbackApplied: !userData.organizationId,
        expectedPath: `subscriptions/${orgId}`
      });

      let legacyDocFound = false;
      let legacyPath = '';

      const legacySubDoc = await db.collection('subscriptions').doc(uid).get();
      if (legacySubDoc.exists && orgId !== uid) {
         legacyDocFound = true;
         legacyPath = `subscriptions/${uid}`;
      }

      const stripe = getStripe();
      const customers = await stripe.customers.list({ email, limit: 1 });
      if (customers.data.length === 0) {
          console.log('[REPAIR_STRIPE_LOOKUP]', { foundCustomer: false, email });
          return res.json({ success: false, message: 'Nenhuma assinatura ou cliente localizado no Stripe.', repaired: false });
      }

      const customer = customers.data[0];
      const subs = await stripe.subscriptions.list({ customer: customer.id, limit: 10, status: 'all' });

      console.log('[REPAIR_STRIPE_LOOKUP]', {
          foundCustomer: true,
          customerId: customer.id,
          subscriptionsCount: subs.data.length,
          status: subs.data.length > 0 ? subs.data[0].status : 'none',
          plan: subs.data.length > 0 ? subs.data[0].metadata?.plan : 'none',
          trialing: subs.data.length > 0 ? subs.data[0].status === 'trialing' : false,
          active: subs.data.length > 0 ? ['active', 'trialing', 'trial', 'pro'].includes(subs.data[0].status) : false
      });

      if (subs.data.length === 0) {
          return res.json({ success: false, message: 'Seu usuário foi localizado, mas não há assinaturas ativas no momento.', repaired: false });
      }

      const s = subs.data[0];
      const hasAccess = ['active', 'trialing', 'trial', 'pro'].includes(s.status);
      const cpEnd = admin.firestore.Timestamp.fromMillis((s as any).current_period_end * 1000);
      const tEnd = s.trial_end ? admin.firestore.Timestamp.fromMillis(s.trial_end * 1000) : null;
      const plan = s.metadata?.plan || 'monthly';

      const subPayload = {
          schemaVersion: 1,
          organizationId: orgId,
          status: s.status,
          plan: plan,
          stripeCustomerId: customer.id,
          stripeSubscriptionId: s.id,
          currentPeriodEnd: cpEnd,
          trialEndsAt: tEnd,
          features: {
            globalLibrary: hasAccess,
            musicScale: hasAccess
          },
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      console.log('[REPAIR_FIRESTORE_WRITE]', {
        path: `subscriptions/${orgId}`,
        payload: subPayload,
        operation: 'set (merge)',
        success: 'pending'
      });

      const batch = db.batch();
      batch.set(db.collection('subscriptions').doc(orgId), subPayload, { merge: true });

      batch.set(db.collection('organizations').doc(orgId), {
          ownerUid: uid,
          ownerId: uid,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      batch.set(db.collection('users').doc(uid), {
          organizationId: orgId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      const memberData = {
          uid: uid,
          organizationId: orgId,
          role: 'owner',
          organizationRole: 'owner',
          permissionsVersion: CURRENT_PERMISSIONS_VERSION,
          permissions: getDefaultPermissions('owner'),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      batch.set(db.collection('organization_members').doc(`${uid}_${orgId}`), memberData, { merge: true });
      batch.set(db.collection('organizations').doc(orgId).collection('members').doc(uid), memberData, { merge: true });

      await batch.commit();

      console.log('[REPAIR_SUCCESS]', {
        organizationId: orgId,
        subscriptionStatus: s.status,
        features: subPayload.features,
        ownershipCorrected: true,
        permissionsVersion: CURRENT_PERMISSIONS_VERSION
      });

      return res.json({
         success: true,
         repaired: true,
         orgId,
         message: 'Assinatura sincronizada com sucesso.'
      });

    } catch (e: any) {
      console.error('[REPAIR_FATAL_ERROR]', {
        error: e.message,
        stack: e.stack,
        code: e.code || 'unknown'
      });
      res.status(500).json({ success: false, error: 'REPAIR_FAILED', message: e.message, code: e.code || 'unknown', step: 'sync_execution' });
    }
  };

  app.post('/api/repair/sync', express.json(), repairSyncHandler);
  app.post('/api/admin/repair-by-token', express.json(), repairSyncHandler);
  app.options('/api/admin/repair-by-token', cors()); // Ensure preflight explicit
  app.options('/api/repair/sync', cors());

  app.get('/api/repair/check', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const uid = decodedToken.uid;
      const email = decodedToken.email;
      if (!db || !email) return res.status(400).json({ error: 'Missing params' });

      // Only checking Stripe here. If local is empty but Stripe has something -> requires repair.
      const stripe = getStripe();
      const customers = await stripe.customers.list({ email, limit: 1 });
      if (customers.data.length === 0) {
          return res.json({ requiresRepair: false });
      }
      const customer = customers.data[0];
      const subs = await stripe.subscriptions.list({ customer: customer.id, limit: 1, status: 'all' });
      
      if (subs.data.length > 0) {
          return res.json({ requiresRepair: true });
      }

      return res.json({ requiresRepair: false });
    } catch (e: any) {
      console.error('[MILLIONSNEST_REPAIR_CHECK] Error:', e.message);
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/admin/repair/:email', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Token ausente.' });
      }
      
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
      }
      
      const adminUid = decodedToken.uid;
      const adminDoc = await db!.collection('users').doc(adminUid).get();
      if (!adminDoc.exists) return res.status(403).json({ error: 'Forbidden' });
      
      const adminRole = adminDoc.data()?.systemRole;
      if (adminRole !== 'ceo' && adminRole !== 'admin' && adminRole !== 'global_admin') {
        return res.status(403).json({ error: 'Forbidden', message: 'Acesso restrito.' });
      }

      const { email } = req.params;
      if (!db || !email) return res.status(400).send('Missing params');

      console.log(`[REPAIR] Inciando análise para email: ${email}`);
      const stripe = getStripe();
      const customers = await stripe.customers.list({ email, limit: 1 });
      if (customers.data.length === 0) return res.status(404).send('Customer not found in Stripe');

      const customer = customers.data[0];
      const subs = await stripe.subscriptions.list({ customer: customer.id, limit: 1, status: 'all' });
      
      const usersQuery = await db.collection('users').where('email', '==', email).limit(1).get();
      let userId = usersQuery.empty ? null : usersQuery.docs[0].id;

      if (!userId && subs.data.length > 0 && subs.data[0].metadata?.uid) {
         userId = subs.data[0].metadata.uid;
      }

      if (!userId) return res.status(404).send('User ID not found in Firestore or Stripe metadata. Please log in once.');

      let orgId = userId;
      let legacyDocFound = false;
      let legacyPath = '';

      if (!usersQuery.empty) {
        orgId = usersQuery.docs[0].data()?.organizationId || userId;
      }

      // Check for legacy doc
      const legacySubDoc = await db.collection('subscriptions').doc(userId).get();
      if (legacySubDoc.exists && orgId !== userId) {
         legacyDocFound = true;
         legacyPath = `subscriptions/${userId}`;
         console.log(`[REPAIR_DEBUG] Documento legado encontrado no path antigo: ${legacyPath}`);
      }

      let stripeStatus = 'no_subscription';
      if (subs.data.length > 0) {
        const s = subs.data[0];
        stripeStatus = s.status;
        const hasAccess = ['active', 'trialing', 'trial', 'pro'].includes(s.status);
        const cpEnd = admin.firestore.Timestamp.fromMillis((s as any).current_period_end * 1000);
        const tEnd = s.trial_end ? admin.firestore.Timestamp.fromMillis(s.trial_end * 1000) : null;
        
        console.log(`[REPAIR_DEBUG] Assinatura encontrada no Stripe: ${s.id} com status: ${s.status}`);

        const batch = db.batch();
        const subRef = db.collection('subscriptions').doc(orgId);
        
        const subPayload = {
            schemaVersion: 1,
            organizationId: orgId,
            status: s.status,
            stripeCustomerId: customer.id,
            stripeSubscriptionId: s.id,
            currentPeriodEnd: cpEnd,
            trialEndsAt: tEnd,
            plan: s.metadata?.plan || 'monthly',
            features: {
              globalLibrary: hasAccess,
              musicScale: hasAccess
            },
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        batch.set(subRef, subPayload, { merge: true });

        // Update organization
        batch.set(db.collection('organizations').doc(orgId), {
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        batch.set(db.collection('organization_members').doc(`${userId}_${orgId}`), {
            uid: userId,
            organizationId: orgId,
            role: 'owner',
            permissionsVersion: CURRENT_PERMISSIONS_VERSION,
            permissions: getDefaultPermissions('owner')
        }, { merge: true });

        // Update user
        batch.set(db.collection('users').doc(userId), {
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        await batch.commit();
        
        console.log(`[REPAIR_DEBUG] Path novo da organização centralizada: subscriptions/${orgId}`);
        console.log(`[REPAIR_DEBUG] Repair executado com sucesso e salva a estrutura correta.`);
        console.log(`[REPAIR_DEBUG] Payload final salvo: `, subPayload);

        return res.json({
          success: true,
          email,
          userId,
          orgId,
          legacyDocFound,
          legacyPath,
          customerId: customer.id,
          stripeStatus,
          repaired: true,
          message: 'Assinatura migrada e/ou consertada com sucesso.'
        });
      }

      return res.json({
        success: true,
        email,
        userId,
        orgId,
        customerId: customer.id,
        stripeStatus,
        repaired: false,
        message: 'O usuário não possui assinaturas ativas no Stripe.'
      });

    } catch (err: any) {
      console.error('[Repair Error]', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Debug Endpoint
  app.get('/api/debug/subscription-status', async (req: any, res) => {
    try {
      if (process.env.MILLIONSNEST_DEBUG_ENDPOINTS_ENABLED !== 'true') {
         return res.status(403).json({ error: 'Debug endpoints disabled' });
      }
      
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const actorDoc = await db!.collection('users').doc(decoded.uid).get();
      if (!actorDoc.exists || !isCanonicalGlobalRole(actorDoc.data()?.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const email = req.query.email as string;
      if (!db || !email) return res.status(400).json({ error: 'Missing email' });

      console.log(`[DEBUG] Investigating status for ${email}`);
      
      const stripe = getStripe();
      const customers = await stripe.customers.list({ email, limit: 1 });
      const foundStripeCustomer = customers.data.length > 0;
      
      let subs = [];
      if (foundStripeCustomer) {
         const customer = customers.data[0];
         const subsResp = await stripe.subscriptions.list({ customer: customer.id, limit: 10, status: 'all' });
         subs = subsResp.data.map(s => s.status);
      }
      
      const userSnap = await db.collection('users').where('email', '==', email).get();
      const foundUser = !userSnap.empty;
      
      let canonicalSubscriptionStatus = null;
      let appEntitlementStatus = null;
      let organizationId = null;
      const warnings: string[] = [];

      if (foundUser) {
        const userData: any = userSnap.docs[0].data();
        organizationId = userData.organizationId || userSnap.docs[0].id;
        
        const sDoc = await db.collection('subscriptions').doc(organizationId).get();
        if (sDoc.exists) {
           canonicalSubscriptionStatus = sDoc.data()?.status;
        }
        
        const oDoc = await db.collection('organizations').doc(organizationId).get();
        if (oDoc.exists) {
           appEntitlementStatus = oDoc.data()?.apps?.musicscale?.status;
           if (oDoc.data()?.subscriptionStatus === 'active' && canonicalSubscriptionStatus !== 'active') {
             warnings.push('Legacy organization.subscriptionStatus is active but canonical is not');
           }
        }
      }

      await db.collection('audit_logs').add({
        action: 'system.debug.subscription_status_accessed',
        actorUid: decoded.uid,
        targetEmail: email,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json({
        foundUser,
        foundStripeCustomer,
        subscriptionsCount: subs.length,
        statuses: subs,
        organizationId,
        canonicalSubscriptionStatus,
        appEntitlementStatus,
        warnings
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/internal/sync-stripe-products', express.json({ limit: '1kb' }), async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ error: 'Database not initialized' });
      }

      const actorDoc = await dbInstance.collection('users').doc(decodedToken.uid).get();
      if (!actorDoc.exists || !isGlobalPrivilegedRole(actorDoc.data()?.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const service = getBillingService();
      const result = await service.syncStripeToFirestore();

      await dbInstance.collection('audit_logs').add({
        action: 'billing.catalog.sync_requested',
        actorUid: decodedToken.uid,
        source: 'millionsnest_internal_api',
        success: result?.success === true,
        syncedCount: typeof result?.count === 'number' ? result.count : null,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      return res.json(result);
    } catch (e: any) {
      console.error('[Billing Sync] Fatal error:', e);
      return res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/v1/billing/products', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
      res.setHeader('Content-Type', 'application/json');
      
      const service = getBillingService();
      const result = await service.getProducts();
      
      const serialized = JSON.stringify(result);
      return res.status(200).send(serialized);
    } catch (e: any) {
      console.error('[Billing API] CRASH:', e.message);
      console.error(e.stack);
      try {
        const errPayload = JSON.stringify({
          success: false,
          error: e.message || 'Unknown error',
          details: e.stack ? String(e.stack) : ''
        });
        return res.status(500).type('application/json').send(errPayload);
      } catch (innerErr) {
        return res.status(500).type('application/json').send('{"success":false,"error":"Fatal JSON JSON Error"}');
      }
    }
  });

  app.get('/api/v1/billing/debug', async (req: any, res) => {
    try {
      if (process.env.MILLIONSNEST_DEBUG_ENDPOINTS_ENABLED !== 'true') {
        return res.status(403).json({ error: 'Debug endpoints disabled' });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ error: 'Database not initialized' });
      }

      const actorDoc = await dbInstance.collection('users').doc(decodedToken.uid).get();
      if (!actorDoc.exists || !isGlobalPrivilegedRole(actorDoc.data()?.systemRole)) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const service = getBillingService();
      
      // Try a direct firestore read to validate connection
      let firestoreStatus = 'unknown';
      let docCount = 0;
      if (dbInstance) {
        try {
          const testSnap = await dbInstance.collection('billing_products').limit(1).get();
          firestoreStatus = 'connected - query successful';
          const fullSnap = await dbInstance.collection('billing_products').get();
          docCount = fullSnap.size;
        } catch(fsError: any) {
          firestoreStatus = `error: ${fsError.message}`;
        }
      } else {
        firestoreStatus = 'No db instance initialized';
      }

      const result = await service.getDebugInfo();
      res.json({
         ...result,
         firestore_diagnostic: {
           status: firestoreStatus,
           docCount,
           projectId: process.env.FIREBASE_PROJECT_ID || 'not_set',
           hasServiceAccount: !!process.env.FIREBASE_SERVICE_ACCOUNT_BASE64
         }
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/user/organization', express.json({ limit: '32kb' }), async (req, res) => {
    try {
      const {
        orgId,
        name,
        slug,
        addressLine,
        city,
        state,
        country,
        postalCode,
        phone,
        whatsapp,
        website,
        instagram,
        locale,
        timeZone
      } = req.body || {};

      if (typeof orgId !== 'string' || !orgId.trim() || orgId.length > 256) {
        return res.status(400).json({ error: 'Organização inválida.' });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const uid = decodedToken.uid;
      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ error: 'Database not initialized' });
      }

      const [orgDocRes, actorDoc, membershipDoc] = await Promise.all([
        dbInstance.collection('organizations').doc(orgId).get(),
        dbInstance.collection('users').doc(uid).get(),
        dbInstance.collection('organizations').doc(orgId).collection('members').doc(uid).get()
      ]);

      if (!orgDocRes.exists) {
        return res.status(404).json({ error: 'Organização não encontrada.' });
      }

      const currentOrgData = orgDocRes.data() || {};
      const actorData = actorDoc.exists ? actorDoc.data() || {} : {};
      const membershipData = membershipDoc.exists ? membershipDoc.data() || {} : {};
      const actorIsOwner =
        currentOrgData.ownerUid === uid ||
        currentOrgData.ownerId === uid ||
        currentOrgData.ownerUserId === uid ||
        currentOrgData.owner_user_id === uid;
      const membershipRole = String(membershipData.role || membershipData.organizationRole || '').toLowerCase();
      const canUpdateSettings =
        isGlobalPrivilegedRole(actorData.systemRole) ||
        actorIsOwner ||
        membershipRole === 'owner' ||
        membershipRole === 'admin' ||
        membershipData.permissions?.['organization.settings.update'] === true;

      if (!canUpdateSettings) {
        return res.status(403).json({ error: 'Você não possui permissão para alterar esta organização.' });
      }

      const updateData: any = {
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };

      const normalizeText = (value: unknown, maxLength: number): string | null => {
        if (value === undefined) return null;
        if (typeof value !== 'string') throw new Error('INVALID_FIELD');
        return value.trim().slice(0, maxLength);
      };

      if (name !== undefined) {
        if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) {
          return res.status(400).json({ error: 'Informe um nome válido para a organização.' });
        }
        updateData.name = name.trim();
        updateData.displayName = name.trim();
      }

      let oldSlug: string | null = currentOrgData.slug || null;
      if (slug !== undefined) {
        if (typeof slug !== 'string') {
          return res.status(400).json({ error: 'Endereço público inválido.' });
        }

        const cleanSlug = slug.trim().toLowerCase();
        if (!cleanSlug) {
          updateData.slug = null;
        } else {
          const slugRegex = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
          if (!slugRegex.test(cleanSlug) || cleanSlug.includes('--')) {
            return res.status(400).json({ error: 'Formato de link inválido.' });
          }

          const RESERVED_PUBLIC_ROUTES = [
            'login', 'dashboard', 'pricing', 'checkout', 'invite', 'join',
            'start', 'admin', 'api', 'support', 'billing', 'apps', 'settings',
            'termos-de-uso', 'politica-de-privacidade', 'politicas-de-reembolso',
            'politicas-de-cancelamento', 'upgrade', 'org', 'organizations',
            'musicscale', 'millionsnest'
          ];
          if (RESERVED_PUBLIC_ROUTES.includes(cleanSlug)) {
            return res.status(400).json({ error: 'Este endereço é reservado. Escolha outro.' });
          }

          const indexRef = dbInstance.collection('organizationSlugs').doc(cleanSlug);
          const indexDoc = await indexRef.get();
          if (indexDoc.exists && indexDoc.data()?.organizationId !== orgId) {
            return res.status(409).json({ error: 'Este endereço já está em uso.' });
          }

          if (!indexDoc.exists) {
            const slugQuery = await dbInstance.collection('organizations').where('slug', '==', cleanSlug).limit(2).get();
            const collision = slugQuery.docs.find(existingDoc => existingDoc.id !== orgId);
            if (collision) {
              return res.status(409).json({ error: 'Este endereço já está em uso.' });
            }
          }

          updateData.slug = cleanSlug;
        }
      }

      try {
        const normalizedAddressLine = normalizeText(addressLine, 160);
        const normalizedCity = normalizeText(city, 80);
        const normalizedState = normalizeText(state, 80);
        const normalizedCountry = normalizeText(country, 80);
        const normalizedPostalCode = normalizeText(postalCode, 24);
        const normalizedPhone = normalizeText(phone, 40);
        const normalizedWhatsapp = normalizeText(whatsapp, 40);
        const normalizedInstagram = normalizeText(instagram, 120);
        let normalizedWebsite = normalizeText(website, 240);

        if (normalizedWebsite) {
          if (!/^https?:\/\//i.test(normalizedWebsite)) normalizedWebsite = `https://${normalizedWebsite}`;
          let parsedWebsite: URL;
          try {
            parsedWebsite = new URL(normalizedWebsite);
          } catch {
            return res.status(400).json({ error: 'Informe um site válido.' });
          }
          if (!['http:', 'https:'].includes(parsedWebsite.protocol)) {
            return res.status(400).json({ error: 'Informe um site válido.' });
          }
          normalizedWebsite = parsedWebsite.toString();
        }

        if (locale !== undefined) {
          if (!['pt-BR', 'en', 'es'].includes(locale)) {
            return res.status(400).json({ error: 'Idioma inválido.' });
          }
          updateData.locale = locale;
        }

        if (timeZone !== undefined) {
          if (typeof timeZone !== 'string' || timeZone.length > 80) {
            return res.status(400).json({ error: 'Fuso horário inválido.' });
          }
          try {
            new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
          } catch {
            return res.status(400).json({ error: 'Fuso horário inválido.' });
          }
          updateData.timeZone = timeZone;
        }

        const optionalFields: Array<[string, string | null]> = [
          ['addressLine', normalizedAddressLine],
          ['city', normalizedCity],
          ['state', normalizedState],
          ['country', normalizedCountry],
          ['postalCode', normalizedPostalCode],
          ['phone', normalizedPhone],
          ['whatsapp', normalizedWhatsapp],
          ['website', normalizedWebsite],
          ['instagram', normalizedInstagram]
        ];
        optionalFields.forEach(([key, value]) => {
          if (value !== null) updateData[key] = value;
        });

        const anyAddressFieldChanged =
          addressLine !== undefined ||
          city !== undefined ||
          state !== undefined ||
          country !== undefined ||
          postalCode !== undefined;
        if (anyAddressFieldChanged) {
          updateData.address = {
            street: normalizedAddressLine ?? currentOrgData.address?.street ?? '',
            city: normalizedCity ?? currentOrgData.address?.city ?? '',
            state: normalizedState ?? currentOrgData.address?.state ?? '',
            country: normalizedCountry ?? currentOrgData.address?.country ?? '',
            zip: normalizedPostalCode ?? currentOrgData.address?.zip ?? ''
          };
        }
      } catch (error: any) {
        if (error?.message === 'INVALID_FIELD') {
          return res.status(400).json({ error: 'Um dos campos informados é inválido.' });
        }
        throw error;
      }

      const batch = dbInstance.batch();
      const orgRef = dbInstance.collection('organizations').doc(orgId);
      batch.set(orgRef, updateData, { merge: true });

      if (slug !== undefined && updateData.slug) {
        batch.set(dbInstance.collection('organizationSlugs').doc(updateData.slug), {
          organizationId: orgId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      }

      if (oldSlug && slug !== undefined && updateData.slug !== oldSlug) {
        batch.set(dbInstance.collection('organizationSlugRedirects').doc(oldSlug), {
          organizationId: orgId,
          currentSlug: updateData.slug || null,
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        batch.delete(dbInstance.collection('organizationSlugs').doc(oldSlug));
      }

      const auditRef = orgRef.collection('audit_logs').doc();
      batch.set(auditRef, {
        action: 'organization.updated',
        actorUid: uid,
        actorSystemRole: actorData.systemRole || null,
        governanceScope: canManageTenantSettings(actorData.systemRole) ? 'ecosystem_global' : 'organization',
        changedFields: Object.keys(updateData).filter(key => key !== 'updatedAt'),
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      await batch.commit();

      return res.json({ success: true, organizationId: orgId });
    } catch (e: any) {
      console.error('[OrganizationProfile] Update failed', e);
      return res.status(500).json({ error: 'Não foi possível atualizar a organização.' });
    }
  });

  app.post('/api/v1/organizations/:organizationId/logo', express.json({ limit: '512kb' }), async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      } catch {
        return res.status(401).json({ success: false, error: 'Invalid token' });
      }

      const organizationId = String(req.params.organizationId || '').trim();
      if (!organizationId || organizationId.length > 256 || organizationId.includes('/') || organizationId.includes('\\')) {
        return res.status(400).json({ success: false, error: 'Organização inválida.' });
      }

      const dbInstance = getDb();
      if (!dbInstance) {
        return res.status(503).json({ success: false, error: 'Database not initialized' });
      }

      const [orgSnap, actorSnap, memberSnap] = await Promise.all([
        dbInstance.collection('organizations').doc(organizationId).get(),
        dbInstance.collection('users').doc(decodedToken.uid).get(),
        dbInstance.collection('organizations').doc(organizationId).collection('members').doc(decodedToken.uid).get()
      ]);

      if (!orgSnap.exists) {
        return res.status(404).json({ success: false, error: 'Organização não encontrada.' });
      }

      const orgData = orgSnap.data() || {};
      const actorData = actorSnap.exists ? actorSnap.data() || {} : {};
      const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
      const actorIsOwner =
        orgData.ownerUid === decodedToken.uid ||
        orgData.ownerId === decodedToken.uid ||
        orgData.ownerUserId === decodedToken.uid ||
        orgData.owner_user_id === decodedToken.uid;
      const role = String(memberData.role || memberData.organizationRole || '').toLowerCase();
      const allowed =
        isGlobalPrivilegedRole(actorData.systemRole) ||
        actorIsOwner ||
        role === 'owner' ||
        role === 'admin' ||
        memberData.permissions?.['organization.settings.update'] === true;

      if (!allowed) {
        return res.status(403).json({ success: false, error: 'Você não possui permissão para alterar a logo.' });
      }

      const { base64, contentType } = req.body || {};
      if (typeof base64 !== 'string' || typeof contentType !== 'string') {
        return res.status(400).json({ success: false, error: 'Imagem inválida.' });
      }
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(contentType)) {
        return res.status(400).json({ success: false, error: 'Use uma imagem PNG, JPG ou WebP.' });
      }
      if (!/^[A-Za-z0-9+/=\r\n]+$/.test(base64)) {
        return res.status(400).json({ success: false, error: 'Imagem inválida.' });
      }

      const buffer = Buffer.from(base64, 'base64');
      if (!buffer.length || buffer.length > 260 * 1024) {
        return res.status(413).json({ success: false, error: 'A imagem ficou muito grande. Escolha uma imagem mais simples.' });
      }

      const dataUrl = `data:${contentType};base64,${buffer.toString('base64')}`;
      const orgRef = dbInstance.collection('organizations').doc(organizationId);
      const batch = dbInstance.batch();
      batch.set(orgRef, {
        logo: dataUrl,
        logoStoragePath: admin.firestore.FieldValue.delete(),
        logoUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      batch.set(orgRef.collection('audit_logs').doc(), {
        action: 'organization.logo.updated',
        actorUid: decodedToken.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      await batch.commit();

      return res.json({ success: true, logo: dataUrl });
    } catch (error: any) {
      console.error('[OrganizationLogo] Upload failed', error);
      return res.status(500).json({ success: false, error: 'Não foi possível atualizar a logo.' });
    }
  });

  app.post('/api/v1/billing/validate-coupon', async (req, res) => {
    try {
      const { code } = req.body;
      if (!code) return res.status(400).json({ error: 'Code is required' });

      const isMock = process.env.STRIPE_SECRET_KEY === undefined;
      if (isMock) {
         return res.json({ valid: true, id: 'mock_promo', percentOff: 20 });
      }

      const stripe = getStripe();
      // list promotion codes by the code string
      const promos = await stripe.promotionCodes.list({ code, active: true, limit: 1 });
      
      if (promos.data.length === 0) {
          return res.status(404).json({ error: 'Cupom inválido ou expirado.' });
      }

      const promo = promos.data[0];
      const coupon = (promo as any).coupon;

      if (!coupon || !coupon.valid) {
          return res.status(400).json({ error: 'Este cupom não é mais válido.' });
      }

      res.json({
         valid: true,
         id: promo.id,
         percentOff: coupon.percent_off,
         amountOff: coupon.amount_off ? coupon.amount_off / 100 : null,
         currency: coupon.currency,
         duration: coupon.duration
      });
    } catch (e: any) {
      console.error('[Validate Coupon] Error:', e.message);
      res.status(500).json({ error: 'Erro ao validar cupom.' });
    }
  });

  app.get('/api/admin/billing/musicscale-entitlement-diagnostics', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      
      const userRef = await db!.collection('users').doc(decoded.uid).get();
      const userData = userRef.data();
      
      if (!userData || !isCanonicalGlobalRole(userData.systemRole)) {
         return res.status(403).json({ error: 'Forbidden' });
      }

      const orgId = req.query.orgId as string;
      if (!orgId) return res.status(400).json({ error: 'orgId is required' });

      const subscriptionRef = await db!.collection('subscriptions').doc(orgId).get();
      const subscriptionData = subscriptionRef.data();

      const orgRef = await db!.collection('organizations').doc(orgId).get();
      const orgData = orgRef.data();

      if (!orgData) {
        return res.status(404).json({ error: 'Organization not found', exists: false });
      }

      const msApp = orgData.apps?.musicscale || {};

      const subStatus = subscriptionData?.status;
      const msStatus = msApp.status;

      let reason = 'NO_CANONICAL_ENTITLEMENT';
      let accessWouldBeAllowedByMusicScale = false;

      if (subStatus === 'active') {
        accessWouldBeAllowedByMusicScale = true;
        reason = 'SUBSCRIPTION_ACTIVE';
      } else if (subStatus === 'trialing') {
        accessWouldBeAllowedByMusicScale = true;
        reason = 'SUBSCRIPTION_TRIALING';
      } else if (msStatus === 'active') {
        accessWouldBeAllowedByMusicScale = true;
        reason = 'APP_ENTITLEMENT_ACTIVE';
      } else if (msStatus === 'trialing') {
        accessWouldBeAllowedByMusicScale = true;
        reason = 'APP_ENTITLEMENT_TRIALING';
      } else if (orgData.subscriptionStatus === 'active' || msApp.access === true) {
        reason = 'LEGACY_ONLY_IGNORED';
      }

      const warnings = [];
      if (orgData.subscriptionStatus === 'active' && !accessWouldBeAllowedByMusicScale) {
        warnings.push('Legacy subscriptionStatus is active, but canonical status is not.');
      }
      if (msApp.access === true && !accessWouldBeAllowedByMusicScale) {
        warnings.push('Legacy apps.musicscale.access is true, but canonical status is not.');
      }

      return res.json({
        orgId,
        exists: true,
        canonicalSources: {
          'subscriptions.status': subscriptionData?.status || null,
          'subscriptions.plan': subscriptionData?.plan || null,
          'subscriptions.currentPeriodEnd': subscriptionData?.currentPeriodEnd || null,
          'organizations.apps.musicscale.status': msApp.status || null,
          'organizations.apps.musicscale.plan': msApp.plan || null,
          'organizations.apps.musicscale.currentPeriodEnd': msApp.currentPeriodEnd || null,
        },
        ignoredLegacySources: {
          'organizations.subscriptionStatus': orgData.subscriptionStatus || null,
          'organizations.status': orgData.status || null,
          'organizations.plan': orgData.plan || null,
          'organizations.apps.musicscale.access': msApp.access !== undefined ? msApp.access : null,
        },
        accessWouldBeAllowedByMusicScale,
        reason,
        warnings
      });

    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/admin/stripe/validate-catalog', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
         return res.status(401).json({ error: 'Unauthorized' });
      }

      try {
         const decodedToken = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
         const userDoc = await db!.collection('users').doc(decodedToken.uid).get();
         if (!userDoc.exists) return res.status(403).json({ error: 'Forbidden. User not found.' });
         const systemRole = userDoc.data()?.systemRole;
         if (!isGlobalPrivilegedRole(systemRole)) {
             return res.status(403).json({ error: 'Forbidden. Admin/CEO only.' });
         }
      } catch (e) {
         return res.status(401).json({ error: 'Invalid token' });
      }

      console.log(`[Stripe Validation] Running validation against Stripe...`);
      const { PRODUCT_CATALOG } = await import('./src/lib/pricingCatalog.js');
      const stripe = getStripe();
      
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;
      if (isMock) {
         return res.json({ error: "No STRIPE_SECRET_KEY" });
      }

      const results = [];

      for (const item of PRODUCT_CATALOG) {
         const envVal = process.env[item.envKey];
         let status = 'OK';
         let valid = true;
         let stripePrice = null;

         if (!envVal || envVal.startsWith('mock_')) {
            status = 'MISSING_STRIPE_PRICE';
            valid = false;
         } else {
            try {
               stripePrice = await stripe.prices.retrieve(envVal, { expand: ['product'] });
               
               if (!stripePrice.active) {
                 status = 'INACTIVE_PRICE';
                 valid = false;
               } else if (stripePrice.currency.toLowerCase() !== 'brl') {
                 status = 'CURRENCY_MISMATCH';
                 valid = false;
               } else if (item.type === 'plan' && stripePrice.type !== 'recurring') {
                 status = 'INTERVAL_MISMATCH';
                 valid = false;
               } else if (item.type === 'addon' && stripePrice.type === 'recurring') {
                 status = 'INTERVAL_MISMATCH';
                 valid = false;
               } else if (item.priceInCents !== stripePrice.unit_amount) {
                 status = 'PRICE_MISMATCH';
                 valid = false;
               } else if (stripePrice.product && typeof stripePrice.product !== 'string') {
                  const prod = stripePrice.product as Stripe.Product;
                  if (!prod.active) {
                     status = 'INACTIVE_PRODUCT';
                     valid = false;
                  }
               }

            } catch (err: any) {
               status = 'NOT_FOUND_IN_STRIPE';
               valid = false;
            }
         }

         results.push({
            name: item.name,
            lookupKey: item.lookupKey,
            envKey: item.envKey,
            stripePriceId: envVal ? `${envVal.substring(0, 8)}...` : null,
            stripeProductId: stripePrice && typeof stripePrice.product !== 'string' ? `${stripePrice.product.id.substring(0, 8)}...` : null,
            expectedPriceInCents: item.priceInCents,
            stripePriceInCents: stripePrice ? stripePrice.unit_amount : null,
            interval: item.interval,
            status,
            valid
         });
      }

      const mode = process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ? 'live' : 'test';

      return res.json({
         environment: mode,
         totalItems: PRODUCT_CATALOG.length,
         results
      });

    } catch (err: any) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Server-certified offer visibility; the Checkout POST still enforces
  // the actual transactional limit and verifies the live Stripe coupon.
  app.get('/api/v1/billing/nestlocal/founders/offer',async(req:any,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    try{
      const auth=String(req.headers.authorization||'');
      if(!auth.startsWith('Bearer '))return res.status(401).json({error:'UNAUTHORIZED'});
      const token=await admin.auth().verifyIdToken(auth.slice(7));
      const orgId=String(req.query.organizationId||'');
      if(!/^[A-Za-z0-9_-]{1,128}$/.test(orgId)||!db)return res.status(400).json({error:'INVALID_ORGANIZATION'});
      const context=await resolveUserOrganizationContext(token.uid);
      if(!context.ownedOrganizations.some((org:any)=>org.id===orgId))
        return res.status(403).json({error:'FOUNDERS_REQUIRES_OWNER'});
      const sub=await db.collection('subscriptions').doc(orgId).get();
      const history=sub.data()?.apps?.nestlocal;
      if(history?.stripeSubscriptionId||['active','past_due','canceled','trialing'].includes(String(history?.status||'')))
        return res.json({available:false,reason:'existing_subscription'});
      const offer=await readNestLocalFoundersOffer({db,organizationId:orgId,uid:token.uid});
      const catalog=await getBillingService().getProducts();
      const validPlans=catalog.plans.filter(p=>p.app==='nestlocal'&&!p.id.startsWith('mock_'));
      if(validPlans.length!==3)return res.json({available:false,reason:'catalog_not_certified'});
      return res.json({...offer,plans:NESTLOCAL_COMMERCIAL_V2_PROPOSED});
    }catch(error){
      console.warn('[NESTLOCAL_FOUNDERS_OFFER]',(error as any)?.code||'UNAVAILABLE');
      return res.status(503).json({available:false,error:'FOUNDERS_OFFER_UNAVAILABLE'});
    }
  });

  app.post('/api/v1/billing/unified-checkout', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
      }
      
      const { planLookupKey, addonLookupKeys, promoCodeId } = req.body;
      const wantsNestLocalFounders = req.body?.useFoundersOffer === true;
      const userId = decodedToken.uid;
      const email = decodedToken.email || req.body.email;

      if (!userId || !email) {
        res.status(400).json({ error: 'Missing userId or email' });
        return;
      }

      console.log(`[Unified Checkout] Creating checkout session for user ${userId}`);

      const service = getBillingService();
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;

      if (isMock) {
         console.error('[Unified Checkout] STRIPE_SECRET_KEY env variable is missing');
         res.status(400).json({ error: 'A Chave do Stripe não está configurada (Modo Mock).' });
         return;
      }

      const stripe = getStripe();
      const productsReq = await service.getProducts();
      const allProds = [...productsReq.plans, ...productsReq.addons];
      const selectedPlan = planLookupKey
        ? productsReq.plans.find(product => product.lookupKey === planLookupKey)
        : null;
      const requestedApp = String(req.body?.app || selectedPlan?.app || '').toLowerCase();
      if (requestedApp !== 'musicscale' && requestedApp !== 'nestlocal') {
        return res.status(400).json({ error: 'Aplicativo desconhecido. Selecione um produto válido.' });
      }
      const appId: 'musicscale' | 'nestlocal' = requestedApp;
      if (!selectedPlan || selectedPlan.app !== appId) {
        return res.status(400).json({ error: 'O plano selecionado não pertence ao aplicativo informado.' });
      }

      const line_items: any[] = [];

      // Find plan price
      if (planLookupKey) {
        const planPriceId = await service.getOrCreatePriceByLookupKey(planLookupKey);
        if (planPriceId) {
          line_items.push({ price: planPriceId, quantity: 1 });
        } else {
          res.status(400).json({ error: `Plano ${planLookupKey} não encontrado no sistema.` });
          return;
        }
      }

      // Find addon prices
      if (addonLookupKeys && Array.isArray(addonLookupKeys)) {
        for (const addonKey of addonLookupKeys) {
          const addon = productsReq.addons.find(product => product.lookupKey === addonKey);
          if (!addon || addon.app !== appId) {
            return res.status(400).json({ error: `Addon ${addonKey} não pertence ao aplicativo selecionado.` });
          }
          const addonPriceId = await service.getPriceByLookupKey(addonKey);
          if (addonPriceId) {
            line_items.push({ price: addonPriceId, quantity: 1 });
          } else {
            res.status(400).json({ error: `Addon ${addonKey} não encontrado.` });
            return;
          }
        }
      }

      if (line_items.length === 0) {
        res.status(400).json({ error: 'Nenhum item selecionado para o checkout.' });
        return;
      }

      // Find customer
      let customerId: string | undefined;
      let orgId = userId;
      let hasTrialHistory = false;
      let foundersOwnerAuthorized = false;

      if (db) {
         const orgContext = await resolveUserOrganizationContext(userId);
         const userDoc = await db.collection('users').doc(userId).get();
         if (userDoc.exists) {
            customerId = userDoc.data()?.stripeCustomerId;
         }
         const requestedOrganizationId = typeof req.body?.organizationId === 'string' ? req.body.organizationId.trim() : '';
         const requestedOrganization = requestedOrganizationId
           ? orgContext.organizations.find((organization: any) => organization.id === requestedOrganizationId)
           : null;
         if (requestedOrganizationId && !requestedOrganization) {
           return res.status(403).json({ error: 'A organização informada não pertence ao contexto autenticado.' });
         }
         orgId = requestedOrganizationId || orgContext.primaryOrganizationId || orgContext.activeOrganizationId || (userDoc.exists ? userDoc.data()?.organizationId : null) || userId;
         
         const isOwner = orgContext.ownedOrganizations.some((org: any) => org.id === orgId);
         foundersOwnerAuthorized=isOwner;
         const membership = orgContext.memberships.find((m: any) => m.organizationId === orgId);
         const hasBillingPerm = membership?.permissions?.['organization.billing.manage'] === true || membership?.role === 'owner' || membership?.role === 'admin';
         const systemRole = userDoc.data()?.systemRole;
         const isGlobalAdmin = canManageTenantBilling(systemRole);
         
         if (!isOwner && !hasBillingPerm && isGlobalAdmin) {
           return res.status(409).json({
             error: 'A governança global pode administrar a assinatura existente, mas uma nova contratação deve ser concluída pelo responsável financeiro da organização.',
             code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER'
           });
         }
         if (!isOwner && !hasBillingPerm && !isGlobalAdmin) {
           return res.status(403).json({ error: 'Você não tem permissão para gerenciar o faturamento desta organização.' });
         }
         
         const subDoc = await db.collection('subscriptions').doc(orgId).get();
         if (subDoc.exists) {
            const subData = subDoc.data() || {};
            const appSubscription = subData.apps?.[appId] || (appId === 'musicscale' ? subData : {});
            if (!customerId) customerId = appSubscription.stripeCustomerId || subData.stripeCustomerId;

            // Commercial rule: one 7-day evaluation per organization lifetime.
            // Older records did not always persist `trialUsed`, so any canonical
            // Stripe subscription identity or materialized subscription lifecycle
            // is sufficient proof that this organization has already subscribed.
            const priorStatus = String(appSubscription.status || '').toLowerCase().trim();
            const materializedStatuses = new Set([
              'active',
              'trialing',
              'trial',
              'canceled',
              'cancelled',
              'past_due',
              'unpaid',
              'incomplete',
              'incomplete_expired',
              'expired',
              'paused',
            ]);

            if (
              appSubscription.trialUsed === true ||
              Boolean(appSubscription.stripeSubscriptionId) ||
              materializedStatuses.has(priorStatus)
            ) {
              hasTrialHistory = true;
            }
         }
      }

      if (!customerId && email) {
        const customers = await stripe.customers.list({ email, limit: 1 });
        if (customers.data.length > 0) {
           customerId = customers.data[0].id;
        }
      }

      // Protect internal-trial history across feature-flag rollback and checkout entrypoints.
      if ((appId === 'nestlocal' || appId === 'musicscale') && !db) {
        return res.status(503).json({ error: 'Não foi possível verificar o histórico de avaliação. Tente novamente.' });
      }
      const internalTrialConsumed = (appId === 'nestlocal' || appId === 'musicscale') && db
        ? await hasConsumedHubTrial(db, orgId, appId) : false;
      const eligibility = await resolveSubscriptionPurchaseEligibility(stripe, db, orgId, customerId, appId, (appId === 'nestlocal' && nestLocalTrialEnabledForOrganization(orgId)) || (appId === 'musicscale' && musicScaleTrialEnabledForOrganization(orgId)));

      if (planLookupKey) {
        if (eligibility.decision === 'block_duplicate') {
          return res.status(409).json({ 
            ok: false, 
            checkoutCreated: false,
            decision: eligibility.decision,
            reason: eligibility.reason,
            managementUrl: eligibility.managementUrl,
            accessUntil: eligibility.accessUntil,
            repairRequired: eligibility.repairRequired,
            error: 'Sua assinatura já está ativa. Você pode gerenciá-la na área de assinatura.',
            orgId: eligibility.orgId
          });
        }

        if (eligibility.decision === 'resume_existing') {
          return res.status(409).json({
            ok: false,
            checkoutCreated: false,
            decision: eligibility.decision,
            reason: eligibility.reason,
            managementUrl: eligibility.managementUrl,
            accessUntil: eligibility.accessUntil,
            error: 'Sua assinatura ainda pode ser mantida sem criar uma nova contratação.'
          });
        }

        if (eligibility.decision === 'regularize_existing') {
          return res.status(409).json({
            ok: false,
            checkoutCreated: false,
            decision: eligibility.decision,
            reason: eligibility.reason,
            managementUrl: eligibility.managementUrl,
            accessUntil: eligibility.accessUntil,
            error: 'Existe um pagamento pendente nesta assinatura. Regularize-o antes de contratar novamente.'
          });
        }

        if (eligibility.reason === 'previous_subscription_expired') {
          hasTrialHistory = true; // A prior MusicScale subscription exists, so no second trial.
        }
      }

      // Promotional checkout is opt-in and fails closed: never silently charge
      // the full regular price when the user selected Founders.
      let foundersReservation: null|{organizationId:string;uid:string;tier:string;newlyReserved:boolean}=null;
      let foundersCouponId:string|null=null;
      if(wantsNestLocalFounders){
        if(appId!=='nestlocal'||promoCodeId||!db||!foundersOwnerAuthorized||!selectedPlan?.tier||
           eligibility.decision!=='allow_new_subscription')
          return res.status(409).json({error:'FOUNDERS_NOT_ELIGIBLE'});
        const tier=String(selectedPlan.tier);
        if(!['essential','growth','pro'].includes(tier))
          return res.status(400).json({error:'FOUNDERS_PLAN_INVALID'});
        try{
          const reservation=await reserveNestLocalFoundersOffer({
            db,organizationId:orgId,uid:userId,tier:tier as 'essential'|'growth'|'pro'});
          if(!reservation.ok)return res.status(409).json({error:'FOUNDERS_NOT_AVAILABLE'});
          foundersReservation={organizationId:orgId,uid:userId,tier,newlyReserved:reservation.reason==='reserved'};
          const price=await stripe.prices.retrieve(line_items[0].price,{expand:['product']});
          const coupon=await stripe.coupons.retrieve(reservation.couponId);
          if(!validateFoundersCoupon(coupon as any,tier,
              typeof price.product==='object'?price.product.id:String(price.product),price.livemode)||
             price.active!==true||price.currency!=='brl'||price.recurring?.interval!=='month'||
             price.metadata?.app!=='nestlocal'||price.metadata?.tier!==tier){
            if(foundersReservation.newlyReserved)
              await releaseFailedNestLocalFoundersReservation({db,organizationId:orgId,uid:userId,tier});
            return res.status(409).json({error:'FOUNDERS_PRICE_MISMATCH'});
          }
          foundersCouponId=reservation.couponId;
        }catch(error){
          if(foundersReservation?.newlyReserved)
            await releaseFailedNestLocalFoundersReservation({db,organizationId:orgId,uid:userId,tier}).catch(()=>{});
          console.error('[NestLocalFoundersCheckout]',(error as any)?.code||'UNAVAILABLE');
          return res.status(503).json({error:'FOUNDERS_TEMPORARILY_UNAVAILABLE'});
        }
      }

      // We only pass subscription data if there's at least one recurring item. Check prices.
      let hasRecurring = false;
      const sessionArgs: any = {
        line_items,
        client_reference_id: userId,
        integration_identifier: 'millionsnest_kxqvjzpt',
        success_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/dashboard/billing/success?session_id={CHECKOUT_SESSION_ID}&app=${appId}`,
        cancel_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/checkout?app=${appId}&plan=${encodeURIComponent(planLookupKey)}`,
      };

      if (foundersCouponId) {
        sessionArgs.discounts = [{ coupon: foundersCouponId }];
        sessionArgs.allow_promotion_codes = undefined;
      } else if (promoCodeId) {
        sessionArgs.discounts = [{ promotion_code: promoCodeId }];
        sessionArgs.allow_promotion_codes = undefined;
      } else {
        sessionArgs.allow_promotion_codes = true;
      }

      // Determine mode based on recurring vs one-time
      // Stripe requires 'subscription' mode if there is AT LEAST ONE recurring price.
      // If we mix one-time and recurring, it MUST be 'subscription' mode.
      const lookupKeys = [planLookupKey, ...(addonLookupKeys || [])].filter(Boolean);
      for (const key of lookupKeys) {
        const p = allProds.find(x => x.lookupKey === key);
        if (p && p.interval && p.interval !== 'one_time') {
          hasRecurring = true;
          break;
        }
      }

      if (hasRecurring) {
        sessionArgs.mode = 'subscription';
        sessionArgs.subscription_data = {
          metadata: {
            uid: userId,
            userId: userId,
            organizationId: orgId,
            plan: planLookupKey || 'unknown',
            app: appId,
            productId: planLookupKey || 'unknown',
            source: 'millionsnest_site',
            ...(foundersCouponId?{foundersCampaign:'2026',foundersCouponId}:{}),
          }
        };
        // No new Stripe trial: evaluation is issued separately by the Hub.

        if (eligibility.decision === 'allow_new_subscription' && eligibility.hasResidualAccess && eligibility.accessUntil) {
          const endMs = new Date(eligibility.accessUntil).getTime();
          if (endMs > Date.now()) {
            // Preserve an already-paid residual period; this is not a new evaluation.
            sessionArgs.subscription_data.trial_end = Math.floor(endMs / 1000);
            sessionArgs.subscription_data.trial_period_days = undefined;
          }
        }
      } else {
        sessionArgs.mode = 'payment';
      }

      // Global metadata
      sessionArgs.metadata = {
        uid: userId,
        userId: userId,
        organizationId: orgId,
        unified_checkout: 'true',
        plan: planLookupKey || 'none',
        app: appId,
        appId,
        source: 'millionsnest_site',
        ...(foundersCouponId?{foundersCampaign:'2026',foundersCouponId}:{}),
        addons: addonLookupKeys ? addonLookupKeys.join(',') : ''
      };

      if (customerId) {
         sessionArgs.customer = customerId;
      } else {
         sessionArgs.customer_email = email;
      }

      const accessUntilStr = eligibility.decision === 'allow_new_subscription' ? (eligibility.accessUntil || 'no_access') : 'no_access';
      const idempotencyKey = crypto.createHash('sha256').update(
        `unified-checkout_policy${ECOSYSTEM_TRIAL_POLICY_VERSION}_${orgId}_${appId}_${planLookupKey || 'none'}_${addonLookupKeys ? addonLookupKeys.join(',') : ''}_${accessUntilStr}${appId==='nestlocal'?'_'+(foundersCouponId||promoCodeId||'regular'):''}`
      ).digest('hex');

      let session:Stripe.Checkout.Session;
      try{
        session=await stripe.checkout.sessions.create(sessionArgs, { idempotencyKey });
      }catch(error){
        if(foundersReservation?.newlyReserved)
          await releaseFailedNestLocalFoundersReservation({
            db,organizationId:orgId,uid:userId,tier:foundersReservation.tier}).catch(()=>{});
        throw error;
      }

      console.log(`[Unified Checkout] Session created successfully for user ${userId}`);
      res.json({ url: session.url });
    } catch (e: any) {
      console.error('[Unified Checkout] Error creating checkout session:', e);
      res.status(500).json({ error: e.message });
    }
  });


  /** Explicit, server-timed internal trial. OFF until NestLocal read-only, quotas and rules pass QA.
   * Legacy MusicScale never enters this route; no Stripe write happens here. */
  /** Pilot-only offer discovery. Final eligibility is always revalidated
   * server-side against full Stripe history on POST /trial/activate. */
  app.get('/api/v1/billing/trial/offer', async (req: any, res) => {
    res.setHeader('Cache-Control','private, no-store');
    if(!db)return res.status(503).json({error:'Banco indisponível.'});
    const token=req.headers.authorization;
    if(!token?.startsWith('Bearer '))return res.status(401).json({error:'Autenticação necessária.'});
    const appId=req.query.appId as TrialApp;
    const organizationId=String(req.query.organizationId||'');
    if(!['musicscale','nestlocal'].includes(appId)||!/^[A-Za-z0-9_-]{1,128}$/.test(organizationId))
      return res.status(400).json({error:'Aplicativo ou organização inválida.'});
    try {
      const decoded=await admin.auth().verifyIdToken(token.slice(7));
      const context=await resolveUserOrganizationContext(decoded.uid);
      if(!context.ownedOrganizations.some((o:any)=>o.id===organizationId))
        return res.status(403).json({error:'Apenas o titular pode ativar a avaliação.',code:'OWNER_REQUIRED'});
      const offered=appId==='nestlocal'?nestLocalTrialEnabledForOrganization(organizationId):
        musicScaleTrialEnabledForOrganization(organizationId);
      if(!offered)return res.json({available:false,appId,organizationId,code:'TRIAL_COHORT_DISABLED'});
      const [userDoc,orgDoc,subDoc,trialDoc,ownerTrialDoc]=await Promise.all([
        db.collection('users').doc(decoded.uid).get(),
        db.collection('organizations').doc(organizationId).get(),
        db.collection('subscriptions').doc(organizationId).get(),
        db.collection(appId+'_internal_trials').doc(organizationId).get(),
        db.collection(appId+'_trial_owners').doc(decoded.uid).get(),
      ]);
      const userData=userDoc.data()||{},org=orgDoc.data()||{},sub=subDoc.data()||{};
      const suspended=['inactive','archived','suspended','disabled'];
      const blockedUser=!userDoc.exists||userData.disabled===true||suspended.includes(String(userData.status||''));
      const blockedOrg=!orgDoc.exists||org.disabled===true||suspended.includes(String(org.status||''));
      const old=sub.apps?.[appId];
      const priorSubscription=(old&&Object.keys(old).length>0)||
        (appId==='musicscale'&&hasPriorMusicScaleSubscription(sub));
      const previousApp=org.apps?.[appId];
      const existingApp=previousApp&&(previousApp.trialUsed||previousApp.stripeSubscriptionId||
        ['active','trialing','expired','canceled','past_due','unpaid'].includes(String(previousApp.status||'')));
      const active=!blockedUser&&!blockedOrg&&trialDoc.exists&&
        (trialWindow(appId,trialDoc.data(),Date.now(),organizationId).active||
          (appId==='musicscale'&&isPendingMusicScaleHubTrial(trialDoc.data(),organizationId)));
      const available=!blockedUser&&!blockedOrg&&!trialDoc.exists&&!ownerTrialDoc.exists&&!priorSubscription&&!existingApp;
      // Discovery is informative, never an entitlement. The activation endpoint
      // independently rechecks Stripe history and all Firestore guardrails.
      const paidAccessRecorded=appId==='musicscale'&&hasActiveStripeMusicScaleContract(sub);
      const reason = blockedUser ? 'USER_INACTIVE'
        : blockedOrg ? 'ORGANIZATION_INACTIVE'
        : paidAccessRecorded ? 'PAID_ACCESS_RECORDED'
        : active ? 'TRIAL_ACTIVE'
        : trialDoc.exists ? 'TRIAL_USED'
        : ownerTrialDoc.exists ? 'OWNER_TRIAL_USED'
        : priorSubscription ? 'PRIOR_SUBSCRIPTION'
        : existingApp ? 'PRIOR_ACCESS'
        : available ? 'TRIAL_AVAILABLE' : 'TRIAL_REVIEW';
      return res.json({available:!!available,active:!!active,code:reason,appId,organizationId,
        days:TRIAL_BASE_DAYS[appId],requiresCard:false,
        pendingFirstAccess:appId==='musicscale'&&isPendingMusicScaleHubTrial(trialDoc.data(),organizationId),
        message:available?'Disponível após verificação do histórico Stripe.':'Avaliação indisponível para esta organização.'});
    }catch(error:any){
      console.warn('[Trial Offer] query blocked:',error?.message||'unexpected');
      return res.status(503).json({error:'Não foi possível verificar a oferta. Tente novamente.'});
    }
  });

  app.post('/api/v1/billing/trial/activate', express.json(), async (req: any, res) => {
    const requestedApp = req.body?.appId as TrialApp;
    const enabled = requestedApp === 'nestlocal'
      ? process.env.NESTLOCAL_INTERNAL_TRIAL_ENABLED === 'true'
      : requestedApp === 'musicscale' && process.env.MUSICSCALE_INTERNAL_TRIAL_ENABLED === 'true';
    if (!enabled) return res.status(404).json({error:'Avaliação sem cartão ainda não disponível.'});
    if (!db) return res.status(503).json({ error: 'Banco de dados indisponível.' });
    if (!['musicscale','nestlocal'].includes(requestedApp)) return res.status(400).json({error:'Aplicativo inválido.'});
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Autenticação necessária.' });
    }
    let userId: string;
    let email: string | undefined;
    try {
      const identity = await admin.auth().verifyIdToken(authHeader.slice('Bearer '.length));
      userId = identity.uid;
      email = identity.email;
    } catch {
      return res.status(401).json({ error: 'Sessão inválida.' });
    }
    const organizationId = typeof req.body?.organizationId === 'string' ? req.body.organizationId.trim() : '';
    if (!organizationId || organizationId.includes('/')) {
      return res.status(400).json({ error: 'Organização válida é obrigatória.' });
    }
    const inCohort = requestedApp === 'nestlocal'
      ? nestLocalTrialEnabledForOrganization(organizationId)
      : musicScaleTrialEnabledForOrganization(organizationId);
    if (!inCohort) {
      return res.status(403).json({ error: 'Esta organização ainda não está habilitada para a avaliação sem cartão.', code: 'TRIAL_COHORT_DISABLED' });
    }
    try {
      // Only a verified owner can start the organization's irreversible lifetime trial.
      const context = await resolveUserOrganizationContext(userId);
      const isOwner = context.ownedOrganizations.some((org: any) => org.id === organizationId);
      if (!isOwner) return res.status(403).json({ error: 'Somente o proprietário pode ativar a avaliação.', code: 'OWNER_REQUIRED' });
      const [userSnap, subSnap] = await Promise.all([
        db.collection('users').doc(userId).get(),
        db.collection('subscriptions').doc(organizationId).get(),
      ]);
      const userData = userSnap.data() || {};
      if (!userSnap.exists || userData.disabled === true ||
          ['inactive','disabled','suspended'].includes(String(userData.status || '').toLowerCase())) {
        return res.status(403).json({error:'Usuário não está ativo para iniciar a avaliação.'});
      }
      const subData = subSnap.data() || {};
      // The authenticated Firebase email is required to enumerate historical
      // Stripe customers; an empty search must never certify a new trial.
      if (!hasSearchableAuthenticatedEmail(email)) {
        return res.status(409).json({
          error: 'Histórico comercial requer verificação manual.',
          code: 'STRIPE_HISTORY_REVIEW',
        });
      }
      const knownCustomerId = subData.apps?.[requestedApp]?.stripeCustomerId
        || userSnap.data()?.stripeCustomerId || subData.stripeCustomerId;
      const stripe = getStripe();
      // Read-only Stripe audit before the Firestore transaction. Unknown history fails closed.
      const customerIds = new Set<string>();
      if (knownCustomerId) customerIds.add(String(knownCustomerId));
      if (email) {
        const customers = await stripe.customers.list({ email, limit: 100 });
        if (customers.has_more) {
          return res.status(409).json({ error: 'Histórico comercial requer verificação manual.', code: 'STRIPE_HISTORY_REVIEW' });
        }
        for (const customer of customers.data) customerIds.add(customer.id);
      }
      for (const customerId of customerIds) {
        const eligibility = await resolveSubscriptionPurchaseEligibility(
          stripe, db, organizationId, customerId, requestedApp, true,
        );
        if (!eligibility.allowed || eligibility.reason !== 'no_subscription') {
          return res.status(409).json({ error: 'Esta organização já possui histórico de contratação ou avaliação.', code: 'PRIOR_SUBSCRIPTION' });
        }
      }
      const result = requestedApp === 'nestlocal'
        ? await activateNestLocalHubTrial({db,organizationId,ownerUid:userId,stripeHistoricalClear:true})
        : await activateMusicScaleHubTrial({db,organizationId,ownerUid:userId,stripeHistoricalClear:true,deferUntilFirstAccess:true});
      // Credits are an independent, recoverable operation. A successful trial
      // is NEVER rolled back because the free AI provider is unavailable.
      let creditsStatus = 'queued';
      if (requestedApp === 'nestlocal' && process.env.NESTAI_COMMERCIAL_CREDITS_ENABLED === 'true' &&
          process.env.NESTAI_GRANTS_SYNC_ENABLED === 'true') {
        try {
          const reconcile = await reconcileNestLocalTrialCredits({db,organizationId});
          creditsStatus = reconcile.state === 'synced' || reconcile.state === 'already_synced'
            ? 'synced' : reconcile.state;
        } catch (error) {
          console.warn('[NestLocal Trial] credit sync pending:', error instanceof Error ? error.message : 'error');
          creditsStatus = 'retry_scheduled';
        }
      }
      return res.status(result.status === 'created' ? 201 : 200).json({
        ok: true, appId: requestedApp, ...result, creditsStatus:requestedApp==='nestlocal'?creditsStatus:'not_applicable',
      });
    } catch (error: any) {
      if (error instanceof HubTrialError) {
        return res.status(error.httpStatus).json({ error: 'A avaliação não pode ser ativada.', code: error.code });
      }
      console.error('[NestLocal Trial] activation blocked:', error?.message || 'unexpected error');
      return res.status(503).json({ error: 'Não foi possível verificar a elegibilidade com segurança. Tente novamente.' });
    }
  });


  /** MusicScale confirms its authenticated bootstrap; no client clock or Stripe writes. */
  app.post('/api/v1/billing/trial/first-access', express.json(), async (req: any,res) => {
    res.setHeader('Cache-Control','private, no-store');
    if(!db)return res.status(503).json({code:'SERVICE_UNAVAILABLE'});
    const bearer=req.headers.authorization;
    if(typeof bearer!=='string'||!bearer.startsWith('Bearer '))return res.status(401).json({code:'UNAUTHORIZED'});
    try {
      const identity=await admin.auth().verifyIdToken(bearer.slice(7));
      const result=await beginMusicScaleTrialOnFirstAccess({db,uid:identity.uid,
        organizationId:typeof req.body?.organizationId==='string'?req.body.organizationId.trim():''});
      return res.json({ok:true,...result});
    }catch(error:any){
      if(error instanceof HubTrialError)return res.status(error.httpStatus).json({code:error.code});
      return res.status(503).json({code:'FIRST_ACCESS_UNAVAILABLE'});
    }
  });

  /** On-demand recovery for missed NestAI credit sync; no Stripe mutations.
   * Intentionally global-admin-only and closed while commercial flags are off.
   * Scheduled reconciliation with service OIDC will require a separate review. */
  /** Global MillionsNest administration only: no self-service renewal and no Stripe write.
   * One extension of 1–7 calendar days per organization and app, audit immutable. */
  /** Read-only, actor-authorized lookup for the limited trial support console. */
  /** Tenant-name lookup restricted to CEO/admin/support; no billing metadata. */
  app.get('/api/v1/billing/trial/admin/search', async (req: any, res) => {
    if (process.env.HUB_TRIAL_EXTENSION_ADMIN_ENABLED !== 'true') return res.status(404).json({error:'Painel indisponível.'});
    if (!db) return res.status(503).json({error:'Banco indisponível.'});
    const bearer=req.headers.authorization;
    if (!bearer?.startsWith('Bearer ')) return res.status(401).json({error:'Autenticação necessária.'});
    try {
      const token=await admin.auth().verifyIdToken(bearer.slice(7));
      const actor=await db.collection('users').doc(token.uid).get();
      if (!actor.exists || !canExtendHubTrial(actor.data()?.systemRole) ||
        actor.data()?.disabled===true ||
        ['inactive','disabled','suspended'].includes(String(actor.data()?.status||'').toLowerCase()))
        return res.status(403).json({error:'Acesso restrito à equipe MillionsNest.'});
      const term=String(req.query.term||'').trim();
      if(term.length<2 || term.length>70)return res.status(400).json({error:'Pesquise com 2 a 70 caracteres.'});
      const snap=await db.collection('organizations').orderBy('name')
        .startAt(term).endAt(term+'\uf8ff').limit(20).get();
      const organizations=snap.docs.filter(d=>{
        const data=d.data()||{};
        return data.disabled!==true && !['deleted','archived'].includes(String(data.status||'').toLowerCase());
      }).map(d=>({id:d.id,name:String(d.data()?.name||d.id)}));
      return res.json({ok:true,organizations});
    }catch(error:any){
      console.warn('[Hub Trial Search] unavailable:',error?.message||'unexpected');
      return res.status(503).json({error:'Não foi possível pesquisar organizações.'});
    }
  });

  app.get('/api/v1/billing/trial/admin/status', async (req: any, res) => {
    if (process.env.HUB_TRIAL_EXTENSION_ADMIN_ENABLED !== 'true') return res.status(404).json({error:'Painel indisponível.'});
    if (!db) return res.status(503).json({error:'Banco indisponível.'});
    const bearer = req.headers.authorization;
    if (!bearer?.startsWith('Bearer ')) return res.status(401).json({error:'Autenticação necessária.'});
    try {
      const identity = await admin.auth().verifyIdToken(bearer.slice(7));
      const actor = await db.collection('users').doc(identity.uid).get();
      if (!actor.exists || !canExtendHubTrial(actor.data()?.systemRole) ||
        actor.data()?.disabled === true ||
        ['inactive','disabled','suspended'].includes(String(actor.data()?.status || '').toLowerCase()))
        return res.status(403).json({error:'Acesso exclusivo à equipe MillionsNest.'});
      const appId=req.query.appId as TrialApp;
      const organizationId=String(req.query.organizationId||'');
      if (!['musicscale','nestlocal'].includes(appId) || !/^[A-Za-z0-9_-]{1,128}$/.test(organizationId))
        return res.status(400).json({error:'Aplicativo ou organização inválida.'});
      const [orgSnap,trialSnap,extensionSnap,subSnap]=await Promise.all([
        db.collection('organizations').doc(organizationId).get(),
        db.collection(appId+'_internal_trials').doc(organizationId).get(),
        db.collection('hub_trial_extension_events').doc(appId+'_'+organizationId).get(),
        db.collection('subscriptions').doc(organizationId).get(),
      ]);
      if (!orgSnap.exists) return res.status(404).json({error:'Organização não encontrada.'});
      const trial=trialSnap.exists?trialSnap.data():null;
      const window=trialWindow(appId,trial,Date.now(),organizationId);
      const sub=subSnap.exists?subSnap.data()||{}:{};
      const contract=sub.apps?.[appId];
      const hasLegacySubscription=Boolean(contract&&Object.keys(contract).length) ||
        (appId==='musicscale'&&Boolean(sub.stripeSubscriptionId||sub.subscriptionId||sub.status));
      return res.json({
        ok:true,appId,organizationId,organizationName:String(orgSnap.data()?.name||organizationId),
        trial:window.valid?{
          active:window.active,expired:window.expired,extended:window.extended,
          baseEndsAt:trial?.expiresAt?.toDate?.()?.toISOString?.()||null,
          effectiveEndsAt:new Date(window.endsAt).toISOString(),
          extensionDays:Number(trial?.extensionDays||0),
        }:null,
        canExtend:window.valid&&!window.extended&&!extensionSnap.exists&&!hasLegacySubscription &&
          Date.now()<=window.endsAt+2*86_400_000,
        hasExistingSubscription:hasLegacySubscription,
        extensionRecorded:extensionSnap.exists,
      });
    }catch(error:any){
      console.warn('[Hub Trial] status read failure:',error?.message||'unexpected');
      return res.status(503).json({error:'Não foi possível consultar o prazo.'});
    }
  });

  app.post('/api/v1/billing/trial/extend', express.json(), async (req: any, res) => {
    if (process.env.HUB_TRIAL_EXTENSION_ADMIN_ENABLED !== 'true')
      return res.status(404).json({error:'Extensão administrativa indisponível.'});
    if (!db)return res.status(503).json({error:'Banco indisponível.'});
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer '))return res.status(401).json({error:'Autenticação necessária.'});
    let actorUid:string;
    try {actorUid=(await admin.auth().verifyIdToken(auth.slice(7))).uid;}
    catch{return res.status(401).json({error:'Sessão inválida.'});}
    try {
      const actor=await db.collection('users').doc(actorUid).get();
      if(!actor.exists||!canExtendHubTrial(actor.data()?.systemRole)||
         actor.data()?.disabled===true||
         ['suspended','disabled','inactive'].includes(String(actor.data()?.status||'')))
        return res.status(403).json({error:'Somente CEO, administrador global ou suporte MillionsNest pode estender avaliações.'});
      const appId=req.body?.appId as TrialApp,organizationId=req.body?.organizationId;
      if(!['musicscale','nestlocal'].includes(appId))
        return res.status(400).json({error:'Aplicativo inválido.'});
      if(appId==='nestlocal'&&process.env.NESTLOCAL_INTERNAL_TRIAL_ENABLED!=='true'||
         appId==='musicscale'&&process.env.MUSICSCALE_INTERNAL_TRIAL_ENABLED!=='true')
        return res.status(409).json({error:'O trial interno deste aplicativo não está ativado.'});
      const result=await extendHubTrial({
        db,appId,organizationId,adminUid:actorUid,
        days:req.body?.days,reason:req.body?.reason,
      });
      return res.status(200).json({ok:true,...result});
    }catch(error:any){
      if(error instanceof TrialExtensionError)
        return res.status(error.httpStatus).json({error:'Extensão não autorizada.',code:error.code});
      console.warn('[Hub Trial Extension] rejected:',error?.message||'unexpected');
      return res.status(503).json({error:'Não foi possível estender a avaliação. Tente novamente.'});
    }
  });

  app.post('/api/v1/billing/trial/credits/reconcile', express.json(), async (req: any, res) => {
    if (process.env.NESTAI_COMMERCIAL_CREDITS_ENABLED !== 'true' ||
        process.env.NESTAI_GRANTS_SYNC_ENABLED !== 'true') {
      return res.status(404).json({error:'Reconciliação de créditos não habilitada.'});
    }
    if (!db) return res.status(503).json({error:'Banco indisponível.'});
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({error:'Autenticação necessária.'});
    let uid:string;
    try {
      uid = (await admin.auth().verifyIdToken(authHeader.slice(7))).uid;
    } catch {
      return res.status(401).json({error:'Sessão inválida.'});
    }
    try {
      const actor = await db.collection('users').doc(uid).get();
      if (!actor.exists || !canManageTenantBilling(actor.data()?.systemRole) ||
          ['inactive','disabled','suspended'].includes(String(actor.data()?.status||''))) {
        return res.status(403).json({error:'Apenas a administração global pode reconciliar créditos.'});
      }
      const organizationId = typeof req.body?.organizationId === 'string'
        ? req.body.organizationId.trim() : '';
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(organizationId)) {
        return res.status(400).json({error:'Organização inválida.'});
      }
      const result = await reconcileNestLocalTrialCredits({db,organizationId});
      return res.status(200).json({ok:true,organizationId,...result});
    } catch (error:any) {
      console.warn('[NestLocal Credits] reconciliation deferred:',error?.message||'error');
      return res.status(503).json({ok:false,error:'Conciliação pendente. Tente novamente.',code:'NESTAI_GRANT_RECONCILE_PENDING'});
    }
  });

  app.post('/api/v1/billing/checkout', async (req: any, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const { lookupKey } = req.body;
      const userId = decodedToken.uid;
      const email = decodedToken.email || req.body.email;

      if (!userId || !email || !lookupKey) {
        res.status(400).json({ error: 'Missing userId, email, or lookupKey' });
        return;
      }

      console.log(`[Checkout] Creating checkout session for user ${userId} with lookupKey ${lookupKey}`);

      const service = getBillingService();
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;

      if (isMock) {
         console.error('[Checkout] STRIPE_SECRET_KEY env variable is missing');
         res.status(400).json({ error: 'A Chave do Stripe não está configurada no Vercel (Modo Mock).' });
         return;
      }

      const priceId = await service.getOrCreatePriceByLookupKey(lookupKey);
      
      if (!priceId) {
         console.error(`[Checkout] Preço com lookup_key ${lookupKey} não encontrado no Stripe.`);
         res.status(400).json({ error: `Plano não encontrado no sistema.` });
         return;
      }

      const stripe = getStripe();

      // Buscamos qual app ou plano é pelo cache pra mandar no metadata
      const products = await service.getProducts();
      const planItem = products.plans.find(p => p.lookupKey === lookupKey);
      if (!planItem) return res.status(400).json({ error: 'Plano não encontrado no sistema.' });
      if (planItem.app !== 'musicscale' && planItem.app !== 'nestlocal') {
        return res.status(400).json({ error: 'Aplicativo desconhecido no catálogo de planos.' });
      }
      const appId: 'musicscale' | 'nestlocal' = planItem.app;

      let customerId: string | undefined;
      let orgId = userId;
      let hasTrialHistory = false;

      if (db) {
         const orgContext = await resolveUserOrganizationContext(userId);
         const userDoc = await db.collection('users').doc(userId).get();
         if (userDoc.exists) {
            customerId = userDoc.data()?.stripeCustomerId;
         }
         orgId = orgContext.primaryOrganizationId || orgContext.activeOrganizationId || (userDoc.exists ? userDoc.data()?.organizationId : null) || userId;
         
         const isOwner = orgContext.ownedOrganizations.some((org: any) => org.id === orgId);
         const membership = orgContext.memberships.find((m: any) => m.organizationId === orgId);
         const hasBillingPerm = membership?.permissions?.['organization.billing.manage'] === true || membership?.role === 'owner' || membership?.role === 'admin';
         const systemRole = userDoc.data()?.systemRole;
         const isGlobalAdmin = canManageTenantBilling(systemRole);
         
         if (!isOwner && !hasBillingPerm && isGlobalAdmin) {
           return res.status(409).json({
             error: 'A governança global pode administrar a assinatura existente, mas uma nova contratação deve ser concluída pelo responsável financeiro da organização.',
             code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER'
           });
         }
         if (!isOwner && !hasBillingPerm && !isGlobalAdmin) {
           return res.status(403).json({ error: 'Você não tem permissão para gerenciar o faturamento desta organização.' });
         }
         
         const subDoc = await db.collection('subscriptions').doc(orgId).get();
         if (subDoc.exists) {
            const subData = subDoc.data() || {};
            const appSubscription = subData.apps?.[appId] || (appId === 'musicscale' ? subData : {});
            if (!customerId) customerId = appSubscription.stripeCustomerId || subData.stripeCustomerId;

            // Commercial rule: one 7-day evaluation per organization lifetime.
            // Older records did not always persist `trialUsed`, so any canonical
            // Stripe subscription identity or materialized subscription lifecycle
            // is sufficient proof that this organization has already subscribed.
            const priorStatus = String(appSubscription.status || '').toLowerCase().trim();
            const materializedStatuses = new Set([
              'active',
              'trialing',
              'trial',
              'canceled',
              'cancelled',
              'past_due',
              'unpaid',
              'incomplete',
              'incomplete_expired',
              'expired',
              'paused',
            ]);

            if (
              appSubscription.trialUsed === true ||
              Boolean(appSubscription.stripeSubscriptionId) ||
              materializedStatuses.has(priorStatus)
            ) {
              hasTrialHistory = true;
            }
         }
      }

      if (!customerId && email) {
        const customers = await stripe.customers.list({ email, limit: 1 });
        if (customers.data.length > 0) {
           customerId = customers.data[0].id;
        }
      }

      // Protect internal-trial history across feature-flag rollback and checkout entrypoints.
      if ((appId === 'nestlocal' || appId === 'musicscale') && !db) {
        return res.status(503).json({ error: 'Não foi possível verificar o histórico de avaliação. Tente novamente.' });
      }
      const internalTrialConsumed = (appId === 'nestlocal' || appId === 'musicscale') && db
        ? await hasConsumedHubTrial(db, orgId, appId) : false;
      const eligibility = await resolveSubscriptionPurchaseEligibility(stripe, db, orgId, customerId, appId, (appId === 'nestlocal' && nestLocalTrialEnabledForOrganization(orgId)) || (appId === 'musicscale' && musicScaleTrialEnabledForOrganization(orgId)));

      if (eligibility.decision === 'block_duplicate') {
        return res.status(409).json({ 
          ok: false, 
          checkoutCreated: false,
          decision: eligibility.decision,
          reason: eligibility.reason,
          managementUrl: eligibility.managementUrl,
          accessUntil: eligibility.accessUntil,
          repairRequired: eligibility.repairRequired,
          error: 'Sua assinatura já está ativa. Você pode gerenciá-la na área de assinatura.',
          orgId: eligibility.orgId
        });
      }

      if (eligibility.decision === 'resume_existing') {
        return res.status(409).json({
          ok: false,
          checkoutCreated: false,
          decision: eligibility.decision,
          reason: eligibility.reason,
          managementUrl: eligibility.managementUrl,
          accessUntil: eligibility.accessUntil,
          error: 'Sua assinatura ainda pode ser mantida sem criar uma nova contratação.'
        });
      }

      if (eligibility.decision === 'regularize_existing') {
        return res.status(409).json({
          ok: false,
          checkoutCreated: false,
          decision: eligibility.decision,
          reason: eligibility.reason,
          managementUrl: eligibility.managementUrl,
          accessUntil: eligibility.accessUntil,
          error: 'Existe um pagamento pendente nesta assinatura. Regularize-o antes de contratar novamente.'
        });
      }

      if (eligibility.reason === 'previous_subscription_expired') {
        hasTrialHistory = true; // A prior MusicScale subscription exists, so no second trial.
      }

      const sessionArgs: Stripe.Checkout.SessionCreateParams & { integration_identifier?: string } = {
        integration_identifier: 'millionsnest_kxqvjzpt',
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        allow_promotion_codes: true, // Permite uso de cupons de desconto para novos planos
        subscription_data: {
          metadata: {
            uid: userId,
            userId: userId,
            organizationId: orgId,
            plan: planItem ? planItem.lookupKey : 'unknown',
            app: appId,
            productId: planItem ? planItem.lookupKey : 'unknown',
            source: 'millionsnest_site'
          }
        },
        client_reference_id: userId,
        metadata: {
          uid: userId,
          userId: userId,
          organizationId: orgId,
          plan: planItem ? planItem.lookupKey : 'none',
          app: appId,
          appId,
          productId: planItem ? planItem.lookupKey : 'none',
          source: 'millionsnest_site'
        },
        success_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/dashboard/billing/success?session_id={CHECKOUT_SESSION_ID}&app=${appId}`,
        cancel_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/checkout?app=${appId}&plan=${encodeURIComponent(lookupKey)}`,
      };
      // No new Stripe trial: evaluation is issued separately by the Hub.

      if (eligibility.decision === 'allow_new_subscription' && eligibility.hasResidualAccess && eligibility.accessUntil && sessionArgs.subscription_data) {
        const endMs = new Date(eligibility.accessUntil).getTime();
        if (endMs > Date.now()) {
          sessionArgs.subscription_data.trial_end = Math.floor(endMs / 1000);
          sessionArgs.subscription_data.trial_period_days = undefined;
        }
      }

      if (customerId) {
         sessionArgs.customer = customerId;
      } else {
         sessionArgs.customer_email = email;
      }

      const accessUntilStr = eligibility.decision === 'allow_new_subscription' ? (eligibility.accessUntil || 'no_access') : 'no_access';
      const idempotencyKey = crypto.createHash('sha256').update(
        `checkout_policy${ECOSYSTEM_TRIAL_POLICY_VERSION}_${orgId}_${appId}_${lookupKey}_${accessUntilStr}`
      ).digest('hex');

      const session = await stripe.checkout.sessions.create(sessionArgs, { idempotencyKey });

      console.log(`[Checkout] Session created successfully for user ${userId}`);
      res.json({ url: session.url });
    } catch (e: any) {
      console.error('[Checkout] Error creating checkout session:', e);
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/v1/billing/checkout/confirm', express.json(), async (req, res) => {
    try {
      if (!db) {
        return res.status(500).json({ error: 'Database not initialized' });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.split('Bearer ')[1];
      const decoded = await admin.auth().verifyIdToken(token);
      const userId = decoded.uid;

      const { session_id } = req.body;
      if (!session_id) {
        return res.status(400).json({ error: 'Missing session_id' });
      }

      const stripeInstance = getStripe();
      const session = await stripeInstance.checkout.sessions.retrieve(session_id, {
        expand: ['subscription', 'customer']
      });

      if (!session) {
        return res.status(404).json({ error: 'Session not found' });
      }

      const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id;

      // The Stripe session must be cryptographically retrieved server-side AND bound
      // to the authenticated user who is confirming it. Session IDs can appear in
      // browser history/referrers, so a mismatch is a hard authorization failure.
      const sessionUserId =
        session.client_reference_id ||
        session.metadata?.uid ||
        session.metadata?.userId ||
        null;

      if (!sessionUserId || sessionUserId !== userId) {
        console.warn('[Checkout Confirm] Session/user binding rejected.', {
          authenticatedUid: userId,
          hasClientReference: Boolean(session.client_reference_id),
          hasMetadataUid: Boolean(session.metadata?.uid || session.metadata?.userId),
        });
        return res.status(403).json({
          ok: false,
          code: 'CHECKOUT_SESSION_USER_MISMATCH',
          error: 'Esta sessão de checkout não pertence ao usuário autenticado.'
        });
      }

      const orgId = session.metadata?.organizationId || session.metadata?.orgId || null;
      if (!orgId) {
        return res.status(400).json({
          ok: false,
          code: 'CHECKOUT_SESSION_ORG_MISSING',
          error: 'A sessão de checkout não possui uma organização válida.'
        });
      }

      // Re-authorize the organization at confirmation time. Creating checkout already
      // requires billing permission; this second check prevents a stale/leaked session
      // from provisioning an organization after membership or privileges changed.
      const [orgContext, confirmingUserDoc] = await Promise.all([
        resolveUserOrganizationContext(userId),
        db.collection('users').doc(userId).get(),
      ]);
      const organizationContext = orgContext.organizations.find((org: any) => org.id === orgId);
      const membership = organizationContext?.membership || null;
      const role = membership?.role || membership?.organizationRole || organizationContext?.userRole || null;
      const canManageBilling =
        orgContext.ownedOrganizations.some((org: any) => org.id === orgId) ||
        role === 'owner' ||
        role === 'admin' ||
        membership?.permissions?.['organization.billing.manage'] === true;
      const systemRole = confirmingUserDoc.exists ? confirmingUserDoc.data()?.systemRole : null;
      const isGlobalAdmin = canManageTenantBilling(systemRole || '');

      if (!canManageBilling && isGlobalAdmin) {
        return res.status(409).json({
          ok: false,
          code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER',
          error: 'A confirmação de uma nova contratação deve permanecer vinculada ao responsável financeiro da organização.'
        });
      }
      if (!canManageBilling && !isGlobalAdmin) {
        console.warn('[Checkout Confirm] Organization billing authorization rejected.', {
          authenticatedUid: userId,
          organizationId: orgId,
        });
        return res.status(403).json({
          ok: false,
          code: 'CHECKOUT_ORG_FORBIDDEN',
          error: 'Você não tem permissão para confirmar o faturamento desta organização.'
        });
      }

      if (session.status !== 'complete') {
        return res.json({
          ok: false,
          code: 'CHECKOUT_NOT_COMPLETE',
          status: session.status
        });
      }

      if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
        return res.json({
          ok: false,
          code: 'PAYMENT_NOT_RECEIVED',
          status: session.payment_status
        });
      }

      if (session.mode === 'subscription' && session.subscription) {
        const sub = session.subscription as Stripe.Subscription;
        
        if (sub.status === 'active' || sub.status === 'trialing') {
          console.log(`[Checkout Confirm] Syncing active/trialing subscription for org ${orgId}`);
          
          await upsertEcosystemSubscription({
             userId: userId,
             orgId: orgId,
             subscription: sub,
             eventCreatedTs: Math.floor(Date.now() / 1000),
             event_type: 'checkout_session_confirm'
          });

          const confirmedApp =
            session.metadata?.app === 'nestlocal' || session.metadata?.appId === 'nestlocal'
              ? 'nestlocal'
              : 'musicscale';

          const accessDecision = await resolveEcosystemAppAccess({
            uid: userId,
            organizationId: orgId,
            appId: confirmedApp,
            db
          });

          if (!accessDecision.accessible) {
            console.warn('[Checkout Confirm] Subscription exists but purchased app access is not ready yet.', {
              organizationId: orgId,
              app: confirmedApp,
              denialReason: accessDecision.denialReason || 'UNKNOWN'
            });
            return res.json({
              ok: true,
              action: 'provisioning',
              subscriptionStatus: sub.status,
              retryAfterMs: 900,
              organizationId: orgId,
              app: confirmedApp,
              reason: accessDecision.denialReason || 'ACCESS_NOT_READY'
            });
          }

          return res.json({
            ok: true,
            action: 'subscription_ready',
            subscriptionStatus: sub.status,
            hasAccess: true,
            organizationId: orgId,
            app: confirmedApp
          });
        } else {
          return res.json({
            ok: true,
            action: 'provisioning',
            subscriptionStatus: sub.status,
            retryAfterMs: 1500
          });
        }
      }

      // Se for payment mode (ex: addon ou renovação sem sub object)
      if (session.mode === 'payment') {
         return res.json({
            ok: true,
            action: 'subscription_ready', // ou payment_ready
            hasAccess: true,
            organizationId: orgId
         });
      }

      return res.json({
        ok: false,
        code: 'CHECKOUT_PROVISIONING_FAILED',
        requestId: session.id
      });

    } catch (e: any) {
      console.error('[Checkout Confirm] Error:', e);
      res.status(500).json({ error: e.message });
    }
  });

  // MusicScale Integration /valid endpoint
  const validateEcosystemSubscription = async (req: express.Request, res: express.Response) => {
    try {
      if (!db) return res.status(500).json({ error: 'Database not initialized' });

      let orgId = req.query.orgId as string || req.body.orgId as string || req.query.organizationId as string || req.body.organizationId as string;
      const uid = req.query.uid as string || req.body.uid as string;
      
      const authHeader = req.headers.authorization;
      if (!orgId && authHeader?.startsWith('Bearer ')) {
         try {
            const token = authHeader.split('Bearer ')[1];
            const decoded = await admin.auth().verifyIdToken(token);
            orgId = decoded.orgId || decoded.organizationId || decoded.uid;
         } catch(e) {}
      }

      if (!orgId && uid) {
         orgId = uid; // fallback
      }

      if (!orgId) {
         return res.status(400).json({ valid: false, reason: 'missing_organizationId' });
      }

      const subDoc = await db.collection('subscriptions').doc(orgId).get();
      if (!subDoc.exists) {
         // Fallback org check
         const orgDoc = await db.collection('organizations').doc(orgId).get();
         if (orgDoc.exists && ['active', 'trialing', 'trial', 'pro'].includes(orgDoc.data()?.subscriptionStatus)) {
            return res.json({
               valid: true,
               reason: `subscription_${orgDoc.data()?.subscriptionStatus}`,
               plan: orgDoc.data()?.plan || 'pro',
               organizationId: orgId,
               accessUntil: orgDoc.data()?.currentPeriodEnd ? new Date(orgDoc.data()?.currentPeriodEnd.seconds * 1000).toISOString() : null
            });
         }
         return res.json({ valid: false, reason: 'subscription_not_found', organizationId: orgId });
      }

      const data = subDoc.data()!;
      const status = data.status;
      const plan = data.plan;
      const validStatuses = ['active', 'trialing', 'trial', 'pro'];
      const currentPeriodEnd = data.currentPeriodEnd ? new Date(data.currentPeriodEnd.seconds * 1000).toISOString() : null;

      if (validStatuses.includes(status)) {
         return res.json({
            valid: true,
            reason: `subscription_${status}`,
            plan: plan,
            organizationId: orgId,
            accessUntil: currentPeriodEnd
         });
      }

      // Se a assinatura for incompleta ou past_due, não liberar silenciosamente
      if (['incomplete', 'past_due', 'unpaid', 'paused'].includes(status)) {
         return res.json({
            valid: false,
            reason: `subscription_requires_payment`,
            status: status,
            organizationId: orgId
         });
      }

      // Check residual access even if canceled
      if (status === 'canceled' && currentPeriodEnd) {
         const endMs = new Date(currentPeriodEnd).getTime();
         if (endMs > Date.now()) {
            return res.json({
               valid: true,
               reason: 'residual_access',
               plan: plan,
               organizationId: orgId,
               accessUntil: currentPeriodEnd
            });
         }
      }

      return res.json({
         valid: false,
         reason: `subscription_${status}`,
         organizationId: orgId
      });

    } catch (e: any) {
      console.error('[/valid] Error validating subscription:', e);
      return res.status(500).json({ valid: false, reason: 'internal_error' });
    }
  };

  app.get('/valid', validateEcosystemSubscription);
  app.post('/valid', validateEcosystemSubscription);
  app.get('/api/valid', validateEcosystemSubscription);
  app.post('/api/valid', validateEcosystemSubscription);
  app.get('/api/v1/billing/valid', validateEcosystemSubscription);
  app.post('/api/v1/billing/valid', validateEcosystemSubscription);

  app.get('/api/v1/billing/sync-checkout', async (req, res) => {
    try {
      if (!db) {
        return res.status(500).json({ error: 'Database error' });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken: any;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice(7));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const authenticatedUid = decodedToken.uid;
      const sessionId = req.query.session_id as string;
      if (!sessionId) return res.status(400).json({ error: 'Missing session_id' });

      const stripeInstance = getStripe();
      const session = await stripeInstance.checkout.sessions.retrieve(sessionId, {
        expand: ['subscription', 'customer']
      });

      if (!session || !session.subscription) {
        return res.status(404).json({ error: 'Session or subscription not found' });
      }

      const sessionUserId =
        session.client_reference_id ||
        session.metadata?.userId ||
        session.metadata?.uid ||
        null;
      const orgId =
        session.metadata?.organizationId ||
        session.metadata?.orgId ||
        null;

      if (!sessionUserId || sessionUserId !== authenticatedUid) {
        return res.status(403).json({
          ok: false,
          code: 'SYNC_CHECKOUT_USER_MISMATCH',
          error: 'Esta sessão de checkout não pertence ao usuário autenticado.'
        });
      }

      if (!orgId) {
        return res.status(400).json({
          ok: false,
          code: 'SYNC_CHECKOUT_ORG_MISSING',
          error: 'A sessão de checkout não possui uma organização válida.'
        });
      }

      const [orgContext, userDoc] = await Promise.all([
        resolveUserOrganizationContext(authenticatedUid),
        db.collection('users').doc(authenticatedUid).get(),
      ]);
      const organizationContext = orgContext.organizations.find((org: any) => org.id === orgId);
      const membership = organizationContext?.membership || null;
      const role = membership?.role || membership?.organizationRole || organizationContext?.userRole || null;
      const canManageBilling =
        orgContext.ownedOrganizations.some((org: any) => org.id === orgId) ||
        role === 'owner' ||
        role === 'admin' ||
        membership?.permissions?.['organization.billing.manage'] === true;
      const systemRole = userDoc.exists ? userDoc.data()?.systemRole : null;
      const isGlobalAdmin = canManageTenantBilling(systemRole || '');

      if (!canManageBilling && isGlobalAdmin) {
        return res.status(409).json({
          ok: false,
          code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER',
          error: 'Uma nova contratação deve permanecer vinculada ao responsável financeiro da organização.'
        });
      }
      if (!canManageBilling && !isGlobalAdmin) {
        return res.status(403).json({
          ok: false,
          code: 'SYNC_CHECKOUT_ORG_FORBIDDEN',
          error: 'Você não tem permissão para reconciliar o faturamento desta organização.'
        });
      }

      const sub = session.subscription as Stripe.Subscription;

      if (sub.status === 'active' || sub.status === 'trialing') {
         await upsertEcosystemSubscription({
             userId: authenticatedUid,
             orgId,
             subscription: sub,
             eventCreatedTs: Math.floor(Date.now() / 1000),
             event_type: 'checkout_session_reconciliation'
         });

         return res.json({
           ok: true,
           message: 'Reconciliation complete',
           session: sessionId,
           status: sub.status,
           organizationId: orgId,
           app: session.metadata?.app || session.metadata?.appId || 'musicscale'
         });
      }

      return res.json({
        ok: false,
        message: 'Subscription is not active/trialing',
        status: sub.status
      });
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/v1/billing/addons', async (req, res) => {
    try {
      if (!db) {
        return res.status(500).json({ error: 'Database error' });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken: any;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice(7));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const userId = decodedToken.uid;
      const email = decodedToken.email;
      const lookupKey = typeof req.body?.lookupKey === 'string' ? req.body.lookupKey.trim() : '';
      const requestedOrganizationId =
        typeof req.body?.organizationId === 'string' && req.body.organizationId.trim()
          ? req.body.organizationId.trim()
          : null;

      if (!lookupKey) {
        return res.status(400).json({ error: 'Missing lookupKey' });
      }

      const [orgContext, userDoc] = await Promise.all([
        resolveUserOrganizationContext(userId),
        db.collection('users').doc(userId).get(),
      ]);

      const orgId =
        requestedOrganizationId ||
        orgContext.activeOrganizationId ||
        orgContext.primaryOrganizationId;

      if (!orgId) {
        return res.status(400).json({ error: 'Nenhuma organização ativa foi encontrada.' });
      }

      const organizationContext = orgContext.organizations.find((org: any) => org.id === orgId);
      const membership = organizationContext?.membership || null;
      const role = membership?.role || membership?.organizationRole || organizationContext?.userRole || null;
      const canManageBilling =
        orgContext.ownedOrganizations.some((org: any) => org.id === orgId) ||
        role === 'owner' ||
        role === 'admin' ||
        membership?.permissions?.['organization.billing.manage'] === true;
      const systemRole = userDoc.exists ? userDoc.data()?.systemRole : null;
      const isGlobalAdmin = canManageTenantBilling(systemRole || '');

      if (!canManageBilling && isGlobalAdmin) {
        return res.status(409).json({
          error: 'A compra de um novo complemento deve ser concluída pelo responsável financeiro da organização.',
          code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER'
        });
      }
      if (!canManageBilling && !isGlobalAdmin) {
        return res.status(403).json({
          error: 'Você não tem permissão para comprar complementos para esta organização.'
        });
      }

      const service = getBillingService();
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;

      if (isMock) {
         console.error('[Checkout Addon] STRIPE_SECRET_KEY env variable is missing');
         return res.status(400).json({ error: 'A Chave do Stripe não está configurada (Modo Mock).' });
      }

      const products = await service.getProducts();
      const addonItem = products.addons.find(p => p.lookupKey === lookupKey);
      if (!addonItem) {
        return res.status(400).json({ error: 'Addon não encontrado no sistema.' });
      }

      const priceId = await service.getPriceByLookupKey(lookupKey);
      if (!priceId) {
         console.error(`[Checkout Addon] Preço com lookup_key ${lookupKey} não encontrado no Stripe.`);
         return res.status(400).json({ error: 'Addon não encontrado no sistema.' });
      }

      let customerId: string | undefined;
      const subDoc = await db.collection('subscriptions').doc(orgId).get();
      if (subDoc.exists) {
        customerId = subDoc.data()?.stripeCustomerId;
      }
      if (!customerId && userDoc.exists) {
        customerId = userDoc.data()?.stripeCustomerId;
      }

      const stripe = getStripe();
      if (!customerId && email) {
        const customers = await stripe.customers.list({ email, limit: 1 });
        if (customers.data.length > 0) {
           customerId = customers.data[0].id;
        }
      }

      const feature = addonItem.feature;

      const sessionArgs: Stripe.Checkout.SessionCreateParams & { integration_identifier?: string } = {
        integration_identifier: 'millionsnest_kxqvjzpt',
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: 'payment',
        allow_promotion_codes: true,
        client_reference_id: userId,
        metadata: {
          uid: userId,
          userId,
          organizationId: orgId,
          feature,
          type: addonItem.type,
          app: addonItem.app || 'musicscale'
        },
        success_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/dashboard?addon_success=${feature}`,
        cancel_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/dashboard`,
      };

      if (customerId) {
        sessionArgs.customer = customerId;
      } else if (email) {
        sessionArgs.customer_email = email;
      } else {
        return res.status(400).json({ error: 'E-mail autenticado indisponível para o checkout.' });
      }

      const session = await stripe.checkout.sessions.create(sessionArgs);

      console.log('[Checkout Addon] Authorized addon checkout created.', {
        userId,
        organizationId: orgId,
        lookupKey,
      });
      res.json({ url: session.url });
    } catch (e: any) {
      console.error('[Checkout Addon] Error creating checkout session:', e);
      res.status(500).json({ error: e.message });
    }
  });

  app.post('/api/v1/billing/reactivate', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid token' });
      }
      
      const token = authHeader.split('Bearer ')[1];
      let decodedToken;
      try {
        decodedToken = await admin.auth().verifyIdToken(token);
      } catch (err) {
        return res.status(401).json({ error: 'Token verification failed' });
      }

      const uid = decodedToken.uid;
      
      const { organizationId } = req.body;
      if (!organizationId) {
        return res.status(400).json({ error: 'Missing organizationId' });
      }

      if (!db) {
         return res.status(500).json({ error: 'Database error' });
      }

      // Resolve authorization from the canonical organization context.
      // Billing can be delegated explicitly; it is not limited to the role label.
      const [orgContext, userDoc] = await Promise.all([
        resolveUserOrganizationContext(uid),
        db.collection('users').doc(uid).get(),
      ]);
      const orgItem = orgContext.organizations.find((o: any) => o.id === organizationId);
      const membership = orgItem?.membership || null;
      const role = membership?.role || membership?.organizationRole || orgItem?.userRole || null;
      const canManageBilling =
        orgContext.ownedOrganizations.some((org: any) => org.id === organizationId) ||
        role === 'owner' ||
        role === 'admin' ||
        membership?.permissions?.['organization.billing.manage'] === true;

      const systemRole = userDoc.data()?.systemRole || 'user';
      const isSystemAdmin = canManageTenantBilling(systemRole);

      if (!canManageBilling && !isSystemAdmin) {
        return res.status(403).json({
          error: 'Você não tem permissão para gerenciar assinaturas desta organização.'
        });
      }

      // Retrieve the canonical subscription from Firestore and resolve the tenant
      // billing subject independently from the global operator identity.
      const [subDoc, targetOrgDoc] = await Promise.all([
        db.collection('subscriptions').doc(organizationId).get(),
        db.collection('organizations').doc(organizationId).get()
      ]);
      if (!subDoc.exists) {
         return res.status(404).json({ error: 'Nenhuma assinatura encontrada para esta organização.' });
      }
      if (!targetOrgDoc.exists) {
         return res.status(404).json({ error: 'Organização não encontrada.' });
      }

      const targetOrgData = targetOrgDoc.data() || {};
      const targetOwnerUid = String(
        targetOrgData.ownerUid ||
        targetOrgData.ownerUserId ||
        targetOrgData.ownerId ||
        targetOrgData.owner_user_id ||
        ''
      ).trim();
      const billingSubjectUid = isSystemAdmin ? targetOwnerUid : uid;
      if (!billingSubjectUid) {
        return res.status(409).json({
          error: 'A organização precisa ter um responsável definido antes de alterar a assinatura.',
          code: 'BILLING_OWNER_REQUIRED'
        });
      }

      const subData = subDoc.data() as any;
      const stripeSubscriptionId = subData.stripeSubscriptionId;
      const stripeCustomerId = subData.stripeCustomerId;

      if (!stripeSubscriptionId || !stripeCustomerId) {
         if (isSystemAdmin) {
           return res.status(409).json({
             ok: false,
             action: 'customer_checkout_required',
             code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER',
             error: 'A nova contratação deve ser concluída pelo responsável financeiro da organização.'
           });
         }
         return res.json({ 
            ok: true,
            action: 'checkout_required',
            url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/checkout`
          });
      }

      const stripe = getStripe();
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;

      if (isMock) {
         return res.status(400).json({ error: 'A variável STRIPE_SECRET_KEY não está configurada no Vercel.' });
      }

      console.log(`[Reactivate] Fetching stripe subscription ${stripeSubscriptionId} for org ${organizationId}`);
      const stripeSub = await stripe.subscriptions.retrieve(stripeSubscriptionId);

      if (stripeSub.customer !== stripeCustomerId) {
         return res.status(400).json({ error: 'Inconsistência de cliente Stripe. Contate o suporte.' });
      }

      // Identify the real state
      const status = stripeSub.status;
      const cancelAtPeriodEnd = stripeSub.cancel_at_period_end;

      if (status === 'canceled' || status === 'unpaid') {
         // A fresh checkout must stay bound to the tenant's financial owner.
         if (isSystemAdmin) {
           return res.status(409).json({
             ok: false,
             action: 'customer_checkout_required',
             code: 'GLOBAL_CHECKOUT_REQUIRES_TENANT_CUSTOMER',
             error: 'A nova contratação deve ser concluída pelo responsável financeiro da organização.'
           });
         }
         return res.json({ 
           ok: true, 
           action: 'checkout_required', 
           url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/checkout` 
         });
      }

      if ((status === 'active' || status === 'trialing') && cancelAtPeriodEnd) {
         // It's active but scheduled to cancel. Undo the cancellation!
         console.log(`[Reactivate] Removing cancel_at_period_end for sub ${stripeSubscriptionId}`);
         const updatedSub = await stripe.subscriptions.update(stripeSubscriptionId, {
            cancel_at_period_end: false
         });

         // Sync to Firestore immediately so UI updates without waiting for webhook
         await upsertEcosystemSubscription({
             userId: billingSubjectUid,
             orgId: organizationId,
             subscription: updatedSub,
             eventCreatedTs: Math.floor(Date.now() / 1000),
             event_type: 'customer.subscription.updated'
         });

         if (isSystemAdmin) {
           await db.collection(`organizations/${organizationId}/audit_logs`).add({
             action: 'organization.billing.reactivated',
             actorUid: uid,
             actorSystemRole: systemRole || null,
             governanceScope: 'ecosystem_global',
             organizationId,
             stripeSubscriptionId,
             timestamp: admin.firestore.FieldValue.serverTimestamp()
           });
         }

         return res.json({
            ok: true,
            action: 'reactivated',
            subscriptionStatus: updatedSub.status,
            cancelAtPeriodEnd: updatedSub.cancel_at_period_end
         });
      }

      if ((status === 'active' || status === 'trialing') && !cancelAtPeriodEnd) {
         // Already active, nothing to do
         return res.json({
            ok: true,
            action: 'already_active'
         });
      }

      if (status === 'past_due' || status === 'incomplete') {
         // Needs to pay
         return res.json({
            ok: true,
            action: 'payment_required'
         });
      }

      return res.status(400).json({ error: 'Estado da assinatura desconhecido.' });

    } catch (e: any) {
      console.error('[Reactivate] Error reactivating subscription:', e);
      return res.status(500).json({ error: e.message || 'Erro interno ao reativar assinatura.' });
    }
  });

  app.post('/api/v1/billing/portal', async (req, res) => {
    try {
      if (!db) {
         return res.status(500).json({ error: 'Database error' });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      let decodedToken: any;
      try {
        decodedToken = await admin.auth().verifyIdToken(authHeader.slice(7));
      } catch {
        return res.status(401).json({ error: 'Invalid token' });
      }

      const userId = decodedToken.uid;
      const requestedOrganizationId =
        typeof req.body?.organizationId === 'string' && req.body.organizationId.trim()
          ? req.body.organizationId.trim()
          : null;

      const [orgContext, userDoc] = await Promise.all([
        resolveUserOrganizationContext(userId),
        db.collection('users').doc(userId).get(),
      ]);

      const orgId =
        requestedOrganizationId ||
        orgContext.activeOrganizationId ||
        orgContext.primaryOrganizationId;

      if (!orgId) {
        return res.status(400).json({ error: 'Nenhuma organização ativa foi encontrada.' });
      }

      const organizationContext = orgContext.organizations.find((org: any) => org.id === orgId);
      const membership = organizationContext?.membership || null;
      const role = membership?.role || membership?.organizationRole || organizationContext?.userRole || null;
      const canManageBilling =
        orgContext.ownedOrganizations.some((org: any) => org.id === orgId) ||
        role === 'owner' ||
        role === 'admin' ||
        membership?.permissions?.['organization.billing.manage'] === true;
      const systemRole = userDoc.exists ? userDoc.data()?.systemRole : null;
      const isGlobalAdmin = isGlobalPrivilegedRole(systemRole || '');

      if (!canManageBilling && !isGlobalAdmin) {
        return res.status(403).json({
          error: 'Você não tem permissão para gerenciar o faturamento desta organização.'
        });
      }

      let customerId: string | undefined;

      // Organization subscription is canonical for billing. User-level Stripe data
      // remains only as a compatibility fallback for older records.
      const subDoc = await db.collection('subscriptions').doc(orgId).get();
      if (subDoc.exists) {
        customerId = subDoc.data()?.stripeCustomerId;
      }

      // Never fall back to the global administrator's own Stripe identity while
      // operating another tenant. Billing context must always resolve from the
      // target organization (subscription first, then its authoritative owner).
      if (!customerId) {
        const orgSnap = await db.collection('organizations').doc(orgId).get();
        const orgData = orgSnap.exists ? orgSnap.data() || {} : {};
        const ownerUid = orgData.ownerUid || orgData.ownerUserId || orgData.ownerId || orgData.owner_user_id || null;
        const ownerUserDoc = ownerUid
          ? await db.collection('users').doc(String(ownerUid)).get()
          : null;

        if (ownerUserDoc?.exists) {
          customerId = ownerUserDoc.data()?.stripeCustomerId;
        }

        if (!customerId) {
          const ownerEmail = orgData.ownerEmail || (ownerUserDoc?.exists ? ownerUserDoc.data()?.email : null);
          if (ownerEmail) {
            const stripeLookup = getStripe();
            const customers = await stripeLookup.customers.list({ email: ownerEmail, limit: 1 });
            if (customers.data.length > 0) {
              customerId = customers.data[0].id;
            }
          }
        }
      }

      if (!customerId) {
         return res.status(404).json({ error: "ID de cliente Stripe não encontrado." });
      }

      const stripe = getStripe();
      const isMock = process.env.STRIPE_SECRET_KEY === undefined;

      if (isMock) {
         console.error('[Portal] STRIPE_SECRET_KEY env variable is missing');
         return res.status(400).json({ error: 'A variável STRIPE_SECRET_KEY não está configurada no Vercel.' });
      }

      console.log('[Portal] Creating authorized billing portal session.', {
        userId,
        organizationId: orgId,
      });

      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${process.env.VITE_APP_URL || 'http://localhost:3000'}/dashboard`,
      });

      if (isGlobalAdmin) {
        await db.collection(`organizations/${orgId}/audit_logs`).add({
          action: 'organization.billing.portal_opened',
          actorUid: userId,
          actorSystemRole: systemRole || null,
          governanceScope: 'ecosystem_global',
          organizationId: orgId,
          timestamp: admin.firestore.FieldValue.serverTimestamp()
        });
      }

      res.json({ url: session.url });
    } catch (e: any) {
      console.error('[Portal] Error creating portal session:', e);
      res.status(500).json({ error: e.message });
    }
  });

  // API Fallback mechanism to prevent 405 issues from express.static
  app.all('/api/*', (req, res) => {
    // Se a requisição chegou aqui é porque bateu no endpoint /api/ mas não deu match em router de method nenhum
    res.status(404).json({
      success: false,
      error: 'API_ENDPOINT_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.path} não foi encontrado no backend.`,
    });
  });

  // Vite middleware for development (Só roda localmente)
  if (process.env.NODE_ENV !== "production" || !process.env.VERCEL) {
    if (process.env.NODE_ENV !== "production") {
      try {
        const vitePath = 'vite'; // Trick Vercel's NFT static analyzer
        const viteModule = await import(vitePath);
        const vite = await viteModule.createServer({
          server: { middlewareMode: true },
          appType: "spa",
        });
        app.use(vite.middlewares);
      } catch (err: any) {
        console.warn('[Server] Vite middleware bypassed:', err.message);
      }
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath, {
        setHeaders: (res, path) => {
          if (path.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (path.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        }
      }));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    if (!process.env.VERCEL) {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
    }
  }

  // Global error handler to prevent HTML responses
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('[Express Error]', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Internal Server Error' });
    }
  });

  return app;
  } catch (err: any) {
    console.error('[SERVER BOOTSTRAP FATAL ERROR]', err.message);
    console.error(err.stack);
    
    // Return a dummy express app that always returns 500 JSON to prevent serverless crashes and HTML responses
    const fallbackApp = express();
    fallbackApp.all('*', (req, res) => {
      res.status(500).json({ success: false, error: 'Server unavailable due to initialization crash', details: err.message });
    });
    return fallbackApp;
  }
}

const appPromise = startServer();

export default async function (req: any, res: any) {
  const app = await appPromise;
  app(req, res);
}

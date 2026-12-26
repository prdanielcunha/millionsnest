// Pure, server-only contract. No network, billing mutation, or CAPI activation.
// Caller must derive evidence from authoritative committed records, never a client request.
import { createHmac } from 'node:crypto';
export type ConversionEvidence =
  | { kind: 'trial'; product: 'musicscale'; transition: 'started' | 'pending' | 'already_active' | 'paid'; canonicalKey: string; occurredAt: number }
  | { kind: 'subscription'; product: 'musicscale'; verifiedPaidInvoice: boolean; canonicalSubscriptionActive: boolean; firstPositivePaidInvoice: boolean; amountPaid: number; currency: string; canonicalKey: string; occurredAt: number };
export function classifyMarketingConversion(evidence: ConversionEvidence, dedupSecret: string) {
  if (dedupSecret.length < 32 || evidence.product !== 'musicscale' || !evidence.canonicalKey ||
      !Number.isSafeInteger(evidence.occurredAt) || evidence.occurredAt <= 0) return null;
  const eventName = evidence.kind === 'trial' ? 'StartTrial' : 'Subscribe';
  if (evidence.kind === 'trial' && evidence.transition !== 'started') return null;
  if (evidence.kind === 'subscription' && (!evidence.verifiedPaidInvoice || !evidence.canonicalSubscriptionActive ||
      !evidence.firstPositivePaidInvoice || !Number.isSafeInteger(evidence.amountPaid) || evidence.amountPaid <= 0 ||
      !/^[A-Z]{3}$/.test(evidence.currency))) return null;
  const eventId = createHmac('sha256', dedupSecret).update(JSON.stringify([evidence.product,eventName,evidence.canonicalKey])).digest('hex');
  // No organization, subscription, invoice, user identifier or monetary value in this DTO.
  return {event_name:eventName,event_id:eventId,event_time:Math.floor(evidence.occurredAt/1000),
    custom_data:{product:evidence.product,content_category:evidence.product}} as const;
}

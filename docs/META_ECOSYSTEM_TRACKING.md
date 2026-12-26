# Meta measurement — shared contract, independent activation

Audit (2026-12-26): Hub production base eaa3c74db2c86318aa1dcc1649f74f59ebb3040c; Lumévia main d7299c1 (PR #75).
Dataset approved by owner: MillionsNest-Pixel 1145149864797117. Do not reassign independent datasets (including Merry Minutes/NestAffiliate).
Only MusicScale is configured in the Hub; no Hub-wide, login, account, subscription or app tracker.

## Product contract
- `product` and `content_category`: stable product slug; MusicScale = musicscale; Lumévia = lumevia; future Hub = millionsnest (not enabled).
- Explicit per-product opt-in/opt-out on each origin; do not copy consent or cookie IDs across domains.
- Track PageView, ViewContent, Contact (click, not completed conversation), custom TrialCtaClick (not conversion).
- Use trackSingle/trackSingleCustom, never broadcast; UUID eventID per browser event. Page view once per page consent session. Existing Lumévia event names remain unchanged and are distinguishable by Lumevia prefix and source domain. Its PageView/Contact use trackSingle and its own local consent.
- UTM source/medium allowlists; numeric campaign/ad identifiers only; duplicate, unknown or sensitive queries and non-origin referrers fail closed. No arbitrary UTM text, account identifiers, raw referrer, advanced matching or form content in custom data. Existing first-party campaign code analytics remains separate.
- Revocation stops application events, revokes SDK consent, discards queued events if SDK has not loaded, expires host-visible first-party cookies. Cannot retract previously transmitted events or independently controlled Meta/other-domain cookies.

## Real conversions — source of truth, not clicks
- StartTrial: committed first-access transaction in MusicScaleNoCardTrialService.beginMusicScaleTrialOnFirstAccess, `started:true` ONLY, or authoritative musicscale_internal_trials firstAccessAt; pending provisioning, retry, expired trial and paid bypass do not qualify.
- Subscribe: signature-verified invoice.paid, canonical MusicScale subscription synchronization success, positive payment, first positive paid invoice for that subscription (history reconciliation required; renewals and zero-value invoices do not qualify). Checkout completion alone is not payment. Existing Stripe webhook and entitlements intentionally unchanged.
- MarketingConversionContract is a pure tested classifier, not a webhook or CAPI transport. It creates stable opaque HMAC event IDs from authoritative canonical keys. No external requests or billing writes. Browser must reuse the same ID if ever emitting the same canonical conversion. A server-side persistent idempotent outbox, durable retry/retention, consent lookup at dispatch, and reconciliation across historical records are prerequisites for live conversion delivery. Do not deploy an unverified live sender.
- CAPI access token has not been authorized/located; NestAffiliate ad library token is NOT a CAPI token. No live conversion transmission, no backfill. To enable: authorized dataset token stored in Secret Manager, select a supported Graph API version, validate dataset settings and lawful/non-sensitive eligibility, implement server-side consent linkage + outbox and verify dedup using Meta Test Events prior to enabling. User data matching fields are intentionally not included; no sensitive religious information or proxies are to be transmitted.

## Deployment gate
Both Hosting and Cloud Run builds receive the public dataset ID. Repository variable MUSICSCALE_META_PIXEL_ENABLED must explicitly be true to enable browser SDK; unset is off. Do not enable before validating dataset automatic advanced matching and automatic event collection are disabled, reviewing Meta Business Tools restrictions (MusicScale can be used by religious organizations), verifying permitted URL/referrer and cookie behavior, and obtaining approval for eligible data. Client gate is not a substitute for Meta account settings. No token in VITE_*.
Run typecheck/build, the two scripts bundled with esbuild, and scripts/smoke_musicscale_conversion.mjs on a local enabled build with **all Meta and external requests intercepted**. Never send QA events to live dataset. Confirm production with gate off. No Firebase/Cloud Run credentials, billing or data schema changes in this PR.

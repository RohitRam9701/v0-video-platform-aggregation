# Omni vid TODO and implementation roadmap

This file tracks unfinished work so important product requirements are not lost between development sessions. Update the checkboxes only after the corresponding implementation and verification are complete.

## Priority 0: Secure publishing foundation

- [ ] Choose and configure a persistent backend for production data. Proposed: Supabase Postgres.
- [ ] Configure authentication. Proposed: Supabase Auth. Every account and profile must have a stable server-verified identity.
- [ ] Define and apply database migrations for profiles, videos, preview assets, communities, community memberships, collections, playlists, subscription products, payment records, entitlements, and audit events.
- [ ] Replace browser `localStorage` as the authority for cross-account video ownership, community membership, publication state, and paid access. Local storage may remain a cache or offline layer only.
- [ ] Add server-side authorization policies (including row-level security where applicable) for every read, write, update, delete, and playback request.
- [ ] Keep provider credentials and payment secrets server-side. Never expose service-role keys, webhook secrets, or private storage credentials to the browser.
- [ ] Document environment variables and add a safe `.env.example` containing names and placeholders only. Never commit real secrets.

## Priority 1: Complete Personal and Community publishing

### Publishing choices

- [ ] Preserve the three primary publishing choices in both Personal Videos and Community Videos:
  - Private: owner-only for Personal Videos; community-defined restricted access for Community Videos.
  - Public Free: publicly discoverable and full video playable by everyone.
  - Public Paid: publicly discoverable preview; full original playable only for users with a valid entitlement.
- [ ] Keep visibility separate from pricing and authorization. Changing a collection or playlist visibility must never silently change any video's visibility or access policy.
- [ ] Personal Private videos use free personal storage and are not publicly listed.
- [ ] Personal Public Paid publishing must not require creating a community.
- [ ] Community publishing must use that community's membership and paid-access rules, independently of Personal subscription rules.
- [ ] Define and test how existing videos are migrated. Do not silently expose existing private uploads or grant paid access.

### Preview discovery and playback

- [ ] Support a separate preview asset for every Public Paid video. Support trailers, samples, highlights, and owner-selected preview clips.
- [ ] Add preview upload, replacement, removal, metadata, thumbnail, and playback UI.
- [ ] Publish preview metadata to public discovery/search endpoints without publishing the original full-video asset or its private storage URL.
- [ ] Add public video detail pages that show the preview and clearly explain the access requirement for the full video.
- [ ] Ensure preview playback works for signed-out visitors where the owner has made the preview public.
- [ ] Keep original and preview assets separately addressable and separately permissioned.
- [ ] Prevent original video URLs, storage identifiers, manifests, or downloadable source files from appearing in public API responses, page source, logs, or preview requests.
- [ ] Verify that preview assets cannot be used to retrieve the original full video.

### Server-side full-video authorization

- [ ] Create a server-side playback authorization endpoint. It must authenticate the requester and verify the video's publication/access policy on every grant.
- [ ] For Personal Public Paid videos, verify the owner's Personal subscription product and the viewer's active entitlement.
- [ ] For Community Public Paid videos, verify the correct community membership and the applicable paid entitlement.
- [ ] Enforce owner, profile, community, and account boundaries. A membership in one community must not grant access to another.
- [ ] Return short-lived playback URLs or tokens only after authorization. Do not rely on hidden UI controls or client-side checks.
- [ ] Revoke or deny access after subscription expiry, cancellation, refund, chargeback, membership removal, or account suspension according to the defined policy.
- [ ] Add rate limits, abuse protection, authorization audit logs, and safe error responses.
- [ ] Test direct URL access, copied URLs, expired tokens, unauthenticated requests, cross-account access, and privilege escalation.

## Priority 1A: Independent channel management

- [x] Keep the left sidebar focused on navigation. Remove the separate top-level "Your Channel" control. Personal and Community Videos are separate top-level workspaces.
- [x] Personal Videos has its own browser-style channel tabs. Each personal tab scopes its videos, collections, playlists and subscription rules. The existing manager handles personal channel creation, rename, avatar and deletion.
- [x] Community Videos has its own browser-style channel tabs and an independent Community channel registry, active selection, create and delete controls.
- [x] Each Community channel has its own identity, avatar, owner, admins, members and membership access settings.
- [x] Community uploads store a separate communityChannelId. Community videos and their collections/playlists are filtered and stored per selected Community channel.
- [x] Personal subscription settings and Community membership settings are displayed and managed separately. Changing the active Personal channel does not change the active Community channel selection.
- [x] Personal channel management is consolidated into the selected channel's Channel Settings, Subscription Settings and Subscribers tabs. Channel Settings includes channel-specific rename, display picture and confirmed deletion; the separate Manage channels button is removed.
- [x] Use matching four-section channel management layouts: Personal (Channel Settings, Subscription Settings, Subscribers, Followers) and Community (Channel Settings, Membership Settings, Members, Followers). Community followers are separate from members and can access public free videos without joining; account-backed follow records and live follower directories/counts remain pending.
- [ ] Verify legacy community identity, roles, access tiers and existing community uploads are migrated to independent community IDs without changing access or losing content.
- [ ] Verify existing organizer data migration and per-channel isolation with multiple personal and community channels.
- [ ] Add automated tests proving personal/community channel switching, uploads, collections, playlists, subscription and membership settings never cross-contaminate.
- [ ] Verify profile switching and normal/Adult mode separation for both channel systems.



## Priority 1B: Channel plan limits and subscriber/member management

- [x] Set a free allowance of 3 Personal channels per profile and 2 Community channels per profile.
- [x] Enforce Personal channel creation limits in the profile channel store across Normal and Adult modes.
- [x] Enforce Community channel creation limits across the profile's Normal and Adult Community channel registries.
- [x] Add upgrade entry points in the Personal and Community channel managers. Checkout remains disabled until payment infrastructure is configured.
- [x] Add a Personal channel-specific Subscribers section, with an explicit pending state until subscriber records are backed by authenticated accounts and verified subscription payments.
- [x] Add a dedicated, searchable Members overview for the selected Community channel, showing owner, admins and members together with role labels and removal controls. Keep membership access/pricing settings in a separate tab.
- [x] Show the active profile display picture in the sidebar and visually distinguish Personal channel and Community channel tabs with separate fallback icons/styles.
- [ ] Build the channel-plan checkout page and connect it to verified payment products, payment webhooks and entitlement updates.
- [ ] Implement server-backed subscriber identities, subscription status, renewal/cancellation/refund state and channel-scoped subscriber queries.
- [ ] Verify free-limit enforcement with multiple profiles, including profile switching and both Normal/Adult modes.
- [ ] Add automated tests proving Personal subscribers never appear as Community members and vice versa.
- [ ] Replace local profile-based Community member records with server-backed account membership before enabling cross-account communities.

## Channel engagement prototype status

- [x] Add channel-ID-scoped Personal and Community follower records in a separate local prototype store.
- [x] Keep Personal subscriptions and Community memberships in separate collections and channel kinds.
- [x] Add explicit free-tier activation helpers. Following never activates subscription or membership.
- [x] Refuse to activate paid access from client-side actions. Paid requests show a payment-required state and create no entitlement until verified server payment integration exists.
- [x] Add local Personal Subscribers and Followers overviews and Community Members access-activation and Followers overviews.
- [x] Local prototype: calculate cancellation against the exact stored activation timestamp; within 24 hours access is revoked locally, while later cancellation preserves access through the current calendar-month end. Production must use server timestamps.
- [x] Add a Personal and Community channel preview route with explicit Follow, free Subscribe / Join, and paid access request controls. Add a profile switcher so local profiles can exercise the viewer flow.
- [ ] Replace the local prototype store with authenticated server records, account identities, server timestamps, database constraints and authorization policies.
- [ ] Implement verified paid checkout, payment webhooks, monthly renewals, price changes, cancellation and refund processing. Do not treat the local prototype as production billing.
- [x] Add automated tests for Personal/Community separation, explicit free activation, paid-access denial without payment, follower independence, exact 24-hour cancellation boundaries, monthly renewals and current-price changes. (Execution/build verification still required.)

## Monthly subscription and membership billing policy

- [x] Local prototype: use one fixed calendar-month billing cycle for Personal subscriptions and Community memberships. Renewal is scheduled for the first day of each month.
- [x] Local prototype: a user may join at any time and receives access through the end of that calendar month. No initial-month proration.
- [x] Local prototype: apply the channel's current monthly price at the next renewal to existing free members too. If the new price is positive, change the record to payment_required and revoke access until payment is integrated. No grandfather pricing.
- [ ] Production requirement: start the exact 24-hour cancellation window from the server-recorded activation timestamp, stored in UTC. The local prototype uses the browser activation timestamp only and is not authoritative.
- [ ] A cancellation received within the first 24 hours is within the cancellation window. Define and implement the corresponding payment/refund handling before launch; never imply a refund unless it has been processed and verified.
- [x] Local prototype: cancellation after 24 hours prevents the next renewal and preserves access through the end of the current calendar month.
- [x] Local prototype: apply the same renewal, price-change and cancellation logic to separate Personal subscription and Community membership collections.
- [ ] Use server-side timestamps and verified payment events as the source of truth. Client clocks, browser storage, and UI timers must not determine cancellation eligibility or billing status.

## Priority 2: Payments and subscription verification

- [ ] Select and configure the payment provider. Proposed for India: Razorpay. Confirm supported recurring-payment and marketplace requirements before production use.
- [ ] Create server-side plans/products and map each paid video or community access tier to an explicit product/entitlement.
- [ ] Implement checkout creation on the server. Never trust a client-submitted amount, payment status, or plan identifier without server validation.
- [ ] Verify payment signatures on the server.
- [ ] Implement signed webhook handling with signature verification, idempotency, replay protection, and event logging.
- [ ] Persist payment attempts, successful payments, refunds, disputes/chargebacks, subscription status, renewal dates, and entitlement history.
- [ ] Grant entitlements only after verified provider confirmation. A browser success redirect alone must never unlock a video.
- [ ] Handle subscription renewal, failed payment, grace period (if adopted), cancellation, expiry, refund, and chargeback.
- [ ] Define creator payout, platform fees, tax, refund, and dispute policies before enabling creator monetization or marketplace payouts.
- [ ] Use provider test mode and test credentials first. Do not enable live charges until the account, webhook, legal, tax, and refund setup is ready.

## Priority 3: Cross-account publishing and sharing

- [ ] Publish public video pages using stable, non-guessable public identifiers or slugs.
- [ ] Add public discovery/search indexes for Public Free videos and Public Paid preview listings only.
- [ ] Add server-side visibility filters to every feed, search, profile, community, collection, and playlist endpoint.
- [ ] Make public collections and playlists show only items that the viewer is allowed to discover. A public collection must not expose a private video or its original asset.
- [ ] Ensure a private collection/playlist remains private regardless of the visibility of its individual videos.
- [ ] Support sharing links and appropriate preview metadata for public pages.
- [ ] Add account ownership and community role checks for editing, deleting, publishing, and moderating content.
- [ ] Verify that changing ownership, leaving a community, deleting a profile, or deleting a community does not accidentally leak or orphan protected assets.

## Priority 4: Testing, deployment, and operations

- [ ] Add automated unit and integration tests for all three publishing choices in Personal and Community Videos.
- [ ] Add authorization tests for owner, non-owner, subscriber, non-subscriber, community member, non-member, moderator, and administrator roles.
- [ ] Add payment webhook tests for valid, invalid, duplicate, delayed, and out-of-order events.
- [ ] Add end-to-end tests for upload, preview publication, discovery, checkout, verified payment, full playback, cancellation, expiry, and refund.
- [ ] Run lint, type checks, test suites, and production build. Fix all failures.
- [ ] Deploy to a preview environment and verify the full workflow before production release.
- [ ] Configure production environment variables and webhook endpoints through the hosting/provider dashboards. Keep all secrets out of Git.
- [ ] Add backups, database migration/rollback procedures, storage cleanup jobs, monitoring, and incident recovery notes.
- [ ] Update README documentation and user-facing explanations after implementation is verified.

## Current implementation notes

- The repository already contains Personal Videos and Community Videos upload flows, visibility and pricing settings, and local subscription/membership access configuration.
- Separate preview-asset fields and storage handling, plus upload UI for Private, Public Free, and Public Paid, were added in recent commits. Treat these as implementation work that still needs build/runtime verification, not as proof of production-ready playback authorization.
- The existing browser-local metadata and membership model is not sufficient for secure cross-account publishing or payment enforcement.
- The linked Vercel project was inspected during planning and had no configured project environment variables at that time. Recheck before implementation; do not assume that is still current.
- Proposed backend/payment choices (Supabase and Razorpay) are recommendations, not yet confirmed or connected.

## Definition of done

This work is complete only when a user can publish a Personal or Community video using the intended rules, an unauthenticated visitor can discover and play only the permitted public preview, a verified entitled user can securely play the full original, and a non-entitled user cannot retrieve it by changing URLs, API calls, or browser state. Payment events, membership changes, expiry, refunds, and cross-account boundaries must be verified by automated tests and a deployed end-to-end test.

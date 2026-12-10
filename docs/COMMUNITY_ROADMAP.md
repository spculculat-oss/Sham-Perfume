# Sham Community — development roadmap

**Audit date:** 2026-12-02  
**Baseline:** `main` at `35f4b1ffa8139f7c319cdb805d92f212b38c4dd2`  
**Scope:** preserve all existing community capabilities; extend them in isolated, tested pull requests. This document is a code-backed inventory, not a claim that production services or external media storage have been verified.

## Current capabilities found in source

- Social feed, posts, comments, reactions, polls, saved posts, stories and profiles.
- Friends, blocking, member search, notifications, direct/group messenger and voice messages.
- Discussion threads, replies, voting, accepted answers, and links from discussions to members' saved formulas.
- Groups with public/closed visibility, membership and group feeds.
- Events with online/live categories and RSVP.
- Watch page with a curated video/reel presentation.
- Live audio/video calls and interactive live-stream studio, including pinned formulas, chat and reactions.
- Store directory/pages, product reviews, member mail and merchant portal.
- Admin community panel with reports, content moderation, automated-post moderation cases, review/reversal notes and audit log.

## Verified gaps and limits

### 1. Moderation is not yet one consistent pipeline

- The report API accepts: `post`, `comment`, `user`, `message`, `product`, `store`, `story`, `thread`, `reply`, and `review`.
- Reporting UI is already present in the feed/profile, stories, discussions, store pages and messenger. Do not recreate these surfaces.
- Admin report previews currently resolve text for posts, comments, stories, threads, replies and reviews. Other accepted target kinds do not get the same contextual preview.
- The generic moderation map currently covers posts, comments, stories, threads, replies and product reviews. User, message, product and store reports need an appropriate review workflow rather than a misleading generic hide action.
- Automatic lexical moderation creates strike/case records for feed posts. Comments and discussion text are rejected by server checks, but do not enter the same review-case/appeal workflow.
- The member can be told that an admin may review a removed post, but there is no dedicated member-submitted appeal record/form or member-visible appeal status. Admin reversal exists; that is not the same as a member appeal.
- Stories, private messages, product reviews, groups, events and live chat must be assessed separately before claiming equivalent automated moderation.

### 2. Media experience is split across separate features

- Watch currently provides a curated viewing surface; this audit did not find a full member-owned media library or creator upload/publishing workflow behind it.
- Live streaming and calls already exist and must be retained; they are not a reason to build another streaming stack.
- No dedicated music/audio discovery library, playlists, rights metadata, or member audio publishing center was found.
- Any music feature must support only audio the uploader owns or is licensed to share, with reporting/takedown and storage limits. Do not bundle unlicensed commercial music.

### 3. Community depth and quality

- Groups and events already exist. The next work should improve group roles/moderation, event reporting and post-event follow-up, not rebuild their basic CRUD flows.
- Review the mobile and desktop flows for stories, groups, events, watch, calls and live broadcasts with real browser tests.
- Measure upload size, playback startup, stream reconnection, accessibility, RTL/English labels, and API failure states.

## Delivery sequence

### Phase 1 — trustworthy moderation (first implementation priority)
1. Add a member-facing appeal workflow for automatic feed-post moderation, tied to the exact moderation case and protected against duplicate/open appeals.
2. Add an admin queue for appeals with required decision notes, audit entries and clear status transitions.
3. Expand report previews/actions for supported target kinds. Keep message privacy: a report must not grant general admin access to private conversations; any message review must use the existing audited-access policy.
4. Align server-side moderation behavior and tests across each content type; do not silently extend bans to content types without policy tests.
5. Add integration tests for owner/member authorization, rate limits, duplicate appeals, stale cases, reversals, and audit history.

### Phase 2 — creator media and audio
1. Design a rights-aware audio library and member publishing flow.
2. Define storage provider, quotas, file-size/type validation, malware scanning, transcoding and streaming delivery before UI implementation.
3. Add playlists, favorites, creator profiles, accessibility controls and reporting/takedown.
4. Integrate Watch with member-created videos only after the upload and moderation pipeline is ready.

### Phase 3 — groups, events and live experience
1. Group owner/moderator roles and safe moderation tools.
2. Event reporting, host controls, RSVP privacy and post-event resources.
3. Live chat safety, block/report behavior, reconnect handling and stream health telemetry.
4. Cross-link lab formulas, groups, events and live sessions without duplicating records.

### Phase 4 — reliability and adoption
1. Browser-driven mobile/desktop tests for all community journeys.
2. API contract and migration tests against the supported PostgreSQL-compatible database.
3. Performance budgets for feed, Watch, media and live features.
4. Operational dashboards for report handling, stream health and media storage; no exposure of private message content.

## Guardrails

- Do not edit `.github/workflows/`, `src/data/live/`, `docs/legal/`, or `src/لغات/ai/` as part of ordinary feature work.
- Never add scheduled or robot push/workflow-run Actions; robots run on their own server.
- Never force-push or modify `main` directly.
- Every implementation change goes through a dedicated branch and pull request.
- Run `npm run lint`, `npm test`, and `npm run build` plus targeted browser/API checks. Merge only after required checks pass.
- Preserve current behavior and data. Database changes must be additive migrations with migration tests and safe rollback/recovery notes.
- Do not claim a feature is deployed or production-verified solely because a source build succeeds.

## Phase 1 delivery record — 2026-12-02

The first moderation hardening tranche is merged:

- PR #722 records the source-backed capability inventory and staged roadmap.
- PR #723 adds member appeals for eligible automatic feed-post moderation cases, with an administrator review queue and audit trail. Accepting an appeal restores the post and reverses its matching strike; it does not lift an independent account ban. Banned-member recovery appeals remain a separately scoped follow-up.
- PR #724 adds contextual report previews for members, products, stores, and private messages. Private-message previews expose metadata only, never message text or attachments.

Validation was run against isolated branches for each PR using the repository's Pages workflow. Type checking, regression tests, Vercel build and route tests, EdgeOne checks, Pages path checks, and SEO checks passed after the migration-test expectations and report-preview SQL were corrected. The final merged main revision is undergoing its own release verification before deployment.

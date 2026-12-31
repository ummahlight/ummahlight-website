# UmmahLight Market and WPF membership (Cloudflare Pages)

This is a database-backed first release. No personal data is written to Git, browser storage, public files or an external form service. The public directory only serves approved seller portfolios and seller-selected business contact details. Membership responses and media awaiting moderation are private.

## Activate on Cloudflare

1. In the Cloudflare dashboard, create a D1 database named `ummahlight-community` (or use a dedicated existing database after confirming it contains no unrelated data).
2. In the existing **UmmahLight Pages project**, Settings → Bindings, configure a production D1 binding called `COMMUNITY_DB`. For staging, use a different D1 database.
3. Add a production encrypted secret named `COMMUNITY_ADMIN_TOKEN` with at least 32 random characters. Do not put it in Git, public code, chat or URL parameters. Store it in the owner's password manager. Use a separate staging token.
4. Redeploy the actual production branch (`development/cloudflare-modernization` has been observed in live release metadata). Visit the administrator screen at `/#community-admin`, enter the secret and choose **Initialize database**. This creates the schema automatically. Then open the dashboard.
5. Visit `/api/community/health` to check `{"ready":true}`. Submit test accounts using approved test information in the staging database, verify moderation and public access, and delete them. Test phones and country search before advertising the launch.

If configuration is absent, the forms explicitly display that submissions are closed and do not save or transmit any personal information.

## Included in this first release

- Business portfolios with one to three products, country/city and category discovery, up to two photos per product, a short local MP4/WebM (maximum 4 MiB) or an embedded YouTube video, optional pricing and direct business contact. Photographs are resized and re-encoded in-browser; only approved media is served publicly.
- Share only business address and contact details explicitly selected by the adult seller. Private account email stays in the moderation queue.
- Moderation, approval/rejection, owner code for listing status/withdrawal, and administrator unpublish/remove-media.
- Private membership registry: full name, email, country, approximate joining year, optional city, language, participation interests and original-language suggestions. Adult members only for this release. This registers a request, not independently verified identity/membership.
- Admin queue shows the most recent 100 registrations and the first 100 pending/published portfolios; add pagination and exports before large-scale rollout. No automatic translation is sent to third-party AI.
- Same-origin submissions, bounded requests, restrictive file types, file-size limits, prepared statements, admin token, per-day rate limits and private by default.
- D1 database size/free-tier limits make this short-media design appropriate for beta use. Migrate to dedicated media storage (e.g. R2) before large scale or larger videos. Do not switch to a paid service without confirming costs.
- No checkout/payment system. Seller and buyer communicate directly. No verification badge is invented; administrator approval is moderation, not an endorsement or identity verification.
- Review foundation privacy notice, retention schedule, email verification, abuse reporting, moderation rules and administrator access governance before broad public promotion. The public market should not accept home addresses or credentials. Administrator can delete membership records on request.

## Local tests

Run `npm test` on Node 22.13+ (includes the sqlite-based D1 adapter tests). Tests exercise missing bindings, configuration, private data, origin checks, approval, filtering, image/video access, byte ranges, removal and rate limits. They do not replace Cloudflare runtime/live tests.

## Simplified market registration and business directory

No verification code or email is needed to submit a business. Successful registration displays an optional private management code for later status checks or withdrawal. Business names and optionally consented public representative names appear only after approval. The administrator can search and refresh pending/approved registrations. A shop expands into its complete product catalogue. Up to 12 products; images and videos are optional, with 16 uploaded files and 6 MB total media limit. Retry references prevent duplicate registrations when a connection fails after saving. Existing D1 records and bindings are preserved.

## Name-only registration and separate media upload

Only a business name and publication consent are required. Email, country, products, photos, videos, and public contact details may be omitted. The new UI saves the pending portfolio first, then sends optional media in 4 MiB transfer parts, with 512 KiB D1 rows, retry-safe part writes, progress, and a skip control. Direct videos may be up to 100 MiB; total reserved per business 160 MiB, total market media 280 MiB (heads up: the Cloudflare D1 Free database has a 500 MB maximum; keep space for registrations). Larger videos can be linked from YouTube. Incomplete upload reservations expire after 24h, with cleanup on the next upload/moderation. Approval is blocked while media is staged, and unlinked media is inaccessible. Existing small files and range playback are preserved. No paid object storage was enabled.

## Discoverable directory and direct business pages
New sellers explicitly consent to immediate public listing, and their business appears in the category directory without administrator approval. The optional primary business category works without a product. Existing pending portfolios retain their original publication terms: the administrator may review and publish them, or the seller may consent to immediate publishing using their private management code. Existing private registration emails remain private. Publicly selected email, phone, WhatsApp, location, address, products and media appear in the listing/profile. A unique public link (#market-shop?id=...) can be opened directly, shared or accessed from the directory. All seller-published listings are unverified; the administrator retains unpublish control and visitors can report concerns using the foundation email. Staged uploads remain inaccessible until completed, even when the business is published first.

## December 31: registration paused and private administrator dashboard

The public Membership page is now the Prayer & Service Centre; the form has been removed. The API rejects new membership registrations (HTTP 410) unless `COMMUNITY_MEMBERSHIP_OPEN` is explicitly set to `true`. Existing D1 member records are untouched. Public marketplace listings and seller registration remain open. The footer and community page link to `/#community-admin`. The authenticated queue shows exact unfiltered totals, member/business search, and 50 records per page for each category. No private counts or names are included in public responses. Use the existing administrator secret to sign in; do not share it by chat or expose it in Git. If the token was lost, the owner may rotate it securely in Cloudflare without changing the database binding or deleting records.

# Instagram API (Instagram Login) — Content Publishing Setup
Researched Dec 27, 2026, from Meta developer docs as summarised by multiple Dec-2026 guides.

## 1. Permission + App Review
- Publish permission: `instagram_business_content_publish` (plus `instagram_business_basic`).
  Old names (`business_content_publish`) were deprecated Jan 27, 2025 — do not use them.
- Publishing to Mosaic's OWN professional account (@fatedailyofficial): **no App Review needed.**
  Standard Access covers accounts holding a role on the app (admin/developer/tester).
- App Review + Business Verification are required only for Advanced Access — publishing
  to accounts the app owner does NOT own/manage. Not our case.

## 2. Tokens
- OAuth code → short-lived token (~1 hour) → exchange for long-lived token.
- Long-lived token: **60 days**. No separate refresh token.
- Refresh: `GET graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token`,
  allowed once the token is ≥24 hours old and still valid; each refresh resets the 60 days.
- If it lapses unrefreshed for 60 days it dies — Mosaic must re-authorize. Refresh on a schedule.

## 3. Carousel flow (host: graph.instagram.com)
1. Per slide: `POST /{ig-user-id}/media` with `image_url` + `is_carousel_item=true`; poll `GET /{container-id}?fields=status_code` until `FINISHED`.
2. Parent: `POST /{ig-user-id}/media` with `media_type=CAROUSEL`, `children=<child ids>`, `caption`; poll until `FINISHED`.
3. Publish: `POST /{ig-user-id}/media_publish` with `creation_id=<parent id>`. (2–10 items; containers expire in 24h; ~100 posts/24h cap.)

## 4. Top 3 blockers
1. **Images must be JPEG at a public, no-login URL** (≤8 MB, aspect 4:5–1.91:1). Our cards are
   PNG — must convert to JPEG and host publicly (e.g. on fatedaily.app) before any post.
2. **Token babysitting:** 60-day expiry; a missed refresh means Mosaic re-signs-in. Needs a
   scheduled refresh job, and the token stored securely (never in chat/repo).
3. **Setup churn risk:** Meta is steering new apps toward "Unified Login" (one Dec-2026 source
   says new apps can no longer add classic Instagram Login). Verify which setup the new app
   offers at creation time; permission names/endpoints differ slightly under Unified Login.

## Muse does
- Create the Meta developer app (Business type), add Instagram product, set redirect URI.
- Build the OAuth link with the two scopes above; exchange code; store token in Secure Vault.
- Convert card PNGs → JPEG, host them at public fatedaily.app URLs.
- Write + run the publish script (container flow above) and a token-refresh cron.
- Test-publish one carousel and verify it live before handing over.

## Mosaic does
- Confirm @fatedailyofficial is a professional (Business/Creator) account — required, personal can't publish.
- Open Muse's OAuth link once and sign in to Instagram to grant the two permissions.
- Re-authorize only if the token ever lapses (Muse's refresh job should prevent this).
- Nothing else: no Facebook Page, no passwords shared in chat, no per-post approval needed after setup.

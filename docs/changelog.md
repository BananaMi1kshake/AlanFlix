# AlanFlix changelog — December 2026
## Mobile and playback recovery
- Hardened typed catalog identity, search/route request cancellation, stale responses, and mobile layout/safe areas.
- Corrected the Harry Potter TV catalog identity handling; isolated a known wrong-title response, then used the tested IMDb mapping for the approved film/TV player.
- Migrated regular film and TV playback to the approved player while retaining the separate anime player and SUB/DUB controls.
- Added explicit player reload, user-initiated playback, mobile layout/fullscreen permissions, and safeguards against invalid catalog and episode IDs.
- Provider availability and actual playback remain external; no new media is hosted.
## Account and community restoration
- Recovered Google sign-in, existing Firestore watchlist and recently viewed/Continue Watching data, account-specific sync and guest history.
- Added confirmed server reads, readable timeout/permission diagnostics, retries and transaction-based updates that preserve unrelated account data.
- Restored ratings (including rater names), comments, community feed, and clickable profiles. Older untyped interactions remain separate to avoid attaching them to the wrong movie or show.
- Private account documents remain owner-only; shared profile watchlists and history are bounded snapshots. Independent sharing controls, profile bio and accent, and private follows were added.
- Updated Firestore rules to enforce signed-in social access, author-scoped writes and visibility settings; the project owner must publish these rules manually.
## Visual and discovery refresh
- Charcoal/red responsive UI, original wordmark, redesigned homepage, featured-title picker, category navigation, search, mobile bottom navigation, title cards, detail pages, library tabs and community surfaces.
- Universal movie/TV/anime search; genre, year and rating filters for loaded results; poster fallbacks and quick watchlist controls.
- Trending sections, similar titles based on recently opened metadata, release-ordered movie collections, coming-soon catalog dates and save-only upcoming titles.
- Community favorites and recommendations from followed members.
## Viewing and personal collections
- Manually saved exact checkpoints per movie/episode, visible on Continue Watching and recently viewed cards; automatic provider seeking is not yet integrated.
- Explicit watched/unwatched status, watched episode indicators, private custom lists and watchlist/history sharing choices.
- Viewing counts and annual recap based on explicitly marked completions, not invented watch time or inferred legacy completions.
- Installable PWA manifest, app icons and static asset service worker; connectivity is required for metadata, account and playback.
## Secure deployment
- Removed hardcoded TMDB key from current frontend source and build; metadata is routed through the deployed Cloudflare Worker.
- Worker keeps token server-side, restricts metadata paths and queries, applies an origin policy and rate limiting; no media is proxied. Rotate previously exposed credentials separately.
- Production bundle built for /AlanFlix/ and published to gh-pages; main holds source. The development source now displays a helpful fallback if published mistakenly.
- Live metadata and deployment verified; 34 automated tests and earlier mocked mobile/desktop interaction checks passed.
## Intro restoration
- Restored original animated red ALANFLIX wordmark, light beam, particles, glow and cinematic zoom on full page load.
- Shortened to 2.4 seconds, skippable by button or Escape, disabled for reduced-motion preference.
- Metadata loading, route handling and authentication start immediately under the intro; no four-second startup gate.
- Playback, database, hosting and billing configuration are unchanged by this update.

## Playback continuity
- Primary player events are accepted only from the active iframe and its documented origin. Automatic local checkpoints use playback time events; resume seeks use the most recent local or manually synced checkpoint.
- Automatic tracking uses device-local storage, not recurring Firestore writes. Legacy anime player retains manual checkpoints.
- Next episode action selects the next released episode and can move into a later season. Playback still requires the player's normal user activation; no guessed or internal episode routing.
- Provider integration is tested with synthetic player events, not by retrieving any media.

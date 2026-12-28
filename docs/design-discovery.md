# Design and discovery update
- Charcoal/red AlanFlix design with a manually selectable feature panel, consistent poster cards, accessible search category selection, responsive shelves and mobile navigation.
- Continue Watching and library still use the existing Firebase data. Removed the four-second intro delay; no authentication, rules, schema or provider changes.
- Watchlist quick actions use the existing library mutation, not a new collection.
- Recommendations use metadata for the most recently opened title (not measured playback progress). Film collections use the metadata collection ID and are sorted by release date.
- Coming soon uses catalog release dates in the next 90 days and offers watchlist saving rather than playback. Catalog dates do not guarantee provider availability.
- Existing social collections/profile-sharing remain in place. No new Firestore rules are required.

## Deployment prerequisite
The previous client embedded a metadata-provider credential. The redesign branch intentionally removes it. Configure `VITE_TMDB_PROXY_URL` with an HTTPS metadata proxy base URL (no trailing slash required; for example, a route ending in /api/tmdb). The proxy must accept the TMDB v3 paths and query parameters used by the client, authenticate server-side with a newly rotated TMDB credential, and return the upstream JSON and HTTP status. Permit the GitHub Pages site origin through CORS; restrict paths and query parameters and rate-limit requests. Never place credentials in Vite environment variables because they are compiled into browser assets.

The default proxy now points to the deployed Cloudflare Worker. GitHub Pages must publish the compiled output from gh-pages, never the development source branch. The Worker does not serve video or audio.

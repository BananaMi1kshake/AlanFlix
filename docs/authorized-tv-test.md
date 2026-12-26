# Local, authorized TV player integration test

The per-title test override is enabled for the authorized test on GitHub Pages. All unrelated titles retain the regular provider. An explicitly empty origin disables the override and restores the existing mismatch hold.

In an authorized local checkout, set `VITE_AUTHORIZED_TV_TEST_ORIGIN` in an ignored `.env.local` file to the HTTPS origin of the approved player (origin only, no path, credentials or query). Restart Vite after changing this setting. Select the target series and an episode. The test uses the series IMDb ID, season and episode; a click is required before initial playback. Player-driven next-episode switching is disabled to keep the application's selection synchronized.

The default test origin is published with the owner's permission. Vite settings are included in the client bundle and are not secrets; only use a deployment that you are authorized to share. Do not commit any private credentials. Never put tokens or API keys in this variable.

Set the environment variable to an explicitly empty value and rebuild/restart to restore the existing title hold. Other catalog entries always retain their original behavior.

Run the offline regression tests: `node --test tests/*.test.js`. They use a non-resolving example origin and make no external requests.

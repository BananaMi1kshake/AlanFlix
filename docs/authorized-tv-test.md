# Local, authorized TV player integration test

The per-title test override is disabled by default. The regular provider and the existing mismatch hold are unchanged for everyone without the setting.

In an authorized local checkout, set `VITE_AUTHORIZED_TV_TEST_ORIGIN` in an ignored `.env.local` file to the HTTPS origin of the approved player (origin only, no path, credentials or query). Restart Vite after changing this setting. Select the target series and an episode. The test uses the series IMDb ID, season and episode; a click is required before initial playback. Player-driven next-episode switching is disabled to keep the application's selection synchronized.

Do not commit the provider origin or any private credentials. Vite settings are included in the client bundle and are not secrets; only use a deployment that you are authorized to share. Never put tokens or API keys in this variable.

Remove the setting and rebuild/restart to restore the existing title hold. Other catalog entries always retain their original behavior.

Run the offline regression tests: `node --test tests/*.test.js`. They use a non-resolving example origin and make no external requests.

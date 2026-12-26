# Playback provider routing

The approved film/TV provider is now the default for all non-anime catalog entries. Anime keeps the original provider and SUB/DUB control. The previously tested TV title retains its IMDb identity override; all other titles use their typed TMDB IDs.

The primary player requires a user click rather than autoplay on initial load. AlanFlix continues to manage episode selection; the internal episode browser and automatic next episodes are disabled. The player uses the current dark theme and red accent.

The environment variable `VITE_AUTHORIZED_PLAYER_ORIGIN` optionally replaces the primary HTTPS origin. The old `VITE_AUTHORIZED_TV_TEST_ORIGIN` is supported for compatibility. An explicit empty value rolls back to the legacy provider while retaining the known mismatch hold. Invalid nonempty origins fail closed. Do not store credentials in client-side variables.

Run offline tests: `node --test tests/*.test.js`. Tests validate routing without contacting any player. Playback on individual titles should be verified on authorized devices.

import { catalogKey } from './catalog.js';

// The test is deliberately limited to one catalog entry. Provider-specific origins
// are configured outside source control and never guessed from movie IDs.
const TEST_SERIES_KEY = 'series:224377';
const TEST_SERIES_IMDB = 'tt13918446';

export function getTvTestOverride(item, origin) {
    if (!item || catalogKey(item) !== TEST_SERIES_KEY || typeof origin !== 'string' || !origin.trim()) return null;
    try {
        const parsed = new URL(origin.trim());
        if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
            parsed.pathname !== '/' || parsed.search || parsed.hash) return null;
        return { origin: parsed.origin, imdbId: TEST_SERIES_IMDB };
    } catch {
        return null;
    }
}

const positiveEpisodeNumber = value =>
    typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

export function getTvTestEpisodeUrl(override, episode) {
    if (!override || !episode || !/^tt\d+$/.test(override.imdbId) ||
        !positiveEpisodeNumber(episode.season_number) ||
        !positiveEpisodeNumber(episode.episode_number)) return null;
    const url = new URL(`/embed/tv/${override.imdbId}/${episode.season_number}/${episode.episode_number}`, override.origin);
    url.search = new URLSearchParams({ autoplay: '0', theme: 'dark', color: 'e50914', autonext: '0', next: '0' });
    return url.href;
}

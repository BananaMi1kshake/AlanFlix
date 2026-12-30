import { catalogKey, normalizeType, playbackHold } from './catalog.js';
import { animePlayback } from './animePlayback.js';
import { aniSrcPlayback } from './aniSrcPlayback.js';

// Keep a stable identity for the tested TV series; all other catalog IDs
// remain typed TMDB IDs. Never use the episode's own ID as the show ID.
const IMDB_OVERRIDES = new Map([['series:224377', 'tt13918446']]);
const LEGACY_ORIGIN = 'https://vidly.pro';

export const isAnimeTitle = item => Boolean(item?.isAnime === true || item?.Type === 'anime');

function validOrigin(origin) {
    try {
        const value = new URL(origin);
        if (value.protocol !== 'https:' || value.username || value.password ||
            value.pathname !== '/' || value.search || value.hash) return null;
        return value.origin;
    } catch {
        return null;
    }
}

const positiveNumber = value => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
function typedId(value) {
    if (typeof value === 'string' && /^\d+$/.test(value) && positiveNumber(Number(value))) return String(Number(value));
    return positiveNumber(value) ? String(value) : null;
}

const empty = (reason = null) => ({ url: '', reason, provider: null });

export function resolvePlayback(item, episode, preferredOrigin, animeAudio = 'sub', seasons = [], animeMap = null, animeProvider = 'anisrc') {
    if (!item) return empty();
    const id = typedId(item.id);
    if (!id) return empty('This title has an invalid catalog ID.');
    const type = normalizeType(item.Type);
    const anime = isAnimeTitle(item);
    // An explicitly empty setting is an emergency rollback. A malformed nonempty
    // origin is an error rather than a silent redirect to another provider.
    const legacy = preferredOrigin === '';
    const origin = legacy ? LEGACY_ORIGIN : validOrigin(preferredOrigin);
    if (!origin) return empty('The playback provider is not configured correctly.');
    if (legacy && playbackHold(item)) return empty(playbackHold(item));

    if (type === 'series') {
        if (!episode) return empty();
        if (!positiveNumber(episode.season_number) || !positiveNumber(episode.episode_number)) {
            return empty('This episode is not available for playback.');
        }
    }
    if (anime && !legacy) return animeProvider === '1337'
        ? animePlayback(item,type,id,episode,animeAudio,seasons)
        : aniSrcPlayback(item,type,episode,animeAudio,seasons,animeMap);
    const playerId = legacy ? id : (IMDB_OVERRIDES.get(catalogKey(item)) || id);
    const path = type === 'series'
        ? `/embed/tv/${playerId}/${episode.season_number}/${episode.episode_number}`
        : `/embed/movie/${playerId}`;
    const url = new URL(path, origin);
    if (legacy) {
        // Preserve the existing anime audio selection and URL behavior.
        if (anime) url.searchParams.set('type', animeAudio === 'dub' ? 'dub' : 'sub');
    } else {
        url.search = new URLSearchParams({
            autoplay: '0', theme: 'dark', color: 'e50914',
            ...(type === 'series' ? { autonext: '0', next: '0', episodes: '0' } : {}),
        });
    }
    return { url: url.href, reason: null, provider: legacy ? 'legacy' : 'primary' };
}

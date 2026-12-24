// TMDB has separate movie and TV ID namespaces; anime is a genre, not a namespace.
export const normalizeType = type => ['tv', 'series', 'anime'].includes(type) ? 'series' : 'movie';
export const catalogKey = item => `${normalizeType(item.Type)}:${item.id}`;
export const metadataType = type => normalizeType(type) === 'series' ? 'tv' : 'movie';
export const routeType = item => normalizeType(item.Type) === 'series' && item.isAnime ? 'anime' : normalizeType(item.Type);

const POSTER_BASE = 'https://image.tmdb.org/t/p/w342';
const BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

export function mapTMDBItem(item, defaultType = 'movie') {
    const isAnime = item.original_language === 'ja' &&
        (item.genre_ids?.includes(16) || item.genres?.some(g => g.id === 16));
    return {
        id: item.id,
        Title: item.title || item.name,
        Year: (item.release_date || item.first_air_date || 'N/A').substring(0, 4),
        Poster: item.poster_path ? `${POSTER_BASE}${item.poster_path}` : 'N/A',
        Backdrop: item.backdrop_path ? `${BACKDROP_BASE}${item.backdrop_path}` : null,
        Type: normalizeType(item.media_type || defaultType),
        imdbRating: item.vote_average ? item.vote_average.toFixed(1) : 'N/A',
        Overview: item.overview || '',
        isAnime: Boolean(isAnime)
    };
}

// A response from the wrong namespace must not be attached to this title.
export function matchesMetadata(item, details) {
    return !!details && Number(details.id) === Number(item.id) &&
        (normalizeType(item.Type) === 'series'
            ? typeof details.name === 'string'
            : typeof details.title === 'string');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlayback, isAnimeTitle } from '../src/playbackOverride.js';

const origin = 'https://player.example.invalid';
const movie = { id: 42, Type: 'movie' };
const series = { id: 42, Type: 'series' };
const episode = { id: 9999, season_number: 2, episode_number: 3 };
const target = { id: 224377, Type: 'series' };
const urlOf = result => new URL(result.url);

test('regular movies use the primary provider and their TMDB movie identity', () => {
    const result = resolvePlayback(movie, null, origin);
    assert.equal(result.provider, 'primary');
    assert.equal(urlOf(result).origin, origin);
    assert.equal(urlOf(result).pathname, '/embed/movie/42');
    assert.equal(urlOf(result).searchParams.get('autoplay'), '0');
    assert.equal(urlOf(result).searchParams.get('theme'), 'dark');
});

test('TV uses its show ID plus selected season and episode, not the episode ID', () => {
    const result = resolvePlayback(series, episode, origin);
    assert.equal(result.provider, 'primary');
    assert.equal(urlOf(result).pathname, '/embed/tv/42/2/3');
    assert.equal(urlOf(result).searchParams.get('autonext'), '0');
    assert.equal(urlOf(result).searchParams.get('episodes'), '0');
    assert.equal(urlOf(result).searchParams.get('next'), '0');
    assert.equal(resolvePlayback(series, null, origin).url, '');
});

test('tested IMDb override is unchanged and is scoped to the TV namespace', () => {
    assert.equal(urlOf(resolvePlayback(target, episode, origin)).pathname, '/embed/tv/tt13918446/2/3');
    assert.equal(urlOf(resolvePlayback({ id: 224377, Type: 'movie' }, null, origin)).pathname, '/embed/movie/224377');
    assert.equal(urlOf(resolvePlayback({ id: '224377', Type: 'tv' }, episode, origin)).pathname, '/embed/tv/tt13918446/2/3');
});

test('anime show and anime movie continue using legacy with SUB/DUB', () => {
    for (const audio of ['sub', 'dub']) {
        const show = resolvePlayback({ ...series, isAnime: true }, episode, origin, audio);
        const film = resolvePlayback({ ...movie, isAnime: true }, null, origin, audio);
        assert.equal(show.provider, 'legacy');
        assert.equal(film.provider, 'legacy');
        assert.equal(urlOf(show).origin, 'https://vidly.pro');
        assert.equal(urlOf(show).pathname, '/embed/tv/42/2/3');
        assert.equal(urlOf(film).pathname, '/embed/movie/42');
        assert.equal(urlOf(show).searchParams.get('type'), audio);
        assert.equal(urlOf(film).searchParams.get('type'), audio);
    }
    assert.ok(isAnimeTitle({ id: 42, Type: 'anime' }));
    assert.equal(resolvePlayback({ id: 42, Type: 'anime' }, episode, origin).provider, 'legacy');
});

test('explicit blank configuration rolls regular titles back and retains the known mismatch hold', () => {
    assert.equal(resolvePlayback(movie, null, '').provider, 'legacy');
    assert.equal(resolvePlayback(series, episode, '').provider, 'legacy');
    assert.ok(resolvePlayback(target, episode, '').reason);
    assert.equal(resolvePlayback(target, episode, '').url, '');
});

test('malformed primary origins are rejected without fallback', () => {
    for (const value of ['not a URL', 'http://example.invalid', 'https://user:pass@example.invalid', 'https://example.invalid/a', 'https://example.invalid/?token=abc', 'https://example.invalid/#x']) {
        const result = resolvePlayback(movie, null, value);
        assert.equal(result.url, '');
        assert.ok(result.reason);
    }
});

test('invalid IDs, specials and invalid episode numbers do not create a URL', () => {
    for (const id of [0, -1, '42/1', 'tt42', NaN, null]) assert.equal(resolvePlayback({ id, Type: 'movie' }, null, origin).url, '');
    for (const bad of [null, {}, { season_number: 0, episode_number: 1 }, { season_number: 1, episode_number: 0 }, { season_number: 1, episode_number: 1.5 }, { season_number: 1, episode_number: '1' }]) {
        assert.equal(resolvePlayback(series, bad, origin).url, '');
    }
});

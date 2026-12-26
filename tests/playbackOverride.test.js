import test from 'node:test';
import assert from 'node:assert/strict';
import { getTvTestOverride, getTvTestEpisodeUrl } from '../src/playbackOverride.js';
import { playbackHold } from '../src/catalog.js';

const origin = 'https://player.example.invalid';
const target = { id: 224377, Type: 'series' };

test('the override is opt-in and the existing hold is retained by default', () => {
    assert.equal(getTvTestOverride(target, ''), null);
    assert.ok(playbackHold(target));
});

test('only the specified TV identity receives the configured origin', () => {
    assert.equal(getTvTestOverride({ id: 224377, Type: 'movie' }, origin), null);
    assert.equal(getTvTestOverride({ id: 42, Type: 'series' }, origin), null);
    assert.equal(getTvTestOverride(target, origin).origin, origin);
    assert.equal(getTvTestOverride({ id: '224377', Type: 'tv' }, origin).imdbId, 'tt13918446');
});

test('origin must be HTTPS with no credentials, path or query', () => {
    for (const value of ['not a URL', 'http://example.invalid', 'https://user:pass@example.invalid', 'https://example.invalid/a', 'https://example.invalid/?token=abc', 'https://example.invalid/#x']) {
        assert.equal(getTvTestOverride(target, value), null);
    }
});

test('the route uses the IMDb show ID and selected season and episode', () => {
    const override = getTvTestOverride(target, origin);
    const url = new URL(getTvTestEpisodeUrl(override, { season_number: 2, episode_number: 3 }));
    assert.equal(url.origin, origin);
    assert.equal(url.pathname, '/embed/tv/tt13918446/2/3');
    assert.equal(url.searchParams.get('autoplay'), '0');
    assert.equal(url.searchParams.get('theme'), 'dark');
    assert.equal(url.searchParams.get('autonext'), '0');
    assert.equal(url.searchParams.get('next'), '0');
});

test('invalid episodes and specials cannot produce a playback URL', () => {
    const override = getTvTestOverride(target, origin);
    for (const episode of [null, {}, { season_number: 0, episode_number: 1 }, { season_number: 1, episode_number: 0 }, { season_number: 1, episode_number: 1.5 }, { season_number: 1, episode_number: '1' }]) {
        assert.equal(getTvTestEpisodeUrl(override, episode), null);
    }
    assert.equal(getTvTestEpisodeUrl(null, { season_number: 1, episode_number: 1 }), null);
});

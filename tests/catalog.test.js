import test from 'node:test';
import assert from 'node:assert/strict';
import { mapTMDBItem, catalogKey, metadataType, routeType, matchesMetadata } from '../src/catalog.js';

test('TMDB trending TV uses the TV namespace despite a movie fallback', () => {
  const tv = mapTMDBItem({ id: 10, name: 'Test series', media_type: 'tv' });
  assert.equal(tv.Type, 'series');
  assert.equal(metadataType(tv.Type), 'tv');
  assert.equal(routeType(tv), 'series');
});
test('the same numerical ID can exist in separate namespaces', () => {
  assert.notEqual(catalogKey({ id: 10, Type: 'movie' }), catalogKey({ id: 10, Type: 'tv' }));
  assert.equal(catalogKey({ id: 10, Type: 'tv' }), catalogKey({ id: 10, Type: 'series' }));
});
test('anime film keeps the movie namespace for shared links', () => {
  const movie = mapTMDBItem({ id: 10, title: 'Test film', original_language: 'ja', genre_ids: [16] });
  assert.equal(movie.isAnime, true);
  assert.equal(routeType(movie), 'movie');
});
test('metadata must match both identity and category', () => {
  const movie = { id: 10, Type: 'movie' };
  assert.equal(matchesMetadata(movie, { id: 10, title: 'Test film' }), true);
  assert.equal(matchesMetadata(movie, { id: 11, title: 'Another film' }), false);
  assert.equal(matchesMetadata(movie, { id: 10, name: 'Test series' }), false);
  assert.equal(matchesMetadata({ id: '10', Type: 'anime' }, { id: 10, name: 'Test series' }), true);
});

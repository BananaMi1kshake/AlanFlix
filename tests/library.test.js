import test from 'node:test';
import assert from 'node:assert/strict';
import { changeLibrary, items, readGuest, writeGuest } from '../src/library.js';
const movie = { id: 42, Type: 'movie', Title: 'A' };
const tv = { id: 42, Type: 'series', Title: 'B' };
test('watchlist keys preserve movie and TV with the same ID', () => {
  const added = changeLibrary([movie], 'toggleWatchlist', tv);
  assert.equal(added.length, 2);
  assert.deepEqual(changeLibrary(added, 'toggleWatchlist', tv).map(x => x.Type), ['movie']);
});
test('history keeps separate episodes and namespace', () => {
  const first = { ...tv, epId: 10 }, second = { ...tv, epId: 11 };
  const history = changeLibrary([movie, first], 'markHistory', second);
  assert.equal(history.length, 3);
  assert.equal(changeLibrary(history, 'removeHistory', first).length, 2);
});
test('cloud mutations never truncate existing history', () => {
  const prior = Array.from({ length: 40 }, (_, i) => ({ ...movie, id: i + 100 }));
  assert.equal(changeLibrary(prior, 'markHistory', movie).length, 41);
});
test('legacy anime data normalized without dropping arbitrary fields', () => {
  assert.deepEqual(items([{ ...tv, Type: 'anime', custom: 'keep' }]), [{ ...tv, isAnime: true, custom: 'keep' }]);
});
test('guest history round trips independently and invalid data does not throw', () => {
  let raw = 'bad'; const storage = {getItem: () => raw, setItem: (_, v) => { raw = v; }};
  assert.deepEqual(readGuest(storage), []);
  writeGuest(storage, [movie]);
  assert.equal(readGuest(storage)[0].id, 42);
});

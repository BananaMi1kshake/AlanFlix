import { catalogKey, normalizeType } from './catalog.js';
import { isAnimeTitle } from './playbackOverride.js';

export function items(value) {
  return Array.isArray(value) ? value.filter(item => item && item.id != null && item.Type).map(item => ({
    ...item, Type: normalizeType(item.Type), isAnime: isAnimeTitle(item)
  })) : [];
}
export const historyKey = item => catalogKey(item) + ':' + (item.epId ?? '');
export function changeLibrary(value, operation, item) {
  const list = items(value);
  const key = operation === 'toggleWatchlist' ? catalogKey : historyKey;
  const exists = list.some(entry => key(entry) === key(item));
  const without = list.filter(entry => key(entry) !== key(item));
  if (operation === 'removeHistory' || (operation === 'toggleWatchlist' && exists)) return without;
  // Preserve existing cloud entries rather than truncating a recovered library.
  return [item, ...without];
}
export function readGuest(storage) {
  try { return items(JSON.parse(storage.getItem('alanflix_history'))); } catch { return []; }
}
export function writeGuest(storage, value) {
  try { storage.setItem('alanflix_history', JSON.stringify(value)); } catch { /* storage unavailable */ }
}

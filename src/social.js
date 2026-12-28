import { normalizeType } from './catalog.js';
import { items } from './library.js';

export const socialType = type => normalizeType(type);
export const timestampMillis = value => {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  return Number(new Date(value || 0)) || 0;
};
export const newestFirst = rows => [...rows].sort((a,b) => timestampMillis(b.timestamp)-timestampMillis(a.timestamp));
export const isRating = row => row.type === 'rating' && typeof row.content === 'number' && row.content >= 0.5 && row.content <= 5;
export const isComment = row => row.type === 'comment' && typeof row.content === 'string';
export function interactionGroups(rows, item) {
  const matching = rows.filter(row => String(row.movieId) === String(item.id) && (isRating(row) || isComment(row)));
  return {
    // Old interactions lacked a movieType. Never silently attach them to the wrong namespace.
    confirmed: newestFirst(matching.filter(r => r.movieType && socialType(r.movieType) === socialType(item.Type))),
    legacy: newestFirst(matching.filter(r => !r.movieType))
  };
}
export function socialId(item, uid) {
  return socialType(item.Type) + '_' + String(item.id) + '_' + uid + '_rating';
}
export function publicIdentity(user) {
  return { userId: user.uid, username: String(user.displayName || 'AlanFlix member').slice(0,120), userPhoto: String(user.photoURL || '').slice(0,2048) };
}
export function shareSnapshot(user, history, watchlist) {
  function compact(value) {
    return items(value).slice(0, 50).map(m => {
      const result = { id: m.id, Type: m.Type, Title: String(m.Title || '').slice(0,300),
        Poster: String(m.Poster || 'N/A').slice(0,2048), isAnime: !!m.isAnime };
      if (typeof m.releaseDate==='string' && /^\d{4}-\d{2}-\d{2}$/.test(m.releaseDate)) result.releaseDate=m.releaseDate;
      for(const field of ['epId','seasonNumber','episodeNumber']) if (typeof m[field] === 'number') result[field] = m[field];
      return result;
    });
  }
  return { ...publicIdentity(user), watchHistory: compact(history), watchlist: compact(watchlist) };
}
export function socialError(error) {
  return String(error?.code || '').includes('permission-denied')
    ? 'Social access is not enabled. Ask the site owner to publish the updated Firestore rules.'
    : 'Could not connect to the social library. Please retry.';
}

export function sharingOptions(row) {
 return {shareHistory:row?row.shareHistory!==false:false,shareWatchlist:row?row.shareWatchlist!==false:false,bio:String(row?.bio||'').slice(0,240),accent:['red','blue','green','gold','violet'].includes(row?.accent)?row.accent:'red'};
}
export function privateSnapshot(user,history,watchlist,options){
 const settings=sharingOptions(options),snapshot=shareSnapshot(user,settings.shareHistory?history:[],settings.shareWatchlist?watchlist:[]);
 return {...snapshot,...settings};
}

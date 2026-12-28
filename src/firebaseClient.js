import config from './firebaseConfig.js';
import { publicIdentity, socialId, socialType, shareSnapshot, newestFirst, privateSnapshot } from './social.js';
import { updateExtras } from './features.js';
import { changeLibrary } from './library.js';

// Load the bundled SDK independently so an account-service failure cannot take down the catalog.
let connection;
export function connectFirebase() {
  if (!connection) connection = Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore')
  ]).then(([app, auth, store]) => {
    const instance = app.getApps().length ? app.getApp() : app.initializeApp(config);
    const identity = auth.getAuth(instance);
    const db = store.getFirestore(instance);
    const ref = user => store.doc(db, 'users', user.uid);
    const collection = name => store.collection(db, name);
    const sharedRef = uid => store.doc(db, 'shared_profiles', uid);
    const observeRows = (query, next, error) => store.onSnapshot(query, { includeMetadataChanges: true }, snapshot => {
      if (!snapshot.metadata.fromCache) next(newestFirst(snapshot.docs.map(d => ({ ...d.data(), id: d.id }))));
    }, error);
    return {
      observeFollowedRatings: (key,next,error) => observeRows(store.query(collection('movie_interactions'),store.where('userId','in',JSON.parse(key)),store.limit(100)),next,error),
      observeCommunityRatings: (next,error) => observeRows(store.query(collection('movie_interactions'),store.where('type','==','rating'),store.limit(100)),next,error),
      observeFeed: (next, error) => observeRows(store.query(collection('activity_feed'), store.orderBy('timestamp', 'desc'), store.limit(25)), next, error),
      observeTitle: (id, next, error) => observeRows(store.query(collection('movie_interactions'), store.where('movieId', '==', String(id))), next, error),
      observeProfileFeed: (uid, next, error) => observeRows(store.query(collection('activity_feed'), store.where('userId', '==', uid)), next, error),
      observeProfileActivity: (uid, next, error) => observeRows(store.query(collection('movie_interactions'), store.where('userId', '==', uid)), next, error),
      observeShared: (uid, next, error) => store.onSnapshot(sharedRef(uid), { includeMetadataChanges: true }, snap => {
        if (!snap.metadata.fromCache) next(snap.exists() ? snap.data() : null);
      }, error),
      publishShared: (user, history, watchlist,options) => store.setDoc(sharedRef(user.uid), privateSnapshot(user, history, watchlist,options)),
      syncShared: (user, history, watchlist) => store.runTransaction(db,async tx=>{const d=sharedRef(user.uid),old=await tx.get(d);if(old.exists())tx.set(d,privateSnapshot(user,history,watchlist,old.data()));}),
      unshare: user => store.deleteDoc(sharedRef(user.uid)),
      postInteraction: async (user, item, type, content) => {
        const identity = publicIdentity(user);
        const movieId = String(item.id), movieType = socialType(item.Type);
        if (!/^\d+$/.test(movieId) || !['rating','comment'].includes(type)) throw Error('Invalid interaction');
        if (type === 'rating' && (!Number.isFinite(content) || content < .5 || content > 5 || content * 2 % 1)) throw Error('Invalid rating');
        if (type === 'comment' && (typeof content !== 'string' || !content.trim() || content.length > 2000)) throw Error('Invalid comment');
        const interaction = type === 'rating' ? store.doc(collection('movie_interactions'), socialId(item, user.uid)) : store.doc(collection('movie_interactions'));
        const feedRef = store.doc(collection('activity_feed'), 'feed_' + interaction.id);
        const batch = store.writeBatch(db);
        batch.set(interaction, { ...identity, movieId, movieType, movieTitle: String(item.Title || 'Untitled').slice(0,300), type, content, timestamp: store.serverTimestamp() });
        batch.set(feedRef, { ...identity, movieId, movieType, action: type === 'rating' ? 'rated ' + content + ' stars on' : 'commented on', movieTitle: String(item.Title || 'Untitled').slice(0,300), timestamp: store.serverTimestamp() });
        await batch.commit();
      },
      observeAuth: (next, error) => auth.onAuthStateChanged(identity, next, error),
      observeLibrary: (user, next, error) => store.onSnapshot(ref(user), { includeMetadataChanges: true }, snapshot => {
        // Require confirmation from the server, including when the cache is empty.
        // Metadata-only events ensure a confirmed but unchanged value still arrives.
        if (snapshot.metadata.fromCache) return;
        next(snapshot.exists() ? snapshot.data() : {});
      }, error),
      signIn: () => auth.signInWithPopup(identity, new auth.GoogleAuthProvider()),
      signOut: () => auth.signOut(identity),
      mutateExtras: (user, action, payload) => store.runTransaction(db, async tx => {const d=ref(user),old=await tx.get(d);tx.set(d,{features:updateExtras(old.data()?.features,action,payload)},{merge:true});}),
      mutate: (user, operation, item) => store.runTransaction(db, async tx => {
        const doc = ref(user);
        const previous = await tx.get(doc);
        const field = operation === 'toggleWatchlist' ? 'watchlist' : 'watchHistory';
        const updated = changeLibrary(previous.data()?.[field], operation, item);
        const patch = { [field]: updated };
        if (!previous.exists()) Object.assign(patch, {
          uid: user.uid, username: user.displayName || '', photoURL: user.photoURL || ''
        });
        tx.set(doc, patch, { merge: true });
      })
    };
  }).catch(error => { connection = undefined; throw error; });
  return connection;
}

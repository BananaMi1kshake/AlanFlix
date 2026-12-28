import config from './firebaseConfig.js';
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
    return {
      observeAuth: (next, error) => auth.onAuthStateChanged(identity, next, error),
      observeLibrary: (user, next, error) => store.onSnapshot(ref(user), { includeMetadataChanges: true }, snapshot => {
        // Require confirmation from the server, including when the cache is empty.
        // Metadata-only events ensure a confirmed but unchanged value still arrives.
        if (snapshot.metadata.fromCache) return;
        next(snapshot.exists() ? snapshot.data() : {});
      }, error),
      signIn: () => auth.signInWithPopup(identity, new auth.GoogleAuthProvider()),
      signOut: () => auth.signOut(identity),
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

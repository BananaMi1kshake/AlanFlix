import { useCallback, useEffect, useRef, useState } from 'react';
import { libraryReadError } from './libraryStatus.js';
import { connectFirebase } from './firebaseClient.js';
import { extras, readExtras, updateExtras } from './features.js';
import { changeLibrary, items, readGuest, writeGuest } from './library.js';

export function useLibrary() {
  const [state, setState] = useState(() => ({
    status: 'connecting', user: null, history: readGuest(localStorage), watchlist: [], features: readExtras(localStorage), error: ''
  }));
  const current = useRef(state);
  const client = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const change = useCallback(patch => {
    current.current = { ...current.current, ...patch };
    setState(current.current);
  }, []);
  useEffect(() => {
    let active = true, authStop, libraryStop, readTimer, version = 0;
    change({ status: 'connecting', error: '' });
    connectFirebase().then(api => {
      if (!active) return;
      client.current = api;
      authStop = api.observeAuth(user => {
        const token = ++version;
        libraryStop?.();
        clearTimeout(readTimer);
        if (!active) return;
        if (!user) {
          change({ status: 'guest', user: null, history: readGuest(localStorage), watchlist: [], features: readExtras(localStorage), error: '' });
          return;
        }
        // Never write on login; wait for the existing account document.
        change({ status: 'loading', user, history: [], watchlist: [], features: extras(), error: '' });
        const fail = error => {
          if (!active || token !== version) return;
          clearTimeout(readTimer);
          const result = libraryReadError(error);
          console.warn('AlanFlix library read:', result.code);
          change({ status: 'error', error: result.message + ' (' + result.code + ')' });
        };
        readTimer = setTimeout(() => fail({ code: 'timeout' }), 20000);
        libraryStop = api.observeLibrary(user, data => {
          if (active && token === version) {
            clearTimeout(readTimer);
            change({
              status: 'ready', history: items(data.watchHistory), watchlist: items(data.watchlist), features: extras(data.features), error: ''
            });
          }
        }, fail);
      }, () => active && change({status: 'error', error: 'Could not check your account.'}));
    }).catch(() => active && change({ status: 'offline', error: 'Account service unavailable. Guest browsing is still available.' }));
    return () => { active = false; ++version; clearTimeout(readTimer); authStop?.(); libraryStop?.(); };
  }, [attempt, change]);

  // Stable function also used by the URL routing callback. Never close over an old user.
  const mutate = useCallback(async (operation, item) => {
    const snapshot = current.current;
    if (snapshot.status === 'guest' || (snapshot.status === 'offline' && !snapshot.user)) {
      if (operation === 'toggleWatchlist') return change({ error: 'Sign in to save titles to your watchlist.' });
      const history = changeLibrary(snapshot.history, operation, item).slice(0, 15);
      writeGuest(localStorage, history);
      return change({ history });
    }
    if (snapshot.status !== 'ready' || !snapshot.user) return;
    try { await client.current.mutate(snapshot.user, operation, item); }
    catch { if (current.current.user?.uid === snapshot.user.uid) change({ error: 'Could not save the change. Please retry.' }); }
  }, [change]);
  const mutateExtras = useCallback(async(action,payload)=>{
    const snapshot=current.current;
    try {
      if(snapshot.status==='guest'||(snapshot.status==='offline'&&!snapshot.user)){
        const features=updateExtras(snapshot.features,action,payload);localStorage.setItem('alanflix_features',JSON.stringify(features));change({features,error:''});return true;
      }
      if(snapshot.status!=='ready'||!snapshot.user)return false;
      await client.current.mutateExtras(snapshot.user,action,payload);return true;
    }catch(e){if(current.current.user?.uid===snapshot.user?.uid)change({error:e.message?.startsWith('Choose')||e.message?.startsWith('This list')?e.message:'Could not save your viewing tools. Please retry.'});return false;}
  },[change]);
  const authAction = async (action) => {
    if (!client.current || busy) return;
    setBusy(true);
    try { await client.current[action](); }
    catch { change({ error: action === 'signIn' ? 'Sign-in failed or was cancelled. Please try again.' : 'Could not sign out.' }); }
    finally { setBusy(false); }
  };
  return {
    ...state, busy, mutate, mutateExtras, signIn: () => authAction('signIn'), signOut: () => authAction('signOut'),
    retry: () => setAttempt(n => n + 1)
  };
}

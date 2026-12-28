// Never expose raw SDK messages, which can contain project/account identifiers.
const knownCodes = new Set([
  'permission-denied', 'unauthenticated', 'unavailable', 'deadline-exceeded',
  'failed-precondition', 'not-found', 'resource-exhausted', 'cancelled',
  'aborted', 'internal', 'unknown', 'timeout'
]);

export function libraryReadError(error) {
  const candidate = typeof error?.code === 'string' ? error.code.split('/').at(-1) : '';
  const code = knownCodes.has(candidate) ? candidate : 'unknown';
  const detail = {
    'permission-denied': 'Firestore denied access to your account library. Check the Firestore security rules and App Check settings.',
    'unauthenticated': 'Firestore did not accept the current sign-in. Try signing out and signing in again.',
    'unavailable': 'Firestore is temporarily unreachable. Check your network and retry.',
    'deadline-exceeded': 'Firestore did not respond in time. Check your network and retry.',
    'timeout': 'Firestore has not confirmed your library. Check your network and retry.',
    'failed-precondition': 'Firestore could not complete this read. Check the database configuration.',
    'not-found': 'Firestore could not locate the configured database or resource.',
    'resource-exhausted': 'Firestore reported a quota or capacity limit.'
  }[code] || 'Could not load your cloud library.';
  return { code, message: detail + ' Your data has not been changed by this read.' };
}

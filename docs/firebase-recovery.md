# Firebase recovery
The November 19 Pages build used Google popup authentication and the existing Firebase project, with `users/{uid}` documents storing `watchHistory`, `watchlist`, `uid`, `username`, and `photoURL`. The original source was not present in main. This is a reconstruction against the saved schema, not a restoration of every feature in the archived build.
- Account state uses Firebase Auth and the original public client configuration.
- Existing account documents are read on login; no automatic writes, guest history migration, or database/rules changes.
- Explicit user changes use Firestore transactions and merge only the relevant field.
- Local guest history uses the same storage key. Guest entries are not silently imported into a cloud account.
- The historical Continue Watching feature tracks opened titles and episodes; actual playback position remains a later improvement.
- The user must verify Google sign-in, historical entries, adding/removing a test title, and cross-device synchronization from their existing account.
- Current film/TV and anime playback configuration is untouched. A manual reload action does not claim that the remote player is actually playing.
- Further work: validated player event handling, mobile navigation and discovery, richer profile/account features and deployment CI.

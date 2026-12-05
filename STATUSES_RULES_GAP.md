# Statuses Rules Gap — 2026-12-05

## Scope
The user cannot upload the remaining screenshot around the previously identified Rules editor lines 251–275. This note records what can and cannot be established from the available repository source without guessing at unseen Firebase Rules.

## Repository inspection
- Inspected `index.html` on branch `frnd-style-chatpro-2seat`.
- The app source contains UI/status text and several Firestore documents with a `status` field (for example friend requests and calls).
- A search of the client file did not establish a dedicated top-level Firestore collection named `statuses`.
- The visible `status` fields are not enough to reconstruct the missing Rules block or prove which collection path the screenshot lines cover.

## Safe conclusion
Do not invent or append a `statuses` match block based only on the word “status”. Firestore Rules must be derived from the exact document paths and actual client read/write operations. A missing screenshot section remains an evidence gap.

## Required before producing deployable Rules
1. Obtain the complete current Rules text from Firebase Console (copy/paste or export), including the missing section.
2. Confirm every collection and subcollection path used by the current app.
3. Remove permissive catch-all matches only in a reviewed replacement that explicitly covers required app paths.
4. Resolve duplicate overlapping `match` blocks; Firestore allows are additive (OR), not restrictive overrides.
5. Validate the candidate Rules with Emulator tests, including signed-out and cross-user access attempts.
6. Review wallet/coin and gift writes for trusted-server enforcement; client-side checks are not security boundaries.

## Safety boundary
This file is an audit note, not a Firestore Rules file. No live Firebase Rules, app data, or production deployment were changed.

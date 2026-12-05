# Firestore Rules Screenshot Capture — Additional Sections

Project: `chatpro-ad693`  
Branch: `frnd-style-chatpro-2seat`  
Source: additional user-provided Firebase Console screenshots.  
Status: partial visual transcription; not a complete source export and not deployable.

## Newly captured opening section (approximately lines 1–80)

The screenshot visibly shows:

- `rules_version = '2';`
- `service cloud.firestore` and the database document match.
- `/ludo_rooms/{roomId}`: `allow read, write: if true`; nested subcollections/documents also allow read/write if true.
- `/antakshari_rooms/{roomId}`: `allow read, write: if true`; nested subcollections/documents also allow read/write if true.
- `/public_profiles/{userId}`: public read (`if true`); write only if authenticated UID equals userId.
- `/users/{userId}`: public read (`if true`); write only if authenticated UID equals userId.
- `/friend_requests/{reqId}`: read/write if authenticated.
- `/rooms/{roomId}` and nested `messages/{msgId}`: read/write if authenticated.
- First `/party_rooms/{roomId}` match: read/write if authenticated; nested subcollections also read/write if authenticated.
- A second `/party_rooms/{roomId}` match:
  - read if authenticated and caller UID is not in `resource.data.get('kickedUsers', [])`;
  - create if authenticated;
  - update/delete if authenticated and caller UID is not in the existing document's `kickedUsers`;
  - nested `{subcollection=**}`: read/write if authenticated.
- The common functions begin around line 59:
  - `signedIn()` returns whether `request.auth != null`.
  - `uid()` returns `request.auth.uid`.
  - `userPath(userId)`, `groupPath(groupId)`, and `roomPath(roomId)` build document paths.
  - `pairId(a,b)` sorts two UIDs and joins them with an underscore.

## Newly captured friend-request and group section (approximately lines 169–244)

The screenshot shows a detailed `/friend_requests/{requestId}` block:

- get/list: authenticated; caller must be either `senderUid` or `receiverUid`.
- create: authenticated; `senderUid == uid()`; `receiverUid` must be a string and differ from caller; status must be `pending`; receiver user document must exist; caller must not be blocked by receiver (using the visible `isBlocked(uid(), receiverUid)` check).
- receiver accept/reject update: caller must be receiver; existing status pending; sender/receiver identities unchanged; proposed status is accepted or rejected; changed keys limited to `status`, `updatedAt`, and `acceptedAt`.
- sender resend update: caller must be sender; existing status rejected; sender/receiver identities unchanged; proposed status pending; caller must not be blocked by receiver; changed keys limited to senderUid, receiverUid, status, createdAt, acceptedAt.
- delete: false.

The screenshot also shows `/groups/{groupId}`:
- get/list: authenticated and caller UID is in the existing document's members list.
- create: authenticated; name is a string; members is a list containing caller UID; size is at least 2 and at most 50.
- update/delete: false.

A `/statuses/{statusId}` block begins around line 251, but the supplied screenshot cuts off before its complete conditions can be read. No status permissions are inferred here.

## Combined security interpretation (based only on visible screenshot sections)

1. The opening rules explicitly allow unauthenticated reads of all `users` and `public_profiles` documents, regardless of the more selective later `public_profiles` block.
2. The opening rules explicitly allow unauthenticated reads and writes to all `ludo_rooms` and `antakshari_rooms` documents and their nested documents.
3. The opening broad `friend_requests`, `rooms`, and `party_rooms` matches grant broad authenticated access. Firestore combines matching allow expressions with OR semantics; a later narrower match does not subtract permission granted by an earlier match.
4. The duplicate `party_rooms` blocks do not make the first block restrictive. The first block already grants authenticated read/write access, including nested collections.
5. The recursive wildcard near line 547, captured in the earlier screenshot note, adds another broad authenticated read/write grant across matching document paths.

## Limitations and safety

- These additional images improve coverage but still do not show every line in a continuous, legible export.
- The full `/statuses/{statusId}` block and other intermediate sections remain incomplete.
- This document is an audit note only. Do not paste it into Firebase Console or deploy rules based on it.
- Before a replacement can be responsibly authored, obtain the full Rules text (copy/download if available) and map every collection/path actually used by the app. Then validate candidate rules in the Firestore Emulator before any production change.
- No Firebase production Rules or live app code were changed by this capture.

# Firestore Rules Screenshot Capture — ChatPro

Project: `chatpro-ad693`  
Source: user-provided Firebase Console screenshots.  
Status: partial visual transcription; **not** a complete export of the deployed Rules.

## Coverage visible in the supplied screenshots

The screenshots visibly cover portions of approximately lines 80–160, 256–275,
280–430, and 438–549. They do not show the entire Rules file from its first line
to its final closing brace. Some expressions are small or clipped at the screen edge;
the notes below preserve only what is legible.

## Legible functions and match blocks

### Shared helper functions (visible around lines 82–103)
- `friendRequestPath(a, b)` builds a path under `friend_requests` using
  `pairId(a, b)`.
- `isFriend(a, b)` requires sign-in, distinct UIDs, an existing friend-request
  document, and `status == 'accepted'`.
- `userHasBlocked(blocker, target)` checks whether the target UID appears in
  `blockedUsers` on the blocker's user document.
- `isBlocked(a, b)` checks either direction using `userHasBlocked`.

### `/users/{userId}` (visible around lines 110–126)
- get: signed-in user whose UID equals `userId`.
- list: false.
- create: signed-in owner; document `uid` must equal `userId`.
- update: signed-in owner; existing and proposed `uid` must match.
- delete: false.

### `/public_profiles/{userId}` (visible around lines 132–160)
- get: signed-in and either owner or `resource.data.discoverable == true`.
- list: signed-in and `resource.data.discoverable == true`.
- create/update: signed-in owner; `uid` must match; keys are restricted to
  `uid, name, city, online, discoverable, updatedAt`; name/city must be strings
  and online/discoverable booleans.
- delete: false.

Important implication: these particular visible rules restrict profile keys, but do
not establish whether other match blocks or wildcard permissions later grant broader
access. Also, the separate `users` document is owner-readable in this block.

### `/rooms/{roomId}` and helper `roomAllowed(data)` (visible around lines 280–358)
- `roomAllowed` requires sign-in, `members` list containing the caller, and either:
  - private room: exactly two members, `isFriend(members[0], members[1])`, and
    neither direction blocked; or
  - group room: string `groupId`, existing group document, and group members equal
    room members.
- room get: `roomAllowed(resource.data)`.
- room list: false.
- room create: `roomAllowed(request.resource.data)`.
- room update: both existing and proposed documents must pass `roomAllowed`;
  members and roomType cannot change; groupId cannot change; only `updatedAt`
  may be affected.
- room delete: false.
- nested `messages/{messageId}`:
  - get/list: signed-in, parent room exists, and caller passes `roomAllowed`.
  - create: same plus `senderId == uid()`.
  - delete: same plus existing `senderId == uid()`.
  - update: false.

### `/calls/{callId}` (visible around lines 366–430)
- get/list: signed-in and caller is `callerId` or `receiverId`.
- create: callerId must equal caller UID; receiverId must be a string and not caller;
  status must be `ringing`; caller and receiver must be friends; caller must not be
  blocked by receiver (as expressed by the visible `isBlocked(uid(), receiverId)`
  condition).
- update: caller or receiver only; callerId and receiverId immutable; changed keys
  limited to `status` and `receiverPeerId`; receiver-side and caller-side state
  transitions have separate conditions in the visible expression.
- delete: false.
- The screenshots do not show the nested candidate subcollection rules in this range;
  do not assume their exact policy from this capture.

### `/watch_rooms/{roomId}` (visible around lines 463–500)
- helper `watchHost(data)` returns the first key in `data.players`.
- helper `watchHasPlayer(data, userId)` checks whether players contains that UID.
- helper `watchHostAccess(data)` permits host or friend of host, unless blocked.
- get: signed-in and host access on existing resource.
- list: false.
- create: signed-in, proposed `hostUid == uid()`, and caller is a player.
- update: signed-in; existing and proposed host access; host identity unchanged;
  caller remains a player in proposed data.
- delete: signed-in and existing host UID equals caller UID.

### Other visible matches near the end (approximately lines 503–549)
- `/community_rooms/{roomId}`: read/write if authenticated; nested
  `messages/{msgId}`: read/write if authenticated.
- `/friend_requests/{reqId}`: read/write if authenticated.
- `/friends/{docId}`: read/write if authenticated.
- `/friendRequests/{reqId}`: read/write if authenticated.
- `/rooms/{roomId}`: read/write if authenticated; nested messages read/write if authenticated.
- `/ludo_rooms/{roomId}`: read/write if authenticated; all nested subcollections
  read/write if authenticated.
- `/antakshari_rooms/{roomId}`: read/write if authenticated; all nested subcollections
  read/write if authenticated.
- `/app_feedback/{id}`: create if authenticated; read/delete if authenticated.
- Recursive wildcard `/{collectionName}/{docId=**}`: read/write if authenticated.

## Critical effective-permission observation

Firestore Rules allow access if **any** matching allow expression grants it. The visible
recursive wildcard near line 547 therefore grants any authenticated user read/write access
to documents matched by that wildcard, including many paths that have narrower dedicated
rules above. The additional broad matches for `rooms`, `friend_requests`, `ludo_rooms`,
and `antakshari_rooms` similarly broaden access. More restrictive rules elsewhere do not
cancel these grants.

This means the visible narrow rules for private rooms, messages, calls, and watch rooms
cannot be treated as the effective security boundary until all overlapping broad matches
are removed or narrowed in a reviewed replacement.

## Important limitations

- This is a partial transcription from screenshots, not the full deployed Rules source.
- The screenshots do not include the opening lines, every middle section, or a complete
  final source view.
- Do not copy this document into Firebase Console as Rules.
- Do not deploy a replacement based only on this capture.
- Next safe step is to obtain a complete text export, then author candidate Rules and
  executable Emulator tests on the isolated GitHub branch. Production remains untouched.

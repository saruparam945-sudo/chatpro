# ChatPro Firestore Client Write Audit (Verified Findings)

> Audit scope: `index.html` on branch `frnd-style-chatpro-2seat`.
> This records client-side operations visible in the current file. It is not a complete
> schema export and does not prove what is currently deployed in Firebase Console.

## Repository configuration check

The branch root currently contains no `firestore.rules`, `firebase.json`, or `package.json`.
Therefore this repository does not currently provide a reproducible Firestore Rules Emulator
configuration. The absence of a Rules file in this branch does not mean Firebase has no
published Rules; they may exist only in the Firebase Console or another deployment source.

## Verified high-priority findings

### 1. Public profile document combines public data and protected state

The app writes and reads `public_profiles/{uid}` for profile display, online status,
last-seen/presence, blocked-user lists, and wallet balance. Signup creates this document
with fields including `uid`, `name`, `username`, `city`, `state`, `language`,
`photoURL`, `online`, `discoverable`, `coinBalance: 0`, and `createdAt`.
Other client code writes `blockedUsers`, `locationVisible`, nearby area fields,
`lastSeen`, and `coinBalance`.

**Risk:** a simple owner-write rule on the whole profile document would allow the owner
to change protected fields such as `coinBalance`. A public read rule on the whole document
may expose private fields such as `blockedUsers`, precise-ish presence metadata, or wallet
state. Rules cannot hide individual fields from a document read.

**Required design:** split public profile data from private/security/wallet data, or use
strict field allowlists and trusted backend ownership for protected values. Field separation
is the safer long-term design, but requires a planned client migration and must not be done
by deleting existing profile documents.

### 2. Wallet balance is stored in a client-readable profile document

The client contains wallet balance display and update flows. Signup initializes
`coinBalance: 0`; the wallet audit already identified client-side balance changes via
`spend()` and gift sending through a separate write.

**Risk:** any rule that lets the client update its own whole profile document can let the
client attempt to forge its balance. Client checks are not a security boundary.

**Required design:** trusted backend owns balance and immutable ledger entries. The client
may read its own wallet balance, but must not write authoritative balance or transaction
records directly. Gift debit and gift event creation should be validated atomically by
trusted code.

### 3. Friend-request acceptance uses multiple client writes

The client updates the request document status, then separately creates/merges
`rooms/{sortedUidPair}` with `members`, `roomType: "private"`, and `updatedAt`.

**Risk:** the two writes are not one atomic authorization decision. A request status update
could succeed while room creation fails, or a caller could attempt to create a private room
without a valid accepted request if Rules only check sign-in.

**Required design:** Rules validate sender/receiver and legal status transitions; private
room membership creation must be restricted to the two participants and a valid accepted
relationship, ideally via a trusted transaction/function for the state transition.

### 4. Block list is stored on public profile

The client updates `public_profiles/{uid}.blockedUsers` using arrayUnion/arrayRemove and
reads another user's profile to check whether they blocked the current user.

**Risk:** if the whole public profile is publicly readable, the block list is also exposed.
If owner can update the whole profile, they can attempt to alter other sensitive fields.

**Required design:** move block relationships to a dedicated private collection, or protect
the field with a strict allowlist while ensuring public reads cannot expose it. Firestore
Rules cannot redact a field from a document returned to a reader.

### 5. VIP room operations need state-transition validation

Verified client operations include:
- host accepts seat request inside a transaction after checking `hostUid`;
- writes the entire `seats` array;
- writes `muteAll`;
- writes/deletes `activeViewers/{uid}` presence records;
- updates seat request status;
- writes signaling documents and ICE candidate subcollections.

**Risk:** the JavaScript host check can be bypassed by direct Firestore requests. Rules must
compare existing and proposed values, validate caller identity, and restrict each user to
their own presence/request/candidate records. Whole-array seat writes are particularly
difficult to secure robustly with simple Rules.

**Required design:** consider per-seat documents and narrowly scoped writes, or a trusted
backend for host-controlled seat allocation and moderation. Do not migrate the current
seat schema without a compatibility plan.

### 6. Friend Call signaling has two distinct candidate paths

The client writes caller ICE candidates to `calls/{callId}/callerCandidates` and callee
ICE candidates to `calls/{callId}/calleeCandidates`; the call document contains caller,
callee, offer/answer and status fields.

**Required design:** only caller/callee may read the call; only the correct side may write
its own candidate collection; call state transitions must be validated.

## Other known paths requiring schema capture

- `friend_requests` and legacy `friendRequests`
- `rooms/{roomId}`, nested messages, voice signaling, caller/callee candidates
- `party_rooms/{roomId}`, messages, seatRequests, kickedUsers, activeViewers
- `antakshari_rooms/{roomId}`, participants and messages
- `ludo_rooms/{roomId}` and nested signaling
- `calls/{callId}` and candidate subcollections
- `follows`, `posts`, `transactions`

The existence of names such as `follows`, `posts`, or `transactions` in earlier searches
must be confirmed against every actual read/write call before rules are authored. Do not
grant access to a collection solely because its name appears in a planning document.

## Safe next steps

1. Obtain a complete export of the currently published Firestore Rules.
2. Capture exact client write payloads and read queries for every active collection.
3. Decide which profile fields are public and move protected fields without deleting data.
4. Add a Firebase Emulator config and candidate Rules file only after the exact schemas are
   mapped.
5. Write executable allow/deny tests and run them against the candidate Rules.
6. Keep all changes on the isolated branch until the app regression suite and human review
   pass. Do not publish Rules or merge the PR as part of this audit.

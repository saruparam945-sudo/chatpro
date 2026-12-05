# Social Posts, Wallet Ledger, and VIP Room Control Audit

Branch: `frnd-style-chatpro-2seat`  
Review: static call-site audit of current `index.html`  
Status: documentation only. No client code, Firestore Rules, or Firebase data changed.

## 1. Social posts / stories

Verified paths:
- `posts/{autoId}` — story creation and community story feed.
- `posts` is queried by `userUid == current UID` for profile posts.
- Community story feed reads up to 100 posts and filters `story == true` or `type == "story"` client-side.
- Story creation writes `userUid`, `name`, `text`, `mediaURL`, `type: "story"`, `story: true`, and `createdAt`.

Required authorization:
- Only authenticated users may create posts.
- New post `userUid` must equal `request.auth.uid`.
- Validate allowed fields, bounded text, allowed media representation, and server timestamp.
- Users should not be able to impersonate another user's `name` or `userUid`.
- Users should only edit/delete their own posts, if those features are implemented; otherwise deny update/delete.
- Story visibility and expiry should be enforced by query/data design or trusted backend, not only client-side filtering.
- Do not assume `mediaURL` is a safe URL just because the client normally creates it through image compression.

Risk: community feed loads a broad set of posts and filters story records in the browser. Rules cannot filter individual documents after retrieval. If the app intends a public story feed, use a dedicated queryable collection or ensure every returned post is intended to be visible to all signed-in users.

## 2. Wallet transaction history

Verified path:
- `transactions/{transactionId}`
- Client reads records using `where("userUid", "==", me.uid)` and displays `title`, `type`, and `amount`.

Required authorization:
- A user may read only their own transaction history.
- Client must not be allowed to create, edit, or delete trusted ledger records.
- Ledger writes and balance changes should be performed by a trusted backend (for example, a callable function with server-side validation).
- Each ledger entry should have an immutable transaction ID, owner UID, amount, direction/type, reason, timestamp, and idempotency key.
- Validate balance and ledger entry in one server-side atomic operation.
- Never trust client-supplied amount, balance, purchase verification, gift price, or reward eligibility.

Risk: if client Rules permit a user to write their own transaction documents, they can forge their displayed history. If broad wildcard Rules permit all signed-in users to write transactions, one user may alter another user's records.

## 3. VIP room control paths

Verified nested paths:
- `party_rooms/{roomId}/seatRequests/{requestId}`
- `party_rooms/{roomId}/kickedUsers/{uid}`
- `party_rooms/{roomId}/activeViewers/{uid}`

Client behavior:
- A seat request is stored under the requesting user's UID with requested seat, status pending, and timestamp.
- Host UI checks `hostUid == me.uid` before accepting a request and updates the seats array.
- Host UI may mute/remove a seated user and may create a kicked-user record.
- Viewer presence is written to `activeViewers/{me.uid}` and includes UID/name/joinedAt/lastSeen.
- These are client checks, not security guarantees.

Required authorization:
- Seat request create: authenticated user writes only their own UID document, requests seat 0 or 1, starts pending, and cannot nominate another UID.
- Seat request update: only room host may transition pending to accepted/rejected; requester cannot self-approve.
- Seat state: only host may assign another user's seat or change another user's mic state. A participant may leave their own seat only through a validated transition.
- Kick list: only host may add/remove a ban; a user cannot write a ban for themselves or another host.
- Active viewer presence: user may write only their own UID document; cannot impersonate another viewer. Reads should be limited to room members/authorized viewers.
- Parent room membership and host identity must be verified from trusted room data.
- Prevent users who are kicked from rejoining through alternate client paths.

Risk: client updates the entire `seats` array. Rules must validate the before/after array and actor-specific changes; simply checking that the caller is the host for every update may still permit accidental changes to unrelated room fields.

## 4. Antakshari participant score risk

Verified path:
- `antakshari_rooms/{roomId}/participants/{uid}`
- Client writes its own participant document with active/mic/score/lastSong fields.
- Song submission also increments score from the client.

Required authorization:
- Participant may update only their own presence and mic state.
- Client must not be able to award arbitrary score or alter another participant's score.
- If scores affect rewards, rankings, or competitions, score calculation must be server-authoritative.
- Round/letter/deadline/lastBy fields must be protected from arbitrary participant updates; use a trusted host/backend transition.

## 5. Emulator tests required

### Posts
- Unauthenticated create/read: DENY.
- User A creates post with userUid A: ALLOW.
- User A creates post claiming userUid B: DENY.
- User B edits/deletes A's post: DENY.
- User A edits/deletes own post only if the product explicitly supports it.
- Feed query returns only intended public story documents.

### Transactions
- User A reads own transactions: ALLOW.
- User A reads B's transactions: DENY.
- Any client creates/updates/deletes ledger record: DENY.
- Trusted backend can write a valid immutable entry: ALLOW.
- Duplicate idempotency key cannot double-charge or double-credit.

### VIP room
- User A creates own seat request: ALLOW.
- User A creates request for B: DENY.
- Non-host accepts/rejects a request: DENY.
- Host accepts a valid pending request: ALLOW.
- Non-host changes another user's seat/mic: DENY.
- User writes a kick record: DENY.
- Host kicks a room participant: ALLOW.
- User A writes active presence as B: DENY.
- Kicked user attempts to regain a seat: DENY.

### Antakshari
- Participant updates own mic/presence: ALLOW.
- Participant changes own score directly: DENY.
- Participant changes another user's score: DENY.
- Non-host changes round/letter/deadline: DENY.

## 6. Compatibility and evidence limits

- Existing `posts` and `transactions` data should be preserved; do not migrate/delete them as part of a Rules change.
- Existing VIP room paths and current two-seat UI should remain compatible.
- The repository does not contain the deployed Firestore Rules source. Screenshots previously reviewed do not constitute a complete Rules file.
- Overlapping broad Firestore matches can grant access even when a narrower match denies it. The complete deployed Rules must be audited before any final ruleset is proposed.

## 7. Explicit non-actions

No Firestore Rules were changed or deployed. No wallet balance, ledger entry, story, VIP room, seat request, or participant data was modified. This is not a production security fix and no Firebase Emulator/runtime test was run.

# WebRTC Call and Signaling Security Audit

Branch: `frnd-style-chatpro-2seat`  
Review type: static client-code audit of `index.html`  
Status: documentation only. No app code, Firestore Rules, or Firebase data changed.

## 1. Signaling paths found

The client uses the top-level collection `calls` for Friend Call and also for room voice signaling:
- Friend Call: `calls/{autoId}`
- Couple voice: `calls/couple_{sessionId}`
- Watch Party voice: `calls/watch_{sessionId}`

Other voice features use room-scoped paths:
- Antakshari: `antakshari_rooms/{roomId}/voice/{pairId}`
- Ludo: `ludo_rooms/{roomId}/voice/{pairId}`
- Community: `rooms/{roomId}/voice/{sessionId}_{pairId}`
- Singing Stage: room-scoped `voice/{pairId}` with caller/callee candidate subcollections.

Common signaling fields include `callerUid`, `calleeUid`, `offer`, `answer`, and timestamps. ICE candidates are stored in `callerCandidates` and `calleeCandidates`.

## 2. Friend Call behavior verified

- Caller checks the accepted-friend relationship and client-side block state before starting.
- Caller creates a call document with caller/callee UIDs, SDP offer, `status: "ringing"`, video flag, and created timestamp.
- Caller writes ICE candidates under `callerCandidates`.
- Callee listens for ringing calls addressed to their UID, checks block state, and can accept or decline.
- Callee writes the SDP answer, changes status to `answered`, and writes ICE candidates under `calleeCandidates`.
- Either side can end the call through the app's call cleanup flow.

These client checks improve UX but are not authorization. Firestore Rules must independently restrict every document and candidate path.

## 3. Required Rules design

### Call document
- Only authenticated caller and callee may read the call.
- On create, `callerUid == request.auth.uid`, callee is a different UID, initial status is `ringing`, and only allowed initial fields are present.
- Only the callee may add the answer and transition `ringing -> answered`.
- Only the caller/callee may perform permitted terminal transitions such as `ended` or `declined`.
- Caller/callee identity, room type, and creation time must not be reassigned after creation.
- Do not allow unrelated signed-in users to enumerate or read all calls.
- Avoid allowing arbitrary SDP or status updates by either participant after setup; use strict field-diff and state-transition validation.

### ICE candidate subcollections
- Caller may create/read only `callerCandidates`; callee may create/read only `calleeCandidates`.
- Candidate access must be tied to the parent call's participant identities.
- Validate candidate document shape and size; prevent arbitrary writes to the opposite party's candidate path.
- Deny update/delete unless cleanup behavior is explicitly implemented and validated.

### Couple / Watch Party shared collection
The same `calls` collection is used by Friend Call and room voice signaling. A broad rule for `calls/{callId}` would expose room signaling and vice versa. Rules must distinguish the exact supported document ID/type conventions and verify that the caller/callee belong to the relevant active room/session. The current client code uses predictable prefixes `couple_` and `watch_`; a prefix alone is not proof of room membership.

### Room-scoped voice signaling
- Antakshari/Ludo/Community/Singing signaling must be accessible only to active members of the parent room.
- Pair IDs and session IDs are client-generated identifiers, not authorization credentials.
- Candidate subcollections must enforce the same room membership and per-side ownership as the parent signaling document.
- A room participant must not be able to impersonate the other peer by writing their caller/callee fields or opposite candidate collection.

## 4. Important risks / questions

1. The Friend Call incoming listener queries `calls` by `calleeUid` and `status`; rules/index behavior should be tested without granting global call reads.
2. Couple and Watch Party use deterministic call document IDs derived from session IDs. Rules must verify active session membership, not trust the ID.
3. Several room voice systems share similar candidate subcollection names. A catch-all authenticated rule would grant cross-room signaling access.
4. Client-side friend acceptance and block checks can be bypassed by direct Firestore requests unless Rules or a trusted backend re-checks them.
5. Call cleanup and terminal status behavior should be mapped fully before allowing delete or broad updates.
6. Current repository does not include the deployed Firestore Rules source or a configured emulator project. This audit cannot establish what production currently permits.

## 5. Emulator test matrix

### Friend Call
- Unauthenticated read/create/update: DENY.
- Caller creates a ringing call with own UID: ALLOW.
- Caller spoofs another caller UID: DENY.
- Unrelated user reads or writes the call: DENY.
- Unrelated user reads candidate collections: DENY.
- Caller writes caller candidate: ALLOW.
- Caller writes callee candidate: DENY.
- Callee writes callee candidate: ALLOW.
- Callee writes caller candidate: DENY.
- Only callee can set the first answer: ALLOW for callee, DENY for caller/third party.
- Only participants can make allowed terminal state transitions.

### Room voice signaling
- Non-member reads/writes signaling: DENY.
- Active room participant writes own side's offer/candidates: ALLOW.
- Participant writes as the other peer: DENY.
- Member of another room accesses this room's signaling: DENY.
- Stale session ID after room/session closure: DENY.
- Couple/Watch Party peer must be an active member of the corresponding session.

## 6. Additional client-call-site verification (2026-12-05)

### Friend Call document fields observed in `index.html`
- Caller creates an auto-ID document in `calls` with `callerUid`, `calleeUid`, `offer`, `status: "ringing"`, `video`, and server `createdAt`.
- Caller ICE is appended to `calls/{callId}/callerCandidates`.
- Callee ICE is appended to `calls/{callId}/calleeCandidates`.
- Callee answer path updates `answer` and `status: "answered"`.
- Incoming-call decline updates `status: "declined"`; a blocked incoming call attempts `status: "blocked"`.
- Hang-up updates `status: "ended"`.
- Caller and callee subscribe to the opposite side's ICE subcollection.
- Incoming calls are queried by `calleeUid == current UID` and `status == "ringing"`; call history queries both callerUid and calleeUid.

### Security findings
1. The client performs call-history queries across `calls`; Rules must ensure each query can return only documents where the authenticated user is caller or callee. A broad authenticated list grant would expose call metadata and SDP.
2. The client-side block check is not a security boundary. The observed call document schema does not include a trusted block-state proof; Rules cannot safely rely on the UI check.
3. Friend Call and room voice signaling share `calls`. Room call IDs use `couple_` and `watch_` prefixes, so a Friend Call rule must not accidentally authorize those documents.
4. The exact room membership/session fields and lifecycle for Couple/Watch Party must be checked before authorizing those call documents.
5. Candidate subcollections inherit no automatic participant restriction from the parent document. Each side's collection needs its own parent-participant and side-owner checks.
6. Client writes observed for terminal statuses include `declined`, `blocked`, and `ended`. These must be explicit allowed transitions; do not permit arbitrary status strings or participant identity changes.

### Test readiness decision
The current emulator suite's Rules file covers only private chat and statuses. It has no `calls` or candidate-subcollection matches. Adding call tests against that file now would only prove that all call operations are denied by the absence of a match; it would not validate the intended Friend Call lifecycle. A safe isolated call candidate needs a documented separation strategy for Friend Call versus Couple/Watch Party signaling, plus exact allowed status transitions and candidate field shape. No speculative `calls` Rules were added.

## 7. Exact Couple / Watch Party call-path verification (2026-12-05)

### Couple & Bestie Lounge
- Parent room: `rooms/couple_chat_room`.
- Seat state is stored at `rooms/couple_chat_room/messages/seats`, in a `seats` array.
- Voice signaling document: `calls/couple_<sessionId>`.
- `sessionId` is built from the two sorted UIDs plus each seat's `joinedAt` or `seatSessionId` (fallback UID), normalized and truncated by the client.
- Signaling document carries `roomMode: "couple"`, `sessionId`, `callerUid`, `calleeUid`, `status`, `video: false`, `createdAt`; offer/answer and answer timestamp are merged later.
- ICE paths are `calls/{callId}/callerCandidates` and `calleeCandidates`.

### Watch Party
- Parent room: `rooms/watch_party`.
- Seat state is stored directly in the parent room's `seats` array (two seats).
- Voice signaling document: `calls/watch_<sessionId>`.
- `sessionId` is built from the two sorted UIDs plus each seat's `joinedAt` or `seatSessionId` (fallback UID), using the same normalization.
- Signaling document carries `roomMode: "watch"`, `sessionId`, `callerUid`, `calleeUid`, `status`, `video: false`, `createdAt`; offer/answer and answer timestamp are merged later.
- ICE paths are the same caller/callee candidate subcollections as Friend Call.

### Consequence for Rules and emulator coverage
- A prefix check (`couple_` / `watch_`) alone is not authorization.
- The Rules must read the correct parent room and verify that both call participants are currently in the correct two-seat array.
- Couple seat verification requires reading the nested `messages/seats` document, not just `rooms/couple_chat_room`.
- Watch Party verification reads the parent room's `seats` array.
- The client-derived session ID includes normalized timestamp/session tokens. Rules cannot safely reproduce arbitrary client normalization from every possible Firestore timestamp/value without a strict canonical schema. Before writing allow rules, the seat token fields and types need a canonical, Rules-computable representation (for example, immutable string seat-session IDs). Do not silently approximate this.
- The current bridge writes use merge updates for offer, answer, status, and cleanup. Candidate Rules need state-aware field diffs so one participant cannot overwrite the other side's SDP or identity.
- Friend Call remains separate by requiring no room mode/prefix and accepted friendship; Couple/Watch Party require their respective parent room membership checks. Candidate tests must include cross-mode denial (Friend Call user cannot access a Couple/Watch call just by guessing its ID, and vice versa).

### Decision
Exact parent paths and client fields are now documented. A secure executable Rules candidate is still blocked on a canonical seat-session token contract and the full allowed status-transition map. No call Rules were added to the emulator candidate yet, because an unverified approximation could falsely pass while failing to protect real room sessions.

## 8. Explicit non-actions

No production Rules were authored or deployed. No call documents, ICE candidates, or user data were changed. The app's audio behavior was not runtime-tested on Android or in Firebase Emulator.

## 9. Friend Call schema cross-check against captured Rules screenshots (2026-12-05)

A direct comparison found a material schema mismatch:

### Current client writes in `index.html`
- `callerUid`
- `calleeUid`
- `offer`
- `status: "ringing"`
- `video`
- `createdAt`

The incoming-call listener queries `calleeUid` and `status`. Call history queries `callerUid` and `calleeUid`. Candidate paths are `callerCandidates` and `calleeCandidates`.

### Partial Rules screenshot transcription
The visible `/calls/{callId}` rule instead refers to:
- `callerId`
- `receiverId`
- `status`
- `receiverPeerId`

The screenshot's create condition checks `callerId` and `receiverId`; its read/update conditions also use those names. This does not match the current client field names. If that transcription accurately represents the deployed matching rule, the current client call create/read/update flow may be denied by that rule. This cannot be confirmed from partial screenshots alone because overlapping wildcard matches may grant access, and the complete deployed Rules source is not available.

### Test decision
Do not create a positive Friend Call Rules candidate by silently choosing either field naming scheme. Doing so could test a schema that is not deployed and produce misleading green results. The safe executable test must first use the complete exported Rules source and an explicit decision on the canonical call schema. The isolated static path tests remain useful but do not establish Firestore authorization.

No production Rules, app code, call documents, or user data were changed in this review.

## 10. Accepted-friend and block schema cross-check (2026-12-05)

Further inspection of the current `index.html` shows:

### Accepted-friend lookup used by Friend Call
- Primary collection: `friend_requests`.
- Document ID: sorted UIDs joined with `_`.
- Accepted state: `status == "accepted"`.
- The client also falls back to `friendRequests` and scans accepted documents using `senderUid/receiverUid` or `fromUid/toUid`.

### Block lookup used by the current client
- The current client checks `public_profiles/{otherUid}.blockedUsers` for the current user's UID.
- The current client writes the blocker's own list to `public_profiles/{currentUid}.blockedUsers`.
- It also uses a local `blockedUsersCache` for users blocked by the current user.

### Screenshot Rules helper mismatch
The partial screenshot transcription describes `userHasBlocked(blocker, target)` as reading `blockedUsers` from `users/{blocker}`, not `public_profiles/{blocker}`. This differs from the current client block storage path. The screenshots also show `isFriend` based on `friend_requests/{sortedPairId}`, which aligns with the client's primary accepted-friend path, but does not cover the client's legacy fallback collections.

### Consequence for executable Rules tests
The exact production authorization behavior cannot be faithfully reconstructed from the partial screenshots:
1. Calls screenshot fields (`callerId/receiverId`) differ from current client call fields (`callerUid/calleeUid`).
2. Screenshot block helper path (`users`) differs from current client block path (`public_profiles`).
3. The client has a legacy `friendRequests` fallback, while the screenshot helper appears to use only `friend_requests`.

A candidate can be written only after choosing and documenting one canonical schema. The safest eventual design is to align client and Rules on a single accepted-friend document and a single block source, then test that contract in the Emulator. Do not treat a test against an assumed schema as proof that production calls are authorized.

No app code, production Rules, Firebase data, or user records were changed.

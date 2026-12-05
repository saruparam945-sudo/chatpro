# ChatPro Rooms and Firestore Rules audit (client-contract pass)

Status: read-only audit of the current `index.html` on branch `frnd-style-chatpro-2seat`. No production rules or client code changed.

## Verified client paths and write operations

### Private chat
- `rooms/{sortedUidPair}`
- `rooms/{roomId}/messages/{messageId}`
- Current isolated candidate exists at `tests/firestore-chat.rules`.
- Current test file covers private room reads, accepted-pair creation, friend requests, bounded text messages, and status visibility/ownership.

### Couple & Bestie voice room
- Room: `rooms/couple_chat_room`
- Seat document: `rooms/couple_chat_room/messages/seats`
- Viewer documents: `rooms/couple_chat_room/messages/viewers/members/{uid}`
- Chat messages share `rooms/couple_chat_room/messages`.
- Voice signaling candidate exists separately under `calls/couple_{sessionId}`; candidate rules currently bind the two session UIDs to the two seat entries.

### Watch Party voice signaling
- A separate isolated signaling candidate exists under `calls/watch_{sessionId}`.
- Important: this audit does not treat the candidate's assumed room-seat source as production-verified. Confirm the actual Watch Party seat document path and data shape from the current full client flow before using that candidate for any production design.

### Antakshari
- Root: `antakshari_rooms/{roomId}`
- Participants: `antakshari_rooms/{roomId}/participants/{uid}`
- Chat/song submissions: `antakshari_rooms/{roomId}/messages/{messageId}`
- Pairwise voice docs: `antakshari_rooms/{roomId}/voice/{sortedUidPair}`
- ICE subcollections: `callerCandidates` and `calleeCandidates`.
- Root fields created include `code,title,status,letter,deadline,round,createdBy,createdAt,points`; later round updates include `letter,deadline,round,lastSong,lastBy`.
- Participant writes include `uid,name,active,micOn,score,joinedAt`; later updates include `active,micOn,leftAt,score,lastSong`.
- Message writes include `uid,name,kind,text,createdAt`. The AI singer currently writes with `uid: "ai_tara"`, so a secure rule design needs a deliberate AI-message policy rather than blindly allowing arbitrary users to impersonate that UID.
- Voice docs are merged with caller/callee UIDs, offer/answer, and server timestamp; ICE documents are written by each side.

### Community voice rooms
- Room: `rooms/{roomId}` with `roomType:"community"`.
- Listing queries `roomType == "community"` and `status == "waiting"`.
- Join/leave transactions modify `members`, `speakerUids`, `status`, and `updatedAt`.
- Client defaults to a maximum of six members and keeps `speakerUids` to two.
- Nested voice docs and candidate collections are used for pairwise WebRTC. Full offer/answer and candidate contract must be audited before rules are authored.

### Ludo
- Root: `ludo_rooms/{roomCode}`
- Create fields include `code,hostUid,players,members,tokens,game,status,createdAt`.
- Join updates `members,status`.
- Game sync merges `game,tokens,updatedBy,updatedAt`.
- Chat: `ludo_rooms/{roomCode}/messages/{messageId}`, fields `uid,name,text,createdAt`.
- Voice uses `ludo_rooms/{roomCode}/voice/{sortedUidPair}` and candidate subcollections.
- A rules candidate must validate membership and constrain game-state writes; authenticated-only access is not a sufficient security boundary.

### VIP / Quick Match
- VIP room root: `party_rooms/{autoId}`, `roomType:"vip_voice_2"`, host, two `seats`, status, and PK state.
- Quick Match uses `party_rooms/{autoId}`, `roomType:"quick_match"`, `members`, two `seats`, host, status, and PK state.
- Quick Match also writes `public_profiles/{uid}.quickMatchInvite`; its transaction reads block lists and updates invite state.
- VIP/Quick Match room listener, messages, voice, and seat update operations need separate schema-level review before writing candidate rules.

### Truth or Dare
- Room: `rooms/tod_room`
- Chat: `rooms/tod_room/messages/{messageId}`
- Room fields include `roomType:"truth_or_dare_4",hostUid,seats,createdAt,status,round`.
- Seat transactions modify the four-seat array; round updates are written by room members.
- Voice signaling is handled by the shared room voice bridge. Its exact nested signaling schema must be inspected before rules are authored.

### Singing Stage
- Room: `rooms/singing_stage`
- Uses host, seats, members, queue, and status; host handoff, audience-seat selection, mute, queue, song completion, tune and lyrics updates modify different fields.
- Chat is in `rooms/singing_stage/messages`.
- This room has up to six members but two voice seats in the current client. Rules must distinguish host-only changes from member seat/queue operations.

## High-priority security finding
Firestore Rules grants are additive (OR): a broad matching `allow read, write: if request.auth != null` can grant access even if a narrower match denies it. Earlier user-provided screenshots showed broad duplicate room/collection matches and a recursive authenticated-user wildcard. Those overlaps must be checked in the complete live rules file before any candidate is considered production-ready.

## Next safe steps
1. Retrieve the complete current production `firestore.rules` from the repository (read-only) and map every overlapping match.
2. Finish precise schema/operation audits for Antakshari, Ludo, Community, VIP/Quick Match, Truth or Dare, and Singing Stage.
3. Add isolated emulator candidates one room at a time, with positive and negative tests.
4. Compare candidate behavior against the client contract and run CI.
5. Only after full review, show the proposed consolidated rules and request explicit approval. Do not deploy or replace live rules without that approval.

## Non-changes
- No edit to `index.html`.
- No edit/deployment of production `firestore.rules`.
- No live Firebase data or app deployment touched.


## Emulator candidates added (2026-12-05)

Added isolated candidates and tests:
- `tests/firestore-antakshari.rules`
- `tests/firestore-antakshari.rules.test.cjs`
- `tests/firestore-ludo.rules`
- `tests/firestore-ludo.rules.test.cjs`

The CI workflow now includes both new suites. Latest verified run: **59 passing, 0 failing** (GitHub Actions run 47545954218).

### Antakshari candidate scope
- Public discovery/read of live room documents to support code-based joining.
- Participant documents are user-owned; active presence and mic toggles are owner-only.
- Chat/song message identity must match the authenticated user.
- Voice signaling is scoped to two active participants and sorted UID-pair document IDs; caller creates offer and callee adds answer; ICE writes are side-specific.
- AI Tara messages use `uid: "ai_tara"` in the current client. The isolated candidate intentionally does not authorize that impersonation path; it needs a trusted server-mediated design or a carefully designed authenticated AI-host marker before it can be compatible.
- The current root update rule expects `lastBy == uid()`; this is compatible with user song submissions but needs further review for any other room-state update path.

### Ludo candidate scope
- Room creation binds host to the authenticated user and constrains room code/player count.
- Existing members can read and sync game state; member identities are kept unchanged during game-state sync.
- Joining is modeled as a one-member append while the room is waiting.
- Chat identity is bound to auth UID.
- Voice signaling is scoped to a sorted pair of current members, with side-specific ICE writes.
- Current Ludo client updates the game state from any member and client-side turn logic is not a trusted anti-cheat boundary. The candidate checks membership and field scope, but does not prove a legal dice roll or legal pawn move. Server-side game validation would be needed for tamper-resistant competitive play.
- The Ludo client also has legacy membership objects; this candidate intentionally does not permit arbitrary member replacement or removal through game sync.

These are isolated emulator candidates only. The live repository's complete production Rules file was not found at `firestore.rules` on this branch, so no claim is made that the live Rules were audited or that these candidates are production-ready.


## VIP and Singing Stage emulator candidates (2026-12-05)

Added:
- `tests/firestore-vip-room.rules` and `tests/firestore-vip-room.rules.test.cjs`
- `tests/firestore-singing-stage.rules` and `tests/firestore-singing-stage.rules.test.cjs`

Latest CI run **47546306809** completed successfully: **69 passing, 0 failing**.

### VIP candidate limitations
- Tests cover VIP room creation, host identity, two-seat shape, host/seat-member read access, outsider denial, and chat UID binding.
- Host/seat mutation flows, seat requests, kicked-user documents, gifts/coin balance, and VIP voice session signaling are not yet fully covered by this candidate. Do not use this candidate as a production replacement.

### Singing Stage candidate limitations
- Tests cover stage initialization, member read access, outsider denial, chat UID binding, and karaoke metadata updates.
- Seat assignment/leave, queue requests and host promotion, host mute, gifts, lyrics synchronization, and full voice signaling lifecycle still need operation-by-operation tests.
- The candidate intentionally restricts updates to a narrow field allowlist but does not yet enforce every host/member role transition.

### Quick Match
- Quick Match is not covered by the VIP candidate. It writes `party_rooms/{roomId}` plus `public_profiles/{uid}.quickMatchInvite` and relies on two-sided block checks and invite acceptance. It needs a separate candidate and tests, including transaction invariants and profile field permissions.

These are development-only emulator candidates. Their passing tests demonstrate only the assertions listed in each test suite, not complete room compatibility or production security.


## Quick Match emulator candidate (2026-12-05)

Added:
- `tests/firestore-quick-match.rules`
- `tests/firestore-quick-match.rules.test.cjs`

CI run **47546904546** completed successfully: **77 passing, 0 failing**.

Covered assertions:
- Host-bound two-member room creation and exact two-seat member mapping.
- Denial of forged host, duplicate member identities, and mismatched seat identity.
- Read access for the two matched users and denial for an outsider.
- Acceptance marker restricted to the invited second member.
- Chat sender UID binding.
- Invite creation constrained to a recipient profile and a matching room in the same transaction (`getAfter`).
- Unrelated profile field updates and invite sender spoofing denied.

Limitations:
- This candidate does not yet cover invite timeout cleanup, cancellation, profile invite deletion by the other participant during room leave, blocked-user checks, stale presence checks, Quick Match voice session signaling, activeViewers presence, gifts, or coin balance changes.
- Current client cleanup may delete another participant's `quickMatchInvite`; this candidate intentionally permits only the profile owner to clear their own invite. That client cleanup path needs a dedicated safe redesign or explicit separate rule contract before compatibility can be claimed.
- It does not establish complete production security or guarantee the current production Rules permit Quick Match.

Development-only emulator candidate. Do not replace or deploy production Rules from this file.


## VIP room operation-level audit (2026-12-05, read-only)

Inspected the current VIP client flow in `index.html`. The client contract is now clearer:

- Root: `party_rooms/{roomId}`, with `roomType:"vip_voice_2"`, `hostUid`, `seats` (exactly two slots), `status`, `createdAt`, and `pk`.
- Initial create is performed with `seats:[null,null]`; a separate host transaction then assigns seat 0. A compatible candidate must permit these as two distinct operations without allowing a forged host or arbitrary seat takeover.
- Seat join is a transaction that reads `kickedUsers/{uid}`, checks the ban marker, and updates the two-seat array. A seated user can move their own seat; a non-host cannot occupy another user's seat.
- Seat requests: `seatRequests/{requesterUid}`, fields `uid,name,seat,status:"pending",createdAt`. The requester creates/merges their own request. Host acceptance first updates the room seats, then changes the request status to `accepted`; host rejection changes it to `rejected`. A non-host must not accept/reject another user's request.
- Host moderation: host may toggle a participant's `micOn`, remove a participant from `seats`, create `kickedUsers/{targetUid}` with `uid,by,createdAt`, and update root `muteAll:true` while setting seated members' `micOn:false`.
- Chat: `messages/{messageId}`, with `uid,name,text,createdAt`; optional `gift` field. Existing candidate covers ordinary chat identity, but gift/coin accounting is not covered.
- Audience presence: `activeViewers/{uid}` with `uid,name,joinedAt,lastSeen`; the client writes/merges the caller's own document and deletes their own document on cleanup.
- Voice signaling: `voice/{sortedUidPair}/sessions/{sessionId}`; session ID embeds both sorted UIDs and each seat's join/session token. Session fields are `sessionId,callerUid,calleeUid,createdAt`, followed by caller `offer` and callee `answer`. ICE is stored in the session's `callerCandidates` and `calleeCandidates` subcollections. Each side writes only its own candidate collection. Current client chooses the lower UID as initiator and checks the current seat pair before creating a peer.

### VIP candidate blockers found

- The current `tests/firestore-vip-room.rules` root update expression ends with `&& request.resource.data.seats[0] is map || false`. Because of operator precedence, this is not a sound seat-update authorization rule; it can also reject legitimate transitions such as the host's initial seat assignment when seat 0 is still null.
- The current candidate has no match blocks for `seatRequests`, `kickedUsers`, `activeViewers`, or `voice/.../sessions/.../callerCandidates|calleeCandidates`; the client operations above therefore are not represented by the candidate.
- The candidate does not validate that a seat-array change is limited to the caller's own seat, or that host-only moderation is actually host-only.
- Voice session IDs contain dynamic seat tokens. A secure rule must bind caller/callee to the two current seats and avoid trusting a caller-supplied token or arbitrary session ID.
- The client sets `muteAll:true` but the mic toggle path updates individual seat `micOn`; candidate rules must distinguish host-wide moderation from a member toggling only their own seat.
- The client currently has no explicit VIP room leave transaction shown in this audited flow; cleanup closes local media and removes audience presence, but does not necessarily clear the user's seat. Do not assume seat release is implemented.

### VIP next implementation step

Replace the flawed isolated candidate only after adding a dedicated operation matrix and emulator assertions for: host initial seat assignment; member own-seat join/move/leave and mic toggle; host mute/remove/kick; requester-owned seat request creation; host accept/reject; outsider denial; active-viewer self-presence; caller/callee offer-answer and side-specific ICE. Include negative tests for cross-user seat edits, forged kick markers, request spoofing, and cross-side ICE writes. Keep all of this in the isolated test candidate; do not touch production Rules or `index.html`.

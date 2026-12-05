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

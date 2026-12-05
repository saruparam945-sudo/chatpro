# WebRTC Call Emulator Test Matrix

Branch: `frnd-style-chatpro-2seat`  
Status: specification only; not executable Rules tests. No production Rules or app signaling code changed.

## Why separate tests are needed

The current emulator Rules file has no `calls` or ICE-candidate matches. Testing calls against it would only prove unmatched requests are denied, not that valid participants can call. Friend Call, Couple Chat, and Watch Party share `calls`, so each needs both positive and negative coverage.

## A. Friend Call cases

| ID | Scenario | Expected |
|---|---|---|
| FC-01 | Signed-out user reads or creates a call | DENY |
| FC-02 | Caller creates ringing call with own UID, different callee, valid accepted-friend relation and exact allowed fields | ALLOW |
| FC-03 | Spoofed caller UID or self-call | DENY |
| FC-04 | Unrelated user reads call or either ICE collection | DENY |
| FC-05 | Caller writes callerCandidates | ALLOW |
| FC-06 | Caller writes calleeCandidates | DENY |
| FC-07 | Callee writes calleeCandidates | ALLOW |
| FC-08 | Callee writes callerCandidates | DENY |
| FC-09 | Callee adds first answer and transitions ringing to answered | ALLOW |
| FC-10 | Caller or third party overwrites answer | DENY |
| FC-11 | Participant changes caller/callee identity or immutable creation fields | DENY |
| FC-12 | Unsupported status or unrelated field mutation | DENY |
| FC-13 | Verified participant performs allowed ended/declined/blocked transition | ALLOW |
| FC-14 | Nonparticipant performs terminal transition | DENY |

Before implementing these: confirm exact accepted-friend and block document paths/schema, complete call field allowlist, ICE candidate shape, and all permitted status transitions.

## B. Couple Chat cases

| ID | Scenario | Expected |
|---|---|---|
| CC-01 | Signed-out access | DENY |
| CC-02 | Either active seat accesses current Couple call | ALLOW |
| CC-03 | Non-seat user reads/writes call | DENY |
| CC-04 | Active participant writes only their own ICE side | ALLOW |
| CC-05 | Participant writes the opposite ICE side | DENY |
| CC-06 | Friend Call user guesses Couple call ID without being seated | DENY |
| CC-07 | Old session after seat replacement | DENY |
| CC-08 | Wrong roomMode or mismatched session binding | DENY |

Seat source: `rooms/couple_chat_room/messages/seats`.

## C. Watch Party cases

| ID | Scenario | Expected |
|---|---|---|
| WP-01 | Signed-out access | DENY |
| WP-02 | Either active Watch Party seat accesses current call | ALLOW |
| WP-03 | Non-seat user reads/writes call | DENY |
| WP-04 | Active participant writes only their own ICE side | ALLOW |
| WP-05 | Participant writes the opposite ICE side | DENY |
| WP-06 | Couple user guesses Watch call ID without Watch seat | DENY |
| WP-07 | Old session after seat replacement | DENY |
| WP-08 | Wrong roomMode or mismatched session binding | DENY |

Seat source: `rooms/watch_party` document's `seats` array.

## D. Required contract before Couple/Watch Rules

The current client derives `sessionId` from sorted UIDs and each seat's `joinedAt` or `seatSessionId`, then normalizes/truncates it. Rules should not approximate an underspecified client normalization algorithm.

Before authorization, define a canonical immutable seat-session token for each seat (strict string character set and length), and bind both active seat UIDs and both tokens in the session. Rules can then compare the call's binding to the live parent seat state.

Also specify who may first write `offer`, `answer`, `status`, and cleanup fields, and whether either side may delete the document. Merge writes must not let one peer overwrite the other peer's SDP or identity.

## E. Safe implementation order

1. Confirm Friend Call relationship/block paths, field allowlist, ICE shape, and status transitions from the complete Rules source.
2. Build a separate isolated call Rules candidate; do not edit production `firestore.rules`.
3. Implement and run Friend Call positive/negative Emulator tests.
4. Agree and verify the canonical seat-session token contract.
5. Implement Couple/Watch tests, including cross-mode denial and per-side ICE ownership.
6. Keep production deployment and PR merge separate and explicitly approved.

## Verification boundary

Existing WebRTC static tests inspect `index.html` paths only. They do not test Firestore authorization, live WebRTC connectivity, microphone behavior, or Android runtime. Passing static tests is not proof of production Rules security.

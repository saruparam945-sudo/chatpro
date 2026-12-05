# ChatPro Firestore Rules Emulator Test Plan

> This is a test specification, not an executable test suite. No production rules are changed by this file.
> Tests become executable only after the complete deployed Ruleset and exact document schemas are available.

## Test environment

- Use a separate Firebase Emulator project ID, never the production project.
- Seed only synthetic users/documents (for example userA, userB, userC).
- Load the exact candidate Rules file into the emulator.
- Run every test both unauthenticated and authenticated as unrelated users.
- Reset emulator data between test groups.
- Do not use real user records, production credentials, or production writes.

## Core authorization tests

| ID | Scenario | Expected |
|---|---|---|
| AUTH-01 | Anonymous user reads a private user document | DENY |
| AUTH-02 | User A reads/updates own allowed profile fields | ALLOW |
| AUTH-03 | User A updates User B profile | DENY |
| AUTH-04 | User A attempts to change own wallet balance/admin/moderation fields | DENY |
| AUTH-05 | Unauthenticated user writes any protected collection | DENY |
| AUTH-06 | Signed-in unrelated user accesses a private room | DENY |
| AUTH-07 | Broad wildcard path is tested against every protected collection | DENY unless that exact path is intentionally public |

## Friends and messaging

| ID | Scenario | Expected |
|---|---|---|
| CHAT-01 | User A creates a friend request naming A as sender | ALLOW |
| CHAT-02 | User A creates a request pretending to be User B | DENY |
| CHAT-03 | Unrelated User C accepts/rejects A-B request | DENY |
| CHAT-04 | User A sends a private message in a room where A is a member | ALLOW |
| CHAT-05 | User C sends a message to A-B private room | DENY |
| CHAT-06 | User A writes a message with sender UID set to B | DENY |
| CHAT-07 | Oversized or unexpected message fields are submitted | DENY |
| CHAT-08 | Global chat sender UID is forged | DENY |
| CHAT-09 | User A creates a second daily vote for the same date | DENY |
| CHAT-10 | User A writes a report with reporter UID set to B | DENY |

## VIP, voice and calls

| ID | Scenario | Expected |
|---|---|---|
| VIP-01 | Room host updates an allowed room setting | ALLOW |
| VIP-02 | Non-host changes host-only room settings | DENY |
| VIP-03 | User A requests a seat for A | ALLOW |
| VIP-04 | User A creates a seat request for B | DENY |
| VIP-05 | Non-host accepts/rejects another user's seat request | DENY |
| VIP-06 | Non-host edits kickedUsers or host moderation state | DENY |
| VIP-07 | Active member sends a room message as self | ALLOW |
| VIP-08 | Non-member reads/sends in private VIP room | DENY |
| VOICE-01 | Pair participant reads/writes their own signaling side | ALLOW |
| VOICE-02 | Unrelated user reads pair signaling | DENY |
| VOICE-03 | User A writes ICE candidate under User B's side | DENY |
| CALL-01 | Caller creates a call addressed to User B | ALLOW |
| CALL-02 | User C reads or changes A-B call | DENY |
| CALL-03 | Callee answers an incoming call | ALLOW |
| CALL-04 | Caller/callee candidate ownership is forged | DENY |

## Antakshari and Ludo

| ID | Scenario | Expected |
|---|---|---|
| GAME-01 | Active participant joins as self | ALLOW |
| GAME-02 | User A creates participant record for B | DENY |
| GAME-03 | Non-host changes round/letter/room status | DENY |
| GAME-04 | Player changes another player's score | DENY |
| GAME-05 | Active Ludo player submits a legal turn transition | ALLOW only if validated by trusted game logic |
| GAME-06 | Non-current player changes board state | DENY |
| GAME-07 | Client forges updatedBy to impersonate current player | DENY |
| GAME-08 | Non-member reads/writes private Ludo room | DENY |

## Wallet, gifts, posts and follows

| ID | Scenario | Expected |
|---|---|---|
| WALLET-01 | Client directly credits own balance | DENY |
| WALLET-02 | Client directly debits another user's balance | DENY |
| WALLET-03 | Client creates a fake transaction/ledger entry | DENY |
| WALLET-04 | Trusted backend records a valid transaction | ALLOW (backend/Admin SDK path is outside Rules authorization) |
| GIFT-01 | Client changes catalogue price or sends gift without sufficient balance | DENY / backend rejects |
| FOLLOW-01 | User A follows B with A as follower | ALLOW |
| FOLLOW-02 | User A creates follow record pretending to be B | DENY |
| FOLLOW-03 | User A follows self | DENY |
| POST-01 | Author creates/edits own permitted post fields | ALLOW |
| POST-02 | User A edits User B post | DENY |
| POST-03 | Client changes moderation/admin fields on a post | DENY |

## Regression and negative testing

- Existing Login/Auth flow continues to work with a valid signed-in account.
- Existing user/profile documents remain readable only according to intended privacy policy.
- Room discovery exposes only the minimum fields required to join.
- Existing chat history remains readable to its intended participants.
- Room leave/cleanup does not grant access to another room.
- Blocked users cannot bypass app-level restrictions by directly reading private chat paths.
- No test relies on client-only host checks or hidden UI buttons.
- Every path not explicitly covered by an allow rule is denied by default.
- Verify there are no duplicate overlapping matches that accidentally grant broader access.

## Release gate

Do not publish until:
1. The exact deployed Rules are exported and reviewed in full.
2. The candidate Rules match every real client read/write path and document schema.
3. All applicable tests above pass in the Firebase Emulator.
4. Existing app regression tests pass (Login, profiles, private/global chat, VIP, Ludo, Antakshari, calls, Watch Party, Couple Chat, ads, movies).
5. A rollback copy of the prior Ruleset is saved.
6. A human review approves the final Ruleset.

## Known limitation

Firestore Rules cannot make a client-provided coin balance, random dice roll, score, or gift price trustworthy by themselves. Financial/game-critical operations require trusted server code and atomic validation.

# ChatPro Firestore Security Hardening Plan

> Status: design/audit document only. This is NOT a deployable Firestore Rules file.
> Do not publish a replacement Ruleset until the live Firebase Rules and every write schema
> have been exported and reconciled with this document.

## Non-negotiable safety constraints

- Preserve existing Firestore documents and collection names; rules changes do not migrate or delete data.
- Do not use a broad wildcard such as `match /{collectionName}/{docId=**}` with authenticated read/write.
- Firestore `allow` statements are OR-combined. Duplicate overlapping matches cannot be used to make a permissive match restrictive.
- Client-side checks (host UID, friend status, balance, seat ownership, `updatedBy`) are not authorization.
- Never trust a client-supplied wallet balance, gift cost, host role, member list, score, or game state without validating the permitted transition.
- Admin privileges must come from a trusted custom claim or server-controlled document that clients cannot write.

## Permission matrix and required invariants

| Path | Read policy target | Create/update policy target | Delete policy target |
|---|---|---|---|
| `users/{uid}` | Only fields intended to be public; private profile data should not be globally readable | Owner only; immutable UID and server-controlled fields protected | Owner or trusted admin only, subject to account lifecycle |
| `public_profiles/{uid}` | Public fields only; avoid storing secrets here | Owner may update profile fields, but cannot set wallet balance, admin flags, moderation state, or trusted counters | Owner/admin policy after checking app behavior |
| `friend_requests/{requestId}` and any legacy `friendRequests` | Sender and receiver | Sender creates pending request; receiver alone accepts/rejects; validate allowed status transitions and participant IDs | Participants only, with transition constraints |
| `friends/{id}` | Only the two related users | Prefer server-managed relationship records; do not allow arbitrary client friendship creation | Related users or trusted backend |
| `rooms/{roomId}` | Only room members for private rooms; explicit public policy for known public rooms | Validate room type, immutable membership identity, and membership transitions | Owner/host or trusted backend |
| `rooms/{roomId}/messages/{messageId}` | Same access as parent room | Authenticated room member; sender UID must equal auth UID; bound text and payload size | Prefer no client deletion or sender-only deletion under explicit policy |
| `rooms/global_chat/messages/{id}` | Authenticated users (or explicit public policy) | Authenticated sender only; bounded message length and allowed fields | No client deletion unless separately authorized |
| `rooms/daily_poll/messages/{voteId}` | Explicit poll visibility | UID must equal auth UID; allowed option/date; deterministic per-user-per-day vote ID to prevent duplicate voting | No client deletion or controlled correction flow |
| `rooms/app_feedback/messages/{id}` | Reporter and trusted moderators only where possible | Authenticated reporter; bounded fields; reporter UID immutable | No client deletion; moderation via trusted admin |
| `party_rooms/{roomId}` | Active members and explicitly permitted invitees | Host creates; host controls room settings; membership and seat changes validated against existing state | Host or trusted backend, with room-close rules |
| `party_rooms/{roomId}/messages/{id}` | Active room members | Active member sends as self; bounded payload | Sender/host policy |
| `party_rooms/{roomId}/seatRequests/{id}` | Requester and host | Requester creates for self; host accepts/rejects; prevent changing another user's request | Requester/host under state constraints |
| `party_rooms/{roomId}/kickedUsers/{uid}` | Room host and affected user as needed | Host/trusted moderator only | Host/trusted moderator only |
| `party_rooms/{roomId}/activeViewers/{uid}` | Room members as needed | UID must equal auth UID; only own heartbeat/viewer record | Own record or trusted cleanup |
| `antakshari_rooms/{roomId}` | Room members; public discovery only for safe metadata | Host controls round/letter/status; player score changes must be constrained to own participant record or trusted scoring | Host/trusted backend |
| `antakshari_rooms/{roomId}/participants/{uid}` | Room members | UID must equal auth UID for self-join; host-only moderation fields protected | Self-leave or host removal |
| `antakshari_rooms/{roomId}/messages/{id}` | Room members | Active participant sends as self; bounded content | Sender/host policy |
| `ludo_rooms/{roomId}` | Room members; limited public lookup only if needed for room-code joining | Host creates; only members submit valid turn transitions; validate member list, turn owner, dice/board invariants; never trust `updatedBy` alone | Host or trusted backend |
| `ludo_rooms/{roomId}/voice/{pairId}` and ICE subcollections | Only the two active room members in that signaling pair | Caller/callee identity must match the two participants; each side writes only its own candidate collection | Pair participants or trusted cleanup |
| `calls/{callId}` and candidate subcollections | Caller and callee only | Only caller creates; callee answers; state transitions and candidate ownership validated | Caller/callee under terminal-state policy |
| `follows/{id}` | Related users or public counts only | Follower UID must equal auth UID; no self-follow; immutable pair identity | Follower can unfollow self |
| `posts/{id}` | Public/discoverable posts or permitted audience | Author UID must equal auth UID; bounded text/media metadata; moderation fields protected | Author or trusted moderator |
| `transactions/{id}` | Wallet owner only | Client must not create authoritative credits/debits. Use trusted server for ledger entries | No client update/delete |
| `party_rooms/{roomId}/voice/{pairId}` and singing voice paths | Active participants in the room and pair | Validate both endpoints are current participants; each side writes only own ICE candidates | Pair participants or trusted cleanup |

## Required backend work (not safely achievable with client Rules alone)

1. Wallet ledger: move coin/rose balance changes and transaction creation to a trusted callable/server endpoint. Make debit + gift delivery atomic or idempotent.
2. Gift sending: server validates gift catalogue price, sender balance, recipient, room membership, and creates ledger + gift event together.
3. Game authority: validate Ludo turns/dice and Antakshari scores server-side if rewards or rankings depend on them.
4. Admin/moderation: custom claims or server-managed role records; never a client-editable `isAdmin` field.
5. Rate limits and abuse controls: enforce on a trusted backend; Firestore Rules cannot provide robust rate limiting.

## Exact app paths discovered in the current safe-branch client

- `users`, `public_profiles`, `friend_requests`, `friendRequests`, `friends`
- `rooms`, nested `messages`, `voice`, `callerCandidates`, `calleeCandidates`
- `party_rooms`, nested `messages`, `seatRequests`, `kickedUsers`, `activeViewers`
- `antakshari_rooms`, nested `participants`, `messages`
- `ludo_rooms`, nested `voice`, ICE candidate collections
- `calls`, `follows`, `posts`, `transactions`

## Before a deployable Ruleset can be generated

- Export the complete currently published Firestore Rules from Firebase Console (not partial screenshots).
- Confirm whether `friendRequests` is still used or is legacy-only.
- Capture exact document shapes and every write operation for all listed paths, including nested paths.
- Confirm whether any collections are intentionally public and what fields are safe to expose.
- Identify trusted admin identity and whether a server backend already exists.
- Run Firestore Rules Emulator tests for anonymous access, unrelated signed-in users, room members, non-hosts, blocked users, and malicious field changes.
- Only then prepare one consolidated Rules file, run emulator tests, and publish after review. No data deletion is required for this hardening.

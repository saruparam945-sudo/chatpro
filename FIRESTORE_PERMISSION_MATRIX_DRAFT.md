# Firestore Permission Matrix — Client-Side Evidence (Draft)

Branch: `frnd-style-chatpro-2seat`  
Source: static review of `index.html`; not a deployed security policy.

## Evidence-backed permission requirements

| Path / collection | Client-observed use | Minimum intended boundary (draft) | Open questions |
|---|---|---|---|
| `users/{uid}` | legacy discovery/location sync | Owner-only writes; public listing only for explicit discoverable opt-in and minimal fields | Is this legacy collection still required for sign-up/profile? |
| `public_profiles/{uid}` | own profile updates, discovery, online status, block list, location | Owner-controlled writes with protected fields; only opted-in public fields readable by others | Current single document mixes public profile, private block list, and coin balance |
| `friend_requests/{id}` | create pending, read pending/accepted, accept/reject | Sender creates; only receiver may accept/reject; both parties may read their request | Legacy `friendRequests` is also read |
| `friendRequests/{id}` | legacy accepted-friend lookup | Confirm whether any client still writes it; avoid broad writes | Exact writer call sites not established in this pass |
| `friends/{id}` | accepted-friend cache/list lookup | Only the two involved users should read; trusted process or validated participants should create/update | Exact writer call sites not established in this pass |
| `rooms/{roomId}/messages/{messageId}` | private/global/community/feedback and other room messages | Must be split by room type; private chat requires participants and accepted relationship; sender UID must equal auth UID | Multiple unrelated features share `rooms`; inspect each room ID/type |
| `rooms/{roomId}/voice/{pairId}/sessions/{sessionId}` | isolated room voice signaling | Only current participants in that exact room/session; validate caller/callee candidate ownership | Dynamic bridge implementation needs detailed trace |
| `party_rooms/{roomId}` | VIP room state and seats | Members may read; only host may change host-controlled fields; each user may change only their own seat/request | Current whole-array writes need field/state validation |
| `party_rooms/{roomId}/seatRequests/{requestId}` | seat requests | Request owner creates; host processes; request owner/host can read as appropriate | Confirm exact request fields |
| `party_rooms/{roomId}/kickedUsers/{uid}` | kicked-user state | Host/trusted moderator only | Confirm add/remove call sites |
| `party_rooms/{roomId}/activeViewers/{uid}` | viewer presence | Viewer may manage only own presence record | Confirm exact fields and cleanup behavior |
| `antakshari_rooms/{roomId}` | create/join/listen/update round | Members read; host/authorized game state transitions only | Client-side score/round updates must not be trusted for rewards |
| `antakshari_rooms/{roomId}/participants/{uid}` | participant state | User manages own participant record; host may moderate | Confirm field-level updates |
| `ludo_rooms/{roomId}` | online game state | Room members only; validate membership and turn ownership | Client-computed moves/scores are not trusted for prizes |
| `calls/{callId}` | caller/callee call signaling | Only caller and callee may read/update allowed call state | Confirm candidate subcollection paths |
| `calls/{callId}/callerCandidates/{id}`, `calleeCandidates/{id}` | WebRTC ICE candidates | Only corresponding call party; each side writes only its own candidates | Verify exact call ID lifecycle |
| `follows/{id}` | follower/following counts | Involved users read; follower creates/removes only own relationship | Writer call site not found in this limited pass |
| `posts/{id}` | create stories and load feeds/profile posts | Public/eligible users read only intended content; owner creates/edits/deletes own post | Expiry/moderation/report rules needed |
| `transactions/{id}` | load current user's transaction list | Owner reads; clients must not create/edit authoritative balances or ledger entries | Trusted backend needed for wallet ledger |
| `sessions` (nested) | voice bridge session documents | Restrict to exact room participants/session participants | Parent paths vary by bridge |

## High-risk design constraints
1. `public_profiles` combines public display fields with private `blockedUsers` and wallet-related data. Rules cannot safely expose only selected fields on document reads. Split private data into a separate owner-only document/collection before relying on public profile reads.
2. Coin balances and transaction ledger entries must be changed by trusted server code, not arbitrary client writes.
3. Gift delivery and coin debit should be atomic in trusted server logic.
4. Firestore overlapping `allow` expressions are additive (OR). A restrictive duplicate match does not cancel a permissive match.
5. A recursive authenticated wildcard can defeat all intended per-feature restrictions.
6. Do not infer authorization from client UI checks, labels, or hidden buttons.

## Not yet safe to generate
The currently deployed full Rules source is still incomplete (the user cannot provide the remaining screenshot at present). This matrix is a draft derived from client code only. It is not a replacement Rules file and must not be published.

## Release gate
- Obtain/export the complete currently deployed Rules text.
- Confirm all writer call sites and exact nested paths.
- Decide safe migration for public/private profile fields without breaking login/discovery.
- Implement trusted backend for wallet/gifts and any reward-bearing game state.
- Add Firebase Emulator configuration and executable tests.
- Pass negative tests for unauthenticated and unrelated users, plus positive tests for owners, friends, room members, hosts, caller/callee.
- Obtain explicit approval before any production Rules deployment.

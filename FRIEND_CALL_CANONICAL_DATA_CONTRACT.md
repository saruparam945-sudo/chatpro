# Friend Call Canonical Data Contract

Branch: `frnd-style-chatpro-2seat`  
Status: proposed design for review; not deployed. No application code, production Firestore Rules, or Firebase data changed.

## Goal

Choose one unambiguous schema for Friend Call authorization before writing executable Firestore Emulator Rules tests. This contract deliberately separates the existing client behavior from the proposed target.

## 1. Accepted friendship — canonical source

Use only:

- Collection: `friend_requests`
- Document ID: the two UIDs sorted lexicographically and joined with `_`
- Required fields: `senderUid`, `receiverUid`, `status`
- Call eligibility: document exists, `status == "accepted"`, both UIDs match the two distinct participants in either order.

Do not use `friendRequests`, `friends`, or private chat room membership as an alternate authorization source. Those may remain as legacy UI/read fallbacks temporarily, but must not grant call permission.

## 2. Block state — private owner-controlled source

Recommended canonical source:

- Collection: `users`
- Document: `users/{blockerUid}`
- Field: `blockedUsers` (list of target UIDs)
- Only the owner may read or update their own block list.
- Call creation and incoming-call acceptance must fail if either participant has blocked the other.

Reason: the screenshot notes describe `users/{uid}` as owner-readable, while the current client stores blocks in `public_profiles/{uid}.blockedUsers`. Public profile documents can be discoverable, so a private user document is the safer target. The app's block read/write helpers must be migrated consistently before enabling Rules that depend on this target. Do not copy public profile data or overwrite user documents as part of migration.

## 3. Friend Call document — canonical fields

Path: `calls/{autoId}`

Initial create fields:
- `callerUid`: authenticated caller UID
- `calleeUid`: distinct recipient UID
- `offer`: SDP offer map with `type` and `sdp`
- `status`: exactly `ringing`
- `video`: boolean
- `createdAt`: server timestamp

The current client already writes and queries `callerUid` and `calleeUid`. Do not use the screenshot's older `callerId` / `receiverId` names in the new candidate.

Allowed transitions to test:
- Callee: `ringing -> answered`, adding the first `answer`.
- Callee: `ringing -> declined`.
- Participant: `ringing/answered -> ended` (confirm desired lifecycle before broadening).
- The current client attempts `ringing -> blocked` for a blocked incoming caller. This should be denied by Rules if the block check already prevents the call from being created; do not rely on the callee client to enforce blocking.

Immutable after create: `callerUid`, `calleeUid`, `offer`, `video`, `createdAt`. Only the intended callee may add `answer`, once.

## 4. ICE candidate ownership

- `calls/{callId}/callerCandidates/{candidateId}`: caller only.
- `calls/{callId}/calleeCandidates/{candidateId}`: callee only.
- Both sides may read the opposite side's candidates only when they are a participant in the parent call.
- No cross-side writes; no unauthenticated or unrelated-user access.
- Candidate schema validation must be based on an observed real candidate payload before finalizing field allowlists.

## 5. Required client migration before enabling this contract

1. Change the block read/write helpers from `public_profiles/{uid}.blockedUsers` to `users/{uid}.blockedUsers` (or agree on another private source and update both client and Rules).
2. Ensure the user's own `users/{uid}` document exists and block-list updates preserve existing user fields.
3. Keep accepted friendship checks anchored to `friend_requests/{sortedPairId}`; legacy UI fallbacks must not bypass Rules authorization.
4. Ensure incoming-call blocked handling and status transitions match the final Rules state machine.
5. Only then implement the isolated candidate Rules and positive/negative Emulator tests.

## 6. Explicit non-goals / safety boundary

- This is not a replacement for the complete deployed Rules source.
- This is not a production Rules file and must not be pasted into Firebase Console.
- No broad wildcard permissions are included.
- Couple Chat and Watch Party are excluded; they require their own active-seat/session authorization contract.
- Do not merge or deploy this design without reviewing the full Rules file, testing all app collections, and receiving explicit approval.

## 7. Review decision needed

This contract proposes `users/{uid}.blockedUsers` as the private block source because the captured Rules describe owner-only access there. The current app instead uses `public_profiles/{uid}.blockedUsers`. This is a deliberate migration proposal, not a claim that the app has already been changed.

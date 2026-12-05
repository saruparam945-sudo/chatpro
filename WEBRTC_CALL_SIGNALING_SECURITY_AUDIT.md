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

## 6. Explicit non-actions

No production Rules were authored or deployed. No call documents, ICE candidates, or user data were changed. The app's audio behavior was not runtime-tested on Android or in Firebase Emulator.

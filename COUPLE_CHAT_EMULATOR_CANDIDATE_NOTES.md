# Couple Chat two-seat signaling candidate

Status: isolated Firebase Emulator candidate only. This file is NOT a replacement for the production Firestore Rules.

## Client contract audited
- Couple Chat uses `calls/couple_<sessionId>`.
- The document identifies `roomMode: "couple"`, `sessionId`, `callerUid`, `calleeUid`, `status: "connecting"`, `video: false`, and server `createdAt`.
- The caller adds the SDP offer; the callee adds the SDP answer and `answeredAt`.
- ICE documents are written to `callerCandidates` by caller and `calleeCandidates` by callee.
- The room seat source is `rooms/couple_chat_room/messages/seats`, with exactly two seat entries.

## Candidate restrictions
- Both participants must be present in the two seat slots.
- Caller is the lexicographically lower UID, matching the client initiator rule.
- Only the caller can create the signaling session and offer; only the callee can answer.
- Only participants can read signaling and ICE; each side can write only its own ICE collection.
- ICE fields permit nullable `sdpMid`, `sdpMLineIndex`, and `usernameFragment` to reflect browser candidate serialization.
- Candidate updates/deletes and signaling-document deletes are denied.

## Important limitations
- This tests the Couple Chat signaling contract only, not the room's seat/message/viewer rules or real WebRTC audio.
- The client session ID includes seat tokens. These candidate rules bind the session document to its ID and current two seated UIDs, but do not independently recompute the full seat-token suffix.
- The existing production Rules may contain overlapping broad matches; Firestore allow rules are ORed. A restrictive match alone cannot override a broad allow elsewhere.
- Do not deploy this file or replace the full production `firestore.rules` with it. Review the complete current production rules and obtain explicit approval before any live update.

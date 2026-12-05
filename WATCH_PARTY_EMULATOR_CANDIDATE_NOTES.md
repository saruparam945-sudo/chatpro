# Watch Party two-seat signaling candidate

Status: isolated Firebase Emulator candidate only; not a production Rules replacement.

## Audited client contract
- The shared room is `rooms/watch_party`, with a two-entry `seats` array.
- A voice session is stored at `calls/watch_<sessionId>`.
- The caller is the lexicographically lower UID, matching the client initiator selection.
- The signaling document starts with `roomMode: "watch"`, `sessionId`, `callerUid`, `calleeUid`, `status: "connecting"`, `video: false`, and server `createdAt`.
- Caller adds an SDP offer; callee adds an SDP answer and server `answeredAt`.
- ICE writes go to `callerCandidates` and `calleeCandidates`, each by its matching participant.
- Session ends with `status: "ended"` and server `endedAt`.

## Candidate restrictions
- Both UIDs must occupy the two Watch Party seat slots at read/write time.
- Only the lower-UID caller may create the session and offer; only the callee may answer.
- Only seated participants may read signaling and ICE; each side writes only its own ICE collection.
- Candidate schema permits nullable browser ICE fields.
- Signaling and candidate deletes/updates are denied.

## Limitations and production caution
- This is only the Watch Party voice signaling path. It does not secure room seat management, movie playback state, chat, ads, host controls, presence, or seat cleanup.
- It checks current seat membership but does not independently validate the seat token suffix embedded in the client's session ID.
- The existing production Rules may have overlapping broad matches; Firestore allow rules are ORed, so a narrow match cannot override a broad allow.
- Do not deploy this candidate or replace the full production `firestore.rules` with it. Review the complete production Rules and obtain explicit approval before any live update.

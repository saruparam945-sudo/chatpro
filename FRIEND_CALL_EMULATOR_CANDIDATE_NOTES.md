# Friend Call Emulator Candidate — Scope and Caveats

This is an isolated test candidate, not production Firestore Rules.

- Uses the app's observed `calls/{autoId}`, `callerUid`, `calleeUid`, `offer`, `answer`, `status`, `video`, and `createdAt` fields.
- Uses the currently observed block storage path `public_profiles/{uid}.blockedUsers`; it deliberately does not migrate the app to `users/{uid}`.
- Uses the canonical accepted-pair document proposal `friend_requests/{sortedUidPair}` with `senderUid`, `receiverUid`, and `status: accepted`.
- Caller and callee ICE writes are separated. Reads are limited to call participants.
- Candidate payload validation currently expects `candidate`, `sdpMid`, and integer `sdpMLineIndex`; verify against an actual browser-generated `RTCIceCandidate.toJSON()` payload before relying on this allowlist.
- This isolated candidate excludes Couple Chat, Watch Party, and other call modes. Do not deploy it or replace the full production Rules file.
- Existing app compatibility remains unverified: the client also checks legacy `friendRequests`, while this candidate authorizes only `friend_requests`. Existing profile Rules must permit owner block-list updates and the required rule lookups. Review the complete deployed Rules source before any rollout.
- Emulator tests validate this candidate only, not the deployed Firebase project or full application runtime.

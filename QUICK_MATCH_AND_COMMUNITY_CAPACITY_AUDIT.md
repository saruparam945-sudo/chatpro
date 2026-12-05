# Quick Match and Community Room Capacity Audit

Branch: `frnd-style-chatpro-2seat`  
File reviewed: `index.html`  
Review type: static client-code inspection only. No runtime or Firebase test was run.

## 1. Quick Match currently creates an eight-slot seat array

The `startQuickMatch()` client flow was observed to:
- query up to 60 online `public_profiles` documents;
- select a discoverable, recently seen candidate without a pending `quickMatchInvite`;
- create a `party_rooms` document with `roomType: "quick_match"`, two members, and a `seats` array containing eight positions (the first two populated and six null);
- write `quickMatchInvite` into the other user's `public_profiles/{uid}` document using a merge write;
- call `listenRoom()` and open the VIP room UI.

This means the two-person Quick Match room's initial member list has two users, but its stored seat array still has eight slots. A UI label or two-member array alone does not enforce a two-seat room.

### Risks / decisions
- Confirm whether Quick Match is intended to be a strict two-speaker room or an eight-seat legacy room with only two initial occupants.
- Inspect every Quick Match seat-rendering, seat-claiming, mic, and peer-sync call site before changing the stored array length.
- A safe two-seat change must preserve old room compatibility and must not alter the separate VIP room flow.
- The cross-user profile invite write is security-sensitive. Prefer a dedicated invite document or trusted backend; if retained, rules must restrict the sender, recipient, allowed fields, status transitions, and expiry.

## 2. Community voice rooms are a full-mesh media design

The inspected community flow currently:
- creates room documents with a configurable `maxMembers` value (the observed default is 6);
- requests local microphone and, for video rooms, camera access when entering the room;
- calls `communitySetupPeer()` for every other member;
- adds local media tracks to each peer connection;
- listens for member changes and establishes/removes peer connections as the member list changes.

This is a mesh topology in which each participant connects directly to every other participant. It is not a two-speaker-plus-listener architecture. Merely changing `maxMembers`, hiding a mic button, or labelling users as listeners does not prevent their media tracks from being published.

### Required architecture decision
- For a small room, a carefully enforced two-speaker design could keep only two publishing peers and let listeners receive media.
- For larger rooms or reliable FRND-style audience scale, plan for an SFU/media backend. A client-only mesh becomes increasingly expensive as participant count grows.
- Listener role must be enforced in the media acquisition and signaling path, not only in UI.
- Listener entry should not request microphone/camera permission unless the user explicitly promotes to speaker.
- Host/moderator promotion, demotion, mute, kick, and speaker-seat ownership need server-enforced authorization.

## 3. Safe implementation sequence

1. Confirm the intended Quick Match capacity and backward compatibility with existing room documents.
2. Trace all `quick_match` seat consumers before changing array size or room type.
3. Design explicit community roles: `host`, `speaker`, `listener`; only speakers acquire/publish media.
4. Decide whether the first release supports a small mesh cap or requires an SFU.
5. Implement authorization and signaling changes only after the complete deployed Firestore Rules are available.
6. Add two-account/two-device tests for speaker promotion, listener join, host leave, reconnect, and cleanup.
7. Keep Watch Party, Couple Chat, Friend Call, Ludo, Antakshari, ads, login, and existing Firestore data isolated from this change.

## 4. Release blockers

- Complete deployed Firestore Rules source is still unavailable in this repository branch.
- No Firebase Emulator configuration or executable Rules test suite has been confirmed.
- No real-device or two-account test was performed in this audit.
- Do not deploy Rules, migrate existing room data, or change production media behavior based on this static audit alone.

## 5. Conclusion

The current code confirms two important gaps to resolve before claiming FRND-style room parity: Quick Match still initializes an eight-slot seat array, and Community Live uses a mesh where every member publishes local media. These should be addressed as separate, scoped engineering tasks after confirming intended behavior and backend authorization.

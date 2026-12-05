# Friend Request and Private Chat Authorization Audit

Branch: `frnd-style-chatpro-2seat`  
Source: static review of current `index.html` call sites.  
Status: design/audit only. No Rules or app code changed.

## Verified client behavior

### Friend request collections
The client reads pending/accepted requests from both:
- `friend_requests/{sortedUidA_sortedUidB}`
- legacy `friendRequests/{documentId}`

New request creation uses the sorted pair ID in `friend_requests` and writes:
`senderUid`, `receiverUid`, `status: "pending"`, `updatedAt`.

The client also updates a request's status to `accepted` or `rejected`. On acceptance it separately creates/merges:
`rooms/{sortedUidA_sortedUidB}` with `members: [currentUid, otherUid]`, `roomType: "private"`, and `updatedAt`.

### Private chat
Before opening/sending, the client checks friend status and block state. It reads:
`rooms/{sortedUidA_sortedUidB}/messages`

It writes/merges the room document and adds messages containing:
`senderId`, `text`, `createdAt`.

The room write is repeated on send, so Rules must safely allow only the two participants to update permitted room metadata; a client-supplied members array must not be trusted as proof of membership.

### Important compatibility issue
The client queries both `friend_requests` and legacy `friendRequests`. Do not remove or deny legacy reads until data migration and all old records are accounted for. No writer to the legacy collection was confirmed in this limited call-site review.

## Required authorization model (candidate)

### Friend request create
- Authenticated user only.
- `senderUid == request.auth.uid`.
- `receiverUid` is a different valid UID.
- Document ID matches the canonical sorted pair (if Rules can validate the exact encoding).
- Initial status must be `pending`.
- No client-supplied acceptance timestamp/admin fields.

### Friend request update
- Only the named receiver may transition `pending -> accepted/rejected`.
- Sender cannot accept their own request.
- No unrelated user can update or delete the request.
- Prevent changing sender/receiver identity after creation.
- Existing accepted records must not be overwritten by a new pending request.

### Private room
- Exactly the two UIDs named in the canonical room ID and stored members.
- Both members must be authenticated participants.
- Creation must be tied to a valid accepted friend relationship; client UI checks are not sufficient.
- Only safe metadata fields may be updated by participants.
- Prevent replacing members, changing room type, or adding third-party members from the client.
- Message reads require membership.
- Message create requires `senderId == request.auth.uid`, bounded text, and server timestamp.
- Message update/delete should be denied unless a separately designed moderation policy requires it.

### Block relationship
Current block data is stored in `public_profiles/{uid}.blockedUsers`, and the client checks both directions before interactions. This is not sufficient as an authorization boundary. A blocked user must not bypass the UI by directly reading/writing a private room or sending a friend request. A private relationship path or trusted server check is needed. Do not make public profile reads expose the block list.

## Known architectural limitations

1. Acceptance update and private-room creation are separate client writes; they can partially succeed.
2. Block checks are client-side and can be bypassed by direct Firestore calls.
3. The same `rooms` collection hosts unrelated data (global chat, poll, reports, private chat, voice/signaling and other rooms). Rules must distinguish document IDs/types and nested paths carefully.
4. Existing duplicate/recursive Rules matches may broaden access. A narrow rule cannot cancel a permissive overlapping rule.
5. Exact deployed Rules source and all legacy data are not currently available in this branch, so no safe final Rules block can be authored from this audit alone.

## Emulator tests to add

- Unauthenticated create/read/update: DENY.
- User A creates A→B pending request: ALLOW.
- User A creates a request pretending to be B: DENY.
- User C accepts/rejects A→B: DENY.
- User A (sender) accepts own request: DENY.
- Receiver B accepts pending request: ALLOW.
- User C creates or edits A-B private room: DENY.
- A or B reads A-B room/messages: ALLOW.
- C reads A-B room/messages: DENY.
- A sends message with senderId A and bounded text: ALLOW.
- A sends message with senderId B or oversized text: DENY.
- Blocked participant cannot bypass block restrictions through direct room/request access.
- Legacy `friendRequests` read compatibility is tested with synthetic legacy records.

## Explicit non-actions

No Firestore Rules, Firebase data, friend request records, private rooms, or client code were changed. This is not a production authorization guarantee.

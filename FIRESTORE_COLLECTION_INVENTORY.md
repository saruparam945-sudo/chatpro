# Firestore Client Collection Inventory

Branch: `frnd-style-chatpro-2seat`  
Source inspected: `index.html` (client code only)  
Purpose: map collection names referenced by the client before drafting replacement Firestore Rules.

## Static collection names found
The source references these collection names in `.collection(...)` calls:

- `users`
- `public_profiles`
- `friend_requests`
- `friends`
- `rooms`
- `messages`
- `party_rooms`
- `seatRequests`
- `kickedUsers`
- `activeViewers`
- `antakshari_rooms`
- `participants`
- `ludo_rooms`
- `calls`
- `callerCandidates`
- `calleeCandidates`
- `voice`
- `follows`
- `posts`
- `transactions`
- `sessions`

Some names above are nested subcollections rather than top-level collections. The actual parent path must be taken from the surrounding function and verified before authoring Rules.

## Dynamic collection references
The client also selects collection names dynamically through variables/conditional expressions (including `col`, `parts[0]`, and caller/callee candidate selection). These require call-site review; a text search alone cannot determine every possible runtime path.

## Important cautions
- A collection-name inventory is not a permission specification.
- Do not create a broad wildcard rule to cover this list.
- Do not assume every listed name is top-level.
- Do not infer a `statuses` collection from the many documents that contain a `status` field.
- Confirm exact document fields, who creates/updates them, and which user is authorized for each operation.
- Wallet/coin balances, transaction records, gift delivery, moderation/admin actions, and host controls may require trusted server enforcement; client-side checks are not security boundaries.

## Next validation steps
1. Trace each call site to its complete document path and operation (get/list/create/update/delete).
2. Record ownership/participant/host conditions for each path.
3. Write candidate Rules only after the full currently deployed Rules source is available.
4. Run positive and negative Firestore Emulator tests for signed-out users, unrelated authenticated users, owners, participants, and hosts.
5. Keep the live Firebase Rules unchanged until the candidate passes review and the user explicitly approves publication.

## Safety status
This is an inventory note, not executable Rules or a test suite. No app source, live Rules, or Firebase data were modified.

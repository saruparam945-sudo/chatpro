# VIP Wallet Charge Flow Audit — Verified Client Code

Branch: `frnd-style-chatpro-2seat`  
File reviewed: `index.html` (current branch snapshot)  
Scope: static call-site review only. No app or database changes made.

## 1. Verified wallet storage and spend behavior

The client function `spend(amount, reason)`:
1. Requires a signed-in user.
2. Reads `public_profiles/{currentUid}` inside a Firestore transaction.
3. Converts `coinBalance` to a number (invalid/missing becomes zero).
4. Rejects when balance is below `amount`.
5. Writes the reduced `coinBalance`, `lastCoinSpendAt`, and `lastCoinSpendReason` to that same public profile document.
6. Updates local `myProfile` and visible coin labels.

**Security consequence:** this is a client-authoritative wallet debit. Firestore Rules that permit a user to update their own profile document may also permit balance manipulation unless the balance fields are specifically protected. A trusted backend must own balance changes.

## 2. Verified VIP entry ordering

The `enterVip()` flow currently performs these operations in order:
1. Ask the user to confirm a 50-Coin VIP entry.
2. Call `spend(50, "2-Seat VIP Room Entry")`.
3. Create a new `party_rooms/{newId}` document with host details, two empty seats, live status, timestamp, and game metadata.
4. Run a second transaction to put the host in seat 1.
5. Attempt to add two welcome messages (errors here are caught and logged).
6. Start room listeners, open the VIP screen, and start the wake lock.

**Failure window:** the 50 Coins are debited before the room document and host seat are successfully created. If room creation or seat assignment fails, this code does not perform a compensating refund. A user may therefore lose the entry fee without receiving a usable room.

**Required design:** a trusted server operation should validate the balance and create the room/host seat plus ledger debit as one idempotent operation. If this is not feasible immediately, a separately reviewed compensation/refund design is required; do not simply add a client-side refund write because that would create another wallet-forgery path.

## 3. Verified gift operation ordering

The `gift(name, cost)` function currently:
1. Calls `spend(cost, name + " Gift")`.
2. Adds a gift message to `party_rooms/{roomId}/messages`.
3. Reads room seats and game metadata.

**Failure window:** if the message write fails after `spend` succeeds, the debit remains but the gift event is not delivered. The message and debit are separate operations and are not atomic.

**Required design:** trusted backend validates the catalogue gift ID and server-side price, verifies balance, then atomically debits wallet and records the gift event with an idempotency key.

## 4. Transaction history is currently read-only in the inspected UI

The wallet UI queries:
`transactions.where("userUid", "==", currentUid).limit(15)`

This audit found this read call site, but did not establish a client-side transaction creation call in the inspected matches. Do not grant transaction writes to the client just because this screen reads the collection.

## 5. Signup and profile coupling

Signup creates `public_profiles/{uid}` with `coinBalance: 0`. The profile listener also displays `coinBalance` and initializes a missing profile with zero.

Migration must preserve existing balances and avoid a fallback that accidentally resets a migrated user's wallet to zero. A server-controlled migration marker and a compatibility period are required before changing the read path.

## 6. Required server-side API contract (design only)

Candidate operations:
- `createVipRoom`: authenticated UID derived from token; fixed server-side entry price; atomic debit + room + host seat + ledger; idempotency key.
- `sendGift`: authenticated sender derived from token; validated room membership; catalogue ID maps to server price; atomic debit + gift event + ledger; idempotency key.
- `getWallet`: owner-only balance read.
- `listTransactions`: owner-only, bounded and ordered history.

Never accept client-supplied `uid`, `coinBalance`, `price`, `amount`, `reason`, or host identity as authoritative. Validate all values against server-side state.

## 7. Tests required before implementation

- Insufficient balance rejects VIP room creation without creating a room or ledger debit.
- Sufficient balance creates exactly one room and one debit, even if the client retries.
- Failure at any internal step leaves no partial debit/room/ledger state.
- Non-member cannot send a gift into a private VIP room.
- Client cannot choose a lower gift price than the catalogue price.
- Gift message failure cannot leave a debit without a recorded gift event.
- Client SDK cannot directly change `coinBalance`, `lastCoinSpendAt`, or `lastCoinSpendReason`.
- Client SDK cannot create, edit, or delete authoritative transaction records.
- Existing users' balances remain unchanged through migration and rollback.

## Explicit non-actions

No change was made to `index.html`, wallet balances, Firestore documents, Rules, Cloud Functions, or production Firebase. This is a code-evidence audit, not a live test.

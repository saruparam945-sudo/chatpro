# ChatPro Profile and Wallet Data Separation Plan

Status: design only — no client code, Firestore data, or published Rules changed.  
Branch: `frnd-style-chatpro-2seat`

## Why this migration is required

The current client uses `public_profiles/{uid}` for a mixture of:
- Public display data: name, username, city/state, language, photo URL, bio.
- Discovery/presence data: discoverable, online, lastSeen, nearby-area fields.
- Private relationship data: blockedUsers.
- Wallet state: coinBalance.

Firestore document reads return the whole document. Rules cannot hide selected fields from a reader. A public profile read therefore must not contain private block-list or wallet data.

## Target document ownership

### 1. `public_profiles/{uid}` — public/opt-in profile
Candidate fields:
- `uid`
- `name`, `username`, `bio`
- `photoURL`
- `city`, `state`, `language` (only if the user chooses to publish them)
- `discoverable`
- `locationVisible` and coarse nearby-area fields only when explicitly opted in
- `online`, `lastSeen` only if product privacy settings permit them

No wallet balance, block list, private contact data, admin flags, or moderation state.

### 2. `private_profiles/{uid}` — owner-only settings
Candidate fields:
- `blockedUsers`
- private notification/privacy preferences
- other account settings that should not be discoverable

Only the authenticated owner should read or change permitted settings. A user must not read another user's private profile to check whether they are blocked; blocking decisions should be enforced by server-side relationship checks/Rules on the actual chat or interaction path.

### 3. `wallets/{uid}` — trusted wallet state
Candidate fields:
- `coinBalance`
- server-maintained timestamps/version metadata

Client: read own balance only.  
Client: no create/update/delete of balance or ledger records.  
Trusted backend: validates and atomically updates balance with transaction/gift records.

### 4. `transactions/{transactionId}` — immutable ledger
Each record should identify its owner and server-validated reason/amount. The client may read only its own records and must not create, edit, or delete authoritative entries.

## Safe migration sequence

1. **Freeze schema design:** confirm every field and every writer in the active `index.html`; do not assume fields listed above are exhaustive.
2. **Add new paths without deleting old data:** create the new private-profile and wallet paths through a trusted migration process. Do not clear or overwrite existing `public_profiles` documents.
3. **Backfill in a dry run:** produce counts and sample field mappings using synthetic/test data first. For real users, preserve unknown fields and report conflicts rather than guessing.
4. **Dual-read compatibility period:** client reads the new private/wallet documents first, with a temporary legacy fallback only while migration status is explicitly tracked. Do not expose legacy private fields to public readers during this phase.
5. **Move writes to trusted ownership:** block-list changes go only to the owner's private document; balance/ledger changes go through trusted backend endpoints/functions with authentication and validation.
6. **Verify parity:** compare old/new values for each migrated account without logging sensitive field contents.
7. **Rules emulator tests:** prove other users cannot read private profiles or wallets, owners cannot change wallet balances, and unrelated users cannot access transaction records.
8. **Switch reads:** only after migration coverage and emulator tests pass, remove legacy reads/writes from the client in a separate targeted change.
9. **Retire legacy fields later:** only after a monitored compatibility period and an approved backup/rollback plan. Never delete the old fields as part of the initial migration.

## Required backend safeguards

- Verify Firebase Authentication identity on every request.
- Derive the acting UID from the verified token; never trust a client-supplied owner UID.
- Validate gift catalogue IDs and server-side prices; ignore client-supplied prices.
- Check available balance and apply debit + gift event + ledger entry atomically.
- Add idempotency keys to prevent duplicate charges on retries.
- Keep wallet balance and ledger writes unavailable to client SDK writes.
- Log transaction IDs and outcomes without exposing private profile data.

## Compatibility and regression checks

Before any cutover, verify:
- Signup/login and existing accounts remain usable.
- Public profile cards, discovery, nearby opt-in, and profile editing still work.
- Block and unblock behavior remains effective in both directions.
- Private chat and friend requests still work.
- Wallet displays existing balances without resetting them.
- Gifts cannot be delivered without a matching successful debit.
- No existing Firestore document is deleted or replaced wholesale.

## Explicit non-actions

This document does not:
- create `private_profiles`, `wallets`, or backend functions;
- alter `index.html` or Firestore Rules;
- migrate or delete production user data;
- deploy anything to Firebase.

Implementation must wait for the complete deployed Rules source, exact active schemas, a migration/rollback plan, and explicit review approval.

# Profile, Stories, Follows and Transaction Read Security Audit

Branch: `frnd-style-chatpro-2seat`  
Scope: static review of the current `index.html` client code only. This is an audit note, not a Firebase Rules implementation.

## Evidence observed

- Profile statistics query `follows` twice: by `followingUid == me.uid` and `followerUid == me.uid` (`refreshProfileStats`).
- Profile story grid queries `posts` by `userUid == me.uid`, limited to 30.
- Story publishing creates a `posts` document containing `userUid`, display `name`, `text`, compressed `mediaURL`, `type: "story"`, `story: true`, and server timestamp.
- Community story feed reads up to 100 `posts` documents and filters story records on the client. Therefore client-side filtering is not privacy enforcement.
- Wallet transaction history queries `transactions` by `userUid == me.uid`, limited to 15.
- Voice bridge signaling uses nested `sessions` documents under `rooms/{roomId}/voice/{pairId}/sessions/{sessionId}`; each session also has caller/callee candidate subcollections (see voice bridge setup).
- Quick Match reads online `public_profiles` and creates a room plus a `quickMatchInvite` field on another user's public profile. This cross-user write is a sensitive workflow and must be authorized deliberately.

## Security requirements for a future Rules design

1. **Follows:** A follow record must bind the authenticated UID to the follower field. Users must not create records pretending to be another follower. Prevent self-follow and duplicate relationship records; allow only the relationship owner to remove their own follow, unless a trusted moderation/admin path is used. Decide whether follower/following lists are public, friends-only, or private before allowing reads.
2. **Stories/posts:** Require authenticated creation with `userUid == request.auth.uid`; validate allowed fields, type, text length, media URL/size constraints, and server timestamp. Prevent users from editing/deleting another user's post. If stories are intended to be visible only to friends, enforce that in Rules or a trusted backend—not by filtering after a broad collection read.
3. **Public profile:** Keep only intentionally public fields in `public_profiles`. Do not store private email, phone, private chat data, wallet details, or sensitive moderation data in a publicly readable document. Validate allowed fields on updates. A user's own profile update must not permit arbitrary changes to protected fields such as coin balance, VIP status, gifts, or Quick Match state.
4. **Quick Match:** The client currently writes an invite into the candidate's profile. Prefer a dedicated invite document or trusted backend. If retaining this design, Rules must validate the sender, candidate, allowed invite fields, status transitions, and expiry; the candidate alone should accept/reject. Do not let a caller overwrite unrelated profile fields.
5. **Transactions:** Read only records whose `userUid` matches the authenticated user (plus a separately trusted admin role). Clients must never create arbitrary wallet credit/debit transaction records or change existing transaction history. Wallet balances and ledger entries should be changed by a trusted server transaction.
6. **Voice sessions:** Access to a signaling session and its ICE candidate subcollections should be limited to the two active participants represented by the parent room's current pair/session. Each side should write only its own candidate collection; validate participant UIDs and session identity. Remove stale session data through a controlled cleanup path.
7. **No wildcard bypass:** Any broad authenticated wildcard match can OR permissions together and defeat these narrower checks. The final complete Rules file must be reviewed as a whole before relying on any collection-specific rule.

## Gaps and limitations

- The current client excerpt shows follow-stat reads but no direct `follows` create/delete call. The follow mutation flow may be elsewhere, dynamically named, or not implemented in this file; do not infer its write schema.
- No direct `transactions` write was found in the inspected static collection-call search. The wallet audit must trace every balance/ledger mutation before final rules are designed.
- `posts` is used for stories in the observed flow, but the collection may contain other post types. Do not assume every post is a story.
- The complete live Firestore Rules text is not present in this repository branch. Existing screenshot evidence previously showed a broad authenticated wildcard and duplicate broad matches, but this note does not claim to be a complete Rules audit.
- No Firebase Emulator test or live Firebase test was run for this document.

## Safe next steps

1. Trace all dynamic collection references and every write to `public_profiles`, `follows`, `posts`, `transactions`, and voice-session paths.
2. Obtain the complete current Rules text through a safe export/read-only review.
3. Build emulator tests for owner isolation, cross-user spoofing, public story reads, transaction tampering, Quick Match invite forgery, and voice-session access.
4. Only after the complete Rules and test suite are reviewed should a separate, explicitly approved Rules change be prepared. Do not deploy directly from this audit.

# Firestore Emulator Readiness Check

Audit branch: `frnd-style-chatpro-2seat`

## Repository inspection result

Checked the branch root and `.github/workflows`:
- `firestore.rules`: not present
- `firebase.json`: not present
- `.firebaserc`: not present
- `package.json`: not present
- Existing workflow: `.github/workflows/update-movies.yml` only

No Firestore Emulator configuration or executable Rules test harness is currently available
in this branch. The existing workflow is for movie updates; it is not a Firestore security
test workflow.

## Why candidate Rules cannot safely be written yet

The app's live permission contract must be based on the exact Rules currently published
in Firebase Console and all active client read/write paths. The screenshots and snippets
previously supplied do not provide one complete, ordered Rules source. They also show
overlapping match blocks and a broad wildcard permission, so attempting to patch only
selected lines would leave the effective permission calculation uncertain.

The app's `public_profiles/{uid}` document currently mixes public profile fields with
block-list, presence, and wallet fields. A public read of a Firestore document returns
all its fields; Firestore Rules cannot redact selected fields. A safe replacement therefore
needs a deliberate data-access design, not just a copied set of `allow` statements.

## Required source artifact

Obtain the complete currently published Firestore Rules text from Firebase Console:
1. Open Firebase Console and select project `chatpro-ad693`.
2. Open Firestore Database → Rules.
3. Copy the entire Rules editor contents from the first line through the final closing brace.
4. Save it locally as a text file named `firestore.rules` or paste the complete text into
   the ChatPro security review conversation.

Do not include service-account JSON, private keys, passwords, API tokens, or other secrets.
Firestore Rules source itself should not contain credentials.

## Next implementation gate

Once the complete Rules source is available:
1. Reconcile every `match` block, including duplicate matches and recursive wildcards.
2. Compare effective permissions against the verified client operations in
   `FIRESTORE_WRITE_AUDIT.md` and `SECURITY_RULES_PLAN.md`.
3. Prepare a candidate `firestore.rules` on this branch only.
4. Add `firebase.json`, `.firebaserc` only if appropriate, and pinned test dependencies.
5. Add executable allow/deny tests using the Firestore Rules Unit Testing library.
6. Run the Firestore Emulator tests and report exact pass/fail results.
7. Keep production Rules unchanged until review and regression testing are complete.

## Safety boundary

This readiness check does not change the live app, Firebase Console Rules, Firestore data,
or the existing movie workflow. It does not claim that emulator tests have run.

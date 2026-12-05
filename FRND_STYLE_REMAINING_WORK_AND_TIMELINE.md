# ChatPro Remaining Work: Security and FRND-Style Readiness Plan

Branch: `frnd-style-chatpro-2seat`  
Purpose: consolidate remaining work after the static audits. This is a plan/status artifact, not a claim that the app is production-ready.

## Current position

The branch contains the earlier targeted UI/client fixes and audit documents for Firestore permissions, writes, wallet/VIP, friend requests/private chat, WebRTC signaling, global chat/poll/feedback/Shayari, and profiles/stories/follows. These are useful preparation, but audit documents do not secure a live Firebase project.

No live Firebase Rules have been deployed. The complete current Rules source is still missing from the repository and the earlier screenshots did not include every line. A broad authenticated wildcard and duplicate permissive matches were visible in screenshot evidence; until the full Rules file is reviewed, collection-level restrictions cannot be treated as effective.

The branch has not had a full Android-device, real Firebase, two-device WebRTC, payment/wallet, or adversarial security test. Do not describe it as fully tested or production-ready.

## Remaining work, in priority order

### P0 — Obtain and secure the backend
- Retrieve the complete current Firestore Rules from the Firebase Console/export and review every match block, helper function, duplicate match, and wildcard.
- Map all actual client reads/writes and dynamic paths to the Rules, including users/public profiles, friend requests/friends, private/global chat, community rooms, voice sessions/candidates, Watch Party/VIP, Antakshari, Ludo, posts/stories, follows, calls, reports, wallet, and transactions.
- Replace permissive access with least-privilege rules only after compatibility review; do not deploy until emulator tests pass.
- Move coin balance, wallet ledger, gifts, VIP charges, and other reward-affecting operations to trusted server-side transactions. Client-only balance checks are not security controls.
- Decide and document public-vs-friends-only visibility for profile fields, posts, and stories.

### P1 — Build executable security tests
- Set up Firebase Emulator configuration and rules test dependencies in an isolated test environment.
- Test unauthenticated access, cross-user reads/writes, UID spoofing, host-only actions, seat ownership, friend-only chat, blocked users, message validation, poll duplicate voting, reports, wallet tampering, and ICE candidate ownership.
- Run regression tests for login and existing room flows before considering any release.

### P2 — Verify the real-time product on devices
- Test two separate Android devices/accounts for Friend Call, Couple Chat, Watch Party, VIP rooms, community voice, and room leave/rejoin.
- Verify no self-audio, echo, stuck microphone, Android in-call audio routing, stale seats, stale signaling sessions, and cleanup after app background/close.
- Test poor network, reconnects, permissions denied, and one participant losing connection.
- Verify that the current community room mesh architecture is appropriate for its intended audience size. A true speaker-seat plus listener-audience architecture may require an SFU/backend media service; a UI seat limit alone does not implement that architecture.

### P3 — FRND-style product completeness
- Confirm requirements and finish profile discovery, follow/friend relationships, private/group chat, notifications, moderation/report review, and privacy/block controls.
- Complete two-speaker live rooms with listener mode, radio/audio rooms, singing stage, gifts, wallet/VIP, and games with trusted server-side reward handling.
- Add admin/moderator workflows and abuse reporting, rate limits, content controls, and operational monitoring.
- Improve onboarding, empty/loading/error states, accessibility, app performance, and release/update flow.

## Practical time estimate

These are planning estimates, not guarantees, assuming one developer working consistently and that the Firebase project and required services are accessible:

- Complete Rules recovery, review, emulator setup, and first security pass: about 3–7 focused days.
- Critical wallet/server-side trust changes and security/regression tests: about 4–10 focused days, depending on backend availability.
- Two-device audio/room QA and fixes: about 3–7 focused days.
- FRND-style product polish and missing backend/admin workflows: about 2–6+ weeks.

A stable, limited-scope ChatPro release may be achievable in roughly 2–4 weeks of focused work if the existing features are mostly sound and backend access is ready. A genuinely FRND-scale, production-grade experience—with comparable reliability, moderation, scalability, operations, and complete feature parity—is a multi-month project, not something that can responsibly be promised in a few hours or days.

## Release gate

Do not call the project complete until:
1. Full current Rules have been reviewed and tested in the Emulator.
2. Wallet/gift/reward writes are trusted-server controlled.
3. Critical flows pass two-account/two-device tests.
4. Existing login, chat, calls, Watch Party, Couple Chat, VIP, Ludo, and ads pass regression checks.
5. A release candidate is reviewed before any production deployment.

## Safety of current work

Keep all preparation on `frnd-style-chatpro-2seat`. Preserve the existing database and working features. Do not edit or deploy live Rules, change production data, merge the PR, or publish a release without explicit approval and a reviewed test report.

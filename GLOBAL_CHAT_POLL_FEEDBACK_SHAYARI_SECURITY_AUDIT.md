# Global Chat, Poll, Feedback, and Shayari Security Audit

Branch: `frnd-style-chatpro-2seat`  
Review: static call-site review of current `index.html`  
Status: documentation only. No client code, Firestore Rules, or Firebase data changed.

## 1. Global Chat

Path: `rooms/global_chat/messages/{messageId}`

Client reads the latest 30 messages and creates messages with:
- `senderId`
- `senderName`
- `text` (client checks max 300 characters)
- `createdAt`

Required authorization:
- Only authenticated users may read/send.
- Create requires `senderId == request.auth.uid`.
- Limit text length and validate type.
- Do not trust client-supplied `senderName`; derive it from a profile or accept it only as display metadata.
- Deny edits/deletes by ordinary users unless moderation is separately implemented.
- Apply abuse controls/rate limits through a trusted backend if spam prevention is required.

## 2. Daily Poll

Path: `rooms/daily_poll/messages/{uid_date}`

Client uses a document ID formed as `me.uid + "_" + YYYY-MM-DD` and writes:
- `uid`
- `option` (UI options: `song`, `movie`, `chat`)
- `date`
- `createdAt`

Required authorization:
- Create requires document ID to match authenticated UID and the allowed date format.
- `uid == request.auth.uid`.
- `option` must be exactly one of `song`, `movie`, `chat`.
- Prevent a user from changing an existing vote (the UI disables buttons, but that is not security).
- Validate server time/date rather than trusting a client clock if one-vote-per-calendar-day is a meaningful product rule.
- Read access may be public to authenticated members if aggregate poll results are intended to be visible; avoid exposing unrelated room data.

## 3. Feedback and User Reports

Path: `rooms/app_feedback/messages/{messageId}`

Client creates suggestions and reports with:
- `message`
- `name`
- `email`
- `uid`
- `createdAt`

User reports include reported UID and a reason embedded in the message text. The admin UI reads all feedback and deletes selected documents. The client checks `isFeedbackAdmin()`, but that check is not sufficient authorization.

Required authorization:
- Authenticated users may create feedback only with `uid == request.auth.uid`.
- Bound message length; validate required fields and server timestamp.
- Ordinary users must not read the full feedback collection, update reports, or delete records.
- Admin read/delete must be enforced by trusted custom claims or another server-controlled admin identity, never by a client-editable profile field.
- Preserve a report's author and reported UID as structured fields in a future schema; parsing them from free-form text is fragile.
- Do not expose reporter email to other ordinary users.

## 4. Shayari Mehfil

Path: `rooms/shayari_mehfil` and `rooms/shayari_mehfil/messages/{messageId}`

Client opens/merges the room document with `roomType: "shayari_mehfil"`, `status: "live"`, and `updatedAt`; it reads recent messages. A further targeted source inspection is needed to confirm every message writer and exact message fields before final field-level Rules are designed.

Required authorization:
- Authenticated users may read the live public room and its messages if that is the intended product behavior.
- Room metadata transitions should be restricted; any member must not be able to arbitrarily change room status or ownership.
- Message create requires authenticated sender identity, bounded text, allowed optional gift fields, and server timestamp.
- Deny client edits/deletes unless explicitly required.
- Gift/coin writes must be tied to the trusted wallet service and not trusted merely because a message has a gift flag.

## 5. Profile follows

Path: `follows`

Current static search confirms reads filtered by `followingUid == me.uid` and `followerUid == me.uid` to display follower/following counts. No create/delete call site was found in this limited search.

Do not assume the feature is active or define write permissions without locating any older/alternate writer. If follow writes are added, require the authenticated UID as `followerUid`, reject self-follow, and prevent arbitrary changes to another user's follow edge.

## 6. Emulator tests

- Unauthenticated Global Chat read/create: DENY.
- Authenticated user creates own message with <=300 chars: ALLOW.
- User spoofs another sender UID or sends oversized/non-string text: DENY.
- Ordinary user edits/deletes another message: DENY.
- Poll user creates own valid vote for today: ALLOW.
- Poll user creates vote for another UID, invalid option, or malformed date: DENY.
- Poll user attempts to overwrite a vote: DENY.
- Ordinary user reads poll aggregate results only if intended: ALLOW.
- Feedback author creates own bounded suggestion/report: ALLOW.
- User spoofs feedback UID: DENY.
- Ordinary user reads or deletes feedback: DENY.
- Admin custom-claim user reads/deletes feedback: ALLOW.
- User sets a client-side admin flag but has no trusted claim: DENY.
- Shayari member sends valid bounded message: ALLOW.
- Non-member or unauthenticated sender: DENY.
- Ordinary member changes room status/host metadata: DENY.
- Follow edge creation (if enabled) requires caller UID as follower and forbids self-follow.

## 7. Cross-cutting risk

The app stores several unrelated features under `rooms/{roomId}` with nested `messages`. Rules must distinguish `global_chat`, `daily_poll`, `app_feedback`, `shayari_mehfil`, and private chat by exact path and document purpose. A broad recursive authenticated-user rule can override the intended restrictions because overlapping Firestore allow rules are OR-combined.

The deployed Firestore Rules source is not present in the repository branch and prior screenshots are incomplete. Therefore this audit is not a complete production permission assessment and cannot safely produce a final replacement Rules file.

## 8. Explicit non-actions

No Firestore Rules were changed or deployed. No messages, votes, reports, stories, or room documents were modified. No Firebase Emulator or production runtime tests were run.

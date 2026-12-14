# Publishing the security rules

Merging does not change the live database or storage. The rules take effect only when published.

Changed in `firestore.rules` and `storage.rules`:
- `analytics-daily`: a signed-in client can only write today's date (and a day either side), only raise counters, and add at most 1000 to `views` and `icon-copies` per write. Past days and resets are admin-only.
- `community-submissions`: the `uid_` id prefix is only writable by the account it names.
- `community-media`: SVG uploads are refused (png, jpeg, webp, gif, avif, bmp and video only).

Publish after merge, from the repo root, signed in to the right project:
`firebase deploy --only firestore:rules,storage`
(or paste both files into the Firebase console, Firestore Rules and Storage Rules, and press Publish).

Not in this change: the community queue limits (`docs/design/queue-limits-rules.patch`) need the client switch in `src/utils/communityLimits.js`, so they go live through `npm run apply:gated`.

Before publishing: copy the current rules from the console (Firestore Rules and Storage Rules) into a file, so you can roll back.

Known limits after publishing:
- Per-route and per-tool counters (`view__*`, `tool__*`, `icon__*`) can still be inflated on today's document. The real fix is a server-side writer.
- SVG files already in the bucket stay readable; the rule only blocks new uploads.

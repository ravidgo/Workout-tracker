# SET
Original Hebrew RTL workout tracker. Four templates, local IndexedDB, JSON backup, offline PWA. No personal weights or historical results are shipped. Enable GitHub Pages from main / root, then add to Home Screen in Safari. iOS may suspend JavaScript while locked; the timer uses wall-clock elapsed time and updates on return. Persistent storage is browser-controlled; export backups regularly.

Workout overview provides direct navigation and completed-set counts. Historical seed JSON with null dates merges into current history. CSV export can be imported into Google Sheets.

Version 1.4 improves import diagnostics and avoids stale navigation caches.

Version 1.5 automatically completes a set and resets rest on each valid rep edit; clear the input to undo. Improved mobile alignment.

Version 1.6: optional automatic Google Sheets backup with verified acknowledgement and conflict protection. See [setup guide](GOOGLE-SHEETS.md).

Version 1.7: dedicated app-created spreadsheet with drive.file-only manifest, hashed server-side credential, rotation/revocation, literal cell writes and CSP. Requires a new standalone Apps Script setup. See GOOGLE-SHEETS.md.

Version 1.8: visible connection progress and diagnostics; UUID fallback for older browsers.

Version 1.9 accepts deployment IDs and normalizes copied Google deployment URLs to the exact allowed Google origin.

Version 2.0: optional setup fragment #setup=DEPLOYMENT_ID pre-fills a validated Google endpoint without persisting any specific deployment in the public repository.

Version 2.1: previous reps are the latest actual value per set at the same exercise and weight, skipping missing entries and ordering dated history chronologically; undated historical seed entries precede dated workouts.

Version 2.2: previous reps come from one most recent workout with actual reps for the same exercise and weight. Missing sets remain blank; no mixing across workouts.

Version 2.3: exercise-level sequence record at the same weight and number of fully completed sets, ranked by total reps; live new record indicator; ties are not new records.

Version 2.4: visual refresh with a refined dark/lime identity, clearer workout progress, exercise cards and rest controls. No changes to data, record calculations, or cloud protocol.

Version 2.5: restores the 2.3 interface, retaining only the borderless exercise overview. Workout logic and cloud connection unchanged.

Optional visual previews: ?theme=minimal, ?theme=performance, ?theme=soft. Default design remains v2.5. All previews share the same local workout data and cloud connection; no separate installations needed. The URL controls the preview only.

Version 2.6: locally hosted OFL-licensed Heebo (Hebrew) and Inter (Latin and numerals), cached for offline use. Original layout, design previews, and application logic unchanged.

Version 2.7: restores native system typography; adds opt-in Studio, Instrument and Signal previews. Default layout remains the original borderless-overview design. No workout or cloud logic changed.

Version 2.8: Studio is the default design. The opening workout exercise overview uses whitespace instead of divider lines. Alternative preview links remain available; workout logic and cloud backup unchanged.

Version 2.9: Studio open set layout with pill-shaped plus/minus controls, small completion indicator and a single separator between exercises. Workout logic unchanged.

Version 3.0: optional rest Web Push integration, private Cloudflare Worker source and deployment instructions in PUSH.md. Requires deployment before use.

Version 3.1: authenticated push delivery diagnostics (scheduling versus Apple acceptance, rejection, encryption or network error); omit explicit Content-Length when sending via Workers fetch.

Version 3.2: native Web Crypto RFC 8291 encryption and ES256 VAPID signing instead of Node web-push; explicit key-pair validation and non-secret error codes. Existing credentials unchanged.

Version 3.3: rest push credentials can be updated while subscribed; local unsubscribe is not blocked by expired server credentials. Validates public key presence and detects rotated subscription keys. No changes to workouts or Google backup.

Version 3.4: removes concurrency lock across crypto and network I/O, uses sequence-checked storage transactions, separates encryption from transmission status, detects interrupted work and avoids overwriting newer timers.

Version 3.5: classified, non-secret outbound transport diagnostics and 15-second request timeout. No change to credentials.

Version 3.6: inspect Apple redirects manually; follow only HTTPS same-origin 307/308 redirects, with a bounded hop count. Report other redirects without disclosing endpoint or credentials.

Version 3.7: notification title simplified; lime SET branding with PNG manifest and Apple touch icons. iOS may retain installed app icon until refreshed by the OS. Push backend unchanged.

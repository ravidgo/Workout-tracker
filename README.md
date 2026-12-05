# SET Workout Tracker
Mobile-first PWA. No accounts, analytics, server database, or external dependencies. Workout data lives in IndexedDB on your device. Export JSON to Files/iCloud periodically; browser storage can be cleared and is not automatically synced.

## Deploy
Repository Settings → Pages → Deploy from a branch → main → /(root) → Save. Open the published URL in Safari and select Share → Add to Home Screen.

## Use
Manage → select or add a plan → add exercises and starting weights. Workout → choose plan → log sets. The timer resets on every logged set. Previous reps are shown for the matching weight, and the last recorded weight is used next session. Finish workout to add it to history. Multiple weights per exercise are supported. Tap a logged set to edit reps or remove it.

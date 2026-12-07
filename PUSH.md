# SET — private rest notifications

The GitHub Pages app supports Web Push but requires a privately deployed Cloudflare Worker. No workout history, exercise name, weights, reps, or Google credentials are transmitted. The worker receives a device ID, sequence, timestamp and Apple push subscription. Keep your setup token and VAPID private key secret. The app stores its setup token on your device, outside workout backups.

## One-time deployment (computer with Node.js installed)

1. Create a Cloudflare account (Workers Free, no paid plan required for typical personal usage; check limits).
2. Clone/download this repository, open a terminal in `push-worker`.
3. Run `npm install`, then `npx wrangler login`.
4. Generate the VAPID keypair: `npx web-push generate-vapid-keys`. Keep both values, especially the private key.
5. Generate a separate setup token: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
6. Run `npx wrangler deploy` to create the Worker. Then run each command, pasting the corresponding value at the prompt:
   - `npx wrangler secret put VAPID_PUBLIC_KEY`
   - `npx wrangler secret put VAPID_PRIVATE_KEY`
   - `npx wrangler secret put SET_TOKEN`
7. In SET installed on your iPhone Home Screen, open the Rest notifications panel. Tap Configure server and enter the Worker HTTPS URL and the separate setup token. Tap Check and save, then Enable notifications and grant iOS permission.
8. Choose 2:30 or another delay. Use the 10-second test and lock your phone. A new test replaces any currently scheduled rest notification.

The server schedules one alarm per installation, replaces it on subsequent resets and cancels it on workout finish. A push already accepted by Apple's push service cannot be recalled. Focus settings, network problems, browser suspension before the scheduling request reaches the worker, and push service delays can affect delivery. The 10-second test is not a guarantee of exact timing. Do not rely on this for safety-critical timing. Only Apple push endpoints are accepted. The worker must be deployed and tested before notifications work.

To disable, use the app's disable button while online. Revoke the Worker secrets/delete the Worker if no longer needed. No actual server deployment or iPhone test was performed by the implementation author.

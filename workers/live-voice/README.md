# Shaheen live voice Worker

This Worker is the persistent WebSocket bridge for the general Shaheen workspace and the existing perfumer voice mode. It keeps the Gemini API key on the server; the browser never receives it.

## Deploy

1. Add GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and `GEMINI_API_KEY`. The Cloudflare token needs permission to edit Workers Scripts for this account.
2. Set `CLOUDFLARE_ACCOUNT_ID` as a repository variable if Wrangler cannot infer the account.
3. Deploy and set the provider key as a Worker secret:

```sh
npx wrangler@4.172.1 secret put GEMINI_API_KEY --config workers/live-voice/wrangler.jsonc
npx wrangler@4.172.1 deploy --config workers/live-voice/wrangler.jsonc
```

4. Set `VITE_LIVE_VOICE_URL` in both the GitHub Pages and Vercel frontend build environments to the deployed `https://sham-live-voice.<account-subdomain>.workers.dev` URL.

## Endpoints

- `GET /health`: deployment health probe.
- `wss://<worker-host>/ws/live?lang=ar&voice=Charon&mode=workspace`: browser live session.

The Worker rejects unlisted browser origins. Update `ALLOWED_ORIGINS` for any additional production hostname. It accepts the existing browser message envelope and translates it to the Gemini Live API protocol. The Gemini key is only read from the Worker secret.

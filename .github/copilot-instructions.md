## Quick orientation

Year in Motion: a free "Year in Sport" recap for Strava athletes. One Vercel project rooted at `client/`:

- `client/src/`: React + Vite + Tailwind app (`@` alias → `client/src`).
- `client/api/`: Vercel serverless functions (Web `Request`/`Response` signature). `_lib/strava.js` holds the shared helpers.
- `client/tests/`: `node --test` unit tests (`npm test`), with Strava mocked via `globalThis.fetch`.

## Privacy contract (do not break)

- **No persistence anywhere.** No database, KV, file writes, `localStorage`/`sessionStorage`/IndexedDB, or analytics that capture athlete data.
- The Strava **refresh token is never kept**. The access token lives only in the short-lived HttpOnly `yim_session` cookie.
- `/api/activities` fetches the year's activities, then **always** calls `/oauth/deauthorize` and clears the cookie (including on errors).
- Only fields in `trimActivity()` reach the browser. Add fields there deliberately.
- Never log tokens, athlete details or activity payloads.
- No AI/LLM processing of Strava data (Strava API Policy). Personas and archetypes are rule-based.
- Never use "Strava" in the app name, logo or icon (Strava brand guidelines).

## Flow

1. `/api/login` → Strava consent (`read,activity:read_all`, CSRF `state` cookie).
2. `/api/callback` → exchange code, set `yim_session`, redirect to `/year`.
3. `/year` → `POST /api/activities` once; data kept in React state only.
4. "Forget me" → `POST /api/forget` (no-op if already revoked) → `/forgotten`.

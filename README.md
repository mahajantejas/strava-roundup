# Year in Motion

A free "Year in Sport" recap for Strava athletes without a subscription. Log in with Strava, flip through your 2026, share the slides, and you're forgotten.

**Nothing is stored.** No accounts, no database. The app reads your activities once, revokes its Strava access straight away, and the data only ever lives in your browser tab.

> Year in Motion is an independent project. It isn't made by or affiliated with Strava.

## How it works

```
/api/login       → Strava consent screen (scope: read, activity:read_all)
/api/callback    → exchanges the code; access token goes into a 10-minute HttpOnly cookie,
                   the refresh token is thrown away
/api/activities  → fetches this year's activities, then revokes access and clears the cookie
/year            → the recap, built in the browser from data held in memory only
/api/forget      → revokes any leftover session (normally already revoked)
```

## Develop

Everything lives in `client/` (Vite + React + Vercel functions in `client/api`).

```bash
cd client
npm install
npm test                 # unit tests for the API functions and stats engine
npx vercel link          # once: link to the Vercel project
npx vercel env pull      # pulls STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET into .env.local
npx vercel dev           # app + /api on http://localhost:3000
```

In your [Strava API settings](https://www.strava.com/settings/api), set **Authorization Callback Domain** to your Vercel domain (e.g. `year-in-motion.vercel.app`). Strava also accepts `localhost` for local development.

## Deploy (Vercel)

1. Import the repo in Vercel and set **Root Directory** to `client`. The framework preset is Vite.
2. Add the environment variables `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET`.
3. Deploy, then set the Strava callback domain to the deployment's domain.

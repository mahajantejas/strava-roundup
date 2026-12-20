import { randomBytes } from "node:crypto";
import {
  SCOPE,
  STATE_COOKIE,
  STRAVA_BASE,
  credentials,
  originOf,
  redirect,
  setCookie,
} from "./_lib/strava.js";

// GET /api/login → Strava consent screen.
export function GET(request) {
  const { clientId } = credentials();
  const state = randomBytes(16).toString("hex");

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: `${originOf(request)}/api/callback`,
    approval_prompt: "auto",
    scope: SCOPE,
    state,
  });

  return redirect(`${STRAVA_BASE}/oauth/authorize?${params}`, [
    setCookie(STATE_COOKIE, state, 600),
  ]);
}

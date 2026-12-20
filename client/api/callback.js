import {
  SESSION_MAX_AGE,
  STATE_COOKIE,
  STRAVA_BASE,
  TOKEN_COOKIE,
  clearCookie,
  credentials,
  deauthorize,
  encodeSession,
  logStravaFailure,
  parseCookies,
  redirect,
  setCookie,
} from "./_lib/strava.js";

// GET /api/callback?code=…&scope=…&state=… (Strava redirects here)
//
// Exchanges the code for an access token and parks it in a short-lived
// HttpOnly cookie. The refresh token is dropped on the floor on purpose.
export async function GET(request) {
  const url = new URL(request.url);
  const fail = (reason) =>
    redirect(`/?error=${reason}`, [clearCookie(STATE_COOKIE), clearCookie(TOKEN_COOKIE)]);

  if (url.searchParams.get("error")) return fail("denied");

  const cookies = parseCookies(request.headers.get("cookie"));
  const state = url.searchParams.get("state");
  if (!state || state !== cookies[STATE_COOKIE]) return fail("state");

  const code = url.searchParams.get("code");
  if (!code) return fail("denied");

  const { clientId, clientSecret } = credentials();
  let token;
  try {
    const res = await fetch(`${STRAVA_BASE}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
      }),
    });
    if (res.status === 429) return fail("busy");
    if (!res.ok) {
      await logStravaFailure("oauth/token", res);
      return fail("exchange");
    }
    token = await res.json();
  } catch (err) {
    console.error(`[callback] token exchange failed: ${err?.name}: ${err?.message}`);
    return fail("exchange");
  }

  // The athlete can untick "View data about your activities" on the consent
  // screen. Without it there is nothing to show, so give the access back.
  const granted = (url.searchParams.get("scope") || "").split(",");
  if (!granted.includes("activity:read_all") && !granted.includes("activity:read")) {
    await deauthorize(token.access_token);
    return fail("scope");
  }

  const session = encodeSession({
    token: token.access_token,
    firstname: token.athlete?.firstname || "",
    lastname: token.athlete?.lastname || "",
  });

  return redirect("/year", [
    clearCookie(STATE_COOKIE),
    setCookie(TOKEN_COOKIE, session, SESSION_MAX_AGE),
  ]);
}

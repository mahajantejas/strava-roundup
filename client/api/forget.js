import { TOKEN_COOKIE, clearCookie, deauthorize, decodeSession, parseCookies } from "./_lib/strava.js";

// POST /api/forget
//
// Normally access is already revoked by /api/activities. This covers the case
// where the athlete leaves before their data was fetched.
export async function POST(request) {
  const session = decodeSession(parseCookies(request.headers.get("cookie"))[TOKEN_COOKIE]);
  if (session) await deauthorize(session.token);
  return new Response(null, {
    status: 204,
    headers: { "Set-Cookie": clearCookie(TOKEN_COOKIE), "Cache-Control": "no-store" },
  });
}

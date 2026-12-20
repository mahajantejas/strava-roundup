import {
  STRAVA_BASE,
  TOKEN_COOKIE,
  YEAR,
  clearCookie,
  deauthorize,
  decodeSession,
  inYear,
  json,
  parseCookies,
  trimActivity,
  logStravaFailure,
  yearWindow,
} from "./_lib/strava.js";

const PER_PAGE = 200;
const MAX_PAGES = 15; // 3,000 activities: more than enough for one year

// POST /api/activities
//
// Fetches the athlete's activities for the year, then immediately revokes
// this app's Strava access and clears the session cookie, whatever happens.
// The browser gets a trimmed list; the server keeps nothing.
export async function POST(request) {
  const cookies = parseCookies(request.headers.get("cookie"));
  const session = decodeSession(cookies[TOKEN_COOKIE]);
  if (!session) return json({ error: "no_session" }, 401, [clearCookie(TOKEN_COOKIE)]);

  const { after, before } = yearWindow(YEAR);
  const collected = [];
  let failure = null;

  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const params = new URLSearchParams({ after, before, page, per_page: PER_PAGE });
      const res = await fetch(`${STRAVA_BASE}/api/v3/athlete/activities?${params}`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (res.status === 429) {
        failure = { status: 429, error: "busy" };
        break;
      }
      if (res.status === 401) {
        failure = { status: 401, error: "no_session" };
        break;
      }
      if (!res.ok) {
        await logStravaFailure("athlete/activities", res);
        failure = { status: 502, error: "strava_error" };
        break;
      }
      const batch = await res.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      collected.push(...batch);
      if (batch.length < PER_PAGE) break;
    }
  } catch (err) {
    // Error name and message only: never the token or any athlete data.
    console.error(`[activities] request failed: ${err?.name}: ${err?.message}`);
    failure = { status: 502, error: "strava_error" };
  } finally {
    await deauthorize(session.token);
  }

  const done = [clearCookie(TOKEN_COOKIE)];
  if (failure) return json({ error: failure.error }, failure.status, done);

  const activities = collected
    .filter((a) => inYear(a, YEAR))
    .map(trimActivity)
    .sort((a, b) => (a.start_date_local || "").localeCompare(b.start_date_local || ""));

  return json(
    {
      year: YEAR,
      athlete: { firstname: session.firstname, lastname: session.lastname },
      activities,
    },
    200,
    done,
  );
}

// Shared helpers for the Year in Motion serverless functions.
//
// Privacy contract (keep it true when editing):
//   - Nothing here writes to a database, file, cache or log.
//   - The refresh token is never kept; the access token lives only in a
//     short-lived HttpOnly cookie until /api/activities uses it and revokes it.
//   - Never console.log tokens, athlete details or activity payloads.

export const STRAVA_BASE = "https://www.strava.com";
export const TOKEN_COOKIE = "yim_session";
export const STATE_COOKIE = "yim_state";
export const SCOPE = "read,activity:read_all";
export const YEAR = Number(process.env.ROUNDUP_YEAR || 2026);

// Seconds the session cookie may live between the Strava redirect and the
// browser calling /api/activities. The fetch normally happens within seconds.
export const SESSION_MAX_AGE = 600;

export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function setCookie(name, value, maxAge) {
  return [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ].join("; ");
}

export function clearCookie(name) {
  return setCookie(name, "", 0);
}

export function encodeSession(session) {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

export function decodeSession(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    return parsed && typeof parsed.token === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function originOf(request) {
  return new URL(request.url).origin;
}

export function redirect(location, cookies = []) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

export function json(body, status = 200, cookies = []) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(body), { status, headers });
}

export function credentials() {
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET are not set");
  }
  return { clientId, clientSecret };
}

/** Revoke this app's access for the athlete. Best effort: never throws. */
export async function deauthorize(accessToken) {
  if (!accessToken) return false;
  try {
    const res = await fetch(`${STRAVA_BASE}/oauth/deauthorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ access_token: accessToken }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Log why Strava refused a request, for debugging in Vercel's logs.
 * Strava error bodies look like {"message":"…","errors":[{resource,field,code}]}
 * and contain no athlete data. Only those fields and the status are logged.
 */
export async function logStravaFailure(endpoint, res) {
  let detail = "";
  try {
    const body = await res.json();
    detail = JSON.stringify({ message: body?.message, errors: body?.errors });
  } catch {
    detail = "(non-JSON body)";
  }
  console.error(`[strava] ${endpoint} → HTTP ${res.status} ${detail}`);
}

// Only the fields the slides need are sent to the browser.
export function trimActivity(a) {
  return {
    name: a.name ?? null,
    sport_type: a.sport_type || a.type || "Workout",
    start_date: a.start_date ?? null,
    start_date_local: a.start_date_local ?? null,
    distance_m: a.distance ?? 0,
    moving_time_s: a.moving_time ?? 0,
    elapsed_time_s: a.elapsed_time ?? 0,
    elevation_gain_m: a.total_elevation_gain ?? 0,
    kudos_count: a.kudos_count ?? 0,
    achievement_count: a.achievement_count ?? 0,
    pr_count: a.pr_count ?? 0,
    athlete_count: a.athlete_count ?? 1,
    is_private: Boolean(a.private) || a.visibility === "only_me",
    summary_polyline: a.map?.summary_polyline || null,
  };
}

/**
 * Epoch window for the year. Padded by 14h on each side so activities near
 * midnight in any timezone are fetched; the exact cut is done afterwards on
 * start_date_local (the athlete's own wall-clock date).
 */
export function yearWindow(year = YEAR) {
  const pad = 14 * 3600;
  return {
    after: Date.UTC(year, 0, 1) / 1000 - pad,
    before: Date.UTC(year + 1, 0, 1) / 1000 + pad,
  };
}

export function inYear(activity, year = YEAR) {
  const local = activity.start_date_local || activity.start_date || "";
  return local.startsWith(String(year));
}

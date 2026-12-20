// Run with: npm test   (node's built-in test runner, no dependencies)
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

process.env.STRAVA_CLIENT_ID = "12345";
process.env.STRAVA_CLIENT_SECRET = "test-secret";

const { GET: login } = await import("../api/login.js");
const { GET: callback } = await import("../api/callback.js");
const { POST: activities } = await import("../api/activities.js");
const { POST: forget } = await import("../api/forget.js");
const { encodeSession, TOKEN_COOKIE, STATE_COOKIE, yearWindow } = await import("../api/_lib/strava.js");

const ORIGIN = "https://yim.example";
let calls;
const realFetch = globalThis.fetch;

function mockFetch(handler) {
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), init };
    calls.push(call);
    return handler(call);
  };
}
const jsonRes = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const cookies = (res) => res.headers.getSetCookie();
const sessionCookie = (s = { token: "tok", firstname: "Tejas", lastname: "M" }) =>
  `${TOKEN_COOKIE}=${encodeSession(s)}`;

beforeEach(() => (calls = []));
afterEach(() => (globalThis.fetch = realFetch));

test("login redirects to Strava with scope, state and our callback", () => {
  const res = login(new Request(`${ORIGIN}/api/login`));
  assert.equal(res.status, 302);
  const loc = new URL(res.headers.get("Location"));
  assert.equal(loc.origin + loc.pathname, "https://www.strava.com/oauth/authorize");
  assert.equal(loc.searchParams.get("redirect_uri"), `${ORIGIN}/api/callback`);
  assert.equal(loc.searchParams.get("scope"), "read,activity:read_all");
  const state = loc.searchParams.get("state");
  assert.match(state, /^[0-9a-f]{32}$/);
  assert.ok(cookies(res).some((c) => c.startsWith(`${STATE_COOKIE}=${state}`) && c.includes("HttpOnly")));
});

test("callback rejects a mismatched state without calling Strava", async () => {
  mockFetch(() => assert.fail("should not call Strava"));
  const req = new Request(`${ORIGIN}/api/callback?code=c&state=evil&scope=read,activity:read_all`, {
    headers: { cookie: `${STATE_COOKIE}=good` },
  });
  const res = await callback(req);
  assert.equal(res.headers.get("Location"), "/?error=state");
});

test("callback: user declined", async () => {
  const res = await callback(new Request(`${ORIGIN}/api/callback?error=access_denied&state=s`));
  assert.equal(res.headers.get("Location"), "/?error=denied");
});

test("callback exchanges code, drops refresh token, sets short session cookie", async () => {
  mockFetch(() =>
    jsonRes({ access_token: "AT", refresh_token: "RT", athlete: { firstname: "Tejas", lastname: "M" } }),
  );
  const req = new Request(`${ORIGIN}/api/callback?code=c&state=s1&scope=read,activity:read_all`, {
    headers: { cookie: `${STATE_COOKIE}=s1` },
  });
  const res = await callback(req);
  assert.equal(res.headers.get("Location"), "/year");
  const body = calls[0].init.body;
  assert.equal(body.get("client_secret"), "test-secret");
  const session = cookies(res).find((c) => c.startsWith(`${TOKEN_COOKIE}=`));
  assert.ok(session.includes("HttpOnly") && session.includes("Max-Age=600"));
  const decoded = JSON.parse(
    Buffer.from(decodeURIComponent(session.split(";")[0].split("=")[1]), "base64url").toString(),
  );
  assert.deepEqual(decoded, { token: "AT", firstname: "Tejas", lastname: "M" });
  assert.ok(!session.includes("RT"), "refresh token must never be kept");
});

test("callback revokes and errors when the activity scope was unticked", async () => {
  mockFetch(({ url }) => (url.endsWith("/oauth/token") ? jsonRes({ access_token: "AT" }) : jsonRes({})));
  const req = new Request(`${ORIGIN}/api/callback?code=c&state=s1&scope=read`, {
    headers: { cookie: `${STATE_COOKIE}=s1` },
  });
  const res = await callback(req);
  assert.equal(res.headers.get("Location"), "/?error=scope");
  assert.ok(calls.some((c) => c.url.endsWith("/oauth/deauthorize")));
});

test("activities: paginates, filters to the year, trims, then revokes", async () => {
  const page1 = Array.from({ length: 200 }, (_, i) => ({
    name: `Run ${i}`,
    sport_type: "Run",
    start_date_local: `2026-03-${String((i % 28) + 1).padStart(2, "0")}T06:00:00Z`,
    distance: 5000,
    moving_time: 1800,
    total_elevation_gain: 10,
    kudos_count: 3,
    private: i === 0,
    map: { summary_polyline: "abc" },
    athlete: { id: 1 },
    location_city: "Pune",
  }));
  const page2 = [
    { name: "NYE run", sport_type: "Run", start_date_local: "2025-12-31T23:30:00Z", distance: 1 },
    { name: "Last swim", sport_type: "Swim", start_date_local: "2026-12-31T19:00:00Z", distance: 1500 },
  ];
  mockFetch(({ url }) => {
    if (url.includes("/oauth/deauthorize")) return jsonRes({});
    const page = new URL(url).searchParams.get("page");
    return jsonRes(page === "1" ? page1 : page2);
  });

  const res = await activities(new Request(`${ORIGIN}/api/activities`, { method: "POST", headers: { cookie: sessionCookie() } }));
  assert.equal(res.status, 200);
  const body = await res.json();

  assert.equal(body.year, 2026);
  assert.deepEqual(body.athlete, { firstname: "Tejas", lastname: "M" });
  assert.equal(body.activities.length, 201, "2025 activity excluded, 2026 ones kept");
  assert.ok(body.activities.at(-1).name === "Last swim", "sorted by local date");
  assert.equal(body.activities.filter((a) => a.is_private).length, 1);
  assert.equal(body.activities[0].location_city, undefined, "untrimmed fields dropped");
  assert.equal(body.activities[0].athlete, undefined);

  const apiCalls = calls.filter((c) => c.url.includes("/athlete/activities"));
  assert.equal(apiCalls.length, 2);
  assert.equal(apiCalls[0].init.headers.Authorization, "Bearer tok");
  const { after, before } = yearWindow(2026);
  const q = new URL(apiCalls[0].url).searchParams;
  assert.equal(Number(q.get("after")), after);
  assert.equal(Number(q.get("before")), before);

  assert.ok(calls.at(-1).url.endsWith("/oauth/deauthorize"), "revoked after fetching");
  assert.equal(calls.at(-1).init.body.get("access_token"), "tok");
  assert.ok(cookies(res).some((c) => c.startsWith(`${TOKEN_COOKIE}=;`) && c.includes("Max-Age=0")));
  assert.equal(res.headers.get("Cache-Control"), "no-store");
});

test("activities: still revokes when Strava rate-limits", async () => {
  mockFetch(({ url }) => (url.includes("deauthorize") ? jsonRes({}) : jsonRes({ message: "Rate Limit Exceeded" }, 429)));
  const res = await activities(new Request(`${ORIGIN}/api/activities`, { method: "POST", headers: { cookie: sessionCookie() } }));
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: "busy" });
  assert.ok(calls.some((c) => c.url.endsWith("/oauth/deauthorize")));
});

test("activities: no session cookie → 401, no Strava calls", async () => {
  mockFetch(() => assert.fail("should not call Strava"));
  const res = await activities(new Request(`${ORIGIN}/api/activities`, { method: "POST" }));
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: "no_session" });
});

test("activities: network failure still revokes", async () => {
  mockFetch(({ url }) => {
    if (url.includes("deauthorize")) return jsonRes({});
    throw new TypeError("network down");
  });
  const res = await activities(new Request(`${ORIGIN}/api/activities`, { method: "POST", headers: { cookie: sessionCookie() } }));
  assert.equal(res.status, 502);
  assert.ok(calls.some((c) => c.url.endsWith("/oauth/deauthorize")));
});

test("forget revokes a leftover session and clears the cookie", async () => {
  mockFetch(() => jsonRes({}));
  const res = await forget(new Request(`${ORIGIN}/api/forget`, { method: "POST", headers: { cookie: sessionCookie() } }));
  assert.equal(res.status, 204);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith("/oauth/deauthorize"));
});

test("forget without a session is a no-op", async () => {
  mockFetch(() => assert.fail("should not call Strava"));
  const res = await forget(new Request(`${ORIGIN}/api/forget`, { method: "POST" }));
  assert.equal(res.status, 204);
});

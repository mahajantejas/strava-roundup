import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/lib/yearStats.js";

test("summarize totals and counts distinct local days", () => {
  const s = summarize([
    { start_date_local: "2026-01-01T06:00:00Z", distance_m: 5000, moving_time_s: 1800, elevation_gain_m: 20 },
    { start_date_local: "2026-01-01T18:00:00Z", distance_m: 10000, moving_time_s: 3600, elevation_gain_m: 30 },
    { start_date_local: "2026-02-10T06:00:00Z", distance_m: 2500, moving_time_s: 900, elevation_gain_m: 0 },
  ]);
  assert.deepEqual(s, {
    activityCount: 3,
    activeDays: 2,
    distanceKm: 17.5,
    movingHours: 1.8,
    elevationM: 50,
    hasEnough: true,
  });
});

test("fewer than 3 activities is not enough", () => {
  assert.equal(summarize([{}, {}]).hasEnough, false);
  assert.equal(summarize().activityCount, 0);
});

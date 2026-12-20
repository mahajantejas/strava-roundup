// Year stats engine. Pure functions over the trimmed activity list returned by
// /api/activities. Runs entirely in the browser tab.
//
// Day 1: headline totals only. Day 2 extends this with streaks, rhythm,
// sport mix, biggest day, kudos, wins and archetypes.

export const MIN_ACTIVITIES = 3;

export function summarize(activities = []) {
  let distanceM = 0;
  let movingS = 0;
  let elevationM = 0;
  const days = new Set();

  for (const a of activities) {
    distanceM += a.distance_m || 0;
    movingS += a.moving_time_s || 0;
    elevationM += a.elevation_gain_m || 0;
    if (a.start_date_local) days.add(a.start_date_local.slice(0, 10));
  }

  return {
    activityCount: activities.length,
    activeDays: days.size,
    distanceKm: Math.round(distanceM / 100) / 10,
    movingHours: Math.round(movingS / 360) / 10,
    elevationM: Math.round(elevationM),
    hasEnough: activities.length >= MIN_ACTIVITIES,
  };
}

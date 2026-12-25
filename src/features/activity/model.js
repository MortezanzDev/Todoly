import { offsetISO } from '../../shared/date/jalali.js';
export function dayCount(s, iso) {
  const count = (items) =>
    (items || []).filter(
      (t) =>
        t.completed &&
        (t.completedDate ||
          (t.completedAt ? new Date(t.completedAt).toISOString().slice(0, 10) : null)) === iso,
    ).length;
  return Math.max(
    s.dailyHistory?.[iso]?.length || 0,
    s.activityLog?.[iso] || 0,
    count(s.tasks),
    count(s.archivedTasks),
  );
}
export function streaks(s) {
  const pauses = new Set(s.streakPauses || []);
  let current = 0,
    best = 0,
    run = 0,
    chain = true;
  for (let i = 0; i <= 365; i++) {
    const day = offsetISO(-i),
      active = dayCount(s, day) > 0,
      paused = pauses.has(day);
    if (active) {
      run++;
      best = Math.max(best, run);
    } else if (!paused) run = 0;
    if (i === 0 && !active && !paused) continue;
    if (chain) {
      if (active) current++;
      else if (!paused) chain = false;
    }
  }
  return { current, best: Math.max(best, current) };
}
export function report(s, days, offset = 0) {
  const dates = Array.from({ length: days }, (_, i) => offsetISO(i - days + 1 + offset)),
    counts = dates.map((date) => dayCount(s, date));
  return {
    start: dates[0],
    end: dates.at(-1),
    n: counts.reduce((a, b) => a + b, 0),
    active: counts.filter(Boolean).length,
    minutes: (s.pomodoroLogs || [])
      .filter((x) => x.date >= dates[0] && x.date <= dates.at(-1) && Number(x.minutes) >= 15)
      .reduce((a, x) => a + (Number(x.minutes) || 0), 0),
  };
}

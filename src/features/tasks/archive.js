import { todayISO } from '../../shared/date/jalali.js';
import { recurrenceSeriesKey, recurrenceFor } from '../recurrence/rules.js';

// The latest completed occurrence is the seed for a future recurring task.
// Do not archive that seed while its series is still running.
export function archiveOldCompletedTasks(state, now = Date.now(), today = todayISO()) {
  const cutoff = now - 30 * 86400000;
  const series = new Map();
  for (const task of state.tasks) {
    const recurrence = recurrenceFor(task);
    const end = (task.seriesTemplate || task).recurrenceEnd;
    if (!recurrence || recurrence === 'none' || (end && end < today)) continue;
    const key = recurrenceSeriesKey(task);
    if (!series.has(key)) series.set(key, []);
    series.get(key).push(task);
  }
  const protectedTasks = new Set();
  for (const items of series.values()) {
    if (items.some(task => !task.completed)) continue;
    const latest = items.filter(task => task.completed).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))[0];
    if (latest) protectedTasks.add(latest);
  }
  const keep = [];
  let moved = false;
  for (const task of state.tasks) {
    if (task.completed && task.completedAt && Math.max(task.completedAt, task.restoredAt || 0) < cutoff && !protectedTasks.has(task)) {
      state.archivedTasks.push(task);
      moved = true;
    } else keep.push(task);
  }
  if (moved) state.tasks = keep;
  return moved;
}

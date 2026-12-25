import { getNextScheduledDate, recurrenceFor, recurrenceSeriesKey } from './rules.js';
import { isoToJalali } from '../../shared/date/jalali.js';

// Mutates the existing state in place so existing storage and references remain compatible.
export function activateRecurringTasks(state, today) {
    let changed = false;
    const seriesMap = new Map();
    state.tasks.forEach(t => {
      if (recurrenceFor(t) && recurrenceFor(t) !== 'none') {
        const key = recurrenceSeriesKey(t);
        if (!seriesMap.has(key)) seriesMap.set(key, []);
        seriesMap.get(key).push(t);
      }
    });

    seriesMap.forEach((list, key) => {
      const active = list.find(t => !t.completed);
      // An unfinished instance remains overdue; never overwrite a manual reschedule.
      if (active) return;
      const latestCompleted = list.filter(t => t.completed).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))[0];
      if (!latestCompleted) return;
      const compDate = latestCompleted.completedDate || (latestCompleted.completedAt ? new Date(latestCompleted.completedAt).toISOString().split('T')[0] : today);
      if (compDate >= today) return;

      const schedule = latestCompleted.seriesTemplate || latestCompleted;
      const nextScheduled = getNextScheduledDate(latestCompleted, compDate);
      if (schedule.recurrenceEnd && nextScheduled > schedule.recurrenceEnd) return;
      if (schedule.recurrenceEnd && today > schedule.recurrenceEnd) return;
      if (today < nextScheduled) return;

      state.tasks.unshift({
        id: 't_' + Date.now() + Math.random().toString(36).slice(2, 5),
        seriesId: key,
        title: schedule.title,
        desc: schedule.desc || '',
        category: schedule.category || 'کار',
        priority: schedule.priority || 'med',
        dueDate: nextScheduled,
        recurrence: schedule.recurrence,
        recurrenceDays: schedule.recurrenceDays || null,
        recurrenceInterval: schedule.recurrenceInterval || null,
        recurrenceEnd: schedule.recurrenceEnd || null,
        recurrenceDay: schedule.recurrence === 'monthly' ? (schedule.recurrenceDay || isoToJalali(latestCompleted.seriesTemplate?.scheduledDate || latestCompleted.dueDate || compDate)[2]) : null,
        completed: false, completedAt: null, completedDate: null,
        starred: schedule.starred || false,
        createdAt: Date.now(),
        subtasks: (schedule.subtasks || []).map(s => ({ ...s, id: 's_' + Math.random().toString(36).slice(2,6), done: false }))
      });
      changed = true;
    });

    return changed;
}

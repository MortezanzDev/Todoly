import { todayISO, offsetISO, formatPersianDate } from '../../shared/date/jalali.js';
import { getNextScheduledDate, recurrenceFor, captureSeriesTemplate } from '../recurrence/rules.js';

function logCompletion(state, task) {
  const day = todayISO();
  state.activityLog[day] = (state.activityLog[day] || 0) + 1;
  (state.dailyHistory[day] ||= []).unshift({
    taskId: task.id,
    title: task.title,
    category: task.category || 'کار',
    completedAt: task.completedAt,
  });
}
function unlogCompletion(state, task) {
  const day =
    task.completedDate || (task.completedAt ? new Date(task.completedAt).toISOString().slice(0, 10) : null);
  if (!day) return;
  const items = state.dailyHistory[day];
  if (Array.isArray(items)) {
    let index = items.findIndex((x) => x.taskId === task.id && x.completedAt === task.completedAt);
    if (index < 0 && task.completedAt) {
      let distance = Infinity;
      items.forEach((item, i) => {
        if (item.taskId || item.category === 'تمرکز' || item.title !== task.title || !item.completedAt)
          return;
        const d = Math.abs(item.completedAt - task.completedAt);
        if (d <= 2000 && d < distance) {
          index = i;
          distance = d;
        }
      });
    }
    if (index >= 0) items.splice(index, 1);
    if (!items.length) delete state.dailyHistory[day];
  }
  if (state.activityLog[day] > 0) {
    state.activityLog[day]--;
    if (!state.activityLog[day]) delete state.activityLog[day];
  }
}
export function createTaskActions({ getState, commit, toast, feedback, trash, restore }) {
  function toggleComplete(id) {
    const state = getState(),
      task = state.tasks.find((x) => x.id === id);
    if (!task) return;
    const completed = !task.completed;
    if (
      !commit(() => {
        task.completed = completed;
        if (completed) {
          task.completedAt = Date.now();
          task.completedDate = todayISO();
          logCompletion(state, task);
        } else {
          unlogCompletion(state, task);
          task.completedAt = null;
          task.completedDate = null;
        }
      })
    )
      return;
    feedback(completed ? 'check' : 'undo');
    if (completed) {
      if (recurrenceFor(task) && recurrenceFor(task) !== 'none') {
        const next = getNextScheduledDate(task, todayISO());
        const end = (task.seriesTemplate || task).recurrenceEnd;
        toast(
          end && next > end
            ? 'انجام شد! این روتین به پایان رسید'
            : `انجام شد! نسخه بعدی ${formatPersianDate(next)} فعال می‌شود`,
        );
      } else toast('تسک تکمیل شد');
    }
  }
  function toggleSub(id, subId) {
    const sub = getState()
      .tasks.find((t) => t.id === id)
      ?.subtasks?.find((x) => x.id === subId);
    if (!sub) return;
    const done = !sub.done;
    if (commit(() => (sub.done = done))) feedback(done ? 'check' : 'undo');
  }
  function toggleStar(id) {
    const task = getState().tasks.find((x) => x.id === id);
    if (!task) return;
    const starred = !task.starred;
    if (commit(() => (task.starred = starred))) feedback(starred ? 'save' : 'undo');
  }
  function postpone(id) {
    const task = getState().tasks.find((x) => x.id === id);
    if (!task || task.completed || (task.dueDate && task.dueDate > todayISO())) return;
    if (commit(() => {
      if (recurrenceFor(task) === 'monthly') captureSeriesTemplate(task);
      task.dueDate = offsetISO(1);
    })) toast('تسک به فردا منتقل شد');
  }
  function remove(id) {
    const tid = trash('task', id);
    if (!tid) return;
    feedback('remove');
    toast('تسک به سطل زباله منتقل شد', 'بازگردانی', () => restore(tid), 6000);
  }
  return { toggleComplete, toggleSub, toggleStar, postpone, remove };
}

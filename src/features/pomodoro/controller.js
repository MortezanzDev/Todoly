import { POMO_KEY } from '../storage/state.js';
import { fa, todayISO } from '../../shared/date/jalali.js';

export function createPomodoroController({ storage, commit, feedback, unlock, toast }) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(POMO_KEY) || '{}') || {};
  } catch {}
  let total = Number.isFinite(saved.total) && saved.total > 0 ? saved.total : 1500;
  let left = Number.isFinite(saved.left) ? Math.max(0, Math.min(total, saved.left)) : total;
  let running = !!saved.running;
  let selected = typeof saved.selected === 'string' ? saved.selected : '';
  if (running && Number.isFinite(saved.savedAt))
    left = Math.max(0, left - Math.max(0, Math.floor((Date.now() - saved.savedAt) / 1000)));
  let snapshot = { total, left, running, selected };
  const listeners = new Set();
  let timer;
  function update() {
    snapshot = { total, left, running, selected };
    for (const listener of listeners) listener();
  }
  function save() {
    try {
      storage.setItem(
        POMO_KEY,
        JSON.stringify({ total, left, running, selected, savedAt: Date.now() }),
      );
    } catch {
      toast('ذخیره تایمر انجام نشد؛ فضای مرورگر را بررسی کن');
    }
  }
  function finish() {
    clearInterval(timer);
    running = false;
    const minutes = Math.round(total / 60),
      taskTitle = selected || 'تمرکز آزاد';
    if (minutes >= 15) {
      const success = commit((state) => {
        const today = todayISO(),
          now = Date.now();
        state.pomodoroLogs.unshift({
          id: 'p_' + now,
          minutes,
          date: today,
          taskTitle,
          timestamp: now,
        });
        state.activityLog[today] = (state.activityLog[today] || 0) + 1;
        (state.dailyHistory[today] ||= []).unshift({
          title: `جلسه تمرکز ${fa(minutes)} دقیقه‌ای (${taskTitle})`,
          category: 'تمرکز',
          completedAt: now,
        });
      });
      if (!success) {
        left = 0;
        save();
        update();
        return;
      }
    }
    left = total;
    save();
    update();
    feedback('finish');
    toast(minutes >= 15 ? `جلسه ${fa(minutes)} دقیقه‌ای ثبت شد!` : 'استراحت تمام شد');
  }
  function startTick() {
    clearInterval(timer);
    let lastTick = Date.now();
    timer = setInterval(() => {
      const now = Date.now(),
        elapsed = Math.floor((now - lastTick) / 1000);
      if (elapsed < 1) return;
      lastTick += elapsed * 1000;
      left = Math.max(0, left - elapsed);
      if (left <= 0) finish();
      else {
        save();
        update();
      }
    }, 1000);
  }
  if (running) startTick();
  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSnapshot: () => snapshot,
    select(title) {
      selected = title;
      save();
      update();
    },
    mode(minutes) {
      clearInterval(timer);
      running = false;
      total = left = minutes * 60;
      save();
      update();
    },
    toggle() {
      if (running) {
        clearInterval(timer);
        running = false;
      } else {
        if (left <= 0) {
          finish();
          return;
        }
        unlock();
        running = true;
        startTick();
      }
      feedback('timer');
      save();
      update();
    },
    reset() {
      clearInterval(timer);
      running = false;
      left = total;
      save();
      update();
    },
    resetAll() {
      clearInterval(timer);
      running = false;
      total = left = 1500;
      selected = '';
      save();
      update();
    },
  };
}

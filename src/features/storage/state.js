// Preserve the keys and version used by existing Todoly installations and backups.
export const STORAGE_KEY = 'taskbit_v3_clean';
export const POMO_KEY = 'taskbit_pomo_v3';

export function createCleanState() {
  return {
    version: 3,
    tasks: [], archivedTasks: [], routines: [],
    notes: [], goals: [], streakPauses: [], trash: [],
    activityLog: {}, dailyHistory: {}, pomodoroLogs: [],
    settings: { userName: 'کاربر', userHandle: '@user', dailyGoal: 5 }
  };
}

export function normalizeState(data) {
  if (!data.dailyHistory) data.dailyHistory = {};
  if (!data.pomodoroLogs) data.pomodoroLogs = [];
  if (!data.activityLog) data.activityLog = {};
  if (!data.archivedTasks) data.archivedTasks = [];
  if (!data.routines) data.routines = [];
  if (!Array.isArray(data.notes)) data.notes = [];
  if (!Array.isArray(data.goals)) data.goals = [];
  if (!Array.isArray(data.streakPauses)) data.streakPauses = [];
  if (!Array.isArray(data.trash)) data.trash = [];
  if (!data.settings) data.settings = { userName: 'کاربر', userHandle: '@user', dailyGoal: 5 };
  return data;
}

export function removeRetiredGoalFields(data) {
  let changed = false;
  const goals = Array.isArray(data?.goals) ? data.goals : [];
  const trash = Array.isArray(data?.trash) ? data.trash.filter(r => r && r.type === 'goal').map(r => r.item) : [];
  for (const goal of goals.concat(trash)) {
    if (!goal || typeof goal !== 'object') continue;
    for (const key of ['notes', 'paused']) {
      if (Object.prototype.hasOwnProperty.call(goal, key)) { delete goal[key]; changed = true; }
    }
  }
  return changed;
}

export function loadState(storage) {
  let goalMigrationStorageFailed = false;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      const state = createCleanState();
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { state, goalMigrationStorageFailed };
    }
    const state = normalizeState(JSON.parse(raw));
    if (removeRetiredGoalFields(state)) {
      try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); }
      catch { goalMigrationStorageFailed = true; }
    }
    return { state, goalMigrationStorageFailed };
  } catch {
    return { state: createCleanState(), goalMigrationStorageFailed };
  }
}

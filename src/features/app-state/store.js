import { loadState, STORAGE_KEY } from '../storage/state.js';

/** Central store. React subscribers see a stable snapshot of the last successful save. */
export function createAppStore(storage) {
  const loaded = loadState(storage);
  let data = loaded.state;
  let snapshot = JSON.parse(JSON.stringify(data));
  const listeners = new Set();
  const workingListeners = new Set();
  const getState = () => data;
  const getSnapshot = () => snapshot;
  const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
  function setWorkingState(next) { data = next; for (const listener of [...workingListeners]) listener(data); }
  const subscribeWorkingState = listener => { workingListeners.add(listener); return () => workingListeners.delete(listener); };
  function persist() {
    try {
      const json = JSON.stringify(data);
      storage.setItem(STORAGE_KEY, json);
      snapshot = JSON.parse(json);
    } catch (error) { return { ok: false, error }; }
    for (const listener of [...listeners]) listener();
    return { ok: true };
  }
  function transact(update) {
    const previous = data;
    const next = JSON.parse(JSON.stringify(previous));
    try { update(next); } catch (error) { return { ok: false, error }; }
    setWorkingState(next);
    const result = persist();
    if (!result.ok) setWorkingState(previous);
    return result;
  }
  return { getState, getSnapshot, subscribe, subscribeWorkingState, setWorkingState, persist, transact, goalMigrationStorageFailed: loaded.goalMigrationStorageFailed };
}

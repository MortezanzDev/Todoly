import test from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY, POMO_KEY, createCleanState, loadState, normalizeState, removeRetiredGoalFields } from '../src/features/storage/state.js';
import { activateRecurringTasks } from '../src/features/recurrence/activate.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

test('storage keeps existing keys, defaults and task/note data', () => {
  assert.equal(STORAGE_KEY, 'taskbit_v3_clean');
  assert.equal(POMO_KEY, 'taskbit_pomo_v3');
  const empty = memoryStorage();
  assert.deepEqual(loadState(empty).state, createCleanState());
  assert.deepEqual(JSON.parse(empty.getItem(STORAGE_KEY)), createCleanState());
  const existing = { version: 3, tasks: [{ id: 't', title: 'old' }], notes: [{ id: 'n', content: '<p>old</p>' }], settings: { userName: 'Old', dailyGoal: 8 } };
  const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(existing) });
  const loaded = loadState(storage).state;
  assert.deepEqual(loaded.tasks, existing.tasks);
  assert.deepEqual(loaded.notes, existing.notes);
  assert.deepEqual(loaded.settings, existing.settings);
  assert.deepEqual(loaded.goals, []);
  assert.deepEqual(loaded.dailyHistory, {});
  assert.deepEqual(normalizeState({ tasks: [] }).trash, []);
});

test('retired goal fields migrate in active goals and trash; write errors are reported', () => {
  const data = { tasks: [], goals: [{ title: 'g', notes: 'old', paused: true }], trash: [{ type: 'goal', item: { title: 'old', notes: 'n' } }] };
  assert.equal(removeRetiredGoalFields(structuredClone(data)), true);
  const store = memoryStorage({ [STORAGE_KEY]: JSON.stringify(data) });
  const result = loadState(store);
  assert.equal(result.goalMigrationStorageFailed, false);
  assert.deepEqual(result.state.goals, [{ title: 'g' }]);
  assert.deepEqual(result.state.trash[0].item, { title: 'old' });
  assert.deepEqual(JSON.parse(store.getItem(STORAGE_KEY)).goals, [{ title: 'g' }]);
  const failed = loadState({ getItem: () => JSON.stringify(data), setItem: () => { throw Error('quota'); } });
  assert.equal(failed.goalMigrationStorageFailed, true);
  assert.equal(failed.state.tasks.length, 0);
});

test('recurring activation preserves unfinished occurrences and creates the next due one only once', () => {
  const state = { tasks: [{ id:'t1', title:'Daily', recurrence:'daily', seriesId:'series', completed:true, completedDate:'2026-12-24', subtasks:[{id:'s',done:true,title:'step'}] }] };
  assert.equal(activateRecurringTasks(state, '2026-12-25'), true);
  assert.equal(state.tasks[0].dueDate, '2026-12-25');
  assert.equal(state.tasks[0].completed, false);
  assert.equal(state.tasks[0].subtasks[0].done, false);
  assert.equal(activateRecurringTasks(state, '2026-12-26'), false);
  assert.equal(state.tasks.length, 2);
});

test('goal completion model respects explicit completion and legacy progress', async () => {
  const { goalIsComplete, goalBounds } = await import('../src/features/goals/model.js');
  assert.equal(goalIsComplete({ completed: false, progress: 10, target: 5 }), false);
  assert.equal(goalIsComplete({ completed: true }), true);
  assert.equal(goalIsComplete({ progress: 5, target: 5 }), true);
  assert.equal(goalIsComplete({ progress: 0, target: 0 }), false);
  const bounds = goalBounds('month');
  assert.match(bounds.start, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(bounds.start <= bounds.end);
});

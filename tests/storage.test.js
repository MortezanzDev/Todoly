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


test('monthly series uses scheduled Jalali date and preserves day 31 after short months', async () => {
  const { jalaliToISO, isoToJalali } = await import('../src/shared/date/jalali.js');
  const due=(y,m,d)=>jalaliToISO(y,m,d);
  const state={tasks:[{id:'first',title:'ماهانه',seriesId:'series-month',recurrence:'monthly',recurrenceDay:31,dueDate:due(1405,6,31),completed:true,completedAt:1,completedDate:due(1405,6,28),subtasks:[]}]};
  assert.equal(activateRecurringTasks(state,due(1405,7,1)),false,'early completion must not change the scheduled month');
  assert.equal(activateRecurringTasks(state,due(1405,7,30)),true);
  assert.deepEqual(isoToJalali(state.tasks[0].dueDate),[1405,7,30]);
  assert.equal(state.tasks[0].recurrenceDay,31);
  Object.assign(state.tasks[0],{completed:true,completedAt:2,completedDate:due(1405,7,30)});
  assert.equal(activateRecurringTasks(state,due(1405,8,30)),true);
  assert.deepEqual(isoToJalali(state.tasks[0].dueDate),[1405,8,30]);
  assert.equal(state.tasks[0].recurrenceDay,31);
});

test('editing one monthly occurrence keeps the original series date and anchor', async () => {
  const { jalaliToISO, isoToJalali } = await import('../src/shared/date/jalali.js');
  const { captureSeriesTemplate } = await import('../src/features/recurrence/rules.js');
  const due=(y,m,d)=>jalaliToISO(y,m,d);
  const task={id:'t',title:'اصلی',seriesId:'x',recurrence:'monthly',dueDate:due(1405,6,31),completed:false,subtasks:[]};
  captureSeriesTemplate(task);
  Object.assign(task,{title:'فقط این بار',dueDate:due(1405,6,25),completed:true,completedAt:1,completedDate:due(1405,6,25)});
  const state={tasks:[task]};
  assert.equal(activateRecurringTasks(state,due(1405,7,30)),true);
  assert.equal(state.tasks[0].title,'اصلی');
  assert.deepEqual(isoToJalali(state.tasks[0].dueDate),[1405,7,30]);
  assert.equal(state.tasks[0].recurrenceDay,31);
});

test('archiving retains only the latest completed seed of an ongoing recurrence', async () => {
  const { archiveOldCompletedTasks } = await import('../src/features/tasks/archive.js');
  const now=Date.parse('2026-05-22T12:00:00Z');
  const state={tasks:[
    {id:'older-series',seriesId:'m',recurrence:'monthly',completed:true,completedAt:Date.parse('2026-03-01T12:00:00Z')},
    {id:'latest-series',seriesId:'m',recurrence:'monthly',completed:true,completedAt:Date.parse('2026-04-21T12:00:00Z')},
    {id:'old-one-off',recurrence:'none',completed:true,completedAt:Date.parse('2026-03-01T12:00:00Z')},
    {id:'expired',seriesId:'end',recurrence:'monthly',recurrenceEnd:'2026-04-30',completed:true,completedAt:Date.parse('2026-03-01T12:00:00Z')}
  ],archivedTasks:[]};
  assert.equal(archiveOldCompletedTasks(state,now,'2026-05-22'),true);
  assert.deepEqual(state.tasks.map(t=>t.id),['latest-series']);
  assert.deepEqual(state.archivedTasks.map(t=>t.id),['older-series','old-one-off','expired']);
});

test('a one-off edit that removes recurrence does not stop its original series', async () => {
  const { jalaliToISO } = await import('../src/shared/date/jalali.js');
  const { captureSeriesTemplate } = await import('../src/features/recurrence/rules.js');
  const due=(y,m,d)=>jalaliToISO(y,m,d);
  const task={id:'one',title:'ماهانه',seriesId:'same',recurrence:'monthly',recurrenceDay:1,dueDate:due(1405,2,1),completed:false,subtasks:[]};
  captureSeriesTemplate(task); Object.assign(task,{recurrence:'none',completed:true,completedAt:1,completedDate:due(1405,2,1)});
  const state={tasks:[task]};assert.equal(activateRecurringTasks(state,due(1405,3,1)),true);
  assert.equal(state.tasks[0].recurrence,'monthly');assert.equal(state.tasks[0].dueDate,due(1405,3,1));
});

test('a monthly one-off reschedule keeps the original Persian month', async () => {
  const { jalaliToISO, isoToJalali } = await import('../src/shared/date/jalali.js');
  const { captureSeriesTemplate, getNextScheduledDate } = await import('../src/features/recurrence/rules.js');
  const task={id:'t',seriesId:'s',title:'انتقال',recurrence:'monthly',recurrenceDay:31,dueDate:jalaliToISO(1405,6,31)};
  captureSeriesTemplate(task);task.dueDate=jalaliToISO(1405,7,1);
  assert.deepEqual(isoToJalali(getNextScheduledDate(task,task.dueDate)),[1405,7,30]);
});

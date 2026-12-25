import test from 'node:test';
import assert from 'node:assert/strict';
import { toJalali, toGregorian, jalaliToISO, isoToJalali, jalaliMonthLength } from '../src/shared/date/jalali.js';
import { firstScheduledDate, getNextDateAfterTask, getRecurrenceLabel } from '../src/features/recurrence/rules.js';

test('Jalali conversions round-trip across leap and year boundaries', () => {
  for (const date of ['2024-03-20', '2025-03-20', '2026-12-25', '2000-02-29']) {
    const [y,m,d] = date.split('-').map(Number);
    const j = toJalali(y,m,d);
    assert.deepEqual(toGregorian(...j), [y,m,d]);
    assert.equal(jalaliToISO(...isoToJalali(date)), date);
  }
  assert.deepEqual(toJalali(2024,3,20), [1403,1,1]);
  assert.equal(jalaliMonthLength(1403,12), 30);
});

test('recurring task dates and labels', () => {
  assert.equal(getNextDateAfterTask('2026-01-31', { recurrence: 'monthly' }), '2026-02-28');
  assert.equal(getNextDateAfterTask('2026-01-01', { recurrence: 'intervalDays', recurrenceInterval: 3 }), '2026-01-04');
  assert.equal(getRecurrenceLabel({ recurrence: 'daily' }), 'هر روز');
});

test('initial recurring occurrence follows selected weekdays', () => {
  const plan = { recurrence: 'customDays', recurrenceDays: [1,3,5] };
  assert.equal(firstScheduledDate('2026-12-25', plan), '2026-12-27');
  assert.equal(firstScheduledDate('2026-12-27', plan), '2026-12-27');
  assert.equal(firstScheduledDate('2027-01-01', plan), '2027-01-03');
  assert.equal(firstScheduledDate('2026-12-25', { recurrence: 'weekdays' }), '2026-12-26');
  assert.equal(getNextDateAfterTask('2026-12-27', plan), '2026-12-29');
  assert.equal(firstScheduledDate('bad', plan), 'bad');
  assert.equal(firstScheduledDate('2026-02-31', plan), '2026-02-31');
  assert.equal(getNextDateAfterTask('2026-12-27', { recurrence: 'customDays', recurrenceDays: [20] }), '2027-01-03');
});

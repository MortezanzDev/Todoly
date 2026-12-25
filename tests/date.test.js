import test from 'node:test';
import assert from 'node:assert/strict';
import { toJalali, toGregorian, jalaliToISO, isoToJalali, jalaliMonthLength } from '../src/shared/date/jalali.js';
import { getNextDateAfterTask, getRecurrenceLabel } from '../src/features/recurrence/rules.js';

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

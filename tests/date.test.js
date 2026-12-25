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
  assert.equal(getNextDateAfterTask(jalaliToISO(1405,2,1), { recurrence: 'monthly' }), jalaliToISO(1405,3,1));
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


test('monthly recurrence follows Persian months, clamps short months and retains its anchor', () => {
  const next=(y,m,d,anchor=d)=>isoToJalali(getNextDateAfterTask(jalaliToISO(y,m,d),{recurrence:'monthly',recurrenceDay:anchor}));
  assert.deepEqual(next(1405,2,1),[1405,3,1]);
  assert.deepEqual(next(1405,6,31),[1405,7,30]);
  assert.deepEqual(next(1405,12,29,31),[1406,1,31]);
  assert.deepEqual(next(1407,11,30),[1407,12,29]);
  assert.deepEqual(next(1407,12,29,30),[1408,1,30]);
  assert.deepEqual(next(1408,11,30),[1408,12,30]);
  assert.deepEqual(next(1408,12,30,31),[1409,1,31]);
});

test('calendar conversion matches the independent Intl Persian calendar through 1408', () => {
  const formatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
  for(let timestamp=Date.UTC(2026,2,21);timestamp<Date.UTC(2030,2,21);timestamp+=86400000){
    const date=new Date(timestamp), iso=date.toISOString().slice(0,10);
    const parts=Object.fromEntries(formatter.formatToParts(date).filter(x=>['year','month','day'].includes(x.type)).map(x=>[x.type,Number(x.value)]));
    assert.deepEqual(isoToJalali(iso),[parts.year,parts.month,parts.day],iso);
    assert.equal(jalaliToISO(parts.year,parts.month,parts.day),iso);
  }
  assert.equal(jalaliMonthLength(1407,12),29);
  assert.equal(jalaliMonthLength(1408,12),30);
});

import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { icon } from '../../shared/icons/index.js';
import {
  fa,
  todayISO,
  offsetISO,
  J_MONTHS,
  isoToJalali,
  jalaliToISO,
  jalaliMonthLength,
} from '../../shared/date/jalali.js';

export function createDatePicker({ getValue, onSelect }) {
  let state = {
    open: false,
    field: 'taskDue',
    text: 'jalaliTriggerText',
    year: 1405,
    month: 1,
    selected: '',
  };
  const listeners = new Set();
  const update = (patch) => {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
  };
  const close = () => update({ open: false });
  function open(field = 'taskDue', text = 'jalaliTriggerText') {
    const selected = getValue(field) || '';
    const [year, month] = isoToJalali(selected || todayISO());
    update({ open: true, field, text, selected, year, month });
  }
  function navigate(direction) {
    let { year, month } = state;
    month += direction;
    if (month > 12) {
      month = 1;
      year++;
    }
    if (month < 1) {
      month = 12;
      year--;
    }
    update({ year, month });
  }
  function select(iso) {
    onSelect(state.field, state.text, iso);
    close();
  }
  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => state,
    open,
    close,
    navigate,
    select,
    clear: () => select(state.field === 'taskRecEnd' ? '' : todayISO()),
  };
}
function Arrow({ name }) {
  return <span className="jalali-nav-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}
function DatePicker({ controller: c }) {
  const s = useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot);
  const first = jalaliToISO(s.year, s.month, 1).split('-').map(Number);
  const start = (new Date(first[0], first[1] - 1, first[2]).getDay() + 1) % 7;
  const days = Array.from({ length: jalaliMonthLength(s.year, s.month) }, (_, i) => i + 1);
  return (
    <div
      className={'jalali-popover' + (s.open ? ' open' : '')}
      id="jalaliPopover"
      onClick={(e) => {
        if (e.target === e.currentTarget) c.close();
      }}
    >
      <div className="jalali-cal">
        <div className="jalali-head">
          <button
            type="button"
            className="jalali-nav-btn"
            onClick={() => c.navigate(-1)}
            aria-label="ماه قبل"
          >
            <Arrow name="arrow-right-02" />
          </button>
          <div className="jalali-month-title" id="jalaliMonthTitle">
            {J_MONTHS[s.month - 1]} {fa(s.year)}
          </div>
          <button type="button" className="jalali-nav-btn" onClick={() => c.navigate(1)} aria-label="ماه بعد">
            <Arrow name="arrow-left-02" />
          </button>
        </div>
        <div className="jalali-weekdays">
          {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="jalali-days" id="jalaliDays">
          {Array.from({ length: start }, (_, i) => (
            <span key={'empty' + i} className="jalali-day empty" aria-hidden="true" />
          ))}
          {days.map((d) => {
            const iso = jalaliToISO(s.year, s.month, d);
            return (
              <button
                key={iso}
                type="button"
                className={
                  'jalali-day' +
                  (iso === todayISO() ? ' today' : '') +
                  (iso === s.selected ? ' selected' : '')
                }
                onClick={() => c.select(iso)}
              >
                {fa(d)}
              </button>
            );
          })}
        </div>
        <div className="jalali-quick">
          <button type="button" onClick={() => c.select(todayISO())}>
            امروز
          </button>
          <button type="button" onClick={() => c.select(offsetISO(1))}>
            فردا
          </button>
          <button type="button" onClick={() => c.select(offsetISO(7))}>
            هفته بعد
          </button>
          <button type="button" id="jalaliClearBtn" hidden={s.field !== 'taskRecEnd'} onClick={c.clear}>
            پاک کردن
          </button>
        </div>
      </div>
    </div>
  );
}
export function mountDatePicker(container, controller) {
  const root = createRoot(container);
  flushSync(() => root.render(<DatePicker controller={controller} />));
  return root;
}

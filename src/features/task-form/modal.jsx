import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { formatPersianDate } from '../../shared/date/jalali.js';
import { icon } from '../../shared/icons/index.js';
import { Select } from '../../shared/ui/select.jsx';
const categories = ['کار', 'شخصی', 'سلامتی', 'مطالعه', 'پروژه'].map((x) => [x, x]);
const repeats = [
  ['none', 'بدون تکرار (یک‌بار)'],
  ['daily', 'هر روز'],
  ['weekdays', 'روزهای کاری (شنبه تا چهارشنبه)'],
  ['weekly', 'هفتگی'],
  ['monthly', 'ماهانه'],
  ['customDays', 'روزهای خاص هفته'],
  ['intervalDays', 'هر N روز یک‌بار'],
];
const priorities = [
  ['high', 'بالا'],
  ['med', 'متوسط'],
  ['low', 'پایین'],
];
function Glyph({ name }) {
  return <span dangerouslySetInnerHTML={{ __html: icon(name) }} />;
}
function TaskModal({ controller: c, picker }) {
  const s = useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot),
    title = useRef(null),
    heading = useRef(null),
    hint = c.hint();
  useEffect(() => {
    if (!s.open) return;
    const timer = setTimeout(
      () =>
        (matchMedia('(min-width: 641px)').matches ? title.current : heading.current)?.focus({
          preventScroll: true,
        }),
      50,
    );
    return () => clearTimeout(timer);
  }, [s.open]);
  const field = (name, e) => c.update({ [name]: e.target.value });
  return (
    <div
      className={'modal-bg' + (s.open ? ' open' : '')}
      id="taskModal"
      onClick={(e) => {
        if (e.target === e.currentTarget) c.close();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <div className="modal-head">
          <div className="modal-title" id="modalTitle" tabIndex="-1" ref={heading}>
            {s.id ? 'ویرایش تسک' : 'ثبت تسک جدید'}
          </div>
          <button type="button" className="icon-act close-button" aria-label="بستن" onClick={() => c.close()}>
            <svg className="close-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
              <path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <form onSubmit={c.save}>
          <input type="hidden" id="taskId" value={s.id} />
          <input type="hidden" id="taskDue" value={s.dueDate} />
          <div className="field">
            <label htmlFor="taskTitle">عنوان تسک *</label>
            <input
              ref={title}
              type="text"
              className="input"
              id="taskTitle"
              placeholder="مثلاً: دویدن صبحگاهی"
              required
              value={s.title}
              onChange={(e) => field('title', e)}
            />
          </div>
          <div className="row-2">
            <div className="field">
              <label htmlFor="taskCat-button">دسته‌بندی</label>
              <Select
                id="taskCat"
                label="دسته‌بندی"
                options={categories}
                value={s.category}
                onChange={(v) => c.update({ category: v })}
              />
            </div>
            <div className="field">
              <label htmlFor="taskRepeat-button">تکرار دوره‌ای</label>
              <Select
                id="taskRepeat"
                label="تکرار دوره‌ای"
                options={repeats}
                value={s.recurrence}
                onChange={(v) => c.update({ recurrence: v })}
              />
            </div>
          </div>
          <div
            className="field"
            id="customDaysField"
            style={{ display: s.recurrence === 'customDays' ? 'block' : 'none' }}
          >
            <label>روزهای هفته را انتخاب کنید (حداقل یک مورد)</label>
            <div className="day-chips" id="customDayChips">
              {['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((day, i) => (
                <button
                  type="button"
                  key={i}
                  className={'day-chip' + (s.days.includes(i) ? ' active' : '')}
                  data-idx={i}
                  onClick={() =>
                    c.update({ days: s.days.includes(i) ? s.days.filter((d) => d !== i) : [...s.days, i] })
                  }
                >
                  {day}
                </button>
              ))}
            </div>
          </div>
          <p id="recurrenceHint" className="mb-3 text-sm text-ui-secondary" hidden={!hint.text}>
            {hint.text}
          </p>
          <button
            type="button"
            id="alignRecurrenceDate"
            className="btn btn-ghost !mb-3"
            hidden={!hint.align}
            onClick={c.align}
          >
            تنظیم سررسید طبق روزهای تکرار
          </button>
          <div
            className="field"
            id="intervalField"
            style={{ display: s.recurrence === 'intervalDays' ? 'block' : 'none' }}
          >
            <label htmlFor="taskInterval">تکرار هر چند روز؟</label>
            <input
              type="number"
              className="input"
              id="taskInterval"
              min="2"
              max="365"
              value={s.interval}
              onChange={(e) => field('interval', e)}
            />
          </div>
          <div className="row-2">
            <div className="field">
              <label htmlFor="taskPrio-button">اولویت</label>
              <Select
                id="taskPrio"
                label="اولویت"
                options={priorities}
                value={s.priority}
                onChange={(v) => c.update({ priority: v })}
              />
            </div>
            <div className="field">
              <label>تاریخ انجام</label>
              <button
                type="button"
                className="jalali-trigger"
                onClick={() => picker.open('taskDue', 'jalaliTriggerText')}
              >
                <span id="jalaliTriggerText">{formatPersianDate(s.dueDate)}</span>
                <Glyph name="calendar" />
              </button>
            </div>
          </div>
          <details
            className="task-extra"
            id="taskExtra"
            open={s.extra}
            onToggle={(e) => {
              if (e.currentTarget.open !== s.extra) c.update({ extra: e.currentTarget.open });
            }}
          >
            <summary>
              <span>جزئیات بیشتر</span>
              <small>توضیحات و زیرتسک‌ها</small>
            </summary>
            <div className="task-extra-body">
              <div className="field">
                <label htmlFor="taskDesc">توضیحات کوتاه</label>
                <input
                  type="text"
                  className="input"
                  id="taskDesc"
                  placeholder="اختیاری..."
                  value={s.desc}
                  onChange={(e) => field('desc', e)}
                />
              </div>
              <div
                className="field"
                id="recurrenceEndField"
                style={{ display: s.recurrence === 'none' ? 'none' : 'block' }}
              >
                <label>پایان تکرار (اختیاری)</label>
                <input type="hidden" id="taskRecEnd" value={s.end} />
                <button
                  type="button"
                  className="jalali-trigger"
                  onClick={() => picker.open('taskRecEnd', 'recEndTriggerText')}
                >
                  <span id="recEndTriggerText">{s.end ? formatPersianDate(s.end) : 'بدون پایان'}</span>
                  <Glyph name="calendar" />
                </button>
              </div>
              <div className="field">
                <label htmlFor="subInput">زیرتسک‌ها (چک‌لیست)</label>
                <div className="sub-add-row">
                  <input
                    type="text"
                    className="input"
                    id="subInput"
                    placeholder="عنوان زیرتسک..."
                    value={s.subInput}
                    onChange={(e) => field('subInput', e)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        c.addSub();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-ghost" data-add-sub onClick={c.addSub}>
                    افزودن
                  </button>
                </div>
                <div className="draft-list" id="draftList">
                  {s.subtasks.map((sub, i) => (
                    <div className="draft-item" key={sub.id}>
                      <span>• {sub.title}</span>
                      <button
                        type="button"
                        className="!bg-transparent !bg-none !border-0 !border-none !text-ui-danger !cursor-pointer"
                        aria-label="حذف زیرتسک"
                        onClick={() => c.update({ subtasks: s.subtasks.filter((_, j) => i !== j) })}
                      >
                        <Glyph name="trash" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </details>
          <div className="field" id="recurrenceEditScope" hidden={!s.showScope}>
            <label htmlFor="taskEditScope-button">دامنهٔ تغییر</label>
            <Select
              id="taskEditScope"
              label="دامنهٔ تغییر"
              options={[
                ['one', 'فقط همین نوبت'],
                ['series', 'این نوبت و سری بعدی'],
              ]}
              value={s.scope}
              onChange={(v) => c.update({ scope: v })}
            />
          </div>
          <div className="task-form-actions">
            <button type="submit" className="btn btn-primary">
              ذخیره
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => c.close()}>
              انصراف
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
export function mountTaskModal(container, controller, picker) {
  const root = createRoot(container);
  flushSync(() => root.render(<TaskModal controller={controller} picker={picker} />));
  return root;
}

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AppStoreProvider, useAppState } from '../app-state/react.jsx';
import { formatPersianDate } from '../../shared/date/jalali.js';
import { icon } from '../../shared/icons/index.js';
function PomodoroPage({ controller, actions }) {
  const { tasks = [] } = useAppState();
  const { total, left, running, selected } = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  const [open, setOpen] = useState(false),
    picker = useRef(null),
    button = useRef(null),
    list = useRef(null);
  const active = tasks.filter((task) => !task.completed),
    options = ['', ...active.map((task) => task.title)];
  const value = options.includes(selected) ? selected : '';
  useEffect(() => {
    if (selected && !active.some((task) => task.title === selected)) controller.select('');
  }, [tasks, selected, controller]);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!picker.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  function choose(v) {
    controller.select(v);
    setOpen(false);
    button.current?.focus();
  }
  function keyOption(e) {
    const items = [...list.current.querySelectorAll('[role=option]')],
      i = items.indexOf(e.currentTarget);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      items[
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? items.length - 1
            : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      ]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      button.current?.focus();
    }
  }
  const c = 2 * Math.PI * 96,
    time = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  return (
    <>
      <div className="page-head mb-[18px] flex flex-wrap items-center justify-between gap-[14px]">
        <div>
          <h1 className="page-title">پومودورو</h1>
          <p className="page-desc">تایمر تمرکز</p>
        </div>
      </div>
      <div className="pomodoro-layout">
        <div className="card pomo-stage flex min-w-0 flex-col rounded-[var(--radius)] border border-solid border-ui-border bg-ui-card p-[18px]">
          <div className="pomo-modes" id="pomoModes">
            {[25, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={'pomo-mode' + (total === n * 60 ? ' active' : '')}
                data-min={n}
                onClick={() => controller.mode(n)}
              >
                {n === 25 ? 'تمرکز ۲۵ دقیقه' : 'استراحت ۵ دقیقه'}
              </button>
            ))}
          </div>
          <div className="pomo-ring-zone">
            <div className="pomo-ring-wrap">
              <svg id="pomoRingSvg" viewBox="-14 -14 248 248">
                <circle cx="110" cy="110" r="96" fill="none" stroke="#1b2028" strokeWidth="7" />
                <circle
                  cx="110"
                  cy="110"
                  r="96"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={c.toFixed(1)}
                  strokeDashoffset={(c * (1 - left / total)).toFixed(1)}
                  transform="rotate(-90 110 110)"
                  style={{
                    transition: 'stroke-dashoffset .35s linear, stroke .3s',
                    filter: 'drop-shadow(0 0 8px var(--accent-glow))',
                  }}
                />
              </svg>
              <div className="!absolute !text-center">
                <div className="pomo-time" id="pomoTimeDisplay">
                  {time}
                </div>
                <div className="pomo-status" id="pomoStatusText">
                  {running ? (total < 900 ? 'در حال استراحت...' : 'در حال تمرکز...') : 'آماده شروع'}
                </div>
              </div>
            </div>
          </div>
          <div className="pomo-action-stack">
            <div className="pomo-picker" id="pomoPicker" ref={picker}>
              <button
                ref={button}
                type="button"
                className="pomo-picker-button"
                id="pomoPickerButton"
                role="combobox"
                aria-label="انتخاب تسک برای تمرکز"
                aria-expanded={open}
                aria-controls="pomoPickerList"
                aria-haspopup="listbox"
                onClick={() => setOpen(!open)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    setOpen(true);
                    setTimeout(
                      () => list.current?.querySelector('[aria-selected=true]')?.focus(),
                      0,
                    );
                  } else if (e.key === 'Escape') {
                    setOpen(false);
                  }
                }}
              >
                <span id="pomoSelectedLabel">{value || 'بدون اتصال به تسک خاص'}</span>
                <span dangerouslySetInnerHTML={{ __html: icon('arrow-down-02') }} />
              </button>
              <div
                ref={list}
                id="pomoPickerList"
                className="pomo-picker-list"
                role="listbox"
                aria-label="تسک‌های قابل انتخاب"
                hidden={!open}
              >
                {options.map((o, i) => (
                  <button
                    key={i}
                    type="button"
                    className="pomo-option"
                    role="option"
                    aria-selected={o === value}
                    onClick={() => choose(o)}
                    onKeyDown={keyOption}
                  >
                    <span>{o || 'بدون اتصال به تسک خاص'}</span>
                    {o === value && (
                      <span className="pomo-option-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="pomo-controls">
              <button
                className="btn btn-primary"
                id="pomoStartBtn"
                onClick={() => controller.toggle()}
              >
                {running ? 'توقف موقت' : 'شروع تمرکز'}
              </button>
              <button className="btn btn-ghost" onClick={() => controller.reset()}>
                ریست
              </button>
            </div>
          </div>
        </div>
        <div className="card focus-queue flex min-w-0 flex-col rounded-[var(--radius)] border border-solid border-ui-border bg-ui-card p-[18px]">
          <div className="card-head mb-[14px] flex flex-wrap items-center justify-between gap-[8px]">
            <div>
              <div className="card-title flex items-center gap-[7px] text-[length:0.85rem] font-semibold text-ui-text">
                تسک‌های آماده تمرکز
              </div>
              <div className="card-sub">یکی از تسک‌ها را برای این نوبت انتخاب کن.</div>
            </div>
          </div>
          <div id="focusQueueList" className="focus-queue-list">
            {active.length ? (
              active.slice(0, 5).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={'focus-task' + (value === task.title ? ' selected' : '')}
                  aria-pressed={value === task.title}
                  onClick={() => {
                    controller.select(task.title);
                    actions.toast('تسک برای تمرکز انتخاب شد');
                  }}
                >
                  <strong>{task.title}</strong>
                  <span>
                    {[task.category || 'کار', task.dueDate ? formatPersianDate(task.dueDate) : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </button>
              ))
            ) : (
              <div className="focus-empty">تسک بازی نداری؛ از همه تسک‌ها یک تسک اضافه کن.</div>
            )}
          </div>
          <button className="btn btn-ghost focus-all" onClick={actions.showTasks}>
            مشاهده همه تسک‌ها
          </button>
        </div>
      </div>
    </>
  );
}
export function mountPomodoroPage(container, store, controller, actions) {
  const root = createRoot(container);
  flushSync(() =>
    root.render(
      <AppStoreProvider store={store}>
        <PomodoroPage controller={controller} actions={actions} />
      </AppStoreProvider>,
    ),
  );
  return root;
}

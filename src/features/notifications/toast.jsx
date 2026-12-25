import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { icon } from '../../shared/icons/index.js';
let snapshot = {
  visible: false,
  message: '',
  actionLabel: null,
  actionFn: null,
  duration: 2300,
  type: 'info',
  id: 0,
};
const listeners = new Set();
let timer;
const publish = (next) => {
  snapshot = next;
  listeners.forEach((fn) => fn());
};
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function dismissToast() {
  clearTimeout(timer);
  publish({ ...snapshot, visible: false, actionFn: null });
}
export function showToast(message, actionLabel = null, actionFn = null, duration = 2300) {
  const type = actionFn
    ? 'undo'
    : /خطا|نامعتبر|ذخیره نشد|پر است/.test(message)
      ? 'error'
      : /حداقل|بنویس|انتخاب کنید|ابتدا|باید|وجود ندارد|انتخاب نشده/.test(message)
        ? 'warning'
        : /ذخیره شد|تکمیل شد|انجام شد|بازگردانی شد|بازیابی شد|اضافه شد|ثبت شد|دانلود شد/.test(message)
          ? 'success'
          : 'info';
  clearTimeout(timer);
  publish({ visible: true, message, actionLabel, actionFn, duration, type, id: snapshot.id + 1 });
  timer = setTimeout(dismissToast, duration);
}
function Toast() {
  const s = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
  const names = {
    undo: 'refresh-circle',
    error: 'danger',
    warning: 'warning-2',
    success: 'tick-circle',
    info: 'info-circle',
  };
  return (
    <div
      className={'toast' + (s.visible ? ' show' : '')}
      id="toast"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-variant={s.type}
    >
      <span
        className="toast-mark"
        id="toastMark"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: icon(names[s.type]) }}
      />
      <span id="toastMsg">{s.message}</span>
      <button
        type="button"
        className="toast-action"
        id="toastAction"
        style={{ display: s.actionFn && s.actionLabel ? 'inline-flex' : 'none' }}
        onClick={() => {
          const fn = s.actionFn;
          dismissToast();
          fn?.();
        }}
      >
        {s.actionLabel}
      </button>
      <button
        type="button"
        className="toast-close"
        id="toastClose"
        aria-label="بستن اعلان"
        onClick={dismissToast}
      >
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
      <div className="toast-track" aria-hidden="true">
        <div
          key={s.id}
          className="toast-progress"
          id="toastProgress"
          style={{ animation: s.visible ? `toast-countdown ${s.duration}ms linear forwards` : 'none' }}
        />
      </div>
    </div>
  );
}
export function mountToast(container) {
  const root = createRoot(container);
  flushSync(() => root.render(<Toast />));
  return root;
}

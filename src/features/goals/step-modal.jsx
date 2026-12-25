import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
export function createGoalStepController({ getState, commit, confirm, toast, feedback }) {
  let s = { open: false, id: null, title: '' },
    returnFocus = null;
  const listeners = new Set(),
    update = (patch) => {
      s = { ...s, ...patch };
      listeners.forEach((fn) => fn());
    };
  function open(id) {
    if (!(getState().goals || []).some((g) => g.id === id)) return;
    returnFocus = document.activeElement;
    update({ open: true, id, title: '' });
  }
  function close(force = false) {
    if (!s.open) return;
    if (!force && s.title.trim()) {
      confirm('عنوان قدم ذخیره نشده است. از فرم خارج می‌شوی؟', () => close(true), { kind: 'discard' });
      return;
    }
    update({ open: false, id: null, title: '' });
    if (returnFocus?.isConnected) returnFocus.focus();
    returnFocus = null;
  }
  function save(e) {
    e.preventDefault();
    const value = s.title.trim(),
      goal = (getState().goals || []).find((g) => g.id === s.id);
    if (!goal) {
      close();
      toast('هدف پیدا نشد');
      return;
    }
    if (!value) {
      toast('عنوان قدم را بنویس');
      return;
    }
    if (
      commit(() => {
        goal.steps ||= [];
        goal.steps.push({
          id: 'step_' + Date.now() + Math.random().toString(36).slice(2, 6),
          title: value,
          done: false,
        });
      })
    ) {
      feedback('save');
      close(true);
      toast('قدم اضافه شد');
    }
  }
  return {
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => s,
    update,
    open,
    close,
    save,
    dirty: () => s.open && !!s.title.trim(),
  };
}
function GoalStepModal({ controller: c }) {
  const s = useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot),
    input = useRef(null);
  useEffect(() => {
    if (s.open) {
      const t = setTimeout(() => input.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [s.open]);
  return (
    <div
      className={'modal-bg' + (s.open ? ' open' : '')}
      id="goalStepModal"
      onClick={(e) => {
        if (e.target === e.currentTarget) c.close();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="goalStepModalTitle">
        <div className="modal-head">
          <div className="modal-title" id="goalStepModalTitle">
            افزودن قدم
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
          <div className="field">
            <label htmlFor="goalStepTitle">عنوان قدم</label>
            <input
              ref={input}
              className="input"
              id="goalStepTitle"
              maxLength="300"
              placeholder="مثلاً انتخاب کتاب"
              required
              value={s.title}
              onChange={(e) => c.update({ title: e.target.value })}
            />
          </div>
          <div className="task-form-actions">
            <button type="submit" className="btn btn-primary">
              افزودن قدم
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
export function mountGoalStepModal(container, controller) {
  const root = createRoot(container);
  flushSync(() => root.render(<GoalStepModal controller={controller} />));
  return root;
}

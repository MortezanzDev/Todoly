import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
export function createProfile({
  getState,
  persist,
  syncSettingsInputs,
  showToast,
  playFeedback,
  requestConfirmation,
}) {
  let snap = { open: false, name: '', handle: '', goal: '5' },
    initial = '';
  const listeners = new Set(),
    update = (patch) => {
      snap = { ...snap, ...patch };
      listeners.forEach((fn) => fn());
    },
    fields = () => JSON.stringify([snap.name, snap.handle, snap.goal]);
  function openProfileModal() {
    const s = getState().settings;
    const name = s.userName || 'کاربر',
      handle = s.userHandle || '@user',
      goal = String(s.dailyGoal || 5);
    initial = JSON.stringify([name, handle, goal]);
    update({ open: true, name, handle, goal });
  }
  function profileDraftDirty() {
    return snap.open && fields() !== initial;
  }
  function closeProfileModal(force = false) {
    if (!snap.open) return true;
    if (!force && profileDraftDirty()) {
      requestConfirmation(
        'تغییرات پروفایل ذخیره نشده است. از فرم خارج می‌شوی؟',
        () => closeProfileModal(true),
        { kind: 'discard' },
      );
      return false;
    }
    update({ open: false });
    initial = '';
    return true;
  }
  function saveProfileModal(e) {
    e.preventDefault();
    const name = snap.name.trim() || 'کاربر';
    let handle = snap.handle.trim() || '@user';
    if (!handle.startsWith('@')) handle = '@' + handle;
    const goal = Math.max(1, parseInt(snap.goal, 10) || 5),
      prev = { ...getState().settings };
    Object.assign(getState().settings, { userName: name, userHandle: handle, dailyGoal: goal });
    if (!persist(true)) {
      Object.assign(getState().settings, prev);
      return;
    }
    syncSettingsInputs();
    closeProfileModal(true);
    playFeedback('save');
    showToast('پروفایل ذخیره شد');
  }
  return {
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => snap,
    update,
    openProfileModal,
    closeProfileModal,
    saveProfileModal,
    profileDraftDirty,
  };
}
function ProfileModal({ controller: c }) {
  const s = useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot),
    name = useRef(null);
  useEffect(() => {
    if (s.open) {
      const t = setTimeout(() => name.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [s.open]);
  return (
    <div
      className={'modal-bg' + (s.open ? ' open' : '')}
      id="profileModal"
      onClick={(e) => {
        if (e.target === e.currentTarget) c.closeProfileModal();
      }}
    >
      <div className="modal !max-w-[420px]" role="dialog" aria-modal="true" aria-label="ویرایش پروفایل">
        <div className="modal-head">
          <div className="modal-title">ویرایش پروفایل</div>
          <button
            type="button"
            className="icon-act close-button"
            aria-label="بستن"
            onClick={() => c.closeProfileModal()}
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
        </div>
        <form onSubmit={c.saveProfileModal}>
          <div className="field">
            <label htmlFor="profName">نام نمایشی شما *</label>
            <input
              ref={name}
              type="text"
              className="input"
              id="profName"
              placeholder="مثلاً: آرمان راد"
              required
              value={s.name}
              onChange={(e) => c.update({ name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="profHandle">نام کاربری (Handle)</label>
            <input
              type="text"
              className="input"
              id="profHandle"
              dir="ltr"
              placeholder="@armanrad"
              value={s.handle}
              onChange={(e) => c.update({ handle: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="profGoal">هدف تسک‌های روزانه</label>
            <input
              type="number"
              className="input"
              id="profGoal"
              min="1"
              max="50"
              value={s.goal}
              onChange={(e) => c.update({ goal: e.target.value })}
            />
          </div>
          <div className="!flex !justify-end !gap-[8px] !mt-[16px]">
            <button type="button" className="btn btn-ghost" onClick={() => c.closeProfileModal()}>
              انصراف
            </button>
            <button type="submit" className="btn btn-primary">
              ذخیره پروفایل
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
export function mountProfileModal(container, controller) {
  const root = createRoot(container);
  flushSync(() => root.render(<ProfileModal controller={controller} />));
  return root;
}

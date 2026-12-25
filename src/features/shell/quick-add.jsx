import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { icon } from '../../shared/icons/index.js';

const options = [
  { id: 'task', title: 'تسک جدید', description: 'یه کار تازه به برنامه‌ات اضافه کن', icon: 'task-square', primary: true },
  { id: 'goal', title: 'هدف جدید', description: 'برای چیزهای مهم‌تر برنامه بریز', icon: 'flag' },
  { id: 'note', title: 'یادداشت جدید', description: 'ایده‌ها و فکرهات رو ثبت کن', icon: 'note-text' },
  { id: 'routine', title: 'روتین جدید', description: 'کارهای تکراری رو یک‌جا بساز', icon: 'repeat-arrow' },
];

/** A mobile-only creation menu. Existing forms remain the source of truth. */
export function QuickAddSheet({ onClose, onSelect, triggerRef }) {
  const dialogRef = useRef(null);
  const restoreFocus = useRef(true);

  useEffect(() => {
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dialog = dialogRef.current;
    dialog?.querySelector('[data-quick-add-option="task"]')?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      } else if (event.key === 'Tab') {
        const buttons = [...dialog.querySelectorAll('button:not([disabled])')];
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = oldOverflow;
      if (restoreFocus.current) triggerRef.current?.focus({ preventScroll: true });
    };
  }, [onClose, triggerRef]);

  return createPortal(
    <div className="quick-add-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="quick-add-sheet" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="quick-add-title" aria-describedby="quick-add-description" dir="rtl">
        <div className="quick-add-handle" aria-hidden="true" />
        <div className="quick-add-heading">
          <div>
            <p className="quick-add-eyebrow">یه شروع تازه</p>
            <h2 id="quick-add-title">چی می‌خوای اضافه کنی؟</h2>
            <p id="quick-add-description">یکی رو انتخاب کن و شروع کن.</p>
          </div>
          <button type="button" className="quick-add-close" aria-label="بستن منوی افزودن" onClick={onClose}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="quick-add-options">
          {options.map(option => (
            <button key={option.id} type="button" data-quick-add-option={option.id} className={'quick-add-option' + (option.primary ? ' is-primary' : '')} onClick={() => { restoreFocus.current = false; onSelect(option.id); }}>
              <span className="quick-add-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(option.icon) }} />
              <span className="quick-add-copy"><strong>{option.title}</strong><span>{option.description}</span></span>
              <span className="quick-add-arrow" aria-hidden="true">←</span>
            </button>
          ))}
        </div>
      </section>
    </div>, document.body,
  );
}

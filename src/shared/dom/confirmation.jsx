import React, { useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

let root = null;
let pending = null;
function Confirmation({ request }) {
  const cancelRef = useRef(null),
    acceptRef = useRef(null);
  const { message, kind, acceptLabel } = request;
  const title =
    kind === 'danger' ? 'عملیات غیرقابل بازگشت' : kind === 'delete' ? 'تأیید حذف' : 'تغییرات ذخیره‌نشده';
  const action =
    acceptLabel ||
    (kind === 'danger' ? 'بله، ادامه بده' : kind === 'delete' ? 'بله، حذف کن' : 'خروج بدون ذخیره');
  useLayoutEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        finish(false);
      } else if (event.key === 'Tab') {
        event.preventDefault();
        (document.activeElement === cancelRef.current ? acceptRef.current : cancelRef.current)?.focus();
      }
    }
    document.addEventListener('keydown', onKey, true);
    cancelRef.current?.focus({ preventScroll: true });
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div
      id="confirmationDialog"
      className="confirmation-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) finish(false);
      }}
    >
      <div
        className="confirmation-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmationTitle"
        aria-describedby="confirmationMessage"
        dir="rtl"
      >
        <div className="confirmation-mark" aria-hidden="true">
          !
        </div>
        <h2 id="confirmationTitle">{title}</h2>
        <p id="confirmationMessage">{message}</p>
        <div className="confirmation-actions">
          <button
            ref={cancelRef}
            type="button"
            className="btn btn-ghost"
            data-confirm-cancel
            onClick={() => finish(false)}
          >
            انصراف
          </button>
          <button
            ref={acceptRef}
            type="button"
            className="btn confirmation-accept"
            data-confirm-accept
            onClick={() => finish(true)}
          >
            {action}
          </button>
        </div>
      </div>
    </div>
  );
}
function finish(approved) {
  const request = pending;
  if (!request) return;
  pending = null;
  flushSync(() => root.render(null));
  if (request.previousFocus?.isConnected) request.previousFocus.focus({ preventScroll: true });
  if (approved) request.onConfirm();
  else request.onCancel?.();
}
/** Accessible in-app confirmation for destructive actions and unsaved drafts. */
export function requestConfirmation(message, onConfirm, { kind = 'discard', onCancel, acceptLabel } = {}) {
  if (pending) return;
  if (!root) {
    const container = document.createElement('div');
    container.id = 'confirmation-react-root';
    document.body.append(container);
    root = createRoot(container);
  }
  pending = { message, onConfirm, onCancel, kind, acceptLabel, previousFocus: document.activeElement };
  flushSync(() => root.render(<Confirmation request={pending} />));
}

/** Accessible in-app confirmation for destructive actions and unsaved drafts. */
export function requestConfirmation(message, onConfirm, { kind = 'discard', onCancel, acceptLabel } = {}) {
  if (document.getElementById('confirmationDialog')) return;
  const previousFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.id = 'confirmationDialog';
  overlay.className = 'confirmation-backdrop';
  const title = kind === 'danger' ? 'عملیات غیرقابل بازگشت' : kind === 'delete' ? 'تأیید حذف' : 'تغییرات ذخیره‌نشده';
  const action = acceptLabel || (kind === 'danger' ? 'بله، ادامه بده' : kind === 'delete' ? 'بله، حذف کن' : 'خروج بدون ذخیره');
  overlay.innerHTML = `<div class="confirmation-card" role="dialog" aria-modal="true" aria-labelledby="confirmationTitle" aria-describedby="confirmationMessage" dir="rtl"><div class="confirmation-mark" aria-hidden="true">!</div><h2 id="confirmationTitle"></h2><p id="confirmationMessage"></p><div class="confirmation-actions"><button type="button" class="btn btn-ghost" data-confirm-cancel>انصراف</button><button type="button" class="btn confirmation-accept" data-confirm-accept></button></div></div>`;
  overlay.querySelector('#confirmationTitle').textContent = title;
  overlay.querySelector('#confirmationMessage').textContent = message;
  overlay.querySelector('[data-confirm-accept]').textContent = action;
  const cancel = overlay.querySelector('[data-confirm-cancel]');
  const accept = overlay.querySelector('[data-confirm-accept]');
  const finish = approved => {
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    if (approved) onConfirm(); else onCancel?.();
  };
  const onKey = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); finish(false); }
    else if (event.key === 'Tab') { event.preventDefault(); (document.activeElement === cancel ? accept : cancel).focus(); }
  };
  cancel.addEventListener('click', () => finish(false));
  accept.addEventListener('click', () => finish(true));
  overlay.addEventListener('click', event => { if (event.target === overlay) finish(false); });
  document.addEventListener('keydown', onKey, true);
  document.body.append(overlay);
  cancel.focus({ preventScroll: true });
}

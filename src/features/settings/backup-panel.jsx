import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

// The rest of Settings is still managed by the legacy app. Keep this island
// mounted when its route is detached so the same file input keeps working.
export function BackupPanel({ onExport, onImport, onReset }) {
  return <>
    <div className="card-head mb-[14px] flex flex-wrap items-center justify-between gap-[8px]">
      <div className="card-title flex items-center gap-[7px] text-[length:0.85rem] font-semibold text-ui-text">پشتیبان‌گیری واقعی (JSON)</div>
    </div>
    <p className="!text-[0.8rem] !text-ui-secondary !mb-[14px]">
      اطلاعات شما در <code>localStorage</code> مرورگر ذخیره می‌شود و با بستن مرورگر پاک نمی‌شود.
    </p>
    <div className="!flex !gap-[8px] !flex-wrap">
      <button className="btn btn-primary" type="button" onClick={onExport}>دانلود فایل پشتیبان</button>
      <label className="btn btn-ghost !cursor-pointer">
        بازیابی از فایل
        <input type="file" accept=".json" style={{ display: 'none' }} onChange={event => onImport({ target: event.target })} />
      </label>
      <button className="btn btn-ghost !text-ui-danger !border-[rgba(239,68,68,0.3)]" type="button" onClick={onReset}>حذف کامل داده‌ها</button>
    </div>
  </>;
}

export function mountBackupPanel(container, actions) {
  if (!container) throw new Error('Settings backup panel container not found');
  const root = createRoot(container);
  // initializeTodoly accesses settings synchronously during boot.
  flushSync(() => root.render(<BackupPanel {...actions} />));
  return root;
}

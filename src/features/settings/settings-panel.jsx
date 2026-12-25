import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { icon } from '../../shared/icons/index.js';
import { BackupPanel } from './backup-panel.jsx';

const card = 'card flex min-w-0 flex-col rounded-[var(--radius)] border border-solid border-ui-border bg-ui-card p-[18px]';
const cardHead = 'card-head mb-[14px] flex flex-wrap items-center justify-between gap-[8px]';
const cardTitle = 'card-title flex items-center gap-[7px] text-[length:0.85rem] font-semibold text-ui-text';

function ProfileSettings({ onSave }) {
  return <div className={card}>
    <div className={cardHead}><div className={cardTitle}>پروفایل و هدف روزانه</div></div>
    <div className="field"><label htmlFor="setName">نام نمایشی</label><input type="text" className="input" id="setName" /></div>
    <div className="field"><label htmlFor="setHandle">نام کاربری (Handle)</label><input type="text" className="input" id="setHandle" dir="ltr" /></div>
    <div className="field"><label htmlFor="setGoal">هدف تسک‌های روزانه</label><input type="number" className="input" id="setGoal" min="1" max="50" /></div>
    <div className="field"><label htmlFor="toastDuration">مدت نمایش پیام‌ها</label><select className="select" id="toastDuration" defaultValue="2300"><option value="2300">کوتاه</option><option value="4000">متوسط</option><option value="6000">طولانی</option></select></div>
    <div className="field"><label htmlFor="backupFrequency">یادآوری پشتیبان‌گیری</label><select className="select" id="backupFrequency" defaultValue="off"><option value="off">خاموش</option><option value="daily">روزانه</option><option value="weekly">هفتگی</option><option value="monthly">ماهانه</option></select><p className="card-sub">یادآوری فقط هنگام باز بودن برنامه نمایش داده می‌شود.</p></div>
    <button className="btn btn-primary" type="button" onClick={onSave}>ذخیره تنظیمات</button>
  </div>;
}

function AppearanceSettings({ onRandom, onResetTheme, onAppearance, onSound }) {
  return <div className={`${card} !mt-[14px]`}>
    <div className={cardHead}><div><div className={cardTitle}>رنگ و ظاهر</div><div className="card-sub !mt-[4px]">ظاهر برنامه را مطابق سلیقه‌ات تنظیم کن.</div></div></div>
    <div className="appearance-compact"><div className="appearance-controls">
      <button type="button" className="btn btn-primary" onClick={onRandom}>رنگ تصادفی</button>
      <button type="button" className="btn btn-ghost" onClick={onResetTheme}>رنگ پیش‌فرض</button>
    </div><div className="appearance-modes" role="group" aria-label="حالت نمایش">
      {[["light","روشن","sun"],["dark","تاریک","moon"],["system","هماهنگ با دستگاه","monitor"]].map(([mode,label,name]) => <button key={mode} type="button" data-appearance-mode={mode} onClick={() => onAppearance(mode)} title={label} aria-label={label} aria-pressed="false" dangerouslySetInnerHTML={{__html:icon(name)}} />)}
    </div></div>
    <label className="sound-toggle"><span>صداهای ملایم <small>برای تسک‌ها، هدف‌ها، یادداشت‌ها و تایمر</small></span><span className="sound-switch"><input type="checkbox" role="switch" id="soundEnabled" onChange={e => onSound(e.target.checked)} aria-label="صداهای ملایم" /><span className="sound-switch-track" aria-hidden="true"></span></span></label>
  </div>;
}

export function SettingsPanel({ actions }) {
  return <>
    <div className="page-head mb-[18px] flex flex-wrap items-center justify-between gap-[14px]"><div><h1 className="page-title">تنظیمات و پشتیبان‌گیری</h1><p className="page-desc">مدیریت پروفایل، ظاهر و داده‌های محلی</p></div></div>
    <div className="grid-top mb-[14px] grid grid-cols-[280px_minmax(0,1fr)] gap-[14px] max-[980px]:grid-cols-1">
      <ProfileSettings onSave={actions.onSave} />
      <div id="settings-backup-root" className={card}><BackupPanel onExport={actions.onExport} onImport={actions.onImport} onReset={actions.onReset} /></div>
    </div>
    <AppearanceSettings onRandom={actions.onRandom} onResetTheme={actions.onResetTheme} onAppearance={actions.onAppearance} onSound={actions.onSound} />
  </>;
}

// Mount once, before the legacy controller wires its uncontrolled form fields.
export function mountSettingsPanel(container, actions) {
  if (!container) throw new Error('Settings container not found');
  const root = createRoot(container);
  flushSync(() => root.render(<SettingsPanel actions={actions} />));
  return root;
}

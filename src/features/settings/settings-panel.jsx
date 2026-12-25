import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Select } from '../../shared/ui/select.jsx';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { icon } from '../../shared/icons/index.js';
import { BackupPanel } from './backup-panel.jsx';

const card =
  'card flex min-w-0 flex-col rounded-[var(--radius)] border border-solid border-ui-border bg-ui-card p-[18px]';
const cardHead = 'card-head mb-[14px] flex flex-wrap items-center justify-between gap-[8px]';
const cardTitle = 'card-title flex items-center gap-[7px] text-[length:0.85rem] font-semibold text-ui-text';

function ProfileSettings({ controller: c }) {
  const s = useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot);
  return (
    <div className={card}>
      <div className={cardHead}>
        <div className={cardTitle}>پروفایل و هدف روزانه</div>
      </div>
      <div className="field">
        <label htmlFor="setName">نام نمایشی</label>
        <input
          type="text"
          className="input"
          id="setName"
          value={s.name}
          onChange={(e) => c.update({ name: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor="setHandle">نام کاربری (Handle)</label>
        <input
          type="text"
          className="input"
          id="setHandle"
          dir="ltr"
          value={s.handle}
          onChange={(e) => c.update({ handle: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor="setGoal">هدف تسک‌های روزانه</label>
        <input
          type="number"
          className="input"
          id="setGoal"
          min="1"
          max="50"
          value={s.goal}
          onChange={(e) => c.update({ goal: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor="toastDuration-button">مدت نمایش پیام‌ها</label>
        <Select
          id="toastDuration"
          label="مدت نمایش پیام‌ها"
          value={s.duration}
          onChange={(v) => c.update({ duration: v })}
          options={[
            ['2300', 'کوتاه'],
            ['4000', 'متوسط'],
            ['6000', 'طولانی'],
          ]}
        />
      </div>
      <div className="field">
        <label htmlFor="backupFrequency-button">یادآوری پشتیبان‌گیری</label>
        <Select
          id="backupFrequency"
          label="یادآوری پشتیبان‌گیری"
          value={s.frequency}
          onChange={(v) => c.update({ frequency: v })}
          options={[
            ['off', 'خاموش'],
            ['daily', 'روزانه'],
            ['weekly', 'هفتگی'],
            ['monthly', 'ماهانه'],
          ]}
        />
        <p className="card-sub">یادآوری فقط هنگام باز بودن برنامه نمایش داده می‌شود.</p>
      </div>
      <button className="btn btn-primary" type="button" onClick={c.save}>
        ذخیره تنظیمات
      </button>
    </div>
  );
}

function AppearanceSettings({ onRandom, onResetTheme, onAppearance, onSound }) {
  const [mode, setMode] = useState(() => localStorage.getItem('todoly_appearance_v1') || 'dark');
  const [sound, setSound] = useState(() => localStorage.getItem('todoly_sound_v2') !== 'false');
  useEffect(() => {
    const appearance = (e) => setMode(e.detail);
    const soundChange = (e) => setSound(e.detail);
    window.addEventListener('todoly:appearance', appearance);
    window.addEventListener('todoly:sound', soundChange);
    return () => {
      window.removeEventListener('todoly:appearance', appearance);
      window.removeEventListener('todoly:sound', soundChange);
    };
  }, []);
  return (
    <div className={`${card} !mt-[14px]`}>
      <div className={cardHead}>
        <div>
          <div className={cardTitle}>رنگ و ظاهر</div>
          <div className="card-sub !mt-[4px]">ظاهر برنامه را مطابق سلیقه‌ات تنظیم کن.</div>
        </div>
      </div>
      <div className="appearance-compact">
        <div className="appearance-controls">
          <button type="button" className="btn btn-primary" onClick={onRandom}>
            رنگ تصادفی
          </button>
          <button type="button" className="btn btn-ghost" onClick={onResetTheme}>
            رنگ پیش‌فرض
          </button>
        </div>
        <div className="appearance-modes" role="group" aria-label="حالت نمایش">
          {[
            ['light', 'روشن', 'sun'],
            ['dark', 'تاریک', 'moon'],
            ['system', 'هماهنگ با دستگاه', 'monitor'],
          ].map(([modeName, label, name]) => (
            <button
              key={modeName}
              type="button"
              data-appearance-mode={modeName}
              onClick={() => onAppearance(modeName)}
              title={label}
              aria-label={label}
              aria-pressed={mode === modeName}
              dangerouslySetInnerHTML={{ __html: icon(name) }}
            />
          ))}
        </div>
      </div>
      <label className="sound-toggle">
        <span>
          صداهای ملایم <small>برای تسک‌ها، هدف‌ها، یادداشت‌ها و تایمر</small>
        </span>
        <span className="sound-switch">
          <input
            type="checkbox"
            role="switch"
            id="soundEnabled"
            checked={sound}
            onChange={(e) => onSound(e.target.checked)}
            aria-label="صداهای ملایم"
          />
          <span className="sound-switch-track" aria-hidden="true"></span>
        </span>
      </label>
    </div>
  );
}

export function SettingsPanel({ actions, controller }) {
  return (
    <>
      <div className="page-head mb-[18px] flex flex-wrap items-center justify-between gap-[14px]">
        <div>
          <h1 className="page-title">تنظیمات و پشتیبان‌گیری</h1>
          <p className="page-desc">مدیریت پروفایل، ظاهر و داده‌های محلی</p>
        </div>
      </div>
      <div className="grid-top mb-[14px] grid grid-cols-[280px_minmax(0,1fr)] gap-[14px] max-[980px]:grid-cols-1">
        <ProfileSettings controller={controller} />
        <div id="settings-backup-root" className={card}>
          <BackupPanel onExport={actions.onExport} onImport={actions.onImport} onReset={actions.onReset} />
        </div>
      </div>
      <AppearanceSettings
        onRandom={actions.onRandom}
        onResetTheme={actions.onResetTheme}
        onAppearance={actions.onAppearance}
        onSound={actions.onSound}
      />
    </>
  );
}

// The controller owns the settings draft and notifies React on updates.
export function mountSettingsPanel(container, actions, controller) {
  if (!container) throw new Error('Settings container not found');
  const root = createRoot(container);
  flushSync(() => root.render(<SettingsPanel actions={actions} controller={controller} />));
  return root;
}

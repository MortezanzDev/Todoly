import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { QuickAddSheet } from './quick-add.jsx';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { fa } from '../../shared/date/jalali.js';
import { icon } from '../../shared/icons/index.js';
const menu = [
  ['dashboard', 'داشبورد', 'home'],
  ['tasks', 'تسک‌ها', 'task-square'],
  ['calendar', 'تقویم', 'calendar'],
  ['routines', 'روتین‌ها', 'repeat-arrow'],
  ['pomodoro', 'پومودورو', 'timer'],
  ['activity', 'فعالیت و تاریخچه', 'activity'],
  ['goals', 'هدف‌ها', 'flag'],
  ['notes', 'یادداشت‌ها', 'note-text'],
  ['trash', 'سطل زباله', 'trash'],
];
const mobile = [menu[0], menu[1], ['add', 'افزودن', 'add'], ['search', 'جستجو', 'search-normal'], ['settings', 'تنظیمات', 'setting-2']];
const ic = (name) => ({ __html: icon(name) });
const mobileClass =
  'mobile-nav-item grid h-11 w-11 shrink-0 place-items-center rounded-full border-0 bg-transparent text-ui-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ui-accent';
const addClass =
  'mobile-nav-add grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full border-0 bg-ui-accent text-[#08090b] shadow-[0_4px_18px_var(--accent-glow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent';
export function createShellController(storage) {
  let current = {
    view: 'dashboard',
    sidebarOpen: false,
    collapsed: storage.getItem('taskbit_ui_collapsed_v1') === '1',
    userName: 'کاربر',
    userHandle: '@user',
    activeCount: 0,
    demo: false,
  };
  const listeners = new Set();
  const actions = {};
  return {
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getSnapshot: () => current,
    update(patch) {
      current = { ...current, ...patch };
      listeners.forEach((fn) => fn());
    },
    setActions(next) {
      Object.assign(actions, next);
    },
    actions,
    toggleCollapse() {
      const collapsed = !current.collapsed;
      this.update({ collapsed });
      storage.setItem('taskbit_ui_collapsed_v1', collapsed ? '1' : '0');
    },
  };
}
function Shell({ controller: c }) {
  const s = useSyncExternalStore(c.subscribe, c.getSnapshot, c.getSnapshot),
    a = c.actions;
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const quickAddRef = useRef(null);
  const closeQuickAdd = useCallback(() => setQuickAddOpen(false), []);
  const selectQuickAdd = (kind) => { closeQuickAdd(); a.quickAdd?.(kind); };
  useEffect(() => {
    document.body.classList.toggle('sidebar-collapsed', s.collapsed);
  }, [s.collapsed]);
  const btn = ([id, label, glyph]) => (
    <button
      key={id}
      className={'nav-btn' + (s.view === id ? ' active' : '')}
      data-view={id}
      onClick={() => a.switchView?.(id)}
      title={label}
    >
      <span className="shell-icon" dangerouslySetInnerHTML={ic(glyph)} />
      <span>{label}</span>
      {id === 'tasks' && (
        <span className="nav-count" id="navAllCount">
          {fa(s.activeCount)}
        </span>
      )}
    </button>
  );
  return (
    <>
      <div
        className={'sidebar-overlay' + (s.sidebarOpen ? ' show' : '')}
        id="sidebarOverlay"
        onClick={() => c.update({ sidebarOpen: false })}
      />
      <button
        className="sidebar-handle"
        id="sidebarHandle"
        onClick={() => c.toggleCollapse()}
        title="جمع / باز کردن منو"
        aria-label="جمع و باز کردن منو"
        dangerouslySetInnerHTML={ic('arrow-right-02')}
      />
      <div className="app">
        <aside className={'sidebar' + (s.sidebarOpen ? ' open' : '')} id="sidebar">
          <div>
            <div className="brand-row">
              <div className="brand">
                <div className="brand-grid">
                  {Array.from({ length: 9 }, (_, i) => (
                    <span key={i} />
                  ))}
                </div>
                <span className="brand-text">Todoly</span>
              </div>
              <button
                className="close-sidebar-btn"
                onClick={() => c.update({ sidebarOpen: false })}
                title="بستن منو"
                aria-label="بستن منو"
              >
                <svg className="close-icon" aria-hidden="true" viewBox="0 0 24 24">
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
            <div className="nav-section-title">منو</div>
            {menu.map(btn)}
            <div className="nav-section-title">تنظیمات</div>
            {btn(['settings', 'تنظیمات و پشتیبان', 'setting-2'])}
          </div>
          <div className="sidebar-bottom">
            <div className="user-card">
              <div className="avatar">
                {[1, 0, 1, 0, 1, 1, 1, 0, 1].map((on, i) => (
                  <i key={i} className={on ? 'on' : undefined} />
                ))}
              </div>
              <div className="user-info">
                <div className="user-name" id="sideUserName">
                  {s.userName}
                </div>
                <div className="user-handle" id="sideUserHandle">
                  {s.userHandle}
                </div>
              </div>
              <button
                className="edit-profile-btn"
                onClick={() => a.openProfile?.()}
                title="ویرایش پروفایل"
                dangerouslySetInnerHTML={ic('edit')}
              />
            </div>
          </div>
        </aside>
        <div className="main">
          <header className="topbar">
            <div className="topbar-right">
              <button
                className="mobile-menu-btn"
                onClick={() => c.update({ sidebarOpen: true })}
                title="منو"
                aria-label="باز کردن منو"
                dangerouslySetInnerHTML={ic('menu')}
              />
              <div className="search-wrap">
                <span className="shell-icon" dangerouslySetInnerHTML={ic('search-normal')} />
                <input
                  type="text"
                  id="searchInput"
                  readOnly
                  placeholder="جستجوی پیشرفته..."
                  onClick={() => a.openSearch?.()}
                />
                <span className="kbd">Ctrl K</span>
              </div>
            </div>
          </header>
          <main className="content">
            <div
              id="demoNotice"
              className="card !mb-[14px] !border-ui-accent flex min-w-0 flex-col rounded-[var(--radius)] border border-solid border-ui-border bg-ui-card p-[18px]"
              hidden={!s.demo}
            >
              داده‌های آزمایشی فعال‌اند؛ این اطلاعات واقعی نیستند.
            </div>
            <div id="pageOutlet" />
          </main>
        </div>
        <nav
          aria-label="ناوبری موبایل"
          className="mobile-bottom-nav fixed bottom-[calc(max(12px,env(safe-area-inset-bottom))+8px)] left-1/2 z-50 hidden w-[calc(100%-112px)] min-w-[250px] max-w-[348px] -translate-x-1/2 items-center justify-around gap-0 rounded-full border border-solid border-ui-border-strong bg-ui-card p-2 shadow-[0_12px_35px_rgba(0,0,0,.32)] backdrop-blur-xl max-[980px]:flex"
        >
          {mobile.map(([id, label, glyph]) => (
            <button
              key={id}
              type="button"
              id={id === 'add' ? 'mobileQuickAdd' : undefined}
              ref={id === 'add' ? quickAddRef : undefined}
              data-mobile-view={id === 'add' ? undefined : id}
              onClick={() => id === 'add' ? setQuickAddOpen(true) : id === 'search' ? a.openSearch?.() : a.switchView?.(id)}
              aria-haspopup={id === 'add' ? 'dialog' : undefined}
              aria-expanded={id === 'add' ? quickAddOpen : undefined}
              aria-label={label}
              title={label}
              aria-current={s.view === id ? 'page' : undefined}
              className={id === 'add' ? addClass : mobileClass + (s.view === id ? ' is-active' : '')}
              dangerouslySetInnerHTML={ic(glyph)}
            />
          ))}
        </nav>
        {quickAddOpen && <QuickAddSheet onClose={closeQuickAdd} onSelect={selectQuickAdd} triggerRef={quickAddRef} />}
      </div>
    </>
  );
}
export function mountShell(container, controller) {
  const root = createRoot(container);
  flushSync(() => root.render(<Shell controller={controller} />));
  return root;
}

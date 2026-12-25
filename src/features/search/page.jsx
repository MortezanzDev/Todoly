import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AppStoreProvider, useAppState } from '../app-state/react.jsx';
import { fa, todayISO, offsetISO, formatPersianDate } from '../../shared/date/jalali.js';
import { getRecurrenceLabel } from '../recurrence/rules.js';
export function createSearchController({ openTaskModal, openSearchNote, openSearchGoal }) {
  let value = { open: false, q: '', status: 'all', cat: 'all', type: 'all', expanded: false };
  const listeners = new Set();
  const update = (patch) => {
    value = { ...value, ...patch };
    listeners.forEach((fn) => fn());
  };
  return {
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => value,
    update,
    open() {
      update({ open: true, q: '', type: 'all', expanded: matchMedia('(min-width: 641px)').matches });
    },
    close() {
      update({ open: false });
    },
    reset() {
      update({ status: 'all', cat: 'all' });
    },
    select(result) {
      if (result.kind === 'task') {
        this.close();
        openTaskModal(result.id);
      } else if (result.kind === 'note') {
        openSearchNote(result.id);
        this.close();
      } else {
        openSearchGoal(result.id);
        this.close();
      }
    },
  };
}
function selectResults(state, f) {
  const q = f.q.trim().toLowerCase(),
    filterCount = Number(f.status !== 'all') + Number(f.cat !== 'all');
  if (!q && !filterCount) return null;
  const today = todayISO();
  const tasks = (f.type === 'note' || f.type === 'goal' ? [] : state.tasks || [])
    .filter((t) => {
      if (
        !(t.title || '').toLowerCase().includes(q) &&
        !(t.desc || '').toLowerCase().includes(q) &&
        !(t.category || '').toLowerCase().includes(q)
      )
        return false;
      if (f.status === 'active' && t.completed) return false;
      if (f.status === 'completed' && !t.completed) return false;
      if (f.status === 'overdue' && (t.completed || !t.dueDate || t.dueDate >= today)) return false;
      if (f.status === 'today' && (t.completed || (t.dueDate || today) !== today)) return false;
      if (
        f.status === 'upcoming' &&
        (t.completed || !t.dueDate || t.dueDate <= today || t.dueDate > offsetISO(7))
      )
        return false;
      return f.cat === 'all' || t.category === f.cat;
    })
    .sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        Number(!!b.starred) - Number(!!a.starred) ||
        (b.createdAt || 0) - (a.createdAt || 0),
    );
  const rows = tasks.map((t) => ({
    kind: 'task',
    id: t.id,
    title: t.title,
    sub: [t.category, t.dueDate && formatPersianDate(t.dueDate), getRecurrenceLabel(t)]
      .filter(Boolean)
      .join(' • '),
  }));
  const safeText = (html) =>
    String(html || '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(?:amp|lt|gt|quot|#39);/g, ' ')
      .replace(/\s+/g, ' ');
  if (q && (f.type === 'all' || f.type === 'note'))
    (state.notes || []).forEach((n) => {
      if ((n.title + ' ' + safeText(n.content) + ' ' + (n.folder || '')).toLocaleLowerCase('fa').includes(q))
        rows.push({ kind: 'note', id: n.id, title: n.title, sub: n.folder || 'بدون پوشه' });
    });
  if (q && (f.type === 'all' || f.type === 'goal'))
    (state.goals || []).forEach((g) => {
      if ((g.title + ' ' + (g.steps || []).map((x) => x.title).join(' ')).toLocaleLowerCase('fa').includes(q))
        rows.push({ kind: 'goal', id: g.id, title: g.title, sub: g.completed ? 'انجام‌شده' : 'در جریان' });
    });
  return rows;
}
function SearchModal({ controller: c }) {
  const f = useSyncExternalStore(c.subscribe, c.snapshot, c.snapshot),
    state = useAppState(),
    input = useRef(null),
    results = selectResults(state, f),
    count = Number(f.status !== 'all') + Number(f.cat !== 'all');
  useEffect(() => {
    document.body.classList.toggle('search-open', f.open);
    if (f.open && matchMedia('(min-width: 641px)').matches) {
      const timer = setTimeout(() => input.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [f.open]);
  return (
    <div
      className={'modal-bg' + (f.open ? ' open' : '')}
      id="searchModal"
      onClick={(e) => {
        if (e.target === e.currentTarget) c.close();
      }}
    >
      <div className="modal search-modal">
        <div className="modal-head">
          <div className="modal-title">جستجوی پیشرفته</div>
          <div className="search-header-actions">
            <button type="button" className="btn btn-ghost search-reset" onClick={() => c.reset()}>
              پاک‌کردن فیلترها
            </button>
            <button
              type="button"
              className="icon-act close-button search-close"
              aria-label="بستن جستجو"
              onClick={() => c.close()}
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
        </div>
        <input
          ref={input}
          type="text"
          className="input"
          id="advSearchInput"
          placeholder="عنوان، توضیح یا دسته‌بندی..."
          autoComplete="off"
          value={f.q}
          onChange={(e) => c.update({ q: e.target.value })}
        />
        <div className="search-types" role="group" aria-label="نوع نتیجه">
          {[
            ['all', 'همه'],
            ['task', 'تسک‌ها'],
            ['note', 'یادداشت‌ها'],
            ['goal', 'هدف‌ها'],
          ].map(([v, label]) => (
            <button
              type="button"
              key={v}
              className={'adv-chip' + (f.type === v ? ' active' : '')}
              data-search-type={v}
              onClick={() => c.update({ type: v })}
            >
              {label}
            </button>
          ))}
        </div>
        <details
          id="advancedFilterDetails"
          className="advanced-filters"
          hidden={f.type === 'note' || f.type === 'goal'}
          open={f.expanded}
          onToggle={(e) => {
            if (e.currentTarget.open !== f.expanded) c.update({ expanded: e.currentTarget.open });
          }}
        >
          <summary>
            <span>
              فیلترها{' '}
              <span id="activeFilterCount" className="filter-badge" hidden={!count}>
                {fa(count)}
              </span>
            </span>
          </summary>
          <div id="advFiltersWrap" className="filters-inner">
            <div className="filter-row" id="advStatusRow">
              <span className="filter-label">وضعیت:</span>
              {[
                ['all', 'همه'],
                ['active', 'در جریان'],
                ['completed', 'انجام‌شده'],
                ['overdue', 'عقب‌افتاده'],
                ['today', 'امروز'],
                ['upcoming', '۷ روز آینده'],
              ].map(([v, label]) => (
                <button
                  type="button"
                  key={v}
                  className={'adv-chip' + (f.status === v ? ' active' : '')}
                  data-val={v}
                  onClick={() => c.update({ status: v })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="filter-row" id="advCatRow">
              <span className="filter-label">دسته:</span>
              {[['all', 'همه'], ...['کار', 'شخصی', 'سلامتی', 'مطالعه', 'پروژه'].map((x) => [x, x])].map(
                ([v, label]) => (
                  <button
                    type="button"
                    key={v}
                    className={'adv-chip' + (f.cat === v ? ' active' : '')}
                    data-val={v}
                    onClick={() => c.update({ cat: v })}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          </div>
        </details>
        <div className="search-results-heading">
          <span id="advResultCount">{results ? `${fa(results.length)} نتیجه` : ''}</span>
        </div>
        <div className="search-results" id="advSearchResults">
          {results === null ? (
            <div className="search-hint">عنوان یا متن را بنویس یا فیلترهای تسک را انتخاب کن.</div>
          ) : results.length ? (
            results.map((r, i) => (
              <button
                type="button"
                key={r.kind + ':' + r.id + ':' + i}
                className="search-result-row search-result-button"
                onClick={() => c.select(r)}
              >
                <div className="!flex-1 !min-w-0">
                  <div className="!font-semibold">{r.title}</div>
                  <div className="!text-[0.7rem] !text-ui-muted">
                    {r.kind === 'task' ? 'تسک' : r.kind === 'note' ? 'یادداشت' : 'هدف'} • {r.sub}
                  </div>
                </div>
              </button>
            ))
          ) : (
            <div className="empty-state empty-state-compact">
              <strong>نتیجه‌ای پیدا نشد</strong>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export function mountSearchModal(container, store, controller) {
  const root = createRoot(container);
  flushSync(() =>
    root.render(
      <AppStoreProvider store={store}>
        <SearchModal controller={controller} />
      </AppStoreProvider>,
    ),
  );
  return root;
}

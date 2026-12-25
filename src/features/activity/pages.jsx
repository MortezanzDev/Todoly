import React, { useEffect, useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AppStoreProvider, useAppState } from '../app-state/react.jsx';
import { TaskCard } from '../tasks/page.jsx';
import { goalIsComplete, goalPeriods } from '../goals/model.js';
import { icon } from '../../shared/icons/index.js';
import {
  fa,
  todayISO,
  formatPersianDate,
  formatPersianFullDate,
} from '../../shared/date/jalali.js';
import { dayCount, streaks, report } from './model.js';
import { Heatmap, Chart, card, head, title } from './components.jsx';
function useDateRefresh() {
  const [, refresh] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    window.addEventListener('todoly:datechange', refresh);
    return () => window.removeEventListener('todoly:datechange', refresh);
  }, []);
}

function Dashboard({ actions }) {
  useDateRefresh();
  const s = useAppState(),
    [days, setDays] = useState(7),
    today = todayISO(),
    goal = s.settings.dailyGoal || 5,
    done = dayCount(s, today),
    left = Math.max(0, goal - done),
    ratio = Math.min(1, done / goal),
    filled = Math.round(ratio * 36),
    { current, best } = streaks(s),
    tasks = s.tasks || [],
    completed = tasks.filter((t) => t.completed).length,
    pct = tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
    goals = s.goals || [],
    preview = goals
      .filter((g) => g.pinned)
      .slice(0, 2)
      .concat(
        goals
          .filter((g) => !g.pinned)
          .sort((a, b) => Number(goalIsComplete(a)) - Number(goalIsComplete(b))),
      )
      .slice(0, 2),
    sorted = [...tasks]
      .sort(
        (a, b) =>
          Number(a.completed) - Number(b.completed) ||
          Number(!!b.starred) - Number(!!a.starred) ||
          Number(a.dueDate !== today) - Number(b.dueDate !== today),
      )
      .slice(0, 4),
    hour = new Date().getHours(),
    greet = hour < 12 ? 'صبح بخیر' : hour < 17 ? 'ظهر بخیر' : 'عصر بخیر';
  return (
    <>
      <div className="page-head mb-[18px] flex flex-wrap items-center justify-between gap-[14px]">
        <div>
          <div className="date-sub" id="persianDate">
            {formatPersianFullDate(today)}
          </div>
          <h1 className="page-title" id="greetingTitle">
            {greet}، {(s.settings.userName || 'کاربر').split(' ')[0]}
          </h1>
          <p className="page-desc" id="heroSubtitle">
            {left > 0 ? (
              <>
                <strong className="!text-ui-accent-light">{fa(left)}</strong> تسک دیگر تا رسیدن به
                هدف روزانه مانده.
              </>
            ) : (
              'هدف امروز تکمیل شد! عالی بود 🎉'
            )}
          </p>
        </div>
      </div>
      <div className="grid-top mb-[14px] grid grid-cols-[280px_minmax(0,1fr)] gap-[14px] max-[980px]:grid-cols-1">
        <div className={card}>
          <div className={head}>
            <div className={title}>
              <span dangerouslySetInnerHTML={{ __html: icon('flag') }} />
              <span>هدف روزانه</span>
            </div>
          </div>
          <div className="ring-box">
            <div className="ring-wrap">
              <svg id="goalRingSvg" width="172" height="172" viewBox="0 0 172 172">
                {Array.from({ length: 36 }, (_, i) => {
                  const a = (i / 36) * Math.PI * 2 - Math.PI / 2,
                    on = i < filled;
                  return (
                    <line
                      key={i}
                      x1={86 + 61 * Math.cos(a)}
                      y1={86 + 61 * Math.sin(a)}
                      x2={86 + 75 * Math.cos(a)}
                      y2={86 + 75 * Math.sin(a)}
                      stroke={on ? 'var(--accent)' : 'var(--border-hi)'}
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      style={on ? { filter: 'drop-shadow(0 0 4px var(--accent-glow))' } : {}}
                    />
                  );
                })}
              </svg>
              <div className="ring-center">
                <div className="ring-num" id="ringDoneNum">
                  {fa(done)}
                </div>
                <div className="ring-of" id="ringGoalOf">
                  از {fa(goal)}
                </div>
              </div>
            </div>
            <div className="ring-meta">
              <span id="ringLeftText">{left ? `${fa(left)} تا دیگر` : 'تکمیل شد'}</span>
              <span className="!text-ui-accent-light !font-bold" id="ringPctText">
                {fa(Math.round(ratio * 100))}٪
              </span>
            </div>
          </div>
        </div>
        <div className={card}>
          <div className={head}>
            <div className={title}>
              <span dangerouslySetInnerHTML={{ __html: icon('activity') }} />
              <span>نمودار فعالیت (خطی)</span>
            </div>
            <div className="range-pills" id="chartRangePills">
              {[7, 14, 30].map((n) => (
                <button
                  key={n}
                  className={'range-pill' + (n === days ? ' active' : '')}
                  data-days={n}
                  onClick={() => setDays(n)}
                >
                  {fa(n)} روز
                </button>
              ))}
            </div>
          </div>
          <Chart state={s} days={days} kind="dashboard" />
        </div>
      </div>
      <div className="grid-three mb-[14px] grid grid-cols-3 gap-[14px] max-[980px]:grid-cols-2 max-[640px]:grid-cols-1">
        <div className={card}>
          <div className={head}>
            <div className={title}>
              <span dangerouslySetInnerHTML={{ __html: icon('flash') }} />
              <span>زنجیره روزانه</span>
            </div>
            <span className="card-sub">
              بهترین: <span id="bestStreak">{fa(best)}</span> روز
            </span>
          </div>
          <div className="streak-big">
            <span id="curStreak">{fa(current)}</span>{' '}
            <span className="!text-[0.8rem] !font-medium !text-ui-secondary">روز</span>
          </div>
          <div className="streak-bars" id="streakBars">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className={'streak-seg' + (i < Math.min(7, current) ? ' on' : '')} />
            ))}
          </div>
          <button
            className="btn btn-ghost streak-pause"
            id="streakPauseBtn"
            onClick={actions.pause}
          >
            {(s.streakPauses || []).includes(today)
              ? 'لغو استراحت امروز'
              : 'استراحت زنجیره برای امروز'}
          </button>
        </div>
        <div className={card}>
          <div className={head}>
            <div className={title}>
              <span dangerouslySetInnerHTML={{ __html: icon('flag') }} />
              <span>هدف‌های من</span>
            </div>
            <button
              className="btn btn-ghost dashboard-goals-button"
              onClick={() => actions.view('goals')}
            >
              همه هدف‌ها
            </button>
          </div>
          <div id="dashboardGoals" className="dashboard-goals-list">
            {preview.length ? (
              preview.map((g) => (
                <div
                  key={g.id}
                  className={'dashboard-goal' + (goalIsComplete(g) ? ' completed' : '')}
                >
                  <div className="goal-row dashboard-goal-inner">
                    <input
                      className="goal-check"
                      type="checkbox"
                      checked={goalIsComplete(g)}
                      aria-label="تکمیل هدف"
                      onChange={() => actions.toggleGoal(g.id)}
                    />
                    <div className="goal-content">
                      <div className="goal-title-line">
                        <strong className="goal-title">{g.title || 'هدف'}</strong>
                        {g.pinned && (
                          <span
                            className="goal-pin-marker"
                            title="هدف سنجاق‌شده"
                            dangerouslySetInnerHTML={{ __html: icon('flag') }}
                          />
                        )}
                      </div>
                      <div className="card-sub">{goalPeriods[g.period] || 'هدف'}</div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="card-sub">هدفی برای نمایش نداری.</div>
            )}
          </div>
        </div>
        <div className={card}>
          <div className={head}>
            <div className={title}>
              <span dangerouslySetInnerHTML={{ __html: icon('task-square') }} />
              <span>خلاصه تسک‌ها</span>
            </div>
          </div>
          <div className="summary-percent-row">
            <span className="summary-big" id="summaryTotalTop">
              {fa(tasks.length)}
            </span>
            <span className="summary-pct-badge" id="summaryPctBadge">
              {fa(pct)}٪ تکمیل
            </span>
          </div>
          <div className="summary-bar">
            <div className="summary-bar-fill" id="summaryBarFill" style={{ width: pct + '%' }} />
          </div>
          <div className="summary-mini-grid">
            {[
              [tasks.length, 'کل تسک‌ها', 'statTotal'],
              [tasks.length - completed, 'در جریان', 'statActive'],
              [completed, 'انجام‌شده', 'statDone'],
            ].map(([n, label, id]) => (
              <div className="summary-mini-box" key={id}>
                <div className="summary-mini-val" id={id}>
                  {fa(n)}
                </div>
                <div className="summary-mini-lbl">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Heatmap state={s} id="heatmapDash" />
      <div className={card}>
        <div className={head}>
          <div className={title}>تسک‌های پیش‌روی شما</div>
          <button
            className="btn btn-ghost !py-[5px] !px-[11px] !text-[0.76rem]"
            onClick={() => actions.view('tasks')}
          >
            مشاهده همه
          </button>
        </div>
        <div className="task-list" id="dashTaskList">
          {sorted.length ? (
            sorted.map((task, i) => (
              <TaskCard key={task.id} task={task} actions={actions.tasks} index={i} />
            ))
          ) : (
            <div className="empty-state">
              <span
                className="empty-state-icon"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: icon('task-square') }}
              />
              <strong>هنوز تسکی نداری</strong>
              <p>اولین کاری که می‌خواهی انجام بدهی را اضافه کن.</p>
              <button type="button" className="btn btn-ghost" onClick={() => actions.tasks.open()}>
                افزودن اولین تسک
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
function Activity() {
  useDateRefresh();
  const s = useAppState(),
    [days, setDays] = useState(7),
    a = report(s, days),
    b = report(s, days, -days),
    history = Object.keys(s.dailyHistory || {})
      .filter((d) => s.dailyHistory[d]?.length)
      .sort((x, y) => y.localeCompare(x))
      .slice(0, 25),
    arch = s.archivedTasks || [];
  return (
    <>
      <div className="page-head mb-[18px] flex flex-wrap items-center justify-between gap-[14px]">
        <div>
          <h1 className="page-title">فعالیت‌ها و تاریخچه کامل</h1>
          <p className="page-desc">خلاصه فعالیت‌ها و سابقه روزهای گذشته</p>
        </div>
      </div>
      <Heatmap state={s} id="heatmapActivity" />
      <div className={card + ' !mb-[14px]'}>
        <div className="report-range">
          <div>
            <div className={title}>گزارش فعالیت</div>
            <div className="card-sub" id="reportPeriodText">
              {formatPersianFullDate(a.start)} تا {formatPersianFullDate(a.end)}
            </div>
          </div>
          <div className="range-pills">
            {[7, 30].map((n) => (
              <button
                key={n}
                className={'range-pill' + (days === n ? ' active' : '')}
                data-report={n}
                onClick={() => setDays(n)}
              >
                {fa(n)} روز اخیر
              </button>
            ))}
          </div>
        </div>
        <div className="report-cards" id="reportMetrics">
          {[
            [a.n, 'فعالیت ثبت‌شده'],
            [a.active, 'روز فعال'],
            [a.minutes, 'دقیقه تمرکز'],
          ].map(([n, label]) => (
            <div key={label} className="report-metric">
              <strong>{fa(n)}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div id="reportCompare" className="compare-wrap">
          <div className="compare-head">
            <strong>مقایسه با {fa(days)} روز قبل‌تر</strong>
            <span className="card-sub">
              {formatPersianDate(b.start)} تا {formatPersianDate(b.end)}
            </span>
          </div>
          <div className="compare-grid">
            {[
              ['فعالیت', a.n, b.n],
              ['روز فعال', a.active, b.active],
              ['دقیقه تمرکز', a.minutes, b.minutes],
            ].map(([label, x, y]) => (
              <div key={label} className="compare-metric">
                <span>{label}</span>
                <strong>
                  {fa(x)} <small>در برابر</small> {fa(y)}
                </strong>
                <small>
                  {x === y ? 'بدون تغییر' : fa(Math.abs(x - y)) + (x > y ? ' بیشتر' : ' کمتر')}
                </small>
              </div>
            ))}
          </div>
          <div className="card-sub">
            عدد اول مربوط به بازه انتخابی و عدد دوم مربوط به بازه قبل است.
          </div>
        </div>
        <Chart state={s} days={days} kind="activity" />
        <div className="card-sub !mt-[10px]">فعالیت شامل تسک‌ها و جلسات تمرکز ثبت‌شده است.</div>
      </div>
      <div className={card + ' !mb-[14px]'}>
        <div className={head}>
          <div className={title}>تاریخچه روزانه</div>
          <span className="card-sub">ثبت فعالیت‌ها به تفکیک روز، شامل تمرکز</span>
        </div>
        <div id="dailyHistoryContainer">
          {history.length ? (
            history.map((date) => (
              <div className="history-day" key={date}>
                <div>
                  <div className="!font-semibold">{formatPersianFullDate(date)}</div>
                  <div className="!text-[0.76rem] !text-ui-secondary !mt-[2px]">
                    {s.dailyHistory[date].map((x) => x.title).join(' • ')}
                  </div>
                </div>
                <span className="tag tag-repeat">{fa(s.dailyHistory[date].length)} فعالیت</span>
              </div>
            ))
          ) : (
            <div className="empty">هنوز تاریخچه‌ای ثبت نشده است.</div>
          )}
        </div>
      </div>
      <div className={card}>
        <div className={head}>
          <div className={title}>آرشیو تسک‌ها</div>
          <span className="card-sub">
            <span id="archivedCount">{fa(arch.length)}</span> مورد
          </span>
        </div>
        <p className="card-sub !mb-[10px]">
          خودِ تسک‌های تکمیل‌شده پس از ۳۰ روز از فهرست اصلی به اینجا منتقل می‌شوند؛ تاریخچه، ثبت
          فعالیت هر روز است.
        </p>
        <div id="archivedList">
          {arch.length ? (
            [...arch]
              .sort((x, y) => (y.completedAt || 0) - (x.completedAt || 0))
              .slice(0, 30)
              .map((t, i) => (
                <div className="history-day" key={t.id || i}>
                  <div>
                    <div className="!font-semibold">{t.title}</div>
                    <div className="!text-[0.74rem] !text-ui-secondary">
                      {t.completedDate ? formatPersianFullDate(t.completedDate) : ''} •{' '}
                      {t.category || 'کار'}
                    </div>
                  </div>
                  <span className="tag tag-cat">آرشیو</span>
                </div>
              ))
          ) : (
            <div className="empty">موردی در آرشیو نیست.</div>
          )}
        </div>
      </div>
    </>
  );
}
export function mountActivityPages(dashboard, activity, store, actions) {
  const d = createRoot(dashboard),
    a = createRoot(activity);
  flushSync(() => {
    d.render(
      <AppStoreProvider store={store}>
        <Dashboard actions={actions} />
      </AppStoreProvider>,
    );
    a.render(
      <AppStoreProvider store={store}>
        <Activity />
      </AppStoreProvider>,
    );
  });
  return { d, a };
}

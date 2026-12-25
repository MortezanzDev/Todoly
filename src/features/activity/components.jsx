import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  fa,
  todayISO,
  offsetISO,
  isoToJalali,
  jalaliToISO,
  jalaliMonthLength,
  formatPersianDate,
  formatPersianFullDate,
  J_MONTHS,
} from '../../shared/date/jalali.js';
import { dayCount } from './model.js';
const yearListeners = new Set();
let year = isoToJalali(todayISO())[0];
const subscribe = (fn) => {
  yearListeners.add(fn);
  return () => yearListeners.delete(fn);
};
const setYear = (n) => {
  year = n;
  yearListeners.forEach((fn) => fn());
};
export const card =
  'card flex min-w-0 flex-col rounded-[var(--radius)] border border-solid border-ui-border bg-ui-card p-[18px]';
export const head = 'card-head mb-[14px] flex flex-wrap items-center justify-between gap-[8px]';
export const title =
  'card-title flex items-center gap-[7px] text-[length:0.85rem] font-semibold text-ui-text';
export function Heatmap({ state, id }) {
  const y = useSyncExternalStore(
      subscribe,
      () => year,
      () => year,
    ),
    current = isoToJalali(todayISO())[0],
    today = todayISO(),
    first = jalaliToISO(y, 1, 1).split('-').map(Number),
    start = (new Date(first[0], first[1] - 1, first[2]).getDay() + 1) % 7,
    cells = [];
  let index = 0;
  for (let m = 1; m <= 12; m++)
    for (let d = 1; d <= jalaliMonthLength(y, m); d++) {
      const iso = jalaliToISO(y, m, d),
        slot = start + index++,
        future = iso > today,
        count = future ? 0 : dayCount(state, iso),
        level =
          count === 1
            ? 'l1'
            : count === 2
              ? 'l2'
              : count <= 4 && count > 0
                ? 'l3'
                : count >= 5
                  ? 'l4'
                  : '';
      cells.push(
        <div
          key={iso}
          className={
            'hm-cell ' + level + (future ? ' future' : '') + (iso === today ? ' today-cell' : '')
          }
          style={{ gridColumn: Math.floor(slot / 7) + 1, gridRow: (slot % 7) + 1 }}
          title={
            future
              ? `${formatPersianFullDate(iso)} (آینده)`
              : `${formatPersianFullDate(iso)}: ${fa(count)} فعالیت`
          }
        />,
      );
    }
  return (
    <div className={card + ' !mb-[14px]'}>
      <div className={head}>
        <div className={title}>نقشه حرارتی سالانه</div>
        <select
          className="hm-year-select"
          data-react-select
          aria-label="انتخاب سال شمسی"
          value={y}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {[current, current + 1, current + 2, current + 3].map((n) => (
            <option key={n} value={n}>
              سال {fa(n)}
            </option>
          ))}
        </select>
      </div>
      <div className="heatmap-wrap">
        <div className="heatmap-inner">
          <div
            id={id}
            className="heatmap-grid"
            style={{ gridTemplateColumns: `repeat(${Math.ceil((start + index) / 7)}, 11px)` }}
          >
            {cells}
          </div>
          <div className="heatmap-footer">
            <span id={id + '-info'}>
              سال {fa(y)} • {fa(index)} روز • هر مربع یک روز
            </span>
            <div className="heatmap-legend">
              <span>کم</span>
              <span className="lg !bg-[#161a21] !border !border-solid !border-[#1c212a]" />
              <span className="lg hm1" />
              <span className="lg hm2" />
              <span className="lg hm3" />
              <span className="lg hm4" />
              <span>زیاد</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export function Chart({ state, days, kind }) {
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const hide = () => setHover(null);
    window.addEventListener('todoly:hide-chart', hide);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      window.removeEventListener('todoly:hide-chart', hide);
      window.removeEventListener('scroll', hide);
    };
  }, []);
  const isReport = kind === 'activity',
    W = 600,
    H = 145,
    pad = 14,
    top = 18,
    bottom = 133,
    series = Array.from({ length: days }, (_, i) => {
      const iso = offsetISO(i - days + 1),
        [jy, jm, jd] = isoToJalali(iso),
        [gy, gm, gd] = iso.split('-').map(Number);
      return {
        iso,
        count: dayCount(state, iso),
        label:
          days <= 7
            ? new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(new Date(gy, gm - 1, gd))
            : `${fa(jd)} ${J_MONTHS[jm - 1].slice(0, 4)}`,
        isToday: i === days - 1,
      };
    }),
    max = Math.max(4, ...series.map((x) => x.count)),
    pts = series.map((p, i) => ({
      ...p,
      x: pad + ((days - 1 - i) / (days - 1)) * (W - 2 * pad),
      y: bottom - (p.count / max) * (bottom - top),
    })),
    total = series.reduce((a, x) => a + x.count, 0);
  let path = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      x = (a.x + b.x) / 2;
    path += ` C ${x} ${a.y}, ${x} ${b.y}, ${b.x} ${b.y}`;
  }
  const showEvery = days === 7 ? 1 : days === 14 ? 2 : 5,
    labels = series.filter((_, i) => i % showEvery === 0 || i === days - 1),
    point = hover ? pts[hover.index] : null,
    entries = point ? state.dailyHistory?.[point.iso] || [] : [];
  function select(index, x, y) {
    setHover({
      index,
      x: Math.max(8, Math.min(innerWidth - 245, x + 16)),
      y: Math.max(8, Math.min(innerHeight - 180, y + 16)),
    });
  }
  return (
    <>
      <div className="chart-top">
        {isReport ? (
          <span className="card-sub">برای دیدن جزئیات، روی نمودار حرکت کن.</span>
        ) : (
          <div>
            <span className="chart-big" id="chartTotalNum">
              {fa(total)}
            </span>
            <span className="chart-unit" id="chartUnit">
              فعالیت در بازه انتخابی
            </span>
          </div>
        )}
        <span className="card-sub" id={isReport ? 'reportChartAvg' : 'chartAvgText'}>
          میانگین روزانه: {fa((total / days).toFixed(1))}
        </span>
      </div>
      <div className="line-chart-box">
        <div className="line-chart-svg-wrap" id={isReport ? 'reportChartWrap' : 'lineChartWrap'}>
          <svg
            className="line-chart-svg"
            id={isReport ? 'reportChartSvg' : 'lineChartSvg'}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-label="نمودار فعالیت روزانه"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect(),
                x = ((e.clientX - r.left) * W) / r.width;
              select(
                Math.max(
                  0,
                  Math.min(days - 1, Math.round(((W - pad - x) / (W - 2 * pad)) * (days - 1))),
                ),
                e.clientX,
                e.clientY,
              );
            }}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id={'orangeGrad-' + kind} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: 'var(--accent)' }} stopOpacity="0.30" />
                <stop offset="100%" style={{ stopColor: 'var(--accent)' }} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 1, 2].map((i) => (
              <line
                key={i}
                x1={pad}
                y1={top + ((bottom - top) / 2) * i}
                x2={W - pad}
                y2={top + ((bottom - top) / 2) * i}
                stroke="var(--border-hi)"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            ))}
            <path
              className="chart-area-path"
              style={{ fill: `url(#orangeGrad-${kind})` }}
              d={`${path} L ${pts.at(-1).x} ${bottom} L ${pts[0].x} ${bottom} Z`}
            />
            <path className="chart-line-path" pathLength="1" d={path} />
            {pts.map((p, i) => (
              <circle
                key={p.iso}
                className="chart-dot"
                tabIndex="0"
                role="button"
                aria-describedby={'chart-tooltip-' + kind}
                aria-label={`${formatPersianDate(p.iso)}: ${fa(p.count)} فعالیت`}
                cx={p.x}
                cy={p.y}
                r={p.count ? 4 : 2.5}
                onFocus={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  select(i, r.right, r.top);
                }}
                onBlur={() => setHover(null)}
              />
            ))}
            {point && (
              <>
                <line className="chart-crosshair" x1={point.x} x2={point.x} y1={top} y2={bottom} />
                <circle className="chart-active-point" cx={point.x} cy={point.y} r="5" />
              </>
            )}
          </svg>
        </div>
        <div
          className="chart-labels-row"
          id={isReport ? 'reportChartLabels' : 'lineChartLabels'}
          style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}
        >
          {labels.map((l) => (
            <div key={l.iso} className={'chart-label-item ' + (l.isToday ? 'today' : '')}>
              {l.label}
            </div>
          ))}
        </div>
      </div>
      {point &&
        createPortal(
          <div
            className="activity-tooltip"
            id={'chart-tooltip-' + kind}
            role="tooltip"
            style={{ left: hover.x, top: hover.y }}
          >
            <div className="activity-tooltip-title">{formatPersianFullDate(point.iso)}</div>
            <div className="activity-tooltip-total">{fa(point.count)} فعالیت</div>
            <div className="activity-tooltip-breakdown">
              {fa(entries.filter((x) => x.category !== 'تمرکز').length)} تسک ثبت‌شده ·{' '}
              {fa(entries.filter((x) => x.category === 'تمرکز').length)} جلسه تمرکز
            </div>
            {!!entries.length && (
              <div className="activity-tooltip-items">
                {entries.slice(0, 4).map((x, i) => (
                  <div key={i}>• {x.title || 'فعالیت'}</div>
                ))}
                {entries.length > 4 && <div>و {fa(entries.length - 4)} مورد دیگر</div>}
              </div>
            )}
            {point.count > entries.length && (
              <div className="activity-tooltip-breakdown">
                جزئیات بعضی فعالیت‌های قدیمی موجود نیست.
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

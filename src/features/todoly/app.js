import { requestConfirmation } from '../../shared/dom/confirmation.js';
import { createRoutines } from '../routines/index.js';
import { createCalendar } from '../calendar/index.js';
import { createTaskSearch } from '../search/index.js';
import { createProfile } from '../profile/index.js';
import { escapeHtml } from '../../shared/dom/escape-html.js';
import { icon } from '../../shared/icons/index.js';
import { createAppearance } from '../appearance/index.js';
import { fa, todayISO, offsetISO, toJalali, toGregorian, J_MONTHS, isoToJalali, jalaliToISO, formatPersianDate, formatPersianFullDate, jalaliMonthLength } from '../../shared/date/jalali.js';
import { firstScheduledDate, getNextDateAfterTask, getRecurrenceLabel, captureSeriesTemplate } from '../recurrence/rules.js';

export function initializeTodoly({ pages }) {
  const getElement = pages.getElement;
  const { initTheme, initAppearance, pickRandomTheme, setManualColor, setAppearance,
    resetThemeToOrange, syncSoundToggle, unlockSound, playFeedback, setSoundEnabled } =
      createAppearance({ getElement, showToast });
// The inner check stroke is the Iconsax linear tick-circle glyph, without its circle.
const plainCheck = '<svg aria-hidden="true" focusable="false" data-icon="tick" width="24" height="24" viewBox="6 7 12 10" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7.75 11.9999L10.58 14.8299L16.25 9.16992" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICONS = { check: plainCheck, star: icon('star'), edit: icon('edit'), trash: icon('trash'), cal: icon('calendar'), repeat: icon('repeat-arrow') };
  const { openSearchModal, closeSearchModal, resetAdvFilters, renderAdvSearchResults, initAdvSearchListeners } = createTaskSearch({ getElement, getState: () => state, openTaskModal, openSearchNote: id => { switchView('notes', false, () => openNote(id)); }, openSearchGoal: id => { switchView('goals'); }, icons: ICONS });
  const { openProfileModal, closeProfileModal, saveProfileModal, profileDraftDirty } = createProfile({ getElement, getState: () => state, persist, syncSettingsInputs, renderDashboard, showToast, playFeedback, requestConfirmation });
  const { calNavMonth, calGoToday, renderCalendar } = createCalendar({ getElement, getState: () => state, persist, renderDashboard, renderAllTaskLists, showToast, openTaskModal, playFeedback });
  const { addRoutineItem, removeDraftRoutineItem, saveRoutine, renderRoutines, runRoutine, deleteRoutine, routineDraftDirty, discardRoutineDraft } = createRoutines({ getElement, getState: () => state, persist, renderDashboard, renderAllTaskLists, showToast, showAllTasks, playFeedback, icons: ICONS, requestConfirmation });

  // ---------- Storage ----------
  const STORAGE_KEY = 'taskbit_v3_clean';
  const POMO_KEY = 'taskbit_pomo_v3';

  function createCleanState() {
    return {
      version: 3,
      tasks: [],
      archivedTasks: [],
      routines: [],
      notes: [], goals: [], streakPauses: [], trash: [],
      activityLog: {},
      dailyHistory: {},
      pomodoroLogs: [],
      settings: { userName: 'کاربر', userHandle: '@user', dailyGoal: 5 }
    };
  }

  let goalMigrationStorageFailed=false;
  function removeRetiredGoalFields(data) {
    let changed=false;
    const goals=Array.isArray(data?.goals)?data.goals:[];
    const trash=Array.isArray(data?.trash)?data.trash.filter(r=>r&&r.type==='goal').map(r=>r.item):[];
    for(const goal of goals.concat(trash)) {
      if(!goal || typeof goal!=='object') continue;
      for(const key of ['notes','paused']) if(Object.prototype.hasOwnProperty.call(goal,key)){delete goal[key];changed=true;}
    }
    return changed;
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const clean = createCleanState();
        removeRetiredGoalFields(clean);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
        return clean;
      }
      const parsed = JSON.parse(raw);
      if (!parsed.dailyHistory) parsed.dailyHistory = {};
      if (!parsed.pomodoroLogs) parsed.pomodoroLogs = [];
      if (!parsed.activityLog) parsed.activityLog = {};
      if (!parsed.archivedTasks) parsed.archivedTasks = [];
      if (!parsed.routines) parsed.routines = [];
      if (!Array.isArray(parsed.notes)) parsed.notes = [];
      if (!Array.isArray(parsed.goals)) parsed.goals = [];
      if (!Array.isArray(parsed.streakPauses)) parsed.streakPauses = [];
      if (!Array.isArray(parsed.trash)) parsed.trash = [];
      if (!parsed.settings) parsed.settings = { userName: 'کاربر', userHandle: '@user', dailyGoal: 5 };
      if(removeRetiredGoalFields(parsed)){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(parsed));}catch(e){goalMigrationStorageFailed=true;}}
      return parsed;
    } catch (e) {
      return createCleanState();
    }
  }

  function persist(silent = false) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { showToast('حافظه مرورگر پر است؛ تغییرات ذخیره نشدند'); return false; }
    const el = getElement('savedStatusText');
    if (el) {
      const nowTime = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date());
      el.textContent = 'ذخیره شد ' + nowTime;
    }
    if (!silent) showToast('ذخیره شد');
    return true;
  }

  let toastTimer;
  function dismissToast() {
    clearTimeout(toastTimer);
    getElement('toast').classList.remove('show');
    const action = getElement('toastAction');
    action.style.display = 'none';
    action.onclick = null;
  }
  getElement('toastClose').addEventListener('click', dismissToast);

  function showToast(msg, actionLabel = null, actionFn = null, duration = 2300) {
    const t = getElement('toast');
    const btn = getElement('toastAction');
    const type = actionFn ? 'undo' : /خطا|نامعتبر|ذخیره نشد|پر است/.test(msg) ? 'error'
      : /حداقل|بنویس|انتخاب کنید|ابتدا|باید|وجود ندارد|انتخاب نشده/.test(msg) ? 'warning'
      : /ذخیره شد|تکمیل شد|انجام شد|بازگردانی شد|بازیابی شد|اضافه شد|ثبت شد|دانلود شد/.test(msg) ? 'success' : 'info';
    const icons = { undo: 'refresh-circle', error: 'danger', warning: 'warning-2', success: 'tick-circle', info: 'info-circle' };
    t.dataset.variant = type;
    getElement('toastMark').innerHTML = icon(icons[type]);
    getElement('toastMsg').textContent = msg;
    if (actionLabel && actionFn) {
      btn.style.display = 'inline-flex';
      btn.textContent = actionLabel;
      btn.onclick = () => { dismissToast(); actionFn(); };
    } else {
      btn.style.display = 'none';
      btn.onclick = null;
    }
    const progress = getElement('toastProgress');
    progress.style.animation = 'none';
    void progress.offsetWidth;
    progress.style.animation = `toast-countdown ${duration}ms linear forwards`;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(dismissToast, duration);
  }

  // ---------- Sidebar & Collapse ----------
  function openSidebar() {
    getElement('sidebar').classList.add('open');
    getElement('sidebarOverlay').classList.add('show');
  }
  function closeSidebar() {
    getElement('sidebar').classList.remove('open');
    getElement('sidebarOverlay').classList.remove('show');
  }
  const UI_COLLAPSE_KEY = 'taskbit_ui_collapsed_v1';
  function initSidebarCollapse() {
    if (localStorage.getItem(UI_COLLAPSE_KEY) === '1') {
      document.body.classList.add('sidebar-collapsed');
    }
  }
  function toggleSidebarCollapse() {
    document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem(UI_COLLAPSE_KEY, document.body.classList.contains('sidebar-collapsed') ? '1' : '0');
  }

  // ---------- Recurring Engine ----------
  function ensureRecurringTasksActive() {
    const today = todayISO();
    let changed = false;
    const seriesMap = new Map();
    state.tasks.forEach(t => {
      if (t.recurrence && t.recurrence !== 'none') {
        const key = t.seriesId || (t.title + '|' + t.recurrence);
        if (!seriesMap.has(key)) seriesMap.set(key, []);
        seriesMap.get(key).push(t);
      }
    });

    seriesMap.forEach((list, key) => {
      const active = list.find(t => !t.completed);
      // An unfinished instance remains overdue; never overwrite a manual reschedule.
      if (active) return;
      const latestCompleted = list.filter(t => t.completed).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))[0];
      if (!latestCompleted) return;
      const compDate = latestCompleted.completedDate || (latestCompleted.completedAt ? new Date(latestCompleted.completedAt).toISOString().split('T')[0] : today);
      if (compDate >= today) return;

      const schedule = latestCompleted.seriesTemplate || latestCompleted;
      const nextScheduled = getNextDateAfterTask(latestCompleted.seriesTemplate?.scheduledDate || compDate, schedule);
      if (schedule.recurrenceEnd && nextScheduled > schedule.recurrenceEnd) return;
      if (schedule.recurrenceEnd && today > schedule.recurrenceEnd) return;
      if (today < nextScheduled) return;

      state.tasks.unshift({
        id: 't_' + Date.now() + Math.random().toString(36).slice(2, 5),
        seriesId: key,
        title: schedule.title,
        desc: schedule.desc || '',
        category: schedule.category || 'کار',
        priority: schedule.priority || 'med',
        dueDate: nextScheduled,
        recurrence: schedule.recurrence,
        recurrenceDays: schedule.recurrenceDays || null,
        recurrenceInterval: schedule.recurrenceInterval || null,
        recurrenceEnd: schedule.recurrenceEnd || null,
        completed: false, completedAt: null, completedDate: null,
        starred: schedule.starred || false,
        createdAt: Date.now(),
        subtasks: (schedule.subtasks || []).map(s => ({ ...s, id: 's_' + Math.random().toString(36).slice(2,6), done: false }))
      });
      changed = true;
    });

    if (changed) persist(true);
  }

  let lastCheckedDay = todayISO();
  setInterval(() => {
    const nowDay = todayISO();
    if (nowDay !== lastCheckedDay) {
      lastCheckedDay = nowDay;
      ensureRecurringTasksActive();
      archiveOldCompleted();
      renderDashboard();
      renderAllTaskLists();
      renderCalendar();
      showToast('روز جدید شروع شد! تسک‌های دوره‌ای فعال شدند');
    }
  }, 30000);

  // ---------- Archive & Activity ----------
  function archiveOldCompleted() {
    const cutoff = Date.now() - 30 * 86400000;
    let moved = false;
    const keep = [];
    state.tasks.forEach(t => {
      if (t.completed && t.completedAt && Math.max(t.completedAt,t.restoredAt||0) < cutoff) {
        state.archivedTasks.push(t);
        moved = true;
      } else keep.push(t);
    });
    if (moved) {
      state.tasks = keep;
      persist(true);
    }
  }

  function logTaskCompletion(task) {
    const today = todayISO();
    state.activityLog[today] = (state.activityLog[today] || 0) + 1;
    if (!state.dailyHistory[today]) state.dailyHistory[today] = [];
    state.dailyHistory[today].unshift({ taskId: task.id, title: task.title, category: task.category || 'کار', completedAt: task.completedAt });
  }

  function unlogTaskCompletion(task) {
    const date = task.completedDate || (task.completedAt ? new Date(task.completedAt).toISOString().slice(0, 10) : null);
    if (!date) return;
    const items = state.dailyHistory[date];
    if (Array.isArray(items)) {
      let index = items.findIndex(x => x.taskId === task.id && x.completedAt === task.completedAt);
      if (index < 0 && task.completedAt) {
        // Older backups lack task IDs: match the same title and close timestamp, never a focus session.
        let bestDistance = Infinity;
        items.forEach((item, i) => {
          if (item.taskId || item.category === 'تمرکز' || item.title !== task.title || !item.completedAt) return;
          const distance = Math.abs(item.completedAt - task.completedAt);
          if (distance <= 2000 && distance < bestDistance) { index = i; bestDistance = distance; }
        });
      }
      if (index >= 0) items.splice(index, 1);
      if (!items.length) delete state.dailyHistory[date];
    }
    if (state.activityLog[date] > 0) {
      state.activityLog[date]--;
      if (!state.activityLog[date]) delete state.activityLog[date];
    }
  }

  function getDayCount(iso) {
    const fromHist = state.dailyHistory[iso] ? state.dailyHistory[iso].length : 0;
    const fromLog = state.activityLog[iso] || 0;
    const fromTasks = state.tasks.filter(t => {
      if (!t.completed) return false;
      const d = t.completedDate || (t.completedAt ? new Date(t.completedAt).toISOString().split('T')[0] : null);
      return d === iso;
    }).length;
    const fromArch = (state.archivedTasks || []).filter(t => {
      if (!t.completed) return false;
      const d = t.completedDate || (t.completedAt ? new Date(t.completedAt).toISOString().split('T')[0] : null);
      return d === iso;
    }).length;
    return Math.max(fromHist, fromLog, fromTasks, fromArch);
  }

  function calculateRealStreaks() {
    const pauses = new Set(state.streakPauses || []);
    let current=0, best=0, run=0, chain=true;
    for (let i=0; i<=365; i++) {
      const iso = offsetISO(-i), active = getDayCount(iso) > 0, paused = pauses.has(iso);
      if (active) { run++; best = Math.max(best,run); }
      else if (!paused) run=0;
      if (i===0 && !active && !paused) continue; // Today may still be in progress.
      if (chain) { if (active) current++; else if (!paused) chain=false; }
    }
    return { current, best:Math.max(best,current) };
  }
  function toggleStreakPause() {
    const today=todayISO(); state.streakPauses ||= [];
    const index=state.streakPauses.indexOf(today);
    if (index>=0) state.streakPauses.splice(index,1); else state.streakPauses.push(today);
    persist(true); renderDashboard();
    showToast(index>=0 ? 'استراحت امروز لغو شد' : 'امروز روز استراحت زنجیره است');
  }

  // ---------- Year Heatmap ----------
  let selectedHeatmapYear = null;

  function initYearSelects() {
    const jy = isoToJalali(todayISO())[0];
    if (!selectedHeatmapYear) selectedHeatmapYear = jy;
    const years = [jy, jy + 1, jy + 2, jy + 3];
    document.querySelectorAll('.hm-year-select').forEach(sel => {
      sel.innerHTML = years.map(y => `<option value="${y}">سال ${fa(y)}</option>`).join('');
      sel.value = selectedHeatmapYear;
      sel.onchange = () => {
        selectedHeatmapYear = Number(sel.value);
        document.querySelectorAll('.hm-year-select').forEach(s => s.value = selectedHeatmapYear);
        renderYearHeatmap('heatmapDash');
        renderYearHeatmap('heatmapActivity');
      };
    });
  }

  function renderYearHeatmap(gridId) {
    const grid = getElement(gridId);
    if (!grid) return;
    grid.innerHTML = '';
    const jy = selectedHeatmapYear || isoToJalali(todayISO())[0];
    const monthLens = Array.from({ length: 12 }, (_, i) => jalaliMonthLength(jy, i + 1));
    const totalDays = monthLens.reduce((a, b) => a + b, 0);
    const firstISO = jalaliToISO(jy, 1, 1);
    const [gy, gm, gd] = firstISO.split('-').map(Number);
    const startCol = (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
    const today = todayISO();
    let maxCol = 0, dayIndex = 0;

    for (let m = 1; m <= 12; m++) {
      const len = monthLens[m - 1];
      for (let d = 1; d <= len; d++) {
        const iso = jalaliToISO(jy, m, d);
        const slot = startCol + dayIndex;
        const col = Math.floor(slot / 7) + 1;
        const row = (slot % 7) + 1;
        if (col > maxCol) maxCol = col;
        const isFuture = iso > today;
        const c = isFuture ? 0 : getDayCount(iso);
        let lvl = '';
        if (c === 1) lvl = 'l1';
        else if (c === 2) lvl = 'l2';
        else if (c >= 3 && c <= 4) lvl = 'l3';
        else if (c >= 5) lvl = 'l4';

        const cell = document.createElement('div');
        cell.className = 'hm-cell ' + lvl + (isFuture ? ' future' : '') + (iso === today ? ' today-cell' : '');
        cell.style.gridColumn = col;
        cell.style.gridRow = row;
        cell.title = isFuture ? `${formatPersianFullDate(iso)} (آینده)` : `${formatPersianFullDate(iso)}: ${fa(c)} فعالیت`;
        grid.appendChild(cell);
        dayIndex++;
      }
    }
    grid.style.gridTemplateColumns = `repeat(${maxCol}, 11px)`;
    const info = getElement(gridId + '-info');
    if (info) info.textContent = `سال ${fa(jy)} • ${fa(totalDays)} روز • هر مربع یک روز`;
  }

  // ---------- Dashboard ----------
  let chartDaysRange = 7;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const numberAnimations = new WeakMap();
  function animateNumber(el, target, animate = true) {
    if (!el) return;
    const old = numberAnimations.get(el);
    if (old?.raf) cancelAnimationFrame(old.raf);
    const from = old?.value ?? 0;
    const record = { value: from, raf: null };
    numberAnimations.set(el, record);
    if (!animate || reducedMotion.matches || from === target) {
      record.value = target; el.textContent = fa(target); return;
    }
    let start;
    function frame(now) {
      if (start === undefined) start = now;
      const progress = Math.min(1, (now - start) / 650);
      record.value = Math.round(from + (target - from) * (1 - Math.pow(1 - progress, 3)));
      el.textContent = fa(record.value);
      if (progress < 1) record.raf = requestAnimationFrame(frame);
      else { record.value = target; record.raf = null; }
    }
    record.raf = requestAnimationFrame(frame);
  }
  let previousRingFilled = 0;

  function renderDashboard() {
    const now = new Date();
    getElement('persianDate').textContent = formatPersianFullDate(todayISO());
    const hr = now.getHours();
    const greet = hr < 12 ? 'صبح بخیر' : hr < 17 ? 'ظهر بخیر' : 'عصر بخیر';
    const firstName = (state.settings.userName || 'کاربر').split(' ')[0];
    getElement('greetingTitle').textContent = `${greet}، ${firstName}`;
    getElement('sideUserName').textContent = state.settings.userName || 'کاربر';
    getElement('sideUserHandle').textContent = state.settings.userHandle || '@user';

    const goal = state.settings.dailyGoal || 5;
    const todayDone = getDayCount(todayISO());
    const left = Math.max(0, goal - todayDone);
    getElement('heroSubtitle').innerHTML = left > 0
      ? `<strong class="!text-ui-accent-light">${fa(left)}</strong> تسک دیگر تا رسیدن به هدف روزانه مانده.`
      : `هدف امروز تکمیل شد! عالی بود 🎉`;

    renderGoalRing(todayDone, goal);
    renderLineChart();
    renderStreakReal();
    renderYearHeatmap('heatmapDash');
    renderSummaryCard();
    renderPomodoroWidgets();
    renderGoals();

    const sorted = [...state.tasks].sort((a, b) => {
      if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
      if (!!a.starred !== !!b.starred) return Number(!!b.starred)-Number(!!a.starred);
      const aToday = a.dueDate === todayISO() ? 0 : 1;
      const bToday = b.dueDate === todayISO() ? 0 : 1;
      return aToday - bToday;
    }).slice(0, 4);
    renderListInto('dashTaskList', sorted);
  }

  function renderGoalRing(done, goal) {
    const svg = getElement('goalRingSvg');
    const segs = 36;
    const ratio = Math.min(1, done / goal);
    const filled = Math.round(ratio * segs);
    const cx = 86, cy = 86, r = 68;
    let html = '';
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2 - Math.PI / 2;
      const x1 = cx + (r - 7) * Math.cos(a), y1 = cy + (r - 7) * Math.sin(a);
      const x2 = cx + (r + 7) * Math.cos(a), y2 = cy + (r + 7) * Math.sin(a);
      const on = i < filled;
      const isNew = on && i >= previousRingFilled;
      html += `<line ${isNew ? 'class="goal-segment-new"' : ''} x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${on ? 'var(--accent)' : 'var(--border-hi)'}" stroke-width="6.5" stroke-linecap="round" style="${on ? 'filter:drop-shadow(0 0 4px var(--accent-glow));' : ''}${isNew ? `animation-delay:${(i - previousRingFilled) * .018}s;` : ''}"/>`;
    }
    svg.innerHTML = html;
    previousRingFilled = filled;
    animateNumber(getElement('ringDoneNum'), done);
    getElement('ringGoalOf').textContent = `از ${fa(goal)}`;
    getElement('ringLeftText').textContent = Math.max(0, goal - done) === 0 ? 'تکمیل شد' : `${fa(Math.max(0, goal - done))} تا دیگر`;
    getElement('ringPctText').textContent = `${fa(Math.round(ratio * 100))}٪`;
  }

  function renderLineChart(which = 'dashboard') {
    const isReport = which === 'activity';
    const tooltipEl = getElement('activityTooltip');
    if (tooltipEl) tooltipEl.hidden = true;
    const wrap = getElement(isReport ? 'reportChartWrap' : 'lineChartWrap');
    const svg = getElement(isReport ? 'reportChartSvg' : 'lineChartSvg');
    const labelsRow = getElement(isReport ? 'reportChartLabels' : 'lineChartLabels');
    if (!wrap || !svg) return;
    const W = Math.max(240, Math.floor(wrap.clientWidth || 540)), H = 145;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const padX = 14, padT = 18, padB = 12;
    const innerW = W - padX * 2, innerH = H - padT - padB;
    const days = isReport ? reportDays : chartDaysRange;
    const series = [];
    let total = 0;
    for (let i = days - 1; i >= 0; i--) {
      const iso = offsetISO(-i);
      const count = getDayCount(iso);
      total += count;
      const [jy, jm, jd] = isoToJalali(iso);
      const [gy, gm, gd] = iso.split('-').map(Number);
      const dObj = new Date(gy, gm - 1, gd);
      const label = days <= 7 ? new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(dObj) : `${fa(jd)} ${J_MONTHS[jm - 1].slice(0,4)}`;
      series.push({ iso, count, label, isToday: i === 0 });
    }
    const maxVal = Math.max(4, ...series.map(s => s.count));
    const pts = series.map((s, idx) => ({
      ...s,
      x: padX + ((days - 1 - idx) / Math.max(1, days - 1)) * innerW,
      y: padT + innerH - (s.count / maxVal) * innerH
    }));
    let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      lineD += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    const bottomY = padT + innerH;
    const areaD = `${lineD} L ${pts[pts.length-1].x.toFixed(1)} ${bottomY} L ${pts[0].x.toFixed(1)} ${bottomY} Z`;
    let gridHtml = '';
    for (let g = 0; g <= 2; g++) {
      const gy = padT + (innerH / 2) * g;
      gridHtml += `<line x1="${padX}" y1="${gy}" x2="${W - padX}" y2="${gy}" stroke="var(--border-hi)" stroke-dasharray="3 4" stroke-width="1"/>`;
    }
    let dotsHtml = '', hitHtml = '';
    pts.forEach((p, idx) => {
      dotsHtml += `<circle class="chart-dot" tabindex="0" role="button" aria-describedby="activityTooltip" aria-label="${formatPersianDate(p.iso)}: ${fa(p.count)} فعالیت" data-point="${idx}" style="animation-delay:${Math.min(idx * .025, .5)}s" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.count > 0 ? 4 : 2.5}"></circle>`;

    });
    svg.innerHTML = `<defs><linearGradient id="orangeGrad-${which}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:var(--accent)" stop-opacity="0.30"/><stop offset="100%" style="stop-color:var(--accent)" stop-opacity="0"/></linearGradient></defs>${gridHtml}<path class="chart-area-path" style="fill:url(#orangeGrad-${which})" d="${areaD}"/><path class="chart-line-path" pathLength="1" d="${lineD}"/>${dotsHtml}<line class="chart-crosshair" x1="0" x2="0" y1="${padT}" y2="${bottomY}" visibility="hidden"/><circle class="chart-active-point" cx="0" cy="0" r="5" visibility="hidden"/>`;

    const showEvery = days === 7 ? 1 : days === 14 ? 2 : 5;
    const visibleLabels = series.filter((_, idx) => idx % showEvery === 0 || idx === series.length - 1);
    labelsRow.style.gridTemplateColumns = `repeat(${visibleLabels.length}, minmax(0, 1fr))`;
    labelsRow.innerHTML = visibleLabels.map(s => `<div class="chart-label-item ${s.isToday ? 'today' : ''}">${s.label}</div>`).join('');
    const chartNum = isReport ? null : getElement('chartTotalNum');
    const chartUnit = isReport ? null : getElement('chartUnit');
    const chartAvg = getElement(isReport ? 'reportChartAvg' : 'chartAvgText');
    const averageText = `میانگین روزانه: ${fa((total / days).toFixed(1))}`;
    if (chartUnit) chartUnit.textContent = 'فعالیت در بازه انتخابی';
    if (chartAvg) chartAvg.textContent = averageText;
    if (chartNum) animateNumber(chartNum, total);
    const tooltip = getElement('activityTooltip');
    function positionTooltip(x, y) {
      const rect = tooltip.getBoundingClientRect();
      const left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, x + 16));
      const top = Math.max(8, Math.min(window.innerHeight - rect.height - 8, y + 16));
      tooltip.style.left = `${left}px`; tooltip.style.top = `${top}px`;
    }
    function showReport(point, x, y) {
      const entries = state.dailyHistory[point.iso] || [];
      const tasks = entries.filter(e => e.category !== 'تمرکز').length;
      const sessions = entries.filter(e => e.category === 'تمرکز').length;
      tooltip.replaceChildren();
      const title = document.createElement('div'); title.className = 'activity-tooltip-title';
      title.textContent = formatPersianFullDate(point.iso);
      const totalEl = document.createElement('div'); totalEl.className = 'activity-tooltip-total';
      totalEl.textContent = `${fa(point.count)} فعالیت`;
      const detail = document.createElement('div'); detail.className = 'activity-tooltip-breakdown';
      detail.textContent = `${fa(tasks)} تسک ثبت‌شده · ${fa(sessions)} جلسه تمرکز`;
      tooltip.append(title, totalEl, detail);
      if (entries.length) {
        const list = document.createElement('div'); list.className = 'activity-tooltip-items';
        entries.slice(0, 4).forEach(item => { const row = document.createElement('div'); row.textContent = `• ${item.title || 'فعالیت'}`; list.appendChild(row); });
        if (entries.length > 4) { const more = document.createElement('div'); more.textContent = `و ${fa(entries.length - 4)} مورد دیگر`; list.appendChild(more); }
        tooltip.appendChild(list);
      }
      if (point.count > entries.length) {
        const note = document.createElement('div'); note.className = 'activity-tooltip-breakdown';
        note.textContent = 'جزئیات بعضی فعالیت‌های قدیمی موجود نیست.'; tooltip.appendChild(note);
      }
      tooltip.hidden = false;
      positionTooltip(x, y);
    }
    let activeIndex = -1;
    const guide = svg.querySelector('.chart-crosshair'), marker = svg.querySelector('.chart-active-point');
    function resetPoint() {
      tooltip.hidden = true; activeIndex = -1;
      guide.setAttribute('visibility','hidden'); marker.setAttribute('visibility','hidden');
    }
    function selectPoint(index, x, y) {
      if (index !== activeIndex) {
        activeIndex = index; const point = pts[index];
        guide.setAttribute('x1',point.x); guide.setAttribute('x2',point.x); guide.setAttribute('visibility','visible');
        marker.setAttribute('cx',point.x); marker.setAttribute('cy',point.y); marker.setAttribute('visibility','visible');
        showReport(point,x,y);
      } else positionTooltip(x,y);
    }
    svg.onpointermove = e => {
      const rect = svg.getBoundingClientRect();
      const x = (e.clientX - rect.left) * W / rect.width;
      const idx = Math.max(0, Math.min(pts.length-1, Math.round((W-padX-x)/innerW*(pts.length-1))));
      selectPoint(idx,e.clientX,e.clientY);
    };
    svg.onpointerleave = resetPoint;
    svg.querySelectorAll('.chart-dot').forEach((dot,index) => {
      dot.addEventListener('focus', () => { const r=dot.getBoundingClientRect(); selectPoint(index,r.right,r.top); });
      dot.addEventListener('blur', resetPoint);
    });
  }

  function renderStreakReal() {
    const { current, best } = calculateRealStreaks();
    getElement('curStreak').textContent = fa(current);
    const pauseBtn = getElement('streakPauseBtn');
    if (pauseBtn) pauseBtn.textContent = (state.streakPauses || []).includes(todayISO()) ? 'لغو استراحت امروز' : 'استراحت زنجیره برای امروز';
    getElement('bestStreak').textContent = fa(best);
    const bars = getElement('streakBars');
    bars.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const d = document.createElement('div');
      d.className = 'streak-seg' + (i < Math.min(7, current) ? ' on' : '');
      if (i < Math.min(7, current)) d.style.animationDelay = (i * 0.04) + 's';
      bars.appendChild(d);
    }
  }

  function renderSummaryCard() {
    const total = state.tasks.length;
    const done = state.tasks.filter(t => t.completed).length;
    const active = total - done;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    getElement('summaryTotalTop').textContent = fa(total);
    getElement('summaryPctBadge').textContent = `${fa(pct)}٪ تکمیل`;
    getElement('summaryBarFill').style.width = `${pct}%`;
    getElement('statTotal').textContent = fa(total);
    getElement('statActive').textContent = fa(active);
    getElement('statDone').textContent = fa(done);
    getElement('navAllCount').textContent = fa(active);
  }

  // ---------- Tasks Render ----------
  let filterStatus = 'all';
  let filterCat = 'all';
  const renderedTasks = new Map();

  function renderAllTaskLists() {
    const today = todayISO();
    const filtered = state.tasks.filter(t => {
      if (filterStatus === 'today') { if (t.completed || (t.dueDate && t.dueDate > today)) return false; }
      else if (filterStatus === 'tomorrow') { if (t.completed || t.dueDate !== offsetISO(1)) return false; }
      else if (filterStatus === 'recurring') { if (!t.recurrence || t.recurrence === 'none') return false; }
      else if (filterStatus === 'starred') { if (!t.starred) return false; }
      else if (filterStatus === 'completed') { if (!t.completed) return false; }
      if (filterCat !== 'all' && t.category !== filterCat) return false;
      return true;
    });

    // Show a non-editable preview of a recurring task due tomorrow when its
    // next occurrence has not yet been generated by the existing engine.
    if (filterStatus === 'tomorrow') {
      const series = new Map();
      state.tasks.forEach(t => {
        if (!t.recurrence || t.recurrence === 'none') return;
        const key = t.seriesId || (t.title + '|' + t.recurrence);
        if (!series.has(key)) series.set(key, []);
        series.get(key).push(t);
      });
      series.forEach(items => {
        if (items.some(t => !t.completed)) return;
        const latest = items.filter(t => t.completed && (t.completedDate || t.completedAt))
          .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))[0];
        if (!latest || (filterCat !== 'all' && latest.category !== filterCat)) return;
        const completedDate = latest.completedDate || new Date(latest.completedAt).toISOString().slice(0, 10);
        const next = getNextDateAfterTask(completedDate, latest);
        if (next === offsetISO(1) && (!latest.recurrenceEnd || next <= latest.recurrenceEnd))
          filtered.push({ ...latest, id: 'preview_' + latest.id, completed:false, dueDate:next, _projected:true });
      });
    }
    const prioMap = { high: 0, med: 1, low: 2 };
    filtered.sort((a, b) => {
      if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
      if (!!a.starred !== !!b.starred) return Number(!!b.starred)-Number(!!a.starred);
      if (prioMap[a.priority] !== prioMap[b.priority]) return prioMap[a.priority] - prioMap[b.priority];
      return b.createdAt - a.createdAt;
    });

    renderListInto('fullTaskList', filtered);
    renderDailyHistoryLog();
    renderPomodoroTaskSelect();
    if (getElement('view-calendar').classList.contains('active')) renderCalendar();
  }

  function renderListInto(containerId, list) {
    const box = getElement(containerId);
    if (!box) return;
    const previous = renderedTasks.get(containerId) || new Map();
    const next = new Map(list.map(task => [task.id, !!task.completed]));
    renderedTasks.set(containerId, next);
    box.innerHTML = '';
    if (list.length === 0) {
      if (!state.tasks.length) {
        box.innerHTML = `<div class="empty-state"><span class="empty-state-icon" aria-hidden="true">${icon('task-square')}</span><strong>هنوز تسکی نداری</strong><p>اولین کاری که می‌خواهی انجام بدهی را اضافه کن.</p><button type="button" class="btn btn-ghost" onclick="openTaskModal()">افزودن اولین تسک</button></div>`;
      } else {
        box.innerHTML = `<div class="empty-state"><span class="empty-state-icon" aria-hidden="true">${icon('search-normal')}</span><strong>تسکی با این فیلتر پیدا نشد</strong><p>برای دیدن موارد دیگر، وضعیت یا دسته‌بندی را تغییر بده.</p></div>`;
      }
      return;
    }
    list.forEach((task, idx) => {
      const card = document.createElement('div');
      if (task._projected) {
        card.className = 'task-card projected-task motion-enter';
        card.innerHTML = `<div class="task-main"><div class="task-top"><span class="task-title">${escapeHtml(task.title)}</span><span class="tag tag-cat">${escapeHtml(task.category)}</span></div><div class="task-desc">فردا طبق برنامه تکرار، به تسک‌ها اضافه می‌شود.</div></div><span class="projected-mark">پیش‌نمایش روتین</span>`;
        box.appendChild(card);
        return;
      }
      const isNew = !previous.has(task.id);
      const justCompleted = previous.has(task.id) && !previous.get(task.id) && task.completed;
      card.className = 'task-card' + (task.completed ? ' done' : '') + (isNew ? ' motion-enter' : '');
      card.style.animationDelay = (Math.min(idx, 7) * 0.025).toFixed(3) + 's';
      const doneSubs = (task.subtasks || []).filter(s => s.done).length;
      const totalSubs = (task.subtasks || []).length;
      const subsHtml = totalSubs > 0 ? `<div class="subtasks-box">${task.subtasks.map(st => `
        <div class="sub-row ${st.done ? 'done' : ''}" onclick="toggleSub('${task.id}','${st.id}')">
          <span class="sub-box">${st.done ? ICONS.check : ''}</span><span>${escapeHtml(st.title)}</span>
        </div>`).join('')}</div>` : '';
      const recLabel = getRecurrenceLabel(task);
      const repeatBadge = task.recurrence && task.recurrence !== 'none'
        ? `<span class="tag tag-repeat">${ICONS.repeat} ${recLabel}</span>` : '';
      const dueText = task.dueDate ? formatPersianDate(task.dueDate) : '';

      card.innerHTML = `
        <button type="button" class="check-btn ${task.completed ? 'checked' : ''} ${justCompleted ? 'motion-check' : ''}" aria-label="${task.completed ? 'بازگرداندن تسک به وضعیت انجام‌نشده' : 'تکمیل تسک'}" aria-pressed="${task.completed}" onclick="toggleComplete('${task.id}')">${ICONS.check}</button>
        <div class="task-main">
          <div class="task-top">
            <button type="button" class="task-title task-edit-trigger" onclick="openTaskModal('${task.id}')">${escapeHtml(task.title)}</button>
            <span class="tag tag-cat">${escapeHtml(task.category)}</span>
            ${repeatBadge}
          </div>
          ${task.desc ? `<div class="task-desc">${escapeHtml(task.desc)}</div>` : ''}
          <div class="task-meta">
            ${dueText ? `<span class="meta-item">${ICONS.cal} ${dueText}</span>` : ''}
            ${totalSubs > 0 ? `<span class="meta-item">☑ ${fa(doneSubs)} از ${fa(totalSubs)} زیرتسک</span>` : ''}
          </div>
          ${subsHtml}
        </div>
        <div class="task-actions">
          ${!task.completed && (!task.dueDate || task.dueDate <= todayISO()) ? `<button class="icon-act" title="انتقال به فردا" aria-label="انتقال به فردا" onclick="postponeTask('${task.id}')">${icon('calendar')}</button>` : ''}
          <button class="icon-act star ${task.starred ? 'on' : ''}" title="ستاره‌دار" aria-label="ستاره‌دار" onclick="toggleStar('${task.id}')">${ICONS.star}</button>
          <button class="icon-act del" title="حذف" aria-label="حذف" onclick="deleteTask('${task.id}')">${ICONS.trash}</button>
        </div>`;
      card.addEventListener('click', event => {
        if (!event.target.closest('button, a, input, select, textarea, [contenteditable], .sub-row')) openTaskModal(task.id);
      });
      box.appendChild(card);
    });
  }

  function postponeTask(id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t || t.completed || (t.dueDate && t.dueDate > todayISO())) return;
    t.dueDate = offsetISO(1); persist(true); renderDashboard(); renderAllTaskLists(); renderCalendar(); showToast('تسک به فردا منتقل شد');
  }
  // ---------- Undo Delete ----------
  let lastDeleted = null;
  function deleteTask(id) {
    const idx = state.tasks.findIndex(t => t.id === id);
    if (idx < 0) return;
    const [removed] = state.tasks.splice(idx, 1); playFeedback('remove');
    lastDeleted = { task: removed, index: idx };
    persist(true);
    renderDashboard();
    renderAllTaskLists();
    showToast('تسک حذف شد', 'بازگردانی', undoDeleteTask, 6000);
  }
  function undoDeleteTask() {
    if (!lastDeleted) return;
    const { task, index } = lastDeleted;
    state.tasks.splice(Math.min(index, state.tasks.length), 0, task); playFeedback('undo');
    lastDeleted = null;
    persist(true);
    renderDashboard();
    renderAllTaskLists();
    showToast('تسک بازگردانی شد');
  }

  // ---------- Complete / subtasks / star ----------
  function toggleComplete(id) {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed) {
      playFeedback();
      task.completedAt = Date.now();
      task.completedDate = todayISO();
      logTaskCompletion(task);
      if (task.recurrence && task.recurrence !== 'none') {
        const next = getNextDateAfterTask(todayISO(), task);
        if (task.recurrenceEnd && next > task.recurrenceEnd) showToast('انجام شد! این روتین به پایان رسید');
        else showToast(`انجام شد! نسخه بعدی ${formatPersianDate(next)} فعال می‌شود`);
      } else showToast('تسک تکمیل شد');
    } else {
      playFeedback('undo');
      unlogTaskCompletion(task);
      task.completedAt = null;
      task.completedDate = null;
    }
    persist(true);
    renderDashboard();
    renderAllTaskLists();
    if (getElement('searchModal').classList.contains('open')) renderAdvSearchResults();
  }

  function toggleSub(taskId, subId) {
    const t = state.tasks.find(x => x.id === taskId);
    if (!t || !t.subtasks) return;
    const s = t.subtasks.find(x => x.id === subId);
    if (s) { s.done = !s.done; playFeedback(s.done?'check':'undo'); persist(true); renderDashboard(); renderAllTaskLists(); }
  }
  function toggleStar(id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    t.starred = !t.starred;
    persist(true); renderDashboard(); renderAllTaskLists();
  }

  // ---------- Jalali Picker ----------
  let pickerYear = 1405, pickerMonth = 1;
  let pickerFieldId = 'taskDue', pickerTextId = 'jalaliTriggerText';

  function openJalaliPicker(fieldId = 'taskDue', textId = 'jalaliTriggerText') {
    pickerFieldId = fieldId;
    pickerTextId = textId;
    getElement('jalaliClearBtn').hidden = fieldId !== 'taskRecEnd';
    const fieldEl = getElement(fieldId);
    const val = fieldEl ? fieldEl.value : '';
    const [jy, jm] = isoToJalali(val || todayISO());
    pickerYear = jy; pickerMonth = jm;
    renderJalaliCalendar();
    getElement('jalaliPopover').classList.add('open');
  }
  function closeJalaliPicker() { getElement('jalaliPopover').classList.remove('open'); }
  function jalaliNav(dir) {
    pickerMonth += dir;
    if (pickerMonth > 12) { pickerMonth = 1; pickerYear++; }
    else if (pickerMonth < 1) { pickerMonth = 12; pickerYear--; }
    renderJalaliCalendar();
  }
  function renderJalaliCalendar() {
    const title = getElement('jalaliMonthTitle');
    const daysBox = getElement('jalaliDays');
    title.textContent = `${J_MONTHS[pickerMonth - 1]} ${fa(pickerYear)}`;
    daysBox.innerHTML = '';
    const len = jalaliMonthLength(pickerYear, pickerMonth);
    const firstISO = jalaliToISO(pickerYear, pickerMonth, 1);
    const [gy, gm, gd] = firstISO.split('-').map(Number);
    const startCol = (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
    const fieldEl = getElement(pickerFieldId);
    const selectedISO = fieldEl ? fieldEl.value : '';
    const today = todayISO();

    for (let i = 0; i < startCol; i++) {
      const empty = document.createElement('span');
      empty.className = 'jalali-day empty'; empty.setAttribute('aria-hidden', 'true');
      daysBox.appendChild(empty);
    }
    for (let d = 1; d <= len; d++) {
      const iso = jalaliToISO(pickerYear, pickerMonth, d);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'jalali-day';
      if (iso === today) btn.classList.add('today');
      if (iso === selectedISO) btn.classList.add('selected');
      btn.textContent = fa(d);
      btn.onclick = () => setDueFromPicker(iso);
      daysBox.appendChild(btn);
    }
  }
  function setDueFromPicker(iso) {
    const fieldEl = getElement(pickerFieldId);
    const textEl = getElement(pickerTextId);
    if (fieldEl) fieldEl.value = iso;
    if (pickerFieldId === 'taskDue') recurrenceAnchor = iso || todayISO();
    if (textEl) {
      if (pickerFieldId === 'taskRecEnd') textEl.textContent = iso ? formatPersianDate(iso) : 'بدون پایان';
      else textEl.textContent = formatPersianDate(iso || todayISO());
    }
    if (pickerFieldId === 'taskDue') updateRecurrenceHint();
    closeJalaliPicker();
  }
  function clearPickerTarget() {
    if (pickerFieldId === 'taskRecEnd') {
      getElement('taskRecEnd').value = '';
      getElement('recEndTriggerText').textContent = 'بدون پایان';
      closeJalaliPicker();
    } else {
      setDueFromPicker(todayISO());
    }
  }

  // ---------- Task Modal ----------
  let draftSubs = [];
  let draftCustomDays = new Set();
  let recurrenceAnchor = '', initialRecurrence = 'none', initialRecurrenceDays = '';
  let scheduleEdited = false, taskInitialDraft = null;
  function taskDraftSnapshot() {
    return JSON.stringify({ fields: ['taskTitle','taskDesc','taskCat','taskRepeat','taskPrio','taskDue','taskInterval','taskRecEnd','subInput'].map(id => getElement(id).value), days: [...draftCustomDays].sort(), subs: draftSubs });
  }
  function taskDraftDirty() { return getElement('taskModal').classList.contains('open') && taskInitialDraft !== taskDraftSnapshot(); }

  function onTaskRecurrenceChange() {
    const rec = getElement('taskRepeat').value;
    getElement('customDaysField').style.display = rec === 'customDays' ? 'block' : 'none';
    getElement('intervalField').style.display = rec === 'intervalDays' ? 'block' : 'none';
    getElement('recurrenceEndField').style.display = rec === 'none' ? 'none' : 'block';
    refreshScheduleEdited();
    updateRecurrenceHint();
  }
  function refreshScheduleEdited() {
    const wasEdited = scheduleEdited;
    scheduleEdited = getElement('taskRepeat').value !== initialRecurrence || [...draftCustomDays].sort().join(',') !== initialRecurrenceDays;
    if (wasEdited && !scheduleEdited && getElement('taskId').value) {
      getElement('taskDue').value = recurrenceAnchor;
      getElement('jalaliTriggerText').textContent = formatPersianDate(recurrenceAnchor);
    }
  }
  function updateRecurrenceHint() {
    const hint = getElement('recurrenceHint'), align = getElement('alignRecurrenceDate');
    const rec = getElement('taskRepeat').value, due = getElement('taskDue');
    if (!hint || !align) return;
    const automatic = !getElement('taskId').value || scheduleEdited;
    const anchor = recurrenceAnchor || due.value || todayISO();
    align.hidden = true;
    if (!['customDays','weekdays'].includes(rec)) {
      hint.hidden = true;
      if (automatic) { due.value = anchor; getElement('jalaliTriggerText').textContent = formatPersianDate(anchor); }
      return;
    }
    hint.hidden = false;
    if (rec === 'customDays' && !draftCustomDays.size) {
      hint.hidden = true;
      if (automatic) { due.value = anchor; getElement('jalaliTriggerText').textContent = formatPersianDate(anchor); }
      return;
    }
    const first = firstScheduledDate(anchor, { recurrence: rec, recurrenceDays: [...draftCustomDays] });
    if (automatic) { due.value = first; getElement('jalaliTriggerText').textContent = formatPersianDate(first); }
    hint.textContent = `اولین موعد مطابق برنامه: ${formatPersianFullDate(first)}`;
    align.hidden = automatic || due.value === first;
  }
  function alignTaskDueToRecurrence() {
    const first = firstScheduledDate(recurrenceAnchor || todayISO(), { recurrence: getElement('taskRepeat').value, recurrenceDays: [...draftCustomDays] });
    getElement('taskDue').value = first;
    getElement('jalaliTriggerText').textContent = formatPersianDate(first);
    getElement('alignRecurrenceDate').hidden = true;
  }
  function syncDayChipsUI() {
    document.querySelectorAll('#customDayChips .day-chip').forEach(btn => {
      btn.classList.toggle('active', draftCustomDays.has(Number(btn.dataset.idx)));
    });
  }

  function openTaskModal(editId = null) {
    const modal = getElement('taskModal');
    getElement('taskExtra').open = matchMedia('(min-width: 641px)').matches;
    const idEl = getElement('taskId');
    const titleEl = getElement('taskTitle');
    const descEl = getElement('taskDesc');
    const catEl = getElement('taskCat');
    const repEl = getElement('taskRepeat');
    const prioEl = getElement('taskPrio');
    const dueEl = getElement('taskDue');
    draftSubs = [];
    draftCustomDays = new Set();
    getElement('subInput').value = '';

    if (editId) {
      const t = state.tasks.find(x => x.id === editId);
      if (!t) return;
      getElement('recurrenceEditScope').hidden = !t.recurrence || t.recurrence === 'none';
      getElement('taskEditScope').value = 'one';
      getElement('modalTitle').textContent = 'ویرایش تسک';
      idEl.value = t.id; titleEl.value = t.title; descEl.value = t.desc || '';
      catEl.value = t.category || 'کار';
      repEl.value = t.recurrence || 'none';
      prioEl.value = t.priority || 'med';
      dueEl.value = t.dueDate || todayISO();
      getElement('jalaliTriggerText').textContent = formatPersianDate(dueEl.value);
      draftCustomDays = new Set(t.recurrenceDays || []);
      getElement('taskInterval').value = t.recurrenceInterval || 2;
      getElement('taskRecEnd').value = t.recurrenceEnd || '';
      getElement('recEndTriggerText').textContent = t.recurrenceEnd ? formatPersianDate(t.recurrenceEnd) : 'بدون پایان';
      draftSubs = (t.subtasks || []).map(s => ({ ...s }));
    } else {
      getElement('recurrenceEditScope').hidden = true;
      getElement('modalTitle').textContent = 'ثبت تسک جدید';
      idEl.value = ''; titleEl.value = ''; descEl.value = '';
      catEl.value = 'کار'; repEl.value = 'none'; prioEl.value = 'med';
      dueEl.value = todayISO();
      getElement('jalaliTriggerText').textContent = formatPersianDate(dueEl.value);
      getElement('taskInterval').value = 2;
      getElement('taskRecEnd').value = '';
      getElement('recEndTriggerText').textContent = 'بدون پایان';
    }
    recurrenceAnchor = dueEl.value || todayISO();
    initialRecurrence = repEl.value; initialRecurrenceDays = [...draftCustomDays].sort().join(','); scheduleEdited = false;
    syncDayChipsUI();
    onTaskRecurrenceChange();
    renderDraftSubs();
    taskInitialDraft = taskDraftSnapshot();
    modal.classList.add('open');
    setTimeout(() => { if (modal.classList.contains('open')) (matchMedia('(min-width: 641px)').matches ? titleEl : getElement('modalTitle')).focus({ preventScroll: true }); }, 50);
  }

  function closeTaskModal(force = false) {
    if (!getElement('taskModal').classList.contains('open')) return true;
    if (!force && taskDraftDirty()) { requestConfirmation('تغییرات تسک ذخیره نشده است. از فرم خارج می‌شوی؟', () => closeTaskModal(true), { kind: 'discard' }); return false; }
    getElement('taskModal').classList.remove('open'); taskInitialDraft = null;
    closeJalaliPicker(); return true;
  }
  function addDraftSub() {
    const inp = getElement('subInput');
    const val = inp.value.trim();
    if (!val) return;
    draftSubs.push({ id: 's_' + Date.now() + Math.random().toString(36).slice(2, 5), title: val, done: false });
    inp.value = '';
    renderDraftSubs();
  }
  function renderDraftSubs() {
    const box = getElement('draftList');
    box.innerHTML = draftSubs.map((s, i) => `
      <div class="draft-item">
        <span>• ${escapeHtml(s.title)}</span>
        <button type="button" class="!bg-transparent !bg-none !border-0 !border-none !text-ui-danger !cursor-pointer" onclick="removeDraftSub(${i})" aria-label="حذف زیرتسک">${ICONS.trash}</button>
      </div>`).join('');
  }

  function saveTask(e) {
    e.preventDefault();
    const id = getElement('taskId').value;
    const title = getElement('taskTitle').value.trim();
    const desc = getElement('taskDesc').value.trim();
    const category = getElement('taskCat').value;
    const recurrence = getElement('taskRepeat').value;
    const priority = getElement('taskPrio').value;
    let dueDate = getElement('taskDue').value || todayISO();
    const recurrenceDays = recurrence === 'customDays' ? Array.from(draftCustomDays).sort((a,b)=>a-b) : null;
    const recurrenceInterval = recurrence === 'intervalDays' ? Math.max(2, parseInt(getElement('taskInterval').value, 10) || 2) : null;
    const recEndRaw = getElement('taskRecEnd').value;
    const recurrenceEnd = recurrence !== 'none' && recEndRaw ? recEndRaw : null;
    if (!title) return;
    if (recurrence === 'customDays' && !recurrenceDays.length) { showToast('حداقل یک روز تکرار انتخاب کنید'); return; }
    const existing = id && state.tasks.find(x => x.id === id);
    const oneOccurrence = !!(existing && existing.recurrence && existing.recurrence !== 'none' && getElement('taskEditScope').value === 'one');
    if (!id || (scheduleEdited && !oneOccurrence)) dueDate = firstScheduledDate(dueDate, { recurrence, recurrenceDays });
    if (!oneOccurrence && recurrenceEnd && dueDate > recurrenceEnd) { showToast('پایان تکرار باید بعد از اولین موعد باشد'); return; }

    const tasksBeforeSave = JSON.parse(JSON.stringify(state.tasks));
    if (id) {
      const t = state.tasks.find(x => x.id === id);
      if (t) {
        if (oneOccurrence) captureSeriesTemplate(t); else delete t.seriesTemplate;
        t.title = title; t.desc = desc; t.category = category;
        t.recurrence = recurrence; t.priority = priority;
        t.dueDate = dueDate;
        t.recurrenceDays = recurrenceDays;
        t.recurrenceInterval = recurrenceInterval;
        t.recurrenceEnd = recurrenceEnd;
        t.subtasks = draftSubs;
      }
    } else {
      const seriesId = (recurrence && recurrence !== 'none') ? ('ser_' + Date.now() + Math.random().toString(36).slice(2, 5)) : null;
      state.tasks.unshift({
        id: 't_' + Date.now(), seriesId, title, desc, category, priority, dueDate,
        recurrence, recurrenceDays, recurrenceInterval, recurrenceEnd,
        completed: false, completedAt: null, completedDate: null,
        starred: false, createdAt: Date.now(), subtasks: draftSubs
      });
    }
    if (!persist(true)) { state.tasks = tasksBeforeSave; return; }
    showToast(id ? 'ویرایش ذخیره شد' : 'تسک جدید ذخیره شد');
    playFeedback('save');
    closeTaskModal(true);
    renderDashboard();
    renderAllTaskLists();
    if (getElement('view-calendar').classList.contains('active')) renderCalendar();
  }

  // ---------- Pomodoro ----------
  let pomoTotalSec = 25 * 60, pomoLeftSec = 25 * 60, pomoRunning = false, pomoInterval = null;

  function loadPomoState() {
    try {
      const raw = localStorage.getItem(POMO_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p && typeof p.left === 'number') {
        pomoTotalSec = p.total || 1500;
        pomoLeftSec = p.left;
        pomoRunning = !!p.running;
        if (pomoRunning && p.savedAt) {
          const elapsed = Math.floor((Date.now() - p.savedAt) / 1000);
          pomoLeftSec = Math.max(0, pomoLeftSec - elapsed);
        }
        const min = Math.round(pomoTotalSec / 60);
        document.querySelectorAll('.pomo-mode').forEach(b => b.classList.toggle('active', Number(b.dataset.min) === min));
        if (pomoRunning) startPomoTick();
      }
    } catch (e) {}
  }
  function savePomoState() {
    localStorage.setItem(POMO_KEY, JSON.stringify({ total: pomoTotalSec, left: pomoLeftSec, running: pomoRunning, savedAt: Date.now() }));
  }
  function renderPomodoroWidgets() { updatePomoUI(); }
  function buildPomoRingMarkup() {
    const r = 96, c = 2 * Math.PI * r;
    const remainRatio = pomoTotalSec > 0 ? pomoLeftSec / pomoTotalSec : 1;
    const offset = c * (1 - remainRatio);
    return `
      <circle cx="110" cy="110" r="${r}" fill="none" stroke="#1b2028" stroke-width="7"/>
      <circle cx="110" cy="110" r="${r}" fill="none" stroke="var(--accent)" stroke-width="7"
        stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
        transform="rotate(-90 110 110)"
        style="transition:stroke-dashoffset .35s linear, stroke .3s;filter:drop-shadow(0 0 8px var(--accent-glow));"/>`;
  }
  function updatePomoUI() {
    const m = Math.floor(pomoLeftSec / 60), s = pomoLeftSec % 60;
    const timeStr = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    const statusStr = pomoRunning ? (pomoTotalSec < 900 ? 'در حال استراحت...' : 'در حال تمرکز...') : 'آماده شروع';

    getElement('pomoTimeDisplay').textContent = timeStr;
    getElement('pomoStartBtn').textContent = pomoRunning ? 'توقف موقت' : 'شروع تمرکز';
    getElement('pomoStatusText').textContent = statusStr;
    getElement('pomoRingSvg').innerHTML = buildPomoRingMarkup();

  }

  function startPomoTick() {
    clearInterval(pomoInterval);
    pomoRunning = true;
    pomoInterval = setInterval(() => {
      if (pomoLeftSec > 0) { pomoLeftSec--; updatePomoUI(); savePomoState(); }
      else completePomodoroSession();
    }, 1000);
  }
  function togglePomodoro() {
    if (pomoRunning) { clearInterval(pomoInterval); pomoRunning = false; playFeedback('timer'); updatePomoUI(); savePomoState(); }
    else { unlockSound(); playFeedback('timer'); startPomoTick(); updatePomoUI(); savePomoState(); }
  }
  function resetPomodoro() {
    clearInterval(pomoInterval); pomoRunning = false; pomoLeftSec = pomoTotalSec;
    updatePomoUI(); savePomoState();
  }
  function completePomodoroSession() {
    clearInterval(pomoInterval); pomoRunning = false;
    const minutes = Math.round(pomoTotalSec / 60);
    const taskTitle = getElement('pomoTaskSelect').value || 'تمرکز آزاد';
    if (minutes >= 15) state.pomodoroLogs.unshift({ id: 'p_' + Date.now(), minutes, date: todayISO(), taskTitle, timestamp: Date.now() });
    if (minutes >= 15) {
      const today = todayISO();
      state.activityLog[today] = (state.activityLog[today] || 0) + 1;
      if (!state.dailyHistory[today]) state.dailyHistory[today] = [];
      state.dailyHistory[today].unshift({ title: `جلسه تمرکز ${fa(minutes)} دقیقه‌ای (${taskTitle})`, category: 'تمرکز', completedAt: Date.now() });
    }
    persist(true);
    pomoLeftSec = pomoTotalSec;
    updatePomoUI();
    renderDashboard();
    renderPomodoroWidgets();
    playFeedback('finish');
    showToast(minutes >= 15 ? `جلسه ${fa(minutes)} دقیقه‌ای ثبت شد!` : 'استراحت تمام شد');
  }
  function renderPomodoroTaskSelect() {
    const active = state.tasks.filter(t => !t.completed);
    const options = `<option value="">بدون اتصال به تسک خاص</option>` +
      active.map(t => `<option value="${escapeHtml(t.title)}">${escapeHtml(t.title)}</option>`).join('');
    const sel = getElement('pomoTaskSelect');
    const cur = sel.value; sel.innerHTML = options;
    if (cur && active.some(t => t.title === cur)) sel.value = cur;
    renderFocusQueue();
  }
  function renderFocusQueue() {
    const box = getElement('focusQueueList'), sel = getElement('pomoTaskSelect');
    if (!box || !sel) return;
    const tasks = state.tasks.filter(t=>!t.completed).slice(0,5);
    box.replaceChildren();
    if (!tasks.length) { box.innerHTML='<div class="focus-empty">تسک بازی نداری؛ از همه تسک‌ها یک تسک اضافه کن.</div>'; return; }
    tasks.forEach(task=>{
      const btn=document.createElement('button'); btn.type='button'; btn.className='focus-task'+(sel.value===task.title?' selected':'');
      btn.setAttribute('aria-pressed',String(sel.value===task.title));
      const title=document.createElement('strong'); title.textContent=task.title;
      const meta=document.createElement('span'); meta.textContent=[task.category||'کار',task.dueDate?formatPersianDate(task.dueDate):''].filter(Boolean).join(' · ');
      btn.append(title,meta); btn.onclick=()=>{sel.value=task.title;renderFocusQueue();showToast('تسک برای تمرکز انتخاب شد');}; box.appendChild(btn);
    });
  }

  // ---------- Daily History & Archive ----------
  function renderDailyHistoryLog() {
    const box = getElement('dailyHistoryContainer');
    if (!box) return;
    const dates = Object.keys(state.dailyHistory).filter(d => state.dailyHistory[d] && state.dailyHistory[d].length > 0).sort((a,b) => b.localeCompare(a));
    if (dates.length === 0) { box.innerHTML = `<div class="empty">هنوز تاریخچه‌ای ثبت نشده است.</div>`; return; }
    box.innerHTML = dates.slice(0, 25).map(dateStr => {
      const items = state.dailyHistory[dateStr];
      return `
        <div class="history-day">
          <div>
            <div class="!font-semibold">${formatPersianFullDate(dateStr)}</div>
            <div class="!text-[0.76rem] !text-ui-secondary !mt-[2px]">${escapeHtml(items.map(x => x.title).join(' • '))}</div>
          </div>
          <span class="tag tag-repeat">${fa(items.length)} فعالیت</span>
        </div>`;
    }).join('');
  }
  function renderArchivedList() {
    const box = getElement('archivedList');
    const countEl = getElement('archivedCount');
    if (!box) return;
    const arch = state.archivedTasks || [];
    if (countEl) countEl.textContent = fa(arch.length);
    if (arch.length === 0) {
      box.innerHTML = `<div class="empty">موردی در آرشیو نیست.</div>`;
      return;
    }
    box.innerHTML = arch.slice().sort((a,b) => (b.completedAt || 0) - (a.completedAt || 0)).slice(0, 30).map(t => `
      <div class="history-day">
        <div>
          <div class="!font-semibold">${escapeHtml(t.title)}</div>
          <div class="!text-[0.74rem] !text-ui-secondary">${t.completedDate ? formatPersianFullDate(t.completedDate) : ''} • ${escapeHtml(t.category || 'کار')}</div>
        </div>
        <span class="tag tag-cat">آرشیو</span>
      </div>`).join('');
  }

  // ---------- Navigation ----------
  let settingsSnapshot = '';
  function currentSettingsDraft(){return JSON.stringify(['setName','setHandle','setGoal'].map(id=>getElement(id).value));}
  function settingsDraftDirty(){return getElement('view-settings').classList.contains('active') && settingsSnapshot !== currentSettingsDraft();}
  function switchView(name, confirmed = false, afterNavigate = null) {
    const enteringSettings = name === 'settings' && !getElement('view-settings').classList.contains('active');
    let message = '';
    if (getElement('view-routines').classList.contains('active') && name !== 'routines' && routineDraftDirty()) message = 'روتین ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (name !== 'settings' && settingsDraftDirty()) message = 'تنظیمات ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (getElement('view-goals').classList.contains('active') && name !== 'goals' && getElement('goalTitle').value.trim()) message = 'هدف ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (getElement('view-notes').classList.contains('active') && name !== 'notes' && noteDirty) message = 'تغییرات یادداشت ذخیره نشده است. از صفحه خارج می‌شوی؟';
    if (message && !confirmed) { requestConfirmation(message, () => switchView(name, true, afterNavigate), { kind: 'discard' }); return false; }
    if (confirmed && getElement('view-routines').classList.contains('active') && name !== 'routines') discardRoutineDraft();
    if (confirmed && getElement('view-goals').classList.contains('active') && name !== 'goals') getElement('goalTitle').value = '';
    if (name !== 'notes') noteDirty = false;
    hideChartReport();
    closeSidebar();
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = pages.activate(name);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    document.querySelectorAll('[data-mobile-view]').forEach(b => { const active = b.dataset.mobileView === name; b.classList.toggle('is-active', active); if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (name === 'dashboard') setTimeout(renderLineChart, 20);
    else if (name === 'activity') {
      renderYearHeatmap('heatmapActivity');
      renderDailyHistoryLog();
      renderArchivedList();
      renderActivityReport();
    } else if (name === 'goals') renderGoals();
    else if (name === 'notes') renderNotes();
    else if (name === 'pomodoro') renderPomodoroWidgets();
    else if (name === 'calendar') renderCalendar();
    else if (name === 'routines') renderRoutines();
    else if (name === 'trash') renderTrash();
    else if (name === 'settings') { if (enteringSettings) { syncSettingsInputs(); settingsSnapshot=currentSettingsDraft(); } setAppearance(localStorage.getItem('todoly_appearance_v1') || 'dark'); syncSoundToggle(); }
    window.dispatchEvent(new CustomEvent('todoly:viewchange', { detail: { view: name } }));
    if (afterNavigate) afterNavigate();
    return true;
  }

  function showAllTasks() {
    switchView('tasks', false, () => {
      getElement('statusTabs').querySelector('[data-filter="all"]').click();
      getElement('catRow').querySelector('[data-cat="all"]').click();
    });
  }

  // ---------- Init Events ----------
  document.querySelectorAll('#chartRangePills .range-pill').forEach(p => {
    p.addEventListener('click', () => {
      document.querySelectorAll('#chartRangePills .range-pill').forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      chartDaysRange = Number(p.dataset.days);
      renderLineChart();
    });
  });
  document.querySelectorAll('#statusTabs .seg-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#statusTabs .seg-tab').forEach(x => x.classList.remove('active'));
      tab.classList.add('active');
      filterStatus = tab.dataset.filter;
      renderAllTaskLists();
    });
  });
  document.querySelectorAll('#catRow .cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#catRow .cat-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      filterCat = btn.dataset.cat;
      renderAllTaskLists();
    });
  });
  document.querySelectorAll('#pomoModes .pomo-mode').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#pomoModes .pomo-mode').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const min = Number(btn.dataset.min);
      clearInterval(pomoInterval); pomoRunning = false;
      pomoTotalSec = min * 60; pomoLeftSec = min * 60;
      updatePomoUI(); savePomoState();
    });
  });
  document.querySelectorAll('#customDayChips .day-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      if (draftCustomDays.has(idx)) draftCustomDays.delete(idx);
      else draftCustomDays.add(idx);
      btn.classList.toggle('active', draftCustomDays.has(idx));
      refreshScheduleEdited();
      updateRecurrenceHint();
    });
  });

  function hideChartReport() {
    const tooltip = getElement('activityTooltip');
    if (tooltip && !tooltip.hidden) document.querySelectorAll('#lineChartSvg, #reportChartSvg').forEach(svg=>svg.onpointerleave?.());
  }
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest?.('#lineChartSvg, #reportChartSvg')) hideChartReport();
  });
  window.addEventListener('scroll', hideChartReport, { passive: true });

  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
    }
    if (e.key === 'Escape') {
      hideChartReport();
      if (getElement('folderModal').classList.contains('open')) { closeFolderModal(); return; }
      if (getElement('jalaliPopover').classList.contains('open')) { closeJalaliPicker(); return; }
      if (getElement('taskModal').classList.contains('open')) { closeTaskModal(); return; }
      if (getElement('profileModal').classList.contains('open')) { closeProfileModal(); return; }
      closeSearchModal(); closeSidebar();
    }
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (getElement('view-dashboard').classList.contains('active')) renderLineChart();
      if (getElement('view-activity').classList.contains('active')) renderLineChart('activity');
    }, 120);
  });

  // ---------- Settings ----------
  function syncSettingsInputs() {
    getElement('setName').value = state.settings.userName || 'کاربر';
    getElement('setHandle').value = state.settings.userHandle || '@user';
    getElement('setGoal').value = state.settings.dailyGoal || 5;
    if(getElement('toastDuration')) getElement('toastDuration').value=String(state.settings.toastDuration||2300);
    if(getElement('backupFrequency')) getElement('backupFrequency').value=state.settings.backupFrequency||'off';
  }
  function saveSettings() {
    const name = getElement('setName').value.trim() || 'کاربر';
    let handle = getElement('setHandle').value.trim() || '@user';
    if (!handle.startsWith('@')) handle = '@' + handle;
    const goal = Math.max(1, parseInt(getElement('setGoal').value, 10) || 5);
    const previousSettings = { ...state.settings };
    state.settings.userName = name; state.settings.userHandle = handle; state.settings.dailyGoal = goal;
    if(getElement('toastDuration')) state.settings.toastDuration=Number(getElement('toastDuration').value)||2300;
    if(getElement('backupFrequency')) { const f=getElement('backupFrequency').value; if(f!==state.settings.backupFrequency) state.settings.backupReminderFrom=Date.now(); state.settings.backupFrequency=f; }
    if (!persist(true)) { state.settings = previousSettings; return; } syncSettingsInputs(); settingsSnapshot=currentSettingsDraft(); renderDashboard(); playFeedback('save'); showToast('تنظیمات ذخیره شد');
  }
  function exportJSON() {
    state.settings.lastBackupAt=Date.now(); persist(true);
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `todoly-backup-${todayISO()}.json`; a.click();
    URL.revokeObjectURL(url);
    showToast('فایل پشتیبان دانلود شد');
  }
  let backupReminderShown='';
  function checkBackupReminder(){ const f=state.settings?.backupFrequency; if(!['daily','weekly','monthly'].includes(f)) return; const base=Number(state.settings.lastBackupAt||state.settings.backupReminderFrom); if(!base)return; const days=f==='daily'?1:f==='weekly'?7:30; if(Date.now()-base>=days*86400000 && backupReminderShown!==todayISO()){backupReminderShown=todayISO();showToast('وقت تهیه فایل پشتیبان رسیده است','پشتیبان‌گیری',()=>switchView('settings'),8000);} }
  setTimeout(checkBackupReminder,1200); setInterval(checkBackupReminder,60000);
  function importJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (parsed && Array.isArray(parsed.tasks)) {
          requestConfirmation('بازیابی فایل همه داده‌های فعلی این مرورگر را جایگزین می‌کند. ابتدا بکاپ بگیر. ادامه می‌دهی؟', () => {
          const previousState = state;
          state = parsed;
          if (!Array.isArray(state.notes)) state.notes = [];
          if (!Array.isArray(state.goals)) state.goals = [];
          if (!Array.isArray(state.streakPauses)) state.streakPauses = [];
          if (!Array.isArray(state.trash)) state.trash = [];
          removeRetiredGoalFields(state);
          if (!state.dailyHistory) state.dailyHistory = {};
          if (!state.pomodoroLogs) state.pomodoroLogs = [];
          if (!state.activityLog) state.activityLog = {};
          if (!state.archivedTasks) state.archivedTasks = [];
          if (!state.routines) state.routines = [];
          if (!state.settings) state.settings = { userName: 'کاربر', userHandle: '@user', dailyGoal: 5 };
          if (!persist(true)) { state=previousState; event.target.value=''; return; }
          currentNoteId=null; noteDirty=false; getElement('noteTitle').value=''; getElement('noteFolder').value=''; getElement('noteEditor').innerHTML='';
          syncSettingsInputs();
          renderDashboard();
          renderAllTaskLists();
          renderRoutines();
          renderCalendar(); renderGoals(); renderNotes(); renderActivityReport(); renderTrash(); updateDemoNotice();
          showToast('داده‌ها بازیابی شدند');
          event.target.value = '';
          }, { kind: 'danger', acceptLabel: 'بازیابی داده‌ها', onCancel: () => { event.target.value = ''; } });
        } else showToast('فایل نامعتبر است');
      } catch { showToast('خطا در خواندن فایل'); }
    };
    reader.readAsText(file);
  }
  function resetAll(force=false) {
    if (!force) { requestConfirmation('همه داده‌ها به طور کامل حذف و صفر می‌شوند. مطمئنید؟', () => resetAll(true), { kind: 'danger' }); return; }
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(POMO_KEY);
    state = createCleanState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    pomoTotalSec = 25 * 60; pomoLeftSec = 25 * 60; pomoRunning = false;
    clearInterval(pomoInterval);
    savePomoState(); updatePomoUI(); syncSettingsInputs();
    currentNoteId=null; noteDirty=false; getElement('noteTitle').value=''; getElement('noteFolder').value=''; getElement('noteEditor').innerHTML='';
    renderDashboard(); renderAllTaskLists(); renderRoutines(); renderCalendar(); renderGoals(); renderNotes(); renderActivityReport(); renderTrash(); updateDemoNotice();
    showToast('همه داده‌ها کاملاً پاک شدند');
  }


  function updateDemoNotice(){ getElement('demoNotice').hidden = !state.demoMode; }
  // Reports: rolling periods ending today; each reports recorded activity, not inferred history.
  let reportDays=7;
  function setReportRange(n) { reportDays=n===30?30:7; renderActivityReport(); }
  function renderActivityReport() {
    const metrics=getElement('reportMetrics'); if(!metrics) return;
    const series=Array.from({length:reportDays},(_,i)=>offsetISO(i-reportDays+1));
    const counts=series.map(day=>getDayCount(day));
    const activities=counts.reduce((a,b)=>a+b,0), activeDays=counts.filter(x=>x>0).length;
    const start=series[0], end=series[series.length-1];
    const minutes=(state.pomodoroLogs||[]).filter(x=>x.date>=start&&x.date<=end&&Number(x.minutes)>=15).reduce((a,x)=>a+(Number(x.minutes)||0),0);
    metrics.innerHTML=`<div class="report-metric"><strong>${fa(activities)}</strong><span>فعالیت ثبت‌شده</span></div><div class="report-metric"><strong>${fa(activeDays)}</strong><span>روز فعال</span></div><div class="report-metric"><strong>${fa(minutes)}</strong><span>دقیقه تمرکز</span></div>`;
    getElement('reportPeriodText').textContent=`${formatPersianFullDate(start)} تا ${formatPersianFullDate(end)}`;
    if (getElement('view-activity').classList.contains('active')) renderLineChart('activity');
    document.querySelectorAll('[data-report]').forEach(b=>b.classList.toggle('active',Number(b.dataset.report)===reportDays));
  }

  const goalPeriods={week:'هفتگی',month:'ماهانه',quarter:'سه‌ماهه',year:'سالانه'};
  function goalBounds(period) {
    const today=todayISO();
    if(period==='week') { const offset=(new Date().getDay()+1)%7; return {start:offsetISO(-offset),end:offsetISO(6-offset)}; }
    const [year,month]=isoToJalali(today);
    const first=period==='year'?1:period==='quarter'?Math.floor((month-1)/3)*3+1:month;
    const last=period==='year'?12:period==='quarter'?first+2:first;
    return {start:jalaliToISO(year,first,1),end:jalaliToISO(year,last,jalaliMonthLength(year,last))};
  }
  function goalIsComplete(goal) {
    if (typeof goal.completed === 'boolean') return goal.completed;
    return Number(goal.target) > 0 && Number(goal.progress) >= Number(goal.target);
  }
  function addGoal() {
    const title=getElement('goalTitle').value.trim(), period=getElement('goalPeriod').value;
    if(!title) {showToast('برای هدف عنوان بنویس');return;}
    const {start,end}=goalBounds(period); state.goals ||= [];
    state.goals.unshift({id:'g_'+Date.now()+Math.random().toString(36).slice(2,6),title,period,completed:false,start,end});
    if(!persist(true)) return;
    getElement('goalTitle').value='';renderGoals();playFeedback('save');showToast('هدف اضافه شد');
  }
  function toggleGoal(id) {
    const goal=(state.goals||[]).find(g=>g.id===id); if(!goal)return;
    goal.completed=!goalIsComplete(goal); playFeedback(goal.completed?'check':'undo'); if(!persist(true)) return;
    renderGoals(); showToast(goal.completed?'هدف تکمیل شد':'هدف به حالت انجام‌نشده برگشت');
  }
  function deleteGoal(id,force=false) { if(!force){requestConfirmation('این هدف حذف شود؟',()=>deleteGoal(id,true),{kind:'delete'});return;} state.goals=(state.goals||[]).filter(x=>x.id!==id);persist(true);playFeedback('remove');renderGoals(); }
  function renderGoals() {
    const box=getElement('goalsList'), dashboard=getElement('dashboardGoals');
    const goals=state.goals||[];
    function createRow(g, compact) {
      const complete=goalIsComplete(g), row=document.createElement('div');
      row.className=(compact?'dashboard-goal':'goal-item')+(complete?' completed':'');
      const title=escapeHtml(g.title||'هدف');
      const label=goalPeriods[g.period]||'هدف';
      const dates = g.start && g.end ? `${formatPersianDate(g.start)} تا ${formatPersianDate(g.end)}${g.end<todayISO()?' • پایان بازه':''}` : '';
      row.innerHTML=`<div class="${compact?'goal-row dashboard-goal-inner':'goal-row'}"><input class="goal-check" type="checkbox" ${complete?'checked':''} aria-label="تکمیل ${title}" /><div class="goal-content"><strong class="goal-title">${title}</strong><div class="card-sub">${escapeHtml(label)}${compact?'':dates?' • '+dates:''}</div></div>${compact?'':`<button class="btn btn-ghost goal-delete" aria-label="حذف هدف">${ICONS.trash}</button>`}</div>`;
      row.querySelector('.goal-check').onchange=()=>toggleGoal(g.id);
      const del=row.querySelector('.goal-delete');if(del)del.onclick=()=>deleteGoal(g.id);
      return row;
    }
    if(box){box.innerHTML='';if(!goals.length)box.innerHTML='<div class="empty-state"><strong>هنوز هدفی نداری</strong><p>عنوان و بازه اولین هدفت را در فرم بالا وارد کن.</p></div>';else goals.forEach(g=>box.appendChild(createRow(g,false)));}
    if(dashboard){dashboard.innerHTML='';const preview=[...goals].sort((a,b)=>Number(goalIsComplete(a))-Number(goalIsComplete(b))).slice(0,2);
      if(!preview.length)dashboard.innerHTML='<div class="card-sub">هدفی نداری؛ از بخش هدف‌ها یکی بساز.</div>';else preview.forEach(g=>dashboard.appendChild(createRow(g,true)));}
  }

  let currentNoteId=null, noteDirty=false;
  function safeNoteHTML(html) {
    const template=document.createElement('template');template.innerHTML=String(html||'');
    // Tiptap serializes task state on the list item, sometimes without an input.
    // Recreate the old editor's checkbox before removing editor-specific attributes.
    template.content.querySelectorAll('li[data-type="taskItem"]').forEach(item=>{
      let box=item.querySelector(':scope > label > input[type="checkbox"], :scope > input[type="checkbox"]');
      if(!box){box=document.createElement('input');box.type='checkbox';item.prepend(box);}
      box.toggleAttribute('checked',item.getAttribute('data-checked')==='true');
    });
    const allowed=new Set(['B','STRONG','I','EM','U','S','STRIKE','P','DIV','BR','UL','OL','LI','BLOCKQUOTE','H1','H2','H3','H4','H5','H6','PRE','CODE','HR','A']);
    function clean(node) {
      for(const child of Array.from(node.childNodes)) {
        if(child.nodeType===Node.TEXT_NODE) continue;
        if(child.nodeType!==Node.ELEMENT_NODE) { child.remove(); continue; }
        if(['SCRIPT','STYLE','IFRAME','OBJECT','IMG','SVG','VIDEO','AUDIO'].includes(child.tagName)) {child.remove();continue;}
        if(child.tagName==='INPUT') { if((child.getAttribute('type')||'').toLowerCase()!=='checkbox'){child.remove();continue;} const checked=child.hasAttribute('checked'); Array.from(child.attributes).forEach(a=>child.removeAttribute(a.name));child.setAttribute('type','checkbox');child.setAttribute('contenteditable','false');child.setAttribute('class','goal-check note-check');if(checked)child.setAttribute('checked','');continue; }
        clean(child);
        if(!allowed.has(child.tagName)) { child.replaceWith(...child.childNodes);continue; }
        const href=child.tagName==='A'?child.getAttribute('href'):null;
        Array.from(child.attributes).forEach(a=>child.removeAttribute(a.name));
        if(child.tagName==='A' && href && /^(https?:|mailto:)/i.test(href)) {child.setAttribute('href',href);child.setAttribute('rel','noopener noreferrer');child.setAttribute('target','_blank');}
      }
    }
    clean(template.content);return template.innerHTML;
  }
  function pasteNote(e) {e.preventDefault();const html=e.clipboardData.getData('text/html');const text=e.clipboardData.getData('text/plain');if(html) document.execCommand('insertHTML',false,safeNoteHTML(html));else document.execCommand('insertText',false,text); noteDirty=true;}
  function noteFormat(command) {getElement('noteEditor').focus();document.execCommand(command,false,null);noteDirty=true;}
  function renderNotes() {
    const box=getElement('notesList');if(!box)return;box.innerHTML='';
    const notes=state.notes||[];if(!notes.length)box.innerHTML='<div class="card-sub">یادداشتی نداری.</div>';
    notes.forEach(note=>{const button=document.createElement('button');button.className='note-item'+(note.id===currentNoteId?' active':'');button.textContent=note.title;button.onclick=()=>openNote(note.id);box.appendChild(button);});
    if(currentNoteId && !notes.some(n=>n.id===currentNoteId)) currentNoteId=null;
  }
  function openNote(id, force=false) {
    if(noteDirty && !force){requestConfirmation('تغییرات ذخیره نشده است. یادداشت دیگری باز شود؟',()=>openNote(id,true),{kind:'discard'});return;}
    const n=(state.notes||[]).find(x=>x.id===id);if(!n)return;currentNoteId=id;noteDirty=false;
    getElement('noteTitle').value=n.title;getElement('noteEditor').innerHTML=safeNoteHTML(n.content);renderNotes();
  }
  function newNote(force=false) {
    if(noteDirty && !force){requestConfirmation('تغییرات ذخیره نشده است. یادداشت جدید باز شود؟',()=>newNote(true),{kind:'discard'});return;}
    currentNoteId=null;noteDirty=false;getElement('noteTitle').value='';getElement('noteEditor').innerHTML='';renderNotes();getElement('noteTitle').focus();
  }
  function saveNote() {
    const title=getElement('noteTitle').value.trim(), content=safeNoteHTML(getElement('noteEditor').innerHTML);
    if(!title){showToast('برای یادداشت عنوان بنویس');return;}
    state.notes ||= [];let n=state.notes.find(x=>x.id===currentNoteId);const prior=n?{...n}:null;
    if(!n){n={id:'n_'+Date.now()+Math.random().toString(36).slice(2,6)};state.notes.unshift(n);}
    n.title=title;n.content=content;n.updatedAt=Date.now();
    if(!persist(true)){if(prior)Object.assign(n,prior);else state.notes=state.notes.filter(x=>x!==n);return;}
    currentNoteId=n.id;noteDirty=false;getElement('noteEditor').innerHTML=content;renderNotes();playFeedback('save');showToast('یادداشت ذخیره شد');
  }
  function deleteCurrentNote(force=false) {
    if(!currentNoteId){showToast('یادداشتی انتخاب نشده');return;}
    if(!force){requestConfirmation('این یادداشت حذف شود؟',()=>deleteCurrentNote(true),{kind:'delete'});return;}state.notes=(state.notes||[]).filter(x=>x.id!==currentNoteId);persist(true);currentNoteId=null;noteDirty=false;getElement('noteTitle').value='';getElement('noteEditor').innerHTML='';renderNotes();showToast('یادداشت حذف شد');
  }
  window.addEventListener('beforeunload', e=>{if(noteDirty || taskDraftDirty() || profileDraftDirty() || settingsDraftDirty() || (getElement('view-goals').classList.contains('active') && getElement('goalTitle').value.trim()) || (getElement('view-routines').classList.contains('active') && routineDraftDirty()) || (getElement('goalStepModal').classList.contains('open') && getElement('goalStepTitle').value.trim()) || (getElement('folderModal').classList.contains('open') && getElement('newFolderName').value.trim())){e.preventDefault();e.returnValue='';}});

// Todoly v7: local-first additions
let openGoalIds=new Set();
function v7commit(fn){const old=JSON.parse(JSON.stringify(state)); try{fn();if(!persist(true)){state=old;return false;}return true;}catch(e){state=old;console.error(e);showToast('تغییرات ذخیره نشد');return false;}}
function v7refresh(){renderDashboard();renderAllTaskLists();renderNotes();renderTrash();renderActivityReport();if(getElement('view-calendar').classList.contains('active'))renderCalendar();}
function trashRecord(type,id){const key={task:'tasks',goal:'goals',note:'notes'}[type];if(!key)return null;let tid='trash_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);const idx=state[key].findIndex(x=>x.id===id);if(idx<0)return null;const ok=v7commit(()=>{state.trash ||= [];const [item]=state[key].splice(idx,1);state.trash.unshift({id:tid,type,item,index:idx,deletedAt:Date.now()});});return ok?tid:null;}
function restoreTrash(id,quiet=false){const record=(state.trash||[]).find(x=>x.id===id);if(!record)return;const key={task:'tasks',goal:'goals',note:'notes'}[record.type];if(!key)return;if(state[key].some(x=>x.id===record.item.id)){showToast('این مورد از قبل وجود دارد');return;}if(!v7commit(()=>{const item=record.item;if(record.type==='task'&&item.completed)item.restoredAt=Date.now();state[key].splice(Math.min(record.index||0,state[key].length),0,item);state.trash=state.trash.filter(x=>x.id!==id);} ))return;v7refresh();if(!quiet)showToast('مورد بازیابی شد');}
function purgeTrash(id,force=false){if(!force){requestConfirmation('این مورد برای همیشه پاک شود؟ این کار قابل بازگشت نیست.',()=>purgeTrash(id,true),{kind:'danger'});return;}if(v7commit(()=>{state.trash=(state.trash||[]).filter(x=>x.id!==id);})){renderTrash();showToast('برای همیشه حذف شد');}}
deleteTask=function(id){const tid=trashRecord('task',id);if(!tid)return;playFeedback('remove');v7refresh();showToast('تسک به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);};
deleteGoal=function(id,force=false){if(!force){requestConfirmation('هدف به سطل زباله منتقل شود؟',()=>deleteGoal(id,true),{kind:'delete'});return;}const tid=trashRecord('goal',id);if(tid){v7refresh();playFeedback('remove');showToast('هدف به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);}};
deleteCurrentNote=function(force=false){if(!currentNoteId){showToast('یادداشتی انتخاب نشده');return;}if(!force){requestConfirmation(noteDirty?'تغییرات ذخیره‌نشده کنار گذاشته می‌شوند و یادداشت به سطل زباله می‌رود. ادامه می‌دهی؟':'یادداشت به سطل زباله منتقل شود؟',()=>deleteCurrentNote(true),{kind:'delete'});return;}const tid=trashRecord('note',currentNoteId);if(!tid)return;currentNoteId=null;noteDirty=false;getElement('noteTitle').value='';getElement('noteFolder').value='';getElement('noteEditor').innerHTML='';v7refresh();showToast('یادداشت به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);};
function renderTrash(){const box=getElement('trashList');if(!box)return;box.innerHTML='';const rows=state.trash||[];if(!rows.length){box.innerHTML='<div class="empty">سطل زباله خالی است.</div>';return;}rows.forEach(r=>{const row=document.createElement('div');row.className='trash-row';const txt=document.createElement('div');const title=document.createElement('strong');title.textContent=r.item?.title||'بدون عنوان';const sub=document.createElement('div');sub.className='card-sub';sub.textContent=({task:'تسک',goal:'هدف',note:'یادداشت'}[r.type]||'مورد')+' • '+(r.deletedAt?new Date(r.deletedAt).toLocaleDateString('fa-IR'):'');txt.append(title,sub);const actions=document.createElement('div');actions.className='v7-actions';const restore=document.createElement('button');restore.className='btn btn-ghost';restore.textContent='بازیابی';restore.onclick=()=>restoreTrash(r.id);const purge=document.createElement('button');purge.className='btn btn-ghost';purge.textContent='حذف دائمی';purge.onclick=()=>purgeTrash(r.id);actions.append(restore,purge);row.append(txt,actions);box.appendChild(row);});}
addGoal=function(){const inp=getElement('goalTitle'),title=inp.value.trim(),period=getElement('goalPeriod').value;if(!title){showToast('برای هدف عنوان بنویس');return;}const {start,end}=goalBounds(period);if(!v7commit(()=>{state.goals ||= [];state.goals.unshift({id:'g_'+Date.now()+Math.random().toString(36).slice(2,6),title,period,completed:false,start,end});}))return;inp.value='';renderGoals();playFeedback('save');showToast('هدف اضافه شد');};
toggleGoal=function(id){const goal=(state.goals||[]).find(g=>g.id===id);if(!goal)return;const complete=!goalIsComplete(goal);if(!v7commit(()=>goal.completed=complete))return;playFeedback(complete?'check':'undo');renderGoals();showToast(complete?'هدف تکمیل شد':'هدف به حالت انجام‌نشده برگشت');};
function insertNoteChecklist(){const ed=getElement('noteEditor');ed.focus();document.execCommand('insertHTML',false,'<p><input type="checkbox" contenteditable="false"> مورد جدید</p>');noteDirty=true;}
function noteCheckboxChanged(e){if(e.target.matches('input[type=checkbox]')){e.target.toggleAttribute('checked',e.target.checked);noteDirty=true;}}
renderNotes=function(){const box=getElement('notesList');if(!box)return;box.innerHTML='';const all=state.notes||[];const query=getElement('noteSearch').value.trim().toLocaleLowerCase('fa');const sel=getElement('noteFolderFilter');const current=sel.value;const folders=folderNames();sel.innerHTML='<option value="">همه پوشه‌ها</option><option value="__none__">بدون پوشه</option>';folders.forEach(folder=>{let o=document.createElement('option');o.value=folder;o.textContent=folder;sel.append(o);});sel.value=[...sel.options].some(o=>o.value===current)?current:'';const filtered=all.filter(n=>{const tmp=document.createElement('div');tmp.innerHTML=safeNoteHTML(n.content);const text=((n.title||'')+' '+tmp.textContent+' '+(n.folder||'')).toLocaleLowerCase('fa');return (!query||text.includes(query))&&(!sel.value||(sel.value==='__none__'?!n.folder:n.folder===sel.value));}).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(b.updatedAt||0)-(a.updatedAt||0));if(!filtered.length)box.innerHTML=all.length?'<div class="empty-state empty-state-compact"><strong>یادداشتی پیدا نشد</strong><p>عبارت جستجو یا پوشه را تغییر بده.</p></div>':'<div class="empty-state empty-state-compact"><strong>هنوز یادداشتی نداری</strong><p>عنوان و متن اولین یادداشتت را در ویرایشگر بنویس و ذخیره کن.</p></div>'; filtered.forEach(note=>{const b=document.createElement('button');b.className='note-item'+(note.id===currentNoteId?' active':'');const title=document.createElement('strong');title.textContent=(note.pinned?'📌 ':'')+note.title;const sub=document.createElement('span');sub.className='card-sub';sub.textContent=note.folder||'بدون پوشه';b.append(title,sub);b.onclick=()=>openNote(note.id);box.append(b);});if(currentNoteId&&!all.some(n=>n.id===currentNoteId))currentNoteId=null;const pin=getElement('notePinBtn');const currentNote=all.find(n=>n.id===currentNoteId);pin.textContent=currentNote?.pinned?'برداشتن سنجاق':'سنجاق یادداشت';pin.setAttribute('aria-pressed',String(!!currentNote?.pinned));};
openNote=function(id,force=false){if(noteDirty&&!force){requestConfirmation('تغییرات ذخیره نشده است. یادداشت دیگری باز شود؟',()=>openNote(id,true),{kind:'discard'});return;}const n=(state.notes||[]).find(x=>x.id===id);if(!n)return;currentNoteId=id;noteDirty=false;getElement('noteTitle').value=n.title;getElement('noteFolder').value=n.folder||'';getElement('noteEditor').innerHTML=safeNoteHTML(n.content);renderNotes();};
newNote=function(force=false){if(noteDirty&&!force){requestConfirmation('تغییرات ذخیره نشده است. یادداشت جدید باز شود؟',()=>newNote(true),{kind:'discard'});return;}currentNoteId=null;noteDirty=false;getElement('noteTitle').value='';getElement('noteFolder').value='';getElement('noteEditor').innerHTML='';renderNotes();getElement('noteTitle').focus();};
saveNote=function(){const title=getElement('noteTitle').value.trim(),content=safeNoteHTML(getElement('noteEditor').innerHTML),folder=getElement('noteFolder').value.trim();if(!title){showToast('برای یادداشت عنوان بنویس');return;}let id=currentNoteId||'n_'+Date.now()+Math.random().toString(36).slice(2,6);if(!v7commit(()=>{state.notes ||= [];let n=state.notes.find(x=>x.id===id);if(!n){n={id};state.notes.unshift(n);}Object.assign(n,{title,content,folder,updatedAt:Date.now()});}))return;currentNoteId=id;noteDirty=false;getElement('noteEditor').innerHTML=content;renderNotes();playFeedback('save');showToast('یادداشت ذخیره شد');};
function toggleNotePin(){const n=state.notes.find(x=>x.id===currentNoteId);if(!n){showToast('ابتدا یادداشت را ذخیره کن');return;}if(v7commit(()=>n.pinned=!n.pinned))renderNotes();}
const originalReport=renderActivityReport;
renderActivityReport=function(){originalReport();const box=getElement('reportCompare');if(!box)return;const days=reportDays;function sum(from,to){const seq=Array.from({length:days},(_,i)=>offsetISO(from+i));const count=seq.map(getDayCount);return {n:count.reduce((a,b)=>a+b,0),active:count.filter(n=>n>0).length,minutes:(state.pomodoroLogs||[]).filter(x=>x.date>=seq[0]&&x.date<=seq[seq.length-1]&&Number(x.minutes)>=15).reduce((a,x)=>a+(Number(x.minutes)||0),0),start:seq[0],end:seq[seq.length-1]};}const a=sum(1-days,0),b=sum(1-2*days,-days);const metric=(label,x,y)=>`<div class="compare-metric"><span>${label}</span><strong>${fa(x)} <small>در برابر</small> ${fa(y)}</strong><small>${x===y?'بدون تغییر':fa(Math.abs(x-y))+(x>y?' بیشتر':' کمتر')}</small></div>`;box.innerHTML=`<div class="compare-head"><strong>مقایسه با ${fa(days)} روز قبل‌تر</strong><span class="card-sub">${formatPersianDate(b.start)} تا ${formatPersianDate(b.end)}</span></div><div class="compare-grid">${metric('فعالیت',a.n,b.n)}${metric('روز فعال',a.active,b.active)}${metric('دقیقه تمرکز',a.minutes,b.minutes)}</div><div class="card-sub">عدد اول مربوط به بازه انتخابی و عدد دوم مربوط به بازه قبل است.</div>`;};

// v8 reusable folders (the v7 note.folder string remains unchanged)
function folderNames(){return [...new Set([...(state.noteFolders||[]),...(state.notes||[]).map(n=>n.folder||'')].map(x=>String(x).trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fa'));}
function refreshFolderOptions(){const filter=getElement('noteFolderFilter'), picker=getElement('noteFolder');const f=filter.value,p=picker.value;const names=folderNames();filter.replaceChildren(new Option('همه پوشه‌ها',''),new Option('بدون پوشه','__none__'));picker.replaceChildren(new Option('بدون پوشه',''));for(const n of names){const count=(state.notes||[]).filter(note=>note.folder===n).length;filter.add(new Option(n+' ('+fa(count)+')',n));picker.add(new Option(n,n));}filter.value=[...filter.options].some(o=>o.value===f)?f:'';picker.value=[...picker.options].some(o=>o.value===p)?p:'';}
function openFolderForm(){getElement('newFolderName').value='';getElement('folderModal').classList.add('open');setTimeout(()=>getElement('newFolderName').focus(),50);}
function closeFolderModal(force=false){const modal=getElement('folderModal');if(!modal.classList.contains('open'))return true;if(!force&&getElement('newFolderName').value.trim()){requestConfirmation('نام پوشه ذخیره نشده است. از فرم خارج می‌شوی؟',()=>closeFolderModal(true),{kind:'discard'});return false;}modal.classList.remove('open');getElement('newFolderName').value='';return true;}
function createFolder(e){e.preventDefault();const inp=getElement('newFolderName');const name=inp.value.trim();if(!name){showToast('نام پوشه را بنویس');return;}let found=folderNames().find(n=>n.toLocaleLowerCase('fa')===name.toLocaleLowerCase('fa'));if(!found){if(!v7commit(()=>{state.noteFolders ||= [];state.noteFolders.push(name);} ))return;found=name;}refreshFolderOptions();getElement('noteFolder').value=found;noteDirty=true;inp.value='';closeFolderModal(true);renderNotes();showToast('پوشه آماده انتخاب است');}
const v7RenderNotes=renderNotes;
renderNotes=function(){v7RenderNotes();refreshFolderOptions();renderFolderSummary();};
function renderFolderSummary(){
  const box=getElement('folderSummary'); if(!box)return; box.replaceChildren();
  const notes=state.notes||[], filter=getElement('noteFolderFilter');
  const folders=[['همه یادداشت‌ها','',notes.length],['بدون پوشه','__none__',notes.filter(n=>!n.folder).length],...folderNames().map(name=>[name,name,notes.filter(n=>n.folder===name).length])];
  folders.forEach(([name,value,count])=>{const b=document.createElement('button');b.type='button';b.className='folder-chip'+(filter.value===value?' active':'');b.setAttribute('aria-pressed',String(filter.value===value));const text=document.createElement('span');text.textContent=name;const num=document.createElement('small');num.textContent=fa(count);num.setAttribute('aria-label',`${fa(count)} یادداشت`);b.append(text,num);b.onclick=()=>{filter.value=value;renderNotes();};box.append(b);});
}
openNote=function(id,force=false){if(noteDirty&&!force){requestConfirmation('تغییرات ذخیره نشده است. یادداشت دیگری باز شود؟',()=>openNote(id,true),{kind:'discard'});return;}const n=(state.notes||[]).find(x=>x.id===id);if(!n)return;currentNoteId=id;noteDirty=false;getElement('noteTitle').value=n.title;getElement('noteEditor').innerHTML=safeNoteHTML(n.content);refreshFolderOptions();getElement('noteFolder').value=n.folder||'';renderNotes();};
let trashFilter='all';
renderTrash=function(){const box=getElement('trashList');if(!box)return;const all=state.trash||[];document.querySelectorAll('[data-trash-filter]').forEach(b=>{let v=b.dataset.trashFilter;b.classList.toggle('active',v===trashFilter);b.setAttribute('aria-pressed',String(v===trashFilter));b.querySelector('small').textContent=fa(v==='all'?all.length:all.filter(r=>r.type===v).length);});const rows=all.filter(r=>trashFilter==='all'||r.type===trashFilter);box.innerHTML='';if(!rows.length){box.innerHTML='<div class="empty">موردی برای نمایش نیست.</div>';return;}rows.forEach(r=>{const row=document.createElement('div');row.className='trash-row';const txt=document.createElement('div');const title=document.createElement('strong');title.textContent=r.item?.title||'بدون عنوان';const sub=document.createElement('div');sub.className='card-sub';sub.textContent=({task:'تسک',goal:'هدف',note:'یادداشت'}[r.type]||'مورد')+' • '+(r.deletedAt?new Date(r.deletedAt).toLocaleDateString('fa-IR'):'');txt.append(title,sub);const actions=document.createElement('div');actions.className='v7-actions';const restore=document.createElement('button');restore.className='btn btn-ghost';restore.textContent='بازیابی';restore.onclick=()=>restoreTrash(r.id);const purge=document.createElement('button');purge.className='btn btn-ghost';purge.textContent='حذف دائمی';purge.onclick=()=>purgeTrash(r.id);actions.append(restore,purge);row.append(txt,actions);box.appendChild(row);});};
function setTrashFilter(type){trashFilter=type;renderTrash();}
const V8_ICONS={pin:icon('flag'),trash:icon('trash'),close:'<span class="inline-flex rotate-45">'+icon('add')+'</span>'};
renderGoals=function(){const box=getElement('goalsList'),dash=getElement('dashboardGoals'), goals=state.goals||[];
function row(g,compact){const el=document.createElement('div');el.className=(compact?'dashboard-goal':'goal-item')+(goalIsComplete(g)?' completed':'');const main=document.createElement('div');main.className='goal-row'+(compact?' dashboard-goal-inner':'');const check=document.createElement('input');check.type='checkbox';check.className='goal-check';check.checked=goalIsComplete(g);check.setAttribute('aria-label','تکمیل هدف');check.onchange=()=>toggleGoal(g.id);const content=document.createElement('div');content.className='goal-content';const titleLine=document.createElement('div');titleLine.className='goal-title-line';const title=document.createElement('strong');title.className='goal-title';title.textContent=g.title||'هدف';titleLine.append(title);if(g.pinned){const marker=document.createElement('span');marker.className='goal-pin-marker';marker.innerHTML=V8_ICONS.pin;marker.title='هدف سنجاق‌شده';titleLine.append(marker);}const sub=document.createElement('div');sub.className='card-sub';sub.textContent=(goalPeriods[g.period]||'هدف')+(!compact&&g.start&&g.end?' • '+formatPersianDate(g.start)+' تا '+formatPersianDate(g.end):'');content.append(titleLine,sub);main.append(check,content);el.append(main);if(compact)return el;
const actions=document.createElement('div');actions.className='goal-icon-actions';function button(svg,label,fn,active){const b=document.createElement('button');b.type='button';b.className='goal-icon'+(active?' is-active':'');b.innerHTML=svg;b.title=label;if(label==='حذف هدف')b.classList.add('is-danger');b.setAttribute('aria-label',label);if(typeof active==='boolean')b.setAttribute('aria-pressed',String(active));b.onclick=fn;actions.append(b);}button(V8_ICONS.pin,g.pinned?'برداشتن سنجاق':'سنجاق هدف',()=>{if(!g.pinned&&goals.filter(x=>x.pinned).length>=2){showToast('حداکثر دو هدف را سنجاق کن');return;}if(v7commit(()=>g.pinned=!g.pinned)){playFeedback(g.pinned?'save':'undo');renderGoals();}},!!g.pinned);button(''+icon('add')+'','افزودن قدم',()=>openGoalStepModal(g.id));button(V8_ICONS.trash,'حذف هدف',()=>deleteGoal(g.id));main.append(actions);
const steps=document.createElement('div');steps.className='goal-steps';(g.steps||[]).forEach(step=>{const line=document.createElement('div');line.className='goal-step sub-row'+(step.done?' done':'');const c=document.createElement('input');c.type='checkbox';c.className='goal-check sub-box';c.checked=!!step.done;c.setAttribute('aria-label','تکمیل قدم');c.onchange=()=>{if(v7commit(()=>step.done=c.checked)){playFeedback(c.checked?'check':'undo');renderGoals();}};const label=document.createElement('span');label.className='step-title';label.textContent=step.title;const del=document.createElement('button');del.type='button';del.className='goal-step-delete';del.innerHTML=V8_ICONS.close;del.setAttribute('aria-label','حذف قدم');del.onclick=()=>{if(v7commit(()=>g.steps=g.steps.filter(s=>s.id!==step.id))){playFeedback('remove');renderGoals();}};line.append(c,label,del);steps.append(line);});if((g.steps||[]).length)el.append(steps);return el;}
if(box){box.innerHTML='';if(!goals.length)box.innerHTML='<div class="empty-state"><strong>هنوز هدفی نداری</strong><p>عنوان و بازه اولین هدفت را در فرم بالا وارد کن.</p></div>';else [...goals].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).forEach(g=>box.append(row(g,false)));}if(dash){dash.innerHTML='';const pinned=goals.filter(g=>g.pinned).slice(0,2),others=goals.filter(g=>!g.pinned).sort((a,b)=>Number(goalIsComplete(a))-Number(goalIsComplete(b)));const preview=pinned.concat(others).slice(0,2);if(!preview.length)dash.innerHTML='<div class="card-sub">هدفی برای نمایش نداری.</div>';else preview.forEach(g=>dash.append(row(g,true)));}};
// Accessible styled task picker; the native select remains the source of truth.
function syncPomoPicker(){
 const select=getElement('pomoTaskSelect'),label=getElement('pomoSelectedLabel'),list=getElement('pomoPickerList');
 if(!select||!label||!list)return;
 const current=select.value;label.textContent=current||'بدون اتصال به تسک خاص';
 const focusedValue=document.activeElement?.dataset?.pomoValue;
 list.replaceChildren();
 for(const option of select.options){
  const value=option.value,btn=document.createElement('button');btn.type='button';btn.className='pomo-option';btn.setAttribute('role','option');btn.setAttribute('aria-selected',String(value===current));btn.dataset.pomoValue=value;
  const text=document.createElement('span');text.textContent=value||'بدون اتصال به تسک خاص';btn.append(text);
  if(value===current){const check=document.createElement('span');check.className='pomo-option-check';check.setAttribute('aria-hidden','true');check.textContent='✓';btn.append(check);}
  btn.onclick=()=>{select.value=value;renderFocusQueue();closePomoPicker();getElement('pomoPickerButton').focus();};
  btn.onkeydown=e=>{let all=[...list.querySelectorAll('[role=option]')],index=all.indexOf(btn);if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){e.preventDefault();let next=e.key==='Home'?0:e.key==='End'?all.length-1:(index+(e.key==='ArrowDown'?1:-1)+all.length)%all.length;all[next].focus();}else if(e.key==='Escape'){e.preventDefault();closePomoPicker();getElement('pomoPickerButton').focus();}};
  list.append(btn);
 }
 if(focusedValue!==undefined){const el=[...list.querySelectorAll('[role=option]')].find(x=>x.dataset.pomoValue===focusedValue);if(el)el.focus();}
}
function closePomoPicker(){getElement('pomoPickerList').hidden=true;getElement('pomoPickerButton').setAttribute('aria-expanded','false');}
function openPomoPicker(focusOption=false){syncPomoPicker();const list=getElement('pomoPickerList');list.hidden=false;getElement('pomoPickerButton').setAttribute('aria-expanded','true');if(focusOption)(list.querySelector('[aria-selected=true]')||list.querySelector('[role=option]'))?.focus();}
function togglePomoPicker(){const list=getElement('pomoPickerList');if(list.hidden)openPomoPicker();else closePomoPicker();}
const v9RenderPomoSelect=renderPomodoroTaskSelect;
renderPomodoroTaskSelect=function(){v9RenderPomoSelect();syncPomoPicker();};
const v9RenderFocusQueue=renderFocusQueue;
renderFocusQueue=function(){v9RenderFocusQueue();syncPomoPicker();};
document.addEventListener('click',e=>{if(!e.target.closest?.('#pomoPicker'))closePomoPicker();});
document.addEventListener('keydown',e=>{if(e.target?.id==='pomoPickerButton'&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();openPomoPicker(true);}else if(e.key==='Escape'&&!getElement('pomoPickerList').hidden){closePomoPicker();getElement('pomoPickerButton').focus();}});

// All enhanced selects preserve the native control as the source of truth.
const tdSelects=new Map();let tdOpen=null;
const tdList=document.createElement('div');tdList.className='pomo-picker-list td-select-list';tdList.id='tdSelectList';tdList.setAttribute('role','listbox');tdList.hidden=true;document.body.append(tdList);
function tdText(s,o){return o ? o.textContent : '';}
function tdSync(s){const e=tdSelects.get(s);if(!e)return;const o=s.selectedOptions[0], text=tdText(s,o);if(e.label.textContent!==text)e.label.textContent=text;e.button.disabled=s.disabled;}
function tdSyncAll(){tdSelects.forEach((_,s)=>tdSync(s));}
function tdClose(focus=false){if(!tdOpen)return;const b=tdOpen.button;tdOpen=null;tdList.hidden=true;b.setAttribute('aria-expanded','false');if(focus&&b.isConnected)b.focus();}
function tdShow(s,focus=false){const e=tdSelects.get(s);if(!e||s.disabled)return;tdClose();tdOpen=e;tdList.replaceChildren();tdList.setAttribute('aria-label',e.button.getAttribute('aria-label'));[...s.options].forEach((o,i)=>{const b=document.createElement('button');b.type='button';b.className='pomo-option';b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.selected));b.disabled=o.disabled;const span=document.createElement('span');span.textContent=tdText(s,o);b.append(span);if(o.selected){const mark=document.createElement('span');mark.className='pomo-option-check';mark.setAttribute('aria-hidden','true');mark.textContent='✓';b.append(mark);}b.onclick=()=>{s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));tdSyncAll();tdClose(true);};b.onkeydown=ev=>{const a=[...tdList.querySelectorAll('[role=option]:not(:disabled)')],idx=a.indexOf(b);if(['ArrowDown','ArrowUp','Home','End'].includes(ev.key)){ev.preventDefault();a[ev.key==='Home'?0:ev.key==='End'?a.length-1:(idx+(ev.key==='ArrowDown'?1:-1)+a.length)%a.length]?.focus();}else if(ev.key==='Escape'){ev.preventDefault();tdClose(true);}else if(ev.key==='Tab')tdClose();};tdList.append(b);});tdList.hidden=false;e.button.setAttribute('aria-expanded','true');tdPosition(e);if(focus)(tdList.querySelector('[aria-selected=true]:not(:disabled)')||tdList.querySelector('[role=option]:not(:disabled)'))?.focus();}
function tdInitSelects(){document.querySelectorAll('select:not(#pomoTaskSelect)').forEach(s=>{const wrap=document.createElement('div');wrap.className='td-select'+(s.classList.contains('hm-year-select')?' td-year':'');const b=document.createElement('button');b.type='button';b.className='pomo-picker-button td-select-button';b.setAttribute('role','combobox');b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-controls','tdSelectList');b.setAttribute('aria-expanded','false');const assoc=(s.id&&document.querySelector('label[for="'+s.id+'"]'))||s.closest('.field')?.querySelector('label');b.setAttribute('aria-label',s.getAttribute('aria-label')||assoc?.textContent||s.title||'انتخاب');const label=document.createElement('span');b.append(label);b.insertAdjacentHTML('beforeend',''+icon('arrow-down-02')+'');s.before(wrap);wrap.append(s,b);s.hidden=true;const entry={button:b,label,wrap};tdSelects.set(s,entry);const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');Object.defineProperty(s,'value',{configurable:true,get(){return desc.get.call(this)},set(v){desc.set.call(this,v);queueMicrotask(()=>tdSync(this));}});b.onclick=()=>tdOpen===entry?tdClose():tdShow(s);b.onkeydown=ev=>{if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();tdShow(s,true);}};if(assoc)assoc.addEventListener('click',ev=>{ev.preventDefault();b.focus();});s.addEventListener('change',tdSyncAll);new MutationObserver(()=>tdSync(s)).observe(s,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected']});tdSync(s);});}
document.addEventListener('pointerdown',ev=>{if(tdOpen&&!tdList.contains(ev.target)&&!tdOpen.wrap.contains(ev.target))tdClose();});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&tdOpen){ev.stopPropagation();tdClose(true);}},true);
function tdPosition(entry){const r=entry.button.getBoundingClientRect();if(r.bottom<0 || r.top>innerHeight){tdClose();return;}const below=innerHeight-r.bottom-12,above=r.top-12,openBelow=below>=Math.min(220,above);tdList.style.left=Math.max(8,Math.min(innerWidth-r.width-8,r.left))+'px';tdList.style.width=Math.min(r.width,innerWidth-16)+'px';tdList.style.maxHeight=Math.max(90,Math.min(240,(openBelow?below:above)-6))+'px';tdList.style.top=openBelow?(r.bottom+6)+'px':'auto';tdList.style.bottom=openBelow?'auto':(innerHeight-r.top+6)+'px';}
document.addEventListener('scroll',ev=>{if(tdOpen&&!tdList.contains(ev.target))tdPosition(tdOpen);},true);window.addEventListener('resize',()=>{if(tdOpen)tdPosition(tdOpen);});
// Keep steps and their editor inside the card content column.
const tdOriginalGoals=renderGoals;
renderGoals=function(){tdOriginalGoals();document.querySelectorAll('#goalsList .goal-item').forEach(card=>{const content=card.querySelector('.goal-content'),steps=card.querySelector(':scope > .goal-steps'),form=card.querySelector(':scope > .goal-step-form');if(steps)content.append(steps);if(form)content.append(form);});};
// Task-like cards with the original trash counters and actions.
renderTrash=function(){const box=getElement('trashList'),all=state.trash||[];if(!box)return;document.querySelectorAll('[data-trash-filter]').forEach(b=>{const k=b.dataset.trashFilter;b.classList.toggle('active',k===trashFilter);b.setAttribute('aria-pressed',String(k===trashFilter));b.querySelector('small').textContent=fa(k==='all'?all.length:all.filter(r=>r.type===k).length);});const clear=getElement('emptyTrash');if(clear)clear.disabled=!all.length;const rows=all.filter(r=>trashFilter==='all'||r.type===trashFilter);box.replaceChildren();if(!rows.length){const empty=document.createElement('div');empty.className='empty-state';empty.innerHTML=all.length?'<strong>موردی در این دسته نیست</strong><p>برای دیدن موارد دیگر، فیلتر سطل زباله را تغییر بده.</p>':'<strong>سطل زباله خالی است</strong><p>تسک‌ها، هدف‌ها و یادداشت‌های حذف‌شده اینجا قرار می‌گیرند.</p>';box.append(empty);return;}for(const r of rows){const card=document.createElement('div');card.className='task-card trash-card';const main=document.createElement('div');main.className='task-main';const top=document.createElement('div');top.className='task-top';const title=document.createElement('span');title.className='task-title';title.textContent=r.item?.title||'بدون عنوان';const tag=document.createElement('span');tag.className='tag tag-cat';tag.textContent=({task:'تسک',goal:'هدف',note:'یادداشت'}[r.type]||'مورد');top.append(title,tag);const meta=document.createElement('div');meta.className='task-meta';meta.textContent=r.deletedAt?'حذف‌شده در '+new Date(r.deletedAt).toLocaleDateString('fa-IR'):'';main.append(top,meta);const actions=document.createElement('div');actions.className='task-actions trash-card-actions';const restore=document.createElement('button');restore.className='icon-act';restore.type='button';restore.title='بازیابی';restore.setAttribute('aria-label','بازیابی');restore.innerHTML=''+icon('refresh-circle')+'';restore.onclick=()=>restoreTrash(r.id);const del=document.createElement('button');del.className='icon-act del';del.type='button';del.title='حذف دائمی';del.setAttribute('aria-label','حذف دائمی');del.innerHTML=V8_ICONS.trash;del.onclick=()=>purgeTrash(r.id);actions.append(restore,del);card.append(main,actions);box.append(card);}};
function emptyTrash(force=false){const count=(state.trash||[]).length;if(!count)return;if(!force){requestConfirmation('همه '+fa(count)+' مورد سطل زباله برای همیشه حذف شوند؟ این کار قابل بازگشت نیست.',()=>emptyTrash(true),{kind:'danger'});return;}if(v7commit(()=>{state.trash=[];})){renderTrash();playFeedback('remove');showToast('سطل زباله خالی شد');}}
// Feedback only after successful actions; the existing sound switch still controls it.
const tdStar=toggleStar;toggleStar=function(id){const before=state.tasks.find(t=>t.id===id)?.starred;tdStar(id);const after=state.tasks.find(t=>t.id===id)?.starred;if(before!==after)playFeedback(after?'save':'undo');};
const tdRestore=restoreTrash;restoreTrash=function(id,quiet=false){const before=(state.trash||[]).length;tdRestore(id,quiet);if((state.trash||[]).length<before)playFeedback('undo');};
const tdPurge=purgeTrash;purgeTrash=function(id){const before=(state.trash||[]).length;tdPurge(id);if((state.trash||[]).length<before)playFeedback('remove');};
const tdDeleteNote=deleteCurrentNote;deleteCurrentNote=function(force=false){const before=(state.trash||[]).length;tdDeleteNote(force);if((state.trash||[]).length>before)playFeedback('remove');};
const tdCreateFolder=createFolder;createFolder=function(e){const before=(state.noteFolders||[]).length;tdCreateFolder(e);if((state.noteFolders||[]).length>before)playFeedback('save');};

// The actual goal object stays in state; the modal holds only its id.
let activeStepGoalId=null, stepReturnFocus=null;
function openGoalStepModal(id){
  if(!(state.goals||[]).some(g=>g.id===id))return;
  activeStepGoalId=id;stepReturnFocus=document.activeElement;
  const modal=getElement('goalStepModal'),input=getElement('goalStepTitle');
  input.value='';modal.classList.add('open');setTimeout(()=>input.focus(),30);
}
function closeGoalStepModal(force=false){
  const modal=getElement('goalStepModal');if(!modal.classList.contains('open'))return;
  if(!force && getElement('goalStepTitle').value.trim()){requestConfirmation('عنوان قدم ذخیره نشده است. از فرم خارج می‌شوی؟',()=>closeGoalStepModal(true),{kind:'discard'});return;}
  modal.classList.remove('open');activeStepGoalId=null;getElement('goalStepTitle').value='';
  if(stepReturnFocus?.isConnected)stepReturnFocus.focus();stepReturnFocus=null;
}
function saveGoalStep(event){
  event.preventDefault();const input=getElement('goalStepTitle'),value=input.value.trim(),goal=(state.goals||[]).find(g=>g.id===activeStepGoalId);
  if(!goal){closeGoalStepModal();showToast('هدف پیدا نشد');return;}
  if(!value){input.focus();showToast('عنوان قدم را بنویس');return;}
  if(v7commit(()=>{goal.steps ||= [];goal.steps.push({id:'step_'+Date.now()+Math.random().toString(36).slice(2,6),title:value,done:false});})){
    playFeedback('save');closeGoalStepModal(true);renderGoals();showToast('قدم اضافه شد');
  }
}
// Only close when the actual backdrop, not a control inside the dialog, is clicked.
for(const [id,close] of [['taskModal',closeTaskModal],['profileModal',closeProfileModal],['goalStepModal',closeGoalStepModal],['folderModal',closeFolderModal]]){
 const backdrop=getElement(id);backdrop.addEventListener('click',e=>{if(e.target===backdrop)close();});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&getElement('goalStepModal').classList.contains('open')){e.preventDefault();e.stopPropagation();closeGoalStepModal();}},true);


  function updateVisualViewport() {
    const viewport=window.visualViewport; if(!viewport)return;
    document.documentElement.style.setProperty('--visual-height', `${viewport.height}px`);
    document.documentElement.style.setProperty('--visual-offset', `${viewport.offsetTop}px`);
    const focused=document.activeElement;
    document.body.classList.toggle('keyboard-open', innerWidth <= 640 && innerHeight-viewport.height > 150 && !!focused?.matches('input, textarea, [contenteditable="true"]'));
  }
  window.visualViewport?.addEventListener('resize', updateVisualViewport);
  window.visualViewport?.addEventListener('scroll', updateVisualViewport);
  document.addEventListener('focusin', updateVisualViewport);
  document.addEventListener('focusout', () => setTimeout(updateVisualViewport, 100));
  updateVisualViewport();
  function markNoteDirty() { noteDirty = true; }
  function removeDraftSub(index) { draftSubs.splice(index, 1); renderDraftSubs(); }
  Object.assign(window, {
    addDraftSub,
    alignTaskDueToRecurrence,
    addGoal,
    addRoutineItem,
    calGoToday,
    calNavMonth,
    clearPickerTarget,
    closeGoalStepModal,
    closeFolderModal,
    closeJalaliPicker,
    closeProfileModal,
    closeSearchModal,
    closeSidebar,
    closeTaskModal,
    createFolder,
    deleteCurrentNote,
    deleteRoutine,
    deleteTask,
    emptyTrash,
    exportJSON,
    importJSON,
    jalaliNav,
    insertNoteChecklist,
    newNote,
    noteCheckboxChanged,
    noteFormat,
    onTaskRecurrenceChange,
    openFolderForm,
    openGoalStepModal,
    openJalaliPicker,
    openProfileModal,
    openSearchModal,
    openSidebar,
    openTaskModal,
    pasteNote,
    pickRandomTheme,
    postponeTask,
    renderFocusQueue,
    renderNotes,
    resetAdvFilters,
    resetAll,
    resetPomodoro,
    resetThemeToOrange,
    runRoutine,
    saveGoalStep,
    saveNote,
    saveProfileModal,
    saveRoutine,
    saveSettings,
    saveTask,
    setAppearance,
    setDueFromPicker,
    setReportRange,
    setSoundEnabled,
    setTrashFilter,
    switchView,
    toggleComplete,
    togglePomoPicker,
    togglePomodoro,
    toggleSidebarCollapse,
    toggleNotePin,
    toggleStar,
    toggleStreakPause,
    toggleSub,
    todayISO,
    offsetISO,
    markNoteDirty, removeDraftSub, removeDraftRoutineItem
  });
  // ---------- Boot ----------
  initTheme();
  initAppearance();
  syncSoundToggle();
  archiveOldCompleted();
  ensureRecurringTasksActive();
  syncSettingsInputs();
  loadPomoState();
  initSidebarCollapse();
  initYearSelects();
  initAdvSearchListeners();
  renderDashboard();
  renderAllTaskLists();
  renderRoutines();
  updatePomoUI();
  renderGoals(); renderNotes(); renderActivityReport(); renderTrash(); updateDemoNotice();
  tdInitSelects();
  if(goalMigrationStorageFailed) showToast('حذف توضیحات قدیمی ذخیره نشد؛ فضای مرورگر را بررسی کن');
}

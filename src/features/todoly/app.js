import { mountActivityPages } from '../activity/pages.jsx';
import { requestConfirmation } from '../../shared/dom/confirmation.js';
import { POMO_KEY, createCleanState, normalizeState, removeRetiredGoalFields } from '../storage/state.js';
import { createAppStore } from '../app-state/store.js';
import { createNotesController } from '../notes/controller.js';
import { createPomodoroController } from '../pomodoro/controller.js';
import { mountPomodoroPage } from '../pomodoro/page.jsx';
import { mountNotesPage } from '../notes/page.jsx';
import { mountTrashPage } from '../trash/page.jsx';
import { goalBounds, goalIsComplete } from '../goals/model.js';
import { createGoalDraft, mountGoalsPage } from '../goals/page.jsx';
import { activateRecurringTasks } from '../recurrence/activate.js';
import { createRoutinesController } from '../routines/controller.js';
import { mountRoutinesPage } from '../routines/page.jsx';
import { mountCalendarPage } from '../calendar/page.jsx';
import { createTaskFilters, mountTasksPage } from '../tasks/page.jsx';
import { createTaskSearch } from '../search/index.js';
import { createProfile } from '../profile/index.js';
import { escapeHtml } from '../../shared/dom/escape-html.js';
import { icon } from '../../shared/icons/index.js';
import { createAppearance } from '../appearance/index.js';
import { fa, todayISO, offsetISO, toJalali, toGregorian, J_MONTHS, isoToJalali, jalaliToISO, formatPersianDate, formatPersianFullDate, jalaliMonthLength } from '../../shared/date/jalali.js';
import { firstScheduledDate, getNextDateAfterTask, captureSeriesTemplate } from '../recurrence/rules.js';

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

  // State keeps the existing browser-storage format during the migration.
  const appStore = createAppStore(localStorage);
  let state = appStore.getState();
  appStore.subscribeWorkingState(next => { state = next; });
  function replaceState(next) { appStore.setWorkingState(next); }
  const notesController = createNotesController({ getState: () => state, commit: fn => v7commit(fn), trashRecord: (...args) => trashRecord(...args), restoreTrash: (...args) => restoreTrash(...args), refreshApp: () => v7refresh(), confirm: requestConfirmation, toast: (...args) => showToast(...args), feedback: (...args) => playFeedback(...args), getElement });
  mountNotesPage(getElement('notes-react-root'), notesController, appStore);
  const trashPage = mountTrashPage(getElement('trash-react-root'), appStore, { onRestore: id => restoreTrash(id), onPurge: id => purgeTrash(id), onEmpty: () => emptyTrash() });
  const routinesController = createRoutinesController({getState:()=>state,commit:fn=>v7commit(fn),confirm:requestConfirmation,toast:(...args)=>showToast(...args),feedback:(...args)=>playFeedback(...args),renderDashboard:()=>renderDashboard(),renderAllTaskLists:()=>renderAllTaskLists(),showAllTasks:()=>showAllTasks()});
  mountRoutinesPage(getElement('routines-react-root'), appStore, routinesController);
  mountCalendarPage(getElement('calendar-react-root'), appStore, {onOpen:id=>openTaskModal(id),onDrop:(id,iso)=>{if(!iso){showToast('تسک روی هیچ روزی رها نشد');return;}const task=state.tasks.find(t=>t.id===id);if(!task)return;if(!v7commit(()=>{task.dueDate=iso;}))return;renderDashboard();renderAllTaskLists();playFeedback('save');showToast(`تاریخ «${task.title}» به ${formatPersianDate(iso)} تغییر کرد`);}});
  const renderCalendar = () => {};
  const pomodoro = createPomodoroController({storage:localStorage,commit:fn=>v7commit(()=>fn(state)),feedback:playFeedback,unlock:unlockSound,toast:showToast});
  mountPomodoroPage(getElement('pomodoro-react-root'),appStore,pomodoro,{toast:showToast,showTasks:()=>switchView('tasks')});
  const taskFilters = createTaskFilters();
  mountTasksPage(getElement('tasks-react-root'),appStore,taskFilters,{open:id=>openTaskModal(id),toggle:id=>toggleComplete(id),toggleSub:(id,sub)=>toggleSub(id,sub),postpone:id=>postponeTask(id),star:id=>toggleStar(id),remove:id=>deleteTask(id)});
  mountActivityPages(getElement('dashboard-react-root'),getElement('activity-react-root'),appStore,{view:name=>switchView(name),pause:()=>toggleStreakPause(),toggleGoal:id=>toggleGoal(id),tasks:{open:id=>openTaskModal(id),toggle:id=>toggleComplete(id),toggleSub:(id,sub)=>toggleSub(id,sub),postpone:id=>postponeTask(id),star:id=>toggleStar(id),remove:id=>deleteTask(id)}});
  const goalDraft = createGoalDraft();
  mountGoalsPage(getElement('goals-react-root'), appStore, goalDraft, {
    add:(raw,period)=>{const title=raw.trim();if(!title){showToast('برای هدف عنوان بنویس');return false;}const {start,end}=goalBounds(period);if(!v7commit(()=>{state.goals ||= [];state.goals.unshift({id:'g_'+Date.now()+Math.random().toString(36).slice(2,6),title,period,completed:false,start,end});}))return false;renderGoals();playFeedback('save');showToast('هدف اضافه شد');return true;},
    toggle:id=>toggleGoal(id), remove:id=>deleteGoal(id), addStep:id=>openGoalStepModal(id),
    pin:id=>{const g=state.goals.find(x=>x.id===id);if(!g)return;if(!g.pinned&&state.goals.filter(x=>x.pinned).length>=2){showToast('حداکثر دو هدف را سنجاق کن');return;}if(v7commit(()=>{g.pinned=!g.pinned;})){playFeedback(g.pinned?'save':'undo');renderGoals();}},
    toggleStep:(id,stepId)=>{const step=state.goals.find(g=>g.id===id)?.steps?.find(s=>s.id===stepId);if(step&&v7commit(()=>{step.done=!step.done;})){playFeedback(step.done?'check':'undo');renderGoals();}},
    deleteStep:(id,stepId)=>{const goal=state.goals.find(g=>g.id===id);if(goal&&v7commit(()=>{goal.steps=goal.steps.filter(s=>s.id!==stepId);})){playFeedback('remove');renderGoals();}}
  });
  const routineDraftDirty = () => routinesController.dirty();
  const discardRoutineDraft = () => routinesController.reset();
  const renderRoutines = () => {};

  function persist(silent = false) {
    if (!appStore.persist().ok) { showToast('حافظه مرورگر پر است؛ تغییرات ذخیره نشدند'); return false; }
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
    if (activateRecurringTasks(state, todayISO())) persist(true);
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
      window.dispatchEvent(new Event('todoly:datechange'));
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

  function toggleStreakPause() {
    const today=todayISO(); state.streakPauses ||= [];
    const index=state.streakPauses.indexOf(today);
    if (index>=0) state.streakPauses.splice(index,1); else state.streakPauses.push(today);
    persist(true); renderDashboard();
    showToast(index>=0 ? 'استراحت امروز لغو شد' : 'امروز روز استراحت زنجیره است');
  }

  // React owns the dashboard and report content; these update shared shell only.
  function renderDashboard() {
    getElement('sideUserName').textContent = state.settings.userName || 'کاربر';
    getElement('sideUserHandle').textContent = state.settings.userHandle || '@user';
    getElement('navAllCount').textContent = fa(state.tasks.filter(t=>!t.completed).length);
  }
  function renderAllTaskLists() {}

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

  // Pomodoro UI and timer live in the pomodoro feature.

  // ---------- Navigation ----------
  let settingsSnapshot = '';
  function currentSettingsDraft(){return JSON.stringify(['setName','setHandle','setGoal'].map(id=>getElement(id).value));}
  function settingsDraftDirty(){return getElement('view-settings').classList.contains('active') && settingsSnapshot !== currentSettingsDraft();}
  function switchView(name, confirmed = false, afterNavigate = null) {
    const enteringSettings = name === 'settings' && !getElement('view-settings').classList.contains('active');
    let message = '';
    if (getElement('view-routines').classList.contains('active') && name !== 'routines' && routineDraftDirty()) message = 'روتین ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (name !== 'settings' && settingsDraftDirty()) message = 'تنظیمات ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (getElement('view-goals').classList.contains('active') && name !== 'goals' && goalDraft.draft.title.trim()) message = 'هدف ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (getElement('view-notes').classList.contains('active') && name !== 'notes' && notesController.draft.dirty) message = 'تغییرات یادداشت ذخیره نشده است. از صفحه خارج می‌شوی؟';
    if (message && !confirmed) { requestConfirmation(message, () => switchView(name, true, afterNavigate), { kind: 'discard' }); return false; }
    if (confirmed && getElement('view-routines').classList.contains('active') && name !== 'routines') discardRoutineDraft();
    if (confirmed && getElement('view-goals').classList.contains('active') && name !== 'goals') goalDraft.reset();
    if (name !== 'notes') notesController.clearDirty();
    hideChartReport();
    closeSidebar();
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = pages.activate(name);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    document.querySelectorAll('[data-mobile-view]').forEach(b => { const active = b.dataset.mobileView === name; b.classList.toggle('is-active', active); if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    if (name === 'goals') renderGoals();
    else if (name === 'notes') renderNotes();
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
      taskFilters.reset();
    });
  }

  // ---------- Init Events ----------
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

  function hideChartReport() { window.dispatchEvent(new Event('todoly:hide-chart')); }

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

  // ---------- Settings ----------
  function syncSettingsInputs() {
    getElement('setName').value = state.settings.userName || 'کاربر';
    getElement('setHandle').value = state.settings.userHandle || '@user';
    getElement('setGoal').value = state.settings.dailyGoal || 5;
    if(getElement('toastDuration')) getElement('toastDuration').value=String(state.settings.toastDuration||2300);
    if(getElement('backupFrequency')) getElement('backupFrequency').value=state.settings.backupFrequency||'off';
  }
  function applyOnboardingPreferences({ name, dailyGoal }) {
    const previous = { ...state.settings };
    state.settings.userName = name.trim() || 'کاربر';
    state.settings.dailyGoal = Math.max(1, Math.min(50, Number(dailyGoal) || 5));
    if (!persist(true)) { state.settings = previous; return false; }
    syncSettingsInputs();
    settingsSnapshot = currentSettingsDraft();
    renderDashboard();
    return true;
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
          replaceState(parsed);
          normalizeState(state);
          removeRetiredGoalFields(state);
          if (!persist(true)) { replaceState(previousState); event.target.value=''; return; }
          notesController.reset();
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
    const previousState = state;
    replaceState(createCleanState());
    if (!persist(true)) { replaceState(previousState); return; }
    localStorage.removeItem(POMO_KEY);
    pomodoro.resetAll(); syncSettingsInputs();
    notesController.reset();
    renderDashboard(); renderAllTaskLists(); renderRoutines(); renderCalendar(); renderGoals(); renderNotes(); renderActivityReport(); renderTrash(); updateDemoNotice();
    showToast('همه داده‌ها کاملاً پاک شدند');
  }


  function updateDemoNotice(){ getElement('demoNotice').hidden = !state.demoMode; }
  function renderActivityReport() {}

  function toggleGoal(id) {
    const goal=(state.goals||[]).find(g=>g.id===id); if(!goal)return;
    goal.completed=!goalIsComplete(goal); playFeedback(goal.completed?'check':'undo'); if(!persist(true)) return;
    renderGoals(); showToast(goal.completed?'هدف تکمیل شد':'هدف به حالت انجام‌نشده برگشت');
  }
  function deleteGoal(id,force=false) { if(!force){requestConfirmation('این هدف حذف شود؟',()=>deleteGoal(id,true),{kind:'delete'});return;} state.goals=(state.goals||[]).filter(x=>x.id!==id);persist(true);playFeedback('remove');renderGoals(); }
  function renderGoals() {}

  function renderNotes() { notesController.refresh(); }
  function openNote(id, force=false) { notesController.open(id, force); }
  function newNote(force=false) { notesController.newNote(force); }
  function openFolderForm() { notesController.openFolder(); }
  function closeFolderModal(force=false) { return notesController.closeFolder(force); }
  window.addEventListener('beforeunload', e=>{if(notesController.draft.dirty || taskDraftDirty() || profileDraftDirty() || settingsDraftDirty() || (getElement('view-goals').classList.contains('active') && goalDraft.draft.title.trim()) || (getElement('view-routines').classList.contains('active') && routineDraftDirty()) || (getElement('goalStepModal').classList.contains('open') && getElement('goalStepTitle').value.trim()) || (getElement('folderModal').classList.contains('open') && getElement('newFolderName').value.trim())){e.preventDefault();e.returnValue='';}});

// Todoly v7: local-first additions
function v7commit(fn){const old=JSON.parse(JSON.stringify(state)); try{fn();if(!persist(true)){replaceState(old);return false;}return true;}catch(e){replaceState(old);console.error(e);showToast('تغییرات ذخیره نشد');return false;}}
function v7refresh(){renderDashboard();renderAllTaskLists();renderNotes();renderTrash();renderActivityReport();if(getElement('view-calendar').classList.contains('active'))renderCalendar();}
function trashRecord(type,id){const key={task:'tasks',goal:'goals',note:'notes'}[type];if(!key)return null;let tid='trash_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);const idx=state[key].findIndex(x=>x.id===id);if(idx<0)return null;const ok=v7commit(()=>{state.trash ||= [];const [item]=state[key].splice(idx,1);state.trash.unshift({id:tid,type,item,index:idx,deletedAt:Date.now()});});return ok?tid:null;}
function restoreTrash(id,quiet=false){const record=(state.trash||[]).find(x=>x.id===id);if(!record)return;const key={task:'tasks',goal:'goals',note:'notes'}[record.type];if(!key)return;if(state[key].some(x=>x.id===record.item.id)){showToast('این مورد از قبل وجود دارد');return;}if(!v7commit(()=>{const item=record.item;if(record.type==='task'&&item.completed)item.restoredAt=Date.now();state[key].splice(Math.min(record.index||0,state[key].length),0,item);state.trash=state.trash.filter(x=>x.id!==id);} ))return;v7refresh();if(!quiet)showToast('مورد بازیابی شد');}
function purgeTrash(id,force=false){if(!force){requestConfirmation('این مورد برای همیشه پاک شود؟ این کار قابل بازگشت نیست.',()=>purgeTrash(id,true),{kind:'danger'});return;}if(v7commit(()=>{state.trash=(state.trash||[]).filter(x=>x.id!==id);})){renderTrash();showToast('برای همیشه حذف شد');}}
deleteTask=function(id){const tid=trashRecord('task',id);if(!tid)return;playFeedback('remove');v7refresh();showToast('تسک به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);};
deleteGoal=function(id,force=false){if(!force){requestConfirmation('هدف به سطل زباله منتقل شود؟',()=>deleteGoal(id,true),{kind:'delete'});return;}const tid=trashRecord('goal',id);if(tid){v7refresh();playFeedback('remove');showToast('هدف به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);}};

function renderTrash(){trashPage.refresh();}

toggleGoal=function(id){const goal=(state.goals||[]).find(g=>g.id===id);if(!goal)return;const complete=!goalIsComplete(goal);if(!v7commit(()=>goal.completed=complete))return;playFeedback(complete?'check':'undo');renderGoals();showToast(complete?'هدف تکمیل شد':'هدف به حالت انجام‌نشده برگشت');};
// All enhanced selects preserve the native control as the source of truth.
const tdSelects=new Map();let tdOpen=null;
const tdList=document.createElement('div');tdList.className='pomo-picker-list td-select-list';tdList.id='tdSelectList';tdList.setAttribute('role','listbox');tdList.hidden=true;document.body.append(tdList);
function tdText(s,o){return o ? o.textContent : '';}
function tdSync(s){const e=tdSelects.get(s);if(!e)return;const o=s.selectedOptions[0], text=tdText(s,o);if(e.label.textContent!==text)e.label.textContent=text;e.button.disabled=s.disabled;}
function tdSyncAll(){tdSelects.forEach((_,s)=>tdSync(s));}
function tdClose(focus=false){if(!tdOpen)return;const b=tdOpen.button;tdOpen=null;tdList.hidden=true;b.setAttribute('aria-expanded','false');if(focus&&b.isConnected)b.focus();}
function tdShow(s,focus=false){const e=tdSelects.get(s);if(!e||s.disabled)return;tdClose();tdOpen=e;tdList.replaceChildren();tdList.setAttribute('aria-label',e.button.getAttribute('aria-label'));[...s.options].forEach((o,i)=>{const b=document.createElement('button');b.type='button';b.className='pomo-option';b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.selected));b.disabled=o.disabled;const span=document.createElement('span');span.textContent=tdText(s,o);b.append(span);if(o.selected){const mark=document.createElement('span');mark.className='pomo-option-check';mark.setAttribute('aria-hidden','true');mark.textContent='✓';b.append(mark);}b.onclick=()=>{s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));tdSyncAll();tdClose(true);};b.onkeydown=ev=>{const a=[...tdList.querySelectorAll('[role=option]:not(:disabled)')],idx=a.indexOf(b);if(['ArrowDown','ArrowUp','Home','End'].includes(ev.key)){ev.preventDefault();a[ev.key==='Home'?0:ev.key==='End'?a.length-1:(idx+(ev.key==='ArrowDown'?1:-1)+a.length)%a.length]?.focus();}else if(ev.key==='Escape'){ev.preventDefault();tdClose(true);}else if(ev.key==='Tab')tdClose();};tdList.append(b);});tdList.hidden=false;e.button.setAttribute('aria-expanded','true');tdPosition(e);if(focus)(tdList.querySelector('[aria-selected=true]:not(:disabled)')||tdList.querySelector('[role=option]:not(:disabled)'))?.focus();}
function tdInitSelects(){document.querySelectorAll('select:not(#pomoTaskSelect):not([data-react-select])').forEach(s=>{const wrap=document.createElement('div');wrap.className='td-select'+(s.classList.contains('hm-year-select')?' td-year':'');const b=document.createElement('button');b.type='button';b.className='pomo-picker-button td-select-button';b.setAttribute('role','combobox');b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-controls','tdSelectList');b.setAttribute('aria-expanded','false');const assoc=(s.id&&document.querySelector('label[for="'+s.id+'"]'))||s.closest('.field')?.querySelector('label');b.setAttribute('aria-label',s.getAttribute('aria-label')||assoc?.textContent||s.title||'انتخاب');const label=document.createElement('span');b.append(label);b.insertAdjacentHTML('beforeend',''+icon('arrow-down-02')+'');s.before(wrap);wrap.append(s,b);s.hidden=true;const entry={button:b,label,wrap};tdSelects.set(s,entry);const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');Object.defineProperty(s,'value',{configurable:true,get(){return desc.get.call(this)},set(v){desc.set.call(this,v);queueMicrotask(()=>tdSync(this));}});b.onclick=()=>tdOpen===entry?tdClose():tdShow(s);b.onkeydown=ev=>{if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();tdShow(s,true);}};if(assoc)assoc.addEventListener('click',ev=>{ev.preventDefault();b.focus();});s.addEventListener('change',tdSyncAll);new MutationObserver(()=>tdSync(s)).observe(s,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected']});tdSync(s);});}
document.addEventListener('pointerdown',ev=>{if(tdOpen&&!tdList.contains(ev.target)&&!tdOpen.wrap.contains(ev.target))tdClose();});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&tdOpen){ev.stopPropagation();tdClose(true);}},true);
function tdPosition(entry){const r=entry.button.getBoundingClientRect();if(r.bottom<0 || r.top>innerHeight){tdClose();return;}const below=innerHeight-r.bottom-12,above=r.top-12,openBelow=below>=Math.min(220,above);tdList.style.left=Math.max(8,Math.min(innerWidth-r.width-8,r.left))+'px';tdList.style.width=Math.min(r.width,innerWidth-16)+'px';tdList.style.maxHeight=Math.max(90,Math.min(240,(openBelow?below:above)-6))+'px';tdList.style.top=openBelow?(r.bottom+6)+'px':'auto';tdList.style.bottom=openBelow?'auto':(innerHeight-r.top+6)+'px';}
document.addEventListener('scroll',ev=>{if(tdOpen&&!tdList.contains(ev.target))tdPosition(tdOpen);},true);window.addEventListener('resize',()=>{if(tdOpen)tdPosition(tdOpen);});
// Task-like cards with the original trash counters and actions.

function emptyTrash(force=false){const count=(state.trash||[]).length;if(!count)return;if(!force){requestConfirmation('همه '+fa(count)+' مورد سطل زباله برای همیشه حذف شوند؟ این کار قابل بازگشت نیست.',()=>emptyTrash(true),{kind:'danger'});return;}if(v7commit(()=>{state.trash=[];})){renderTrash();playFeedback('remove');showToast('سطل زباله خالی شد');}}
// Feedback only after successful actions; the existing sound switch still controls it.
const tdStar=toggleStar;toggleStar=function(id){const before=state.tasks.find(t=>t.id===id)?.starred;tdStar(id);const after=state.tasks.find(t=>t.id===id)?.starred;if(before!==after)playFeedback(after?'save':'undo');};
const tdRestore=restoreTrash;restoreTrash=function(id,quiet=false){const before=(state.trash||[]).length;tdRestore(id,quiet);if((state.trash||[]).length<before)playFeedback('undo');};
const tdPurge=purgeTrash;purgeTrash=function(id,force=false){const before=(state.trash||[]).length;tdPurge(id,force);if((state.trash||[]).length<before)playFeedback('remove');};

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
  function removeDraftSub(index) { draftSubs.splice(index, 1); renderDraftSubs(); }
  Object.assign(window, {
    addDraftSub,
    alignTaskDueToRecurrence,
    clearPickerTarget,
    closeGoalStepModal,
    closeFolderModal,
    closeJalaliPicker,
    closeProfileModal,
    closeSearchModal,
    closeSidebar,
    closeTaskModal,
    deleteTask,
    emptyTrash,
    exportJSON,
    importJSON,
    jalaliNav,
    newNote,
    onTaskRecurrenceChange,
    openFolderForm,
    openGoalStepModal,
    openJalaliPicker,
    openProfileModal,
    openSearchModal,
    openSidebar,
    openTaskModal,
    pickRandomTheme,
    postponeTask,
    renderNotes,
    resetAdvFilters,
    resetAll,
    resetThemeToOrange,
    saveGoalStep,
    saveProfileModal,
    saveSettings,
    saveTask,
    setAppearance,
    setDueFromPicker,
    setSoundEnabled,
    switchView,
    toggleComplete,
    toggleSidebarCollapse,
    toggleStar,
    toggleStreakPause,
    toggleSub,
    todayISO,
    offsetISO,
    removeDraftSub
  });
  // ---------- Boot ----------
  initTheme();
  initAppearance();
  syncSoundToggle();
  archiveOldCompleted();
  ensureRecurringTasksActive();
  syncSettingsInputs();
  initSidebarCollapse();
  initAdvSearchListeners();
  renderDashboard();
  renderAllTaskLists();
  renderRoutines();
  renderGoals(); renderNotes(); renderActivityReport(); renderTrash(); updateDemoNotice();
  tdInitSelects();
  if(appStore.goalMigrationStorageFailed) showToast('حذف توضیحات قدیمی ذخیره نشد؛ فضای مرورگر را بررسی کن');
  return { applyOnboardingPreferences };
}

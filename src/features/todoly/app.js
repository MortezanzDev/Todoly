import { mountActivityPages } from '../activity/pages.jsx';
import { requestConfirmation } from '../../shared/dom/confirmation.jsx';
import { showToast } from '../notifications/toast.jsx';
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
import {createTaskActions} from '../tasks/actions.js';
import {createSearchController, mountSearchModal} from '../search/page.jsx';
import {createProfile,mountProfileModal} from '../profile/page.jsx';
import {createGoalStepController,mountGoalStepModal} from '../goals/step-modal.jsx';
import {createDatePicker,mountDatePicker} from '../date-picker/picker.jsx';
import {createTaskForm} from '../task-form/controller.js';
import {mountTaskModal} from '../task-form/modal.jsx';
import {createSettingsController} from '../settings/controller.js';
import {mountSettingsPanel} from '../settings/settings-panel.jsx';
import { createAppearance } from '../appearance/index.js';
import { fa, todayISO, offsetISO, formatPersianDate } from '../../shared/date/jalali.js';

export function initializeTodoly({ pages, shell }) {
  const getElement = pages.getElement;
  const { initTheme, initAppearance, pickRandomTheme, setAppearance,
    resetThemeToOrange, syncSoundToggle, unlockSound, playFeedback, setSoundEnabled } =
      createAppearance({ getElement, showToast });
  const profile = createProfile({ getElement, getState: () => state, persist, syncSettingsInputs, renderDashboard, showToast, playFeedback, requestConfirmation });

  // State keeps the existing browser-storage format during the migration.
  const {openProfileModal,closeProfileModal,saveProfileModal,profileDraftDirty}=profile;
  mountProfileModal(document.getElementById('profile-react-root'),profile);
  const appStore = createAppStore(localStorage);
  let state = appStore.getState();
  const settingsController=createSettingsController({getState:()=>state,persist,toast:showToast,feedback:playFeedback});
  mountSettingsPanel(getElement('settings-react-root'),{
    onExport:()=>exportJSON(),onImport:event=>importJSON(event),onReset:()=>resetAll(),
    onRandom:()=>pickRandomTheme(),onResetTheme:()=>resetThemeToOrange(),
    onAppearance:mode=>setAppearance(mode),onSound:enabled=>setSoundEnabled(enabled)
  },settingsController);

  const search=createSearchController({openTaskModal:id=>openTaskModal(id),openSearchNote:id=>{switchView('notes',false,()=>openNote(id));},openSearchGoal:()=>switchView('goals')});
  const openSearchModal=()=>search.open(), closeSearchModal=()=>search.close(), resetAdvFilters=()=>search.reset();
  mountSearchModal(document.getElementById('search-react-root'),appStore,search);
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

  // React owns the shell; the controller handles navigation and actions.
  function openSidebar() { shell.update({ sidebarOpen:true }); }
  function closeSidebar() { shell.update({ sidebarOpen:false }); }
  function initSidebarCollapse() {}
  function toggleSidebarCollapse() { shell.toggleCollapse(); }
  shell.setActions({switchView:(...args)=>switchView(...args),openProfile:()=>openProfileModal(),openSearch:()=>openSearchModal(),openTask:()=>openTaskModal()});
  function syncShell() { const data=appStore.getSnapshot(); shell.update({userName:data.settings.userName||'کاربر',userHandle:data.settings.userHandle||'@user',activeCount:data.tasks.filter(t=>!t.completed).length,demo:!!data.demoMode}); }
  appStore.subscribe(syncShell); syncShell();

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

  function toggleStreakPause() {
    const today=todayISO(); state.streakPauses ||= [];
    const index=state.streakPauses.indexOf(today);
    if (index>=0) state.streakPauses.splice(index,1); else state.streakPauses.push(today);
    persist(true); renderDashboard();
    showToast(index>=0 ? 'استراحت امروز لغو شد' : 'امروز روز استراحت زنجیره است');
  }

  // React owns the dashboard and report content; these update shared shell only.
  function renderDashboard() {}
  function renderAllTaskLists() {}

  const taskActions=createTaskActions({getState:()=>state,commit:fn=>v7commit(fn),toast:showToast,feedback:playFeedback,trash:(type,id)=>trashRecord(type,id),restore:id=>restoreTrash(id)});
  const {toggleComplete,toggleSub,toggleStar,postpone:postponeTask,remove:deleteTask}=taskActions;

  // The form and date picker share controller state; no form fields are mutated directly.
  const taskForm=createTaskForm({getState:()=>state,persist,confirm:requestConfirmation,toast:showToast,feedback:playFeedback,closePicker:()=>picker.close()});
  const picker=createDatePicker({getValue:id=>id==='taskRecEnd'?taskForm.snapshot().end:taskForm.snapshot().dueDate,onSelect:(field,text,iso)=>taskForm.selectDate(field,iso)});
  mountDatePicker(document.getElementById('date-picker-react-root'),picker);
  mountTaskModal(document.getElementById('task-react-root'),taskForm,picker);
  const openJalaliPicker=(...args)=>picker.open(...args), closeJalaliPicker=()=>picker.close(), jalaliNav=direction=>picker.navigate(direction), setDueFromPicker=iso=>picker.select(iso), clearPickerTarget=()=>picker.clear();
  const openTaskModal=id=>taskForm.open(id), closeTaskModal=force=>taskForm.close(force), taskDraftDirty=()=>taskForm.dirty();

  // Pomodoro UI and timer live in the pomodoro feature.

  // ---------- Navigation ----------
  function settingsDraftDirty(){return pages.isActive('settings') && settingsController.dirty();}
  function switchView(name, confirmed = false, afterNavigate = null) {
    const enteringSettings = name === 'settings' && !pages.isActive('settings');
    let message = '';
    if (pages.isActive('routines') && name !== 'routines' && routineDraftDirty()) message = 'روتین ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (name !== 'settings' && settingsDraftDirty()) message = 'تنظیمات ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (pages.isActive('goals') && name !== 'goals' && goalDraft.draft.title.trim()) message = 'هدف ذخیره نشده است. از صفحه خارج می‌شوی؟';
    else if (pages.isActive('notes') && name !== 'notes' && notesController.draft.dirty) message = 'تغییرات یادداشت ذخیره نشده است. از صفحه خارج می‌شوی؟';
    if (message && !confirmed) { requestConfirmation(message, () => switchView(name, true, afterNavigate), { kind: 'discard' }); return false; }
    if (confirmed && pages.isActive('routines') && name !== 'routines') discardRoutineDraft();
    if (confirmed && pages.isActive('goals') && name !== 'goals') goalDraft.reset();
    if (name !== 'notes') notesController.clearDirty();
    hideChartReport();
    closeSidebar();
    if (!pages.activate(name)) return false;
    shell.update({view:name});
    window.scrollTo(0, 0);
    if (name === 'goals') renderGoals();
    else if (name === 'notes') renderNotes();
    else if (name === 'calendar') renderCalendar();
    else if (name === 'routines') renderRoutines();
    else if (name === 'trash') renderTrash();
    else if (name === 'settings') { if (enteringSettings) { syncSettingsInputs(); } setAppearance(localStorage.getItem('todoly_appearance_v1') || 'dark'); syncSoundToggle(); }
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
  function hideChartReport() { window.dispatchEvent(new Event('todoly:hide-chart')); }

  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
    }
    if (e.key === 'Escape') {
      hideChartReport();
      if (notesController.draft.folderOpen) { closeFolderModal(); return; }
      if (picker.snapshot().open) { closeJalaliPicker(); return; }
      if (taskForm.snapshot().open) { closeTaskModal(); return; }
      if (profile.snapshot().open) { closeProfileModal(); return; }
      closeSearchModal(); closeSidebar();
    }
  });

  // ---------- Settings ----------
  function syncSettingsInputs() { settingsController.sync(); }
  function applyOnboardingPreferences({ name, dailyGoal }) {
    const previous = { ...state.settings };
    state.settings.userName = name.trim() || 'کاربر';
    state.settings.dailyGoal = Math.max(1, Math.min(50, Number(dailyGoal) || 5));
    if (!persist(true)) { state.settings = previous; return false; }
    syncSettingsInputs();
    renderDashboard();
    return true;
  }
  function saveSettings() { settingsController.save(); }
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


  function updateDemoNotice(){}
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
  window.addEventListener('beforeunload', e=>{if(notesController.draft.dirty || taskDraftDirty() || profileDraftDirty() || settingsDraftDirty() || (pages.isActive('goals') && goalDraft.draft.title.trim()) || (pages.isActive('routines') && routineDraftDirty()) || (goalStep.dirty()) || (notesController.draft.folderOpen && notesController.draft.folderName.trim())){e.preventDefault();e.returnValue='';}});

// Todoly v7: local-first additions
function v7commit(fn){const old=JSON.parse(JSON.stringify(state)); try{fn();if(!persist(true)){replaceState(old);return false;}return true;}catch(e){replaceState(old);console.error(e);showToast('تغییرات ذخیره نشد');return false;}}
function v7refresh(){renderDashboard();renderAllTaskLists();renderNotes();renderTrash();renderActivityReport();if(pages.isActive('calendar'))renderCalendar();}
function trashRecord(type,id){const key={task:'tasks',goal:'goals',note:'notes'}[type];if(!key)return null;let tid='trash_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);const idx=state[key].findIndex(x=>x.id===id);if(idx<0)return null;const ok=v7commit(()=>{state.trash ||= [];const [item]=state[key].splice(idx,1);state.trash.unshift({id:tid,type,item,index:idx,deletedAt:Date.now()});});return ok?tid:null;}
function restoreTrash(id,quiet=false){const record=(state.trash||[]).find(x=>x.id===id);if(!record)return;const key={task:'tasks',goal:'goals',note:'notes'}[record.type];if(!key)return;if(state[key].some(x=>x.id===record.item.id)){showToast('این مورد از قبل وجود دارد');return;}if(!v7commit(()=>{const item=record.item;if(record.type==='task'&&item.completed)item.restoredAt=Date.now();state[key].splice(Math.min(record.index||0,state[key].length),0,item);state.trash=state.trash.filter(x=>x.id!==id);} ))return;v7refresh();if(!quiet)showToast('مورد بازیابی شد');}
function purgeTrash(id,force=false){if(!force){requestConfirmation('این مورد برای همیشه پاک شود؟ این کار قابل بازگشت نیست.',()=>purgeTrash(id,true),{kind:'danger'});return;}if(v7commit(()=>{state.trash=(state.trash||[]).filter(x=>x.id!==id);})){renderTrash();showToast('برای همیشه حذف شد');}}
deleteGoal=function(id,force=false){if(!force){requestConfirmation('هدف به سطل زباله منتقل شود؟',()=>deleteGoal(id,true),{kind:'delete'});return;}const tid=trashRecord('goal',id);if(tid){v7refresh();playFeedback('remove');showToast('هدف به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);}};

function renderTrash(){trashPage.refresh();}

toggleGoal=function(id){const goal=(state.goals||[]).find(g=>g.id===id);if(!goal)return;const complete=!goalIsComplete(goal);if(!v7commit(()=>goal.completed=complete))return;playFeedback(complete?'check':'undo');renderGoals();showToast(complete?'هدف تکمیل شد':'هدف به حالت انجام‌نشده برگشت');};
// Task-like cards with the original trash counters and actions.

function emptyTrash(force=false){const count=(state.trash||[]).length;if(!count)return;if(!force){requestConfirmation('همه '+fa(count)+' مورد سطل زباله برای همیشه حذف شوند؟ این کار قابل بازگشت نیست.',()=>emptyTrash(true),{kind:'danger'});return;}if(v7commit(()=>{state.trash=[];})){renderTrash();playFeedback('remove');showToast('سطل زباله خالی شد');}}
// Feedback only after successful actions; the existing sound switch still controls it.
const tdRestore=restoreTrash;restoreTrash=function(id,quiet=false){const before=(state.trash||[]).length;tdRestore(id,quiet);if((state.trash||[]).length<before)playFeedback('undo');};
const tdPurge=purgeTrash;purgeTrash=function(id,force=false){const before=(state.trash||[]).length;tdPurge(id,force);if((state.trash||[]).length<before)playFeedback('remove');};

const goalStep=createGoalStepController({getState:()=>state,commit:fn=>v7commit(fn),confirm:requestConfirmation,toast:showToast,feedback:playFeedback});
const openGoalStepModal=id=>goalStep.open(id),closeGoalStepModal=(force=false)=>goalStep.close(force),saveGoalStep=e=>goalStep.save(e);
mountGoalStepModal(document.getElementById('goal-step-react-root'),goalStep);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&goalStep.snapshot().open){e.preventDefault();e.stopPropagation();closeGoalStepModal();}},true);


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
  Object.assign(window, {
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
  });
  // ---------- Boot ----------
  initTheme();
  initAppearance();
  syncSoundToggle();
  archiveOldCompleted();
  ensureRecurringTasksActive();
  syncSettingsInputs();
  initSidebarCollapse();
  renderDashboard();
  renderAllTaskLists();
  renderRoutines();
  renderGoals(); renderNotes(); renderActivityReport(); renderTrash(); updateDemoNotice();
  if(appStore.goalMigrationStorageFailed) showToast('حذف توضیحات قدیمی ذخیره نشد؛ فضای مرورگر را بررسی کن');
  return { applyOnboardingPreferences, switchView };
}

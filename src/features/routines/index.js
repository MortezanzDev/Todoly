import { todayISO } from '../../shared/date/jalali.js';
import { escapeHtml } from '../../shared/dom/escape-html.js';

export function createRoutines({ getElement, getState, persist, renderDashboard, renderAllTaskLists, showToast, showAllTasks, playFeedback, icons, requestConfirmation }) {
  // ---------- Routines ----------
  let draftRoutineItems = [];
  function addRoutineItem() {
    const title = getElement('routineItemTitle').value.trim();
    if (!title) return;
    const cat = getElement('routineItemCat').value;
    const prio = getElement('routineItemPrio').value;
    draftRoutineItems.push({ title, category: cat, priority: prio, desc: '' });
    getElement('routineItemTitle').value = '';
    renderDraftRoutineItems();
  }
  function renderDraftRoutineItems() {
    const box = getElement('routineDraftList');
    box.innerHTML = draftRoutineItems.map((it, i) => `
      <div class="draft-item">
        <span>• ${escapeHtml(it.title)} <small class="!text-ui-muted">(${escapeHtml(it.category)})</small></span>
        <button type="button" class="!bg-transparent !bg-none !border-0 !border-none !text-ui-danger !cursor-pointer" onclick="removeDraftRoutineItem(${i})" aria-label="حذف مورد">${icons.trash}</button>
      </div>`).join('');
  }
  function saveRoutine() {
    const name = getElement('routineName').value.trim();
    if (!name || draftRoutineItems.length === 0) { showToast('نام روتین و حداقل یک تسک لازم است'); return; }
    getState().routines.push({ id: 'r_' + Date.now(), name, items: draftRoutineItems.map(x => ({ ...x })) });
    if (!persist(true)) { getState().routines.pop(); return; }
    draftRoutineItems = [];
    getElement('routineName').value = '';
    renderDraftRoutineItems();
    renderRoutines();
    playFeedback('save'); showToast('روتین ذخیره شد');
  }
  function renderRoutines() {
    const box = getElement('routinesList');
    if (!box) return;
    if (!getState().routines || getState().routines.length === 0) {
      box.innerHTML = `<div class="empty-state"><strong>هنوز روتینی نداری</strong><p>نام روتین و تسک‌هایش را در فرم ساخت روتین وارد کن.</p></div>`;
      return;
    }
    box.innerHTML = getState().routines.map(r => `
      <div class="routine-card">
        <div class="!flex !justify-between !items-center !gap-[8px] !flex-wrap">
          <strong>${escapeHtml(r.name)}</strong>
          <div class="!flex !gap-[6px] !items-center">
            <button class="btn btn-primary !py-[5px] !px-[10px] !text-[0.76rem]" onclick="runRoutine('${r.id}')">اجرا برای امروز</button>
            <button class="icon-act del" title="حذف روتین" onclick="deleteRoutine('${r.id}')">${icons.trash}</button>
          </div>
        </div>
        <div class="!mt-[8px] !flex !flex-col !gap-[4px]">
          ${r.items.map(it => `<div class="routine-item-row"><span>• ${escapeHtml(it.title)}</span><span class="tag tag-cat">${escapeHtml(it.category)}</span></div>`).join('')}
        </div>
      </div>`).join('');
  }
  function runRoutine(id) {
    const r = getState().routines.find(x => x.id === id);
    if (!r) return;
    const today = todayISO();
    r.items.forEach(it => {
      getState().tasks.unshift({
        id: 't_' + Date.now() + Math.random().toString(36).slice(2, 5),
        seriesId: null, title: it.title, desc: it.desc || '',
        category: it.category || 'کار', priority: it.priority || 'med',
        dueDate: today, recurrence: 'none',
        recurrenceDays: null, recurrenceInterval: null, recurrenceEnd: null,
        completed: false, completedAt: null, completedDate: null, starred: false,
        createdAt: Date.now(), subtasks: []
      });
    });
    persist(true);
    renderDashboard();
    renderAllTaskLists();
    showToast(`روتین «${r.name}» برای امروز اجرا شد`);
    showAllTasks();
  }
  function deleteRoutine(id) {
    if (!getState().routines.some(routine => routine.id === id)) return;
    requestConfirmation('این روتین برای همیشه حذف می‌شود. ادامه می‌دهی؟', () => {
      const previous = getState().routines;
      getState().routines = previous.filter(routine => routine.id !== id);
      if (!persist(true)) { getState().routines = previous; return; }
      renderRoutines();
      showToast('روتین حذف شد');
    }, { kind: 'danger', acceptLabel: 'حذف روتین' });
  }

  function routineDraftDirty() { return !!(getElement('routineName').value.trim() || getElement('routineItemTitle').value.trim() || draftRoutineItems.length); }
  function discardRoutineDraft() { draftRoutineItems=[]; getElement('routineName').value=''; getElement('routineItemTitle').value=''; renderDraftRoutineItems(); }
  function removeDraftRoutineItem(index) { draftRoutineItems.splice(index, 1); renderDraftRoutineItems(); }
  return { addRoutineItem, removeDraftRoutineItem, saveRoutine, renderRoutines, runRoutine, deleteRoutine, routineDraftDirty, discardRoutineDraft };
}

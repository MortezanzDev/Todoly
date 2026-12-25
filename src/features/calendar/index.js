import { fa, todayISO, isoToJalali, jalaliToISO, J_MONTHS, jalaliMonthLength, formatPersianDate } from '../../shared/date/jalali.js';

export function createCalendar({ getElement, getState, persist, renderDashboard, renderAllTaskLists, showToast, openTaskModal }) {
  // ---------- Calendar View ----------
  let calYear = null, calMonth = null;

  function calNavMonth(dir) {
    if (!calYear) { const [jy, jm] = isoToJalali(todayISO()); calYear = jy; calMonth = jm; }
    calMonth += dir;
    if (calMonth > 12) { calMonth = 1; calYear++; }
    else if (calMonth < 1) { calMonth = 12; calYear--; }
    renderCalendar();
  }
  function calGoToday() {
    const [jy, jm] = isoToJalali(todayISO());
    calYear = jy; calMonth = jm;
    renderCalendar();
  }
  function dropTaskOnDate(id, iso) {
    const t = getState().tasks.find(x => x.id === id);
    if (!t) return;
    t.dueDate = iso;
    persist(true);
    renderDashboard();
    renderAllTaskLists();
    renderCalendar();
    showToast(`تاریخ «${t.title}» به ${formatPersianDate(iso)} تغییر کرد`);
  }
  function renderCalendar() {
    const title = getElement('calTitle');
    const grid = getElement('calGrid');
    if (!title || !grid) return;
    if (!calYear) { const [jy, jm] = isoToJalali(todayISO()); calYear = jy; calMonth = jm; }
    title.textContent = `${J_MONTHS[calMonth - 1]} ${fa(calYear)}`;
    grid.innerHTML = '';
    const len = jalaliMonthLength(calYear, calMonth);
    const firstISO = jalaliToISO(calYear, calMonth, 1);
    const [gy, gm, gd] = firstISO.split('-').map(Number);
    const startCol = (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
    for (let i = 0; i < startCol; i++) {
      const e = document.createElement('div'); e.className = 'cal-cell empty'; grid.appendChild(e);
    }
    const today = todayISO();
    const tasksByDate = {};
    getState().tasks.forEach(t => {
      const date=t.dueDate || today; if (!tasksByDate[date]) tasksByDate[date] = []; tasksByDate[date].push(t);
    });
    for (let d = 1; d <= len; d++) {
      const iso = jalaliToISO(calYear, calMonth, d);
      const cell = document.createElement('div');
      cell.className = 'cal-cell' + (iso === today ? ' today' : '');
      cell.dataset.iso = iso;
      cell.ondragover = e => { e.preventDefault(); cell.classList.add('drag-over'); };
      cell.ondragleave = () => cell.classList.remove('drag-over');
      cell.ondrop = e => { e.preventDefault(); cell.classList.remove('drag-over'); const id = e.dataTransfer.getData('text/plain'); if (id) dropTaskOnDate(id, iso); };
      const num = document.createElement('div'); num.className = 'cal-day-num'; num.textContent = fa(d); cell.appendChild(num);
      const list = (tasksByDate[iso] || []).slice().sort((a,b) => Number(a.completed) - Number(b.completed) || Number(!!b.starred)-Number(!!a.starred));
      list.slice(0, 3).forEach(t => {
        const pill = document.createElement('div');
        pill.className = 'cal-task-pill' + (t.completed ? ' done' : '');
        pill.textContent = t.title; pill.title = t.title;
        pill.draggable = true;
        pill.ondragstart = e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; };
        pill.onclick = () => openTaskModal(t.id);
        cell.appendChild(pill);
      });
      if (list.length > 3) {
        const more = document.createElement('div'); more.className = 'cal-more'; more.textContent = `+${fa(list.length - 3)} تسک دیگر`; cell.appendChild(more);
      }
      grid.appendChild(cell);
    }
    const box = getElement('calUnscheduled');
    box.innerHTML = '';
    const firstMonthISO = jalaliToISO(calYear, calMonth, 1);
    const lastMonthISO = jalaliToISO(calYear, calMonth, len);
    const outside = getState().tasks.filter(t => (t.dueDate || today) < firstMonthISO || (t.dueDate || today) > lastMonthISO);
    if (outside.length === 0) {
      box.innerHTML = '<span style="font-size:0.76rem;color:var(--text-3);">تسک خارج از این ماه وجود ندارد.</span>';
    } else {
      outside.slice(0, 40).forEach(t => {
        const pill = document.createElement('div');
        pill.className = 'cal-task-pill' + (t.completed ? ' done' : '');
        pill.textContent = t.title + ` • ${formatPersianDate(t.dueDate || today)}`;
        pill.title = t.title;
        pill.draggable = true;
        pill.ondragstart = e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; };
        pill.onclick = () => openTaskModal(t.id);
        box.appendChild(pill);
      });
    }
  }


  return { calNavMonth, calGoToday, renderCalendar };
}

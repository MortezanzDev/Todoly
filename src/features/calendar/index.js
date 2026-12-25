import { fa, todayISO, isoToJalali, jalaliToISO, J_MONTHS, jalaliMonthLength, formatPersianDate } from '../../shared/date/jalali.js';

export function createCalendar({ getElement, getState, persist, renderDashboard, renderAllTaskLists, showToast, openTaskModal, playFeedback }) {
  // ---------- Calendar View ----------
  let calYear = null, calMonth = null, selectedDate = null;

  function calNavMonth(dir) {
    if (!calYear) { const [jy, jm] = isoToJalali(todayISO()); calYear = jy; calMonth = jm; }
    selectedDate = null;
    calMonth += dir;
    if (calMonth > 12) { calMonth = 1; calYear++; }
    else if (calMonth < 1) { calMonth = 12; calYear--; }
    renderCalendar();
  }
  function calGoToday() {
    const [jy, jm] = isoToJalali(todayISO());
    calYear = jy; calMonth = jm; selectedDate = null;
    renderCalendar();
  }
  function dropTaskOnDate(id, iso) {
    const t = getState().tasks.find(x => x.id === id);
    if (!t) return;
    const oldDate = t.dueDate;
    t.dueDate = iso;
    if (!persist(true)) { t.dueDate = oldDate; return; }
    renderDashboard();
    renderAllTaskLists();
    renderCalendar();
    playFeedback('save'); showToast(`تاریخ «${t.title}» به ${formatPersianDate(iso)} تغییر کرد`);
  }
  function makeTaskPill(task, text = task.title) {
    const handle = document.createElement('button');
    handle.type = 'button'; handle.className = 'cal-task-pill' + (task.completed ? ' done' : '');
    handle.textContent = text; handle.title = task.title;
    handle.setAttribute('aria-label', `${task.title}، ویرایش یا جابه‌جایی`);
    handle.draggable = true;
    handle.ondragstart = e => { e.dataTransfer.setData('text/plain', task.id); e.dataTransfer.effectAllowed = 'move'; };
    let pointer = null, startX = 0, startY = 0, x = 0, y = 0, dragging = false, suppressClick = false;
    let ghost = null, highlighted = null, frame = 0;
    const clearHighlight = () => { if (highlighted) highlighted.classList.remove('drag-over'); highlighted = null; };
    const updateTarget = () => {
      const target = document.elementFromPoint(x, y)?.closest('#calGrid .cal-cell[data-iso]') || null;
      if (target !== highlighted) { clearHighlight(); highlighted = target; highlighted?.classList.add('drag-over'); }
    };
    const autoScroll = () => {
      if (!dragging) return;
      const delta = y < 90 ? -12 : y > innerHeight - 90 ? 12 : 0;
      if (delta) { window.scrollBy(0, delta); updateTarget(); }
      frame = requestAnimationFrame(autoScroll);
    };
    const cleanup = () => { cancelAnimationFrame(frame); clearHighlight(); ghost?.remove(); ghost = null; dragging = false; pointer = null; };
    handle.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      pointer = e.pointerId; startX = x = e.clientX; startY = y = e.clientY;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      x = e.clientX; y = e.clientY;
      if (!dragging && Math.hypot(x-startX, y-startY) > 8) {
        dragging = true; ghost = document.createElement('div'); ghost.className = 'calendar-drag-ghost'; ghost.textContent = task.title; document.body.append(ghost); frame = requestAnimationFrame(autoScroll);
      }
      if (dragging) { e.preventDefault(); ghost.style.left = x + 'px'; ghost.style.top = y + 'px'; updateTarget(); }
    });
    handle.addEventListener('pointerup', e => {
      if (e.pointerId !== pointer) return;
      if (dragging) {
        const iso = highlighted?.dataset.iso; suppressClick = true;
        cleanup(); if (iso) dropTaskOnDate(task.id, iso); else showToast('تسک روی هیچ روزی رها نشد');
        setTimeout(() => { suppressClick = false; }, 250);
      } else cleanup();
    });
    handle.addEventListener('pointercancel', cleanup);
    handle.addEventListener('click', e => { e.stopPropagation(); if (suppressClick) { e.preventDefault(); return; } openTaskModal(task.id); });
    return handle;
  }
  function renderSelectedDay() {
    const panel = getElement('calendarDayDetail'), list = getElement('calendarDayList');
    if (!panel || !list) return;
    panel.hidden = !selectedDate;
    if (!selectedDate) return;
    getElement('calendarDayTitle').textContent = `تسک‌های ${formatPersianDate(selectedDate)}`;
    list.replaceChildren();
    const tasks = getState().tasks.filter(t => (t.dueDate || todayISO()) === selectedDate)
      .slice().sort((a,b) => Number(a.completed) - Number(b.completed));
    if (!tasks.length) { const empty=document.createElement('p'); empty.className='calendar-day-empty'; empty.textContent='برای این روز تسکی ثبت نشده است.'; list.append(empty); }
    for (const task of tasks) {
      const button=document.createElement('button'); button.type='button'; button.className='calendar-day-task';
      const title=document.createElement('span'); title.textContent=task.title;
      const status=document.createElement('small'); status.textContent=task.completed?'انجام‌شده':'ویرایش';
      button.append(title,status); button.addEventListener('click',()=>openTaskModal(task.id)); list.append(button);
    }
    getElement('calGrid').querySelectorAll('.cal-cell[data-iso]').forEach(cell => cell.classList.toggle('selected',cell.dataset.iso===selectedDate));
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
      cell.setAttribute('aria-label', formatPersianDate(iso));
      cell.ondragover = e => { e.preventDefault(); cell.classList.add('drag-over'); };
      cell.ondragleave = () => cell.classList.remove('drag-over');
      cell.ondrop = e => { e.preventDefault(); cell.classList.remove('drag-over'); const id = e.dataTransfer.getData('text/plain'); if (id) dropTaskOnDate(id, iso); };
      const num = document.createElement('button'); num.type='button'; num.className = 'cal-day-num'; num.textContent = fa(d); num.setAttribute('aria-label', `نمایش تسک‌های ${formatPersianDate(iso)}`); cell.appendChild(num);
      cell.addEventListener('click', e => { if (e.target.closest('.cal-task-pill, .cal-more')) return; selectedDate=iso; renderSelectedDay(); if (matchMedia('(max-width: 640px)').matches) getElement('calendarDayDetail').scrollIntoView({ block: 'nearest', behavior: 'instant' }); });
      const list = (tasksByDate[iso] || []).slice().sort((a,b) => Number(a.completed) - Number(b.completed) || Number(!!b.starred)-Number(!!a.starred));
      list.slice(0, 3).forEach(task => cell.appendChild(makeTaskPill(task)));
      if (list.length > 3) {
        const more = document.createElement('button'); more.type = 'button'; more.className = 'cal-more';
        more.textContent = `+${fa(list.length - 3)}`;
        more.setAttribute('aria-label', `نمایش ${fa(list.length - 3)} تسک دیگر`);
        more.addEventListener('click', () => { more.remove(); list.slice(3).forEach(task => cell.appendChild(makeTaskPill(task))); });
        cell.appendChild(more);
      }
      grid.appendChild(cell);
    }
    renderSelectedDay();
    const box = getElement('calUnscheduled');
    box.innerHTML = '';
    const firstMonthISO = jalaliToISO(calYear, calMonth, 1);
    const lastMonthISO = jalaliToISO(calYear, calMonth, len);
    const outside = getState().tasks.filter(t => (t.dueDate || today) < firstMonthISO || (t.dueDate || today) > lastMonthISO);
    if (outside.length === 0) {
      box.innerHTML = '<span class="!text-[0.76rem] !text-ui-muted">تسک خارج از این ماه وجود ندارد.</span>';
    } else {
      outside.slice(0, 40).forEach(t => box.appendChild(makeTaskPill(t, t.title + ` • ${formatPersianDate(t.dueDate || today)}`)));
    }
  }


  return { calNavMonth, calGoToday, renderCalendar };
}

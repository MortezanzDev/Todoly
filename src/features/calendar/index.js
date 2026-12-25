import { fa, todayISO, isoToJalali, jalaliToISO, J_MONTHS, jalaliMonthLength, formatPersianDate } from '../../shared/date/jalali.js';

export function createCalendar({ getElement, getState, persist, renderDashboard, renderAllTaskLists, showToast, openTaskModal }) {
  // ---------- Calendar View ----------
  let calYear = null, calMonth = null, moveTaskId = null;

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
    const oldDate = t.dueDate;
    t.dueDate = iso;
    if (!persist(true)) { t.dueDate = oldDate; return; }
    moveTaskId = null;
    renderDashboard();
    renderAllTaskLists();
    renderCalendar();
    showToast(`تاریخ «${t.title}» به ${formatPersianDate(iso)} تغییر کرد`);
  }
  function setMoveSelection(id) {
    moveTaskId = moveTaskId === id ? null : id;
    document.querySelectorAll('[data-calendar-move]').forEach(handle => handle.setAttribute('aria-pressed', String(handle.dataset.calendarMove === moveTaskId)));
    document.querySelectorAll('#calGrid .cal-cell[data-iso]').forEach(cell => { if (moveTaskId) { cell.setAttribute('role', 'button'); cell.tabIndex = 0; } else { cell.removeAttribute('role'); cell.removeAttribute('tabindex'); } });
    const hint = getElement('calendarMoveStatus');
    if (hint) hint.textContent = moveTaskId ? 'حالا روز مقصد را در تقویم انتخاب کنید؛ برای لغو دوباره دکمهٔ جابه‌جایی را بزنید.' : '';
  }
  function makeMoveHandle(task) {
    const handle = document.createElement('button');
    handle.type = 'button'; handle.className = 'calendar-drag-handle';
    handle.dataset.calendarMove = task.id;
    handle.setAttribute('aria-label', `جابجایی ${task.title}`);
    handle.setAttribute('aria-pressed', String(moveTaskId === task.id));
    handle.title = 'بکشید یا انتخاب کنید';
    const grip = document.createElement('span'); grip.className = 'calendar-grip'; grip.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 6; i++) grip.append(document.createElement('i'));
    handle.append(grip);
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
    handle.addEventListener('click', e => { if (suppressClick) { e.preventDefault(); return; } setMoveSelection(task.id); });
    return handle;
  }
  function renderCalendar() {
    const title = getElement('calTitle');
    const grid = getElement('calGrid');
    if (!title || !grid) return;
    if (!calYear) { const [jy, jm] = isoToJalali(todayISO()); calYear = jy; calMonth = jm; }
    title.textContent = `${J_MONTHS[calMonth - 1]} ${fa(calYear)}`;
    const status = getElement('calendarMoveStatus'); if (status) status.textContent = moveTaskId ? 'حالا روز مقصد را در تقویم انتخاب کنید.' : '';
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
      if (moveTaskId) { cell.setAttribute('role', 'button'); cell.tabIndex = 0; }
      cell.setAttribute('aria-label', formatPersianDate(iso));
      const chooseDate = () => { if (moveTaskId) dropTaskOnDate(moveTaskId, iso); };
      cell.addEventListener('click', e => { if (!e.target.closest('.cal-task-pill')) chooseDate(); });
      cell.addEventListener('keydown', e => { if (moveTaskId && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); chooseDate(); } });
      cell.ondragover = e => { e.preventDefault(); cell.classList.add('drag-over'); };
      cell.ondragleave = () => cell.classList.remove('drag-over');
      cell.ondrop = e => { e.preventDefault(); cell.classList.remove('drag-over'); const id = e.dataTransfer.getData('text/plain'); if (id) dropTaskOnDate(id, iso); };
      const num = document.createElement('div'); num.className = 'cal-day-num'; num.textContent = fa(d); cell.appendChild(num);
      const list = (tasksByDate[iso] || []).slice().sort((a,b) => Number(a.completed) - Number(b.completed) || Number(!!b.starred)-Number(!!a.starred));
      list.slice(0, 3).forEach(t => {
        const pill = document.createElement('button');
        pill.type = 'button';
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
    // Touch-friendly agenda: all tasks remain reachable even when the month grid is compact.
    const agenda = getElement('mobileCalendarAgenda');
    if (agenda) {
      agenda.replaceChildren();
      const monthTasks = getState().tasks.filter(t => {
        const date = t.dueDate || today;
        return date >= jalaliToISO(calYear, calMonth, 1) && date <= jalaliToISO(calYear, calMonth, len);
      }).sort((a, b) => (a.dueDate || today).localeCompare(b.dueDate || today));
      if (!monthTasks.length) {
        const empty = document.createElement('p');
        empty.className = 'text-sm text-ui-secondary';
        empty.textContent = 'تسکی برای این ماه وجود ندارد.';
        agenda.append(empty);
      }
      for (const task of monthTasks) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border border-solid border-ui-border bg-ui-surface px-3 py-2 text-right text-ui-text';
        const name = document.createElement('span'); name.className = 'min-w-0 break-words'; name.textContent = task.title;
        const date = document.createElement('span'); date.className = 'shrink-0 text-xs text-ui-secondary'; date.textContent = formatPersianDate(task.dueDate || today);
        button.append(name, date); button.addEventListener('click', () => openTaskModal(task.id));
        const row = document.createElement('div'); row.className = 'calendar-agenda-row';
        row.append(button, makeMoveHandle(task)); agenda.append(row);
      }
    }
    const box = getElement('calUnscheduled');
    box.innerHTML = '';
    const firstMonthISO = jalaliToISO(calYear, calMonth, 1);
    const lastMonthISO = jalaliToISO(calYear, calMonth, len);
    const outside = getState().tasks.filter(t => (t.dueDate || today) < firstMonthISO || (t.dueDate || today) > lastMonthISO);
    if (outside.length === 0) {
      box.innerHTML = '<span class="!text-[0.76rem] !text-ui-muted">تسک خارج از این ماه وجود ندارد.</span>';
    } else {
      outside.slice(0, 40).forEach(t => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'cal-task-pill' + (t.completed ? ' done' : '');
        pill.textContent = t.title + ` • ${formatPersianDate(t.dueDate || today)}`;
        pill.title = t.title;
        pill.draggable = true;
        pill.ondragstart = e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; };
        pill.onclick = () => openTaskModal(t.id);
        const row = document.createElement('div'); row.className = 'calendar-outside-row';
        row.append(pill, makeMoveHandle(t)); box.appendChild(row);
      });
    }
  }


  return { calNavMonth, calGoToday, renderCalendar };
}

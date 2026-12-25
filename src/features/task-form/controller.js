import { todayISO, formatPersianFullDate, isoToJalali } from '../../shared/date/jalali.js';
import { firstScheduledDate, captureSeriesTemplate } from '../recurrence/rules.js';

const copy = (x) => JSON.parse(JSON.stringify(x));
const daysKey = (days) => [...days].sort().join(',');
export function createTaskForm({ getState, persist, confirm, toast, feedback, closePicker }) {
  let s = {
    open: false,
    id: '',
    title: '',
    desc: '',
    category: 'کار',
    recurrence: 'none',
    priority: 'med',
    dueDate: '',
    interval: '2',
    end: '',
    days: [],
    subtasks: [],
    subInput: '',
    scope: 'one',
    showScope: false,
    extra: false,
    anchor: '',
    initialRecurrence: 'none',
    initialDays: '',
    scheduleEdited: false,
  };
  let initial = '';
  const listeners = new Set();
  const emit = (patch) => {
    s = { ...s, ...patch };
    listeners.forEach((fn) => fn());
  };
  const serial = (x) =>
    JSON.stringify([
      x.title,
      x.desc,
      x.category,
      x.recurrence,
      x.priority,
      x.dueDate,
      x.interval,
      x.end,
      x.subInput,
      x.days.slice().sort(),
      x.subtasks,
    ]);
  const dirty = () => s.open && serial(s) !== initial;
  const first = (x) =>
    firstScheduledDate(x.anchor || todayISO(), { recurrence: x.recurrence, recurrenceDays: x.days });
  function reschedule(x) {
    const edited = x.recurrence !== x.initialRecurrence || daysKey(x.days) !== x.initialDays;
    let next = { ...x, scheduleEdited: edited };
    if (s.scheduleEdited && !edited && x.id) next.dueDate = x.anchor;
    if (!x.id || edited)
      next.dueDate =
        ['customDays', 'weekdays'].includes(x.recurrence) && (x.recurrence !== 'customDays' || x.days.length)
          ? first(x)
          : x.anchor;
    return next;
  }
  function update(patch) {
    const x = { ...s, ...patch };
    emit('recurrence' in patch || 'days' in patch || 'anchor' in patch ? reschedule(x) : patch);
  }
  function open(id = null) {
    const task = id && getState().tasks.find((x) => x.id === id);
    if (id && !task) return;
    const dueDate = task?.dueDate || todayISO(),
      recurrence = task?.recurrence || 'none',
      days = task?.recurrenceDays || [];
    const next = {
      open: true,
      id: task?.id || '',
      title: task?.title || '',
      desc: task?.desc || '',
      category: task?.category || 'کار',
      recurrence,
      priority: task?.priority || 'med',
      dueDate,
      interval: String(task?.recurrenceInterval || 2),
      end: task?.recurrenceEnd || '',
      days: [...days],
      subtasks: copy(task?.subtasks || []),
      subInput: '',
      scope: 'one',
      showScope: !!task && recurrence !== 'none',
      extra: matchMedia('(min-width: 641px)').matches,
      anchor: dueDate,
      initialRecurrence: recurrence,
      initialDays: daysKey(days),
      scheduleEdited: false,
    };
    initial = serial(next);
    emit(next);
  }
  function close(force = false) {
    if (!s.open) return true;
    if (!force && dirty()) {
      confirm('تغییرات تسک ذخیره نشده است. از فرم خارج می‌شوی؟', () => close(true), { kind: 'discard' });
      return false;
    }
    emit({ open: false });
    initial = '';
    closePicker();
    return true;
  }
  function selectDate(field, iso) {
    if (field === 'taskRecEnd') update({ end: iso });
    else update({ dueDate: iso || todayISO(), anchor: iso || todayISO() });
  }
  function addSub() {
    const title = s.subInput.trim();
    if (!title) return;
    update({
      subtasks: [
        ...s.subtasks,
        { id: 's_' + Date.now() + Math.random().toString(36).slice(2, 5), title, done: false },
      ],
      subInput: '',
    });
  }
  function save(e) {
    e.preventDefault();
    const title = s.title.trim(),
      desc = s.desc.trim();
    if (!title) return;
    const recurrenceDays = s.recurrence === 'customDays' ? [...s.days].sort((a, b) => a - b) : null;
    if (s.recurrence === 'customDays' && !recurrenceDays.length) {
      toast('حداقل یک روز تکرار انتخاب کنید');
      return;
    }
    const recurrenceInterval =
      s.recurrence === 'intervalDays' ? Math.max(2, parseInt(s.interval, 10) || 2) : null;
    const recurrenceEnd = s.recurrence !== 'none' && s.end ? s.end : null;
    const data = getState(),
      existing = s.id && data.tasks.find((x) => x.id === s.id);
    if (s.id && !existing) {
      toast('تسک پیدا نشد');
      return;
    }
    const one = !!(existing && existing.recurrence && existing.recurrence !== 'none' && s.scope === 'one');
    let dueDate = s.dueDate || todayISO();
    if (!s.id || (s.scheduleEdited && !one))
      dueDate = firstScheduledDate(dueDate, { recurrence: s.recurrence, recurrenceDays });
    if (!one && recurrenceEnd && dueDate > recurrenceEnd) {
      toast('پایان تکرار باید بعد از اولین موعد باشد');
      return;
    }
    const before = copy(data.tasks);
    // The monthly anchor survives shorter months and one-occurrence edits.
    const recurrenceDay = s.recurrence === 'monthly'
      ? (one ? existing?.recurrenceDay : (existing?.recurrence === 'monthly' && existing.dueDate === dueDate && existing.recurrenceDay) || isoToJalali(dueDate)[2])
      : null;
    if (existing) {
      if (one) captureSeriesTemplate(existing);
      else delete existing.seriesTemplate;
      Object.assign(existing, {
        title,
        desc,
        category: s.category,
        recurrence: s.recurrence,
        priority: s.priority,
        dueDate,
        recurrenceDays,
        recurrenceInterval,
        recurrenceEnd,
        recurrenceDay,
        subtasks: copy(s.subtasks),
      });
    } else {
      const seriesId =
        s.recurrence !== 'none' ? 'ser_' + Date.now() + Math.random().toString(36).slice(2, 5) : null;
      data.tasks.unshift({
        id: 't_' + Date.now(),
        seriesId,
        title,
        desc,
        category: s.category,
        priority: s.priority,
        dueDate,
        recurrence: s.recurrence,
        recurrenceDays,
        recurrenceInterval,
        recurrenceEnd,
        recurrenceDay,
        completed: false,
        completedAt: null,
        completedDate: null,
        starred: false,
        createdAt: Date.now(),
        subtasks: copy(s.subtasks),
      });
    }
    if (!persist(true)) {
      data.tasks = before;
      return;
    }
    toast(s.id ? 'ویرایش ذخیره شد' : 'تسک جدید ذخیره شد');
    feedback('save');
    close(true);
  }
  function hint() {
    if (
      !['customDays', 'weekdays'].includes(s.recurrence) ||
      (s.recurrence === 'customDays' && !s.days.length)
    )
      return { text: '', align: false };
    const date = first(s);
    return {
      text: `اولین موعد مطابق برنامه: ${formatPersianFullDate(date)}`,
      align: !!s.id && !s.scheduleEdited && s.dueDate !== date,
    };
  }
  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => s,
    update,
    open,
    close,
    dirty,
    selectDate,
    addSub,
    save,
    hint,
    align: () => update({ dueDate: first(s) }),
  };
}

import { fa, todayISO, isoToJalali, jalaliToISO, jalaliMonthLength } from '../../shared/date/jalali.js';

  const recurrenceFor = task => task.seriesTemplate?.recurrence || task.recurrence;
  const recurrenceSeriesKey = task => task.seriesId || (task.title + '|' + recurrenceFor(task));

  function idxToJsDay(idx) { return (idx + 6) % 7; }

  function getNextDateAfterTask(isoDate, task) {
    const rec = task.recurrence;
    const [y, m, d] = (isoDate || todayISO()).split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (rec === 'daily') dt.setDate(dt.getDate() + 1);
    else if (rec === 'weekdays') {
      do { dt.setDate(dt.getDate() + 1); } while (dt.getDay() === 4 || dt.getDay() === 5);
    } else if (rec === 'weekly') {
      dt.setDate(dt.getDate() + 7);
    } else if (rec === 'monthly') {
      const [year, month, day] = isoToJalali(isoDate || todayISO());
      const nextYear = month === 12 ? year + 1 : year;
      const nextMonth = month === 12 ? 1 : month + 1;
      const anchor = Number.isInteger(task.recurrenceDay) && task.recurrenceDay >= 1 && task.recurrenceDay <= 31 ? task.recurrenceDay : day;
      return jalaliToISO(nextYear, nextMonth, Math.min(anchor, jalaliMonthLength(nextYear, nextMonth)));
    } else if (rec === 'intervalDays') {
      const n = Math.max(2, parseInt(task.recurrenceInterval || 2, 10) || 2);
      dt.setDate(dt.getDate() + n);
    } else if (rec === 'customDays') {
      const days = Array.isArray(task.recurrenceDays) ? task.recurrenceDays : [];
      const allowed = new Set(days.filter(i => Number.isInteger(i) && i >= 0 && i <= 6).map(idxToJsDay));
      if (allowed.size === 0) dt.setDate(dt.getDate() + 7);
      else { do { dt.setDate(dt.getDate() + 1); } while (!allowed.has(dt.getDay())); }
    } else {
      return isoDate;
    }
    return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
  }

  // One-off edits retain their original series schedule. Monthly recurrences
  // advance from the scheduled Persian month, not the completion date.
  function getNextScheduledDate(task, completionDate) {
    const schedule = task.seriesTemplate || task;
    const date = task.seriesTemplate?.scheduledDate || (schedule.recurrence === 'monthly' ? task.dueDate : null) || completionDate;
    return getNextDateAfterTask(date, schedule);
  }

  // First allowed occurrence on or after a selected start date.
  function firstScheduledDate(isoDate, task) {
    if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || !['customDays', 'weekdays'].includes(task.recurrence)) return isoDate;
    const days = Array.isArray(task.recurrenceDays) ? task.recurrenceDays : [];
    const allowed = task.recurrence === 'weekdays' ? new Set([6,0,1,2,3]) : new Set(days.filter(i => Number.isInteger(i) && i >= 0 && i <= 6).map(idxToJsDay));
    if (!allowed.size) return isoDate;
    const [y,m,d] = isoDate.split('-').map(Number), date = new Date(y,m-1,d);
    if (Number.isNaN(date.getTime()) || date.getFullYear() !== y || date.getMonth() !== m-1 || date.getDate() !== d) return isoDate;
    while (!allowed.has(date.getDay())) date.setDate(date.getDate()+1);
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }

  function getRecurrenceLabel(task) {
    const dayNames = ['ش','ی','د','س','چ','پ','ج'];
    switch (task.recurrence) {
      case 'daily': return 'هر روز';
      case 'weekdays': return 'روزهای کاری';
      case 'weekly': return 'هفتگی';
      case 'monthly': return 'ماهانه';
      case 'customDays': {
        const arr = (task.recurrenceDays || []).slice().sort((a,b)=>a-b).map(i => dayNames[i]).join('،');
        return arr ? `روزهای ${arr}` : 'روزهای خاص';
      }
      case 'intervalDays': return `هر ${fa(Math.max(2, parseInt(task.recurrenceInterval||2,10)||2))} روز`;
      default: return '';
    }
  }


export { idxToJsDay, recurrenceFor, recurrenceSeriesKey, firstScheduledDate, getNextDateAfterTask, getNextScheduledDate, getRecurrenceLabel };

export function captureSeriesTemplate(task) {
  if (!task || !task.recurrence || task.recurrence === 'none' || task.seriesTemplate) return;
  const fields=['title','desc','category','priority','recurrence','recurrenceDays','recurrenceInterval','recurrenceEnd','recurrenceDay','starred','subtasks'];
  task.seriesTemplate={scheduledDate:task.dueDate || todayISO()};
  for(const field of fields) task.seriesTemplate[field]=structuredClone(task[field] ?? null);
  if (task.seriesTemplate.recurrence === 'monthly' && !task.seriesTemplate.recurrenceDay) task.seriesTemplate.recurrenceDay = isoToJalali(task.seriesTemplate.scheduledDate)[2];
  task.seriesId ||= 'ser_'+Date.now()+Math.random().toString(36).slice(2,7);
}

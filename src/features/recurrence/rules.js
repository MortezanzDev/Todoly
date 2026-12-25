import { fa, todayISO } from '../../shared/date/jalali.js';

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
      const day = dt.getDate();
      dt.setDate(1);
      dt.setMonth(dt.getMonth() + 1);
      const max = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      dt.setDate(Math.min(day, max));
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


export { idxToJsDay, firstScheduledDate, getNextDateAfterTask, getRecurrenceLabel };

export function captureSeriesTemplate(task) {
  if (!task || !task.recurrence || task.recurrence === 'none' || task.seriesTemplate) return;
  const fields=['title','desc','category','priority','recurrence','recurrenceDays','recurrenceInterval','recurrenceEnd','starred','subtasks'];
  task.seriesTemplate={scheduledDate:task.dueDate || todayISO()};
  for(const field of fields) task.seriesTemplate[field]=structuredClone(task[field] ?? null);
  task.seriesId ||= 'ser_'+Date.now()+Math.random().toString(36).slice(2,7);
}

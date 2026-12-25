import { todayISO, offsetISO, isoToJalali, jalaliToISO, jalaliMonthLength } from '../../shared/date/jalali.js';

export const goalPeriods={week:'هفتگی',month:'ماهانه',quarter:'سه‌ماهه',year:'سالانه'};
export function goalBounds(period) {
    const today=todayISO();
    if(period==='week') { const offset=(new Date().getDay()+1)%7; return {start:offsetISO(-offset),end:offsetISO(6-offset)}; }
    const [year,month]=isoToJalali(today);
    const first=period==='year'?1:period==='quarter'?Math.floor((month-1)/3)*3+1:month;
    const last=period==='year'?12:period==='quarter'?first+2:first;
    return {start:jalaliToISO(year,first,1),end:jalaliToISO(year,last,jalaliMonthLength(year,last))};
  }
export function goalIsComplete(goal) {
    if (typeof goal.completed === 'boolean') return goal.completed;
    return Number(goal.target) > 0 && Number(goal.progress) >= Number(goal.target);
  }

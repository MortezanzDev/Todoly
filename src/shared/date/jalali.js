import { toJalaali as libraryToJalaali, toGregorian as libraryToGregorian, jalaaliMonthLength as libraryMonthLength } from './vendor/jalaali-js/index.js';

  const fa = (n) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const offsetISO = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };

  // Keep the app's existing array-based API and persisted ISO date format.
  function toJalali(gy, gm, gd) {
    const { jy, jm, jd } = libraryToJalaali(gy, gm, gd);
    return [jy, jm, jd];
  }
  function toGregorian(jy, jm, jd) {
    const { gy, gm, gd } = libraryToGregorian(jy, jm, jd);
    return [gy, gm, gd];
  }

  const J_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  function isoToJalali(iso) { const [y,m,d]=iso.split('-').map(Number); return toJalali(y,m,d); }
  function jalaliToISO(jy,jm,jd) { const [gy,gm,gd]=toGregorian(jy,jm,jd); return `${gy}-${String(gm).padStart(2,'0')}-${String(gd).padStart(2,'0')}`; }

  function formatPersianDate(iso) {
    if (!iso) return '';
    const today = todayISO(), tomorrow = offsetISO(1), yesterday = offsetISO(-1);
    if (iso === today) return 'امروز';
    if (iso === tomorrow) return 'فردا';
    if (iso === yesterday) return 'دیروز';
    const [jy, jm, jd] = isoToJalali(iso);
    return `${fa(jd)} ${J_MONTHS[jm - 1]} ${fa(jy)}`;
  }

  function formatPersianFullDate(iso) {
    const [jy, jm, jd] = isoToJalali(iso);
    const [gy, gm, gd] = iso.split('-').map(Number);
    const dt = new Date(gy, gm - 1, gd);
    const wd = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(dt);
    return `${wd} ${fa(jd)} ${J_MONTHS[jm - 1]} ${fa(jy)}`;
  }

  function jalaliMonthLength(jy, jm) {
    return libraryMonthLength(jy, jm);
  }


export { fa, todayISO, offsetISO, toJalali, toGregorian, J_MONTHS, isoToJalali, jalaliToISO, formatPersianDate, formatPersianFullDate, jalaliMonthLength };

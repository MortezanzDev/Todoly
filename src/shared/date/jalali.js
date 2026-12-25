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

  // ---------- Jalali Conversion ----------
  function toJalali(gy, gm, gd) {
    const g_d_m = [0,31,59,90,120,151,181,212,243,273,304,334];
    let jy = (gy <= 1600) ? 0 : 979;
    gy -= (gy <= 1600) ? 621 : 1600;
    const gy2 = (gm > 2) ? (gy + 1) : gy;
    let days = (365 * gy) + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + g_d_m[gm - 1];
    jy += 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    const jm = (days < 186) ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = 1 + ((days < 186) ? (days % 31) : ((days - 186) % 30));
    return [jy, jm, jd];
  }

  function toGregorian(jy, jm, jd) {
    let jy2 = jy + 1595;
    let days = -355668 + (365 * jy2) + (Math.floor(jy2 / 33) * 8) + Math.floor(((jy2 % 33) + 3) / 4) + jd + ((jm < 7) ? (jm - 1) * 31 : ((jm - 7) * 30) + 186);
    let gy = 400 * Math.floor(days / 146097);
    days %= 146097;
    if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
    gy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    let gd = days + 1;
    const sal_a = [0,31,((gy % 4 === 0 && gy % 100 !== 0) || (gy % 400 === 0)) ? 29 : 28,31,30,31,30,31,31,30,31,30,31];
    let gm = 1;
    for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++) gd -= sal_a[gm];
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
    if (jm <= 6) return 31;
    if (jm <= 11) return 30;
    const g1 = toGregorian(jy, 12, 1);
    const d1 = new Date(g1[0], g1[1] - 1, g1[2]);
    const gNext = toGregorian(jy + 1, 1, 1);
    const dNext = new Date(gNext[0], gNext[1] - 1, gNext[2]);
    return Math.round((dNext - d1) / 86400000);
  }


export { fa, todayISO, offsetISO, toJalali, toGregorian, J_MONTHS, isoToJalali, jalaliToISO, formatPersianDate, formatPersianFullDate, jalaliMonthLength };

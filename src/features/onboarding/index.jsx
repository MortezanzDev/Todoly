import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { STORAGE_KEY } from '../storage/state.js';

const DONE_KEY = 'todoly_onboarding_done_v1';
const PENDING_KEY = 'todoly_onboarding_pending_v1';

// Existing users are not forced through onboarding. A pending marker keeps
// the flow visible after a refresh even though the app has initialized storage.
export function prepareOnboarding(storage) {
  try {
    if (storage.getItem(DONE_KEY)) return false;
    if (storage.getItem(PENDING_KEY)) return true;
    if (storage.getItem(STORAGE_KEY) !== null) return false;
    storage.setItem(PENDING_KEY, '1');
    return true;
  } catch { return true; }
}

function Onboarding({ onFinish, onSkip }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState(5);
  const [error, setError] = useState('');
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [step]);
  const finish = () => { if (!onFinish({ name, dailyGoal: goal })) setError('ذخیره‌سازی در مرورگر ممکن نیست. تنظیمات مرورگر یا فضای خالی را بررسی کن.'); };
  const skip = () => { if (!onSkip()) setError('ذخیره‌سازی در مرورگر ممکن نیست. تنظیمات مرورگر را بررسی کن.'); };
  const headings = ['کارهای بزرگ، با قدم‌های کوچک', 'دوست داری چی صدات کنیم؟', 'برای هر روزت یه هدف بذار'];
  return <main className="onboarding" dir="rtl" aria-label="صفحه‌های شروع تودولی">
    <div className="onboarding-wrap">
      <header className="onboarding-top"><div className="onboarding-brand"><span className="onboarding-logo" aria-hidden="true">✓</span><span>Todoly <small>تودولی</small></span></div><button type="button" className="onboarding-skip" onClick={skip}>رد کردن</button></header>
      <div className="onboarding-card">
        <div className="onboarding-step-label">شروع با تودولی <span>{['۰۱','۰۲','۰۳'][step]} / ۰۳</span></div>
        <div className="onboarding-progress" aria-label={`مرحله ${step+1} از ۳`}><span style={{width:`${(step+1)*100/3}%`}} /></div>
        <div className="onboarding-body" aria-live="polite">
          <div className="onboarding-kicker">{['یک شروع ساده','کمی شخصی‌تر','یک هدف دست‌یافتنی'][step]}</div>
          <h1 tabIndex="-1" ref={heading}>{headings[step]}</h1>
          {step === 0 && <><p>تسک‌ها، هدف‌ها و یادداشت‌هات رو یک‌جا نگه دار و با خیال راحت روی چیزهای مهم تمرکز کن.</p><div className="onboarding-preview" aria-hidden="true"><div className="preview-check">✓</div><div><strong>امروزت رو بساز</strong><span>آروم، ساده و قدم‌به‌قدم</span></div></div></>}
          {step === 1 && <><p>اسمت رو بنویس تا تودولی توی برنامه با همون صدات کنه. این مرحله اختیاریه.</p><label className="onboarding-label" htmlFor="onboarding-name">نام نمایشی</label><input id="onboarding-name" className="onboarding-input" value={name} onChange={e=>setName(e.target.value)} maxLength="80" autoComplete="nickname" placeholder="مثلاً مرتضی" /></>}
          {step === 2 && <><p>می‌خوای روزی چند تسک انجام بدی؟ هر وقت بخوای می‌تونی از تنظیمات عوضش کنی.</p><div className="onboarding-goals" role="group" aria-label="هدف روزانه">{[3,5,10].map(n=><button type="button" key={n} className={`onboarding-goal ${goal===n?'selected':''}`} aria-pressed={goal===n} onClick={()=>setGoal(n)}><strong>{new Intl.NumberFormat('fa-IR').format(n)}</strong><span>تسک در روز</span></button>)}</div></>}
          {error && <p className="onboarding-error" role="alert">{error}</p>}
        </div>
        <div className="onboarding-actions">{step > 0 && <button type="button" className="onboarding-back" onClick={()=>{setError('');setStep(step-1);}}>بازگشت</button>}<button type="button" className="onboarding-next" onClick={()=>{setError('');step===2?finish():setStep(step+1);}}>{step===0?'شروع کنیم':step===1?'ادامه':'ورود به تودولی'} <span aria-hidden="true">←</span></button></div>
      </div>
      <p className="onboarding-foot">اطلاعاتت فعلاً فقط در همین مرورگر ذخیره می‌شود.</p>
    </div>
  </main>;
}

export function mountOnboarding({ onSave, storage = localStorage }) {
  const container = document.createElement('div');
  container.id = 'onboarding-root';
  const siblings = [...document.body.children].filter(node => node.tagName !== 'SCRIPT');
  // The application is nested in a React root; mark it directly as well so
  // both focus isolation and the app's explicit inert state are preserved.
  const app = document.querySelector('.app');
  if (app) siblings.push(app);
  const previous = siblings.map(node => node.inert);
  siblings.forEach(node => { node.inert = true; });
  document.body.append(container);
  const root = createRoot(container);
  function close() {
    root.unmount(); container.remove();
    siblings.forEach((node, index) => { node.inert = previous[index]; });
  }
  function markDone() {
    try { storage.setItem(DONE_KEY, '1'); storage.removeItem(PENDING_KEY); return true; }
    catch { return false; }
  }
  root.render(<Onboarding onFinish={values => { if (!onSave(values)) return false; if (!markDone()) return false; close(); return true; }} onSkip={() => { if (!markDone()) return false; close(); return true; }} />);
  return close;
}

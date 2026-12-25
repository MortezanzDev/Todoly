import { fa, todayISO, offsetISO, formatPersianDate } from '../../shared/date/jalali.js';
import { getRecurrenceLabel } from '../recurrence/rules.js';
import { escapeHtml } from '../../shared/dom/escape-html.js';

export function createTaskSearch({ getElement, getState, openTaskModal, openSearchNote, openSearchGoal, icons }) {
  // ---------- Advanced Search (hidden results until typing) ----------
  const advFilters = { q: '', status: 'all', cat: 'all', type: 'all' };

  function openSearchModal() {
    advFilters.q = ''; advFilters.type='all'; getElement('advancedFilterDetails').hidden = false; document.querySelectorAll('[data-search-type]').forEach(b=>b.classList.toggle('active',b.dataset.searchType==='all'));
    getElement('advancedFilterDetails').open = matchMedia('(min-width: 641px)').matches;
    const inp = getElement('advSearchInput');
    if (inp) inp.value = '';
    renderAdvSearchResults();
    getElement('searchModal').classList.add('open'); document.body.classList.add('search-open');
    if (matchMedia('(min-width: 641px)').matches) setTimeout(() => inp.focus(), 60);
  }
  function closeSearchModal() { getElement('searchModal').classList.remove('open'); document.body.classList.remove('search-open'); }

  function resetAdvFilters() {
    advFilters.status = 'all'; advFilters.cat = 'all';
    document.querySelectorAll('#advStatusRow .adv-chip, #advCatRow .adv-chip').forEach(b => {
      b.classList.toggle('active', b.dataset.val === 'all');
    });
    renderAdvSearchResults();
  }

  function renderAdvSearchResults() {
    const box = getElement('advSearchResults');
    const countEl = getElement('advResultCount');
    if (!box) return;

    const q = advFilters.q.trim().toLowerCase();

    const filterCount = Number(advFilters.status !== 'all') + Number(advFilters.cat !== 'all');
    const badge = getElement('activeFilterCount');
    badge.hidden = filterCount === 0; badge.textContent = fa(filterCount);
    if (!q && !filterCount) {
      countEl.textContent = '';
      box.innerHTML = `<div class="search-hint">عنوان یا متن را بنویس یا فیلترهای تسک را انتخاب کن.</div>`;
      return;
    }

    const today = todayISO();
    const list = (advFilters.type==='note'||advFilters.type==='goal' ? [] : getState().tasks).filter(t => {
      if (!t.title.toLowerCase().includes(q) && !(t.desc || '').toLowerCase().includes(q) && !(t.category || '').toLowerCase().includes(q)) return false;
      if (advFilters.status === 'active' && t.completed) return false;
      if (advFilters.status === 'completed' && !t.completed) return false;
      if (advFilters.status === 'overdue' && (t.completed || !t.dueDate || t.dueDate >= today)) return false;
      if (advFilters.status === 'today' && (t.completed || (t.dueDate || today) !== today)) return false;
      if (advFilters.status === 'upcoming' && (t.completed || !t.dueDate || t.dueDate <= today || t.dueDate > offsetISO(7))) return false;
      if (advFilters.cat !== 'all' && t.category !== advFilters.cat) return false;
      return true;
    }).sort((a,b) => Number(a.completed) - Number(b.completed) || Number(!!b.starred)-Number(!!a.starred) || b.createdAt - a.createdAt);

    const results=list.map(t=>({kind:'task',title:t.title,sub:[t.category,t.dueDate&&formatPersianDate(t.dueDate),getRecurrenceLabel(t)].filter(Boolean).join(' • '),open:()=>{closeSearchModal();openTaskModal(t.id);}}));
    const safeText=html=>String(html||'').replace(/<!--[\s\S]*?-->/g,' ').replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|quot|#39);/g,' ').replace(/\s+/g,' ');
    if(q&&(advFilters.type==='all'||advFilters.type==='note'))(getState().notes||[]).forEach(n=>{if((n.title+' '+safeText(n.content)+' '+(n.folder||'')).toLocaleLowerCase('fa').includes(q))results.push({kind:'note',title:n.title,sub:n.folder||'بدون پوشه',open:()=>{openSearchNote?.(n.id);closeSearchModal();}});});
    if(q&&(advFilters.type==='all'||advFilters.type==='goal'))(getState().goals||[]).forEach(g=>{if((g.title+' '+(g.steps||[]).map(x=>x.title).join(' ')).toLocaleLowerCase('fa').includes(q))results.push({kind:'goal',title:g.title,sub:g.completed?'انجام‌شده':'در جریان',open:()=>{openSearchGoal?.(g.id);closeSearchModal();}});});
    countEl.textContent=`${fa(results.length)} نتیجه`;box.replaceChildren();if(!results.length){box.innerHTML='<div class="empty-state empty-state-compact"><strong>نتیجه‌ای پیدا نشد</strong></div>';return;}results.forEach(r=>{const row=document.createElement('button');row.type='button';row.className='search-result-row search-result-button';const c=document.createElement('div');c.className='!flex-1 !min-w-0';const title=document.createElement('div');title.className='!font-semibold';title.textContent=r.title;const sub=document.createElement('div');sub.className='!text-[0.7rem] !text-ui-muted';sub.textContent=(r.kind==='task'?'تسک':r.kind==='note'?'یادداشت':'هدف')+' • '+r.sub;c.append(title,sub);row.append(c);row.onclick=r.open;box.append(row);});return;
    if (list.length === 0) {
      box.innerHTML = `<div class="empty-state empty-state-compact"><strong>نتیجه‌ای پیدا نشد</strong><p>عبارت جستجو یا فیلترها را تغییر بده.</p></div>`;
      return;
    }
    box.innerHTML = '';
    list.forEach((t, idx) => {
      const row = document.createElement('div');
      row.className = 'search-result-row';
      row.style.animationDelay = (Math.min(idx, 7) * 0.025).toFixed(3) + 's';
      row.onclick = () => { closeSearchModal(); openTaskModal(t.id); };
      const recLabel = getRecurrenceLabel(t);
      row.innerHTML = `
        <button type="button" class="check-btn ${t.completed ? 'checked' : ''}" aria-label="${t.completed ? 'بازگرداندن تسک به وضعیت انجام‌نشده' : 'تکمیل تسک'}" aria-pressed="${t.completed}" onclick="event.stopPropagation(); toggleComplete('${t.id}')">${icons.check}</button>
        <div class="!flex-1 !min-w-0">
          <div class="!text-[0.84rem] !font-semibold !whitespace-nowrap !overflow-hidden !text-ellipsis">${escapeHtml(t.title)}</div>
          <div class="!text-[0.7rem] !text-ui-muted !flex !gap-[6px] !flex-wrap !mt-[2px]">
            <span>${escapeHtml(t.category)}</span>
            ${t.dueDate ? `<span>${formatPersianDate(t.dueDate)}</span>` : ''}
            ${recLabel ? `<span class="!text-ui-accent-light">${recLabel}</span>` : ''}
          </div>
        </div>
        ${t.starred ? `<span class="search-result-star">${icons.star}</span>` : ''}
      `;
      box.appendChild(row);
    });
  }

  function initAdvSearchListeners() {
    document.querySelectorAll('[data-search-type]').forEach(b=>b.onclick=()=>{advFilters.type=b.dataset.searchType;document.querySelectorAll('[data-search-type]').forEach(x=>x.classList.toggle('active',x===b));getElement('advancedFilterDetails').hidden=advFilters.type==='note'||advFilters.type==='goal';renderAdvSearchResults();});
    getElement('advSearchInput').addEventListener('input', e => {
      advFilters.q = e.target.value;
      renderAdvSearchResults();
    });
    document.querySelectorAll('#advStatusRow .adv-chip').forEach(b => {
      b.onclick = () => {
        advFilters.status = b.dataset.val;
        document.querySelectorAll('#advStatusRow .adv-chip').forEach(x => x.classList.toggle('active', x === b));
        renderAdvSearchResults();
      };
    });
    document.querySelectorAll('#advCatRow .adv-chip').forEach(b => {
      b.onclick = () => {
        advFilters.cat = b.dataset.val;
        document.querySelectorAll('#advCatRow .adv-chip').forEach(x => x.classList.toggle('active', x === b));
        renderAdvSearchResults();
      };
    });
  }


  return { openSearchModal, closeSearchModal, resetAdvFilters, renderAdvSearchResults, initAdvSearchListeners };
}

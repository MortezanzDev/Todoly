import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { icon } from '../../shared/icons/index.js';
import { fa } from '../../shared/date/jalali.js';
import { AppStoreProvider, useAppState } from '../app-state/react.jsx';

function TrashPage({ onRestore, onPurge, onEmpty }) {
  const state = useAppState();
  const [filter,setFilter]=useState('all');
  const all=state.trash||[];
  const rows=all.filter(r=>filter==='all'||r.type===filter);
  const filters=[['all','همه'],['task','تسک‌ها'],['goal','هدف‌ها'],['note','یادداشت‌ها']];
  return <><div className="page-head mb-[18px] flex flex-wrap items-center justify-between gap-[14px]"><div><h1 className="page-title">سطل زباله</h1><p className="page-desc">تسک‌ها، هدف‌ها و یادداشت‌های حذف‌شده را بازیابی یا برای همیشه پاک کن.</p></div></div>
    <div className="trash-head"><div className="trash-filters" role="group" aria-label="فیلتر سطل زباله">{filters.map(([value,label])=><button key={value} type="button" className={'seg-tab'+(filter===value?' active':'')} data-trash-filter={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label} <small>{fa(value==='all'?all.length:all.filter(r=>r.type===value).length)}</small></button>)}</div><button type="button" className="btn btn-ghost trash-clear" id="emptyTrash" disabled={!all.length} onClick={onEmpty}>خالی‌کردن سطل زباله</button></div>
    <div className="task-list" id="trashList">{rows.length?rows.map(r=><div className="task-card trash-card" key={r.id}><div className="task-main"><div className="task-top"><span className="task-title">{r.item?.title||'بدون عنوان'}</span><span className="tag tag-cat">{{task:'تسک',goal:'هدف',note:'یادداشت'}[r.type]||'مورد'}</span></div><div className="task-meta">{r.deletedAt?'حذف‌شده در '+new Date(r.deletedAt).toLocaleDateString('fa-IR'):''}</div></div><div className="task-actions trash-card-actions"><button className="icon-act" type="button" title="بازیابی" aria-label="بازیابی" onClick={()=>onRestore(r.id)} dangerouslySetInnerHTML={{__html:icon('refresh-circle')}}/><button className="icon-act del" type="button" title="حذف دائمی" aria-label="حذف دائمی" onClick={()=>onPurge(r.id)} dangerouslySetInnerHTML={{__html:icon('trash')}}/></div></div>):<div className="empty-state"><strong>{all.length?'موردی در این دسته نیست':'سطل زباله خالی است'}</strong><p>{all.length?'برای دیدن موارد دیگر، فیلتر سطل زباله را تغییر بده.':'تسک‌ها، هدف‌ها و یادداشت‌های حذف‌شده اینجا قرار می‌گیرند.'}</p></div>}</div></>;
}
export function mountTrashPage(container,store,actions){
  const root=createRoot(container);flushSync(()=>root.render(<AppStoreProvider store={store}><TrashPage {...actions}/></AppStoreProvider>));
  // Kept for old callers; successful writes notify React through the shared store.
  return { refresh:()=>{} };
}

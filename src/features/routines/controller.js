import { todayISO } from '../../shared/date/jalali.js';

export function createRoutinesController({getState,commit,confirm,toast,feedback,renderDashboard,renderAllTaskLists,showAllTasks}) {
  let revision=0;const listeners=new Set();
  const draft={name:'',itemTitle:'',category:'کار',priority:'med',items:[]};
  const notify=()=>{revision++;listeners.forEach(fn=>fn());};
  const edit=patch=>{Object.assign(draft,patch);notify();};
  function addItem(){const title=draft.itemTitle.trim();if(!title)return;edit({itemTitle:'',items:[...draft.items,{title,category:draft.category,priority:draft.priority,desc:''}]});}
  function removeItem(index){edit({items:draft.items.filter((_,i)=>i!==index)});}
  function reset(){edit({name:'',itemTitle:'',items:[]});}
  function dirty(){return !!(draft.name.trim()||draft.itemTitle.trim()||draft.items.length);}
  function save(){const name=draft.name.trim();if(!name||!draft.items.length){toast('نام روتین و حداقل یک تسک لازم است');return;}const routine={id:'r_'+Date.now(),name,items:draft.items.map(x=>({...x}))};if(!commit(()=>getState().routines.push(routine)))return;reset();feedback('save');toast('روتین ذخیره شد');}
  function run(id){const routine=getState().routines.find(r=>r.id===id);if(!routine)return;const today=todayISO();if(!commit(()=>{for(const it of routine.items)getState().tasks.unshift({id:'t_'+Date.now()+Math.random().toString(36).slice(2,5),seriesId:null,title:it.title,desc:it.desc||'',category:it.category||'کار',priority:it.priority||'med',dueDate:today,recurrence:'none',recurrenceDays:null,recurrenceInterval:null,recurrenceEnd:null,completed:false,completedAt:null,completedDate:null,starred:false,createdAt:Date.now(),subtasks:[]});}))return;renderDashboard();renderAllTaskLists();toast(`روتین «${routine.name}» برای امروز اجرا شد`);showAllTasks();}
  function remove(id){if(!getState().routines.some(r=>r.id===id))return;confirm('این روتین برای همیشه حذف می‌شود. ادامه می‌دهی؟',()=>{if(!commit(()=>{getState().routines=getState().routines.filter(r=>r.id!==id);}))return;toast('روتین حذف شد');},{kind:'danger',acceptLabel:'حذف روتین'});}
  return {draft,edit,addItem,removeItem,reset,dirty,save,run,remove,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},snapshot:()=>revision};
}

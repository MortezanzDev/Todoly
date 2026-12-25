import { safeNoteHTML } from './sanitize.js';

// The controller owns the note draft; persisted records keep the existing v3 format.
export function createNotesController({ getState, commit, trashRecord, restoreTrash, refreshApp, confirm, toast, feedback, getElement }) {
  let revision = 0;
  const listeners = new Set();
  const draft = { id: null, title: '', folder: '', html: '', dirty: false, editorVersion: 0, query: '', filter: '', folderOpen: false, folderName: '' };
  const notify = () => { revision++; listeners.forEach(fn => fn()); };
  const edit = (patch, dirty = false) => { Object.assign(draft, patch); if (dirty) draft.dirty = true; notify(); };
  const names = () => [...new Set([...(getState().noteFolders || []), ...(getState().notes || []).map(n => n.folder || '')].map(x => String(x).trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,'fa'));
  const setEditor = html => { draft.html = html; draft.editorVersion++; };
  function reset() { Object.assign(draft, { id:null,title:'',folder:'',dirty:false }); setEditor(''); notify(); }
  function open(id, force=false) {
    if (draft.dirty && !force) { confirm('تغییرات ذخیره نشده است. یادداشت دیگری باز شود؟', () => open(id,true), {kind:'discard'}); return; }
    const note = (getState().notes || []).find(n => n.id === id); if (!note) return;
    Object.assign(draft, {id, title:note.title || '',folder:note.folder || '',dirty:false}); setEditor(safeNoteHTML(note.content)); notify();
  }
  function newNote(force=false) {
    if (draft.dirty && !force) { confirm('تغییرات ذخیره نشده است. یادداشت جدید باز شود؟', () => newNote(true), {kind:'discard'}); return; }
    reset(); setTimeout(() => getElement('noteTitle')?.focus(),0);
  }
  function save() {
    const title=draft.title.trim(), content=safeNoteHTML(getElement('noteEditor')?.innerHTML || ''), folder=draft.folder.trim();
    if (!title) { toast('برای یادداشت عنوان بنویس'); return; }
    const id=draft.id || 'n_'+Date.now()+Math.random().toString(36).slice(2,6);
    if (!commit(() => { const state=getState(); state.notes ||= []; let n=state.notes.find(x=>x.id===id); if(!n){n={id};state.notes.unshift(n);} Object.assign(n,{title,content,folder,updatedAt:Date.now()}); })) return;
    draft.id=id;draft.dirty=false;setEditor(content);notify();feedback('save');toast('یادداشت ذخیره شد');
  }
  function remove(force=false) {
    if(!draft.id){toast('یادداشتی انتخاب نشده');return;}
    if(!force){confirm(draft.dirty?'تغییرات ذخیره‌نشده کنار گذاشته می‌شوند و یادداشت به سطل زباله می‌رود. ادامه می‌دهی؟':'یادداشت به سطل زباله منتقل شود؟',()=>remove(true),{kind:'delete'});return;}
    const tid=trashRecord('note',draft.id);if(!tid)return;reset();refreshApp();feedback('remove');toast('یادداشت به سطل زباله منتقل شد','بازگردانی',()=>restoreTrash(tid),6000);
  }
  function pin(){ const n=(getState().notes||[]).find(n=>n.id===draft.id);if(!n){toast('ابتدا یادداشت را ذخیره کن');return;}if(commit(()=>{n.pinned=!n.pinned;}))notify(); }
  function closeFolder(force=false){ if(!draft.folderOpen)return true;if(!force&&draft.folderName.trim()){confirm('نام پوشه ذخیره نشده است. از فرم خارج می‌شوی؟',()=>closeFolder(true),{kind:'discard'});return false;}edit({folderOpen:false,folderName:''});return true; }
  function createFolder(event){event.preventDefault();const name=draft.folderName.trim();if(!name){toast('نام پوشه را بنویس');return;}let found=names().find(n=>n.toLocaleLowerCase('fa')===name.toLocaleLowerCase('fa'));if(!found){if(!commit(()=>{getState().noteFolders ||= [];getState().noteFolders.push(name);}))return;found=name;feedback('save');}edit({folder:found,folderOpen:false,folderName:''},true);toast('پوشه آماده انتخاب است');}
  return {
    subscribe: fn => { listeners.add(fn);return () => listeners.delete(fn); }, getSnapshot: () => revision,
    draft, getState, names, refresh:notify, edit, open, newNote, save, remove, pin, reset,
    clearDirty:()=>{draft.dirty=false;}, closeFolder, createFolder,
    openFolder:()=>{edit({folderOpen:true,folderName:''});setTimeout(()=>getElement('newFolderName')?.focus(),50);},
  };
}

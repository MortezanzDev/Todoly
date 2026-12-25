import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';

export function NoteToolbar({ onChecklist, onFormat }) {
  const commands = [
    ['bold','پررنگ',<b>B</b>], ['italic','کج',<i>I</i>], ['underline','زیرخط',<u>U</u>],
    ['insertUnorderedList','لیست گلوله‌ای','• لیست'], ['insertOrderedList','لیست شماره‌ای','۱. لیست'],
    ['removeFormat','حذف قالب‌بندی','پاک‌کردن قالب']
  ];
  return <>
    <button className="btn btn-ghost" type="button" onMouseDown={e=>e.preventDefault()} onClick={onChecklist}>☑ چک‌لیست</button>
    {commands.map(([command, label, content]) => <button key={command} className="btn btn-ghost" type="button" title={label} aria-label={label} onMouseDown={e=>e.preventDefault()} onClick={()=>onFormat(command)}>{content}</button>)}
  </>;
}
export function mountNoteToolbar(container, actions) {
  if (!container) throw new Error('Note toolbar container not found');
  const root = createRoot(container);
  flushSync(() => root.render(<NoteToolbar {...actions} />));
  return root;
}

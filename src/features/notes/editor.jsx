import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { safeNoteHTML } from './sanitize.js';

// Convert the saved, sanitized checkbox format into Tiptap task nodes. The
// stored format remains unchanged, so existing notes and backups stay readable.
export function prepareNoteHTML(html) {
  const template = document.createElement('template');
  template.innerHTML = safeNoteHTML(html);
  const root = template.content;
  function taskItem(item, checkbox) {
    const checked = checkbox.hasAttribute('checked');
    checkbox.remove();
    const li = document.createElement('li');
    li.dataset.type = 'taskItem';
    li.dataset.checked = String(checked);
    let paragraph = null;
    for (const child of [...item.childNodes]) {
      const block = child.nodeType === Node.ELEMENT_NODE && /^(P|DIV|UL|OL|BLOCKQUOTE|PRE|H[1-6])$/.test(child.tagName);
      if (block) { paragraph = null; li.append(child); }
      else {
        if (!paragraph) { paragraph = document.createElement('p'); li.append(paragraph); }
        paragraph.append(child);
      }
    }
    if (!li.children.length) li.append(document.createElement('p'));
    return li;
  }
  // Preserve the order of mixed normal and checkbox list items.
  for (const list of [...root.querySelectorAll('ul, ol')].reverse()) {
    if (!list.isConnected && !root.contains(list)) continue;
    const items = [...list.children];
    const boxes = items.map(item => item.matches('li') ? item.querySelector(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]') : null);
    if (!boxes.some(Boolean)) continue;
    const replacement = document.createDocumentFragment();
    let group = null, kind = null;
    items.forEach((item, index) => {
      const nextKind = boxes[index] ? 'task' : 'normal';
      if (kind !== nextKind) {
        kind = nextKind;
        group = document.createElement(kind === 'task' ? 'ul' : list.tagName);
        if (kind === 'task') group.dataset.type = 'taskList';
        replacement.append(group);
      }
      group.append(boxes[index] ? taskItem(item, boxes[index]) : item);
    });
    list.replaceWith(replacement);
  }
  // Legacy standalone checkboxes were stored inside paragraphs.
  for (const checkbox of [...root.querySelectorAll('input[type="checkbox"]')]) {
    let block = checkbox.closest('p, div, h1, h2, h3, h4, h5, h6');
    if (!block || !root.contains(block)) {
      block = document.createElement('p');
      checkbox.before(block);
      block.append(checkbox);
      while (block.nextSibling && (block.nextSibling.nodeType === Node.TEXT_NODE || (block.nextSibling.nodeType === Node.ELEMENT_NODE && /^(B|STRONG|I|EM|U|S|STRIKE|A|BR|CODE)$/.test(block.nextSibling.tagName)))) block.append(block.nextSibling);
    }
    const list = document.createElement('ul'); list.dataset.type = 'taskList';
    list.append(taskItem(block, checkbox)); block.replaceWith(list);
  }
  return template.innerHTML;
}

export const NoteEditor = forwardRef(function NoteEditor({ html, version, onChange }, ref) {
  const container = useRef(null);
  const editor = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useImperativeHandle(ref, () => ({
    format(name) {
      const chain = editor.current?.chain().focus();
      if (!chain) return;
      const action = {
        bold: () => chain.toggleBold(), italic: () => chain.toggleItalic(), underline: () => chain.toggleUnderline(),
        insertUnorderedList: () => chain.toggleBulletList(), insertOrderedList: () => chain.toggleOrderedList(),
        removeFormat: () => chain.unsetAllMarks().clearNodes(),
      }[name];
      action?.().run();
    },
    checklist() { editor.current?.chain().focus().toggleTaskList().run(); },
  }), []);
  useLayoutEffect(() => {
    const instance = new Editor({
      element: container.current,
      extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true })],
      content: prepareNoteHTML(html),
      editorProps: {
        attributes: { id: 'noteEditor', class: 'note-editor', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'متن یادداشت' },
        transformPastedHTML: prepareNoteHTML,
      },
      onUpdate: ({ editor: updated }) => onChangeRef.current(safeNoteHTML(updated.getHTML())),
    });
    editor.current = instance;
    return () => { instance.destroy(); editor.current = null; };
  }, []);
  useLayoutEffect(() => {
    editor.current?.commands.setContent(prepareNoteHTML(html), { emitUpdate: false });
  }, [version]);
  return <div ref={container} />;
});

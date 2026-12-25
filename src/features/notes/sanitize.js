export function safeNoteHTML(html) {
    const template=document.createElement('template');template.innerHTML=String(html||'');
    // Tiptap serializes task state on the list item, sometimes without an input.
    // Recreate the old editor's checkbox before removing editor-specific attributes.
    template.content.querySelectorAll('li[data-type="taskItem"]').forEach(item=>{
      let box=item.querySelector(':scope > label > input[type="checkbox"], :scope > input[type="checkbox"]');
      if(!box){box=document.createElement('input');box.type='checkbox';item.prepend(box);}
      box.toggleAttribute('checked',item.getAttribute('data-checked')==='true');
    });
    const allowed=new Set(['B','STRONG','I','EM','U','S','STRIKE','P','DIV','BR','UL','OL','LI','BLOCKQUOTE','H1','H2','H3','H4','H5','H6','PRE','CODE','HR','A']);
    function clean(node) {
      for(const child of Array.from(node.childNodes)) {
        if(child.nodeType===Node.TEXT_NODE) continue;
        if(child.nodeType!==Node.ELEMENT_NODE) { child.remove(); continue; }
        if(['SCRIPT','STYLE','IFRAME','OBJECT','IMG','SVG','VIDEO','AUDIO'].includes(child.tagName)) {child.remove();continue;}
        if(child.tagName==='INPUT') { if((child.getAttribute('type')||'').toLowerCase()!=='checkbox'){child.remove();continue;} const checked=child.hasAttribute('checked'); Array.from(child.attributes).forEach(a=>child.removeAttribute(a.name));child.setAttribute('type','checkbox');child.setAttribute('contenteditable','false');child.setAttribute('class','goal-check note-check');if(checked)child.setAttribute('checked','');continue; }
        clean(child);
        if(!allowed.has(child.tagName)) { child.replaceWith(...child.childNodes);continue; }
        const href=child.tagName==='A'?child.getAttribute('href'):null;
        Array.from(child.attributes).forEach(a=>child.removeAttribute(a.name));
        if(child.tagName==='A' && href && /^(https?:|mailto:)/i.test(href)) {child.setAttribute('href',href);child.setAttribute('rel','noopener noreferrer');child.setAttribute('target','_blank');}
      }
    }
    clean(template.content);return template.innerHTML;
  }

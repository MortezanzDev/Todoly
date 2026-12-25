// Convert native title hints (including dynamically rendered ones) into one
// accessible, viewport-aware tooltip. Event delegation covers all routes.
export function setupTooltips() {
  const tip = document.createElement('div');
  tip.id = 'todoly-tooltip';
  tip.className = 'todoly-tooltip';
  tip.setAttribute('role', 'tooltip');
  document.body.append(tip);
  let active = null;
  let priorDescription = null;
  let timer = null;
  let lastPointerWasTouch = false;

  function convert(node) {
    if (!(node instanceof Element)) return;
    if (node.hasAttribute('title')) {
      const text = node.getAttribute('title');
      node.removeAttribute('title');
      if (text) node.dataset.tooltip = text; else delete node.dataset.tooltip;
      if (text && node.matches('button, a') && !node.hasAttribute('aria-label') && !node.hasAttribute('aria-labelledby') && !node.textContent.trim()) node.setAttribute('aria-label', text);
    }
  }
  function scan(node) {
    if (!(node instanceof Element)) return;
    convert(node);
    node.querySelectorAll('[title]').forEach(convert);
  }
  function hide() {
    clearTimeout(timer); timer = null;
    tip.classList.remove('is-visible');
    if (active) {
      if (priorDescription === null) active.removeAttribute('aria-describedby');
      else active.setAttribute('aria-describedby', priorDescription);
    }
    active = null; priorDescription = null;
  }
  function show(target, delayed) {
    hide();
    const text = target?.dataset.tooltip;
    if (!text) return;
    active = target;
    priorDescription = target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby', [priorDescription, tip.id].filter(Boolean).join(' '));
    tip.textContent = text;
    function position() {
      if (!active || !active.isConnected) { hide(); return; }
      const box = active.getBoundingClientRect();
      const tipBox = tip.getBoundingClientRect();
      const padding = 8, gap = 8;
      const left = Math.max(padding, Math.min(innerWidth - tipBox.width - padding, box.left + box.width/2 - tipBox.width/2));
      const top = box.top - tipBox.height - gap >= padding ? box.top - tipBox.height - gap : Math.min(innerHeight - tipBox.height - padding, box.bottom + gap);
      tip.style.left = `${left}px`; tip.style.top = `${Math.max(padding, top)}px`;
      tip.classList.add('is-visible');
    }
    if (delayed) timer = setTimeout(position, 250); else position();
  }
  scan(document.body);
  const observer = new MutationObserver(records => records.forEach(record => {
    if (record.type === 'attributes') convert(record.target);
    else record.addedNodes.forEach(scan);
  }));
  observer.observe(document.body, { subtree:true, childList:true, attributes:true, attributeFilter:['title'] });
  document.addEventListener('pointerdown', event => { lastPointerWasTouch = event.pointerType === 'touch'; if(lastPointerWasTouch) hide(); }, true);
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const target = event.target.closest?.('[data-tooltip], [title]');
    if (!target || target === active) return;
    // Keyboard focus takes precedence over incidental pointer movement on resize.
    if (active && active === document.activeElement) return;
    convert(target); show(target, true);
  });
  document.addEventListener('pointerout', event => {
    if (active && active !== document.activeElement && (event.target === active || active.contains(event.target)) && !active.contains(event.relatedTarget)) hide();
  });
  document.addEventListener('focusin', event => {
    if (lastPointerWasTouch) return;
    const target = event.target.closest?.('[data-tooltip], [title]');
    if (target) { convert(target); show(target, false); }
  });
  document.addEventListener('focusout', event => { if (active === event.target) hide(); });
  document.addEventListener('keydown', event => { if(event.key === 'Escape') hide(); else if(event.key === 'Tab') lastPointerWasTouch = false; });
  function refreshFocusedTooltip() {
    if (active && active === document.activeElement) {
      const box = active.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth) { show(active, false); return; }
    }
    hide();
  }
  document.addEventListener('scroll', refreshFocusedTooltip, true);
  window.addEventListener('resize', refreshFocusedTooltip);
  window.addEventListener('todoly:viewchange', hide);
  return () => { observer.disconnect(); hide(); tip.remove(); };
}

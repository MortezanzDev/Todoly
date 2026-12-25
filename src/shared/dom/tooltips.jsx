import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

// One React-rendered tooltip serves controls across all application views.
function Tooltip() {
  const tip = useRef(null);
  const active = useRef(null);
  const priorDescription = useRef(null);
  const timer = useRef(null);
  const touch = useRef(false);
  const [display, setDisplay] = useState({ text: '', visible: false, left: 0, top: 0, sequence: 0 });

  useLayoutEffect(() => {
    if (!display.visible || !active.current || !tip.current) return;
    const box = active.current.getBoundingClientRect();
    const size = tip.current.getBoundingClientRect();
    const padding = 8, gap = 8;
    const left = Math.max(padding, Math.min(window.innerWidth - size.width - padding, box.left + box.width / 2 - size.width / 2));
    const top = box.top - size.height - gap >= padding ? box.top - size.height - gap : Math.min(window.innerHeight - size.height - padding, box.bottom + gap);
    if (left !== display.left || top !== display.top) setDisplay(value => ({ ...value, left, top: Math.max(padding, top) }));
  }, [display.visible, display.text, display.sequence]);

  useEffect(() => {
    function convert(node) {
      if (!(node instanceof Element) || !node.hasAttribute('title')) return;
      const text = node.getAttribute('title');
      node.removeAttribute('title');
      if (text) node.dataset.tooltip = text; else delete node.dataset.tooltip;
      if (text && node.matches('button, a') && !node.hasAttribute('aria-label') && !node.hasAttribute('aria-labelledby') && !node.textContent.trim()) node.setAttribute('aria-label', text);
    }
    function scan(node) { if (node instanceof Element) { convert(node); node.querySelectorAll('[title]').forEach(convert); } }
    function hide() {
      clearTimeout(timer.current); timer.current = null;
      if (active.current) {
        if (priorDescription.current === null) active.current.removeAttribute('aria-describedby');
        else active.current.setAttribute('aria-describedby', priorDescription.current);
      }
      active.current = null; priorDescription.current = null;
      setDisplay(value => ({ ...value, visible: false }));
    }
    function show(target, delayed) {
      hide();
      const text = target?.dataset.tooltip;
      if (!text) return;
      active.current = target;
      priorDescription.current = target.getAttribute('aria-describedby');
      target.setAttribute('aria-describedby', [priorDescription.current, 'todoly-tooltip'].filter(Boolean).join(' '));
      const reveal = () => {
        if (!active.current?.isConnected) { hide(); return; }
        setDisplay(value => ({ ...value, text, visible: true, sequence: value.sequence + 1 }));
      };
      if (delayed) timer.current = setTimeout(reveal, 250); else reveal();
    }
    const onDown = e => { touch.current = e.pointerType === 'touch'; if (touch.current) hide(); };
    const onOver = e => {
      if (e.pointerType === 'touch') return;
      const target = e.target.closest?.('[data-tooltip], [title]');
      if (!target || target === active.current || (active.current && active.current === document.activeElement)) return;
      convert(target); show(target, true);
    };
    const onOut = e => { const a = active.current; if (a && a !== document.activeElement && (e.target === a || a.contains(e.target)) && !a.contains(e.relatedTarget)) hide(); };
    const onFocus = e => { if (!touch.current) { const target = e.target.closest?.('[data-tooltip], [title]'); if (target) { convert(target); show(target, false); } } };
    const onBlur = e => { if (active.current === e.target) hide(); };
    const onKey = e => { if (e.key === 'Escape') hide(); else if (e.key === 'Tab') touch.current = false; };
    const refresh = () => {
      const a = active.current;
      if (a && a === document.activeElement) {
        const box = a.getBoundingClientRect();
        if (box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth) { show(a, false); return; }
      }
      hide();
    };
    scan(document.body);
    const observer = new MutationObserver(records => records.forEach(record => {
      if (record.type === 'attributes') convert(record.target); else record.addedNodes.forEach(scan);
    }));
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', refresh, true);
    window.addEventListener('resize', refresh);
    window.addEventListener('hashchange', hide);
    return () => {
      observer.disconnect(); hide();
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', refresh, true);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('hashchange', hide);
    };
  }, []);
  return <div ref={tip} id="todoly-tooltip" className={'todoly-tooltip' + (display.visible ? ' is-visible' : '')} role="tooltip" style={{ left: display.left, top: display.top }}>{display.text}</div>;
}
export function mountTooltips() {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  root.render(<Tooltip />);
  return () => { root.unmount(); container.remove(); };
}

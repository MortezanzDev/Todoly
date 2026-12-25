import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { icon } from '../icons/index.js';

export function Select({ id, label, value, options, onChange }) {
  const [open, setOpen] = useState(false),
    [style, setStyle] = useState({}),
    ref = useRef(null),
    list = useRef(null);
  function close(focus = false) {
    setOpen(false);
    if (focus) ref.current?.focus();
  }
  function position() {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const below = innerHeight - r.bottom - 12,
      above = r.top - 12,
      down = below >= Math.min(220, above);
    setStyle({
      left: Math.max(8, Math.min(innerWidth - r.width - 8, r.left)),
      width: Math.min(r.width, innerWidth - 16),
      maxHeight: Math.max(90, Math.min(240, (down ? below : above) - 6)),
      top: down ? r.bottom + 6 : 'auto',
      bottom: down ? 'auto' : innerHeight - r.top + 6,
    });
  }
  function show() {
    position();
    setOpen(true);
  }
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!ref.current?.contains(e.target) && !list.current?.contains(e.target)) close();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    };
    const move = () => position();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', move);
    document.addEventListener('scroll', move, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', move);
      document.removeEventListener('scroll', move, true);
    };
  }, [open]);
  return (
    <div className="td-select">
      <select
        id={id}
        data-react-select="true"
        hidden
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <button
        id={id + '-button'}
        ref={ref}
        type="button"
        className="pomo-picker-button td-select-button"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls="tdSelectList"
        aria-haspopup="listbox"
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show();
            setTimeout(() => list.current?.querySelector('[aria-selected=true]')?.focus(), 0);
          }
        }}
      >
        <span>{options.find(([v]) => v === value)?.[1]}</span>
        <span dangerouslySetInnerHTML={{ __html: icon('arrow-down-02') }} />
      </button>
      {open &&
        createPortal(
          <div
            ref={list}
            className="pomo-picker-list td-select-list"
            id="tdSelectList"
            role="listbox"
            aria-label={label}
            style={style}
          >
            {options.map(([v, t], i) => (
              <button
                type="button"
                className="pomo-option"
                key={v}
                role="option"
                aria-selected={v === value}
                onClick={() => {
                  onChange(v);
                  close(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Tab') {
                    close();
                    return;
                  }
                  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
                    e.preventDefault();
                    const buttons = [...list.current.querySelectorAll('[role=option]')];
                    buttons[
                      e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? buttons.length - 1
                          : (i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
                    ]?.focus();
                  }
                }}
              >
                <span>{t}</span>
                {v === value && (
                  <span className="pomo-option-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
const names = [
  'dashboard',
  'tasks',
  'calendar',
  'routines',
  'pomodoro',
  'activity',
  'goals',
  'notes',
  'trash',
  'settings',
];
function Outlet({ controller }) {
  const active = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  return (
    <>
      {names.map((name) => (
        <section
          key={name}
          className={'view' + (name === active ? ' active' : '')}
          id={'view-' + name}
          aria-hidden={name !== active}
        >
          <div id={name + '-react-root'} />
        </section>
      ))}
    </>
  );
}
export function createPageManager(outlet) {
  let current = 'dashboard';
  const listeners = new Set();
  const controller = {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => current,
  };
  const root = createRoot(outlet);
  flushSync(() => root.render(<Outlet controller={controller} />));
  return {
    getElement: (id) => document.getElementById(id),
    current: () => current,
    subscribe: controller.subscribe,
    isActive: (name) => current === name,
    activate(name) {
      if (!names.includes(name)) return false;
      flushSync(() => {
        current = name;
        listeners.forEach((fn) => fn());
      });
      return true;
    },
  };
}

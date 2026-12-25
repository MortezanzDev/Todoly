export const routes = {
  dashboard: { hash: '#/', title: 'خانه' },
  tasks: { hash: '#/tasks', title: 'تسک‌ها' },
  today: { hash: '#/today', title: 'امروز' },
  calendar: { hash: '#/calendar', title: 'تقویم' },
  routines: { hash: '#/routines', title: 'روتین‌ها' },
  pomodoro: { hash: '#/pomodoro', title: 'تمرکز' },
  activity: { hash: '#/activity', title: 'گزارش‌ها' },
  goals: { hash: '#/goals', title: 'هدف‌ها' },
  notes: { hash: '#/notes', title: 'یادداشت‌ها' },
  trash: { hash: '#/trash', title: 'سطل زباله' },
  settings: { hash: '#/settings', title: 'تنظیمات' },
};

export function startRouter() {
  let syncing = false;
  let current = 'dashboard';
  function renderRoute() {
    const view = Object.keys(routes).find(key => routes[key].hash === location.hash) || 'dashboard';
    syncing = true;
    const accepted = window.switchView(view);
    syncing = false;
    if (accepted === false) {
      history.replaceState(null, '', routes[current].hash);
      return;
    }
    current = view;
    document.title = `${routes[view].title} | Todoly`;
    if (location.hash !== routes[view].hash) history.replaceState(null, '', routes[view].hash);
  }
  window.addEventListener('hashchange', renderRoute);
  window.addEventListener('todoly:viewchange', ({ detail }) => {
    if (syncing || !routes[detail.view]) return;
    current = detail.view;
    const nextHash = routes[current].hash;
    if (location.hash !== nextHash) location.hash = nextHash;
    document.title = `${routes[current].title} | Todoly`;
  });
  renderRoute();
}

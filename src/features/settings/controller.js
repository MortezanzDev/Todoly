export function createSettingsController({ getState, persist, toast, feedback }) {
  let current = { name: '', handle: '', goal: '5', duration: '2300', frequency: 'off' },
    initial = '';
  const listeners = new Set(),
    update = (patch) => {
      current = { ...current, ...patch };
      listeners.forEach((fn) => fn());
    };
  const serial = () => JSON.stringify(current);
  function sync() {
    const s = getState().settings;
    update({
      name: s.userName || 'کاربر',
      handle: s.userHandle || '@user',
      goal: String(s.dailyGoal || 5),
      duration: String(s.toastDuration || 2300),
      frequency: s.backupFrequency || 'off',
    });
    initial = serial();
  }
  function dirty() {
    return serial() !== initial;
  }
  function save() {
    const data = getState(),
      previous = { ...data.settings };
    let handle = current.handle.trim() || '@user';
    if (!handle.startsWith('@')) handle = '@' + handle;
    Object.assign(data.settings, {
      userName: current.name.trim() || 'کاربر',
      userHandle: handle,
      dailyGoal: Math.max(1, Math.min(50, parseInt(current.goal, 10) || 5)),
      toastDuration: Number(current.duration) || 2300,
    });
    if (current.frequency !== data.settings.backupFrequency) data.settings.backupReminderFrom = Date.now();
    data.settings.backupFrequency = current.frequency;
    if (!persist(true)) {
      data.settings = previous;
      return;
    }
    sync();
    feedback('save');
    toast('تنظیمات ذخیره شد');
  }
  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    snapshot: () => current,
    update,
    sync,
    dirty,
    save,
  };
}

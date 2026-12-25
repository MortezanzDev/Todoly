export function createProfile({ getElement, getState, persist, syncSettingsInputs, renderDashboard, showToast }) {
  // ---------- Profile ----------
  function openProfileModal() {
    getElement('profName').value = getState().settings.userName || 'کاربر';
    getElement('profHandle').value = getState().settings.userHandle || '@user';
    getElement('profGoal').value = getState().settings.dailyGoal || 5;
    getElement('profileModal').classList.add('open');
    setTimeout(() => getElement('profName').focus(), 60);
  }
  function closeProfileModal() { getElement('profileModal').classList.remove('open'); }
  function saveProfileModal(e) {
    e.preventDefault();
    const name = getElement('profName').value.trim() || 'کاربر';
    let handle = getElement('profHandle').value.trim() || '@user';
    if (!handle.startsWith('@')) handle = '@' + handle;
    const goal = Math.max(1, parseInt(getElement('profGoal').value, 10) || 5);
    getState().settings.userName = name;
    getState().settings.userHandle = handle;
    getState().settings.dailyGoal = goal;
    persist(true);
    syncSettingsInputs();
    closeProfileModal();
    renderDashboard();
    showToast('پروفایل به‌روزرسانی شد');
  }


  return { openProfileModal, closeProfileModal, saveProfileModal };
}

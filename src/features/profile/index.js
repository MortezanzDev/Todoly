export function createProfile({ getElement, getState, persist, syncSettingsInputs, renderDashboard, showToast, playFeedback, requestConfirmation }) {
  // ---------- Profile ----------
  let original = null;
  const snapshot = () => JSON.stringify(['profName','profHandle','profGoal'].map(id => getElement(id).value));
  function openProfileModal() {
    getElement('profName').value = getState().settings.userName || 'کاربر';
    getElement('profHandle').value = getState().settings.userHandle || '@user';
    getElement('profGoal').value = getState().settings.dailyGoal || 5;
    original = snapshot();
    getElement('profileModal').classList.add('open');
    setTimeout(() => getElement('profName').focus(), 60);
  }
  function profileDraftDirty() { return getElement('profileModal').classList.contains('open') && snapshot()!==original; }
  function closeProfileModal(force=false) { const modal=getElement('profileModal'); if(!modal.classList.contains('open'))return true; if(!force && snapshot()!==original){requestConfirmation('تغییرات پروفایل ذخیره نشده است. از فرم خارج می‌شوی؟',()=>closeProfileModal(true),{kind:'discard'});return false;} modal.classList.remove('open'); original=null; return true; }
  function saveProfileModal(e) {
    e.preventDefault();
    const name = getElement('profName').value.trim() || 'کاربر';
    let handle = getElement('profHandle').value.trim() || '@user';
    if (!handle.startsWith('@')) handle = '@' + handle;
    const goal = Math.max(1, parseInt(getElement('profGoal').value, 10) || 5);
    const previous = { ...getState().settings };
    getState().settings.userName = name;
    getState().settings.userHandle = handle;
    getState().settings.dailyGoal = goal;
    if (!persist(true)) { Object.assign(getState().settings,previous); return; }
    syncSettingsInputs();
    closeProfileModal(true);
    renderDashboard();
    playFeedback('save');
    showToast('پروفایل ذخیره شد');
  }


  return { openProfileModal, closeProfileModal, saveProfileModal, profileDraftDirty };
}

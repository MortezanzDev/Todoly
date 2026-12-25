import { renderIcons } from './shared/icons/index.js';
import './styles/base/foundation.css';
import './styles/layout/sidebar.css';
import './styles/layout/main.css';
import './styles/components/dashboard-and-tasks.css';
import './styles/components/overlays.css';
import './styles/layout/responsive-and-theme.css';
import './styles/legacy/refinements.css';
import appShell from './components/app-shell.html?raw';
import taskModal from './components/task-modal.html?raw';
import goalStepModal from './components/goal-step-modal.html?raw';
import profileModal from './components/profile-modal.html?raw';
import searchModal from './components/search-modal.html?raw';
import jalaliPicker from './components/jalali-picker.html?raw';
import activityTooltip from './components/activity-tooltip.html?raw';
import toast from './components/toast.html?raw';
import dashboardPage from './pages/dashboard.html?raw';
import tasksPage from './pages/tasks.html?raw';
import calendarPage from './pages/calendar.html?raw';
import routinesPage from './pages/routines.html?raw';
import pomodoroPage from './pages/pomodoro.html?raw';
import activityPage from './pages/activity.html?raw';
import goalsPage from './pages/goals.html?raw';
import notesPage from './pages/notes.html?raw';
import trashPage from './pages/trash.html?raw';
import settingsPage from './pages/settings.html?raw';
import { initializeTodoly } from './features/todoly/app.js';
import { mountSettingsPanel } from './features/settings/settings-panel.jsx';
import { mountNoteToolbar } from './features/notes/toolbar.jsx';
import { setupTooltips } from './shared/dom/tooltips.js';
import { prepareOnboarding, mountOnboarding } from './features/onboarding/index.jsx';
import './styles/components/onboarding-tooltip.css';
import { createPageManager } from './features/navigation/page-manager.js';
import { startRouter } from './features/navigation/routes.js';

const showOnboarding = prepareOnboarding(localStorage);
const pages=[dashboardPage,tasksPage,calendarPage,routinesPage,pomodoroPage,activityPage,goalsPage,notesPage,trashPage,settingsPage];
const shell = appShell.replace('<!-- PAGE_OUTLET -->', pages.join('\n'));
const overlays = [taskModal, goalStepModal, profileModal, searchModal, jalaliPicker, activityTooltip, toast];
document.body.innerHTML = renderIcons([shell, ...overlays].join('\n'));
// Settings components are mounted once while the legacy state controller remains authoritative.
mountSettingsPanel(document.getElementById('settings-react-root'), {
  onSave: () => window.saveSettings(),
  onExport: () => window.exportJSON(),
  onImport: event => window.importJSON(event),
  onReset: () => window.resetAll(),
  onRandom: () => window.pickRandomTheme(),
  onResetTheme: () => window.resetThemeToOrange(),
  onAppearance: mode => window.setAppearance(mode),
  onSound: enabled => window.setSoundEnabled(enabled)
});
mountNoteToolbar(document.getElementById('note-toolbar-root'), {
  onChecklist: () => window.insertNoteChecklist(),
  onFormat: command => window.noteFormat(command)
});
const pageManager = createPageManager(document.getElementById('pageOutlet'));
const app = initializeTodoly({ pages: pageManager });
startRouter();
setupTooltips();
if (showOnboarding) mountOnboarding({ onSave: app.applyOnboardingPreferences });

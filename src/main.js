import { renderIcons } from './shared/icons/index.js';
import './styles/base/foundation.css';
import './styles/layout/sidebar.css';
import './styles/layout/main.css';
import './styles/components/dashboard-and-tasks.css';
import './styles/components/overlays.css';
import './styles/layout/responsive-and-theme.css';
import './styles/legacy/refinements.css';
import {createShellController, mountShell} from './features/shell/shell.jsx';
import taskModal from './components/task-modal.html?raw';
import { mountToast } from './features/notifications/toast.jsx';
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
import { setupTooltips } from './shared/dom/tooltips.js';
import { prepareOnboarding, mountOnboarding } from './features/onboarding/index.jsx';
import './styles/components/onboarding-tooltip.css';
import { createPageManager } from './features/navigation/page-manager.js';
import { startRouter } from './features/navigation/routes.js';

const showOnboarding = prepareOnboarding(localStorage);
const pages=[dashboardPage,tasksPage,calendarPage,routinesPage,pomodoroPage,activityPage,goalsPage,notesPage,trashPage,settingsPage];
const overlays = [taskModal];
document.body.innerHTML = '<div id="shell-react-root"></div>' + renderIcons(overlays.join('\n')) + '<div id="toast-react-root"></div><div id="search-react-root"></div><div id="profile-react-root"></div><div id="goal-step-react-root"></div><div id="date-picker-react-root"></div>';
const shell = createShellController(localStorage);
mountShell(document.getElementById('shell-react-root'),shell);
document.getElementById('pageOutlet').innerHTML=renderIcons(pages.join('\n'));
mountToast(document.getElementById('toast-react-root'));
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
const pageManager = createPageManager(document.getElementById('pageOutlet'));
const app = initializeTodoly({ pages: pageManager, shell });
startRouter();
setupTooltips();
if (showOnboarding) mountOnboarding({ onSave: app.applyOnboardingPreferences });

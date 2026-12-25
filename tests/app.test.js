import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5197/';
async function waitForServer(child) {
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error('Vite preview exited before startup');
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Vite preview did not start');
}

test('production build: routes, data, icons, search, mobile navigation and unsaved notes', { timeout: 60000 }, async () => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5197', '--strictPort'], { stdio: 'ignore' });
  let browser;
  try {
    await waitForServer(server);
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
    const errors = [];
    await page.addInitScript(() => sessionStorage.setItem('todoly-privacy', '1'));
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view-dashboard.active');
    assert.ok(await page.locator('svg[data-icon="home"]').count());
    assert.equal(await page.locator('#pageOutlet .view').count(), 1);
    for (const route of ['tasks','today','calendar','routines','pomodoro','activity','goals','notes','trash','settings','dashboard']) {
      await page.locator(`.nav-btn[data-view="${route}"]`).click();
      assert.equal(await page.locator('#pageOutlet .view').count(), 1);
      assert.equal(await page.locator('.view.active').getAttribute('id'), `view-${route}`);
    }
    assert.equal(await page.locator('#privacyToggle, #quickAdd').count(), 0);
    assert.equal(await page.locator('body').evaluate(el => el.classList.contains('privacy-on')), false);
    assert.equal(await page.locator('.mobile-bottom-nav').isVisible(), false);
    await page.locator('.nav-btn[data-view="tasks"]').click();
    await page.locator('#view-tasks button[onclick="openTaskModal()"]').click();
    const selectButton = page.locator('#taskCat').locator('..').locator('button');
    assert.equal(await selectButton.locator('svg').getAttribute('data-icon'), 'arrow-down-02');
    await selectButton.click();
    assert.equal(await selectButton.getAttribute('aria-expanded'), 'true');
    await selectButton.click();
    const repeatButton = page.locator('#taskRepeat').locator('..').locator('button');
    for (const [option, customVisible, intervalVisible] of [
      ['روزهای خاص هفته', true, false],
      ['هر N روز یک‌بار', false, true],
      ['بدون تکرار (یک‌بار)', false, false],
    ]) {
      await repeatButton.click();
      await page.locator('#tdSelectList [role="option"]').filter({ hasText: option }).click();
      assert.equal(await page.locator('#customDaysField').isVisible(), customVisible);
      assert.equal(await page.locator('#intervalField').isVisible(), intervalVisible);
    }
    await page.locator('.jalali-trigger').first().click();
    const previous = page.locator('#jalaliPopover button[aria-label="ماه قبل"]');
    const next = page.locator('#jalaliPopover button[aria-label="ماه بعد"]');
    assert.equal(await previous.locator('svg').getAttribute('data-icon'), 'arrow-right-02');
    assert.equal(await next.locator('svg').getAttribute('data-icon'), 'arrow-left-02');
    assert.ok((await previous.boundingBox()).x > (await next.boundingBox()).x);
    const initialMonth = await page.locator('#jalaliMonthTitle').innerText();
    await previous.click();
    assert.notEqual(await page.locator('#jalaliMonthTitle').innerText(), initialMonth);
    await next.click();
    assert.equal(await page.locator('#jalaliMonthTitle').innerText(), initialMonth);
    await page.evaluate(() => window.closeJalaliPicker());
    await page.locator('#taskTitle').fill('Build test task');
    await page.locator('#taskModal form').evaluate(form => form.requestSubmit());
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.length === 1);
    await page.locator('.nav-btn[data-view="tasks"]').click();
    assert.match(await page.locator('#fullTaskList').innerText(), /Build test task/);
    await page.locator('#searchInput').click();
    assert.equal(await page.locator('#searchModal button[aria-label="بستن جستجو"] svg').getAttribute('data-icon'), 'add');
    await page.locator('#advSearchInput').fill('Build test');
    assert.match(await page.locator('#advSearchResults').innerText(), /Build test task/);
    await page.evaluate(() => window.closeSearchModal());
    await page.locator('.nav-btn[data-view="pomodoro"]').click();
    const picker = page.locator('#pomoPickerButton');
    assert.equal(await picker.locator('svg').getAttribute('data-icon'), 'arrow-down-02');
    await picker.click();
    assert.equal(await picker.getAttribute('aria-expanded'), 'true');
    assert.equal(await picker.locator('svg').evaluate(el => getComputedStyle(el).transform), 'matrix(-1, 0, 0, -1, 0, 0)');
    await picker.click();
    await page.locator('.nav-btn[data-view="goals"]').click();
    await page.locator('#goalTitle').fill('Test goal');
    await page.locator('button[onclick="addGoal()"]').click();
    assert.match(await page.locator('#goalsList').innerText(), /Test goal/);
    await page.locator('.nav-btn[data-view="routines"]').click();
    await page.locator('#routineName').fill('Test routine');
    await page.locator('#routineItemTitle').fill('Routine task');
    await page.locator('button[onclick="addRoutineItem()"]').click();
    await page.locator('button[onclick="saveRoutine()"]').click();
    assert.match(await page.locator('#routinesList').innerText(), /Test routine/);
    await page.locator('#routinesList button').first().click();
    assert.equal(await page.locator('.view.active').getAttribute('id'), 'view-today');
    assert.match(await page.locator('#todayTaskList').innerText(), /Routine task/);
    await page.locator('.nav-btn[data-view="settings"]').click();
    const darkBackground = await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor);
    await page.locator('[data-appearance-mode="light"]').click();
    assert.equal(await page.locator('html').getAttribute('data-appearance'), 'light');
    assert.notEqual(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), darkBackground);
    await page.locator('[data-appearance-mode="dark"]').click();
    assert.equal(await page.locator('html').getAttribute('data-appearance'), 'dark');
    await page.locator('#setName').fill('Test user');
    await page.locator('button[onclick="saveSettings()"]').click();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).settings.userName), 'Test user');
    await page.locator('.nav-btn[data-view="notes"]').click();
    await page.locator('#noteTitle').fill('Unsaved note');
    page.once('dialog', dialog => dialog.dismiss());
    await page.evaluate(() => { location.hash = '#/tasks'; });
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.view.active').getAttribute('id'), 'view-notes');
    assert.equal(new URL(page.url()).hash, '#/notes');
    await page.locator('#noteEditor').fill('Note content');
    await page.locator('button[onclick="saveNote()"]').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view-notes.active');
    assert.match(await page.locator('#notesList').innerText(), /Unsaved note/);
    await page.locator('.nav-btn[data-view="tasks"]').click();
    assert.match(await page.locator('#fullTaskList').innerText(), /Build test task/);
    assert.deepEqual(errors, []);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view-tasks.active');
    assert.equal(await page.locator('#pageOutlet .view').count(), 1);
    assert.equal(await page.locator('.mobile-bottom-nav').isVisible(), true);
    assert.equal(await page.locator('[data-mobile-view="tasks"]').getAttribute('aria-current'), 'page');
    await page.locator('[data-mobile-view="calendar"]').click();
    assert.equal(await page.locator('.view.active').getAttribute('id'), 'view-calendar');
    assert.equal(await page.locator('[data-mobile-view="calendar"]').getAttribute('aria-current'), 'page');
    assert.ok(await page.locator('#calGrid').evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.match(await page.locator('#mobileCalendarAgenda').innerText(), /Build test task/);
    await page.locator('#mobileCalendarAgenda button').first().click();
    assert.equal(await page.locator('#taskModal').isVisible(), true);
    await page.locator('#taskModal button[aria-label="بستن"]').click();
    await page.locator('#mobileQuickAdd').click();
    assert.equal(await page.locator('#taskModal').isVisible(), true);
    await page.locator('#taskModal button[aria-label="بستن"]').click();
    assert.equal(await page.locator('#taskModal').isVisible(), false);
    await page.setViewportSize({ width: 320, height: 700 });
    assert.equal(await page.locator('.mobile-bottom-nav').isVisible(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.kill('SIGTERM');
  }
});

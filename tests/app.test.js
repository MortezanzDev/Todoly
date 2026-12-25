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

test('production build: routes, data, icons, search, privacy and unsaved notes', { timeout: 60000 }, async () => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5197', '--strictPort'], { stdio: 'ignore' });
  let browser;
  try {
    await waitForServer(server);
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
    const errors = [];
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
    await page.locator('#quickAdd').click();
    await page.locator('#taskTitle').fill('Build test task');
    await page.locator('#taskModal form').evaluate(form => form.requestSubmit());
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.length === 1);
    await page.locator('.nav-btn[data-view="tasks"]').click();
    assert.match(await page.locator('#fullTaskList').innerText(), /Build test task/);
    await page.locator('#privacyToggle').click();
    assert.doesNotMatch(await page.locator('#fullTaskList').innerText(), /Build test task/);
    await page.locator('.nav-btn[data-view="dashboard"]').click();
    await page.locator('.nav-btn[data-view="tasks"]').click();
    assert.doesNotMatch(await page.locator('#fullTaskList').innerText(), /Build test task/);
    await page.locator('#privacyToggle').click();
    assert.match(await page.locator('#fullTaskList').innerText(), /Build test task/);
    await page.locator('#searchInput').click();
    await page.locator('#advSearchInput').fill('Build test');
    assert.match(await page.locator('#advSearchResults').innerText(), /Build test task/);
    await page.evaluate(() => window.closeSearchModal());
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
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.kill('SIGTERM');
  }
});

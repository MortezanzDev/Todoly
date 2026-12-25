import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base = 'http://127.0.0.1:5191/';
async function ready(server) {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('preview failed');
    try {
      if ((await fetch(base)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw Error('preview timed out');
}
test('React settings and task form keep drafts and roll back failed saves', { timeout: 90000 }, async () => {
  const server = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5191', '--strictPort'],
    { stdio: 'ignore' },
  );
  let browser;
  try {
    await ready(server);
    browser = await chromium.launch({
      headless: true,
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
      args: ['--no-sandbox'],
    });
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('todoly_onboarding_done_v1', '1'));
    await page.goto(base);
    await page.locator('.nav-btn[data-view=settings]').click();
    await page.locator('#backupFrequency').locator('..').locator('button').click();
    await page.locator('#tdSelectList [role=option]').filter({ hasText: 'هفتگی' }).click();
    await page.locator('.nav-btn[data-view=tasks]').click();
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.locator('#view-settings').isVisible(), true);
    await page.getByRole('button', { name: 'ذخیره تنظیمات' }).click();
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('taskbit_v3_clean')).settings.backupFrequency,
      ),
      'weekly',
    );
    await page.locator('.nav-btn[data-view=tasks]').click();
    await page.locator('#view-tasks').getByRole('button', { name: '+ تسک جدید' }).click();
    await page.locator('#taskTitle').fill('تست ذخیره امن');
    await page.locator('#taskRepeat').locator('..').locator('button').click();
    await page.locator('#tdSelectList [role=option]').filter({ hasText: 'هر روز' }).click();
    await page.locator('#taskModal .jalali-trigger').first().click();
    await page.locator('#jalaliPopover .jalali-quick button').nth(1).click();
    const expected = await page.evaluate(() => window.offsetISO(1));
    assert.equal(await page.locator('#taskDue').inputValue(), expected);
    await page.evaluate(() => {
      window.originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function () {
        throw Error('quota');
      };
    });
    await page.locator('#taskModal form').evaluate((f) => f.requestSubmit());
    assert.equal(await page.locator('#taskModal').isVisible(), true);
    assert.equal(await page.locator('#taskTitle').inputValue(), 'تست ذخیره امن');
    await page.evaluate(() => (Storage.prototype.setItem = window.originalSetItem));
    await page.locator('#taskModal form').evaluate((f) => f.requestSubmit());
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.length === 1);
    let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks[0]);
    assert.equal(saved.dueDate, expected);
    assert.equal(saved.recurrence, 'daily');
    await page.evaluate(() => {
      window.originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function () {
        throw Error('quota');
      };
    });
    await page.locator('#fullTaskList button[aria-label="ستاره‌دار"]').first().click();
    assert.match(await page.locator('#toastMsg').innerText(), /ذخیره نشد|پر است/);
    assert.equal(
      await page
        .locator('#fullTaskList button[aria-label="ستاره‌دار"]')
        .first()
        .evaluate((e) => e.classList.contains('on')),
      false,
    );
    await page.evaluate(() => (Storage.prototype.setItem = window.originalSetItem));
    await page.locator('#fullTaskList button[aria-label="ستاره‌دار"]').first().click();
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks[0].starred === true,
    );
    assert.equal(await page.locator('#pageOutlet .view.active').count(), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.kill('SIGTERM');
  }
});

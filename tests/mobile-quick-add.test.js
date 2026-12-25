import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5215/';
async function ready(server) {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('preview failed');
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw Error('preview timed out');
}

test('mobile search and quick add sheet open existing creation flows accessibly', { timeout: 90000 }, async () => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5215', '--strictPort'], { stdio: 'ignore' });
  let browser;
  try {
    await ready(server);
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [], nativeDialogs = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => { nativeDialogs.push(dialog.type()); dialog.dismiss(); });
    await page.addInitScript(() => localStorage.setItem('todoly_onboarding_done_v1', '1'));
    await page.goto(base);
    assert.equal(await page.locator('[data-mobile-view=calendar]').count(), 0);
    await page.locator('[data-mobile-view=search]').click();
    assert.equal(await page.locator('#searchModal').isVisible(), true);
    await page.locator('#searchModal button[aria-label="بستن جستجو"]').click();
    await page.locator('#searchModal').waitFor({ state: 'hidden' });

    const trigger = page.locator('#mobileQuickAdd');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'چی می‌خوای اضافه کنی؟' });
    assert.equal(await dialog.isVisible(), true);
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden');
    assert.equal(await dialog.locator('[data-quick-add-option=task]').evaluate(el => el === document.activeElement), true);
    assert.equal(await dialog.locator('button[data-quick-add-option]').count(), 4);
    await page.keyboard.press('Escape');
    assert.equal(await dialog.count(), 0);
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');

    await trigger.click(); await page.locator('[data-quick-add-option=task]').click();
    assert.equal(await page.locator('#taskModal').isVisible(), true);
    await page.locator('#taskTitle').fill('تسک سریع');
    await page.locator('#taskModal form').evaluate(form => form.requestSubmit());
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.some(t => t.title === 'تسک سریع'));

    await trigger.click(); await page.locator('[data-quick-add-option=goal]').click();
    assert.equal(await page.locator('#view-goals').isVisible(), true);
    await page.locator('#goalTitle').fill('هدف سریع');
    await page.locator('#goals-react-root').getByRole('button', { name: 'افزودن', exact: true }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).goals.some(g => g.title === 'هدف سریع'));

    await trigger.click(); await page.locator('[data-quick-add-option=note]').click();
    assert.equal(await page.locator('#view-notes').isVisible(), true);
    await page.locator('#noteTitle').fill('یادداشت سریع');
    await page.getByRole('button', { name: 'ذخیره یادداشت', exact: true }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).notes.some(n => n.title === 'یادداشت سریع'));

    await trigger.click(); await page.locator('[data-quick-add-option=routine]').click();
    assert.equal(await page.locator('#view-routines').isVisible(), true);
    await page.locator('#routineName').fill('روتین سریع');
    await page.locator('#routineItemTitle').fill('کار اول');
    await page.locator('#view-routines').getByRole('button', { name: 'افزودن', exact: true }).click();
    await page.getByRole('button', { name: 'ذخیره روتین' }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).routines.some(r => r.name === 'روتین سریع'));

    await page.locator('#routineName').fill('پیش‌نویس');
    await trigger.click(); await page.locator('[data-quick-add-option=goal]').click();
    assert.equal(await page.locator('[data-confirm-cancel]').isVisible(), true);
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.locator('#view-routines').isVisible(), true);
    assert.equal(await page.locator('#routineName').inputValue(), 'پیش‌نویس');
    await trigger.click();
    await page.locator('.quick-add-backdrop').click({ position: { x: 5, y: 5 } });
    assert.equal(await dialog.count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(nativeDialogs, []);
    assert.deepEqual(errors, []);
  } finally { await browser?.close(); server.kill('SIGTERM'); }
});

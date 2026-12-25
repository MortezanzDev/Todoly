import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5196/';
async function ready(server) {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('preview failed');
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw Error('preview timed out');
}

test('responsive search, app confirmation and Tiptap checklist migration', { timeout: 90000 }, async () => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '5196', '--strictPort'], { stdio: 'ignore' });
  let browser;
  try {
    await ready(server);
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 320, height: 700 } });
    await page.addInitScript(() => {
      localStorage.setItem('taskbit_v3_clean', JSON.stringify({version:3,tasks:[],routines:[],goals:[],trash:[],notes:[{id:'n-legacy',title:'فهرست خرید',folder:'خانه',content:'<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>خرید شیر</p></li><li data-type="taskItem" data-checked="false"><p>خرید نان</p></li></ul>',updatedAt:1}],settings:{userName:'کاربر',userHandle:'@user',dailyGoal:5}}));
    });
    const errors = [], dialogs = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', dialog => { dialogs.push(dialog.type()); dialog.dismiss(); });
    await page.goto(base);
    for (const width of [320,390,1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => window.openSearchModal());
      // Read both rectangles in the same frame so the modal's entrance animation
      // cannot shift it between two separate browser round trips.
      const layout = await page.evaluate(() => {
        const input = document.querySelector('#advSearchInput').getBoundingClientRect();
        const types = document.querySelector('.search-types').getBoundingClientRect();
        return { inputBottom: input.bottom, typesTop: types.top };
      });
      assert.ok(layout.typesTop >= layout.inputBottom - 0.5, `filters overlap search at ${width}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.locator('[data-search-type="note"]').click();
      await page.locator('#advSearchInput').fill('خرید شیر');
      assert.match(await page.locator('#advSearchResults').innerText(), /فهرست خرید/);
      assert.equal(await page.locator('#advancedFilterDetails').isVisible(), false);
      await page.evaluate(() => window.closeSearchModal());
      await page.waitForTimeout(230);
    }
    await page.evaluate(() => window.openSearchModal());
    assert.equal(await page.locator('#advancedFilterDetails').isVisible(), true);
    await page.evaluate(() => window.closeSearchModal());
    await page.evaluate(() => window.switchView('notes'));
    await page.locator('#notesList .note-item').first().click();
    const boxes = page.locator('#noteEditor input[type="checkbox"]');
    assert.equal(await boxes.count(), 2);
    assert.equal(await boxes.nth(0).isChecked(), true);
    assert.equal(await boxes.nth(1).isChecked(), false);
    await page.locator('#noteTitle').fill('فهرست تازه');
    await page.evaluate(() => window.switchView('tasks'));
    assert.equal(await page.locator('[role="dialog"][aria-modal="true"]').last().isVisible(), true);
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.locator('#view-notes').isVisible(), true);
    await page.getByRole('button',{name:'ذخیره یادداشت',exact:true}).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')).notes[0]);
    assert.match(saved.content, /checked/);
    assert.match(saved.content, /خرید شیر/);
    await page.evaluate(() => window.switchView('settings'));
    assert.equal(await page.locator('#manualColor').count(), 0);
    assert.equal(await page.getByRole('button', { name: 'رنگ تصادفی' }).count(), 1);
    assert.deepEqual(dialogs, []);
    assert.deepEqual(errors, []);
  } finally { await browser?.close(); server.kill('SIGTERM'); }
});

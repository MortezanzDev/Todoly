import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const base = 'http://127.0.0.1:5201/';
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
test(
  'React dashboard, reports and timer preserve data and interactions',
  { timeout: 90000 },
  async () => {
    const server = spawn(
      process.execPath,
      [
        'node_modules/vite/bin/vite.js',
        'preview',
        '--host',
        '127.0.0.1',
        '--port',
        '5201',
        '--strictPort',
      ],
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
      const page = await browser.newPage({ viewport: { width: 1200, height: 900 } }),
        errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route('https://cdn.jsdelivr.net/**', (r) => r.abort());
      await page.addInitScript(() => localStorage.setItem('todoly_onboarding_done_v1', '1'));
      await page.goto(base);
      await page.waitForSelector('#dashboard-react-root #lineChartSvg');
      assert.equal(await page.locator('#lineChartSvg .chart-dot').count(), 7);
      assert.ok((await page.locator('#heatmapDash .hm-cell').count()) >= 365);
      await page.locator('#chartRangePills [data-days="14"]').click();
      assert.equal(await page.locator('#lineChartSvg .chart-dot').count(), 14);
      await page.locator('#lineChartSvg .chart-dot').last().focus();
      assert.ok(await page.locator('[role="tooltip"].activity-tooltip').isVisible());
      await page.evaluate(() => window.switchView('tasks'));
      assert.equal(await page.locator('[role="tooltip"].activity-tooltip').count(), 0);
      await page
        .locator('#view-tasks')
        .getByRole('button', { name: '+ تسک جدید', exact: true })
        .click();
      await page.locator('#taskTitle').fill('کار تست تمرکز');
      await page.locator('#taskModal form').evaluate((form) => form.requestSubmit());
      await page.evaluate(() => window.switchView('dashboard'));
      assert.match(await page.locator('#dashTaskList').innerText(), /کار تست تمرکز/);
      await page.evaluate(() => window.switchView('pomodoro'));
      await page.locator('#pomoPickerButton').click();
      await page
        .locator('#pomoPickerList [role="option"]')
        .filter({ hasText: 'کار تست تمرکز' })
        .click();
      assert.match(await page.locator('#pomoSelectedLabel').innerText(), /کار تست تمرکز/);
      await page.locator('#pomoStartBtn').click();
      assert.equal(await page.locator('#pomoStartBtn').innerText(), 'توقف موقت');
      await page.waitForTimeout(1200);
      await page.locator('#pomoStartBtn').click();
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('taskbit_pomo_v3')).running),
        false,
      );
      await page.locator('#pomoModes [data-min="5"]').click();
      assert.equal(await page.locator('#pomoTimeDisplay').innerText(), '05:00');
      await page.locator('#pomoModes [data-min="25"]').click();
      await page.evaluate(() =>
        localStorage.setItem(
          'taskbit_pomo_v3',
          JSON.stringify({
            total: 1500,
            left: 1,
            running: true,
            selected: 'کار تست تمرکز',
            savedAt: Date.now(),
          }),
        ),
      );
      await page.reload();
      await page.waitForTimeout(1500);
      const data = await page.evaluate(() => JSON.parse(localStorage.getItem('taskbit_v3_clean')));
      assert.equal(data.pomodoroLogs.length, 1);
      assert.equal(data.pomodoroLogs[0].minutes, 25);
      assert.equal(data.pomodoroLogs[0].taskTitle, 'کار تست تمرکز');
      await page.evaluate(() => window.switchView('activity'));
      assert.match(await page.locator('#reportMetrics').innerText(), /۲۵/);
      assert.equal(await page.locator('#reportChartSvg .chart-dot').count(), 7);
      assert.match(await page.locator('#dailyHistoryContainer').innerText(), /جلسه تمرکز/);
      await page.locator('[data-report="30"]').click();
      assert.equal(await page.locator('#reportChartSvg .chart-dot').count(), 30);
      assert.match(await page.locator('#reportCompare').innerText(), /۳۰/);
      await page.evaluate(() => window.switchView('dashboard'));
      assert.match(await page.locator('#ringDoneNum').innerText(), /۱/);
      assert.equal(
        await page.locator('#chartRangePills [data-days="7"]').getAttribute('class'),
        'range-pill active',
      );
      const previousDate = await page.locator('#persianDate').innerText();
      await page.evaluate(() => {
        const NativeDate = Date,
          nextDay = Date.now() + 86400000;
        window.Date = class extends NativeDate {
          constructor(...args) {
            if (args.length) super(...args);
            else super(nextDay);
          }
          static now() {
            return nextDay;
          }
        };
        window.dispatchEvent(new Event('todoly:datechange'));
      });
      await page.waitForFunction(
        (previous) => document.querySelector('#persianDate').textContent !== previous,
        previousDate,
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser?.close();
      server.kill('SIGTERM');
    }
  },
);

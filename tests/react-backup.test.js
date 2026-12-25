import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5195/';
async function ready(server) {
  for (let i=0; i<100; i++) {
    if (server.exitCode !== null) throw Error('preview failed');
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(r=>setTimeout(r,100));
  }
  throw Error('preview timed out');
}

test('React backup panel survives navigation and preserves legacy data and confirmations', { timeout: 90000 }, async () => {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5195','--strictPort'], { stdio:'ignore' });
  let browser;
  try {
    await ready(server);
    browser = await chromium.launch({ headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}), args:['--no-sandbox'] });
    const page = await browser.newPage({ viewport:{ width:390, height:844 }, acceptDownloads:true });
    const errors=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.route('https://cdn.jsdelivr.net/**', route=>route.abort());
    await page.addInitScript(() => {
      sessionStorage.setItem('todoly-privacy', '1');
      if (!localStorage.getItem('taskbit_v3_clean')) localStorage.setItem('taskbit_v3_clean', JSON.stringify({version:3,tasks:[{id:'legacy-task',title:'Legacy task',completed:false}],notes:[{id:'legacy-note',title:'Legacy note',content:'<p>kept</p>'}],routines:[],goals:[],trash:[],settings:{userName:'Legacy User',userHandle:'@legacy',dailyGoal:5}}));
    });
    await page.goto(base, {waitUntil:'domcontentloaded'});
    await page.waitForSelector('#view-dashboard.active');
    await page.evaluate(()=>window.switchView('settings'));
    await page.getByText('پشتیبان‌گیری واقعی (JSON)').waitFor();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button',{name:'دانلود فایل پشتیبان'}).click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /^todoly-backup-.*\.json$/);
    const downloadData = await (await download.createReadStream()).toArray();
    const backup = JSON.parse(Buffer.concat(downloadData).toString());
    assert.equal(backup.tasks[0].id, 'legacy-task');
    assert.equal(backup.notes[0].id, 'legacy-note');
    assert.equal(backup.settings.userName, 'Legacy User');
    await page.getByRole('button',{name:'حذف کامل داده‌ها'}).click();
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks[0].id), 'legacy-task');
    await page.evaluate(()=>window.switchView('tasks'));
    await page.evaluate(()=>window.switchView('settings'));
    const replacement={version:3,tasks:[{id:'imported-task',title:'Imported',completed:false}],notes:[{id:'imported-note',title:'Imported note',content:'<p>data</p>'}],settings:{userName:'Imported',userHandle:'@i',dailyGoal:5}};
    const input=page.locator('#settings-backup-root input[type=file]');
    await input.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replacement))});
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks[0].id), 'legacy-task');
    await input.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replacement))});
    await page.locator('[data-confirm-accept]').click();
    const saved = await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')));
    assert.equal(saved.tasks[0].id,'imported-task');
    assert.equal(saved.notes[0].id,'imported-note');
    assert.equal(saved.settings.userName,'Imported');
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForSelector('#view-settings.active');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).notes[0].id), 'imported-note');
    await page.getByRole('button',{name:'حذف کامل داده‌ها'}).click();
    await page.locator('[data-confirm-accept]').click();
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.length), 0);
    assert.deepEqual(errors, []);
  } finally { await browser?.close(); server.kill('SIGTERM'); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5192/';
async function ready(server) {
  for (let i=0;i<100;i++) { if (server.exitCode!==null) throw Error('preview failed'); try { if ((await fetch(base)).ok) return; } catch {} await new Promise(r=>setTimeout(r,100)); }
  throw Error('preview timed out');
}
test('React shell, profile guard, goal-step guard and date picker', {timeout:90000}, async () => {
  const server = spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5192','--strictPort'],{stdio:'ignore'});
  let browser;
  try {
    await ready(server);
    browser = await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
    const page = await browser.newPage({viewport:{width:1200,height:900}}), errors=[], dialogs=[];
    page.on('pageerror',e=>errors.push(e.message)); page.on('dialog',d=>{dialogs.push(d.type());d.dismiss();});
    await page.addInitScript(()=>localStorage.setItem('todoly_onboarding_done_v1','1'));
    await page.goto(base);
    await page.locator('#sidebarHandle').click();
    await page.waitForFunction(()=>document.body.classList.contains('sidebar-collapsed'));
    assert.equal(await page.locator('.nav-btn[data-view=tasks] .shell-icon').evaluate(e=>getComputedStyle(e).opacity), '1');
    await page.locator('#sidebarHandle').click();
    await page.waitForFunction(()=>!document.body.classList.contains('sidebar-collapsed'));
    await page.locator('.edit-profile-btn').click();
    await page.locator('#profName').fill('مرتضی تست');
    await page.locator('#profileModal .close-button').click();
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.locator('#profName').inputValue(),'مرتضی تست');
    await page.locator('#profHandle').fill('newhandle');
    await page.locator('#profileModal form').evaluate(f=>f.requestSubmit());
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).settings.userHandle==='@newhandle');
    assert.equal(await page.locator('#sideUserName').innerText(),'مرتضی تست');
    await page.evaluate(()=>window.openTaskModal());
    await page.locator('#taskTitle').fill('تاریخ آزمایشی');
    await page.locator('#taskModal .jalali-trigger').first().click();
    await page.locator('#jalaliPopover .jalali-quick button').nth(1).click();
    const due = await page.locator('#taskDue').inputValue();
    assert.equal(due, await page.evaluate(()=>window.offsetISO(1)));
    await page.locator('#taskModal form').evaluate(f=>f.requestSubmit());
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks.some(t=>t.title==='تاریخ آزمایشی'));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks[0].dueDate),due);
    await page.evaluate(()=>window.switchView('goals'));
    await page.locator('#goalTitle').fill('هدف جدید');
    await page.locator('#goals-react-root').getByRole('button',{name:'افزودن',exact:true}).click();
    await page.locator('#goalsList button[aria-label="افزودن قدم"]').first().click();
    await page.locator('#goalStepTitle').fill('قدم ناتمام');
    await page.locator('#goalStepModal .close-button').click();
    await page.locator('[data-confirm-cancel]').click();
    assert.equal(await page.locator('#goalStepTitle').inputValue(),'قدم ناتمام');
    await page.locator('#goalStepModal form').evaluate(f=>f.requestSubmit());
    assert.match(await page.locator('#goalsList').innerText(),/قدم ناتمام/);
    assert.deepEqual(dialogs,[]); assert.deepEqual(errors,[]);
  } finally { await browser?.close(); server.kill('SIGTERM'); }
});

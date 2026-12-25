import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5193/';
async function ready(server) {
  for(let i=0;i<100;i++){ if(server.exitCode!==null) throw Error('preview failed'); try { if((await fetch(base)).ok) return; } catch {} await new Promise(r=>setTimeout(r,100)); }
  throw Error('preview timed out');
}

test('first-run onboarding, old data, React settings and animated tooltips', { timeout:120000 }, async () => {
  const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5193','--strictPort'],{stdio:'ignore'});
  let browser;
  try {
    await ready(server);
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://cdn.jsdelivr.net/**', r=>r.abort());
    const errors=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.goto(base);
    await page.getByRole('heading',{name:'کارهای بزرگ، با قدم‌های کوچک'}).waitFor();
    assert.equal(await page.locator('.app').evaluate(e=>e.inert),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    await page.reload();
    await page.getByRole('heading',{name:'کارهای بزرگ، با قدم‌های کوچک'}).waitFor();
    await page.getByRole('button',{name:/شروع کنیم/}).click();
    await page.locator('#onboarding-root').getByLabel('نام نمایشی').fill('مرتضی');
    await page.getByRole('button',{name:/ادامه/}).click();
    await page.getByRole('button',{name:'۱۰ تسک در روز'}).click();
    await page.getByRole('button',{name:/ورود به تودولی/}).click();
    assert.equal(await page.locator('#onboarding-root').count(),0);
    assert.equal(await page.locator('.app').evaluate(e=>e.inert),false);
    let state=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')));
    assert.equal(state.settings.userName,'مرتضی'); assert.equal(state.settings.dailyGoal,10);
    await page.reload();
    assert.equal(await page.locator('#onboarding-root').count(),0);
    await page.evaluate(()=>window.switchView('settings'));
    assert.equal(await page.locator('#setName').inputValue(),'مرتضی');
    assert.equal(await page.locator('#setGoal').inputValue(),'10');
    await page.locator('#setName').fill('کاربر تازه');
    await page.getByRole('button',{name:'ذخیره تنظیمات'}).click();
    state=await page.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')));
    assert.equal(state.settings.userName,'کاربر تازه');
    await page.getByRole('button',{name:'روشن',exact:true}).click();
    assert.equal(await page.locator('html').getAttribute('data-appearance'),'light');
    await page.getByRole('button',{name:'تاریک',exact:true}).click();
    await page.evaluate(()=>window.switchView('tasks'));
    await page.evaluate(()=>window.openTaskModal());
    await page.locator('#taskTitle').fill('تست تولتیپ');
    await page.locator('#taskModal form').evaluate(el=>el.requestSubmit());
    const button=page.locator('#fullTaskList button[aria-label="انتقال به فردا"]').first();
    await button.waitFor();
    await page.setViewportSize({width:1440,height:900});
    await button.hover();
    const tooltip=page.locator('#todoly-tooltip');
    await tooltip.waitFor({state:'visible'});
    assert.equal(await tooltip.innerText(),'انتقال به فردا');
    assert.equal(await button.getAttribute('title'),null);
    assert.match(await button.getAttribute('aria-describedby'),/todoly-tooltip/);
    const rect=await tooltip.boundingBox(); assert.ok(rect.x>=0 && rect.x+rect.width<=1440);
    await page.keyboard.press('Escape');
    await tooltip.waitFor({state:'hidden'});
    assert.equal(await tooltip.isVisible(),false);
    await page.setViewportSize({width:320,height:700});
    await button.focus();
    await tooltip.waitFor({state:'visible'});
    const mobileRect=await tooltip.boundingBox(); assert.ok(mobileRect.x>=0 && mobileRect.x+mobileRect.width<=320);
    await button.click();
    assert.equal(await page.locator('#fullTaskList').innerText().then(t=>t.includes('تست تولتیپ')),true);
    assert.deepEqual(errors,[]);
    await page.close();

    const skip=await browser.newPage({viewport:{width:320,height:700}});
    await skip.route('https://cdn.jsdelivr.net/**',r=>r.abort()); await skip.goto(base);
    await skip.getByRole('button',{name:'رد کردن'}).click();
    assert.equal(await skip.locator('#onboarding-root').count(),0);
    await skip.reload(); assert.equal(await skip.locator('#onboarding-root').count(),0);
    await skip.close();

    const legacy=await browser.newPage();
    await legacy.addInitScript(()=>localStorage.setItem('taskbit_v3_clean',JSON.stringify({version:3,tasks:[{id:'old',title:'قبلی',completed:false}],notes:[],settings:{userName:'قدیمی',userHandle:'@old',dailyGoal:5}})));
    await legacy.goto(base); await legacy.waitForSelector('#view-dashboard.active');
    assert.equal(await legacy.locator('#onboarding-root').count(),0);
    assert.equal(await legacy.evaluate(()=>JSON.parse(localStorage.getItem('taskbit_v3_clean')).tasks[0].id),'old');
    await legacy.close();
  } finally { await browser?.close(); server.kill('SIGTERM'); }
});
